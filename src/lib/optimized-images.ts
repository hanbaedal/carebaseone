import manifest from "@/data/optimized-images.json";

export type DisplayImageVariant = "thumb" | "display" | "original";

const images: Record<string, { thumb: string; display: string }> = manifest;

export function optimizedImageSrc(src: string, variant: DisplayImageVariant = "display"): string {
  if (!src || variant === "original") return src;
  if (Object.prototype.hasOwnProperty.call(images, src)) {
    return images[src][variant];
  }

  if (src.startsWith("/api/media/")) {
    const url = new URL(src, "http://carebase.local");
    url.searchParams.set("variant", variant);
    return `${url.pathname}${url.search}`;
  }

  if (src.startsWith("/media/")) {
    const file = src.split("?")[0].split("/").pop() ?? "";
    if (/\.(jpe?g|png|webp|avif)$/i.test(file)) {
      const slug = file.replace(/\.[a-z0-9]+$/i, "");
      if (slug) return `/api/media/${slug}?variant=${variant}`;
    }
  }

  return src;
}
