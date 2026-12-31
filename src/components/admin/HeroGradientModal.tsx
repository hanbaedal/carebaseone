"use client";

import { useState } from "react";
import { HOME_TEXT_COLORS } from "@/lib/home-hero";
import {
  HERO_GRADIENT_DIRECTIONS,
  HERO_GRADIENT_STRENGTHS,
  composeHeroGradient,
  heroGradientLabel,
  parseHeroGradientParts,
  resolveHeroGradientView,
} from "@/lib/hero-gradient";

export function HeroGradientModal({
  open,
  value,
  fallback,
  onClose,
  onSelect,
}: {
  open: boolean;
  value: string;
  fallback: string;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const parsed = parseHeroGradientParts(value || fallback, fallback);
  const formKey = open ? `${value || fallback}` : "";
  const [seenForm, setSeenForm] = useState(formKey);
  const [colorId, setColorId] = useState(parsed.colorId);
  const [strengthKey, setStrengthKey] = useState(parsed.kind === "none" ? "0" : parsed.kind === "default" ? "default" : parsed.strengthKey);
  const [direction, setDirection] = useState(parsed.direction);
  if (seenForm !== formKey) {
    setSeenForm(formKey);
    setColorId(parsed.colorId);
    setStrengthKey(parsed.kind === "none" ? "0" : parsed.kind === "default" ? "default" : parsed.strengthKey);
    setDirection(parsed.direction);
  }

  if (!open) return null;

  const composed =
    strengthKey === "default"
      ? "default"
      : composeHeroGradient(colorId, strengthKey as (typeof HERO_GRADIENT_STRENGTHS)[number]["key"], direction);
  const preview = resolveHeroGradientView(composed, fallback);
  const showDefault = fallback === "default";

  const choose = (
    nextColor: string,
    nextStrength: string,
    nextDirection: typeof direction,
  ) => {
    setColorId(nextColor);
    setStrengthKey(nextStrength);
    setDirection(nextDirection);
    if (nextStrength === "default") {
      onSelect("default");
      return;
    }
    onSelect(
      composeHeroGradient(
        nextColor,
        nextStrength as (typeof HERO_GRADIENT_STRENGTHS)[number]["key"],
        nextDirection,
      ),
    );
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hero-gradient-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xs rounded-xl border border-ink/10 bg-white p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="hero-gradient-title" className="text-sm font-semibold text-brand-ink">
          배경 이미지 그라데이션
        </h2>
        <p className="mt-1 text-[10px] text-ink/50">
          색, 농도, 방향을 고르면 미리보기에 반영됩니다. 저장 버튼으로 확정하세요.
        </p>

        <p className="mt-3 text-[11px] font-medium text-brand-ink">색</p>
        <div className="mt-1.5 grid grid-cols-4 gap-2">
          {HOME_TEXT_COLORS.map((item) => {
            const isSelected = item.id === colorId;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={item.label}
                onClick={() => choose(item.id, strengthKey === "default" ? "50" : strengthKey, direction)}
                className={`flex flex-col items-center gap-1 rounded-lg p-1.5 ${
                  isSelected ? "ring-2 ring-brand ring-offset-1" : "hover:bg-ink/5"
                }`}
              >
                <span
                  className="h-8 w-8 rounded-md border border-black/15 shadow-sm"
                  style={{ backgroundColor: item.hex }}
                />
                <span className="text-[9px] text-ink/55">{item.label}</span>
              </button>
            );
          })}
        </div>

        <p className="mt-3 text-[11px] font-medium text-brand-ink">방향</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {HERO_GRADIENT_DIRECTIONS.map((item) => {
            const isSelected = item.key === direction;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => choose(colorId, strengthKey === "default" || strengthKey === "0" || strengthKey === "100" ? "50" : strengthKey, item.key)}
                className={`rounded-md border px-2.5 py-1.5 text-[11px] ${
                  isSelected
                    ? "border-brand bg-brand/10 text-brand"
                    : "border-ink/15 text-brand-ink hover:bg-ink/5"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <p className="mt-3 text-[11px] font-medium text-brand-ink">농도</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {showDefault ? (
            <button
              type="button"
              onClick={() => choose(colorId, "default", direction)}
              className={`rounded-md border px-2.5 py-1.5 text-[11px] ${
                strengthKey === "default"
                  ? "border-brand bg-brand/10 text-brand"
                  : "border-ink/15 text-brand-ink hover:bg-ink/5"
              }`}
            >
              기본
            </button>
          ) : null}
          {HERO_GRADIENT_STRENGTHS.map((item) => {
            const isSelected = item.key === strengthKey;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => choose(colorId, item.key, direction)}
                className={`rounded-md border px-2.5 py-1.5 text-[11px] ${
                  isSelected
                    ? "border-brand bg-brand/10 text-brand"
                    : "border-ink/15 text-brand-ink hover:bg-ink/5"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="relative mt-3 h-16 overflow-hidden rounded-md border border-ink/15">
          <div className="absolute inset-0 bg-[#7d9a62]" aria-hidden />
          {preview.overlay ? (
            <div className="absolute inset-0" style={{ background: preview.overlay }} aria-hidden />
          ) : null}
          <div className="absolute inset-0 flex items-center justify-center text-[10px] text-white">
            {heroGradientLabel(composed, fallback)}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full rounded-md border border-ink/15 px-3 py-2 text-[12px] text-brand-ink hover:bg-ink/5"
        >
          닫기
        </button>
      </div>
    </div>
  );
}
