/** anyangmp /manage/cms 형식 — 미리보기 URL + 편집 섹션 매핑 */

import type { ProductLineCategory } from "@/lib/product-categories";
import { PRODUCT_CATEGORY_PATHS } from "@/lib/product-categories";
export type CmsPageDef = {
  key: string;
  label: string;
  /** 공개 미리보기 경로 */
  preview: string;
  /** contents 섹션 키 */
  section: string;
  tab: "main" | "submenu";
  /** 제품 라인 — `product` 섹션의 카테고리 슬롯만 강조 */
  productCategory?: ProductLineCategory;
  /** 슬롯 경로 → 한글 라벨 */
  fieldLabels?: Record<string, string>;
  /** 하위 히어로가 비어 있으면 이 섹션의 배경·그라데이션을 이어 씀 */
  inheritHeroFrom?: string;
};

const SUBMENU_HERO_ONLY_PAGE_KEYS = new Set([
  "patents",
  "certifications",
  "research",
  "notice",
  "archive",
  "gallery",
]);

export function isSubmenuHeroOnlyPage(pageKey: string) {
  return SUBMENU_HERO_ONLY_PAGE_KEYS.has(pageKey);
}

function submenuHeroLabels(section: string): Record<string, string> {
  return {
    [`${section}.heroImage`]: "배경 이미지",
    [`${section}.heroGradient`]: "배경 이미지 그라데이션",
    [`${section}.kicker`]: "키커",
    [`${section}.title`]: "제목",
    [`${section}.lede`]: "소개 문구",
  };
}

const PRODUCT_LINE_CATEGORY_PAGES: CmsPageDef[] = (
  [
    ["patch", "헬스케어 패치"],
    ["generalFood", "바디케어"],
    ["cosmetics", "화장품"],
    ["healthFood", "식품 및 건강음료"],
    ["healthPlatform", "기능성 원료"],
  ] as const
).map(([key, label]) => ({
  key,
  label,
  preview: `/ko/product/${PRODUCT_CATEGORY_PATHS[key]}`,
  section: "product",
  tab: "submenu" as const,
  productCategory: key,
  fieldLabels: {
    "product.kicker": "키커",
    "product.beoneNote": "비원 안내 문구",
    [`product.categories.${key}.title`]: "제목",
    [`product.categories.${key}.text`]: "소개 문구",
    [`product.categories.${key}.items`]: "대표 품목",
    [`product.categories.${key}.image`]: "배경 이미지",
    [`product.categories.${key}.heroGradient`]: "배경 이미지 그라데이션",
  },
}));

