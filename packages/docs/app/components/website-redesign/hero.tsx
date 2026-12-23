import { useT } from "@agent-native/core/client/i18n";

import { InstallCommand } from "./install-command";
import { GridInner, PageSection } from "./page-grid";
import { StartCtas } from "./start-ctas";

export function Hero() {
  const t = useT();

  return (
    <PageSection>
      {/* No top border on the GridInner below: the sticky SiteHeader already
          draws the border directly above this section, so a second one would
          double the line. */}
      <GridInner className="flex flex-col items-center gap-[var(--spacing-10)] px-[var(--spacing-10)] py-[var(--spacing-24)] mobile:px-[var(--spacing-6)] mobile:py-[var(--spacing-16)]">
        <div className="flex w-full flex-col items-center gap-[var(--b-hero-inner-gap)]">
          <h1 className="m-0 max-w-[16em] text-balance text-center font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-1)] font-medium leading-[1.05] tracking-[-0.03em] text-[var(--b-text-primary)]">
            {t("homepage.hero.title")}
          </h1>
          <p className="m-0 w-full max-w-[750px] text-center font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-1)] leading-[1.35] text-[var(--b-text-secondary)]">
            <span className="block text-balance">
              {t("homepage.hero.bodyLine1")}
            </span>
            <span className="mt-1 block">{t("homepage.hero.bodyLine2")}</span>
          </p>
        </div>

        <div className="flex flex-col items-center gap-[var(--b-hero-inner-gap)]">
          <StartCtas location="hero" />
          <InstallCommand location="hero" />
        </div>
      </GridInner>
    </PageSection>
  );
}
