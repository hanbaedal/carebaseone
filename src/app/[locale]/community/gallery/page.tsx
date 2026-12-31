import { CmsSectionHero } from "@/components/CmsSectionHero";
import { PublicMediaGalleryGrid } from "@/components/PublicMediaGalleryGrid";
import { resolveLocale } from "@/lib/locale";
import { GUEST_CONTENT_MAX } from "@/lib/guest-layout";
import { images } from "@/lib/site";
import { inheritedCommunityHero } from "@/lib/community-submenu-hero";
import { SectionTail } from "@/components/SectionTail";

export const dynamic = "force-dynamic";

export default async function GalleryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  resolveLocale((await params).locale);
  const hero = await inheritedCommunityHero(images.beauty);

  return (
    <div>
      <CmsSectionHero
        section="galleryPage"
        imageFallback={hero.imageFallback}
        gradientFallback={hero.gradientFallback}
      />
      <section className="bg-paper py-12 sm:py-16">
        <div className={`mx-auto w-full ${GUEST_CONTENT_MAX} px-guest-gutter`}>
          <PublicMediaGalleryGrid />
        </div>
      </section>
      <SectionTail section="community" />
    </div>
  );
}