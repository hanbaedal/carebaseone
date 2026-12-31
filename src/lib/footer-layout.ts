import { HOME_CONTENT_GUTTER } from "@/lib/home-layout";

/** 풋터 배경까지 본문과 같은 1200px 안에 둡니다. */
export const CMS_FOOTER_FRAME = "mx-auto w-full max-w-[1200px]";

/** 페이지 풋터 — 사이트 가로 폭·좌측 여백을 히어로 텍스트와 동일하게 */
export const CMS_FOOTER_INNER = `${HOME_CONTENT_GUTTER} py-4 sm:py-5`;

/** 홈 — 히어로와 한 화면에 붙는 풋터 */
export const CMS_FOOTER_INNER_DOCKED = `${HOME_CONTENT_GUTTER} shrink-0 py-2.5 sm:py-3`;