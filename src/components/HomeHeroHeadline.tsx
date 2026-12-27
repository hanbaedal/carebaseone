"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { homeHeadlineResponsiveStyle, mobileHomeHeadlineLines } from "@/lib/home-headline";

export function HomeHeroHeadline({
  headline,
  scale,
  color,
  fontFamily,
}: {
  headline: string;
  scale: number;
  color: string;
  fontFamily: string;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const lines = mobileHomeHeadlineLines(headline);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const media = window.matchMedia("(max-width: 767px)");

    const fit = () => {
      el.style.removeProperty("font-size");
      if (!media.matches) return;
      const available = el.clientWidth;
      const size = Number.parseFloat(window.getComputedStyle(el).fontSize);
      if (!available || !size) return;

      let widest = 0;
      el.querySelectorAll<HTMLElement>("[data-home-headline-line]").forEach((line) => {
        widest = Math.max(widest, line.getBoundingClientRect().width);
      });
      if (!widest) return;

      const max = Math.min(36, (36 * scale) / 100);
      const fitted = Math.min(max, ((available - 2) / widest) * size);
      el.style.setProperty("font-size", `${Math.floor(fitted * 10) / 10}px`, "important");
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    media.addEventListener("change", fit);
    void document.fonts?.ready.then(fit);
    document.fonts?.addEventListener("loadingdone", fit);

    return () => {
      observer.disconnect();
      media.removeEventListener("change", fit);
      document.fonts?.removeEventListener("loadingdone", fit);
      el.style.removeProperty("font-size");
    };
  }, [headline, scale, fontFamily]);

  const style = {
    ...homeHeadlineResponsiveStyle(headline, scale),
    color,
    fontFamily,
  } as CSSProperties;

  return (
    <h1
      ref={ref}
      className="home-hero-headline animate-[fadeUp_0.8s_ease_both] mt-2 w-full max-w-none whitespace-pre-line font-bold leading-[1.15] tracking-[-0.03em] sm:mt-3 md:mt-4"
      style={style}
    >
      <span className="home-headline-mobile">
        {lines.map((line, index) => (
          <span key={index} className="block">
            <span data-home-headline-line className="inline-block whitespace-nowrap">
              {line}
            </span>
          </span>
        ))}
      </span>
      <span className="home-headline-desktop">{headline}</span>
    </h1>
  );
}
