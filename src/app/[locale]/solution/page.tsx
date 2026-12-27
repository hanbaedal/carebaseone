import { MediaAwareImage } from "@/components/MediaAwareImage";
import { getTranslations } from "next-intl/server";
import { CmsSectionHero } from "@/components/CmsSectionHero";
import { CtaLink } from "@/components/CtaLink";
import { images } from "@/lib/site";
import { resolveLocale } from "@/lib/locale";
import { SectionTail } from "@/components/SectionTail";
import { cmsMediaSlugFromValue } from "@/lib/home-hero";
import { cmsTypoStyleFromT } from "@/lib/cms-typography-styles";
import {
  SOLUTION_ITEM_KEYS,
  resolveSolutionItemImageSrc,
} from "@/lib/solution-items";

export default async function SolutionPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  resolveLocale((await params).locale);
  const t = await getTranslations();
  const tSolution = await getTranslations("solution");
  const tr = tSolution as unknown as (key: string) => string;

  return (
    <div>
      <CmsSectionHero section="solution" imageFallback={images.wellness} />
      <section className="mx-auto max-w-[1200px] px-guest-gutter py-20">
        <div className="grid gap-16">
          {SOLUTION_ITEM_KEYS.map((key, index) => {
            const imageRaw = t(`solution.items.${key}.image`);
            const imageSrc = resolveSolutionItemImageSrc(key, imageRaw);
            return (
              <article
                key={key}
                className="grid items-center gap-10 md:grid-cols-2"
              >
                <div
                  className={`relative aspect-[4/3] overflow-hidden ${
                    index % 2 === 1 ? "md:order-2" : ""
                  }`}
                >
                  <MediaAwareImage
                    src={imageSrc}
                    mediaSlug={cmsMediaSlugFromValue(imageRaw)}
                    alt=""
                    fill
                    className="object-cover"
                  />
                </div>
                <div>
                  <p className="text-[11px] tracking-[0.28em] text-sage">
                    {String(index + 1).padStart(2, "0")}
                  </p>
                  <h2
                    className="font-display mt-3 text-4xl"
                    style={cmsTypoStyleFromT("solution", `items.${key}.title`, tr)}
                  >
                    {t(`solution.items.${key}.title`)}
                  </h2>
                  <p
                    className="mt-5 max-w-md text-base leading-8 text-ink/70"
                    style={cmsTypoStyleFromT("solution", `items.${key}.text`, tr)}
                  >
                    {t(`solution.items.${key}.text`)}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
        <div className="mt-16">
          <CtaLink href="/product" variant="light">
            {t("nav.product")}
          </CtaLink>
        </div>
      </section>
      <SectionTail section="solution" />
    </div>
  );
}
