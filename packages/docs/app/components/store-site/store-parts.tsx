import { useT } from "@agent-native/core/client/i18n";
import { IconBrandAppleFilled, IconTerminal2 } from "@tabler/icons-react";
import { Link } from "react-router";

import { GridInner, PageSection } from "../website-redesign/page-grid";
import { useDesktopDownloadPath, useStorePath } from "./store-site-flag";

export function MacDownload({
  compact,
  linux,
  to,
  onClick,
}: {
  compact?: boolean;
  linux?: boolean;
  to?: string;
  onClick?: () => void;
}) {
  const t = useT();
  const downloadPath = useDesktopDownloadPath();
  const Icon = linux ? IconTerminal2 : IconBrandAppleFilled;
  return (
    <Link
      data-an-prefetch="render"
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-[var(--fg)] font-semibold !text-[var(--bg)] !no-underline transition-opacity hover:opacity-85 ${compact ? "min-h-10 px-4 text-sm" : "min-h-11 px-5 text-[15px]"}`}
      to={to ?? downloadPath}
      onClick={onClick}
    >
      <Icon size={compact ? 16 : 19} aria-hidden="true" />
      {linux ? t("downloadPage.platforms.linux.primary") : t("store.download")}
    </Link>
  );
}

export function StoreCtas() {
  const t = useT();
  const storePath = useStorePath();
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <MacDownload />
      <Link
        data-an-prefetch="render"
        className="inline-flex min-h-11 items-center rounded-full border border-solid border-[var(--border)] px-5 text-[15px] font-semibold text-[var(--fg)] no-underline hover:bg-[var(--surface)]"
        to={storePath("/apps")}
      >
        {t("store.browse")}
      </Link>
    </div>
  );
}

export function StoreDisclaimer() {
  const t = useT();
  return (
    <PageSection gridLines="edges" data-store-disclaimer="">
      <GridInner className="flex justify-end px-[var(--b-hero-px)] pb-[var(--spacing-6)]">
        <p className="m-0 max-w-[40ch] text-end text-xs leading-snug text-[var(--b-text-secondary)] opacity-80">
          {t("store.trademarkNotice")}
        </p>
      </GridInner>
    </PageSection>
  );
}
