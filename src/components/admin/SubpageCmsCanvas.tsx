"use client";

import type { ReactNode } from "react";
import { MediaAwareImage } from "@/components/MediaAwareImage";
import { CompanyContactBlock } from "@/components/CompanyContactBlock";
import { CMS_FOOTER_FRAME, CMS_FOOTER_INNER_DOCKED } from "@/lib/footer-layout";
import type { CmsHeroSlots } from "@/lib/cms-page-hero";
import { fieldLabelFor, type CmsPageDef } from "@/lib/cms-pages";
import { cmsTypoInlineStyle } from "@/lib/cms-typography-styles";
import { GUEST_HERO_FRAME } from "@/lib/guest-layout";
import { cmsMediaSlugFromValue } from "@/lib/home-hero";
import { pageFooterBackgroundStyle, pageFooterTextColor, pageFooterTextShadow, resolvePageFooterBackground, PAGE_FOOTER_BG_DEFAULT } from "@/lib/page-footer";
import { isCmsHubPage } from "@/lib/cms-hub-pages";
import { HeroGradientLayer, heroImageDimClass } from "@/components/HeroGradientLayer";
import { defaultHeroGradient, resolveHeroGradientView } from "@/lib/hero-gradient";

function ring(active: boolean) {
  return active
    ? "rounded-md ring-2 ring-brand ring-offset-2 ring-offset-white"
    : "rounded-md hover:ring-2 hover:ring-brand/40 hover:ring-offset-2 hover:ring-offset-transparent";
}

function previewText(value: string, empty: string) {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : empty;
}

