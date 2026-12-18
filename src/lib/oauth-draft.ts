import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "cb_oauth_draft";

export type OAuthDraft = {
  provider: "kakao" | "google";
  oauthId: string;
  name: string;
  email: string;
  exp: number;
};

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET is not set");
  return value;
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export async function setOauthDraft(draft: Omit<OAuthDraft, "exp">) {
  const body: OAuthDraft = { ...draft, exp: Date.now() + 30 * 60 * 1000 };
  const payload = Buffer.from(JSON.stringify(body)).toString("base64url");
  const jar = await cookies();
  jar.set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 30,
  });
}

export async function getOauthDraft() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const actual = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length || !timingSafeEqual(actual, wanted)) return null;
  const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as OAuthDraft;
  if (data.exp < Date.now()) return null;
  if (data.provider !== "kakao" && data.provider !== "google") return null;
  if (!data.oauthId) return null;
  return data;
}

export async function clearOauthDraft() {
  const jar = await cookies();
  jar.delete(COOKIE);
}
