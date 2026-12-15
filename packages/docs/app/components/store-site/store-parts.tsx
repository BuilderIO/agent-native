import { useLocale, useT } from "@agent-native/core/client/i18n";
import { IconBrandAppleFilled } from "@tabler/icons-react";
import { Link } from "react-router";

import { sitePathForLocale } from "../docs-locale";
import { storeDetailPath } from "./store-site-flag";
export function MacDownload() {
  const t = useT();
  return (
    <a
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--fg)] px-5 text-[15px] font-semibold !text-[var(--bg)] !no-underline transition-opacity hover:opacity-85"
      href="https://github.com/BuilderIO/agent-native-desktop-releases/releases/latest/download/Agent-Native-arm64.dmg"
    >
      <IconBrandAppleFilled size={19} aria-hidden="true" />
      {t("store.download")}
    </a>
  );
}
export function StoreCtas() {
  const t = useT();
  const { locale } = useLocale();
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <MacDownload />
      <Link
        className="inline-flex min-h-11 items-center rounded-full border border-solid border-[var(--border)] px-5 text-[15px] font-semibold text-[var(--fg)] no-underline hover:bg-[var(--surface)]"
        to={storeDetailPath(sitePathForLocale("/apps", locale))}
      >
        {t("store.browse")}
      </Link>
    </div>
  );
}
