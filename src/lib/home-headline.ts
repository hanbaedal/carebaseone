import type { CSSProperties } from "react";
import { homeHeadlineFontSizeFluid } from "@/lib/home-hero";

function charWidth(char: string) {
  if (/\s/.test(char)) return 0.3;
  if (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/.test(char)) return 1;
  if (/[MWmw@%]/.test(char)) return 0.95;
  if (/[A-Z0-9]/.test(char)) return 0.74;
  if (/[iljI.,:;'!|]/.test(char)) return 0.32;
  if (/[frt()\[\]-]/.test(char)) return 0.42;
  return 0.6;
}

function lineWidth(line: string) {
  return Array.from(line).reduce((sum, char) => sum + charWidth(char), 0);
}

/** 모바일 홈 제목을 두 줄로 나누기 위한 줄 목록. CMS에 저장된 줄바꿈은 유지합니다. */
export function mobileHomeHeadlineLines(headline: string): string[] {
  const lines = headline
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length !== 1) return lines;

  const text = lines[0];
  const comma = text.search(/[,，]/);
  if (comma > 0 && comma < text.length - 1) {
    const first = text.slice(0, comma).trim();
    const second = text.slice(comma + 1).trim();
    if (first && second) return [first, second];
  }

  const words = text.split(/\s+/);
  if (words.length > 1) {
    let best = [text];
    let bestWidth = Infinity;
    for (let i = 1; i < words.length; i++) {
      const pair = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
      const width = Math.max(...pair.map(lineWidth));
      if (width < bestWidth) {
        best = pair;
        bestWidth = width;
      }
    }
    return best;
  }

  const chars = Array.from(text);
  if (chars.length > 10) {
    const middle = Math.ceil(chars.length / 2);
    return [chars.slice(0, middle).join(""), chars.slice(middle).join("")];
  }
  return [text];
}

export function homeHeadlineResponsiveStyle(headline: string, scale: number): CSSProperties {
  const lines = mobileHomeHeadlineLines(headline);
  const widest = Math.max(1, ...lines.map(lineWidth));
  return {
    "--home-headline-desktop": homeHeadlineFontSizeFluid(scale),
    "--home-headline-units": (widest * 1.04).toFixed(2),
    "--home-headline-mobile-max": `${Math.min(36, (36 * scale) / 100)}px`,
  } as CSSProperties;
}
