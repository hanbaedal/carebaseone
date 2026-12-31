import { MediaAwareImage } from "@/components/MediaAwareImage";
import { getTranslations } from "next-intl/server";
import { images } from "@/lib/site";
import { HeroGradientLayer, heroImageDimClass } from "@/components/HeroGradientLayer";
import { GUEST_HERO_FRAME } from "@/lib/guest-layout";
import { defaultHeroGradient, resolveHeroGradientView } from "@/lib/hero-gradient";
import {
  cmsMediaSlugFromValue,
  homeHeadlineFontSizeFluid,
  homeKickerFontSizeFluid,
  homeLedeFontSizeFluid,
  parseHomeScale,
  resolveAboutHeroSrc,
  resolveHeroImageSrc,
  resolveHomeFontFamily,
  resolveHomeTextColorHex,
  defaultColorForTextPath,
  defaultFontForTextPath,
} from "@/lib/home-hero";

type HeroTextKey = "kicker" | "title" | "lede";

type CmsHeroSection =
  | "about"
  | "aboutGreeting"
  | "aboutFeatures"
  | "solution"
  | "global"
  | "business"
  | "product"
  | "technology"
  | "patents"
  | "certifications"
  | "researchPage"
  | "community"
  | "noticePage"
  | "archivePage"
  | "galleryPage"
  | "contact";

export async function CmsSectionHero({
  section,
  imageFallback = images.hero,
  showLede = true,
  gradientFallback,
  copy,
}: {
  section: CmsHeroSection;
  imageFallback?: string;
  showLede?: boolean;
  /** 값이 비어 있을 때 쓸 그라데이션. 커뮤니티 하위가 허브 설정을 이어받을 때 사용 */
  gradientFallback?: string;
  /** 하위 페이지(공지 등) — 커뮤니티 히어로 스타일 유지, 문구만 교체 */
  copy?: { kicker?: string; title?: string; lede?: string };
}) {
  const t = await getTranslations(section);

  const heroRaw = t("heroImage");
  const sharpHero = section === "about";
  const storedGradient = t("heroGradient");
  const heroGradient = storedGradient?.trim() ? storedGradient : (gradientFallback ?? "");
  const heroGradientFallback =
    gradientFallback?.trim() || defaultHeroGradient(section, sharpHero);
  const heroGradientView = resolveHeroGradientView(heroGradient, heroGradientFallback);
  const heroSrc = sharpHero
    ? resolveAboutHeroSrc(heroRaw, imageFallback)
    : heroRaw?.trim()
      ? resolveHeroImageSrc(heroRaw)
      : imageFallback;

  function styleFor(key: HeroTextKey | "body") {
    const textPath = `${section}.${key}`;
    const scale = parseHomeScale(t(`${key}Scale`));
    const color = resolveHomeTextColorHex(t(`${key}Color`), defaultColorForTextPath(textPath));
    const family = resolveHomeFontFamily(t(`${key}Font`), defaultFontForTextPath(textPath));
    const fontSize =
      key === "kicker"
        ? homeKickerFontSizeFluid(scale)
        : key === "title"
          ? homeHeadlineFontSizeFluid(scale)
          : homeLedeFontSizeFluid(scale);
    return { fontSize, color, fontFamily: family };
  }

  const kicker = copy?.kicker ?? t("kicker");
  const title = copy?.title ?? t("title");
  const lede = showLede ? (copy?.lede ?? t("lede")) : "";

  const hasHeroText = Boolean(kicker.trim() || title.trim() || (showLede && lede.trim()));

  if (sharpHero) {
    return (
      <section className="bg-paper">
        <div className="relative mx-auto w-full max-w-[1200px] bg-paper">
          <MediaAwareImage
            src={heroSrc}
            mediaSlug={cmsMediaSlugFromValue(heroRaw)}
            alt=""
            priority
            variant="original"
            className="block h-auto w-full border border-brand-ink/30"
          />
          <HeroGradientLayer value={heroGradient} fallback={heroGradientFallback} />
          {hasHeroText ? (
            <div className="absolute inset-x-0 bottom-0 flex flex-col justify-end px-guest-gutter pb-8 pt-10">
              {kicker.trim() ? (
                <p className="font-semibold tracking-[0.22em]" style={styleFor("kicker")}>
                  {kicker}
                </p>
              ) : null}
              {title.trim() ? (
                <h1
                  className="mt-4 max-w-3xl whitespace-pre-line font-display leading-tight"
                  style={styleFor("title")}
                >
                  {title}
                </h1>
              ) : null}
              {showLede && lede.trim() ? (
                <p
                  className="mt-6 max-w-4xl whitespace-pre-line text-left leading-8"
                  style={styleFor("lede")}
                >
                  {lede}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section className="bg-paper">
      <div className={`${GUEST_HERO_FRAME} min-h-[56vh] bg-brand-ink text-white`}>
        <MediaAwareImage
          src={heroSrc}
          mediaSlug={cmsMediaSlugFromValue(heroRaw)}
          alt=""
          fill
          priority
          className={heroImageDimClass(heroGradientView.dimImage, "object-cover object-center")}
        />
        <HeroGradientLayer value={heroGradient} fallback={heroGradientFallback} />
        <div className="relative flex min-h-[56vh] w-full flex-col justify-end px-guest-gutter pb-16 pt-28">
          <p className="font-semibold tracking-[0.22em]" style={styleFor("kicker")}>
            {kicker}
          </p>
          <h1
            className="mt-4 max-w-3xl whitespace-pre-line font-display leading-tight"
            style={styleFor("title")}
          >
            {title}
          </h1>
          {showLede && lede.trim() ? (
            <p
              className="mt-6 max-w-4xl whitespace-pre-line text-left leading-8"
              style={styleFor("lede")}
            >
              {lede}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
