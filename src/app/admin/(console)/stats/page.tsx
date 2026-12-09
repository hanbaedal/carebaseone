import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { getDashboard, type RoleBucket } from "@/lib/stats";
import { formatKoreaDateTime } from "@/lib/korea-time";

export const dynamic = "force-dynamic";

const actionLabel: Record<string, string> = {
  login: "로그인",
  "login-failed": "로그인 실패",
  "save-content": "내용 저장",
  "create-admin": "관리자 생성",
  "update-admin": "관리자 수정",
};

const ROLE_META: { key: RoleBucket; label: string; sub: string; bar: string; badge: string }[] = [
  {
    key: "guest",
    label: "게스트",
    sub: "비로그인 방문자",
    bar: "bg-forest",
    badge: "bg-forest/10 text-forest",
  },
  {
    key: "member",
    label: "업체",
    sub: "승인 회원 · 파트너",
    bar: "bg-sky-600",
    badge: "bg-sky-100 text-sky-800",
  },
  {
    key: "admin",
    label: "관리자",
    sub: "운영 관리자",
    bar: "bg-amber-500",
    badge: "bg-amber-100 text-amber-800",
  },
  {
    key: "supervisor",
    label: "슈퍼바이저",
    sub: "최고 관리자",
    bar: "bg-rose-600",
    badge: "bg-rose-100 text-rose-800",
  },
];

function countOf(rows: { _id: string; count: number }[], id: string) {
  return rows.find((row) => row._id === id)?.count ?? 0;
}

