import { getLocale } from "next-intl/server";
import { CompanyContactBlock } from "@/components/CompanyContactBlock";
import { getCmsMessages, type Locale } from "@/lib/content";
import {
  PAGE_FOOTER_BG_DEFAULT,
  pageFooterBackgroundStyle,
  pageFooterTextAppearance,
  resolvePageFooterBackground,
} from "@/lib/page-footer";
import { CMS_FOOTER_FRAME, CMS_FOOTER_INNER, CMS_FOOTER_INNER_DOCKED } from "@/lib/footer-layout";
import { getPath } from "@/lib/text";

type Props = {
  /** contents 섹션 키 (home, solution, contact, …) */
  section: string;
  /** 홈 — 히어로와 한 화면에 붙는 하단 */
  docked?: boolean;
};

export async function CmsPageFooter({ section, docked }: Props) {
  const locale = (await getLocale()) as Locale;
  const messages = await getCmsMessages(locale);
  const bgRaw = getPath(messages, `${section}.footerBg`);
  const bg = resolvePageFooterBackground(bgRaw, PAGE_FOOTER_BG_DEFAULT);
  const { color, textShadow } = pageFooterTextAppearance(bg, section === "home");

  const inner = docked ? CMS_FOOTER_INNER_DOCKED : CMS_FOOTER_INNER;

  return (
    <footer
      className={`${CMS_FOOTER_FRAME} border-t border-black/10 ${docked ? "relative z-10 shrink-0" : ""}`}
      style={{ ...pageFooterBackgroundStyle(bg), color, textShadow }}
    >
      <div className={inner}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <CompanyContactBlock onBrandBg compact className="min-w-0 flex-1" />
        </div>
      </div>
    </footer>
  );
}