"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { saveContentInline } from "@/app/admin/actions";
import { HomeCmsCanvas } from "@/components/admin/HomeCmsCanvas";
import { SubpageCmsCanvas } from "@/components/admin/SubpageCmsCanvas";
import { MediaAwareImage } from "@/components/MediaAwareImage";
import {
  cmsUsesPublicHero,
  resolveCmsVisualBody,
} from "@/components/admin/resolveCmsVisualBody";
import { FontFamilyModal } from "@/components/admin/FontFamilyModal";
import { FontScaleStepper } from "@/components/admin/FontScaleStepper";
import { MediaPickerModal, type CmsMediaOption } from "@/components/admin/MediaPickerModal";
import { TextColorModal } from "@/components/admin/TextColorModal";
import { FooterBgModal } from "@/components/admin/FooterBgModal";
import { HeroGradientModal } from "@/components/admin/HeroGradientModal";
import {
  defaultHeroGradient,
  heroGradientLabel,
  heroGradientPath,
} from "@/lib/hero-gradient";
import type { KoCmsField } from "@/lib/content";
import { fieldLabelFor, isSubmenuHeroOnlyPage, type CmsPageDef } from "@/lib/cms-pages";
import {
  cmsContentFieldPaths,
  cmsHeroSlots,
  isCmsImageFieldPath,
  cmsPageHeroImagePath,
  resolveCmsPageHeroRaw,
  resolveCmsPageHeroSrc,
} from "@/lib/cms-page-hero";
import {
  isCmsTypoTextPath,
  resolveCmsTypoTextSlot,
} from "@/lib/cms-typography";
import {
  colorPathFor,
  defaultColorForTextPath,
  defaultFontForTextPath,
  fontPathFor,
  scalePathFor,
  clampHomeScale,
  homeFontLabel,
  cmsMediaSlugFromValue,
  resolveHeroImageSrc,
  resolveHomeTextColorHex,
  parseHomeScale,
  type HomeFontId,
  type HomeTextColorId,
} from "@/lib/home-hero";
import {
  PAGE_FOOTER_BG_DEFAULT,
  pageFooterBgLabel,
  pageFooterPaths,
} from "@/lib/page-footer";
import { filterHubCanvasContentPaths } from "@/lib/cms-hub-pages";

const HOME_CMS_PATHS = [
  "home.heroImage",
  "home.kicker",
  "home.kickerFont",
  "home.kickerScale",
  "home.kickerColor",
  "home.headline",
  "home.headlineFont",
  "home.headlineScale",
  "home.headlineColor",
  "home.lede",
  "home.ledeFont",
  "home.ledeScale",
  "home.ledeColor",
  "home.footerBg",
  "home.heroGradient",
] as const;

type HomeSlot = (typeof HOME_CMS_PATHS)[number];

function textareaRows(path: string, multiline: boolean) {
  if (path === "home.kicker") return 2;
  if (path.endsWith("beoneNote") || path.endsWith(".note") || path.endsWith(".summary")) {
    return 10;
  }
  if (path === "home.headline" || path.endsWith(".title") || path.endsWith(".lede") || path.endsWith(".text")) {
    return 6;
  }
  if (path.endsWith(".body") || path.endsWith(".items")) return 8;
  if (multiline) return 8;
  return 3;
}

function isLongTextPath(path: string) {
  return (
    path.endsWith(".body") ||
    path.endsWith(".lede") ||
    path.endsWith(".text") ||
    path.endsWith(".summary") ||
    path.endsWith(".note") ||
    path.endsWith("beoneNote") ||
    path.endsWith(".items") ||
    path.endsWith(".headline") ||
    path === "home.kicker" ||
    path === "home.headline" ||
    path === "home.lede"
  );
}