function sumRoles(counts: Record<RoleBucket, number>) {
  return counts.guest + counts.member + counts.admin + counts.supervisor;
}

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const session = await getSession();
  if (session?.role !== "supervisor") redirect("/admin");

  const { days: daysParam } = await searchParams;
  const parsedDays = Number(daysParam);
  const stats = await getDashboard(parsedDays);

  const peak = Math.max(...stats.daily.map((row) => row.total), 1);
  const todayAll = sumRoles(stats.byRoleToday);
  const periodAll = sumRoles(stats.byRolePeriod);
  const totalAll = sumRoles(stats.byRoleTotal);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-sm font-semibold text-brand-ink">접속·이용 통계</h1>
          <p className="text-[11px] text-ink/55">
            게스트 · 업체 · 관리자 · 슈퍼바이저 역할별 접속 현황 (최근 {stats.days}일 기준)
          </p>
        </div>
        <div className="flex items-center gap-1">
          {[7, 30, 90].map((d) => (
            <Link
              key={d}
              href={`/admin/stats?days=${d}`}
              className={`rounded border px-2.5 py-1 text-xs ${
                stats.days === d
                  ? "border-forest bg-forest text-cream"
                  : "border-ink/15 bg-white text-ink/70 hover:bg-ink/5"
              }`}
            >
              최근 {d}일
            </Link>
          ))}
        </div>
      </div>

      {/* 역할별 요약 카드 */}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
        {ROLE_META.map((role) => (
          <div key={role.key} className="rounded border border-ink/10 bg-white px-3 py-2.5">
            <div className="flex items-center justify-between gap-1">
              <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${role.badge}`}>
                {role.label}
              </span>
              <span className="text-[10px] text-ink/45">{role.sub}</span>
            </div>
            <p className="mt-2 text-xl font-semibold text-brand-ink">
              {stats.byRolePeriod[role.key].toLocaleString()}
            </p>
            <p className="mt-0.5 text-[11px] text-ink/55">
              오늘 {stats.byRoleToday[role.key].toLocaleString()} · 누적{" "}
              {stats.byRoleTotal[role.key].toLocaleString()}
            </p>
          </div>
        ))}
        <div className="col-span-2 rounded border border-ink/10 bg-white px-3 py-2.5 lg:col-span-1">
          <div className="flex items-center justify-between gap-1">
            <span className="rounded bg-ink/10 px-1.5 py-0.5 text-[11px] font-medium text-ink/80">
              전체 합계
            </span>
            <span className="text-[10px] text-ink/45">오늘 로그인 {stats.loginsToday}</span>
          </div>
          <p className="mt-2 text-xl font-semibold text-brand-ink">{periodAll.toLocaleString()}</p>
          <p className="mt-0.5 text-[11px] text-ink/55">
            오늘 {todayAll.toLocaleString()} · 누적 {totalAll.toLocaleString()}
          </p>
        </div>
      </div>

      {/* 일별 역할 스택 추이 + 언어/기기 */}
      <section className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
        <div className="rounded border border-ink/10 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-brand-ink">일별 역할별 접속 추이</h2>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink/65">
              {ROLE_META.map((role) => (
                <span key={role.key} className="inline-flex items-center gap-1">
                  <span className={`inline-block size-2 rounded-sm ${role.bar}`} />
                  {role.label}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-3 grid gap-1.5">
            {stats.daily.map((row) => (
              <div
                key={row.date}
                className="grid grid-cols-[2.75rem_1fr_7.5rem] items-center gap-2 text-[11px]"
              >
                <span className="font-mono text-ink/70">{row.date}</span>
                <span className="flex h-2.5 w-full overflow-hidden rounded-sm bg-mist">
                  {ROLE_META.map((role) => {
                    const v = row[role.key];
                    if (!v) return null;
                    return (
                      <span
                        key={role.key}
                        className={`block h-full ${role.bar}`}
                        style={{ width: `${(v / peak) * 100}%` }}
                        title={`${role.label}: ${v}`}
                      />
                    );
                  })}
                </span>
                <span className="text-right font-mono text-[10px] text-ink/65">
                  <strong className="text-ink">{row.total}</strong> ({row.guest}/{row.member}/
                  {row.admin}/{row.supervisor})
                </span>
              </div>
            ))}
            {stats.daily.length === 0 ? (
              <p className="text-[11px] text-ink/45">선택한 기간에 기록된 접속이 없습니다.</p>
            ) : null}
          </div>
          <p className="mt-2 text-[10px] text-ink/45">
            괄호 순서: 게스트 / 업체 / 관리자 / 슈퍼바이저
          </p>
        </div>

        <div className="grid gap-3">
          <div className="rounded border border-ink/10 bg-white p-3">
            <h2 className="text-xs font-semibold text-brand-ink">언어 · 기기 분포</h2>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              {[
                ["한국어", countOf(stats.byLocale, "ko")],
                ["English", countOf(stats.byLocale, "en")],
                ["中文", countOf(stats.byLocale, "zh")],
              ].map(([label, val]) => (
                <div key={label} className="rounded bg-mist/60 px-2 py-1.5">
                  <p className="text-[10px] text-ink/55">{label}</p>
                  <p className="text-sm font-semibold">{Number(val).toLocaleString()}</p>
                </div>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-center">
              {[
                ["PC", countOf(stats.byDevice, "pc")],
                ["모바일", countOf(stats.byDevice, "mobile")],
              ].map(([label, val]) => (
                <div key={label} className="rounded bg-mist/60 px-2 py-1.5">
                  <p className="text-[10px] text-ink/55">{label}</p>
                  <p className="text-sm font-semibold">{Number(val).toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded border border-ink/10 bg-white p-3">
            <h2 className="text-xs font-semibold text-brand-ink">인기 페이지 TOP 10</h2>
            <ul className="mt-2 grid gap-1 text-[11px]">
              {stats.topPages.map((row) => (
                <li key={row.path} className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-ink/80">{row.path}</span>
                  <span className="shrink-0 text-ink/60">
                    <strong className="text-ink">{row.total}</strong>{" "}
                    <span className="text-[10px]">
                      (게스트 {row.guest} · 업체 {row.member})
                    </span>
                  </span>
                </li>
              ))}
              {stats.topPages.length === 0 ? (
                <li className="text-ink/45">아직 기록이 없습니다.</li>
              ) : null}
            </ul>
          </div>
        </div>
      </section>

      {/* 최근 관리자·슈퍼바이저 활동 */}
      <section className="rounded border border-ink/10 bg-white p-3">
        <h2 className="text-xs font-semibold text-brand-ink">최근 운영자 활동 로그</h2>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="border-b border-ink/10 text-ink/55">
              <tr>
                <th className="py-1.5 pr-3 font-medium">일시</th>
                <th className="py-1.5 pr-3 font-medium">계정</th>
                <th className="py-1.5 pr-3 font-medium">역할</th>
                <th className="py-1.5 font-medium">작업</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/5">
              {stats.recent.map((item) => (
                <tr key={`${item.createdAt.toISOString()}-${item.username}-${item.action}`}>
                  <td className="py-1.5 pr-3 whitespace-nowrap text-ink/55">
                    {formatKoreaDateTime(item.createdAt)}
                  </td>
                  <td className="py-1.5 pr-3 font-medium text-brand-ink">{item.username}</td>
                  <td className="py-1.5 pr-3">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] ${
                        item.role === "supervisor"
                          ? "bg-rose-100 text-rose-800"
                          : item.role === "admin"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-ink/10 text-ink/60"
                      }`}
                    >
                      {item.role === "supervisor"
                        ? "슈퍼바이저"
                        : item.role === "admin"
                          ? "관리자"
                          : item.role}
                    </span>
                  </td>
                  <td className="py-1.5 text-ink/80">
                    {actionLabel[item.action] ?? item.action}
                    {item.detail ? ` · ${item.detail}` : ""}
                  </td>
                </tr>
              ))}
              {stats.recent.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-3 text-center text-ink/45">
                    아직 기록이 없습니다.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
