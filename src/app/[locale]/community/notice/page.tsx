import { getLocale } from "next-intl/server";
import { CmsSectionHero } from "@/components/CmsSectionHero";
import { NoticePostsTable } from "@/components/NoticePostsTable";
import { listPosts } from "@/lib/posts";
import { getApprovedMember } from "@/lib/member-session";
import { resolveLocale } from "@/lib/locale";
import { GUEST_CONTENT_MAX } from "@/lib/guest-layout";
import { images } from "@/lib/site";
import { inheritedCommunityHero } from "@/lib/community-submenu-hero";
import { SectionTail } from "@/components/SectionTail";

export const dynamic = "force-dynamic";

export default async function NoticePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  resolveLocale((await params).locale);
  const locale = await getLocale();
  const member = await getApprovedMember();
  const items = await listPosts("notice", Boolean(member));
  const hero = await inheritedCommunityHero(images.close);

  return (
    <div>
      <CmsSectionHero
        section="noticePage"
        imageFallback={hero.imageFallback}
        gradientFallback={hero.gradientFallback}
      />
      <section className="bg-paper py-12 sm:py-16">
        <div className={`mx-auto w-full ${GUEST_CONTENT_MAX} px-guest-gutter`}>
          <NoticePostsTable items={items} locale={locale} />
        </div>
      </section>
      <SectionTail section="community" />
    </div>
  );
}