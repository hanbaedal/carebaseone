import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { pipeline } from "node:stream/promises";
import { Binary, GridFSBucket, ObjectId } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { media, type MediaDoc } from "@/lib/db";
import { resolveMediaDiskPath } from "@/lib/media-storage";
import prebuilt from "@/data/optimized-videos.json";

const MAX_INPUT_BYTES = 250 * 1024 * 1024;
const MAX_ATTEMPTS = 3;
const RETRY_AFTER_MS = 6 * 60 * 60 * 1000;
const SAMPLE_BYTES = 64 * 1024;

type VideoRecord = {
  _id: string;
  slug: string;
  source: string;
  poster?: Binary;
  videoId?: ObjectId;
  videoSize?: number;
  attempts: number;
  updatedAt: Date;
};

type PrebuiltVideo = {
  slug: string;
  size: number;
  sampleHash: string;
  video: string;
  poster: string;
};

const prebuiltVideos: PrebuiltVideo[] = prebuilt;

type VideoState = {
  queue: Map<string, string>;
  running?: Promise<void>;
  verified: Map<string, boolean>;
};

const g = globalThis as typeof globalThis & { carebaseVideoOptimizer?: VideoState };
const state: VideoState = (g.carebaseVideoOptimizer ??= {
  queue: new Map(),
  verified: new Map(),
});

export function isVideoMedia(doc: Pick<MediaDoc, "fileName" | "mime">) {
  return Boolean(doc.mime?.startsWith("video/")) || /\.(mp4|webm|mov|m4v)$/i.test(doc.fileName || "");
}

async function records() {
  return (await getDatabase()).collection<VideoRecord>("optimizedMediaVideos");
}

async function videoBucket() {
  return new GridFSBucket(await getDatabase(), { bucketName: "optimizedVideoFiles" });
}

async function sourceFor(doc: MediaDoc) {
  if (doc.storage === "gridfs" && doc.gridFsId) {
    if (!ObjectId.isValid(doc.gridFsId)) return null;
    const id = new ObjectId(doc.gridFsId);
    return {
      key: createHash("sha256").update(`v1:${doc.slug}:gridfs:${doc.gridFsId}`).digest("hex"),
      source: `gridfs:${doc.gridFsId}`,
      disk: null as string | null,
      id: id as ObjectId | null,
    };
  }
  const disk = resolveMediaDiskPath(doc.slug, doc.fileName);
  if (!disk) return null;
  const stat = await fsp.stat(disk);
  const source = `disk:${path.basename(disk)}:${stat.size}:${stat.mtimeMs}`;
  return {
    key: createHash("sha256").update(`v1:${doc.slug}:${source}`).digest("hex"),
    source,
    disk,
    id: null as ObjectId | null,
  };
}

function ffmpegPath() {
  if (process.env.FFMPEG_BIN) return process.env.FFMPEG_BIN;
  const bundled = path.join(
    process.cwd(),
    "node_modules",
    "ffmpeg-static",
    process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg",
  );
  return fs.existsSync(bundled) ? bundled : "ffmpeg";
}

function runFfmpeg(args: string[], timeoutMs: number, allowFailure = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath(), ["-hide_banner", "-nostdin", ...args], {
      stdio: ["ignore", "ignore", "pipe"],
      windowsHide: true,
    });
    let output = "";
    let timedOut = false;
    if (child.pid) {
      try {
        os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
      } catch {
        /* 우선순위를 변경하지 못해도 변환은 계속합니다. */
      }
    }
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);
    timer.unref?.();
    child.stderr.on("data", (chunk: Buffer) => {
      output = (output + chunk.toString()).slice(-16000);
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (timedOut) reject(new Error("video conversion timed out"));
      else if (code === 0 || allowFailure) resolve(output);
      else reject(new Error(`ffmpeg exited with ${code}: ${output.slice(-1000)}`));
    });
  });
}

function inputArgs(file: string, seek?: number) {
  return [
    "-y",
    "-threads", "1",
    ...(seek ? ["-ss", String(seek)] : []),
    "-protocol_whitelist", "file",
    "-format_whitelist", "mov,matroska,webm",
    "-i", file,
  ];
}

