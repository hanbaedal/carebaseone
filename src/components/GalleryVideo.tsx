"use client";

import { useCallback, useEffect, useState } from "react";

export function galleryVideoVariant(src: string, variant: "video" | "poster"): string | null {
  if (!src.startsWith("/api/media/")) return null;
  const url = new URL(src, "http://carebase.local");
  url.searchParams.set("variant", variant);
  return `${url.pathname}${url.search}`;
}

const RETRY_DELAYS = [10000, 30000, 60000];

export function GalleryVideoPoster({
  src,
  className = "absolute inset-0 h-full w-full object-cover",
  priority = false,
}: {
  src: string;
  className?: string;
  priority?: boolean;
}) {
  const poster = galleryVideoVariant(src, "poster");
  const [state, setState] = useState({ src, attempt: 0, failed: false });
  const current = state.src === src ? state : { src, attempt: 0, failed: false };

  const fail = useCallback(() => {
    setState((prev) => {
      const attempt = prev.src === src ? prev.attempt : 0;
      return { src, attempt, failed: true };
    });
  }, [src]);

  useEffect(() => {
    if (state.src !== src || !state.failed || state.attempt >= RETRY_DELAYS.length) return;
    const timer = setTimeout(() => {
      setState({ src, attempt: state.attempt + 1, failed: false });
    }, RETRY_DELAYS[state.attempt]);
    return () => clearTimeout(timer);
  }, [state, src]);

  if (!poster || current.failed) return null;
  const uri =
    current.attempt > 0 ? `${poster}&retry=${current.attempt}` : poster;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={uri}
      alt=""
      className={className}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={fail}
    />
  );
}

export function GalleryVideoPlayer({
  src,
  title,
  playLabel = "동영상 재생",
}: {
  src: string;
  title: string;
  playLabel?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const [fallback, setFallback] = useState(false);
  const optimized = galleryVideoVariant(src, "video");
  const poster = galleryVideoVariant(src, "poster");

  if (!playing) {
    return (
      <div className="absolute inset-0 bg-black">
        <GalleryVideoPoster
          src={src}
          priority
          className="absolute inset-0 h-full w-full object-contain"
        />
        <button
          type="button"
          aria-label={`${playLabel}: ${title}`}
          onClick={() => setPlaying(true)}
          className="absolute inset-0 flex items-center justify-center bg-black/10 transition hover:bg-black/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          <span className="flex size-16 items-center justify-center rounded-full bg-black/60 text-white shadow-lg sm:size-20">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="ml-1 size-8 fill-current">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </button>
      </div>
    );
  }

  return (
    <video
      key={fallback ? "original" : "optimized"}
      src={fallback || !optimized ? src : optimized}
      poster={poster ?? undefined}
      className="absolute inset-0 h-full w-full object-contain bg-black"
      controls
      playsInline
      autoPlay
      preload="metadata"
      onError={() => {
        if (!fallback && optimized) setFallback(true);
      }}
    />
  );
}
