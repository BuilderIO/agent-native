import { trackEvent } from "@agent-native/core/client/analytics";
import { useActionQuery } from "@agent-native/core/client/hooks";
import { useLocale, useT } from "@agent-native/core/client/i18n";
import { useLoaderData, useMatch, useSearchParams } from "react-router";

import {
  isAppsDomainCutoverEnabled,
  LAUNCH_APP_SLUGS,
  useAppsDomainCutover,
} from "../components/apps-domain-cutover";
import { BuildOnlinePopover } from "../components/BuilderWaitlistPopover";
import {
  SHOW_COMMUNITY_APPS,
  communityApps as seedCommunityApps,
  type CommunityApp,
} from "../components/community-apps";
import { CommunityAppCard } from "../components/CommunityAppCard";
import { CommunityAppSubmissionDialog } from "../components/CommunityAppSubmissionDialog";
import { sitePathForLocale } from "../components/docs-locale";
import {
  featuredTemplates,
  TemplateCard,
  templates,
} from "../components/TemplateCard";
import { Button } from "../components/website-redesign/ds/button";
import {
  GridInner,
  PageSection,
} from "../components/website-redesign/page-grid";
import enUS from "../i18n/en-US";
import { withDefaultSocialImage } from "../seo";

const launchTemplates = LAUNCH_APP_SLUGS.map((slug) => {
  const template = templates.find((entry) => entry.slug === slug);
  if (!template) {
    throw new Error(`Missing template for launch app "${slug}"`);
  }
  return template;
});

const DESKTOP_PLATFORM_NAME = "macOS";

const SECTION_HEADING_CLASS =
  "font-[family-name:var(--b-font-sans)] text-[32px] font-medium leading-[1.1] tracking-[-0.02em] text-[var(--b-text-primary)]";

export const meta = () =>
  withDefaultSocialImage([
    { title: `Agent-Native Apps - ${enUS.templatesPage.title}` },
    {
      name: "description",
      content: `${enUS.templatesPage.eyebrow} ${enUS.templatesPage.body}`,
    },
  ]);

export async function loader() {
  return { apps: seedCommunityApps };
}

