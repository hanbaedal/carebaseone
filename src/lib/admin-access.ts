import { redirect } from "next/navigation";
import { LOGIN_PATH } from "@/lib/login-path";
import { clearSession, getSession, type Role } from "@/lib/session";
import { findUser } from "@/lib/users";

export function requireStaffRole(session: { role: Role } | null, allowed: Role[] = ["admin", "supervisor"]) {
  if (!session || !allowed.includes(session.role)) return false;
  return true;
}

/** API용: 서명된 세션이어도 DB에서 비활성·삭제 계정이면 거부 */
export async function getActiveStaff() {
  const session = await getSession();
  if (!session || !requireStaffRole(session)) return null;
  const user = await findUser(session.username);
  if (!user || user.disabled) return null;
  return { username: user.username, role: user.role };
}

export async function requireStaffSession() {
  const session = await getSession();
  if (!session) redirect(LOGIN_PATH);
  const user = await findUser(session.username);
  if (!user || user.disabled) {
    await clearSession();
    redirect(LOGIN_PATH);
  }
  return { username: user.username, role: user.role };
}