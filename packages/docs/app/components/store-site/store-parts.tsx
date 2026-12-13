import { useT } from "@agent-native/core/client/i18n";

import { Button } from "../website-redesign/ds/button";
export function StoreCtas() {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center justify-center gap-[var(--spacing-6)]">
      <Button variant="cta" icon={null} href="/download" className="uppercase">
        {t("store.download")}
      </Button>
      <Button
        variant="secondary"
        icon={null}
        href="/apps"
        className="uppercase"
      >
        {t("store.browse")}
      </Button>
    </div>
  );
}
