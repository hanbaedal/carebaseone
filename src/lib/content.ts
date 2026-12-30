import { cache as reactCache } from "react";
import ko from "@/messages/ko.json";
import en from "@/messages/en.json";
import zh from "@/messages/zh.json";
import { contents, ensureIndexes } from "@/lib/db";
import { mongoUpdated } from "@/lib/korea-time";
import { recordActivity } from "@/lib/users";
import type { Role } from "@/lib/session";
import { translateFromKorean } from "@/lib/translate";
import { deepMerge, flattenStrings, getPath, setPath, type Json } from "@/lib/text";

const files = { ko, en, zh } as const;
export type Locale = keyof typeof files;

const cmsMsgCache = globalThis as typeof globalThis & {
  cmsCache?: { at: number; messages: Partial<Record<Locale, Json>> };
};

/** 공개 사이트 메뉴 순서에 맞춤 (홈·공통 → 헤더 순) */
export const contentSections = [
  { key: "home", label: "홈" },
  { key: "meta", label: "로고·회사명" },
  { key: "nav", label: "메뉴" },
  { key: "about", label: "회사소개" },
  { key: "aboutGreeting", label: "인사말" },
  { key: "aboutFeatures", label: "회사경쟁력" },
  { key: "solution", label: "사업 영역" },
  { key: "global", label: "글로벌" },
  { key: "business", label: "사업협력" },
  { key: "product", label: "제품" },
  { key: "technology", label: "기술" },
  { key: "community", label: "커뮤니티" },
  { key: "news", label: "소식" },
  { key: "contact", label: "문의" },
  { key: "cta", label: "버튼" },
  { key: "footer", label: "하단" },
] as const;

export type EditorField = {
  path: string;
  label: string;
  ko: string;
  en: string;
  zh: string;
  multiline: boolean;
};

/** /admin/cms — 한국어 슬롯만 (en/zh 조회 없음) */
export type KoCmsField = {
  path: string;
  label: string;
  ko: string;
  multiline: boolean;
};

export function clearCmsCache() {
  if (cmsMsgCache.cmsCache) cmsMsgCache.cmsCache.at = 0;
}

const LEGACY_FEATURE_LABELS: Record<Locale, { path: string; from: string; to: string }[]> = {
  ko: [
    { path: "nav.features", from: "회사특징", to: "회사경쟁력" },
    { path: "aboutFeatures.kicker", from: "회사특징", to: "회사경쟁력" },
    { path: "aboutGreeting.ctaFeatures", from: "회사특징 보기", to: "회사경쟁력 보기" },
  ],
  en: [
    { path: "nav.features", from: "Features", to: "Competitiveness" },
    { path: "aboutFeatures.kicker", from: "Features", to: "Competitiveness" },
    { path: "aboutGreeting.ctaFeatures", from: "Company features", to: "Our competitiveness" },
  ],
  zh: [
    { path: "nav.features", from: "公司特点", to: "公司竞争力" },
    { path: "aboutFeatures.kicker", from: "公司特点", to: "公司竞争力" },
    { path: "aboutGreeting.ctaFeatures", from: "公司特点", to: "公司竞争力" },
  ],
};

