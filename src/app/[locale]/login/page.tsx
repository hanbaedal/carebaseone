import { redirect, Link } from "@/i18n/navigation";
import NextLink from "next/link";
import { SocialPendingModal } from "@/components/SocialPendingModal";
import { UnifiedLoginForm } from "@/components/UnifiedLoginForm";
import { getApprovedMember } from "@/lib/member-session";
import { getSession } from "@/lib/session";
import { googleConfigured, kakaoConfigured } from "@/lib/oauth";
import { resolveLocale } from "@/lib/locale";

export default async function UnifiedLoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ oauth?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const loc = resolveLocale(locale);

  const staff = await getSession();
  const member = await getApprovedMember();
  if (staff || member) redirect({ href: "/sitemap", locale: loc });

  const kakao = kakaoConfigured();
  const google = googleConfigured();

  const oauthError = query.oauth === "error";

  return (
    <div className="mx-auto max-w-md px-guest-gutter py-16">
      <h1 className="font-display text-3xl text-brand-ink">로그인</h1>
      <p className="mt-2 text-sm leading-relaxed text-brand-ink/60">
        회원·관리자·슈퍼바이저 모두 이 화면에서 로그인합니다. 운영자 계정을 먼저 확인한 뒤 회원
        계정을 조회합니다.
      </p>
      {oauthError ? <p className="mt-3 text-sm text-red-700">소셜 로그인에 실패했습니다.</p> : null}
      <SocialPendingModal open={query.oauth === "pending"} />
      <div className="mt-6 rounded-2xl border border-line bg-white p-6">
        <UnifiedLoginForm />
      </div>
      <div className="mt-4 grid gap-2">
        <p className="text-xs text-brand-ink/55">또는 소셜 계정으로 가입·로그인</p>
        <div className="flex gap-3">
          <NextLink
            href="/api/auth/kakao"
            aria-label="카카오로 로그인"
            title="카카오로 로그인"
            className="inline-flex size-12 items-center justify-center rounded-full border border-[#FEE500] bg-[#FEE500] text-[#191919]"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
              <path
                fill="currentColor"
                d="M12 3C6.48 3 2 6.55 2 10.93c0 2.8 1.86 5.26 4.66 6.67l-.95 3.48a.4.4 0 0 0 .6.45l4.08-2.7c.52.07 1.06.1 1.61.1 5.52 0 10-3.55 10-7.93S17.52 3 12 3z"
              />
            </svg>
          </NextLink>
          <NextLink
            href="/api/auth/google"
            aria-label="Google로 로그인"
            title="Google로 로그인"
            className="inline-flex size-12 items-center justify-center rounded-full border border-line bg-white"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
              <path fill="#4285F4" d="M23.5 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.65z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.1-6.72-4.93H1.28v3.09A12 12 0 0 0 12 24z" />
              <path fill="#FBBC05" d="M5.28 14.31A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.58.38-2.31V6.6H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.4l4-3.09z" />
              <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.14 15.23 0 12 0A12 12 0 0 0 1.28 6.6l4 3.09C6.23 6.87 8.88 4.77 12 4.77z" />
            </svg>
          </NextLink>
        </div>
        {!kakao || !google ? (
          <p className="text-xs text-brand-ink/45">
            {!kakao ? "카카오 REST API 키가 없습니다. " : ""}
            {!google ? "구글 클라이언트 ID·시크릿이 없습니다." : ""}
          </p>
        ) : null}
      </div>
      <p className="mt-6 text-sm text-brand-ink/60">
        계정이 없으신가요?{" "}
        <Link href="/member/signup" className="text-brand">
          회원가입
        </Link>
      </p>
    </div>
  );
}