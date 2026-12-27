import path from "node:path";
import { ensureIndexes, media, type MediaAudience, type MediaCategory } from "@/lib/db";
import { mongoCreatedUpdated, mongoUpdated } from "@/lib/korea-time";
import { isImageMime, resolveMediaChannels } from "@/lib/media-channels";
import type { MediaChannels } from "@/lib/db";
import { mergeProductLines, resolveProductLines } from "@/lib/media-product-lines";
import {
  openMediaDownloadStream,
  removeGridFsBySlug,
  resolveMediaDiskPath,
  uploadMediaBuffer,
  writePublicMediaMirror,
  mediaApiPath,
  safeMediaFileName,
} from "@/lib/media-storage";

const slugRe = /^[a-z0-9][a-z0-9-]{2,48}$/;

export function mimeFromFileName(fileName: string, fallback = "application/octet-stream") {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  if (ext === ".mp4") return "video/mp4";
  if (ext === ".webm") return "video/webm";
  if (ext === ".mov") return "video/quicktime";
  if (ext === ".m4v") return "video/x-m4v";
  return fallback;
}

export function isGalleryImageFile(fileName: string, mime: string) {
  return isImageMime(mime) || /\.(jpe?g|png|webp|gif)$/i.test(fileName);
}

export function isGalleryVideoFile(fileName: string, mime: string) {
  return Boolean(mime?.startsWith("video/")) || /\.(mp4|webm|mov|m4v)$/i.test(fileName);
}

/** 이미지 갤러리 목록·공개 갤러리 — 사진 + 동영상 */
export function isGalleryMediaFile(fileName: string, mime: string) {
  return isGalleryImageFile(fileName, mime) || isGalleryVideoFile(fileName, mime);
}

/** 업로드 시 MIME이 비어 있으면 목록·공개 갤러리에서 빠지는 문제 보정 */
/** GridFS만 있고 public/media 미러 없으면 썸네일이 깨질 수 있어 복원 */
export async function repairGalleryDiskMirrors() {
  if (!process.env.MONGODB_URI) return;
  await ensureIndexes();
  const col = await media();
  const docs = await col
    .find({
      category: "gallery",
      storage: "gridfs",
      gridFsId: { $exists: true },
    })
    .project({ slug: 1, fileName: 1, mime: 1, gridFsId: 1 })
    .toArray();
  for (const doc of docs) {
    if (!isGalleryMediaFile(doc.fileName, doc.mime)) continue;
    if (resolveMediaDiskPath(doc.slug, doc.fileName)) continue;
    if (!doc.gridFsId) continue;
    try {
      const fs = await import("node:fs");
      const fsp = fs.promises;
      const { pipeline } = await import("node:stream/promises");
      const dir = path.join(process.cwd(), "public", "media");
      await fsp.mkdir(dir, { recursive: true });
      const safeName = safeMediaFileName(doc.fileName);
      const ext = path.extname(safeName) || ".jpg";
      const target = path.join(dir, `${doc.slug}${ext}`);
      const temp = `${target}.${process.pid}.${Date.now()}.tmp`;
      try {
        const stream = await openMediaDownloadStream(doc.gridFsId);
        await pipeline(stream, fs.createWriteStream(temp));
        const current = await col.findOne({ slug: doc.slug }, { projection: { gridFsId: 1 } });
        if (current?.gridFsId === doc.gridFsId && !fs.existsSync(target)) {
          await fsp.rename(temp, target);
        }
      } finally {
        await fsp.rm(temp, { force: true });
      }
    } catch {
      /* 개별 실패 무시 */
    }
  }
}

