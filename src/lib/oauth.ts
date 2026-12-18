import { randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { siteUrl } from "@/lib/site";

const STATE_COOKIE = "cb_oauth_state";

export function kakaoConfigured() {
  return Boolean(process.env.KAKAO_REST_API_KEY);
}

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export async function issueOAuthState() {
  const state = randomBytes(16).toString("base64url");
  const jar = await cookies();
  jar.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10,
  });
  return state;
}

export async function consumeOAuthState(given: string | null) {
  const jar = await cookies();
  const saved = jar.get(STATE_COOKIE)?.value;
  jar.delete(STATE_COOKIE);
  if (!given || !saved || given.length !== saved.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(saved));
}

export function kakaoAuthorizeUrl(state: string) {
  const client = process.env.KAKAO_REST_API_KEY;
  if (!client) return null;
  const redirect = `${siteUrl}/api/auth/kakao/callback`;
  const params = new URLSearchParams({
    client_id: client,
    redirect_uri: redirect,
    response_type: "code",
    scope: "profile_nickname account_email",
    state,
  });
  return `https://kauth.kakao.com/oauth/authorize?${params.toString()}`;
}

export function googleAuthorizeUrl(state: string) {
  const client = process.env.GOOGLE_CLIENT_ID;
  if (!client) return null;
  const redirect = `${siteUrl}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: client,
    redirect_uri: redirect,
    response_type: "code",
    scope: "openid email profile",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}
