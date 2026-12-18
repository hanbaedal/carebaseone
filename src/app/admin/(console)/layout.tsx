import Link from "next/link";
import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { CmsLayoutGate } from "@/components/admin/CmsLayoutGate";
import { LOGIN_PATH } from "@/lib/login-path";
import { getCmsMessages } from "@/lib/content";
import { getApprovedMember } from "@/lib/member-session";
import { getSession } from "@/lib/session";
import { getSiteBrand } from "@/lib/site-brand";
import { mongoConnectHint } from "@/lib/mongo-error-hint";
import { findUser } from "@/lib/users";
import type { AbstractIntlMessages } from "next-intl";

export const dynamic = "force-dynamic";

export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect(LOGIN_PATH);

  let user;
  try {
    user = await findUser(session.username);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[CAREBASE admin layout db]", message);
    return (
      <main className="mx-auto max-w-lg space-y-2 px-4 py-8 text-sm">
        <p>데이터베이스에 연결할 수 없습니다.</p>
        <p className="text-[11px] leading-5 text-ink/55">{mongoConnectHint(message)}</p>
        <p className="text-[11px] text-ink/45">
          점검:{" "}
          <Link href="/api/health/db" className="text-brand underline">
            /api/health/db
          </Link>
        </p>
      </main>
    );
  }
  if (!user || user.disabled) {
    // 쿠키 삭제는 Server Component에서 불가 → Route Handler에서 세션을 지우고 로그인으로 보냅니다.
    redirect("/api/admin/session-expire");
  }

  const brand = await getSiteBrand();
  setRequestLocale("ko");
  const messages = (await getCmsMessages("ko")) as AbstractIntlMessages;
  const member = await getApprovedMember();

  return (
    <CmsLayoutGate
      role={user.role}
      username={user.username}
      siteName={brand.siteName}
      tagline={brand.tagline}
      memberName={member?.name ?? null}
      staffRole={user.role}
      messages={messages}
    >
      {children}
    </CmsLayoutGate>
  );
}
