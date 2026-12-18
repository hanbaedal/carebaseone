import { Link } from "@/i18n/navigation";
import { MemberSignupForm } from "@/components/member/MemberSignupForm";
import { resolveLocale } from "@/lib/locale";
import { getOauthDraft } from "@/lib/oauth-draft";

export default async function MemberSignupPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ oauth?: string }>;
}) {
  resolveLocale((await params).locale);
  const query = await searchParams;
  const draft = await getOauthDraft();
  const providerLabel = draft?.provider === "kakao" ? "카카오" : draft?.provider === "google" ? "구글" : "";

  return (
    <div className="mx-auto max-w-lg px-guest-gutter py-16">
      <h1 className="font-display text-3xl text-brand-ink">회원가입</h1>
      <p className="mt-2 text-sm text-brand-ink/65">
        {providerLabel
          ? `${providerLabel} 인증이 완료되었습니다. 수기 가입과 같은 상세 정보를 입력하면 관리자 승인을 기다립니다.`
          : "신청 후 관리자 승인이 필요합니다. 전화번호 인증 후 한 번호당 회원 하나만 등록됩니다."}
      </p>
      {query.oauth === "missing" ? (
        <p className="mt-3 text-sm text-red-700">소셜 로그인 설정이 없습니다.</p>
      ) : null}
      <div className="mt-6 rounded-2xl border border-line bg-white p-6">
        <MemberSignupForm
          defaultName={draft?.name && draft.name !== "카카오 회원" ? draft.name : ""}
          defaultEmail={draft && !draft.email.includes("@kakao.oauth") ? draft.email : ""}
        />
      </div>
      <p className="mt-6 text-sm text-brand-ink/60">
        이미 계정이 있으신가요?{" "}
        <Link href="/login" className="text-brand">
          로그인
        </Link>
      </p>
    </div>
  );
}