const LEGACY_PRODUCT_LABELS: Record<Locale, { path: string; from: string; to: string }[]> = {
  ko: [
    { path: "nav.patch", from: "패치", to: "헬스케어 패치" },
    { path: "nav.generalFood", from: "일반식품", to: "바디케어" },
    { path: "nav.healthFood", from: "건강식품", to: "식품 및 건강음료" },
    { path: "nav.healthPlatform", from: "건강관리플랫폼", to: "기능성 원료" },
    { path: "nav.healthPlatform", from: "건강관리 플랫폼", to: "기능성 원료" },
    { path: "product.categories.patch.title", from: "패치", to: "헬스케어 패치" },
    { path: "product.categories.generalFood.title", from: "일반식품", to: "바디케어" },
    { path: "product.categories.healthFood.title", from: "건강식품", to: "식품 및 건강음료" },
    { path: "product.categories.healthPlatform.title", from: "건강관리플랫폼", to: "기능성 원료" },
    { path: "product.categories.healthPlatform.title", from: "건강관리 플랫폼", to: "기능성 원료" },
    {
      path: "product.lede",
      from: "건강식품·일반식품·화장품·패치·플랫폼 라인을 기술자료와 함께 한곳에서 소개합니다.",
      to: "헬스케어 패치·바디케어·화장품·식품 및 건강음료·기능성 원료 라인을 기술자료와 함께 한곳에서 소개합니다.",
    },
    {
      path: "aboutFeatures.items.product.text",
      from: "건강식품·일반식품·화장품·패치·건강관리플랫폼으로 일상과 연결합니다.",
      to: "헬스케어 패치·바디케어·화장품·식품 및 건강음료·기능성 원료로 일상과 연결합니다.",
    },
    {
      path: "home.pillars.product.text",
      from: "패치, 음료, 건강식품, 화장품.",
      to: "헬스케어 패치, 바디케어, 화장품, 식품 및 건강음료.",
    },
  ],
  en: [
    { path: "nav.patch", from: "Patch", to: "Healthcare Patch" },
    { path: "nav.generalFood", from: "General food", to: "Body Care" },
    { path: "nav.healthFood", from: "Health supplements", to: "Food & Health Drinks" },
    { path: "nav.healthPlatform", from: "Health platform", to: "Functional Ingredients" },
    { path: "product.categories.patch.title", from: "Patch", to: "Healthcare Patch" },
    { path: "product.categories.generalFood.title", from: "General food", to: "Body Care" },
    { path: "product.categories.healthFood.title", from: "Health supplements", to: "Food & Health Drinks" },
    { path: "product.categories.healthPlatform.title", from: "Health management platform", to: "Functional Ingredients" },
    {
      path: "product.lede",
      from: "Health food, daily food, cosmetics, patches, and platform lines introduced with technical materials in one place.",
      to: "Healthcare patch, body care, cosmetics, food and health drink, and functional ingredient lines introduced with technical materials in one place.",
    },
    {
      path: "aboutFeatures.items.product.text",
      from: "Health supplements, general food, cosmetics, patches, and a health platform.",
      to: "Healthcare patches, body care, cosmetics, food and health drinks, and functional ingredients.",
    },
    {
      path: "home.pillars.product.text",
      from: "Patches, drinks, health foods, and cosmetics.",
      to: "Healthcare patches, body care, cosmetics, and food and health drinks.",
    },
  ],
  zh: [
    { path: "nav.patch", from: "贴剂", to: "健康护理贴剂" },
    { path: "nav.generalFood", from: "一般食品", to: "身体护理" },
    { path: "nav.healthFood", from: "健康食品", to: "食品及健康饮料" },
    { path: "nav.healthPlatform", from: "健康管理平台", to: "功能性原料" },
    { path: "product.categories.patch.title", from: "贴剂", to: "健康护理贴剂" },
    { path: "product.categories.generalFood.title", from: "一般食品", to: "身体护理" },
    { path: "product.categories.healthFood.title", from: "健康食品", to: "食品及健康饮料" },
    { path: "product.categories.healthPlatform.title", from: "健康管理平台", to: "功能性原料" },
    {
      path: "product.lede",
      from: "健康食品、普通食品、化妆品、贴剂与平台系列，连同技术资料一并介绍。",
      to: "健康护理贴剂、身体护理、化妆品、食品及健康饮料与功能性原料系列，连同技术资料一并介绍。",
    },
    {
      path: "aboutFeatures.items.product.text",
      from: "健康食品、一般食品、化妆品、贴剂与健康管理平台。",
      to: "健康护理贴剂、身体护理、化妆品、食品及健康饮料与功能性原料。",
    },
    {
      path: "home.pillars.product.text",
      from: "贴剂、饮品、健康食品、化妆品。",
      to: "健康护理贴剂、身体护理、化妆品、食品及健康饮料。",
    },
  ],
};

const LEGACY_SOLUTION_LABELS: Record<Locale, { path: string; from: string; to: string }[]> = {
  ko: [],
  en: [
    { path: "nav.solution", from: "Solution", to: "Business Areas" },
    { path: "cta.solutions", from: "Explore Solutions", to: "Explore Business Areas" },
    { path: "solution.kicker", from: "02 Solution", to: "02 Business Areas" },
  ],
  zh: [
    { path: "nav.solution", from: "方案", to: "事业领域" },
    { path: "cta.solutions", from: "了解方案", to: "了解事业领域" },
    { path: "solution.kicker", from: "02 方案", to: "02 事业领域" },
  ],
};

