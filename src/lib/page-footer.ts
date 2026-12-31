import { HOME_TEXT_COLORS } from "@/lib/home-hero";

export const PAGE_FOOTER_OPACITIES = [
  { key: "100", label: "100%", alpha: 1 },
  { key: "75", label: "75%", alpha: 0.75 },
  { key: "50", label: "50%", alpha: 0.5 },
  { key: "25", label: "25%", alpha: 0.25 },
  { key: "0", label: "투명", alpha: 0 },
] as const;

type OpacityKey = (typeof PAGE_FOOTER_OPACITIES)[number]["key"];

const TEXT_COLOR_IDS = new Set<string>(HOME_TEXT_COLORS.map((c) => c.id));

function footerColorHex(colorId: string) {
  return HOME_TEXT_COLORS.find((c) => c.id === colorId)?.hex ?? "#ffffff";
}

function footerColorLabel(colorId: string) {
  return HOME_TEXT_COLORS.find((c) => c.id === colorId)?.label ?? "흰색";
}

/** CMS에 저장되는 id (예: blue, blue-50, black-0) */
export type PageFooterBgId = string;

const FOOTER_BG_IDS = new Set<string>();
for (const c of HOME_TEXT_COLORS) {
  for (const o of PAGE_FOOTER_OPACITIES) {
    FOOTER_BG_IDS.add(o.alpha === 1 ? c.id : `${c.id}-${o.key}`);
  }
}

export const PAGE_FOOTER_BG_DEFAULT: PageFooterBgId = "white";

export function parseFooterBgParts(value: string | undefined) {
  const raw = (value ?? "").trim() || PAGE_FOOTER_BG_DEFAULT;
  const dash = raw.lastIndexOf("-");
  if (dash > 0) {
    const suffix = raw.slice(dash + 1);
    const colorId = raw.slice(0, dash);
    if (
      PAGE_FOOTER_OPACITIES.some((o) => o.key === suffix) &&
      TEXT_COLOR_IDS.has(colorId)
    ) {
      return { colorId, opacityKey: suffix as OpacityKey };
    }
  }
  if (TEXT_COLOR_IDS.has(raw)) {
    return { colorId: raw, opacityKey: "100" as OpacityKey };
  }
  return { colorId: "white", opacityKey: "100" as OpacityKey };
}

export function composeFooterBgId(colorId: string, opacityKey: OpacityKey): PageFooterBgId {
  if (opacityKey === "100") return colorId;
  return `${colorId}-${opacityKey}`;
}

export function parsePageFooterBg(
  value: string | undefined,
  fallback = PAGE_FOOTER_BG_DEFAULT,
): PageFooterBgId {
  const raw = (value ?? "").trim();
  if (FOOTER_BG_IDS.has(raw)) return raw;
  const { colorId, opacityKey } = parseFooterBgParts(raw);
  const id = composeFooterBgId(colorId, opacityKey);
  if (FOOTER_BG_IDS.has(id)) return id;
  return fallback;
}

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const n = Number.parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgba(hex: string, alpha: number) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** 공개·미리보기용 CSS background 값. 100%는 단색, 그 아래는 왼쪽 색이 오른쪽으로 갈수록 비치는 그라데이션 */
export function resolvePageFooterBackground(
  value: string | undefined,
  fallback = PAGE_FOOTER_BG_DEFAULT,
): string {
  const id = parsePageFooterBg(value, fallback);
  const { colorId, opacityKey } = parseFooterBgParts(id);
  const hex = footerColorHex(colorId);
  const opacity = PAGE_FOOTER_OPACITIES.find((o) => o.key === opacityKey)?.alpha ?? 1;
  if (opacity <= 0) return "transparent";
  if (opacity >= 1) return hex;
  return `linear-gradient(to right, ${rgba(hex, opacity)}, ${rgba(hex, 0)})`;
}

/** 그라데이션은 backgroundColor가 아니라 background로 칠합니다. */
export function pageFooterBackgroundStyle(bgCss: string) {
  return { background: bgCss };
}

