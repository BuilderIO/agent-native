import { useLocale, useT } from "@agent-native/core/client/i18n";
import { Link } from "react-router";

import { sitePathForLocale } from "../docs-locale";
import { Rail } from "../store-site/store-rail";
import { TemplateCard, featuredTemplates } from "../TemplateCard";
import { GridInner, PageSection } from "./page-grid";

const FIRST = ["clips", "design"];
const APPS = [...featuredTemplates].sort(
  (a, b) =>
    Number(FIRST.includes(b.slug)) - Number(FIRST.includes(a.slug)) ||
    FIRST.indexOf(a.slug) - FIRST.indexOf(b.slug),
);

export function BuiltApps() {
  const t = useT();
  const { locale } = useLocale();
  return (
    <PageSection>
      <GridInner className="flex flex-col gap-[var(--spacing-8)] border-t border-solid border-[var(--b-border-subtle)] px-[var(--spacing-10)] py-[var(--spacing-16)] mobile:px-[var(--spacing-6)] mobile:py-[var(--spacing-12)]">
        <div className="flex flex-wrap items-baseline justify-between gap-[var(--spacing-4)]">
          <h2 className="m-0 text-balance font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-2)] font-medium leading-[1.1] tracking-[-0.02em] text-[var(--b-text-primary)]">
            {t("homepage.apps.title")}
          </h2>
          <Link
            to={sitePathForLocale(
              "/docs/agent-native-vs-nextjs-remix-astro",
              locale,
            )}
            className="font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-1)] text-[var(--b-text-primary)] underline decoration-[var(--b-text-muted)] underline-offset-4 hover:decoration-[var(--b-text-primary)]"
          >
            {t("homepage.apps.compare")}
          </Link>
        </div>
        <Rail>
          {APPS.map((template) => (
            <TemplateCard key={template.slug} template={template} />
          ))}
        </Rail>
      </GridInner>
    </PageSection>
  );
}
