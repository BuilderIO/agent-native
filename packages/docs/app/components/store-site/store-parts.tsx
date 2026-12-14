import { useLocale, useT } from "@agent-native/core/client/i18n";

import { sitePathForLocale } from "../docs-locale";
import { Button } from "../website-redesign/ds/button";
export function StoreCtas() {
  const t = useT();
  const { locale } = useLocale();
  return (
    <div className="flex flex-wrap items-center justify-center gap-[var(--spacing-6)]">
      <Button
        variant="cta"
        icon={null}
        href={sitePathForLocale("/download", locale)}
        className="uppercase"
      >
        {t("store.download")}
      </Button>
      <Button
        variant="secondary"
        icon={null}
        href={sitePathForLocale("/apps", locale)}
        className="uppercase"
      >
        {t("store.browse")}
      </Button>
    </div>
  );
}
