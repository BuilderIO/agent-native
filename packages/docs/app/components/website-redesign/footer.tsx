import { openConsentSettings } from "@agent-native/core/client/consent";
import { useLocale, useT } from "@agent-native/core/client/i18n";
import { FeedbackButton } from "@agent-native/toolkit/app/feedback";
import { IconBrandDiscord, IconBrandGithub } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Link, useMatch } from "react-router";

import { ARTICLES_BASE, USE_CASES_BASE } from "../../../lib/site-content";
import { LAUNCH_APP_SLUGS, useAppsDomainCutover } from "../apps-domain-cutover";
import { firstPartyAppUrl } from "../deployment-links";
import { sitePathForLocale } from "../docs-locale";
import { storeDetailPath, useStoreSite } from "../store-site/store-site-flag";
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

// Mirrors the `templates` catalog in ../TemplateCard (a test keeps them in
// sync). Importing the catalog would pull card components and screenshot
// data into the root bundle that every page loads.
export const FOOTER_APPS: ReadonlyArray<{ slug: string; name: string }> = [
  { slug: "design", name: "Design" },
  { slug: "slides", name: "Slides" },
  { slug: "clips", name: "Clips" },
  { slug: "plan", name: "Plans" },
  { slug: "content", name: "Content" },
  { slug: "analytics", name: "Analytics" },
  { slug: "mail", name: "Mail" },
  { slug: "forms", name: "Forms" },
  { slug: "assets", name: "Assets" },
  { slug: "calendar", name: "Calendar" },
  { slug: "dispatch", name: "Dispatch" },
  { slug: "chat", name: "Chat" },
];

function footerColumns(
  t: (key: string) => string,
  localizedPath: (path: string) => string,
  apps: typeof FOOTER_APPS,
  showLaunchApps: boolean,
): FooterColumn[] {
  return [
    {
      title: t("homepage.footer.framework"),
      links: [
        { label: t("homepage.footer.docs"), href: localizedPath("/docs") },
        {
          label: t("siteContent.articles"),
          href: localizedPath(ARTICLES_BASE),
        },
        {
          label: t("nav.whatIsAgentNative"),
          href: localizedPath("/docs/what-is-agent-native"),
        },
        {
          label: t("nav.keyConcepts"),
          href: localizedPath("/docs/key-concepts"),
        },
        {
          label: t("homepage.footer.download"),
          href: localizedPath("/download"),
        },
      ],
    },
    {
      title: t("homepage.footer.apps"),
      links: [
        {
          label: t("siteContent.useCases"),
          href: localizedPath(USE_CASES_BASE),
        },
        ...(showLaunchApps
          ? LAUNCH_APP_SLUGS.map((slug) => ({
              label: t(`templatesPage.launchApps.${slug}.name`),
              href: localizedPath(
                `/apps/${slug === "team-chat" ? "chat" : slug}`,
              ),
            }))
          : apps.map(({ slug, name }) => ({
              label: name,
              href: localizedPath(`/apps/${slug}`),
            }))),
      ],
    },
    {
      title: t("homepage.footer.ecosystem"),
      links: [
        { label: t("homepage.footer.apps"), href: localizedPath("/apps") },
        {
          label: "GitHub",
          href: "https://github.com/BuilderIO/agent-native",
          external: true,
        },
      ],
    },
    {
      title: t("homepage.footer.community"),
      links: [
        {
          label: "Discord",
          href: "https://discord.gg/qm82StQ2NC",
          external: true,
        },
      ],
    },
    {
      title: t("homepage.footer.legal"),
      links: [
        {
          label: t("legal.about.eyebrow"),
          href: localizedPath("/about"),
        },
        {
          label: t("homepage.footer.privacyPolicy"),
          href: localizedPath("/privacy"),
        },
        {
          label: t("homepage.footer.saasTerms"),
          href: localizedPath("/terms"),
        },
        {
          label: t("homepage.footer.legalResources"),
          href: localizedPath("/legal"),
        },
      ],
    },
  ];
}

