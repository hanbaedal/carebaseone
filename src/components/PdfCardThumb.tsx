"use client";

import { PdfPageCanvas } from "@/components/PdfPageCanvas";
import { useEffect, useRef, useState } from "react";

export function PdfCardThumb({ href, title }: { href: string; title: string }) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [width, setWidth] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible(true);
      },
      { rootMargin: "160px" },
    );
    observer.observe(node);
    const resize = new ResizeObserver(() => setWidth(node.clientWidth));
    resize.observe(node);
    return () => {
      observer.disconnect();
      resize.disconnect();
    };
  }, []);

  return (
    <span ref={rootRef} className="absolute inset-0 overflow-hidden bg-white" aria-hidden>
      {failed ? (
        <span className="flex h-full w-full items-center justify-center text-xs font-semibold tracking-wide text-brand-ink/60">
          PDF
        </span>
      ) : visible && width > 8 ? (
        <PdfPageCanvas
          href={href}
          page={1}
          zoom="page-width"
          fitWidth={width}
          className="h-full w-full overflow-hidden"
          onError={() => setFailed(true)}
        />
      ) : null}
      <span className="sr-only">{title}</span>
    </span>
  );
}
