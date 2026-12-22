import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconDownload,
  IconBrandGithub,
  IconMenu2,
  IconLayoutSidebarRight,
  IconSearch,
  IconX,
  IconLoader2,
} from "@tabler/icons-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";

import { sendAhrefsEvent } from "../../lib/ahrefs-analytics";
import { useAssistantLoading } from "../../shell-ready";
import {
  appsDomainCutoverPreviewQuery,
  useAppsDomainCutover,
} from "../apps-domain-cutover";
import {
  isDocsPath,
  docsSlugFromPathname,
  sitePathForLocale,
} from "../docs-locale";
import MobileDocsNav from "../MobileDocsNav";
import { benchmarkIndex } from "../store-site/benchmark-pages";
import {
  useStorePath,
  useDesktopDownloadPath,
  useKeepStorePreview,
  useStoreSite,
} from "../store-site/store-site-flag";
import { useSearchModal } from "../use-search-modal";
import { Button } from "./ds/button";
import { IconButton, ThemeIconButton } from "./ds/icon-button";
import { LanguagePicker } from "./ds/language-picker";
import { Logo } from "./ds/logo";
import { NavLink } from "./ds/nav-link";
import { LogoContextMenu } from "./logo-context-menu";

const SearchModal = lazy(() =>
  import("../SearchModal").then((m) => ({ default: m.SearchModal })),
);

const GITHUB_REPO_URL = "https://github.com/BuilderIO/agent-native";

const DESKTOP_NAV_QUERY = "(min-width: 1152px)";

