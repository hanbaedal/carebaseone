import path from "node:path";
import manifest from "@/data/media-manifest.json";
import mediaI18n from "@/data/media-i18n.json";
import { ensureIndexes, media, type MediaCategory } from "@/lib/db";
import { mongoCreatedUpdated, mongoUpdated } from "@/lib/korea-time";
import { ensureCmsGallerySeed } from "@/lib/cms-gallery-seed";
import { ingestAllMediaBinaries } from "@/lib/media-ingest";
import { mediaApiPath } from "@/lib/media-storage";

const mimeByExt: Record<string, string> = {
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".xls": "application/vnd.ms-excel",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

type ManifestItem = (typeof manifest)[number] & {
  titleEn?: string;
  titleZh?: string;
};

function localizedTitle(item: ManifestItem) {
  const extra = mediaI18n[item.slug as keyof typeof mediaI18n];
  const ko = item.titleKo;
  const en = item.titleEn ?? extra?.en ?? ko;
  const zh = item.titleZh ?? extra?.zh ?? ko;
  return { ko, en, zh };
}

let seedRunning: Promise<void> | null = null;
let seedCompleted = false;
let ingestStarted = false;
let mediaReady = false;
let mediaReadyPromise: Promise<void> | null = null;

/** 공개 목록용 — 프로세스당 최초 1회만 초기 데이터 확인 */
export async function ensureMediaReady() {
  if (mediaReady) return;
  if (mediaReadyPromise) return mediaReadyPromise;
  mediaReadyPromise = (async () => {
    await ensureIndexes();
    const col = await media();
    const count = await col.estimatedDocumentCount();
    if (count === 0) {
      await ensureMediaSeed();
    } else {
      // 기존 DB에도 배경 갤러리 시드가 비어 있으면 보강
      await ensureCmsGallerySeed();
    }
    mediaReady = true;
  })().finally(() => {
    mediaReadyPromise = null;
  });
  return mediaReadyPromise;
}

/** 관리·최초 적재: manifest 메타 동기화 (/admin/media 등에서만 호출) */
export async function ensureMediaSeed() {
  if (seedCompleted) {
    await ensureCmsGallerySeed();
    return;
  }
  if (seedRunning) return seedRunning;
  seedRunning = runMediaSeed()
    .then(async () => {
      seedCompleted = true;
      await ensureCmsGallerySeed();
    });
  return seedRunning;
}

async function runMediaSeed() {
  try {
    await ensureIndexes();
    const col = await media();
    for (const item of manifest) {
      const ext = path.extname(item.fileName) || ".pdf";
      const mime = mimeByExt[ext.toLowerCase()] ?? "application/octet-stream";
      const titles = localizedTitle(item as ManifestItem);
      const hit = await col.findOne({ slug: item.slug });
      if (!hit) {
        await col.insertOne({
          slug: item.slug,
          category: item.category as MediaCategory,
          audience: "public",
          title: titles,
          summary: titles,
          filePath: mediaApiPath(item.slug),
          fileName: item.fileName,
          mime,
          size: 0,
          tags: item.tags ?? [],
          published: true,
          storage: "missing",
          createdBy: "CAREBASE",
          ...mongoCreatedUpdated(),
        });
      }
    }

    await col.updateMany(
      { filePath: { $regex: "^/media/" } },
      [
        {
          $set: {
            filePath: { $concat: ["/api/media/", "$slug"] },
            ...mongoUpdated(),
          },
        },
      ],
    );

    await col.updateMany(
      { createdBy: { $exists: false } },
      { $set: { createdBy: "CAREBASE" } },
    );

    if (!process.env.MONGODB_URI || ingestStarted) return;

    const pending = await col.countDocuments({
      $or: [{ storage: { $ne: "gridfs" } }, { gridFsId: { $exists: false } }],
    });
    if (pending > 0) {
      ingestStarted = true;
      const jobs = manifest.map((item) => {
        const ext = path.extname(item.fileName) || ".pdf";
        const mime = mimeByExt[ext.toLowerCase()] ?? "application/octet-stream";
        return { slug: item.slug, fileName: item.fileName, mime };
      });
      void ingestAllMediaBinaries(jobs);
    }
  } finally {
    seedRunning = null;
  }
}