export function SubpageCmsCanvas({
  page,
  heroSrc,
  heroImageRaw,
  hero,
  values,
  contentPaths,
  activeSlot,
  footerBg,
  heroGradient,
  onSelectSlot,
  onEditFooter,
  onPickBackground,
  body,
  publicHero = false,
  sharpHero = false,
}: {
  page: CmsPageDef;
  heroSrc: string;
  heroImageRaw?: string;
  hero: CmsHeroSlots;
  values: Record<string, string>;
  contentPaths: string[];
  activeSlot: string | null;
  footerBg: string;
  heroGradient: string;
  onSelectSlot: (path: string) => void;
  onEditFooter: () => void;
  onPickBackground: () => void;
  /** 공개 페이지와 같은 본문. 있으면 필드 목록 대신 이 영역을 그립니다. */
  body?: ReactNode;
  /** 회사특징처럼 공개 히어로 높이에 맞춥니다. */
  publicHero?: boolean;
  /** 회사소개 허브 — 원본을 선명하게, 기존 박스 안에 전부 표시 */
  sharpHero?: boolean;
}) {
  const footerBgCss = resolvePageFooterBackground(footerBg, PAGE_FOOTER_BG_DEFAULT);
  const footerColor = pageFooterTextColor(footerBgCss);
  const heroGradientFallback = defaultHeroGradient(page.section, sharpHero);
  const heroGradientView = resolveHeroGradientView(heroGradient, heroGradientFallback);

  const kicker = hero.kicker ? values[hero.kicker] ?? "" : "";
  const title = hero.title ? values[hero.title] ?? "" : "";
  const lede = hero.lede ? values[hero.lede] ?? "" : "";

  return (
    <div className="flex h-[calc(100dvh-4.5rem)] max-h-[calc(100dvh-4.5rem)] flex-col overflow-hidden bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <section className="bg-paper">
          <div
            className={
              sharpHero
                ? "relative mx-auto w-full max-w-[1200px] bg-paper"
                : `${GUEST_HERO_FRAME} bg-brand-ink text-white ${publicHero ? "min-h-[56vh]" : "min-h-[42vh]"}`
            }
          >
          <MediaAwareImage
            src={heroSrc}
            mediaSlug={cmsMediaSlugFromValue(heroImageRaw)}
            alt=""
            fill={!sharpHero}
            priority
            variant={sharpHero ? "original" : "display"}
            className={
              sharpHero
                ? "block h-auto w-full border border-brand-ink/30"
                : heroImageDimClass(heroGradientView.dimImage, "object-cover object-center")
            }
          />
          <HeroGradientLayer value={heroGradient} fallback={heroGradientFallback} />
          <button
            type="button"
            aria-label="배경 이미지 편집"
            onClick={onPickBackground}
            className="absolute inset-0 z-[1] cursor-pointer border-0 bg-transparent"
          />
          <div
            className={`relative z-[2] flex w-full flex-col justify-end ${
              sharpHero
                ? "absolute inset-x-0 bottom-0 px-guest-gutter pb-8 pt-10"
                : publicHero
                  ? "min-h-[56vh] px-guest-gutter pb-16 pt-28"
                  : "min-h-[42vh] px-6 pb-12 pt-20"
            }`}
          >
            {hero.kicker ? (
              <button
                type="button"
                onClick={() => onSelectSlot(hero.kicker!)}
                className={`relative w-fit border-0 bg-transparent p-0 text-left ${ring(activeSlot === hero.kicker)}`}
              >
                <p className="font-semibold tracking-[0.22em]" style={cmsTypoInlineStyle(hero.kicker, values)}>
                  {previewText(kicker, "키커")}
                </p>
              </button>
            ) : null}
            {hero.title ? (
              <button
                type="button"
                onClick={() => onSelectSlot(hero.title!)}
                className={`relative mt-4 block w-full max-w-3xl border-0 bg-transparent p-0 text-left ${ring(activeSlot === hero.title)}`}
              >
                <span
                  className="block whitespace-pre-line font-display leading-tight"
                  style={cmsTypoInlineStyle(hero.title, values)}
                >
                  {previewText(title, "제목")}
                </span>
              </button>
            ) : null}
            {hero.lede ? (
              <button
                type="button"
                onClick={() => onSelectSlot(hero.lede!)}
                className={`relative mt-5 block max-w-4xl border-0 bg-transparent p-0 text-left ${ring(activeSlot === hero.lede)}`}
              >
                <span
                  className="block whitespace-pre-line leading-8"
                  style={cmsTypoInlineStyle(hero.lede, values)}
                >
                  {previewText(lede, "소개 문구")}
                </span>
              </button>
            ) : null}
          </div>
          </div>
        </section>

        {body ?? (contentPaths.length > 0 ? (
        <section className="mx-auto max-w-3xl space-y-3 px-6 py-10">
          <p className="text-[11px] font-medium text-ink/45">
            {isCmsHubPage(page.key) ? "허브 하위 카드 요약" : `${page.label} 본문 · 버튼`}
          </p>
          {contentPaths.map((path) => {
            const raw = values[path] ?? "";
            const label = fieldLabelFor(page, path);
            const isMultiline = raw.includes("\n") || raw.length > 80;
            const typo = cmsTypoInlineStyle(path, values);
            return (
              <button
                key={path}
                type="button"
                onClick={() => onSelectSlot(path)}
                className={`block w-full border border-ink/10 bg-white p-4 text-left shadow-sm ${ring(activeSlot === path)}`}
              >
                <p className="text-[10px] font-semibold uppercase tracking-wide text-brand">{label}</p>
                <p
                  className={`mt-2 text-sm leading-7 ${isMultiline ? "line-clamp-6 whitespace-pre-line" : "truncate"}`}
                  style={typo ?? { color: "rgba(15,23,42,0.8)" }}
                >
                  {previewText(raw, "내용 없음 — 클릭하여 입력")}
                </p>
              </button>
            );
          })}
        </section>
        ) : null)}
      </div>

      <footer
        className={`${CMS_FOOTER_FRAME} shrink-0 cursor-pointer border-t border-black/10`}
        style={{ ...pageFooterBackgroundStyle(footerBgCss), color: footerColor, textShadow: pageFooterTextShadow(footerColor) }}
        onClick={onEditFooter}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onEditFooter();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label="풋터 배경색 편집"
      >
        <div className={CMS_FOOTER_INNER_DOCKED}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
            <CompanyContactBlock onBrandBg compact className="min-w-0 flex-1" />
          </div>
        </div>
      </footer>
    </div>
  );
}