import { HOME_TEXT_COLORS } from "@/lib/home-hero";

export const HERO_GRADIENT_STRENGTHS = [
  { key: "100", label: "100%", alpha: 1 },
  { key: "75", label: "75%", alpha: 0.75 },
  { key: "50", label: "50%", alpha: 0.5 },
  { key: "25", label: "25%", alpha: 0.25 },
  { key: "0", label: "없음", alpha: 0 },
] as const;

export const HERO_GRADIENT_DIRECTIONS = [
  { key: "ltr", label: "왼쪽 → 오른쪽" },
  { key: "rtl", label: "오른쪽 → 왼쪽" },
] as const;

type StrengthKey = (typeof HERO_GRADIENT_STRENGTHS)[number]["key"];
type DirectionKey = (typeof HERO_GRADIENT_DIRECTIONS)[number]["key"];

const COLOR_IDS = new Set<string>(HOME_TEXT_COLORS.map((c) => c.id));

/** 지금 하위 페이지에 고정되어 있던 배경 그라데이션 */
export const HERO_GRADIENT_DEFAULT_CSS =
  "linear-gradient(to right, rgba(18, 58, 122, 0.8), rgba(18, 58, 122, 0.45) 50%, rgba(18, 58, 122, 0))";

export function defaultHeroGradient(section: string, sharpHero = false) {
  if (section === "home" || section === "about" || sharpHero) return "none";
  return "default";
}

export function heroGradientPath(section: string, productCategory?: string | null) {
  if (productCategory) return `product.categories.${productCategory}.heroGradient`;
  return `${section}.heroGradient`;
}

function colorHex(colorId: string) {
  return HOME_TEXT_COLORS.find((c) => c.id === colorId)?.hex ?? "#123a7a";
}

function colorLabel(colorId: string) {
  return HOME_TEXT_COLORS.find((c) => c.id === colorId)?.label ?? "남색";
}

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  const n = Number.parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgba(hex: string, alpha: number) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function parseHeroGradientParts(value: string | undefined, fallback: string) {
  const raw = (value ?? "").trim() || fallback;
  if (raw === "none" || raw === "default") {
    return { kind: raw, colorId: "blue", strengthKey: "0" as StrengthKey, direction: "ltr" as DirectionKey };
  }
  const parts = raw.split("-");
  const direction = parts.at(-1) === "rtl" || parts.at(-1) === "ltr" ? (parts.pop() as DirectionKey) : "ltr";
  const strength = parts.length > 1 && HERO_GRADIENT_STRENGTHS.some((item) => item.key === parts.at(-1))
    ? (parts.pop() as StrengthKey)
    : "100";
  const colorId = parts.join("-");
  if (!COLOR_IDS.has(colorId)) {
    return parseHeroGradientParts(fallback === raw ? "none" : fallback, "none");
  }
  return { kind: "custom" as const, colorId, strengthKey: strength, direction };
}

export function composeHeroGradient(
  colorId: string,
  strengthKey: StrengthKey,
  direction: DirectionKey,
) {
  if (strengthKey === "0") return "none";
  if (strengthKey === "100") return direction === "rtl" ? `${colorId}-rtl` : colorId;
  return `${colorId}-${strengthKey}-${direction}`;
}

export function parseHeroGradient(value: string | undefined, fallback: string) {
  const raw = (value ?? "").trim();
  if (!raw) return fallback;
  const parsed = parseHeroGradientParts(raw, fallback);
  if (parsed.kind === "none" || parsed.kind === "default") return parsed.kind;
  return composeHeroGradient(parsed.colorId, parsed.strengthKey, parsed.direction);
}

export type HeroGradientView = {
  /** 기존 고정 룩 — 사진을 55%로 낮춤 */
  dimImage: boolean;
  overlay: string | null;
};

export function resolveHeroGradientView(
  value: string | undefined,
  fallback: string,
): HeroGradientView {
  const id = parseHeroGradient(value, fallback);
  if (id === "none") return { dimImage: false, overlay: null };
  if (id === "default") return { dimImage: true, overlay: HERO_GRADIENT_DEFAULT_CSS };
  const { colorId, strengthKey, direction } = parseHeroGradientParts(id, fallback);
  const hex = colorHex(colorId);
  const alpha = HERO_GRADIENT_STRENGTHS.find((item) => item.key === strengthKey)?.alpha ?? 1;
  if (alpha <= 0) return { dimImage: false, overlay: null };
  if (alpha >= 1) return { dimImage: false, overlay: hex };
  const fade = direction === "rtl" ? "to left" : "to right";
  return {
    dimImage: false,
    overlay: `linear-gradient(${fade}, ${rgba(hex, alpha)}, ${rgba(hex, 0)})`,
  };
}

export function heroGradientLabel(value: string | undefined, fallback: string) {
  const id = parseHeroGradient(value, fallback);
  if (id === "none") return "없음";
  if (id === "default") return "기본";
  const { colorId, strengthKey, direction } = parseHeroGradientParts(id, fallback);
  const color = colorLabel(colorId);
  if (strengthKey === "100") return color;
  const dir = direction === "rtl" ? "오른쪽에서 왼쪽" : "왼쪽에서 오른쪽";
  return `${color} ${strengthKey}% · ${dir}`;
}
