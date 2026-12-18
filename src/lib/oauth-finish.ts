import { findMemberByOAuth, refreshOAuthName } from "@/lib/members";
import { setMemberSession } from "@/lib/member-session";
import { setOauthDraft } from "@/lib/oauth-draft";

export async function finishOAuth(profile: {
  provider: "kakao" | "google";
  oauthId: string;
  name: string;
  email: string;
}) {
  const existing = await findMemberByOAuth(profile.provider, profile.oauthId);
  if (existing) {
    if (profile.provider === "kakao") await refreshOAuthName(existing.username, profile.name);
    if (existing.status === "approved") {
      await setMemberSession(existing.username);
      return "/ko/store";
    }
    return "/ko/login?oauth=pending";
  }
  await setOauthDraft({
    provider: profile.provider,
    oauthId: profile.oauthId,
    name: profile.name,
    email: profile.email,
  });
  return "/ko/member/signup?oauth=details";
}
