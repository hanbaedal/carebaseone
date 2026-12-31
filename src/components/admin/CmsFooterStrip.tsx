"use client";

import { CompanyContactBlock } from "@/components/CompanyContactBlock";
import { PAGE_FOOTER_BG_DEFAULT, pageFooterBackgroundStyle, pageFooterTextColor, pageFooterTextShadow, resolvePageFooterBackground } from "@/lib/page-footer";
import { CMS_FOOTER_FRAME, CMS_FOOTER_INNER } from "@/lib/footer-layout";

export function CmsFooterStrip({
  bgId,
  active,
  onClick,
}: {
  bgId: string;
  active?: boolean;
  onClick?: () => void;
}) {
  const bg = resolvePageFooterBackground(bgId, PAGE_FOOTER_BG_DEFAULT);
  const color = pageFooterTextColor(bg);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${CMS_FOOTER_FRAME} border-t border-black/10 text-left transition ${
        active ? "ring-2 ring-inset ring-brand" : "hover:ring-2 hover:ring-inset hover:ring-brand/40"
      }`}
      style={{ ...pageFooterBackgroundStyle(bg), color, textShadow: pageFooterTextShadow(color) }}
    >
      <div className={CMS_FOOTER_INNER}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <CompanyContactBlock onBrandBg compact className="min-w-0 flex-1" />
        </div>
      </div>
    </button>
  );
}