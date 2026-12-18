import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sendPhoneVerificationCode } from "@/lib/notify";

const COOKIE = "cb_phone_code";

export function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("82") && digits.length >= 11) return `0${digits.slice(2)}`;
  return digits;
}

export function phoneVariants(value: string) {
  const digits = normalizePhone(value);
  const variants = new Set<string>([digits, value.trim()]);
  if (digits.length === 11) {
    variants.add(`${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`);
  }
  return [...variants].filter(Boolean);
}

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET is not set");
  return value;
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export async function issuePhoneCode(phoneInput: string) {
  const phone = normalizePhone(phoneInput);
  if (!/^01\d{8,9}$/.test(phone)) return "전화번호 형식을 확인해 주세요.";
  if (!process.env.SOLAPI_API_KEY || !process.env.SOLAPI_API_SECRET || !process.env.SOLAPI_SENDER) {
    return "문자 발송 설정이 없습니다. SOLAPI_API_KEY, SOLAPI_API_SECRET, SOLAPI_SENDER를 확인해 주세요.";
  }
  const code = String(randomInt(100000, 1000000));
  const exp = Date.now() + 3 * 60 * 1000;
  const payload = `${phone}|${code}|${exp}`;
  const token = `${payload}|${sign(payload)}`;
  try {
    await sendPhoneVerificationCode({ phone, code });
  } catch (err) {
    const message = err instanceof Error ? err.message : "문자 발송에 실패했습니다.";
    return message;
  }
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 3,
  });
  return null;
}

export async function verifyPhoneCode(phoneInput: string, codeInput: string) {
  const phone = normalizePhone(phoneInput);
  const code = codeInput.trim();
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return "인증번호를 먼저 받아 주세요.";
  const parts = token.split("|");
  if (parts.length !== 4) return "인증번호가 올바르지 않습니다.";
  const [savedPhone, savedCode, exp, signature] = parts;
  const payload = `${savedPhone}|${savedCode}|${exp}`;
  const expected = sign(payload);
  const actual = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length || !timingSafeEqual(actual, wanted)) {
    return "인증번호가 올바르지 않습니다.";
  }
  if (Number(exp) < Date.now()) return "인증번호가 만료되었습니다. 다시 받아 주세요.";
  if (savedPhone !== phone || savedCode !== code) return "인증번호가 일치하지 않습니다.";
  jar.delete(COOKIE);
  return null;
}
