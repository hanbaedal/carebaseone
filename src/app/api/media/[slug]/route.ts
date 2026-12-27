import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { GridFSBucket, ObjectId } from "mongodb";
import { ensureIndexes, media } from "@/lib/db";
import { galleryPublicPathFromDoc } from "@/lib/cms-gallery-seed";
import { getApprovedMember } from "@/lib/member-session";
import { getDatabase } from "@/lib/mongodb";
import { resolveMediaDiskPath } from "@/lib/media-storage";
import { getActiveStaff } from "@/lib/admin-access";
import { createReadStream } from "node:fs";
import { getOptimizedMediaImage } from "@/lib/media-image-optimize";
import { getOptimizedVideo, getVideoPoster, isVideoMedia, openOptimizedVideo } from "@/lib/media-video-optimize";
import { Readable } from "node:stream";
import { createHash } from "node:crypto";

export const dynamic = "force-dynamic";

const BUCKET = "archiveFiles";

/** 공개 게시(published) + 일반 공개(audience=public) 파일만 CDN·브라우저 캐시 허용 */
const PUBLIC_CACHE = "public, max-age=86400, stale-while-revalidate=86400";
/** 회원 전용·비공개(스태프 미리보기) 파일은 어떤 캐시에도 남기지 않음 */
const PRIVATE_CACHE = "private, no-store";

function parseRange(rangeHeader: string | null, size: number) {
  if (!rangeHeader?.startsWith("bytes=") || size <= 0) return null;
  const part = rangeHeader.replace(/^bytes=/, "").split(",")[0]?.trim();
  if (!part) return null;
  const [startStr, endStr] = part.split("-");
  let start = startStr === "" ? NaN : Number.parseInt(startStr, 10);
  let end = endStr === "" || endStr === undefined ? NaN : Number.parseInt(endStr, 10);
  if (Number.isNaN(start)) {
    if (Number.isNaN(end)) return null;
    start = Math.max(0, size - end);
    end = size - 1;
  } else if (Number.isNaN(end) || end >= size) {
    end = size - 1;
  }
  if (start < 0 || start >= size || end < start) return null;
  return { start, end, length: end - start + 1 };
}

function toWebResponse(
  stream: NodeJS.ReadableStream,
  mime: string,
  fileName: string,
  status: number,
  cacheControl: string,
  extra: Record<string, string> = {},
) {
  const web = Readable.toWeb(stream as Readable);
  const encoded = encodeURIComponent(fileName);
  return new NextResponse(web as unknown as BodyInit, {
    status,
    headers: {
      "Content-Type": mime || "application/octet-stream",
      "Content-Disposition": `inline; filename*=UTF-8''${encoded}`,
      "Cache-Control": cacheControl,
      "Accept-Ranges": "bytes",
      ...extra,
    },
  });
}

async function gridFsFileLength(gridFsId: string): Promise<number | null> {
  if (!ObjectId.isValid(gridFsId)) return null;
  const db = await getDatabase();
  const bucket = new GridFSBucket(db, { bucketName: BUCKET });
  const files = await bucket.find({ _id: new ObjectId(gridFsId) }).limit(1).toArray();
  const len = files[0]?.length;
  return typeof len === "number" && len > 0 ? len : null;
}

async function streamGridFs(
  gridFsId: string,
  mime: string,
  fileName: string,
  knownSize: number | undefined,
  rangeHeader: string | null,
  cacheControl: string,
) {
  if (!ObjectId.isValid(gridFsId)) {
    return NextResponse.json({ error: "invalid file id" }, { status: 404 });
  }
  const db = await getDatabase();
  const bucket = new GridFSBucket(db, { bucketName: BUCKET });
  const size = (typeof knownSize === "number" && knownSize > 0 ? knownSize : null) ?? (await gridFsFileLength(gridFsId));
  if (size == null) {
    const stream = bucket.openDownloadStream(new ObjectId(gridFsId));
    return toWebResponse(stream, mime, fileName, 200, cacheControl);
  }

  const range = parseRange(rangeHeader, size);
  if (range) {
    try {
      // GridFS end is exclusive
      const stream = bucket.openDownloadStream(new ObjectId(gridFsId), {
        start: range.start,
        end: range.end + 1,
      });
      return toWebResponse(stream, mime, fileName, 206, cacheControl, {
        "Content-Range": `bytes ${range.start}-${range.end}/${size}`,
        "Content-Length": String(range.length),
      });
    } catch {
      /* Range 실패 시 전체 스트림으로 폴백 */
    }
  }

  const stream = bucket.openDownloadStream(new ObjectId(gridFsId));
  return toWebResponse(stream, mime, fileName, 200, cacheControl, {
    "Content-Length": String(size),
  });
}