/** 갤러리 이미지 공개 채널 보정(채널 없음·예전 CMS만 기본) */
export async function repairGalleryPublicChannels() {
  if (!process.env.MONGODB_URI) return;
  await ensureIndexes();
  const col = await media();
  const imageFilter = { category: "gallery" as const, mime: { $regex: /^image\//i } };
  await col.updateMany(
    { ...imageFilter, channels: { $exists: false } },
    { $set: { channels: { publicGallery: true, cmsBackground: true } } },
  );
  await col.updateMany(
    {
      ...imageFilter,
      "channels.publicGallery": false,
      "channels.cmsBackground": true,
    },
    { $set: { "channels.publicGallery": true } },
  );
}

export async function repairGalleryImageMime() {
  if (!process.env.MONGODB_URI) return;
  await ensureIndexes();
  const col = await media();
  const broken = await col
    .find({
      category: "gallery",
      mime: { $not: { $regex: /^image\//i } },
      fileName: { $regex: /\.(jpe?g|png|webp|gif)$/i },
    })
    .project({ slug: 1, fileName: 1 })
    .toArray();
  for (const doc of broken) {
    const mime = mimeFromFileName(doc.fileName);
    if (isImageMime(mime)) {
      await col.updateOne({ slug: doc.slug }, { $set: { mime } });
    }
  }
}

export async function upsertMedia(input: {
  slug: string;
  category: MediaCategory;
  audience: MediaAudience;
  titleKo: string;
  titleEn: string;
  titleZh: string;
  summaryKo: string;
  summaryEn: string;
  summaryZh: string;
  published: boolean;
  createdBy: string;
  channels?: MediaChannels;
  file?: { name: string; type: string; buffer: Buffer };
}) {
  await ensureIndexes();
  const slug = input.slug.trim().toLowerCase();
  if (!slugRe.test(slug)) {
    return "slug는 영문 소문자·숫자·하이픈(3~49자)만 사용할 수 있습니다.";
  }

  const col = await media();
  const existing = await col.findOne({ slug });

  let gridFsId = existing?.gridFsId;
  let size = existing?.size ?? 0;
  let storage = existing?.storage ?? "missing";
  let mime = existing?.mime ?? "application/octet-stream";
  let fileName = existing?.fileName ?? `${slug}.pdf`;

  if (input.file && input.file.buffer.length > 0) {
    const fileMime =
      input.file.type && input.file.type !== "application/octet-stream"
        ? input.file.type
        : mimeFromFileName(input.file.name, "image/jpeg");
    const safeName = safeMediaFileName(input.file.name);
    const uploaded = await uploadMediaBuffer(slug, input.file.buffer, {
      mime: fileMime,
      fileName: safeName,
    });
    gridFsId = uploaded.gridFsId;
    size = uploaded.size;
    storage = "gridfs";
    mime = fileMime;
    fileName = safeName;
    if (isImageMime(fileMime) || isGalleryVideoFile(safeName, fileMime)) {
      try {
        writePublicMediaMirror(slug, safeName, input.file.buffer);
      } catch {
        /* 호스트 디스크 비쓰기 가능 시에도 GridFS 저장은 유지 */
      }
    }
  }

  const doc = {
    slug,
    category: input.category,
    audience: input.audience,
    title: { ko: input.titleKo, en: input.titleEn || input.titleKo, zh: input.titleZh || input.titleKo },
    summary: {
      ko: input.summaryKo,
      en: input.summaryEn || input.summaryKo,
      zh: input.summaryZh || input.summaryKo,
    },
    filePath: mediaApiPath(slug),
    fileName,
    mime,
    size,
    tags: existing?.tags ?? [],
    published: input.published,
    storage,
    gridFsId,
    createdBy: existing?.createdBy ?? input.createdBy,
    channels: (() => {
      const base = resolveMediaChannels(existing ?? { category: input.category, mime });
      if (!input.channels) return base;
      return {
        publicGallery: input.channels.publicGallery ?? base.publicGallery,
        cmsBackground: input.channels.cmsBackground ?? base.cmsBackground,
        productLines: mergeProductLines(
          resolveProductLines(base),
          resolveProductLines(input.channels),
        ),
      };
    })(),
  };

  if (!existing) {
    await col.insertOne({ ...doc, ...mongoCreatedUpdated() });
  } else {
    await col.updateOne({ slug }, { $set: { ...doc, ...mongoUpdated() } });
  }

  try {
    const { scheduleMediaPrebuild, forgetMediaPrebuild } = await import("@/lib/media-prebuild");
    if (existing && existing.gridFsId !== gridFsId) {
      const { removeOptimizedMediaImages } = await import("@/lib/media-image-optimize");
      const { removeOptimizedVideos } = await import("@/lib/media-video-optimize");
      await removeOptimizedMediaImages(slug);
      await removeOptimizedVideos(slug, true);
      forgetMediaPrebuild(slug);
    }
    scheduleMediaPrebuild(slug);
  } catch (err) {
    console.warn("[CAREBASE media prebuild]", slug, err instanceof Error ? err.message : err);
  }
  return null;
}

export async function deleteMedia(slug: string) {
  await ensureIndexes();
  await removeGridFsBySlug(slug);
  await (await media()).deleteOne({ slug });
  try {
    const { removeOptimizedMediaImages } = await import("@/lib/media-image-optimize");
    const { removeOptimizedVideos } = await import("@/lib/media-video-optimize");
    const { forgetMediaPrebuild } = await import("@/lib/media-prebuild");
    await removeOptimizedMediaImages(slug);
    await removeOptimizedVideos(slug);
    forgetMediaPrebuild(slug);
  } catch (err) {
    console.warn("[CAREBASE media cleanup]", slug, err instanceof Error ? err.message : err);
  }
}
