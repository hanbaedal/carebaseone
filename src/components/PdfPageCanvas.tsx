"use client";

import { loadPdfDocument, pdfRenderScale, type PdfZoom } from "@/lib/pdf-document";
import { useEffect, useRef, useState } from "react";

export function PdfPageCanvas({
  href,
  page,
  zoom,
  fitWidth,
  className,
  onPageCount,
  onError,
}: {
  href: string;
  page: number;
  zoom: PdfZoom;
  /** 카드 미리보기처럼 가로 폭에 맞출 때 */
  fitWidth?: number;
  className?: string;
  onPageCount?: (count: number) => void;
  onError?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const onPageCountRef = useRef(onPageCount);
  const onErrorRef = useRef(onError);
  const [measured, setMeasured] = useState({ width: 0, height: 0 });
  const box = fitWidth
    ? { width: fitWidth, height: Math.round(fitWidth * 1.35) }
    : measured;

  useEffect(() => {
    onPageCountRef.current = onPageCount;
    onErrorRef.current = onError;
  }, [onPageCount, onError]);

  useEffect(() => {
    if (fitWidth) return;
    const node = boxRef.current;
    if (!node) return;
    const observer = new ResizeObserver(() => {
      setMeasured({ width: node.clientWidth, height: node.clientHeight });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [fitWidth]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || box.width < 8) return;
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    void (async () => {
      try {
        const pdf = await loadPdfDocument(href);
        if (cancelled) return;
        onPageCountRef.current?.(pdf.numPages);
        const pageNumber = Math.min(Math.max(1, page), pdf.numPages);
        const pdfPage = await pdf.getPage(pageNumber);
        if (cancelled) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const scale = fitWidth
          ? Math.max(0.2, fitWidth / base.width)
          : pdfRenderScale(zoom, base.width, base.height, box.width - 16, box.height - 16);
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = pdfPage.getViewport({ scale: scale * pixelRatio });
        const cssViewport = pdfPage.getViewport({ scale });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;
        const context = canvas.getContext("2d");
        if (!context) return;
        renderTask = pdfPage.render({ canvasContext: context, viewport });
        await renderTask.promise;
      } catch (error) {
        if (cancelled) return;
        if (error instanceof Error && error.name === "RenderingCancelledException") return;
        onErrorRef.current?.();
      }
    })();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [href, page, zoom, box.width, box.height, fitWidth]);

  return (
    <div ref={boxRef} className={className}>
      <canvas ref={canvasRef} className="mx-auto block bg-white" />
    </div>
  );
}