export default function TemplatesPage() {
  const t = useT();
  const { locale } = useLocale();
  const appsCutover = useAppsDomainCutover();
  const { apps: seedApps } = useLoaderData<typeof loader>();
  const { data: communityCatalog } = useActionQuery(
    "list-community-apps",
    {},
    {
      enabled: SHOW_COMMUNITY_APPS && typeof window !== "undefined",
      staleTime: 30_000,
    },
  );
  const communityApps: CommunityApp[] = communityCatalog?.apps ?? seedApps;
  const [searchParams] = useSearchParams();
  const legacyPath = sitePathForLocale("/apps/legacy", locale);
  const legacyView = Boolean(useMatch(legacyPath));
  const showLaunchApps = appsCutover && !legacyView;
  const appsPath = sitePathForLocale("/apps", locale);
  const previewQuery =
    appsCutover &&
    !isAppsDomainCutoverEnabled({ hostname: "", search: "" }) &&
    searchParams.get("appsCutover") === "1"
      ? "?appsCutover=1"
      : "";
  const submissionReceived =
    searchParams.get("community-submission") === "received";

  return (
    <div className="builder-brand-tokens min-h-screen">
      {/* One section for the whole page rather than one per band: the
          decoration is absolutely positioned across its section's full height,
          so a single wrapper draws the column rules unbroken from the header to
          the footer. GridInner keeps the content on the same max-w-site measure
          the rules are drawn on. */}
      <PageSection as="main" className="templates-index-page">
        <GridInner className="min-w-0 px-4 pb-24 pt-20 sm:px-6 lg:pt-[var(--spacing-40)]">
          <header className="max-w-[805px]">
            <h1 className="m-0 font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-2)] font-medium leading-[1.05] tracking-[-0.03em] text-[var(--b-text-primary)]">
              {t("templatesPage.title")}
            </h1>
            <p className="mt-5 mb-0 font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-1)] leading-[1.4] text-[var(--b-text-secondary)]">
              {t("templatesPage.eyebrow")}{" "}
              <span className="text-[var(--b-text-primary)]">
                {t("templatesPage.body")}
              </span>
            </p>
            {showLaunchApps ? (
              <div className="mt-6 flex flex-wrap items-center gap-x-[var(--spacing-3)] gap-y-2">
                <Button
                  variant="cta"
                  icon={null}
                  aria-describedby="desktop-download-platform"
                  href={sitePathForLocale("/download", locale)}
                  className="max-sm:whitespace-normal max-sm:text-center max-sm:text-balance max-sm:leading-snug"
                >
                  {t("templatesPage.downloadDesktopApp")}
                </Button>
                <span
                  id="desktop-download-platform"
                  className="font-[family-name:var(--b-font-mono)] text-[length:var(--b-t-label-2)] text-[var(--b-text-secondary)]"
                >
                  {DESKTOP_PLATFORM_NAME} ·{" "}
                  {t("downloadPage.platforms.mac.gridPrimary")}
                </span>
              </div>
            ) : null}
          </header>

          {/* The section breaks out of the page's horizontal padding so its top
              rule spans the full content measure, then restores that padding so
              the heading still lines up with the page header above it. */}
          <section
            className="-mx-4 mt-16 border-t border-solid border-[var(--b-border-default)] px-4 sm:-mx-6 sm:px-6"
            aria-labelledby="first-party-apps-heading"
          >
            {/* Carries the section's top padding so its fill covers the
                decorative column rules for the whole heading band, leaving no
                stub of rule between the top rule and the card band. The
                negative margin and the padding cancel out, so the heading text
                stays on the same measure as the page header. */}
            <div className="-mx-[15px] flex flex-wrap items-center justify-between gap-4 bg-[var(--b-bg-page)] px-[15px] pt-16 pb-6 sm:-mx-[23px] sm:px-[23px]">
              <h2
                id="first-party-apps-heading"
                className={`m-0 ${SECTION_HEADING_CLASS}`}
              >
                {t(
                  legacyView
                    ? "templatesPage.legacyApps"
                    : "templatesPage.firstPartyTitle",
                )}
              </h2>
              {appsCutover || legacyView ? (
                <Button
                  variant="secondary"
                  href={(legacyView ? appsPath : legacyPath) + previewQuery}
                >
                  {t(
                    legacyView
                      ? "homepage.footer.apps"
                      : "templatesPage.legacyApps",
                  )}
                </Button>
              ) : null}
            </div>
            {/* Breaks back out of the section's padding so cards fill the
                content measure while keeping their gutters. */}
            <div className="-mx-4 grid min-w-0 gap-1 bg-[var(--b-bg-page)] p-0 sm:-mx-6 sm:grid-cols-2 lg:grid-cols-3">
              {(showLaunchApps ? launchTemplates : featuredTemplates).map(
                (template) => (
                  <TemplateCard
                    key={template.name}
                    template={template}
                    appsCutover={showLaunchApps}
                  />
                ),
              )}
            </div>
          </section>

          {/* Its own band under the card grid rather than a cell inside it,
              where it read as one more app. Left transparent, unlike the
              heading bands, so the page's column rules carry through it. */}
          <section aria-labelledby="build-from-scratch-heading">
            <div className="flex flex-col items-center gap-[var(--spacing-4)] py-[120px] text-center">
              <h2
                id="build-from-scratch-heading"
                className={`m-0 ${SECTION_HEADING_CLASS}`}
              >
                {t("buildFromScratch.title")}
              </h2>
              <p className="m-0 max-w-[560px] font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-1)] leading-[1.4] text-[var(--b-text-secondary)]">
                {t("buildFromScratch.description")}
              </p>
              <div className="mt-[var(--spacing-2)] flex flex-wrap justify-center gap-[var(--spacing-2)]">
                <BuildOnlinePopover
                  location="templates_index"
                  trigger={
                    <Button
                      variant="white"
                      icon={null}
                      compact
                      className="uppercase"
                    >
                      {t("buildFromScratch.buildOnline")}
                    </Button>
                  }
                />
                <Button
                  variant="secondary"
                  icon={null}
                  compact
                  href={sitePathForLocale("/docs/getting-started", locale)}
                  onClick={() =>
                    trackEvent("start from scratch", {
                      location: "templates_index",
                      action: "read_docs",
                    })
                  }
                  className="uppercase"
                >
                  {t("buildFromScratch.readDocs")}
                </Button>
              </div>
            </div>
          </section>

          {SHOW_COMMUNITY_APPS ? (
            <section
              className="-mx-4 border-t border-solid border-[var(--b-border-default)] px-4 sm:-mx-6 sm:px-6"
              aria-labelledby="community-apps-heading"
            >
              <div className="-mx-[15px] bg-[var(--b-bg-page)] px-[15px] pt-16 pb-6 sm:-mx-[23px] sm:px-[23px]">
                <div className="max-w-[720px]">
                  <h2
                    id="community-apps-heading"
                    className={`m-0 ${SECTION_HEADING_CLASS}`}
                  >
                    {t("templatesPage.communityTitle")}
                  </h2>
                  <p className="mt-4 mb-0 font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-1)] leading-[1.4] text-[var(--b-text-secondary)]">
                    {t("templatesPage.communityDescription")}
                  </p>
                </div>
              </div>

              {communityApps.length > 0 ? (
                <div className="-mx-4 grid min-w-0 gap-1 bg-[var(--b-bg-page)] p-0 sm:-mx-6 sm:grid-cols-2 lg:grid-cols-3">
                  {communityApps.map((app) => (
                    <CommunityAppCard key={app.slug} app={app} />
                  ))}
                </div>
              ) : null}

              <div className="flex flex-col items-center gap-[var(--spacing-4)] pt-[120px] pb-16 text-center">
                <h3 className={`m-0 ${SECTION_HEADING_CLASS}`}>
                  {t("templatesPage.communitySubmissionTitle")}
                </h3>
                <p className="m-0 max-w-[560px] font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-1)] leading-[1.4] text-[var(--b-text-secondary)]">
                  {t("templatesPage.communitySubmissionDescription")}
                </p>
                <div className="mt-[var(--spacing-2)] flex flex-col items-center gap-[var(--spacing-4)]">
                  <CommunityAppSubmissionDialog />
                  {submissionReceived ? (
                    <p
                      role="status"
                      className="m-0 font-[family-name:var(--b-font-sans)] text-sm leading-[1.4] text-[var(--b-text-secondary)]"
                    >
                      {t("templatesPage.communitySubmissionReady")}
                    </p>
                  ) : null}
                </div>
                <p className="m-0 max-w-[560px] font-[family-name:var(--b-font-sans)] text-sm leading-[1.4] text-[var(--b-text-muted)]">
                  {t("templatesPage.communityTrust")}{" "}
                  <a
                    href={sitePathForLocale("/docs/creating-templates", locale)}
                    className="text-[var(--b-text-link)] underline underline-offset-2"
                  >
                    {t("templatesPage.publishGuide")}
                  </a>
                </p>
              </div>
            </section>
          ) : null}
        </GridInner>
      </PageSection>
    </div>
  );
}