function streamDisk(
  diskPath: string,
  mime: string,
  fileName: string,
  rangeHeader: string | null,
  cacheControl: string,
) {
  const size = fs.statSync(diskPath).size;
  const range = parseRange(rangeHeader, size);
  if (range) {
    const stream = createReadStream(diskPath, { start: range.start, end: range.end });
    return toWebResponse(stream, mime, fileName, 206, cacheControl, {
      "Content-Range": `bytes ${range.start}-${range.end}/${size}`,
      "Content-Length": String(range.length),
    });
  }
  return toWebResponse(createReadStream(diskPath), mime, fileName, 200, cacheControl, {
    "Content-Length": String(size),
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    if (!process.env.MONGODB_URI) {
      return NextResponse.json({ error: "storage unavailable" }, { status: 503 });
    }

    await ensureIndexes();
    const doc = await (await media()).findOne({ slug });
    if (!doc) {
      return NextResponse.json({ error: "not found" }, { status: 404 });
    }

    const isPublicAsset = Boolean(doc.published && doc.audience === "public");
    const staff = isPublicAsset ? null : await getActiveStaff();
    if (!doc.published && !staff) {
      return NextResponse.json({ error: "not found" }, { status: 404 });
    }

    if (doc.audience === "member") {
      const member = await getApprovedMember();
      if (!member && !staff) {
        return NextResponse.json({ error: "members only" }, { status: 403 });
      }
    }

    const rangeHeader = request.headers.get("range");
    const mime = doc.mime || "application/octet-stream";
    const cacheControl = isPublicAsset ? PUBLIC_CACHE : PRIVATE_CACHE;

    const params = new URL(request.url).searchParams;
    const variant = params.get("variant");
    const optimizedCache = isPublicAsset
      ? "public, max-age=86400, s-maxage=86400, stale-while-revalidate=86400"
      : PRIVATE_CACHE;

    const imageResponse = (data: Buffer) => {
      const fileName = `${(doc.fileName || slug).replace(/\.[^.]+$/, "")}.webp`;
      const headers: Record<string, string> = {
        "Content-Type": "image/webp",
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Content-Length": String(data.length),
        "Cache-Control": optimizedCache,
      };
      if (isPublicAsset) {
        const etag = `"${createHash("sha1").update(data).digest("hex")}"`;
        headers.ETag = etag;
        headers["CDN-Cache-Control"] = "public, max-age=86400";
        const matches = request.headers.get("if-none-match");
        if (matches && matches.split(",").some((value) => {
          const tag = value.trim().replace(/^W\//, "");
          return tag === etag || tag === "*";
        })) {
          delete headers["Content-Length"];
          return new NextResponse(null, { status: 304, headers });
        }
      } else {
        headers["CDN-Cache-Control"] = "no-store";
      }
      return new NextResponse(new Uint8Array(data), { status: 200, headers });
    };

    if (variant === "poster") {
      const poster = await getVideoPoster(doc);
      if (poster) return imageResponse(poster);
      return NextResponse.json(
        { error: "poster not ready" },
        { status: 404, headers: { "Cache-Control": "no-store", "CDN-Cache-Control": "no-store" } },
      );
    }

    if (variant === "video" && isVideoMedia(doc)) {
      const optimized = await getOptimizedVideo(doc);
      if (optimized) {
        const fileName = `${(doc.fileName || slug).replace(/\.[^.]+$/, "")}.mp4`;
        if ("disk" in optimized && optimized.disk) {
          return streamDisk(optimized.disk, "video/mp4", fileName, rangeHeader, optimizedCache);
        }
        if ("id" in optimized && optimized.id) {
          const size = optimized.size;
          const range = parseRange(rangeHeader, size);
          const stream = await openOptimizedVideo(optimized.id, range);
          return toWebResponse(
            stream,
            "video/mp4",
            fileName,
            range ? 206 : 200,
            optimizedCache,
            range
              ? {
                  "Content-Range": `bytes ${range.start}-${range.end}/${size}`,
                  "Content-Length": String(range.length),
                }
              : { "Content-Length": String(size) },
          );
        }
      }
      // 변환이 끝나기 전에는 재생 중 파일이 바뀌지 않도록 원본 주소로 연결합니다.
      const original = new URL(request.url);
      original.searchParams.delete("variant");
      return new NextResponse(null, {
        status: 307,
        headers: {
          Location: `${original.pathname}${original.search}`,
          "Cache-Control": "no-store",
          "CDN-Cache-Control": "no-store",
        },
      });
    }

    if (variant === "thumb" || variant === "display") {
      const optimized = await getOptimizedMediaImage(doc, variant);
      if (optimized) return imageResponse(optimized);
    }

    // GridFS first for uploads — Render 등에서 public/media 미러는 인스턴스마다 없을 수 있음
    if (doc.storage === "gridfs" && doc.gridFsId) {
      return await streamGridFs(doc.gridFsId, mime, doc.fileName, doc.size, rangeHeader, cacheControl);
    }

    const disk = resolveMediaDiskPath(slug, doc.fileName);
    if (disk) {
      return streamDisk(disk, mime, doc.fileName, rangeHeader, cacheControl);
    }

    const publicHint = galleryPublicPathFromDoc(doc.tags, doc.fileName);
    if (publicHint.startsWith("/images/")) {
      const publicDisk = path.join(process.cwd(), "public", publicHint.replace(/^\//, ""));
      if (fs.existsSync(publicDisk)) {
        return streamDisk(publicDisk, mime, doc.fileName, rangeHeader, cacheControl);
      }
    }

    return NextResponse.json({ error: "file not ingested" }, { status: 404 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "media stream error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
