import { NextResponse } from "next/server";
import { profileFromGoogleCode } from "@/lib/oauth-exchange";
import { consumeOAuthState } from "@/lib/oauth";
import { finishOAuth } from "@/lib/oauth-finish";
import { siteUrl } from "@/lib/site";

function redirect(path: string) {
  return NextResponse.redirect(new URL(path, siteUrl));
}

export async function GET(request: Request) {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return redirect("/ko/member/signup?oauth=missing");
  }
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const stateOk = await consumeOAuthState(url.searchParams.get("state"));
  if (!code || !stateOk) {
    return redirect("/ko/login?oauth=error");
  }

  const profile = await profileFromGoogleCode(code);
  if (profile === "error") {
    return redirect("/ko/login?oauth=error");
  }
  return redirect(await finishOAuth(profile));
}
