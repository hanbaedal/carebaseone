import type { PDFDocumentProxy } from "pdfjs-dist";

const documents = new Map<string, Promise<PDFDocumentProxy>>();

async function pdfjs() {
  const lib = await import("pdfjs-dist");
  lib.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  return lib;
}

/** 같은 PDF는 카드와 미리보기 창에서 한 번만 받습니다. */
export function loadPdfDocument(href: string) {
  const cached = documents.get(href);
  if (cached) return cached;
  const pending = pdfjs().then((lib) =>
    lib.getDocument({
      url: href,
      withCredentials: true,
      cMapUrl: "/pdfjs/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "/pdfjs/standard_fonts/",
    }).promise,
  );
  documents.set(href, pending);
  pending.catch(() => {
    documents.delete(href);
  });
  return pending;
}

export type PdfZoom = "page-fit" | "page-width" | "100" | "125" | "150";

export function pdfRenderScale(
  zoom: PdfZoom,
  pageWidth: number,
  pageHeight: number,
  boxWidth: number,
  boxHeight: number,
) {
  const width = Math.max(1, boxWidth);
  const height = Math.max(1, boxHeight);
  if (zoom === "page-fit") {
    return Math.max(0.2, Math.min(width / pageWidth, height / pageHeight));
  }
  if (zoom === "page-width") {
    return Math.max(0.2, width / pageWidth);
  }
  return Math.max(0.2, Number(zoom) / 100);
}
