import { NextResponse } from "next/server";
import { LOGIN_PATH } from "@/lib/login-path";

export const dynamic = "force-dynamic";

/**
 * 비활성화·삭제된 운영자 세션 정리.
 * 쿠키 삭제는 Server Component(admin layout)에서 할 수 없어 Route Handler에서 처리한 뒤 로그인 화면으로 보냅니다.
 */
export async function GET(request: Request) {
  const response = NextResponse.redirect(new URL(LOGIN_PATH, request.url));
  response.cookies.set("cb_session", "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
  return response;
}