export const CMS_PAGES: CmsPageDef[] = [
  {
    key: "home",
    label: "메인 홈",
    preview: "/ko",
    section: "home",
    tab: "main",
    fieldLabels: {
      "home.heroImage": "배경 이미지",
      "home.kicker": "키커",
      "home.kickerFont": "키커 글자 폰트",
      "home.kickerScale": "키커 글자 크기(50~300%)",
      "home.kickerColor": "키커 글자 컬러",
      "home.headline": "메인 헤드라인 (줄바꿈은 Enter)",
      "home.headlineFont": "헤드라인 글자 폰트",
      "home.headlineScale": "헤드라인 글자 크기(50~300%)",
      "home.headlineColor": "헤드라인 글자 컬러",
      "home.lede": "소개 문구",
      "home.ledeFont": "소개 문구 글자 폰트",
      "home.ledeScale": "소개 문구 글자 크기(50~300%)",
      "home.ledeColor": "소개 문구 글자 컬러",
      "home.footerBg": "풋터 배경색",
      "home.heroGradient": "배경 이미지 그라데이션",
    },
  },
  {
    key: "about",
    label: "회사소개",
    preview: "/ko/about",
    section: "about",
    tab: "submenu",
    fieldLabels: {
      "about.heroImage": "배경 이미지",
      "about.kicker": "키커",
      "about.title": "허브 제목",
      "about.lede": "허브 소개",
      "about.hubCards.greeting.image": "인사말 카드 이미지",
      "about.hubCards.features.image": "회사경쟁력 카드 이미지",
      "about.hubCards.solution.image": "사업 영역 카드 이미지",
      "about.hubCards.global.image": "글로벌 카드 이미지",
      "about.hubCards.business.image": "사업협력 카드 이미지",
    },
  },
  {
    key: "greeting",
    label: "인사말",
    preview: "/ko/about/greeting",
    section: "aboutGreeting",
    tab: "submenu",
    fieldLabels: {
      "aboutGreeting.heroImage": "배경 이미지",
      "aboutGreeting.kicker": "키커",
      "aboutGreeting.title": "제목",
      "aboutGreeting.body": "인사말 본문",
      "aboutGreeting.sign": "서명",
    },
  },
  {
    key: "features",
    label: "회사경쟁력",
    preview: "/ko/about/features",
    section: "aboutFeatures",
    tab: "submenu",
    fieldLabels: {
      "aboutFeatures.heroImage": "배경 이미지",
      "aboutFeatures.kicker": "키커",
      "aboutFeatures.title": "제목",
      "aboutFeatures.lede": "소개 문구",
      "aboutFeatures.items.tech.title": "기술 기반 제목",
      "aboutFeatures.items.tech.text": "기술 기반 설명",
      "aboutFeatures.items.product.title": "생활 속 제품 제목",
      "aboutFeatures.items.product.text": "생활 속 제품 설명",
      "aboutFeatures.items.global.title": "글로벌 연결 제목",
      "aboutFeatures.items.global.text": "글로벌 연결 설명",
      "aboutFeatures.items.trust.title": "신뢰와 투명성 제목",
      "aboutFeatures.items.trust.text": "신뢰와 투명성 설명",
    },
  },
  {
    key: "solution",
    label: "사업 영역",
    preview: "/ko/solution",
    section: "solution",
    tab: "submenu",
    fieldLabels: {
      "solution.heroImage": "배경 이미지",
      "solution.kicker": "키커",
      "solution.title": "제목",
      "solution.lede": "소개 문구",
      "solution.items.vascular.title": "혈관 건강 제목",
      "solution.items.vascular.text": "혈관 건강 설명",
      "solution.items.vascular.image": "혈관 건강 이미지",
      "solution.items.sports.title": "스포츠 회복 제목",
      "solution.items.sports.text": "스포츠 회복 설명",
      "solution.items.sports.image": "스포츠 회복 이미지",
      "solution.items.senior.title": "건강수명 제목",
      "solution.items.senior.text": "건강수명 설명",
      "solution.items.senior.image": "건강수명 이미지",
      "solution.items.beauty.title": "피부 건강 제목",
      "solution.items.beauty.text": "피부 건강 설명",
      "solution.items.beauty.image": "피부 건강 이미지",
      "solution.items.wellness.title": "웰니스 제목",
      "solution.items.wellness.text": "웰니스 설명",
      "solution.items.wellness.image": "웰니스 이미지",
    },
  },
  {
    key: "global",
    label: "글로벌",
    preview: "/ko/global",
    section: "global",
    tab: "submenu",
    fieldLabels: {
      "global.heroImage": "배경 이미지",
      "global.kicker": "키커",
      "global.title": "제목",
      "global.lede": "소개 문구",
      "global.nodes.korea.title": "한국 제목",
      "global.nodes.korea.text": "한국 설명",
      "global.nodes.korea.image": "한국 이미지",
      "global.nodes.china.title": "중국 제목",
      "global.nodes.china.text": "중국 설명",
      "global.nodes.china.image": "중국 이미지",
      "global.nodes.usa.title": "미국 제목",
      "global.nodes.usa.text": "미국 설명",
      "global.nodes.usa.image": "미국 이미지",
      "global.nodes.future.title": "글로벌 파트너십 제목",
      "global.nodes.future.text": "글로벌 파트너십 설명",
      "global.nodes.future.image": "글로벌 파트너십 이미지",
    },
  },
  {
    key: "business",
    label: "사업협력",
    preview: "/ko/business",
    section: "business",
    tab: "submenu",
    fieldLabels: {
      "business.heroImage": "배경 이미지",
      "business.kicker": "키커",
      "business.title": "제목",
      "business.lede": "소개 문구",
      "business.sideImage": "본문 이미지",
      "business.center": "다이어그램 중앙",
      "business.invite": "파트너 초대 문구",
      "business.nodes.technology": "기술",
      "business.nodes.research": "연구",
      "business.nodes.product": "제품",
      "business.nodes.oem": "OEM / ODM",
      "business.nodes.healthcare": "헬스케어 센터",
      "business.nodes.education": "교육",
      "business.nodes.distribution": "글로벌 유통",
      "business.nodes.partner": "파트너 네트워크",
    },
  },
  {
    key: "product",
    label: "제품",
    preview: "/ko/product",
    section: "product",
    tab: "submenu",
    fieldLabels: {
      "product.heroImage": "배경 이미지",
      "product.kicker": "키커",
      "product.title": "허브 제목",
      "product.lede": "허브 소개",
      "product.note": "제품 안내 노트",
      "product.beoneNote": "비원 안내 문구",
      "product.proofLink": "연구·임상 링크 문구",
      "product.certLink": "인증·규제 링크 문구",
      "product.categories.patch.title": "헬스케어 패치 제목",
      "product.categories.patch.text": "헬스케어 패치 소개",
      "product.categories.patch.items": "헬스케어 패치 대표 품목",
      "product.categories.patch.image": "헬스케어 패치 이미지",
      "product.categories.generalFood.title": "바디케어 제목",
      "product.categories.generalFood.text": "바디케어 소개",
      "product.categories.generalFood.items": "바디케어 대표 품목",
      "product.categories.generalFood.image": "바디케어 이미지",
      "product.categories.cosmetics.title": "화장품 제목",
      "product.categories.cosmetics.text": "화장품 소개",
      "product.categories.cosmetics.items": "화장품 대표 품목",
      "product.categories.cosmetics.image": "화장품 이미지",
      "product.categories.healthFood.title": "식품 및 건강음료 제목",
      "product.categories.healthFood.text": "식품 및 건강음료 소개",
      "product.categories.healthFood.items": "식품 및 건강음료 대표 품목",
      "product.categories.healthFood.image": "식품 및 건강음료 이미지",
      "product.categories.healthPlatform.title": "기능성 원료 제목",
      "product.categories.healthPlatform.text": "기능성 원료 소개",
      "product.categories.healthPlatform.items": "기능성 원료 대표 품목",
      "product.categories.healthPlatform.image": "기능성 원료 이미지",
    },
  },
  {
    key: "technology",
    label: "기술",
    preview: "/ko/technology",
    section: "technology",
    tab: "submenu",
    fieldLabels: {
      "technology.heroImage": "배경 이미지",
      "technology.kicker": "키커",
      "technology.title": "허브 제목",
      "technology.lede": "허브 소개",
      "technology.hubCards.patents.image": "지식재산권 카드 이미지",
      "technology.hubCards.certifications.image": "인증·규제 카드 이미지",
      "technology.hubCards.research.image": "연구·임상 카드 이미지",
    },
  },
  {
    key: "patents",
    label: "지식재산권",
    preview: "/ko/patents",
    section: "patents",
    tab: "submenu",
    fieldLabels: submenuHeroLabels("patents"),
  },
  {
    key: "certifications",
    label: "인증·규제",
    preview: "/ko/certifications",
    section: "certifications",
    tab: "submenu",
    fieldLabels: submenuHeroLabels("certifications"),
  },
  {
    key: "research",
    label: "연구·임상",
    preview: "/ko/research",
    section: "researchPage",
    tab: "submenu",
    fieldLabels: submenuHeroLabels("researchPage"),
  },
  {
    key: "community",
    label: "커뮤니티",
    preview: "/ko/community",
    section: "community",
    tab: "submenu",
    fieldLabels: {
      "community.heroImage": "배경 이미지",
      "community.kicker": "키커",
      "community.title": "허브 제목",
      "community.lede": "허브 소개",
      "community.sections.notice": "공지 카드 제목",
      "community.sections.archive": "자료실 카드 제목",
      "community.sections.gallery": "갤러리 카드 제목",
      "community.noticeLede": "공지 카드 요약",
      "community.archiveLede": "자료실 카드 요약",
      "community.galleryLede": "갤러리 카드 요약",
      "community.hubCards.notice.image": "공지 카드 이미지",
      "community.hubCards.archive.image": "자료실 카드 이미지",
      "community.hubCards.gallery.image": "갤러리 카드 이미지",
      "community.hubCards.contact.image": "문의 카드 이미지",
    },
  },
  {
    key: "notice",
    label: "공지사항",
    preview: "/ko/community/notice",
    section: "noticePage",
    tab: "submenu",
    inheritHeroFrom: "community",
    fieldLabels: submenuHeroLabels("noticePage"),
  },
  {
    key: "archive",
    label: "자료실",
    preview: "/ko/community/archive",
    section: "archivePage",
    tab: "submenu",
    inheritHeroFrom: "community",
    fieldLabels: submenuHeroLabels("archivePage"),
  },
  {
    key: "gallery",
    label: "갤러리",
    preview: "/ko/community/gallery",
    section: "galleryPage",
    tab: "submenu",
    inheritHeroFrom: "community",
    fieldLabels: submenuHeroLabels("galleryPage"),
  },
  ...PRODUCT_LINE_CATEGORY_PAGES,
  {
    key: "contact",
    label: "문의",
    preview: "/ko/contact",
    section: "contact",
    tab: "submenu",
    fieldLabels: {
      "contact.heroImage": "배경 이미지",
      "contact.kicker": "키커",
      "contact.title": "제목",
      "contact.lede": "소개 문구",
      "contact.audience": "문의 유형",
      "contact.consumer": "제품·사업 영역 문의",
      "contact.partner": "파트너십·OEM 문의",
      "contact.name": "이름",
      "contact.email": "이메일",
      "contact.organization": "소속 / 회사",
      "contact.country": "국가",
      "contact.partnerType": "관심 분야",
      "contact.types.oem": "OEM / ODM",
      "contact.types.distribution": "유통 · 판매",
      "contact.types.education": "교육",
      "contact.types.center": "헬스케어 센터",
      "contact.types.other": "기타",
      "contact.message": "메시지",
      "contact.submit": "보내기",
    },
  },
];

export function cmsPageByKey(key: string | undefined | null) {
  return CMS_PAGES.find((p) => p.key === key) ?? CMS_PAGES[0];
}

export function fieldLabelFor(page: CmsPageDef, path: string) {
  if (path.endsWith(".footerBg")) return "풋터 배경색";
  if (path.endsWith("heroGradient")) return "배경 이미지 그라데이션";
  return page.fieldLabels?.[path] ?? path.split(".").slice(1).join(" · ");
}
