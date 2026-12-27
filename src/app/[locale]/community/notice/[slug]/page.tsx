import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { findPostBySlug } from "@/lib/posts";
import { getApprovedMember } from "@/lib/member-session";
import { getSession } from "@/lib/session";
import { resolveLocale } from "@/lib/locale";

export const dynamic = "force-dynamic";

export default async function NoticeDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: paramLocale, slug } = await params;
  resolveLocale(paramLocale);
  const locale = await getLocale();
  const loc = locale === "en" || locale === "zh" ? locale : "ko";
  const post = await findPostBySlug(slug);
  if (!post || post.type !== "notice") notFound();

  if (post.visibility === "member") {
    const [member, staff] = await Promise.all([getApprovedMember(), getSession()]);
    if (!member && !staff) notFound();
  }

  const title = post.title[loc]?.trim() || post.title.ko;
  const body = post.body[loc]?.trim() || post.body.ko;

  return (
    <article className="mx-auto w-full max-w-[1200px] px-guest-gutter py-16">
      <h1 className="font-display text-3xl text-brand-ink">{title}</h1>
      <p className="mt-6 whitespace-pre-wrap text-base leading-8 text-brand-ink/75">
        {body}
      </p>
    </article>
  );
}
