"use client";

import { useRouter } from "@/i18n/navigation";

export function SocialPendingModal({ open }: { open: boolean }) {
  const router = useRouter();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="social-pending-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <h2 id="social-pending-title" className="text-base font-semibold text-brand-ink">
          소셜 가입이 접수되었습니다.
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-brand-ink/70">
          관리자 승인 후 로그인해 주세요.
        </p>
        <button
          type="button"
          className="mt-6 w-full rounded-full bg-brand px-4 py-2.5 text-sm font-semibold text-white"
          onClick={() => router.replace("/login")}
        >
          확인
        </button>
      </div>
    </div>
  );
}
