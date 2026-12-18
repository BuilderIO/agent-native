import { useT } from "@agent-native/core/client/i18n";
import { IconBrandAppleFilled } from "@tabler/icons-react";
import { Link } from "react-router";

import { useDesktopDownloadPath, useStorePath } from "./store-site-flag";

export function MacDownload({
  compact,
  to,
  onClick,
}: {
  compact?: boolean;
  to?: string;
  onClick?: () => void;
}) {
  const t = useT();
  const downloadPath = useDesktopDownloadPath();
  return (
    <Link
      data-an-prefetch="render"
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-[var(--fg)] font-semibold !text-[var(--bg)] !no-underline transition-opacity hover:opacity-85 ${compact ? "min-h-10 px-4 text-sm" : "min-h-11 px-5 text-[15px]"}`}
      to={to ?? downloadPath}
      onClick={onClick}
    >
      <IconBrandAppleFilled size={compact ? 16 : 19} aria-hidden="true" />
      {t("store.download")}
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
