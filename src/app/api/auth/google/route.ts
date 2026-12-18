import { NextResponse } from "next/server";
import { googleAuthorizeUrl, googleConfigured, issueOAuthState } from "@/lib/oauth";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!googleConfigured()) {
    return NextResponse.redirect(new URL("/ko/member/signup?oauth=missing", siteUrl));
  }
  const state = await issueOAuthState();
  const url = googleAuthorizeUrl(state);
  if (!url) {
    return NextResponse.redirect(new URL("/ko/member/signup?oauth=missing", siteUrl));
  }
  return NextResponse.redirect(url);
}
