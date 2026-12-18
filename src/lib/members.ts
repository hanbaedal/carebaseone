import { formatKoreaDateTimeStorage, mongoCreated, mongoCreatedUpdated, mongoUpdated } from "@/lib/korea-time";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  ensureIndexes,
  members,
  users,
  type MemberDoc,
  type MemberStatus,
  type MemberTier,
} from "@/lib/db";
import { sendMemberApprovedEmail } from "@/lib/notify";
import { normalizePhone, phoneVariants } from "@/lib/phone-code";

export type MemberPublic = Omit<MemberDoc, "passwordHash" | "passwordPlain">;

const usernameRe = /^[a-zA-Z0-9._-]{4,24}$/;

function toMemberPublic(doc: MemberDoc): MemberPublic {
  const { passwordHash, passwordPlain, ...rest } = doc;
  void passwordHash;
  void passwordPlain;
  return rest;
}

export async function findMemberByUsername(username: string) {
  await ensureIndexes();
  const doc = await (await members()).findOne({ username });
  if (!doc) return null;
  return toMemberPublic(doc);
}

/** 회원 아이디 중복: members 컬렉션 + 운영자(users) 아이디와 충돌 여부 */
export async function isUsernameTaken(username: string) {
  await ensureIndexes();
  const trimmed = username.trim();
  if (!trimmed) return true;
  if (await (await members()).findOne({ username: trimmed })) return true;
  const staff = await (await users()).findOne({ username: trimmed.toLowerCase() });
  return Boolean(staff);
}

export async function findMemberByOAuth(
  channel: MemberDoc["signupChannel"],
  oauthId: string,
) {
  await ensureIndexes();
  const field = channel === "kakao" ? "kakaoId" : channel === "google" ? "googleId" : "";
  const doc = await (await members()).findOne(
    field
      ? { $or: [{ [field]: oauthId }, { signupChannel: channel, oauthId }] }
      : { signupChannel: channel, oauthId },
  );
  if (!doc || doc.status === "deleted") return null;
  return toMemberPublic(doc);
}

export function memberChannelLabel(member: Pick<MemberPublic, "signupChannel" | "kakaoId" | "googleId">) {
  const labels: string[] = [];
  if (member.signupChannel === "local") labels.push("수기");
  if (member.signupChannel === "kakao" || member.kakaoId) labels.push("카카오");
  if (member.signupChannel === "google" || member.googleId) labels.push("구글");
  return labels.length ? labels.join(" · ") : "수기";
}

export function existingMemberMessage(member: MemberPublic) {
  const via =
    member.signupChannel === "kakao" ? "카카오" : member.signupChannel === "google" ? "구글" : "수기";
  if (member.status === "approved") {
    return `이미 ${via}로 가입되어 있습니다. 해당 방법으로 로그인해 주세요.`;
  }
  if (member.status === "held") {
    return `이미 ${via}로 가입되어 있으며, 가입이 보류된 상태입니다.`;
  }
  return `이미 ${via}로 가입되어 있습니다. 관리자 승인 후 로그인해 주세요.`;
}

export async function findMemberByPhone(phone: string) {
  await ensureIndexes();
  const doc = await (await members()).findOne({
    phone: { $in: phoneVariants(phone) },
    status: { $ne: "deleted" },
  });
  if (!doc) return null;
  return toMemberPublic(doc);
}

export async function linkMemberOAuth(username: string, channel: "kakao" | "google", oauthId: string) {
  await ensureIndexes();
  const field = channel === "kakao" ? "kakaoId" : "googleId";
  const doc = await (await members()).findOne({ username });
  if (!doc) return;
  await (await members()).updateOne(
    { username },
    { $set: { [field]: oauthId, ...(doc.oauthId ? {} : { oauthId }), ...mongoUpdated() } },
  );
}

export async function refreshOAuthName(username: string, name: string) {
  const next = name.trim();
  if (!next || next === "카카오 회원") return;
  await (await members()).updateOne(
    { username, name: "카카오 회원" },
    { $set: { name: next, ...mongoUpdated() } },
  );
}