function replaceLegacySolutionText(value: Json): { value: Json; changed: boolean } {
  if (typeof value === "string") {
    if (!value.includes("솔루션")) return { value, changed: false };
    return { value: value.replaceAll("솔루션", "사업 영역"), changed: true };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return { value, changed: false };
  let changed = false;
  const next: { [key: string]: Json } = {};
  for (const [key, child] of Object.entries(value)) {
    const replaced = replaceLegacySolutionText(child);
    next[key] = replaced.value;
    if (replaced.changed) changed = true;
  }
  return { value: next, changed };
}

/** 저장된 예전 메뉴 이름을 현재 이름으로 바꿉니다. */
export async function repairLegacyMenuLabels() {
  if (!process.env.MONGODB_URI) return;
  try {
    await ensureIndexes();
    const collection = await contents();
    let changed = false;
    for (const locale of ["ko", "en", "zh"] as const) {
      const doc = await collection.findOne({ locale });
      if (!doc?.messages) continue;
      const messages = structuredClone(doc.messages);
      let localeChanged = false;
      for (const item of [
        ...LEGACY_FEATURE_LABELS[locale],
        ...LEGACY_SOLUTION_LABELS[locale],
        ...LEGACY_PRODUCT_LABELS[locale],
      ]) {
        if (getPath(messages, item.path) === item.from) {
          setPath(messages, item.path, item.to);
          localeChanged = true;
        }
      }
      if (locale === "ko") {
        const replaced = replaceLegacySolutionText(messages);
        if (replaced.changed) {
          Object.assign(messages, replaced.value);
          localeChanged = true;
        }
      }
      if (!localeChanged) continue;
      await collection.updateOne(
        { locale },
        { $set: { messages, ...mongoUpdated(), updatedBy: "CAREBASE" } },
      );
      changed = true;
    }
    if (changed) clearCmsCache();
  } catch (err) {
    console.warn("[CAREBASE menu labels]", err instanceof Error ? err.message : err);
  }
}

async function overrides(locale: Locale) {
  const doc = await (await contents()).findOne({ locale });
  return doc?.messages ?? {};
}

async function loadCmsMessages(locale: string) {
  const key: Locale = locale === "en" || locale === "zh" ? locale : "ko";
  const now = Date.now();
  if (cmsMsgCache.cmsCache && now - cmsMsgCache.cmsCache.at < 15000 && cmsMsgCache.cmsCache.messages[key]) {
    return cmsMsgCache.cmsCache.messages[key] as Json;
  }
  const base = files[key] as unknown as Json;
  try {
    const merged = deepMerge(base, await overrides(key));
    cmsMsgCache.cmsCache = {
      at: now,
      messages: { ...(cmsMsgCache.cmsCache?.messages ?? {}), [key]: merged },
    };
    return merged;
  } catch {
    return base;
  }
}

/** 요청당 중복 조회 방지 (layout + cms 페이지) */
export const getCmsMessages = reactCache(loadCmsMessages);

function allowedPaths() {
  return new Set(flattenStrings(ko).map((field) => field.path));
}

/** 메시지에 없어도 텍스트 슬롯의 Font/Scale/Color 메타는 저장 허용 */
function isAllowedContentPath(path: string, allowed: Set<string>, sectionKey: string) {
  if (!path.startsWith(`${sectionKey}.`)) return false;
  if (allowed.has(path)) return true;
  const match = path.match(/^(.+)(Font|Scale|Color)$/);
  if (!match) return false;
  const textPath = match[1];
  return allowed.has(textPath) || textPath.startsWith(`${sectionKey}.`);
}

/** URL·숫자·스케일 등 — 번역 API 호출 생략 */
function skipAutoTranslate(path: string, koText: string) {
  if (
    path.endsWith("Scale") ||
    path.endsWith("Color") ||
    path.endsWith("Font") ||
    path.endsWith("footerBg") ||
    path.endsWith("heroImage") ||
    path.endsWith("sideImage")
  )
    return true;
  if (/\.(heroImage|sideImage|image)$/i.test(path)) return true;
  if (path.includes(".catalog.") && path.endsWith(".image")) return true;
  if (!/[가-힣]/.test(koText)) return true;
  return false;
}

export async function getKoCmsEditorFields(section: string): Promise<KoCmsField[]> {
  const korean = await getCmsMessages("ko");
  const sectionValue = (korean as Record<string, Json>)[section];
  return flattenStrings(sectionValue, section).map((field) => ({
    path: field.path,
    label: field.path.slice(section.length + 1).replaceAll(".", " · "),
    ko: field.value,
    multiline:
      field.value.length > 40 ||
      field.value.includes("\n") ||
      /\.(body|lede|text|summary|note|items)$/i.test(field.path) ||
      field.path.endsWith("beoneNote"),
  }));
}

export async function getEditorFields(section: string): Promise<EditorField[]> {
  const [korean, english, chinese] = await Promise.all([
    getCmsMessages("ko"),
    getCmsMessages("en"),
    getCmsMessages("zh"),
  ]);
  const sectionValue = (korean as Record<string, Json>)[section];
  return flattenStrings(sectionValue, section).map((field) => ({
    path: field.path,
    label: field.path.slice(section.length + 1).replaceAll(".", " · "),
    ko: field.value,
    en: getPath(english, field.path),
    zh: getPath(chinese, field.path),
    multiline:
      field.value.length > 40 ||
      field.value.includes("\n") ||
      /\.(body|lede|text|summary|note|items)$/i.test(field.path) ||
      field.path.endsWith("beoneNote"),
  }));
}

export async function saveSection(input: {
  section: string;
  username: string;
  role: Role;
  values: Record<string, { ko: string; en: string; zh: string }>;
}) {
  const section = contentSections.find((item) => item.key === input.section);
  if (!section) return { error: "없는 메뉴입니다." };

  const allowed = allowedPaths();
  const [korean, english, chinese] = await Promise.all([
    getCmsMessages("ko"),
    getCmsMessages("en"),
    getCmsMessages("zh"),
  ]);
  const koDoc = structuredClone((await overrides("ko")) as Record<string, Json>);
  const enDoc = structuredClone((await overrides("en")) as Record<string, Json>);
  const zhDoc = structuredClone((await overrides("zh")) as Record<string, Json>);
  let changed = 0;
  let failed = 0;

  for (const [path, value] of Object.entries(input.values)) {
    if (!isAllowedContentPath(path, allowed, section.key)) continue;
    const nextKo = value.ko.trim();
    const nextEn = value.en.trim();
    const nextZh = value.zh.trim();
    if (nextKo.length > 4000) return { error: "한 칸은 4000자까지 저장할 수 있습니다." };
    const currentKo = getPath(korean, path);
    const currentEn = getPath(english, path);
    const currentZh = getPath(chinese, path);
    const koChanged = nextKo !== currentKo;
    /** 관리 화면은 한글만 보냄 — en/zh 빈 값이면 직접 수정이 아님 */
    const koOnlySubmit = nextEn === "" && nextZh === "";
    const enChanged = !koOnlySubmit && nextEn !== currentEn;
    const zhChanged = !koOnlySubmit && nextZh !== currentZh;
    if (!koChanged && !enChanged && !zhChanged) continue;

    let englishText = enChanged ? nextEn : currentEn;
    let chineseText = zhChanged ? nextZh : currentZh;
    const autoTranslate =
      koChanged && koOnlySubmit && !skipAutoTranslate(path, nextKo);
    if (autoTranslate) {
      const [enResult, zhResult] = await Promise.allSettled([
        !enChanged || koOnlySubmit
          ? translateFromKorean(nextKo, "en")
          : Promise.resolve(englishText),
        !zhChanged || koOnlySubmit
          ? translateFromKorean(nextKo, "zh")
          : Promise.resolve(chineseText),
      ]);
      if (enResult.status === "fulfilled") englishText = enResult.value;
      else failed += 1;
      if (zhResult.status === "fulfilled") chineseText = zhResult.value;
      else failed += 1;
    } else if (koChanged && koOnlySubmit) {
      englishText = nextKo;
      chineseText = nextKo;
    }

    setPath(koDoc, path, nextKo);
    setPath(enDoc, path, englishText);
    setPath(zhDoc, path, chineseText);
    changed += 1;
  }

  if (changed === 0) return { error: "변경된 내용이 없습니다." };

  await ensureIndexes();
  const collection = await contents();
  for (const [locale, messages] of [
    ["ko", koDoc],
    ["en", enDoc],
    ["zh", zhDoc],
  ] as const) {
    await collection.updateOne(
      { locale },
      {
        $set: {
          messages,
          ...mongoUpdated(),
          updatedBy: input.username,
        },
      },
      { upsert: true },
    );
  }
  clearCmsCache();
  await recordActivity({
    username: input.username,
    role: input.role,
    action: "save-content",
    detail: section.label,
  });
  return { error: failed > 0 ? "partial" : null };
}