function isMetaEditorPath(path: string) {
  return (
    path.endsWith("Scale") ||
    path.endsWith("Color") ||
    path.endsWith("Font") ||
    path.endsWith("footerBg") ||
    path.endsWith("heroGradient") ||
    isCmsImageFieldPath(path)
  );
}

type HomePreviewSlot = "home.heroImage" | "home.kicker" | "home.headline" | "home.lede";

function resolvePreviewActiveSlot(
  slot: string,
  typoTextPath: string | null,
  pin: HomePreviewSlot | null,
): HomePreviewSlot | null {
  if (pin === "home.kicker" || pin === "home.headline") return pin;
  if (slot === "home.heroImage") return "home.heroImage";
  if (
    typoTextPath === "home.kicker" ||
    typoTextPath === "home.headline" ||
    typoTextPath === "home.lede"
  )
    return typoTextPath as HomePreviewSlot;
  if (slot === "home.lede") return "home.lede";
  return null;
}

export function CmsVisualEditor({
  page,
  fields,
  notice,
  noticeError,
  mediaOptions: mediaOptionsProp = [],
  inheritedHeroImage = "",
  inheritedHeroGradient = "",
}: {
  page: CmsPageDef;
  fields: KoCmsField[];
  previewFocus?: string;
  notice?: string;
  noticeError?: boolean;
  mediaOptions?: CmsMediaOption[];
  inheritedHeroImage?: string;
  inheritedHeroGradient?: string;
}) {
  const isHome = page.key === "home";
  const usePublicHero = cmsUsesPublicHero(page.key);
  const router = useRouter();
  const [mediaOptions, setMediaOptions] = useState<CmsMediaOption[]>(mediaOptionsProp);
  const mediaFetchStarted = useRef(false);
  const editorFields = useMemo(() => {
    const list = isHome
      ? fields.filter((f) => (HOME_CMS_PATHS as readonly string[]).includes(f.path))
      : fields;
    const scoped = isSubmenuHeroOnlyPage(page.key)
      ? list.filter((f) =>
          /\.(heroImage|heroGradient|kicker|title|lede|kickerFont|kickerScale|kickerColor|titleFont|titleScale|titleColor|ledeFont|ledeScale|ledeColor)$/.test(
            f.path,
          ),
        )
      : list;
    return scoped.filter(
      (f) =>
        !f.path.endsWith("footerText") &&
        f.path !== "aboutFeatures.ctaProduct" &&
        f.path !== "aboutFeatures.ctaGreeting",
    );
  }, [fields, isHome, page.key]);

  const heroSlots = useMemo(() => cmsHeroSlots(page), [page]);
  const heroImagePath = isHome
    ? "home.heroImage"
    : cmsPageHeroImagePath(page.section, page.productCategory);

  const defaultPath = useMemo(() => {
    if (page.productCategory) {
      return `product.categories.${page.productCategory}.title`;
    }
    return (
      editorFields.find((f) => f.path.endsWith(".body"))?.path ??
      editorFields.find((f) => f.path.endsWith(".headline") || f.path.endsWith(".title"))?.path ??
      heroSlots.title ??
      editorFields[0]?.path ??
      ""
    );
  }, [editorFields, heroSlots.title, page.productCategory]);

  const [slot, setSlot] = useState(defaultPath);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);
  const [fontOpen, setFontOpen] = useState(false);
  const [footerBgOpen, setFooterBgOpen] = useState(false);
  const [heroGradientOpen, setHeroGradientOpen] = useState(false);
  const [previewPin, setPreviewPin] = useState<HomePreviewSlot | null>(null);
  const [saving, setSaving] = useState(false);
  const [inlineNotice, setInlineNotice] = useState<{ text: string; error?: boolean } | null>(
    null,
  );

  const active = useMemo(
    () => editorFields.find((f) => f.path === slot) ?? editorFields[0],
    [editorFields, slot],
  );

  const valueByPath = useMemo(() => {
    const map: Record<string, string> = {};
    for (const f of editorFields) map[f.path] = f.ko;
    return map;
  }, [editorFields]);

  const [draft, setDraft] = useState(valueByPath);
  const [draftSource, setDraftSource] = useState(valueByPath);
  if (draftSource !== valueByPath) {
    setDraftSource(valueByPath);
    setDraft(valueByPath);
  }

  const navKey = `${page.key}\0${defaultPath}`;
  const [seenNav, setSeenNav] = useState(navKey);
  if (seenNav !== navKey) {
    setSeenNav(navKey);
    setSlot(defaultPath);
    setPreviewPin(null);
  }

  useEffect(() => {
    if (!mediaOpen || mediaFetchStarted.current) return;
    mediaFetchStarted.current = true;
    void fetch("/api/admin/cms-media")
      .then((res) => (res.ok ? res.json() : []))
      .then((items: CmsMediaOption[]) => {
        if (Array.isArray(items) && items.length > 0) {
          setMediaOptions((prev) => {
            const map = new Map(prev.map((item) => [item.slug, item]));
            for (const item of items) map.set(item.slug, item);
            return Array.from(map.values());
          });
        }
      })
      .catch(() => {
        mediaFetchStarted.current = false;
      });
  }, [mediaOpen]);

  const textPath = resolveCmsTypoTextSlot(slot);
  if (textPath && textPath !== slot) {
    setSlot(textPath);
  }

  const slotTitle = active
    ? `${fieldLabelFor(page, active.path)} \`${active.path.split(".").slice(-2).join(".")}\``
    : "";

  const multiline =
    Boolean(active?.multiline) ||
    Boolean(active?.path && isLongTextPath(active.path)) ||
    Boolean(active?.path?.endsWith(".title"));

  const isScaleField = active?.path.endsWith("Scale");
  const isMediaField = Boolean(active?.path && isCmsImageFieldPath(active.path));
  const mediaSlotPath =
    active?.path && isCmsImageFieldPath(active.path) ? active.path : heroImagePath;
  const hasHeroImage = useMemo(
    () => editorFields.some((f) => f.path === heroImagePath),
    [editorFields, heroImagePath],
  );
  const typoTextPath = resolveCmsTypoTextSlot(slot);
  const textField = useMemo(
    () => (typoTextPath ? editorFields.find((f) => f.path === typoTextPath) : active),
    [typoTextPath, editorFields, active],
  );
  const linkedScalePath = typoTextPath ? scalePathFor(typoTextPath) : null;
  const linkedColorPath = typoTextPath ? colorPathFor(typoTextPath) : null;
  const linkedFontPath = typoTextPath ? fontPathFor(typoTextPath) : null;
  const showTypography = Boolean(
    typoTextPath && isCmsTypoTextPath(typoTextPath) && !isMediaField,
  );
  const colorFallback = typoTextPath ? defaultColorForTextPath(typoTextPath) : "blue";

  const footerPaths = pageFooterPaths(page.section);
  const heroGradientField = heroGradientPath(page.section, page.productCategory);
  const heroGradientFallback =
    inheritedHeroGradient.trim() || defaultHeroGradient(page.section, page.key === "about");
  const shownHeroGradient = (draft[heroGradientField] ?? "").trim() || heroGradientFallback;
  const hasPageFooter = useMemo(
    () => editorFields.some((f) => f.path === footerPaths.bg),
    [editorFields, footerPaths.bg],
  );
  const isFooterBgField = active?.path === footerPaths.bg;

  const persistKoFields = useCallback(
    async (fields: Record<string, string>) => {
      setSaving(true);
      setInlineNotice(null);
      const fd = new FormData();
      fd.set("section", page.section);
      for (const [path, ko] of Object.entries(fields)) {
        fd.set(`ko:${encodeURIComponent(path)}`, ko);
      }
      try {
        const result = await saveContentInline(fd);
        setInlineNotice({
          text: result.message,
          error: result.status === "error",
        });
        if (result.status !== "error") router.refresh();
      } catch {
        setInlineNotice({ text: "저장하지 못했습니다.", error: true });
      } finally {
        setSaving(false);
      }
    },
    [page.section, router],
  );

  const buildSavePayload = useCallback((): Record<string, string> => {
    if (isHome) {
      const payload: Record<string, string> = {};
      for (const path of HOME_CMS_PATHS) {
        payload[path] = draft[path] ?? valueByPath[path] ?? "";
      }
      return payload;
    }
    const payload: Record<string, string> = {};
    for (const field of editorFields) {
      payload[field.path] = draft[field.path] ?? valueByPath[field.path] ?? "";
      if (!isCmsTypoTextPath(field.path)) continue;
      for (const kind of ["Font", "Scale", "Color"] as const) {
        const meta = `${field.path}${kind}`;
        if (meta in draft || meta in valueByPath) {
          payload[meta] = draft[meta] ?? valueByPath[meta] ?? "";
        }
      }
    }
    // 현재 편집 슬롯 타이포 메타는 항상 포함 (메시지에 없어도 저장)
    if (typoTextPath && isCmsTypoTextPath(typoTextPath)) {
      payload[typoTextPath] = draft[typoTextPath] ?? valueByPath[typoTextPath] ?? "";
      for (const kind of ["Font", "Scale", "Color"] as const) {
        const meta = `${typoTextPath}${kind}`;
        payload[meta] = draft[meta] ?? valueByPath[meta] ?? "";
      }
    }
    return payload;
  }, [draft, editorFields, isHome, typoTextPath, valueByPath]);

  const handleSave = () => {
    if (saving) return;
    const payload = buildSavePayload();
    if (Object.keys(payload).length === 0) return;
    void persistKoFields(payload);
  };

  const openImagePicker = (path: string) => {
    setPreviewPin(null);
    setSlot(path);
    setMediaOpen(true);
  };

  const openBackgroundPicker = () => {
    openImagePicker(heroImagePath);
  };

  const pinPreviewForTextTools = () => {
    if (typoTextPath && isCmsTypoTextPath(typoTextPath)) {
      if (isHome) setPreviewPin(typoTextPath as HomePreviewSlot);
      setSlot(typoTextPath);
    }
  };

  const handleHomeSlot = (key: HomeSlot) => {
    setPreviewPin(null);
    setSlot(key);
    if (key === "home.heroImage") setMediaOpen(true);
  };

  const currentScaleValue = () => {
    const path = linkedScalePath ?? (active?.path.endsWith("Scale") ? active.path : scalePathFor(active?.path ?? ""));
    if (!path) return 100;
    return parseHomeScale(draft[path] ?? "100");
  };

  const pickScale = (percent: number) => {
    const next = clampHomeScale(percent);
    const path =
      linkedScalePath ??
      (active?.path.endsWith("Scale") ? active.path : scalePathFor(active?.path ?? ""));
    if (!path?.endsWith("Scale")) return;
    const textPath =
      previewPin ?? (typoTextPath && isCmsTypoTextPath(typoTextPath) ? typoTextPath : null) ??
      resolveCmsTypoTextSlot(path);
    pinPreviewForTextTools();
    setDraft((d) => ({ ...d, [path]: String(next) }));
    if (textPath && isCmsTypoTextPath(textPath)) {
      if (isHome) setPreviewPin(textPath as HomePreviewSlot);
      setSlot(textPath);
    }
  };

  const pickFont = (fontId: HomeFontId) => {
    if (!linkedFontPath) return;
  const textPath =
      previewPin ?? (typoTextPath && isCmsTypoTextPath(typoTextPath) ? typoTextPath : null);
    setDraft((d) => ({ ...d, [linkedFontPath]: fontId }));
    if (textPath && isCmsTypoTextPath(textPath)) {
      if (isHome) setPreviewPin(textPath as HomePreviewSlot);
      setSlot(textPath);
    }
  };

  const pickFooterBg = (bgId: string) => {
    setDraft((d) => ({ ...d, [footerPaths.bg]: bgId }));
  };

  const pickHeroGradient = (id: string) => {
    setDraft((d) => ({ ...d, [heroGradientField]: id }));
  };

  const pickColor = (colorId: HomeTextColorId) => {
    if (!linkedColorPath) return;
    const textPath =
      previewPin ?? (typoTextPath && isCmsTypoTextPath(typoTextPath) ? typoTextPath : null);
    setDraft((d) => ({ ...d, [linkedColorPath]: colorId }));
    if (textPath && isCmsTypoTextPath(textPath)) {
      if (isHome) setPreviewPin(textPath as HomePreviewSlot);
      setSlot(textPath);
    }
  };

  const heroSrc = resolveHeroImageSrc(draft["home.heroImage"]);
  const canvasValues = useMemo(() => {
    const map: Record<string, string> = { ...valueByPath, ...draft };
    for (const field of editorFields) {
      map[field.path] = draft[field.path] ?? valueByPath[field.path] ?? "";
    }
    return map;
  }, [draft, editorFields, valueByPath]);

  const contentPaths = useMemo(() => {
    const paths = cmsContentFieldPaths(
      editorFields.map((f) => f.path),
      heroSlots,
    );
    if (page.productCategory) {
      const prefix = `product.categories.${page.productCategory}.`;
      return paths.filter((path) => path.startsWith(prefix));
    }
    const withoutGreetingCtas =
      page.key === "greeting"
        ? paths.filter(
            (path) =>
              path !== "aboutGreeting.ctaFeatures" && path !== "aboutGreeting.ctaContact",
          )
        : paths;
    return filterHubCanvasContentPaths(page.key, withoutGreetingCtas);
  }, [editorFields, heroSlots, page.productCategory, page.key]);

  const previewActiveSlot = isHome
    ? resolvePreviewActiveSlot(slot, typoTextPath, previewPin)
    : null;

  const ownHeroRaw = resolveCmsPageHeroRaw(
    page.section,
    canvasValues,
    page.productCategory,
  );
  const subpageHeroRaw = ownHeroRaw || inheritedHeroImage.trim();
  const heroCanvasValues = subpageHeroRaw
    ? { ...canvasValues, [heroImagePath]: subpageHeroRaw }
    : canvasValues;
  const subpageHeroSrc = resolveCmsPageHeroSrc(
    page.section,
    heroCanvasValues,
    page.key,
    page.productCategory,
  );

  const showNotice = inlineNotice?.text ?? notice;
  const showNoticeError = inlineNotice ? inlineNotice.error : noticeError;

  const showTextEditor =
    (typoTextPath && textField) ||
    Boolean(active && !isMediaField && !isScaleField && !isFooterBgField);

  const showSaveFooter = editorFields.length > 0;

  const handleSubpageSlot = (path: string) => {
    setPreviewPin(null);
    setSlot(path);
  };

  return (
    <div>
      {showNotice ? (
        <p
          className={`px-3 pt-2 text-xs sm:px-4 ${showNoticeError ? "text-red-800" : "text-forest"}`}
        >
          {showNotice}
        </p>
      ) : null}

      <div className="grid items-start xl:grid-cols-[minmax(0,1fr)_17.5rem]">
        <div className="relative flex h-[calc(100dvh-4.5rem)] max-h-[calc(100dvh-4.5rem)] flex-col overflow-hidden bg-white">
          {!isHome ? (
            <a
              href={page.preview}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute right-3 top-3 z-30 rounded-md bg-white/90 px-2 py-1 text-[10px] text-brand shadow-sm ring-1 ring-ink/10 hover:underline"
            >
              공개 보기
            </a>
          ) : null}
          {isHome ? (
            <HomeCmsCanvas
              compact
              heroSrc={heroSrc}
              heroImageRaw={draft["home.heroImage"]}
              kicker={draft["home.kicker"] ?? ""}
              headline={draft["home.headline"] ?? ""}
              lede={draft["home.lede"] ?? ""}
              kickerScale={draft["home.kickerScale"] ?? "100"}
              headlineScale={draft["home.headlineScale"] ?? "100"}
              ledeScale={draft["home.ledeScale"] ?? "100"}
              kickerColor={draft["home.kickerColor"] ?? "blue"}
              headlineColor={draft["home.headlineColor"] ?? "black"}
              ledeColor={draft["home.ledeColor"] ?? "white"}
              kickerFont={draft["home.kickerFont"] ?? "gothic"}
              headlineFont={draft["home.headlineFont"] ?? "gothic"}
              ledeFont={draft["home.ledeFont"] ?? "myeongjo"}
              footerBg={draft["home.footerBg"] ?? "white"}
              heroGradient={draft["home.heroGradient"] ?? heroGradientFallback}
              activeSlot={previewActiveSlot}
              onSelectSlot={handleHomeSlot}
              onPickBackground={openBackgroundPicker}
            />
          ) : (
            <SubpageCmsCanvas
              page={page}
              heroSrc={subpageHeroSrc}
              heroImageRaw={subpageHeroRaw}
              hero={heroSlots}
              values={canvasValues}
              contentPaths={contentPaths}
              activeSlot={slot}
              footerBg={draft[footerPaths.bg] ?? PAGE_FOOTER_BG_DEFAULT}
              heroGradient={shownHeroGradient}
              onSelectSlot={handleSubpageSlot}
              onEditFooter={() => {
                setPreviewPin(null);
                setFooterBgOpen(true);
              }}
              onPickBackground={openBackgroundPicker}
              publicHero={usePublicHero}
              sharpHero={page.key === "about"}
              body={resolveCmsVisualBody({
                page,
                values: canvasValues,
                activeSlot: slot,
                onSelectSlot: handleSubpageSlot,
                onPickImage: openImagePicker,
              })}
            />
          )}
        </div>

        <aside className="sticky top-14 z-20 flex max-h-[calc(100dvh-3.5rem)] flex-col overflow-hidden border-l border-line bg-white">
          <div className="border-b border-ink/10 px-3 py-2">
            <p className="text-[11px] font-semibold text-brand-ink">슬롯 편집</p>
            <p className="mt-0.5 truncate text-[10px] text-ink/45">{slotTitle}</p>
          </div>

          {hasHeroImage ? (
            <div className="shrink-0 border-b border-ink/10 px-3 py-2">
              <button
                type="button"
                onClick={openBackgroundPicker}
                className="w-full rounded-md bg-brand px-2 py-2 text-[12px] font-medium text-white hover:opacity-95"
              >
                배경 이미지 선택
              </button>
              {page.key === "about" ? (
                <button
                  type="button"
                  onClick={openBackgroundPicker}
                  className="relative mt-2 block w-full overflow-hidden rounded-md border border-brand-ink/30 bg-paper"
                  aria-label="선택한 배경 이미지"
                >
                  <MediaAwareImage
                    src={subpageHeroSrc}
                    mediaSlug={cmsMediaSlugFromValue(subpageHeroRaw)}
                    alt=""
                    variant="original"
                    className="block h-auto w-full"
                  />
                </button>
              ) : null}
              <p className="mt-1 truncate text-[10px] text-ink/45">
                {draft[heroImagePath]
                  ? draft[heroImagePath].startsWith("/")
                    ? draft[heroImagePath]
                    : `미디어 ${draft[heroImagePath]}`
                  : "기본 이미지"}
              </p>
            </div>
          ) : null}

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="border-b border-ink/10 px-2 py-2">
            <label className="grid gap-1 text-[10px] text-ink/50">
              편집 슬롯
              <select
                value={active?.path ?? ""}
                onChange={(e) => {
                  setPreviewPin(null);
                  setSlot(e.target.value);
                }}
                className="rounded border border-ink/15 bg-white px-2 py-1.5 text-[12px] text-brand-ink"
              >
                {editorFields
                  .filter((field) => !isMetaEditorPath(field.path))
                  .map((field) => (
                    <option key={field.path} value={field.path}>
                      {fieldLabelFor(page, field.path)}
                    </option>
                  ))}
              </select>
            </label>
          </div>

          {isMediaField ? (
            <div className="border-b border-ink/10 px-3 py-2">
              <button
                type="button"
                onClick={() => setMediaOpen(true)}
                className="w-full rounded-md border border-ink/15 bg-ink/5 px-2 py-2 text-[12px] text-brand hover:bg-brand/5"
              >
                갤러리에서 배경 이미지 선택
              </button>
              <p className="mt-1 truncate text-[10px] text-ink/45">
                {draft[mediaSlotPath]
                  ? draft[mediaSlotPath].startsWith("/")
                    ? draft[mediaSlotPath]
                    : `미디어 ${draft[mediaSlotPath]}`
                  : "기본 이미지"}
              </p>
            </div>
          ) : null}

          {showTypography ? (
            <div className="shrink-0 border-b border-ink/10 bg-ink/[0.02] px-3 py-2">
              <p className="text-[10px] font-medium text-ink/55">글자 스타일</p>
            </div>
          ) : null}

          {showTypography && linkedFontPath ? (
            <div className="shrink-0 border-b border-ink/10 px-3 py-2">
              <button
                type="button"
                onClick={() => {
                  pinPreviewForTextTools();
                  setFontOpen(true);
                }}
                className="w-full rounded-md border border-ink/15 bg-ink/5 px-2 py-2 text-[12px] text-brand hover:bg-brand/5"
              >
                글자 폰트 (
                {homeFontLabel(
                  draft[linkedFontPath] ?? "",
                  defaultFontForTextPath(typoTextPath!),
                )}
                )
              </button>
            </div>
          ) : null}

          {showTypography && linkedScalePath ? (
            <div className="shrink-0 border-b border-ink/10 px-3 py-2">
              <FontScaleStepper value={currentScaleValue()} onChange={pickScale} />
              <p className="mt-1 text-[10px] text-ink/45">100% = 기준 크기 · 50~300% (10% 단위)</p>
            </div>
          ) : null}

          {showTypography && linkedColorPath ? (
            <div className="shrink-0 border-b border-ink/10 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-brand-ink">글자 컬러</span>
                <button
                  type="button"
                  onClick={() => {
                    pinPreviewForTextTools();
                    setColorOpen(true);
                  }}
                  aria-label="글자 컬러 선택"
                  className="h-8 w-8 shrink-0 rounded-md border border-ink/20 shadow-sm ring-brand transition hover:ring-2"
                  style={{
                    backgroundColor: resolveHomeTextColorHex(
                      draft[linkedColorPath],
                      defaultColorForTextPath(typoTextPath!),
                    ),
                  }}
                />
              </div>
            </div>
          ) : null}

          {showTextEditor ? (
            <form
              className="flex min-h-0 flex-1 flex-col"
              onSubmit={(e) => {
                e.preventDefault();
                handleSave();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  handleSave();
                }
              }}
            >
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
                {(() => {
                  const editPath = typoTextPath ?? active!.path;
                  const field = typoTextPath && textField ? textField : active!;
                  const value = draft[editPath] ?? field.ko;
                  const editMultiline =
                    field.multiline ||
                    multiline ||
                    isLongTextPath(editPath) ||
                    editPath.endsWith(".title") ||
                    value.includes("\n") ||
                    value.length > 40;
                  return (
                    <label className="grid gap-1 text-[11px] text-ink/60">
                      내용 (한국어)
                      {editMultiline ? (
                        <textarea
                          value={value}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, [editPath]: e.target.value }))
                          }
                          rows={textareaRows(editPath, editMultiline)}
                          className="min-h-[10rem] max-h-[28rem] w-full resize-y rounded border border-ink/15 bg-white px-2 py-2 text-[13px] leading-6 outline-none focus:border-forest"
                        />
                      ) : (
                        <input
                          value={value}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, [editPath]: e.target.value }))
                          }
                          className="w-full rounded border border-ink/15 bg-white px-2 py-1.5 text-[13px] outline-none focus:border-forest"
                        />
                      )}
                    </label>
                  );
                })()}
              </div>
            </form>
          ) : isMediaField ? (
            <p className="p-3 text-[11px] leading-5 text-ink/50">
              미리보기 이미지를 클릭하거나 위 버튼으로 이미지를 선택한 뒤 저장하세요.
            </p>
          ) : (
            <p className="p-3 text-[11px] text-ink/45">편집할 문구가 없습니다.</p>
          )}
          </div>

          <div className="shrink-0 border-t border-ink/10 px-3 py-2">
            <button
              type="button"
              onClick={() => setHeroGradientOpen(true)}
              className="w-full rounded-md border border-ink/15 bg-ink/5 px-2 py-2 text-[12px] text-brand hover:bg-brand/5"
            >
              배경 이미지 그라데이션 (
              {heroGradientLabel(shownHeroGradient, heroGradientFallback)})
            </button>
          </div>

          {hasPageFooter ? (
            <div className="shrink-0 border-t border-ink/10 px-3 py-2">
              <button
                type="button"
                onClick={() => setFooterBgOpen(true)}
                className="w-full rounded-md border border-ink/15 bg-ink/5 px-2 py-2 text-[12px] text-brand hover:bg-brand/5"
              >
                풋터 배경색 (
                {pageFooterBgLabel(draft[footerPaths.bg] ?? "", PAGE_FOOTER_BG_DEFAULT)})
              </button>
            </div>
          ) : null}

          {showSaveFooter ? (
            <div className="mt-auto shrink-0 border-t border-ink/10 bg-white p-3">
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="w-full rounded-md bg-forest px-3 py-2.5 text-[12px] font-medium tracking-wide text-cream hover:opacity-95 disabled:opacity-60"
              >
                {saving ? "저장 중…" : "저장"}
              </button>
            </div>
          ) : null}
        </aside>
      </div>

      <MediaPickerModal
        open={mediaOpen}
        options={mediaOptions}
        currentSlug={draft[mediaSlotPath] ?? ""}
        onClose={() => setMediaOpen(false)}
        onSelect={(slug) => {
          setDraft((d) => ({ ...d, [mediaSlotPath]: slug }));
        }}
      />

      <FooterBgModal
        open={footerBgOpen}
        value={draft[footerPaths.bg] ?? ""}
        onClose={() => setFooterBgOpen(false)}
        onSelect={pickFooterBg}
      />

      <HeroGradientModal
        open={heroGradientOpen}
        value={draft[heroGradientField] ?? ""}
        fallback={heroGradientFallback}
        onClose={() => setHeroGradientOpen(false)}
        onSelect={pickHeroGradient}
      />

      <FontFamilyModal
        open={fontOpen}
        value={linkedFontPath ? (draft[linkedFontPath] ?? "") : ""}
        fallback={typoTextPath ? defaultFontForTextPath(typoTextPath) : "gothic"}
        onClose={() => setFontOpen(false)}
        onSelect={pickFont}
      />

      <TextColorModal
        open={colorOpen}
        value={linkedColorPath ? (draft[linkedColorPath] ?? "") : ""}
        fallback={colorFallback}
        onClose={() => setColorOpen(false)}
        onSelect={pickColor}
      />

    </div>
  );
}