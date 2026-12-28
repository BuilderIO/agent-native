import { useT } from "@agent-native/core/client/i18n";

import { GridInner, PageSection } from "../website-redesign/page-grid";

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
