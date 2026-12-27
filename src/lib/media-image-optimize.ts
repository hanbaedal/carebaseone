import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { Binary, GridFSBucket, ObjectId } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import type { MediaDoc } from "@/lib/db";
import { galleryPublicPathFromDoc } from "@/lib/cms-gallery-seed";
import { resolveMediaDiskPath } from "@/lib/media-storage";

export type ImageVariant = "thumb" | "display";

const MAX_INPUT_BYTES = 30 * 1024 * 1024;
const MAX_MEMORY_BYTES = 32 * 1024 * 1024;
const cacheDir = path.join(os.tmpdir(), "carebase-optimized-images-v1");
export const PERSISTENT_IMAGE_COLLECTION = "optimizedMediaImages";

type StoredImage = {
  _id: string;
  slug: string;
  variant: ImageVariant;
  data: Binary;
  createdAt: Date;
};

type QueueItem = {
  key: string;
  priority: number;
  run: () => Promise<void>;
};

type PendingImage = {
  promise: Promise<Buffer | null>;
  queued?: QueueItem;
};

type CacheState = {
  memory: Map<string, Buffer>;
  bytes: number;
  pending: Map<string, PendingImage>;
  queue: QueueItem[];
  active: boolean;
};

const globalCache = globalThis as typeof globalThis & { carebaseImageCacheV2?: CacheState };
const state: CacheState = (globalCache.carebaseImageCacheV2 ??= {
  memory: new Map(),
  bytes: 0,
  pending: new Map(),
  queue: [],
  active: false,
});

function pump() {
  if (state.active) return;
  if (state.queue.length === 0) return;
  let best = 0;
  for (let i = 1; i < state.queue.length; i++) {
    if (state.queue[i].priority > state.queue[best].priority) best = i;
  }
  const [item] = state.queue.splice(best, 1);
  state.active = true;
  void item.run().finally(() => {
    state.active = false;
    pump();
  });
}

function remember(key: string, data: Buffer) {
  const previous = state.memory.get(key);
  if (previous) {
    state.bytes -= previous.length;
    state.memory.delete(key);
  }
  if (data.length > MAX_MEMORY_BYTES) return;
  state.memory.set(key, data);
  state.bytes += data.length;
  while (state.bytes > MAX_MEMORY_BYTES) {
    const first = state.memory.keys().next().value;
    if (first === undefined) break;
    state.bytes -= state.memory.get(first)!.length;
    state.memory.delete(first);
  }
}

async function storedImages() {
  const db = await getDatabase();
  return db.collection<StoredImage>(PERSISTENT_IMAGE_COLLECTION);
}

async function readPersistent(key: string): Promise<Buffer | null> {
  try {
    const doc = await (await storedImages()).findOne({ _id: key });
    if (!doc?.data) return null;
    const value = doc.data.value();
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  } catch {
    return null;
  }
}

async function writePersistent(key: string, doc: MediaDoc, variant: ImageVariant, data: Buffer) {
  if (data.length > 12 * 1024 * 1024) return;
  try {
    const db = await getDatabase();
    const current = await db.collection<MediaDoc>("media").findOne(
      { slug: doc.slug },
      { projection: { gridFsId: 1, storage: 1 } },
    );
    if (!current || current.gridFsId !== doc.gridFsId || current.storage !== doc.storage) return;
    const collection = await storedImages();
    await collection.replaceOne(
      { _id: key },
      { slug: doc.slug, variant, data: new Binary(data), createdAt: new Date() },
      { upsert: true },
    );
    const after = await db.collection<MediaDoc>("media").findOne(
      { slug: doc.slug },
      { projection: { gridFsId: 1, storage: 1 } },
    );
    if (!after || after.gridFsId !== doc.gridFsId || after.storage !== doc.storage) {
      await collection.deleteOne({ _id: key });
    }
  } catch (err) {
    console.warn("[CAREBASE image storage]", doc.slug, err instanceof Error ? err.message : err);
  }
}

async function readLimited(stream: NodeJS.ReadableStream & { destroy?: () => void }) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > MAX_INPUT_BYTES) {
      stream.destroy?.();
      throw new Error("image too large to optimize");
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

export function isOptimizableImage(mime: string | undefined) {
  return ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/avif"].includes(
    (mime ?? "").toLowerCase(),
  );
}

function imageKey(sourceKey: string, variant: ImageVariant) {
  return createHash("sha256").update(`${sourceKey}:${variant}`).digest("hex");
}

