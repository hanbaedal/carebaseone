import { listMembers, memberChannelLabel } from "@/lib/members";
import { manageMember } from "@/app/admin/ops-actions";

export const dynamic = "force-dynamic";

const tiers = ["general", "silver", "gold", "vip", "vvip"] as const;

export default async function AdminMembersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const query = await searchParams;
  const pending = await listMembers({ status: "pending" });
  const all = await listMembers();

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-sm">회원 관리</h1>
        {query.status === "saved" ? (
          <p className="mt-1 text-xs text-forest">반영했습니다.</p>
        ) : null}
      </div>
      <section>
        <h2 className="text-xs font-semibold">가입 신청 ({pending.length})</h2>
        <div className="mt-2 overflow-x-auto border border-ink/10 bg-white text-xs">
          <table className="w-full min-w-[40rem]">
            <tbody>
              {pending.map((m) => (
                <tr key={m.username} className="border-t border-ink/10">
                  <td className="px-2 py-2">{m.username}</td>
                  <td className="px-2 py-2">{memberChannelLabel(m)}</td>
                  <td className="px-2 py-2">{m.name}</td>
                  <td className="px-2 py-2">{m.phone}</td>
                  <td className="px-2 py-2">
                    <form action={manageMember} className="flex flex-wrap items-center gap-1">
                      <input type="hidden" name="username" value={m.username} />
                      <select name="tier" defaultValue="general" className="border border-ink/15 px-1 py-0.5">
                        {tiers.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <button name="intent" value="approve" className="text-forest">
                        승인
                      </button>
                      <button name="intent" value="hold" className="text-ink/60">
                        보류
                      </button>
                      <button name="intent" value="delete" className="text-red-800">
                        삭제
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2 className="text-xs font-semibold">전체 회원 ({all.length})</h2>
        <div className="mt-2 overflow-x-auto border border-ink/10 bg-white text-xs">
          <table className="w-full min-w-[44rem]">
            <thead>
              <tr className="text-ink/50">
                <th className="px-2 py-2 text-left font-normal">아이디</th>
                <th className="px-2 py-2 text-left font-normal">상태</th>
                <th className="px-2 py-2 text-left font-normal">등급</th>
                <th className="px-2 py-2 text-left font-normal">이름</th>
                <th className="px-2 py-2 text-left font-normal">가입</th>
                <th className="px-2 py-2 text-left font-normal">관리</th>
              </tr>
            </thead>
            <tbody>
              {all.map((m) => (
                <tr key={m.username} className="border-t border-ink/10">
                  <td className="px-2 py-2">{m.username}</td>
                  <td className="px-2 py-2">{m.status}</td>
                  <td className="px-2 py-2">{m.tier}</td>
                  <td className="px-2 py-2">{m.name}</td>
                  <td className="px-2 py-2">{memberChannelLabel(m)}</td>
                  <td className="px-2 py-2">
                    <form action={manageMember} className="flex flex-wrap items-center gap-1.5">
                      <input type="hidden" name="username" value={m.username} />
                      <select name="tier" defaultValue={m.tier || "general"} className="border border-ink/15 px-1 py-0.5">
                        {tiers.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <button name="intent" value="approve" className="text-forest">
                        {m.status === "approved" ? "등급변경" : "승인"}
                      </button>
                      {m.status !== "held" ? (
                        <button name="intent" value="hold" className="text-ink/60">
                          보류
                        </button>
                      ) : null}
                      {m.status !== "deleted" ? (
                        <button name="intent" value="delete" className="text-red-800">
                          삭제
                        </button>
                      ) : null}
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
