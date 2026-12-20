import { openConsentSettings } from "@agent-native/core/client/consent";
import { useLocale, useT } from "@agent-native/core/client/i18n";
import { FeedbackButton } from "@agent-native/toolkit/app/feedback";
import { Link } from "react-router";

import { ARTICLES_BASE, USE_CASES_BASE } from "../../../lib/site-content";
import { firstPartyAppUrl } from "../deployment-links";
import { benchmarkIndex } from "../store-site/benchmark-pages";
import { reportPath } from "../store-site/store-report-shared";
import {
  useStoreSite,
  useStorePath,
  useDesktopDownloadPath,
} from "../store-site/store-site-flag";
import { controlSurfaceClassName, ThemeIconButton } from "./ds/icon-button";
import { LanguagePicker } from "./ds/language-picker";
import { Logo } from "./ds/logo";
import { GridInner, PageSection } from "./page-grid";

interface FooterLink {
  label: string;
  href: string;
  external?: boolean;
}

interface FooterColumn {
  title: string;
  links: FooterLink[];
}

function footerColumns(
  t: (key: string, params?: Record<string, string>) => string,
  path: (path: string) => string,
  download: string,
  store: boolean,
  english: boolean,
): FooterColumn[] {
  return [
    {
      title: t("homepage.footer.apps"),
      links: [
        { label: t("store.browseAll"), href: path("/apps") },
        { label: t("guides.mods"), href: path("/apps/mods") },
        { label: t("alternatives.hub"), href: path("/apps/alternatives") },
        { label: t("homepage.footer.download"), href: download },
        { label: t("homepage.footer.docs"), href: path("/docs/desktop") },
      ],
    },
    {
      title: t("homepage.footer.framework"),
      links: [
        { label: t("homepage.footer.overview"), href: path("/framework") },
        { label: t("homepage.footer.docs"), href: path("/docs") },
        {
          label: t("nav.whatIsAgentNative"),
          href: path("/docs/what-is-agent-native"),
        },
        { label: t("nav.keyConcepts"), href: path("/docs/key-concepts") },
      ],
    },
    {
      title: t("homepage.footer.resources"),
      links: [
        { label: t("siteContent.articles"), href: path(ARTICLES_BASE) },
        { label: t("siteContent.useCases"), href: path(USE_CASES_BASE) },
        ...(store && english
          ? [
              { label: benchmarkIndex.title, href: path(benchmarkIndex.path) },
              { label: "Comparison report", href: path(reportPath) }, // i18n-ignore: English research pages only.
            ]
          : []),
        ...(store
          ? ["Figma", "Photoshop", "Excel"].map((product) => ({
              label: t("alternatives.linkTitle", { product }),
              href: path("/apps/alternatives/" + product.toLowerCase()),
            }))
          : []),
      ],
    },
    {
      title: t("homepage.footer.community"),
      links: [
        {
          label: "GitHub",
          href: "https://github.com/BuilderIO/agent-native",
          external: true,
        },
        {
          label: "Discord",
          href: "https://discord.gg/qm82StQ2NC",
          external: true,
        },
      ],
    },
    {
      title: t("homepage.footer.company"),
      links: [
        { label: t("legal.about.eyebrow"), href: path("/about") },
        { label: t("homepage.footer.privacyPolicy"), href: path("/privacy") },
        { label: t("homepage.footer.saasTerms"), href: path("/terms") },
        { label: t("homepage.footer.legalResources"), href: path("/legal") },
      ],
    },
  ];
}

const DOCS_FEEDBACK_URL = firstPartyAppUrl(
  "https://forms.agent-native.com/f/agent-native-feedback/_16ewV",
);

const linkClassName =
  "font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-2)] text-[var(--b-text-secondary)] no-underline hover:text-[var(--b-text-primary)]";

function FooterNavLink({ label, href, external }: FooterLink) {
  if (external) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={linkClassName}>
        {label}
      </a>
    );
  }
  return (
    <Link to={href} className={linkClassName}>
      {label}
    </Link>
  );
}

export function Footer() {
  const t = useT();
  const storePath = useStorePath();
  const { locale } = useLocale();
  const columns = footerColumns(
    t,
    storePath,
    useDesktopDownloadPath(),
    useStoreSite(),
    locale === "en-US",
  );
  const companyTitle = t("homepage.footer.company");
  const cookieSettingsLabel = t("consentBanner.cookieSettings"); // i18n-key-ignore: a core catalog key, translated with the banner

  return (
    <PageSection
      as="footer"
      showGrid={false}
      className="builder-brand-tokens border-t border-solid border-[var(--b-border-default)]"
    >
      <div className="border-b border-solid border-[var(--b-border-default)]">
        <GridInner className="grid grid-cols-6 gap-x-[var(--spacing-8)] gap-y-[var(--spacing-12)] px-[var(--spacing-10)] py-[var(--spacing-16)] max-lg:grid-cols-3 max-sm:grid-cols-2 max-sm:px-[var(--spacing-6)]">
          <div className="flex flex-col items-start gap-[var(--spacing-4)] max-lg:col-span-3 max-sm:col-span-2">
            <Link
              to={storePath("/")}
              aria-label="Agent-Native"
              className="flex text-[var(--b-text-primary)]"
            >
              <Logo />
            </Link>
            <p className="m-0 font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-2)] text-[var(--b-text-secondary)]">
              {t("homepage.footer.tagline")}
            </p>
          </div>

          {columns.map((column) => (
            <nav
              key={column.title}
              aria-label={column.title}
              className="flex flex-col items-start gap-[var(--spacing-4)]"
            >
              <p className="m-0 font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-2)] font-medium text-[var(--b-text-primary)]">
                {column.title}
              </p>
              <div className="flex flex-col items-start gap-[var(--spacing-3)]">
                {column.links.map((link) => (
                  <FooterNavLink key={link.href} {...link} />
                ))}
                {column.title === companyTitle ? (
                  <button
                    type="button"
                    onClick={openConsentSettings}
                    className={`${linkClassName} cursor-pointer border-0 bg-transparent p-0 text-left`}
                  >
                    {cookieSettingsLabel}
                  </button>
                ) : null}
              </div>
            </nav>
          ))}
        </GridInner>
      </div>

      <GridInner className="flex flex-wrap items-center justify-between gap-[var(--spacing-6)] px-[var(--spacing-10)] py-[var(--spacing-6)] max-sm:px-[var(--spacing-6)]">
        <div className="flex items-center gap-[var(--spacing-6)]">
          <span className="font-[family-name:var(--b-font-mono)] text-[length:var(--b-t-label-2)] font-medium tracking-[0.04em] text-[var(--b-text-primary)]">
            {/* i18n-ignore: a year and the wordmark, nothing translatable */}©
            2026 AGENT-NATIVE
          </span>
        </div>

        <div className="flex items-center gap-[var(--spacing-2)]">
          <FeedbackButton
            url={DOCS_FEEDBACK_URL}
            label={t("feedback.label")}
            placeholder={t("feedback.placeholder")}
            align="end"
            side="top"
            trigger={
              <button
                type="button"
                className={`${controlSurfaceClassName} px-[var(--spacing-3)] font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-2)]`}
              >
                {t("feedback.label")}
              </button>
            }
          />
          <LanguagePicker openUpward />
          <ThemeIconButton />
        </div>
      </GridInner>
    </PageSection>
  );
}