/** 호출 전에 공개 여부·회원 권한을 반드시 확인합니다. */
export async function getOptimizedMediaImage(
  doc: MediaDoc,
  variant: ImageVariant,
  options: { background?: boolean } = {},
): Promise<Buffer | null> {
  if (!isOptimizableImage(doc.mime)) return null;
  if (doc.size > MAX_INPUT_BYTES) return null;

  try {
    let sourceKey = "";
    let load: (() => Promise<Buffer>) | null = null;

    if (doc.storage === "gridfs" && doc.gridFsId) {
      const id = doc.gridFsId;
      if (!ObjectId.isValid(id)) return null;
      sourceKey = `gridfs:${id}`;
      load = async () => {
        const db = await getDatabase();
        const bucket = new GridFSBucket(db, { bucketName: "archiveFiles" });
        return readLimited(bucket.openDownloadStream(new ObjectId(id)));
      };
    } else {
      let disk = resolveMediaDiskPath(doc.slug, doc.fileName);
      if (!disk) {
        const hint = galleryPublicPathFromDoc(doc.tags, doc.fileName);
        if (hint.startsWith("/images/")) {
          const candidate = path.join(process.cwd(), "public", hint.replace(/^\//, ""));
          if (fs.existsSync(candidate)) disk = candidate;
        }
      }
      if (disk) {
        const file = disk;
        const stat = await fsp.stat(file);
        if (stat.size > MAX_INPUT_BYTES) return null;
        sourceKey = `disk:${file}:${stat.size}:${stat.mtimeMs}`;
        load = () => fsp.readFile(file);
      }
    }
    if (!load) return null;

    const key = imageKey(sourceKey, variant);
    const cached = state.memory.get(key);
    if (cached) {
      state.memory.delete(key);
      state.memory.set(key, cached);
      return cached;
    }

    const priority = options.background ? 0 : variant === "display" ? 2 : 1;
    const existing = state.pending.get(key);
    if (existing) {
      if (existing.queued && priority > existing.queued.priority) {
        existing.queued.priority = priority;
      }
      return await existing.promise;
    }

    const isPublic = Boolean(doc.published && doc.audience === "public");
    const loadSource = load;
    const entry: PendingImage = { promise: Promise.resolve(null) };

    entry.promise = (async () => {
      if (isPublic) {
        const persistent = await readPersistent(key);
        if (persistent) {
          remember(key, persistent);
          return persistent;
        }
        try {
          const data = await fsp.readFile(path.join(cacheDir, `${key}.webp`));
          remember(key, data);
          await writePersistent(key, doc, variant, data);
          return data;
        } catch {
          /* 캐시가 없으면 새로 생성 */
        }
      }

      return await new Promise<Buffer | null>((resolve, reject) => {
        const item: QueueItem = {
          key,
          priority,
          run: async () => {
            try {
              const sharp = (await import("sharp")).default;
              const input = await loadSource();
              const metadata = await sharp(input, { limitInputPixels: 40_000_000 }).metadata();
              if ((metadata.pages ?? 1) > 1) {
                resolve(null);
                return;
              }

              const convert = async (target: ImageVariant) => {
                const width = target === "thumb" ? 800 : 1200;
                return sharp(input, { limitInputPixels: 40_000_000 })
                  .rotate()
                  .resize({
                    width,
                    height: Math.round(width * 1.5),
                    fit: "inside",
                    withoutEnlargement: true,
                  })
                  .webp({ quality: 78, effort: 3 })
                  .toBuffer();
              };

              const output = await convert(variant);
              if (isPublic) {
                remember(key, output);
                await writePersistent(key, doc, variant, output);
              }
              resolve(output);

              // 같은 원본으로 나머지 크기도 미리 만들어 다음 요청의 변환을 줄입니다.
              if (isPublic) {
                const other: ImageVariant = variant === "thumb" ? "display" : "thumb";
                const otherKey = imageKey(sourceKey, other);
                if (!state.memory.has(otherKey) && !state.pending.has(otherKey)) {
                  try {
                    const saved = await readPersistent(otherKey);
                    if (saved) {
                      remember(otherKey, saved);
                    } else {
                      const sibling = await convert(other);
                      remember(otherKey, sibling);
                      await writePersistent(otherKey, doc, other, sibling);
                    }
                  } catch (err) {
                    console.warn("[CAREBASE image prebuild]", doc.slug, err instanceof Error ? err.message : err);
                  }
                }
              }
            } catch (err) {
              reject(err);
            }
          },
        };
        entry.queued = item;
        state.queue.push(item);
        pump();
      });
    })()
      .catch((err) => {
        console.warn("[CAREBASE image optimize]", doc.slug, err instanceof Error ? err.message : err);
        return null;
      })
      .finally(() => {
        state.pending.delete(key);
      });

    state.pending.set(key, entry);
    return await entry.promise;
  } catch {
    return null;
  }
}

export async function removeOptimizedMediaImages(slug: string) {
  await (await storedImages()).deleteMany({ slug });
}
