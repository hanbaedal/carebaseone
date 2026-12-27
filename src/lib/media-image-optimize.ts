import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { GridFSBucket, ObjectId } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import type { MediaDoc } from "@/lib/db";
import { galleryPublicPathFromDoc } from "@/lib/cms-gallery-seed";
import { resolveMediaDiskPath } from "@/lib/media-storage";

export type ImageVariant = "thumb" | "display";

const MAX_INPUT_BYTES = 30 * 1024 * 1024;
const MAX_MEMORY_BYTES = 32 * 1024 * 1024;
const cacheDir = path.join(os.tmpdir(), "carebase-optimized-images-v1");

type CacheState = {
  memory: Map<string, Buffer>;
  bytes: number;
  pending: Map<string, Promise<Buffer | null>>;
  queue: Promise<unknown>;
};

const globalCache = globalThis as typeof globalThis & { carebaseImageCache?: CacheState };
const state: CacheState = (globalCache.carebaseImageCache ??= {
  memory: new Map(),
  bytes: 0,
  pending: new Map(),
  queue: Promise.resolve(),
});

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

async function trimDiskCache() {
  const names = (await fsp.readdir(cacheDir)).filter((name) => name.endsWith(".webp"));
  const files = await Promise.all(
    names.map(async (name) => {
      const file = path.join(cacheDir, name);
      const stat = await fsp.stat(file);
      return { file, size: stat.size, time: stat.mtimeMs };
    }),
  );
  let total = files.reduce((sum, file) => sum + file.size, 0);
  if (total <= 128 * 1024 * 1024) return;
  files.sort((a, b) => a.time - b.time);
  for (const file of files) {
    await fsp.unlink(file.file);
    total -= file.size;
    if (total <= 96 * 1024 * 1024) break;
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

/** 호출 전에 공개 여부·회원 권한을 반드시 확인합니다. */
export async function getOptimizedMediaImage(doc: MediaDoc, variant: ImageVariant): Promise<Buffer | null> {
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

    const key = createHash("sha256").update(`${sourceKey}:${variant}`).digest("hex");
    const cached = state.memory.get(key);
    if (cached) {
      state.memory.delete(key);
      state.memory.set(key, cached);
      return cached;
    }

    const existing = state.pending.get(key);
    if (existing) return await existing;

    const isPublic = Boolean(doc.published && doc.audience === "public");
    const loadSource = load;
    const job = (async () => {
      const diskCache = path.join(cacheDir, `${key}.webp`);
      if (isPublic) {
        try {
          const data = await fsp.readFile(diskCache);
          remember(key, data);
          return data;
        } catch {
          /* 캐시가 없으면 새로 생성 */
        }
      }

      const run = async () => {
        const sharp = (await import("sharp")).default;
        const input = await loadSource();
        const metadata = await sharp(input, { limitInputPixels: 40_000_000 }).metadata();
        if ((metadata.pages ?? 1) > 1) return null;
        const width = variant === "thumb" ? 800 : 1200;
        const output = await sharp(input, { limitInputPixels: 40_000_000 })
          .rotate()
          .resize({
            width,
            height: Math.round(width * 1.5),
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: 78, effort: 3 })
          .toBuffer();

        if (isPublic) {
          remember(key, output);
          try {
            await fsp.mkdir(cacheDir, { recursive: true });
            await fsp.writeFile(diskCache, output);
            await trimDiskCache();
          } catch {
            /* 임시 디스크에 저장하지 못해도 메모리 캐시 사용 */
          }
        }
        return output;
      };

      const result = state.queue.then(run, run);
      state.queue = result.catch(() => undefined);
      return await result;
    })()
      .catch((err) => {
        console.warn("[CAREBASE image optimize]", doc.slug, err instanceof Error ? err.message : err);
        return null;
      })
      .finally(() => {
        state.pending.delete(key);
      });

    state.pending.set(key, job);
    return await job;
  } catch {
    return null;
  }
}
