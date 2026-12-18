const adminPhone = "01059298267";

export function adminContactPhone() {
  return adminPhone;
}

export async function sendMemberApprovedEmail(input: {
  email: string;
  phone: string;
  name: string;
  username: string;
  tier: string;
}) {
  const body = `안녕하세요 ${input.name}님. CAREBASE 회원 승인이 완료되었습니다.\n아이디: ${input.username}\n등급: ${input.tier}\n\n로그인: https://carebaseone.com/ko/login`;
  console.info("[CAREBASE email]", input.email, body.slice(0, 120));
  if (process.env.SMTP_URL) {
    // SMTP 연동 자리 — Render 환경변수 설정 후 구현 확장
  }
  if (input.phone) {
    await sendSmsSlot({
      phone: input.phone,
      message: `[CAREBASE] ${input.name}님, 회원 승인이 완료되었습니다.`,
    });
    await sendKakaoSlot({ phone: input.phone, template: "member-approved" });
  }
}

export async function sendSmsSlot(input: { phone: string; message: string }) {
  const apiKey = process.env.SOLAPI_API_KEY;
  const apiSecret = process.env.SOLAPI_API_SECRET;
  const from = process.env.SOLAPI_SENDER;
  if (!apiKey || !apiSecret || !from) {
    console.info("[CAREBASE sms-slot]", adminPhone, input.phone, input.message.slice(0, 80));
    return;
  }
  const { createHmac, randomBytes } = await import("node:crypto");
  const date = new Date().toISOString();
  const salt = randomBytes(16).toString("hex");
  const signature = createHmac("sha256", apiSecret).update(date + salt).digest("hex");
  const res = await fetch("https://api.solapi.com/messages/v4/send", {
    method: "POST",
    headers: {
      Authorization: `HMAC-SHA256 apiKey=${apiKey}, date=${date}, salt=${salt}, signature=${signature}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message: { to: input.phone, from, text: input.message } }),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`문자 발송에 실패했습니다. ${detail.slice(0, 180)}`);
  }
}

export async function sendKakaoSlot(input: { phone: string; template: string }) {
  if (!process.env.KAKAO_ALIMTALK_KEY) {
    console.info("[CAREBASE kakao-slot]", input.phone, input.template);
    return;
  }
}

export async function sendPhoneVerificationCode(input: { phone: string; code: string }) {
  await sendSmsSlot({
    phone: input.phone,
    message: `[CAREBASE] 인증번호 ${input.code}`,
  });
}

export async function sendInquiryReceivedNotice(input: {
  audience: string;
  name: string;
  email: string;
  organization?: string;
}) {
  const org = input.organization ? ` (${input.organization})` : "";
  const summary = `[CAREBASE 문의] ${input.audience} · ${input.name}${org} <${input.email}>`;
  console.info("[CAREBASE inquiry-notify]", summary);
  await sendSmsSlot({
    phone: adminPhone,
    message: summary.slice(0, 88),
  });
}
