"use client";

import { useState } from "react";
import { HOME_TEXT_COLORS } from "@/lib/home-hero";
import {
  PAGE_FOOTER_BG_DEFAULT,
  PAGE_FOOTER_OPACITIES,
  composeFooterBgId,
  parseFooterBgParts,
  resolvePageFooterBackground,
} from "@/lib/page-footer";

export function FooterBgModal({
  open,
  value,
  onClose,
  onSelect,
}: {
  open: boolean;
  value: string;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const parsed = parseFooterBgParts(value || PAGE_FOOTER_BG_DEFAULT);
  const formKey = open ? `${parsed.colorId}:${parsed.opacityKey}` : "";
  const [seenForm, setSeenForm] = useState(formKey);
  const [colorId, setColorId] = useState(parsed.colorId);
  const [opacityKey, setOpacityKey] = useState<(typeof PAGE_FOOTER_OPACITIES)[number]["key"]>(
    parsed.opacityKey,
  );
  if (seenForm !== formKey) {
    setSeenForm(formKey);
    setColorId(parsed.colorId);
    setOpacityKey(parsed.opacityKey);
  }

  if (!open) return null;

  const composed = composeFooterBgId(colorId, opacityKey);
  const previewBg = resolvePageFooterBackground(composed);

  const choose = (nextColor: string, nextOpacity: typeof opacityKey) => {
    const id = composeFooterBgId(nextColor, nextOpacity);
    setColorId(nextColor);
    setOpacityKey(nextOpacity);
    onSelect(id);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="footer-bg-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xs rounded-xl border border-ink/10 bg-white p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="footer-bg-title" className="text-sm font-semibold text-brand-ink">
          풋터 배경색
        </h2>
        <p className="mt-1 text-[10px] text-ink/50">
          그라데이션은 오른쪽의 선택한 색이 왼쪽으로 갈수록 비칩니다. 미리보기에 반영되며, 저장 버튼으로 확정하세요.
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
                onClick={() => choose(item.id, opacityKey)}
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

        <p className="mt-3 text-[11px] font-medium text-brand-ink">그라데이션</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {PAGE_FOOTER_OPACITIES.map((item) => {
            const isSelected = item.key === opacityKey;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => choose(colorId, item.key)}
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

        <div className="relative mt-3 h-10 overflow-hidden rounded-md border border-ink/15">
          <div className="absolute inset-0 bg-[#c5d5b8]" aria-hidden />
          <div
            className="absolute inset-0 flex items-center justify-center text-[10px] text-ink/60"
            style={{ background: previewBg }}
          >
            미리보기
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
