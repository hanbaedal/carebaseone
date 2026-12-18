import { NextResponse } from "next/server";
import { issuePhoneCode } from "@/lib/phone-code";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let phone = "";
  try {
    const body = (await request.json()) as { phone?: unknown };
    phone = typeof body.phone === "string" ? body.phone : "";
  } catch {
    return NextResponse.json({ ok: false, error: "전화번호를 입력해 주세요." }, { status: 400 });
  }
  try {
    const error = await issuePhoneCode(phone);
    if (error) return NextResponse.json({ ok: false, error }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "인증번호를 보내지 못했습니다.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