function formatStarCount(count: number): string {
  if (count < 1000) return String(count);
  const rounded = Math.round(count / 100) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}k`;
}

function AskAiIconButton() {
  const t = useT();
  const loading = useAssistantLoading();
  const label = t("header.askAssistant");
  return (
    <IconButton
      dimBorder
      onClick={() => window.dispatchEvent(new Event("agent-panel:toggle"))}
      aria-label={label}
      aria-busy={loading}
      title={label}
    >
      {loading ? (
        <IconLoader2
          size={18}
          stroke={1.5}
          className="animate-spin motion-reduce:animate-none"
        />
      ) : (
        <IconLayoutSidebarRight size={18} stroke={1.5} />
      )}
    </IconButton>
  );
}

interface GithubStarsButtonProps {
  starCount: number | null;
  className?: string;
}

function GithubStarsButton({ starCount, className }: GithubStarsButtonProps) {
  return (
    <Button
      variant="secondary"
      dimBorder
      className={["min-w-[96px]", className].filter(Boolean).join(" ")}
      href={GITHUB_REPO_URL}
      target="_blank"
      rel="noreferrer"
      icon={null}
      aria-label={
        starCount !== null
          ? `GitHub — ${formatStarCount(starCount)} stars`
          : "GitHub"
      }
      onClick={() => sendAhrefsEvent("nav_github_click")}
    >
      <IconBrandGithub size={16} stroke={1.75} />
      {starCount !== null && formatStarCount(starCount)}
    </Button>
  );
}

interface SiteHeaderProps {
  starCount: number | null;
}

export function SiteHeader({ starCount }: SiteHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const {
    open: searchOpen,
    setOpen: setSearchOpen,
    everOpened: searchEverOpened,
    openModal: openSearchModal,
  } = useSearchModal();
  const t = useT();
  const { locale } = useLocale();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const appsCutover = useAppsDomainCutover();
  const storeSite = useStoreSite();
  useKeepStorePreview();

  useEffect(() => {
    if (!mobileOpen) return;
    const query = window.matchMedia(DESKTOP_NAV_QUERY);
    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileOpen(false);
    };
    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, [mobileOpen]);

  function openSearch() {
    setMobileOpen(false);
    openSearchModal();
  }

  const localizedPath = (path: string) => sitePathForLocale(path, locale);
  const storePath = useStorePath();

  const apps = {
    label: storeSite ? t("store.apps") : t("header.templates"),
    href: storePath("/apps"),
    analyticsEvent: "nav_apps_click",
  };
  const download = {
    label: t("header.download"),
    href: useDesktopDownloadPath(
      undefined,
      appsDomainCutoverPreviewQuery(searchParams),
    ),
    analyticsEvent: "nav_download_click",
  };
  const downloadButton = (
    <Button
      variant="cta"
      icon={null}
      href={download.href}
      className="self-start font-[family-name:var(--b-font-sans)]! font-medium! tracking-[-0.01em]!"
      onClick={() => {
        sendAhrefsEvent(download.analyticsEvent);
        setMobileOpen(false);
      }}
    >
      <IconDownload size={16} aria-hidden="true" />
      {t("header.download")}
    </Button>
  );
  const docs = {
    label: t("header.docs"),
    href: storePath(storeSite ? "/docs/desktop" : "/docs"),
    analyticsEvent: "nav_docs_click",
  };
  const navLinks: (typeof apps & {
    external?: boolean;
    showArrow?: boolean;
  })[] = [
    ...(storeSite
      ? [
          apps,
          {
            label: t("guides.mods"),
            href: storePath("/apps/mods"),
            analyticsEvent: "nav_mods_click",
          },
          ...(locale === "en-US"
            ? [
                {
                  label: "Benchmarks", // i18n-ignore: English research pages only.
                  href: storePath(benchmarkIndex.path),
                  analyticsEvent: "nav_benchmarks_click",
                },
              ]
            : []),
          {
            label: t("homepage.footer.framework"),
            href: storePath("/framework"),
            analyticsEvent: "nav_framework_click",
          },
          docs,
        ]
      : [docs, apps, ...(appsCutover ? [download] : [])]),
  ];
  const slug = docsSlugFromPathname(location.pathname);
  const showFrameworkMenu =
    isDocsPath(location.pathname) &&
    !(storeSite && (slug === "desktop" || slug === "mods"));

  const searchLabel = t("search.dialogLabel");

  return (
    <div className="sticky top-0 z-50">
      <header className="builder-brand-tokens relative z-10 h-[64px] w-full border-b border-solid border-[var(--b-border-default)] bg-[var(--b-bg-translucent)] px-[var(--spacing-10)] backdrop-blur-[12px]">
        <div className="mx-auto flex h-full w-full max-w-site items-center justify-between">
          <div className="flex items-center gap-[var(--spacing-8)]">
            <LogoContextMenu brandHref={localizedPath("/brand")}>
              <Link
                data-an-prefetch="render"
                to={storePath("/")}
                aria-label="Agent-Native"
                className="flex text-[var(--b-text-primary)]"
              >
                <Logo />
              </Link>
            </LogoContextMenu>

            <nav className="hidden items-center gap-1 min-[1152px]:flex">
              {navLinks.map((link) => (
                <NavLink
                  key={link.label}
                  href={link.href}
                  external={link.external}
                  showArrow={link.showArrow}
                  onClick={() => sendAhrefsEvent(link.analyticsEvent)}
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <IconButton
              dimBorder
              onClick={openSearch}
              aria-label={searchLabel}
              aria-keyshortcuts="Meta+K Control+K"
              title={searchLabel}
            >
              <IconSearch size={18} stroke={1.5} aria-hidden="true" />
            </IconButton>
            <div className="hidden items-stretch gap-3 min-[1152px]:flex">
              {storeSite ? (
                downloadButton
              ) : (
                <>
                  <GithubStarsButton starCount={starCount} />
                  <AskAiIconButton />
                </>
              )}
            </div>

            <div className="flex items-center gap-2 min-[1152px]:hidden">
              <button
                type="button"
                onClick={() => setMobileOpen((open) => !open)}
                aria-label={t("header.toggleNavigation")}
                aria-expanded={mobileOpen}
                className="flex h-10 w-10 cursor-pointer items-center justify-center border-none bg-transparent text-[var(--b-text-primary)]"
              >
                {mobileOpen ? <IconX size={20} /> : <IconMenu2 size={20} />}
              </button>
            </div>
          </div>
        </div>

        {mobileOpen && (
          <div className="absolute top-full right-0 left-0 flex flex-col gap-[var(--spacing-3)] border-t border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-[var(--spacing-10)] py-[var(--spacing-4)] min-[1152px]:hidden">
            {navLinks.map((link) => (
              <NavLink
                key={link.label}
                href={link.href}
                external={link.external}
                showArrow={link.showArrow}
                onClick={() => {
                  sendAhrefsEvent(link.analyticsEvent);
                  setMobileOpen(false);
                }}
              >
                {link.label}
              </NavLink>
            ))}
            {storeSite && downloadButton}
            <div className="mt-[var(--spacing-2)] flex items-center gap-[var(--spacing-3)]">
              {!storeSite && (
                <GithubStarsButton starCount={starCount} className="h-10" />
              )}
              <LanguagePicker dimBorder />
              <ThemeIconButton dimBorder />
              <AskAiIconButton />
            </div>
          </div>
        )}

        {searchEverOpened && (
          <Suspense fallback={null}>
            <SearchModal
              open={searchOpen}
              onClose={() => setSearchOpen(false)}
            />
          </Suspense>
        )}
      </header>
      {showFrameworkMenu ? <MobileDocsNav /> : null}
    </div>
  );
}
