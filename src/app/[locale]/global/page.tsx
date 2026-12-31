import { MediaAwareImage } from "@/components/MediaAwareImage";
import { getTranslations } from "next-intl/server";
import { CmsSectionHero } from "@/components/CmsSectionHero";
import { CtaLink } from "@/components/CtaLink";
import { GlobalNodeCopy } from "@/components/GlobalNodeCopy";
import { images } from "@/lib/site";
import { resolveLocale } from "@/lib/locale";
import { SectionTail } from "@/components/SectionTail";
import { cmsMediaSlugFromValue } from "@/lib/home-hero";
import { cmsTypoStyleFromT } from "@/lib/cms-typography-styles";
import {
  GLOBAL_NODE_KEYS,
  resolveGlobalNodeImageSrc,
} from "@/lib/global-nodes";

export default async function GlobalPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  resolveLocale((await params).locale);
  const t = await getTranslations();
  const tGlobal = await getTranslations("global");
  const tr = tGlobal as unknown as (key: string) => string;

  return (
    <div>
      <CmsSectionHero section="global" imageFallback={images.close} />
      <section className="mx-auto grid max-w-[1200px] gap-10 px-guest-gutter py-20 md:grid-cols-2">
        {GLOBAL_NODE_KEYS.map((key) => {
          const imageRaw = t(`global.nodes.${key}.image`);
          const imageSrc = resolveGlobalNodeImageSrc(key, imageRaw);
          return (
            <article key={key}>
              <div className="relative aspect-[16/7] overflow-hidden">
                <MediaAwareImage
                  src={imageSrc}
                  mediaSlug={cmsMediaSlugFromValue(imageRaw)}
                  alt=""
                  fill
                  className="object-cover"
                />
              </div>
              <h2
                className="font-display mt-5 text-2xl leading-snug md:text-[1.7rem]"
                style={cmsTypoStyleFromT("global", `nodes.${key}.title`, tr)}
              >
                {t(`global.nodes.${key}.title`)}
              </h2>
              <GlobalNodeCopy
                className="mt-2 text-ink/70"
                style={cmsTypoStyleFromT("global", `nodes.${key}.text`, tr)}
                text={t(`global.nodes.${key}.text`)}
              />
            </article>
          );
        })}
      </section>
      <section className="px-guest-gutter pb-20">
        <div className="mx-auto max-w-[1200px]">
          <CtaLink href="/business">{t("cta.partner")}</CtaLink>
        </div>
      </section>
      <SectionTail section="global" />
    </div>
  );
}
