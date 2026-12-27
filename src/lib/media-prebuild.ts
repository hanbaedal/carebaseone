import { media, type MediaDoc } from "@/lib/db";
import { getOptimizedMediaImage, isOptimizableImage } from "@/lib/media-image-optimize";
import { enqueueVideo, isVideoMedia } from "@/lib/media-video-optimize";

type PrebuildState = {
  done: Set<string>;
  pending: Set<string>;
  running?: Promise<void>;
  scanAgain: boolean;
};

const g = globalThis as typeof globalThis & { carebaseMediaPrebuild?: PrebuildState };
const state: PrebuildState = (g.carebaseMediaPrebuild ??= {
  done: new Set(),
  pending: new Set(),
  scanAgain: false,
});

async function prepare(doc: MediaDoc) {
  if (isVideoMedia(doc)) {
    enqueueVideo(doc.slug);
    return;
  }
  if (!doc.published || doc.audience !== "public" || !isOptimizableImage(doc.mime)) return;
  // 빌드 시 생성된 정적 이미지는 다시 변환하지 않습니다.
  if (doc.storage !== "gridfs" || !doc.gridFsId) return;

  const key = `${doc.slug}:${doc.gridFsId}`;
  if (state.done.has(key)) return;
  const thumb = await getOptimizedMediaImage(doc, "thumb", { background: true });
  if (thumb) {
    const display = await getOptimizedMediaImage(doc, "display", { background: true });
    if (display) state.done.add(key);
  }
}

function run() {
  if (state.running) return;
  state.running = (async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    while (state.pending.size > 0 || state.scanAgain) {
      if (state.pending.size > 0) {
        const slug = state.pending.values().next().value as string;
        state.pending.delete(slug);
        try {
          const doc = await (await media()).findOne({ slug });
          if (doc) await prepare(doc);
        } catch (err) {
          console.warn("[CAREBASE media prebuild]", slug, err instanceof Error ? err.message : err);
        }
        continue;
      }

      state.scanAgain = false;
      try {
        const docs = await (await media())
          .find({
            $or: [
              { published: true, audience: "public" },
              { mime: { $regex: /^video\//i } },
              { fileName: { $regex: /\.(mp4|webm|mov|m4v)$/i } },
            ],
          })
          .sort({ createdAt: -1 })
          .toArray();
        docs.sort((a, b) => Number(b.category === "gallery") - Number(a.category === "gallery"));
        for (const doc of docs) {
          // 새로 업로드된 파일을 먼저 처리합니다.
          while (state.pending.size > 0) {
            const slug = state.pending.values().next().value as string;
            state.pending.delete(slug);
            try {
              const fresh = await (await media()).findOne({ slug });
              if (fresh) await prepare(fresh);
            } catch (err) {
              console.warn("[CAREBASE media prebuild]", slug, err instanceof Error ? err.message : err);
            }
          }
          try {
            await prepare(doc);
          } catch (err) {
            console.warn("[CAREBASE media prebuild]", doc.slug, err instanceof Error ? err.message : err);
          }
        }
      } catch (err) {
        console.warn("[CAREBASE media prebuild]", err instanceof Error ? err.message : err);
      }
    }
  })().finally(() => {
    state.running = undefined;
    if (state.pending.size > 0 || state.scanAgain) run();
  });
}

export function scheduleMediaPrebuild(slug?: string) {
  if (!process.env.MONGODB_URI) return;
  if (slug) state.pending.add(slug);
  else state.scanAgain = true;
  run();
}

export function forgetMediaPrebuild(slug: string) {
  for (const key of Array.from(state.done)) {
    if (key.startsWith(`${slug}:`)) state.done.delete(key);
  }
}