async function readSample(stream: NodeJS.ReadableStream) {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function findPrebuilt(doc: MediaDoc, src: NonNullable<Awaited<ReturnType<typeof sourceFor>>>) {
  const candidate = prebuiltVideos.find((v) => v.slug === doc.slug);
  if (!candidate) return null;

  const video = path.join(process.cwd(), "media-prebuilt", candidate.video);
  const poster = path.join(process.cwd(), "media-prebuilt", candidate.poster);
  if (!fs.existsSync(video) || !fs.existsSync(poster)) return null;

  let verified = state.verified.get(src.key);
  if (verified === undefined) {
    verified = false;
    const hash = createHash("sha256");
    if (src.id) {
      const bucket = new GridFSBucket(await getDatabase(), { bucketName: "archiveFiles" });
      const file = await bucket.find({ _id: src.id }).limit(1).next();
      if (file && file.length === candidate.size) {
        hash.update(await readSample(bucket.openDownloadStream(src.id, {
          start: 0,
          end: Math.min(SAMPLE_BYTES, file.length),
        })));
        hash.update(await readSample(bucket.openDownloadStream(src.id, {
          start: Math.max(0, file.length - SAMPLE_BYTES),
          end: file.length,
        })));
        verified = hash.digest("hex") === candidate.sampleHash;
      }
    } else if (src.disk) {
      const handle = await fsp.open(src.disk, "r");
      try {
        const { size } = await handle.stat();
        if (size === candidate.size) {
          for (const start of [0, Math.max(0, size - SAMPLE_BYTES)]) {
            const buf = Buffer.alloc(Math.min(SAMPLE_BYTES, size));
            const { bytesRead } = await handle.read(buf, 0, buf.length, start);
            hash.update(buf.subarray(0, bytesRead));
          }
          verified = hash.digest("hex") === candidate.sampleHash;
        }
      } finally {
        await handle.close();
      }
    }
    state.verified.set(src.key, verified);
  }
  return verified ? { video, poster } : null;
}

function canRetry(record: VideoRecord | null) {
  if (!record) return true;
  if (record.videoId) return false;
  const elapsed = Date.now() - new Date(record.updatedAt).getTime();
  if (record.attempts < MAX_ATTEMPTS) return elapsed > 5 * 60 * 1000;
  return elapsed > RETRY_AFTER_MS;
}

/** 호출 전에 미디어 접근 권한을 확인해야 합니다. */
export async function getOptimizedVideo(doc: MediaDoc) {
  if (!isVideoMedia(doc)) return null;
  try {
    const src = await sourceFor(doc);
    if (!src) return null;
    const bundled = await findPrebuilt(doc, src);
    if (bundled) return { disk: bundled.video } as const;

    const record = await (await records()).findOne(
      { _id: src.key },
      { projection: { poster: 0 } },
    );
    if (record?.videoId && record.videoSize) {
      return { id: record.videoId, size: record.videoSize } as const;
    }
    if (canRetry(record)) enqueueVideo(doc.slug);
    return null;
  } catch (err) {
    console.warn("[CAREBASE video lookup]", doc.slug, err instanceof Error ? err.message : err);
    return null;
  }
}

export async function getVideoPoster(doc: MediaDoc): Promise<Buffer | null> {
  if (!isVideoMedia(doc)) return null;
  try {
    const src = await sourceFor(doc);
    if (!src) return null;
    const bundled = await findPrebuilt(doc, src);
    if (bundled) return await fsp.readFile(bundled.poster);

    const record = await (await records()).findOne({ _id: src.key });
    if (!record?.videoId && canRetry(record)) enqueueVideo(doc.slug);
    if (!record?.poster) return null;
    const value = record.poster.value();
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  } catch (err) {
    console.warn("[CAREBASE video poster]", doc.slug, err instanceof Error ? err.message : err);
    return null;
  }
}

export function enqueueVideo(slug: string) {
  if (!state.queue.has(slug)) state.queue.set(slug, slug);
  if (!state.running) {
    state.running = new Promise<void>((resolve) => setTimeout(resolve, 0))
      .then(async () => {
        while (state.queue.size > 0) {
          const next = state.queue.keys().next().value as string;
          state.queue.delete(next);
          try {
            await processVideo(next);
          } catch (err) {
            console.warn("[CAREBASE video optimize]", next, err instanceof Error ? err.message : err);
          }
        }
      })
      .finally(() => {
        state.running = undefined;
        if (state.queue.size > 0) {
          const next = state.queue.keys().next().value as string;
          enqueueVideo(next);
        }
      });
  }
}

async function isCurrent(slug: string, key: string) {
  const current = await (await media()).findOne({ slug });
  if (!current || !isVideoMedia(current)) return false;
  const src = await sourceFor(current);
  return src?.key === key;
}

async function deleteFile(bucket: GridFSBucket, id: ObjectId) {
  try {
    await bucket.delete(id);
  } catch {
    /* 이미 삭제된 파일 */
  }
}

async function processVideo(slug: string) {
  const doc = await (await media()).findOne({ slug });
  if (!doc || !isVideoMedia(doc)) return;
  const src = await sourceFor(doc);
  if (!src) return;
  if (await findPrebuilt(doc, src)) return;

  const col = await records();
  const existing = await col.findOne({ _id: src.key }, { projection: { poster: 0 } });
  if (!canRetry(existing)) return;

  const attempts = existing && existing.attempts >= MAX_ATTEMPTS ? 1 : (existing?.attempts ?? 0) + 1;
  await col.updateOne(
    { _id: src.key },
    {
      $set: { slug, source: src.source, attempts, updatedAt: new Date() },
    },
    { upsert: true },
  );

  let temp: string | null = null;
  let uploaded: ObjectId | null = null;
  const bucket = await videoBucket();
  try {
    temp = await fsp.mkdtemp(path.join(os.tmpdir(), "carebase-video-"));
    const input = path.join(temp, "input");
    let size = doc.size;
    if (src.id) {
      const original = new GridFSBucket(await getDatabase(), { bucketName: "archiveFiles" });
      const file = await original.find({ _id: src.id }).limit(1).next();
      if (!file) throw new Error("original video not found");
      size = file.length;
    } else if (src.disk) {
      size = (await fsp.stat(src.disk)).size;
    }
    if (size > MAX_INPUT_BYTES) throw new Error("video too large to optimize");

    if (src.disk) {
      await fsp.copyFile(src.disk, input);
    } else if (src.id) {
      const original = new GridFSBucket(await getDatabase(), { bucketName: "archiveFiles" });
      await pipeline(original.openDownloadStream(src.id), fs.createWriteStream(input));
    }

    try {
      const hasPoster = existing
        ? await col.countDocuments({ _id: src.key, poster: { $exists: true } }, { limit: 1 })
        : 0;
      if (!hasPoster) await createPoster(input, temp, src.key, slug);
    } catch (err) {
      console.warn("[CAREBASE video poster]", slug, err instanceof Error ? err.message : err);
    }

    const info = await runFfmpeg(
      ["-protocol_whitelist", "file", "-format_whitelist", "mov,matroska,webm", "-i", input],
      30_000,
      true,
    );
    const videoLine = info.split(/\r?\n/).find((line) => /Stream #.*Video:/.test(line)) ?? "";
    const audioLine = info.split(/\r?\n/).find((line) => /Stream #.*Audio:/.test(line)) ?? "";
    const dimensions = videoLine.match(/,\s*(\d{2,5})x(\d{2,5})(?:[\s,\[]|$)/);
    const width = dimensions ? Number(dimensions[1]) : 0;
    const height = dimensions ? Number(dimensions[2]) : 0;
    const bitrateMatch = info.match(/bitrate:\s*(\d+)\s*kb\/s/);
    const bitrate = bitrateMatch ? Number(bitrateMatch[1]) : 0;
    const fpsMatch = videoLine.match(/([\d.]+)\s*fps/);
    const fps = fpsMatch ? Number(fpsMatch[1]) : 0;
    const compatible =
      /Video:\s*h264\b/.test(videoLine) &&
      /\byuv420p\b/.test(videoLine) &&
      (!audioLine || /Audio:\s*aac\b/.test(audioLine));

    const output = path.join(temp, "output.mp4");
    const remux = async () => {
      await runFfmpeg(
        [
          ...inputArgs(input),
          "-map", "0:v:0", "-map", "0:a:0?",
          "-c", "copy",
          "-movflags", "+faststart",
          "-f", "mp4", output,
        ],
        5 * 60_000,
      );
    };

    const alreadySmall =
      compatible &&
      width > 0 && height > 0 &&
      Math.max(width, height) <= 1280 &&
      Math.min(width, height) <= 720 &&
      bitrate > 0 && bitrate <= 1600 &&
      fps > 0 && fps <= 31;

    if (alreadySmall) {
      await remux();
    } else {
      const filters = [
        "scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
      ];
      if (fps > 31) filters.push("fps=30");
      await runFfmpeg(
        [
          "-filter_threads", "1",
          ...inputArgs(input),
          "-map", "0:v:0", "-map", "0:a:0?",
          "-vf", filters.join(","),
          "-c:v", "libx264",
          "-preset", "veryfast",
          "-crf", "27",
          "-maxrate", "1200k",
          "-bufsize", "2400k",
          "-pix_fmt", "yuv420p",
          "-profile:v", "main",
          "-x264-params", "rc-lookahead=10:sync-lookahead=0:ref=2",
          "-threads", "1",
          "-c:a", "aac",
          "-b:a", "96k",
          "-ac", "2",
          "-movflags", "+faststart",
          "-f", "mp4", output,
        ],
        3 * 60 * 60_000,
      );
      const converted = await fsp.stat(output);
      if (compatible && converted.size >= size) {
        await remux();
      }
    }

    const finalSize = (await fsp.stat(output)).size;
    if (finalSize <= 0) throw new Error("empty converted video");
    if (!(await isCurrent(slug, src.key))) {
      await col.deleteOne({ _id: src.key });
      return;
    }

    const upload = bucket.openUploadStream(`${slug}.mp4`, {
      metadata: { slug, source: src.source, mime: "video/mp4" },
    });
    uploaded = upload.id;
    await pipeline(fs.createReadStream(output), upload);

    if (!(await isCurrent(slug, src.key))) {
      await deleteFile(bucket, uploaded);
      uploaded = null;
      await col.deleteOne({ _id: src.key });
      return;
    }

    await col.updateOne(
      { _id: src.key },
      { $set: { videoId: uploaded, videoSize: finalSize, updatedAt: new Date() } },
    );
    // 저장 직후 삭제된 경우에도 파생 파일을 정리합니다.
    if (!(await isCurrent(slug, src.key))) {
      await deleteFile(bucket, uploaded);
      await col.deleteOne({ _id: src.key });
      uploaded = null;
      return;
    }
    uploaded = null;
    console.info(`[CAREBASE video optimize] ${slug}: ${size} -> ${finalSize} bytes`);
  } catch (err) {
    if (uploaded) await deleteFile(bucket, uploaded);
    if (!(await isCurrent(slug, src.key).catch(() => true))) {
      await col.deleteOne({ _id: src.key }).catch(() => undefined);
    } else {
      await col.updateOne({ _id: src.key }, { $set: { updatedAt: new Date() } }).catch(() => undefined);
    }
    throw err;
  } finally {
    if (temp) await fsp.rm(temp, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function createPoster(input: string, temp: string, key: string, slug: string) {
  const frame = path.join(temp, "poster.png");
  for (const seek of [1, 0]) {
    try {
      await fsp.rm(frame, { force: true });
      await runFfmpeg(
        [
          "-filter_threads", "1",
          ...inputArgs(input, seek),
          "-map", "0:v:0",
          "-frames:v", "1",
          "-vf", "scale=w='min(1200,iw)':h='min(1200,ih)':force_original_aspect_ratio=decrease",
          "-threads", "1",
          frame,
        ],
        60_000,
      );
      if (fs.existsSync(frame) && (await fsp.stat(frame)).size > 0) break;
    } catch (err) {
      if (seek === 0) throw err;
    }
  }
  if (!fs.existsSync(frame)) throw new Error("video poster not created");
  const sharp = (await import("sharp")).default;
  const poster = await sharp(frame).webp({ quality: 78 }).toBuffer();
  if (await isCurrent(slug, key)) {
    await (await records()).updateOne({ _id: key }, { $set: { poster: new Binary(poster) } });
  }
}

export async function openOptimizedVideo(id: ObjectId, range?: { start: number; end: number } | null) {
  const bucket = await videoBucket();
  return range
    ? bucket.openDownloadStream(id, { start: range.start, end: range.end + 1 })
    : bucket.openDownloadStream(id);
}

export async function removeOptimizedVideos(slug: string, keepCurrent = false) {
  let keepKey: string | null = null;
  if (keepCurrent) {
    const doc = await (await media()).findOne({ slug });
    if (doc && isVideoMedia(doc)) keepKey = (await sourceFor(doc))?.key ?? null;
  }
  const col = await records();
  const list = await col.find({ slug }, { projection: { poster: 0 } }).toArray();
  const bucket = await videoBucket();
  for (const record of list) {
    if (record._id === keepKey) continue;
    if (record.videoId) await deleteFile(bucket, record.videoId);
    await col.deleteOne({ _id: record._id });
  }
  if (!keepCurrent) state.queue.delete(slug);
}