export async function registerMember(input: {
  username: string;
  password: string;
  name: string;
  email: string;
  phone: string;
  zipcode: string;
  address: string;
  addressDetail: string;
  note: string;
  signupChannel?: MemberDoc["signupChannel"];
  oauthId?: string;
  kakaoId?: string;
  googleId?: string;
  phoneVerified?: boolean;
}) {
  await ensureIndexes();
  const username = input.username.trim();
  if (!usernameRe.test(username)) {
    return "아이디는 4~24자의 영문, 숫자, . _ - 만 사용할 수 있습니다.";
  }
  if (input.password.length < 8) {
    return "비밀번호는 8자 이상이어야 합니다.";
  }
  if (await isUsernameTaken(username)) return "이미 사용 중인 아이디입니다.";
  const phone = normalizePhone(input.phone);
  if (await findMemberByPhone(phone)) return "이미 가입된 전화번호입니다.";
  const col = await members();
  await col.insertOne({
    username,
    passwordHash: await hashPassword(input.password),
    name: input.name.trim(),
    email: input.email.trim(),
    phone,
    zipcode: input.zipcode.trim(),
    address: input.address.trim(),
    addressDetail: input.addressDetail.trim(),
    note: input.note.trim(),
    status: "pending",
    tier: "general",
    signupChannel: input.signupChannel ?? "local",
    oauthId: input.oauthId,
    ...(input.kakaoId ? { kakaoId: input.kakaoId } : {}),
    ...(input.googleId ? { googleId: input.googleId } : {}),
    phoneVerified: input.phoneVerified ?? false,
    ...mongoCreatedUpdated(),
  });
  return null;
}

export async function authenticateMember(username: string, password: string) {
  await ensureIndexes();
  const doc = await (await members()).findOne({ username: username.trim() });
  if (!doc || !doc.passwordHash) return null;
  if (doc.status === "deleted") return null;
  if (doc.status !== "approved") {
    return { error: "approved-required" as const, status: doc.status };
  }
  const ok = await verifyPassword(password, doc.passwordHash);
  if (!ok) return null;
  return { member: toMemberPublic(doc) };
}

export async function listMembers(filter?: { status?: MemberStatus }) {
  await ensureIndexes();
  const query = filter?.status
    ? { status: filter.status }
    : { status: { $ne: "deleted" as MemberStatus } };
  return (await members())
    .find(query, { projection: { passwordHash: 0, passwordPlain: 0 } })
    .sort({ createdAt: -1 })
    .toArray();
}

export async function setMemberStatus(input: {
  username: string;
  status: MemberStatus;
  tier?: MemberTier;
  actor: string;
}) {
  await ensureIndexes();
  const col = await members();
  const doc = await col.findOne({ username: input.username });
  if (!doc) return "회원을 찾을 수 없습니다.";
  const update: Partial<MemberDoc> = {
    status: input.status,
    ...mongoUpdated(),
  };
  if (input.tier) update.tier = input.tier;
  if (input.status === "approved") {
    const approvedAt = update.updatedAt!;
    update.approvedAt = approvedAt;
    update.approvedAtKst = formatKoreaDateTimeStorage(approvedAt);
    update.approvedBy = input.actor;
    if (!input.tier) update.tier = doc.tier ?? "general";
  }
  await col.updateOne({ username: input.username }, { $set: update });
  if (input.status === "approved") {
    await sendMemberApprovedEmail({
      email: doc.email,
      phone: doc.phone,
      name: doc.name,
      username: doc.username,
      tier: update.tier ?? "general",
    });
  }
  return null;
}

export async function updateMemberProfile(
  username: string,
  input: {
    password?: string;
    email?: string;
    phone?: string;
    zipcode?: string;
    address?: string;
    addressDetail?: string;
    note?: string;
  },
) {
  await ensureIndexes();
  const col = await members();
  const doc = await col.findOne({ username });
  if (!doc || doc.status !== "approved") return "수정할 수 없습니다.";
  const update: Partial<MemberDoc> = { ...mongoUpdated() };
  if (input.email) update.email = input.email.trim();
  if (input.phone) update.phone = input.phone.trim();
  if (input.zipcode) update.zipcode = input.zipcode.trim();
  if (input.address) update.address = input.address.trim();
  if (input.addressDetail !== undefined) update.addressDetail = input.addressDetail.trim();
  if (input.note !== undefined) update.note = input.note.trim();
  if (input.password) {
    if (input.password.length < 8) return "비밀번호는 8자 이상이어야 합니다.";
    update.passwordHash = await hashPassword(input.password);
  }
  await col.updateOne(
    { username },
    { $set: update, ...(input.password ? { $unset: { passwordPlain: "" } } : {}) },
  );
  return null;
}

export async function deleteMember(username: string) {
  await ensureIndexes();
  const result = await (await members()).deleteOne({ username });
  if (result.deletedCount === 0) return "회원을 찾을 수 없습니다.";
  return null;
}
