"use client";

import { cmsMediaSlugFromValue } from "@/lib/home-hero";
import { optimizedImageSrc, type DisplayImageVariant } from "@/lib/optimized-images";
import { useMemo, useState } from "react";

export { cmsMediaSlugFromValue } from "@/lib/home-hero";

const MEDIA_EXTS = [".jpg", ".jpeg", ".png", ".webp", ".gif"] as const;

function fallbacksForSlug(slug: string, current: string) {
  const out: string[] = [];
  for (const ext of MEDIA_EXTS) {
    const path = `/media/${slug}${ext}`;
    if (path !== current) out.push(path);
  }
  const api = `/api/media/${slug}`;
  if (api !== current) out.push(api);
  return out;
}

export function MediaAwareImage({
  src,
  mediaSlug,
  alt = "",
  className,
  fill,
  priority,
  variant = "display",
}: {
  src: string;
  mediaSlug?: string;
  alt?: string;
  className?: string;
  fill?: boolean;
  priority?: boolean;
  variant?: DisplayImageVariant;
}) {
  const slug = mediaSlug ?? cmsMediaSlugFromValue(src);
  const optimized = optimizedImageSrc(src, variant);
  const chain = useMemo(() => {
    const list = [optimized, src];
    if (slug) list.push(...fallbacksForSlug(slug, src));
    return Array.from(new Set(list));
  }, [optimized, src, slug]);

  const identity = `${src}|${slug ?? ""}|${variant}`;
  const [state, setState] = useState({ identity, index: 0 });
  const index = state.identity === identity ? state.index : 0;
  const uri = chain[index] ?? src;

  const thumb = variant === "display" ? optimizedImageSrc(src, "thumb") : uri;
  const responsive = index === 0 && variant === "display" && uri !== src && thumb !== uri;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={uri}
      srcSet={responsive ? `${thumb} 800w, ${optimized} 1200w` : undefined}
      sizes={responsive ? "(max-width: 767px) 100vw, 1200px" : undefined}
      alt={alt}
      className={fill ? `absolute inset-0 h-full w-full object-cover ${className ?? ""}` : className}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      onError={() => {
        setState((prev) => {
          const current = prev.identity === identity ? prev.index : 0;
          return { identity, index: current + 1 < chain.length ? current + 1 : current };
        });
      }}
    />
  );
}
