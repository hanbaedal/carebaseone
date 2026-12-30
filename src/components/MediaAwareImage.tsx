"use client";

import { cmsMediaSlugFromValue } from "@/lib/home-hero";
import { optimizedImageSrc, type DisplayImageVariant } from "@/lib/optimized-images";
import { useEffect, useMemo, useRef, useState } from "react";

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
  showPlaceholder = false,
  onSettled,
}: {
  src: string;
  mediaSlug?: string;
  alt?: string;
  className?: string;
  fill?: boolean;
  priority?: boolean;
  variant?: DisplayImageVariant;
  showPlaceholder?: boolean;
  onSettled?: () => void;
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

  const imageRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const settledRef = useRef(onSettled);
  useEffect(() => {
    settledRef.current = onSettled;
  }, [onSettled]);

  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth > 0) {
      setLoaded(identity);
      settledRef.current?.();
    }
  }, [identity, uri]);

  const image = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imageRef}
      src={uri}
      srcSet={responsive ? `${thumb} 800w, ${optimized} 1200w` : undefined}
      sizes={responsive ? "(max-width: 767px) 100vw, 1200px" : undefined}
      alt={alt}
      className={
        fill
          ? `absolute inset-0 h-full w-full ${className?.includes("object-contain") ? "" : "object-cover"} ${className ?? ""}`
          : className
      }
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      onLoad={() => {
        setLoaded(identity);
        settledRef.current?.();
      }}
      onError={() => {
        setState((prev) => {
          const current = prev.identity === identity ? prev.index : 0;
          return { identity, index: current + 1 < chain.length ? current + 1 : current };
        });
        if (index + 1 >= chain.length) settledRef.current?.();
      }}
    />
  );

  if (!showPlaceholder || !fill) return image;

  return (
    <>
      {loaded !== identity && thumb !== src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumb}
          alt=""
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full object-cover ${className ?? ""}`}
          loading="eager"
          decoding="async"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      ) : null}
      {image}
    </>
  );
}
