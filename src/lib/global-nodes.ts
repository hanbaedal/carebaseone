import { resolveHeroImageSrc } from "@/lib/home-hero";

export const GLOBAL_NODE_KEYS = ["korea", "usa", "china", "future"] as const;

export type GlobalNodeKey = (typeof GLOBAL_NODE_KEYS)[number];

export const GLOBAL_NODE_FALLBACK_IMAGES: Record<GlobalNodeKey, string> = {
  korea: "/images/site/global-korea.jpg",
  usa: "/images/site/global-usa.jpg",
  china: "/images/site/global-china.jpg",
  future: "/images/site/global-partnership.jpg",
};

export function globalNodeImagePath(key: GlobalNodeKey) {
  return `global.nodes.${key}.image`;
}

export function resolveGlobalNodeImageSrc(key: GlobalNodeKey, raw: string | undefined) {
  const value = (raw ?? "").trim();
  if (!value) return GLOBAL_NODE_FALLBACK_IMAGES[key];
  if (value.startsWith("http://") || value.startsWith("https://") || value.startsWith("/")) {
    return value;
  }
  return resolveHeroImageSrc(value);
}

export function splitGlobalNodeText(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const paragraphs: string[] = [];
  const items: string[] = [];
  for (const line of lines) {
    if (line.startsWith("- ") || line.startsWith("• ")) {
      items.push(line.slice(2).trim());
    } else {
      paragraphs.push(line);
    }
  }
  return { paragraphs, items };
}