const SOCIAL_LINKS: Array<{
  label: string;
  href: string;
  icon: ReactNode;
}> = [
  {
    label: "Discord",
    href: "https://discord.gg/qm82StQ2NC",
    icon: <IconBrandDiscord size={20} stroke={1.5} />,
  },
  {
    label: "GitHub",
    href: "https://github.com/BuilderIO/agent-native",
    icon: <IconBrandGithub size={20} stroke={1.5} />,
  },
];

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
  const { locale } = useLocale();
  const localizedPath = (path: string) => sitePathForLocale(path, locale);
  const appsCutover = useAppsDomainCutover();
  const appsIndex = useMatch(localizedPath("/apps"));
  const showLaunchApps = Boolean(appsIndex) && appsCutover;
  const downloadPage = useMatch(localizedPath("/download"));
  const apps = downloadPage
    ? FOOTER_APPS.filter(({ slug }) => slug !== "dispatch")
    : FOOTER_APPS;
  const storeSite = useStoreSite();
  const storePath = (path: string) =>
    storeSite ? storeDetailPath(localizedPath(path)) : localizedPath(path);
  const columns = footerColumns(t, storePath, apps, showLaunchApps);
  const legalTitle = t("homepage.footer.legal");
  const cookieSettingsLabel = t("consentBanner.cookieSettings"); // i18n-key-ignore: a core catalog key, translated with the banner

  return (
    <PageSection
      as="footer"
      showGrid={false}
      className="builder-brand-tokens border-t border-solid border-[var(--b-border-default)]"
    >
      <div className="border-b border-solid border-[var(--b-border-default)]">
        <GridInner className="flex flex-wrap items-start gap-[var(--spacing-12)] px-[var(--spacing-20)] py-[var(--spacing-16)]">
          <div className="flex w-[320px] flex-[1_1_240px] flex-col items-start gap-[var(--spacing-4)]">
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

          <div className="flex flex-[3_1_480px] flex-wrap items-start gap-[var(--spacing-8)]">
            {columns.map((column) => (
              <div
                key={column.title}
                className="flex flex-[1_1_120px] flex-col items-start gap-[var(--spacing-4)]"
              >
                <p className="m-0 font-[family-name:var(--b-font-mono)] text-[12px] font-semibold tracking-[0.02em] text-[var(--b-text-secondary)] uppercase">
                  {column.title}
                </p>
                <div className="flex flex-col items-start gap-[var(--spacing-3)]">
                  {column.links.map((link) => (
                    <FooterNavLink key={link.href} {...link} />
                  ))}
                  {column.title === legalTitle ? (
                    <button
                      type="button"
                      onClick={openConsentSettings}
                      className={`${linkClassName} cursor-pointer border-0 bg-transparent p-0 text-left`}
                    >
                      {cookieSettingsLabel}
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </GridInner>
      </div>

      <GridInner className="flex flex-wrap items-center justify-between gap-[var(--spacing-6)] px-[var(--spacing-20)] py-[var(--spacing-6)]">
        <div className="flex items-center gap-[var(--spacing-6)]">
          <span className="font-[family-name:var(--b-font-mono)] text-[length:var(--b-t-label-2)] font-medium tracking-[0.04em] text-[var(--b-text-primary)]">
            {/* i18n-ignore: a year and the wordmark, nothing translatable */}©
            2026 AGENT-NATIVE
          </span>
          <div
            aria-hidden
            className="h-[13px] w-px bg-[var(--b-border-default)]"
          />
          <div className="flex items-center gap-4">
            {SOCIAL_LINKS.map((social) => (
              <a
                key={social.label}
                href={social.href}
                target="_blank"
                rel="noreferrer"
                aria-label={social.label}
                className="flex text-[var(--b-text-primary)] opacity-80 hover:opacity-100"
              >
                {social.icon}
              </a>
            ))}
          </div>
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