/** @deprecated resolvePageFooterBackground 사용 */
export function resolvePageFooterBgHex(value: string | undefined, fallback = PAGE_FOOTER_BG_DEFAULT) {
  return resolvePageFooterBackground(value, fallback);
}

export function pageFooterBgLabel(value: string | undefined, fallback = PAGE_FOOTER_BG_DEFAULT) {
  const id = parsePageFooterBg(value, fallback);
  const { colorId, opacityKey } = parseFooterBgParts(id);
  const color = footerColorLabel(colorId);
  const opacity = PAGE_FOOTER_OPACITIES.find((o) => o.key === opacityKey)?.label ?? "100%";
  if (opacityKey === "100") return color;
  if (opacityKey === "0") return `${color} 투명`;
  return `${color} 그라데이션 ${opacity}`;
}

function luminance(r: number, g: number, b: number) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function textColorForRgba(r: number, g: number, b: number, a: number) {
  const er = r * a + 255 * (1 - a);
  const eg = g * a + 255 * (1 - a);
  const eb = b * a + 255 * (1 - a);
  return luminance(er, eg, eb) > 0.55 ? "#123a7a" : "#f4f0e6";
}

/** 배경(흰 바탕 기준 혼합) 대비 글자색. 그라데이션은 글자가 있는 왼쪽을 기준으로 합니다. */
export function pageFooterTextColor(bgCss: string) {
  if (bgCss === "transparent") return "#123a7a";
  const gradientMatch =
    /^linear-gradient\(to right,\s*rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\),\s*rgba\((\d+),\s*(\d+),\s*(\d+),\s*[\d.]+\)\)$/.exec(
      bgCss,
    );
  if (gradientMatch) {
    return textColorForRgba(
      Number(gradientMatch[1]),
      Number(gradientMatch[2]),
      Number(gradientMatch[3]),
      Number(gradientMatch[4]),
    );
  }
  const rgbaMatch = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(bgCss);
  if (rgbaMatch) {
    return textColorForRgba(
      Number(rgbaMatch[1]),
      Number(rgbaMatch[2]),
      Number(rgbaMatch[3]),
      Number(rgbaMatch[4]),
    );
  }
  const { r, g, b } = hexToRgb(bgCss);
  return luminance(r, g, b) > 0.55 ? "#123a7a" : "#f4f0e6";
}

function footerLeftAlpha(bgCss: string) {
  if (bgCss === "transparent") return 0;
  const gradientMatch =
    /^linear-gradient\(to right,\s*rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\),\s*rgba\((\d+),\s*(\d+),\s*(\d+),\s*[\d.]+\)\)$/.exec(
      bgCss,
    );
  if (gradientMatch) return Number(gradientMatch[4]);
  const rgbaMatch = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(bgCss);
  if (rgbaMatch) return Number(rgbaMatch[4]);
  return null;
}

/** 사진 위에 글자가 올라가도 읽히도록, 어두운 글자에만 밝은 그림자를 둡니다. */
export function pageFooterTextShadow(color: string) {
  return color === "#123a7a" ? "0 0 8px rgba(255,255,255,0.95), 0 1px 2px rgba(255,255,255,0.9)" : undefined;
}

/** 홈 사진 위처럼 왼쪽이 비치는 풋터는 밝은 글자와 어두운 그림자를 씁니다. */
export function pageFooterTextAppearance(bgCss: string, overPhoto = false) {
  const leftAlpha = footerLeftAlpha(bgCss);
  if (overPhoto && leftAlpha !== null && leftAlpha < 0.55) {
    return {
      color: "#f7f4ec",
      textShadow: "0 1px 2px rgba(0,0,0,0.8), 0 0 12px rgba(0,0,0,0.55)",
    };
  }
  const color = pageFooterTextColor(bgCss);
  return { color, textShadow: pageFooterTextShadow(color) };
}

export function pageFooterPaths(section: string) {
  return {
    bg: `${section}.footerBg`,
  } as const;
}