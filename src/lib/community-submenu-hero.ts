import { getTranslations } from "next-intl/server";
import { resolveHeroImageSrc } from "@/lib/home-hero";

/** 커뮤니티 하위 히어로가 비어 있으면 허브 배경·그라데이션을 그대로 씁니다. */
export async function inheritedCommunityHero(staticFallback: string) {
  const t = await getTranslations("community");
  const imageRaw = t("heroImage").trim();
  const gradient = t("heroGradient").trim();
  return {
    imageFallback: imageRaw ? resolveHeroImageSrc(imageRaw) : staticFallback,
    gradientFallback: gradient || "default",
  };
}
