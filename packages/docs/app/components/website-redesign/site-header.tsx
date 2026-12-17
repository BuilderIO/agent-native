import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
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
import { MacDownload } from "../store-site/store-parts";
import {
  useStorePath,
  useKeepStorePreview,
  useStoreSite,
} from "../store-site/store-site-flag";
import { useSearchModal } from "../use-search-modal";
import { Button } from "./ds/button";
import { IconButton, ThemeIconButton } from "./ds/icon-button";
import { Kbd } from "./ds/kbd";
import { LanguagePicker } from "./ds/language-picker";
import { Logo } from "./ds/logo";
import { NavLink } from "./ds/nav-link";
import { LogoContextMenu } from "./logo-context-menu";

const SearchModal = lazy(() =>
  import("../SearchModal").then((m) => ({ default: m.SearchModal })),
);

const DISCORD_URL = "https://discord.gg/qm82StQ2NC";

const GITHUB_REPO_URL = "https://github.com/BuilderIO/agent-native";

const DESKTOP_NAV_QUERY = "(min-width: 1024px)";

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

function SearchTrigger({
  onClick,
  label,
}: {
  onClick: () => void;
  label: string;
}) {
  const storeSite = useStoreSite();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`${storeSite ? "w-10 xl:w-[280px]" : "w-[280px]"} inline-flex h-10 shrink-0 cursor-pointer items-center justify-between gap-[var(--spacing-2)] rounded-[var(--b-radius)] border border-solid border-[var(--b-action-secondary-border-dim)] bg-[var(--b-bg-raised)] px-[var(--spacing-3)] py-0 font-[family-name:var(--b-font-mono)] text-[length:var(--b-t-label-1)] text-[var(--b-text-secondary)] outline-none transition-[background,border-color] duration-150 ease-[ease] hover:bg-[var(--b-action-secondary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--b-text-primary)]`}
    >
      <span className="inline-flex min-w-0 items-center gap-[var(--spacing-2)]">
        <IconSearch size={16} stroke={1.75} className="shrink-0" />
        <span
          className={
            storeSite
              ? "hidden truncate xl:inline"
              : "hidden truncate sm:inline"
          }
        >
          {label}
        </span>
      </span>
      <span className={storeSite ? "hidden xl:inline" : "hidden sm:inline"}>
        <Kbd>⌘K</Kbd>
      </span>
    </button>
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
    href: storePath("/download", appsDomainCutoverPreviewQuery(searchParams)),
    analyticsEvent: "nav_download_click",
  };
  const downloadButton = (
    <MacDownload
      compact
      to={download.href}
      onClick={() => {
        sendAhrefsEvent(download.analyticsEvent);
        setMobileOpen(false);
      }}
    />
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
            href: storePath("/apps", "?tab=mods"),
            analyticsEvent: "nav_mods_click",
          },
          {
            label: t("homepage.footer.framework"),
            href: storePath("/framework"),
            analyticsEvent: "nav_framework_click",
          },
          docs,
        ]
      : [docs, apps, ...(appsCutover ? [download] : [])]),
    {
      label: "Discord",
      href: DISCORD_URL,
      external: true,
      showArrow: true,
      analyticsEvent: "nav_discord_click",
    },
  ];
  const slug = docsSlugFromPathname(location.pathname);
  const showFrameworkMenu =
    isDocsPath(location.pathname) &&
    !(storeSite && (slug === "desktop" || slug === "mods"));

  const searchLabel = t("header.searchAria");

  return (
    <div className="sticky top-0 z-50">
      <header className="builder-brand-tokens relative z-10 h-[64px] w-full border-b border-solid border-[var(--b-border-default)] bg-[var(--b-bg-translucent)] px-[var(--spacing-10)] backdrop-blur-[12px]">
        <div className="mx-auto flex h-full w-full max-w-site items-center justify-between">
          <div className="flex items-center gap-[var(--spacing-8)]">
            <LogoContextMenu brandHref={localizedPath("/brand")}>
              <Link
                to={storePath("/")}
                aria-label="Agent-Native"
                className="flex text-[var(--b-text-primary)]"
              >
                <Logo />
              </Link>
            </LogoContextMenu>

            <nav className="hidden items-center gap-1 lg:flex">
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
            <div className="hidden items-stretch gap-3 lg:flex">
              <SearchTrigger onClick={openSearch} label={searchLabel} />
              {storeSite ? (
                downloadButton
              ) : (
                <>
                  <GithubStarsButton starCount={starCount} />
                  <AskAiIconButton />
                </>
              )}
            </div>

            <div className="flex items-center gap-2 lg:hidden">
              <IconButton
                dimBorder
                onClick={openSearch}
                aria-label={searchLabel}
              >
                <IconSearch size={18} stroke={1.5} />
              </IconButton>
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
          <div className="absolute top-full right-0 left-0 flex flex-col gap-[var(--spacing-3)] border-t border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-[var(--spacing-10)] py-[var(--spacing-4)] lg:hidden">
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
