import { agentNativePath } from "@agent-native/core/client/api-path";
import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconAppWindow,
  IconBrandApple,
  IconBrandWindows,
  IconCheck,
  IconCopy,
  IconDownload,
  IconTerminal2,
  type TablerIcon,
} from "@tabler/icons-react";
import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, type MetaFunction } from "react-router";

import {
  releasesPage,
  useDesktopRelease,
  withInstallerVersion,
  useMacInstaller,
  type DesktopReleaseChannel,
  type DownloadOption,
} from "../components/desktop-download";
import { DesktopLinkForm } from "../components/store-site/desktop-link";
import {
  isLinuxOnly,
  isAppleSiliconOnly,
  supportsInstaller,
} from "../components/store-site/store-content";
import { readStoreDestination } from "../components/store-site/store-destination";
import { useModCopy } from "../components/store-site/store-mods-copy";
import { modHref } from "../components/store-site/store-pages";
import {
  useStorePath,
  useMobileDevice,
} from "../components/store-site/store-site-flag";
import { trackEvent } from "../components/TemplateCard";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../components/ui/popover";
import { AppStatusBadge } from "../components/website-redesign/ds/app-status-badge";
import { Button } from "../components/website-redesign/ds/button";
import { Input } from "../components/website-redesign/ds/input";
import {
  GridInner,
  PageSection,
} from "../components/website-redesign/page-grid";
import enUS from "../i18n/en-US";
import type { loader as rootLoader } from "../root";
import { withDefaultSocialImage } from "../seo";

export const meta: MetaFunction<undefined, { root: typeof rootLoader }> = ({
  matches,
}) => {
  const messages = matches.at(0)?.loaderData.messages as
    | Pick<typeof enUS, "downloadPage">
    | null
    | undefined;
  const copy = messages?.downloadPage ?? enUS.downloadPage;
  return withDefaultSocialImage([
    { title: copy.metaTitle },
    { name: "description", content: copy.metaDescription },
  ]);
};

const OPEN_DESKTOP_URL = "agentnative://open";
const CREATE_COMMAND = `npx @agent-native/core@latest create my-platform
cd my-platform
pnpm install && pnpm dev`;

const PLATFORMS: { name: "macOS" | "Windows" | "Linux"; icon: TablerIcon }[] = [
  { name: "macOS", icon: IconBrandApple },
  { name: "Windows", icon: IconBrandWindows },
  { name: "Linux", icon: IconTerminal2 },
];

const GRID_ROW_CLASS =
  "flex items-center gap-[var(--spacing-2)] rounded-[var(--b-radius)] px-[var(--spacing-3)] py-[var(--spacing-2)] no-underline transition-colors duration-150";
const GRID_LABEL_CLASS =
  "font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-2)]";
const GRID_META_CLASS =
  "font-[family-name:var(--b-font-mono)] text-[length:var(--b-t-label-2)] text-[var(--b-text-muted)]";

interface ConfirmedDownload {
  placement: "primary" | "grid";
  url: string;
}

function useDesktopWaitlist(platform: "Windows" | "Linux") {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<
    "idle" | "saving" | "joined" | "error" | "invalid"
  >("idle");
  const saving = state === "saving";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setState("invalid");
      return;
    }
    setState("saving");
    try {
      const os = platform.toLowerCase();
      const response = await fetch(
        agentNativePath("/_agent-native/builder/branch-waitlist"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: trimmed,
            source: "desktop_" + os + "_waitlist",
            useCase: "docs_build_online_waitlist",
            pageUrl: window.location.origin + window.location.pathname,
          }),
        },
      );
      const result = response.ok && (await response.json());
      setState(
        result?.ok === true && result.formSubmitted === true
          ? "joined"
          : "error",
      );
    } catch {
      setState("error");
    }
  }

  return { platform, state, saving, email, setEmail, handleSubmit };
}

function DesktopWaitlist({
  waitlist,
  hero = false,
}: {
  waitlist: ReturnType<typeof useDesktopWaitlist>;
  hero?: boolean;
}) {
  const t = useT();
  const { platform, state, saving, email, setEmail, handleSubmit } = waitlist;
  const label = t("downloadPage.getNotified");
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant={hero ? "cta" : "secondary"}
          aria-label={
            hero ? platform + " · " + label : label + " · " + platform
          }
          icon={null}
        >
          {hero && platform + " · "}
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={platform + " · " + label}
        collisionPadding={16}
        className="builder-brand-tokens w-[min(100vw-32px,320px)] p-4 font-[family-name:var(--b-font-sans)]"
      >
        <p className="m-0 mb-3 text-sm font-medium">
          {platform} · {t("downloadPage.comingSoon")}
        </p>
        {state === "joined" ? (
          <p
            role="status"
            className="m-0 text-sm text-[var(--b-text-secondary)]"
          >
            {t("downloadPage.joined")}
          </p>
        ) : (
          <form
            aria-label={platform}
            className="flex flex-col items-stretch gap-3 [&>input]:min-w-0"
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
          >
            <Input
              type="email"
              name="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              maxLength={320}
              disabled={saving}
              aria-label={platform + " · " + t("buildFromScratch.emailLabel")}
              placeholder={t("buildFromScratch.emailPlaceholder")}
            />
            <Button
              variant="secondary"
              type="submit"
              disabled={saving}
              icon={null}
            >
              {saving
                ? t("buildFromScratch.joining")
                : t("buildFromScratch.joinWaitlist")}
            </Button>
            {(state === "error" || state === "invalid") && (
              <span role="alert" className="text-sm">
                {state === "invalid"
                  ? t("buildFromScratch.invalidEmail")
                  : t("buildFromScratch.submitError")}
              </span>
            )}
          </form>
        )}
      </PopoverContent>
    </Popover>
  );
}

function ChannelToggle({
  channel,
  onChange,
}: {
  channel: DesktopReleaseChannel;
  onChange: (next: DesktopReleaseChannel) => void;
}) {
  const t = useT();
  const options: { value: DesktopReleaseChannel; label: string }[] = [
    { value: "production", label: t("downloadPage.stable") },
    { value: "nightly", label: t("downloadPage.nightly") },
  ];

  return (
    <div className="inline-flex items-center gap-0.5 rounded-[var(--b-radius)] border border-solid border-[var(--b-action-secondary-border-dim)] p-[3px]">
      {options.map(({ value, label }) => {
        const active = channel === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(value)}
            className={[
              "cursor-pointer whitespace-nowrap rounded-[calc(var(--b-radius)-2px)] border-none px-[var(--spacing-4)] py-[var(--spacing-2)]",
              "font-[family-name:var(--b-font-mono)] text-[length:var(--b-t-label-2)] font-semibold tracking-[0.02em] transition-colors duration-150",
              active
                ? "bg-[var(--b-text-primary)] text-[var(--b-bg-page)]"
                : "bg-transparent text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]",
            ].join(" ")}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

function CreateCommandBlock() {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleCopy() {
    void navigator.clipboard.writeText(CREATE_COMMAND);
    trackEvent("copy install command", { command: CREATE_COMMAND });
    setCopied(true);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="group relative">
      <button
        type="button"
        onClick={handleCopy}
        aria-label={t(copied ? "common.copied" : "common.copyCommand")}
        className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-[var(--b-radius)] text-[var(--b-text-secondary)] opacity-0 transition-opacity duration-150 group-hover:opacity-100 hover:text-[var(--b-text-primary)] focus-visible:opacity-100"
      >
        {copied ? (
          <IconCheck size={16} aria-hidden="true" />
        ) : (
          <IconCopy size={16} aria-hidden="true" />
        )}
      </button>
      <pre className="m-0 overflow-x-auto rounded-[var(--b-radius)] border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-inset)] py-4 pr-12 pl-4 font-[family-name:var(--b-font-mono)] text-[length:var(--b-t-paragraph-2)] leading-[1.9] text-[var(--b-text-secondary)]">
        {CREATE_COMMAND.split("\n").map((line) => (
          <div key={line}>
            <span aria-hidden="true" className="text-[var(--b-text-muted)]">
              ${" "}
            </span>
            {line}
          </div>
        ))}
      </pre>
    </div>
  );
}

export default function DownloadPage() {
  const mobile = useMobileDevice();
  const { hash } = useLocation();
  const path = useStorePath();
  const t = useT();
  const copy = useModCopy();
  // Fragments are client-only. Keep the first render identical to prerender.
  const selection =
    mobile === undefined ? undefined : readStoreDestination(hash);
  const name = selection?.mod
    ? copy.name(selection.mod.id)
    : selection?.app.name;
  const listing = selection && (
    <Link
      className="underline! underline-offset-4"
      to={
        selection.mod
          ? modHref(path, selection.mod)
          : path("/apps/store/" + selection.app.id)
      }
    >
      {selection.mod && selection.app.name + " · "}
      {name}
    </Link>
  );
  if (mobile) {
    return (
      <div className="builder-brand-tokens">
        <PageSection>
          <GridInner className="flex flex-col items-center gap-6 px-[var(--spacing-6)] py-[var(--spacing-24)] text-center">
            <DesktopLinkForm
              key={selection?.hash}
              hash={selection?.hash ?? ""}
            />
            <Link
              to={path("/apps")}
              className="text-sm underline! underline-offset-4"
            >
              {t("store.browseAll")}
            </Link>
          </GridInner>
        </PageSection>
      </div>
    );
  }
  return (
    <DesktopDownload ready={mobile === false} appId={selection?.app.id}>
      {selection && (
        <div className="flex flex-col items-center gap-3 text-sm">
          {listing}
          {isLinuxOnly(selection.app.id) && (
            <span className="text-[var(--b-text-secondary)]">
              {t("store.linuxOnly")}
            </span>
          )}
          <div className="flex flex-wrap justify-center items-center gap-3 text-[var(--b-text-secondary)]">
            {t("downloadPage.afterInstall")}
            <Button
              variant="secondary"
              href={selection.desktop}
              icon={null}
              className="whitespace-normal!"
            >
              <IconAppWindow size={16} aria-hidden />
              {selection.search
                ? t("downloadPage.findApp", { app: selection.app.name })
                : t("store.open", {
                    app: selection.directMod ? name : selection.app.name,
                  })}
            </Button>
          </div>
        </div>
      )}
    </DesktopDownload>
  );
}

function DesktopDownload({
  ready,
  appId,
  children,
}: {
  ready: boolean;
  appId: string | undefined;
  children: React.ReactNode;
}) {
  const t = useT();
  const {
    channel,
    changeChannel,
    manifest,
    manifestError,
    mountResolutionError,
    downloadOptions: installers,
    windowsAvailable,
    retry,
  } = useDesktopRelease(ready);
  const { locale } = useLocale();
  const [confirmedDownload, setConfirmedDownload] =
    useState<ConfirmedDownload | null>(null);
  const waitlists = {
    Windows: useDesktopWaitlist("Windows"),
    Linux: useDesktopWaitlist("Linux"),
  };
  const selected = !!appId;
  const linuxOnly = isLinuxOnly(appId);
  const macOnly = isAppleSiliconOnly(appId);
  const platforms = PLATFORMS.filter(({ name }) =>
    macOnly ? name === "macOS" : !linuxOnly || name === "Linux",
  );
  const downloadOptions = installers.filter((o) =>
    supportsInstaller(appId, o.kind),
  );
  const [detectedOS, setDetectedOS] = useState<"Windows" | "Linux">();
  const visitorOS = linuxOnly ? "Linux" : macOnly ? undefined : detectedOS;
  const [isDesktopApp, setIsDesktopApp] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    setIsDesktopApp(/AgentNativeDesktop/i.test(ua));
    if (/Windows NT/i.test(ua)) setDetectedOS("Windows");
    else if (/Linux/i.test(ua) && !/Android/i.test(ua)) setDetectedOS("Linux");
  }, []);

  const isNightly = channel === "nightly";
  // Browsers do not reliably report Mac CPU architecture (Safari on Apple
  // silicon sends an Intel user agent), so never pick an architecture from
  // the user agent. Offer every Mac installer the manifest actually carries.
  const macKind = useMacInstaller();
  const macOptions = downloadOptions
    .filter((o) => o.platform === "mac")
    .sort((a, b) => Number(b.kind === macKind) - Number(a.kind === macKind));
  const linuxOptions = downloadOptions.filter((o) => o.platform === "linux");
  const appleOption = macOptions.find((o) => o.kind === "mac-arm64") ?? null;
  const intelOption = macOptions.find((o) => o.kind === "mac-x64") ?? null;
  const platformOptions = {
    Linux: linuxOptions,
    Windows: downloadOptions.filter((option) => option.platform === "windows"),
  };
  const linuxLive = linuxOptions.length > 0;
  const windowsLive = platformOptions.Windows.length > 0;
  const visitorOptions = visitorOS ? platformOptions[visitorOS] : macOptions;
  const showHeroWaitlist =
    !isDesktopApp &&
    !!visitorOS &&
    (visitorOS === "Windows"
      ? windowsAvailable === false
      : !!manifest && !linuxLive);
  const releaseStatus =
    manifestError && manifest
      ? t("downloadPage.cached", { version: manifest.version })
      : mountResolutionError
        ? null
        : manifestError
          ? t("downloadPage.loadError")
          : !manifest
            ? t("downloadPage.checkingRelease")
            : null;
  const fallbackOption = visitorOptions.at(0) ?? null;
  const primaryLabel = fallbackOption
    ? t(fallbackOption.primaryLabelKey)
    : mountResolutionError
      ? t("downloadPage.unavailable")
      : manifestError
        ? t("downloadPage.retry")
        : !manifest
          ? t("downloadPage.checkingRelease")
          : t("downloadPage.unavailable");
  const isManifestLoading = !manifest && !manifestError;

  function handleChannelChange(nextChannel: DesktopReleaseChannel) {
    if (nextChannel === channel) return;
    setConfirmedDownload(null);
    changeChannel(nextChannel);
  }

  function handleRetry() {
    setConfirmedDownload(null);
    retry();
  }

  function handleDownload(
    placement: ConfirmedDownload["placement"],
    option: DownloadOption,
  ) {
    const label =
      placement === "grid" ? t(option.gridLabelKey) : t(option.primaryLabelKey);
    setConfirmedDownload({ url: option.asset.url, placement });
    trackEvent("desktop download", {
      channel,
      platform: option.platform,
      arch: option.kind,
      label,
    });
  }

  function installHelpFor(
    option: DownloadOption,
    placement: ConfirmedDownload["placement"],
  ) {
    if (
      !confirmedDownload ||
      confirmedDownload.url !== option.asset.url ||
      confirmedDownload.placement !== placement
    ) {
      return null;
    }
    return (
      <p
        aria-live="polite"
        className="m-0 max-w-[22rem] px-[var(--spacing-3)] text-sm leading-normal text-[var(--b-text-secondary)]"
      >
        {/* Remove once Windows installers are signed and Edge stops warning. */}
        {visitorOS === "Windows" && option.platform === "windows" && (
          <span className="mb-2 block">
            {t("downloadPage.windowsEdgeWarning")}
          </span>
        )}
        {t(option.installHelpKey)}
        <a
          href={option.asset.url}
          target="_blank"
          rel="noreferrer"
          onClick={() => handleDownload(placement, option)}
          className="mt-2 block text-[var(--b-text-primary)] underline underline-offset-2"
        >
          {t("downloadPage.downloadAgain")}
        </a>
      </p>
    );
  }

  function handleOpenDesktop() {
    trackEvent("desktop open", {
      platform: detectedOS?.toLowerCase() ?? "mac",
    });
  }

  function optionStarted(option: DownloadOption) {
    return (
      confirmedDownload?.placement === "primary" &&
      confirmedDownload.url === option.asset.url
    );
  }

  function primaryButtonContentFor(option: DownloadOption) {
    const label = optionStarted(option)
      ? t("downloadPage.downloadStarted")
      : isDesktopApp && !selected && visitorOptions.length === 1
        ? t("downloadPage.downloadInstaller")
        : t(option.primaryLabelKey);
    return optionStarted(option) ? (
      <>
        <IconCheck size={18} aria-hidden="true" />
        <span className="truncate">{label}</span>
      </>
    ) : (
      <>
        <IconDownload size={18} aria-hidden="true" />
        <span className="truncate">{label}</span>{" "}
        {option.asset.version && (
          <span className="shrink-0">({option.asset.version})</span>
        )}
      </>
    );
  }

  const primaryButtonContent = isManifestLoading ? (
    <span
      aria-hidden="true"
      className="h-4 w-32 animate-pulse rounded-full bg-current/20 motion-reduce:animate-none"
    />
  ) : (
    <>
      <IconDownload size={18} aria-hidden="true" />
      <span className="truncate">{primaryLabel}</span>
    </>
  );

  return (
    <div className="builder-brand-tokens">
      <PageSection>
        <GridInner className="relative flex flex-col items-center gap-[var(--spacing-6)] border-t border-solid border-[var(--b-border-default)] px-[var(--spacing-10)] pt-[var(--spacing-40)] pb-[var(--spacing-24)] text-center">
          <div className="relative flex max-w-full flex-col items-center gap-2 sm:max-w-[calc(100%-9rem)] sm:[&>span]:absolute sm:[&>span]:start-[calc(100%+0.5rem)] sm:[&>span]:top-1/2 sm:[&>span]:-translate-y-1/2">
            <h1 className="m-0 font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-1)] font-medium leading-[1.05] tracking-[-0.02em] text-[var(--b-text-primary)] mobile:leading-[1.2]">
              {t("downloadPage.title")}
              {isNightly && <> {t("downloadPage.nightly")}</>}
            </h1>
            <AppStatusBadge appId="desktop" />
          </div>
          {(appleOption || windowsLive) && (
            <p className="m-0 max-w-[560px] font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-1)] leading-[1.4] text-[var(--b-text-secondary)]">
              {windowsLive
                ? t("downloadPage.bodyAvailable", {
                    platforms: new Intl.ListFormat(locale).format([
                      ...(macOptions.length
                        ? [intelOption ? "Mac" : "Mac (Apple Silicon)"]
                        : []),
                      "Windows",
                      ...(linuxLive ? ["Linux"] : []),
                    ]),
                  })
                : linuxLive
                  ? t("downloadPage.bodyWithLinux", {
                      mac: intelOption ? "Mac" : "Mac (Apple Silicon)",
                    })
                  : t(
                      intelOption
                        ? "downloadPage.bodyWithIntel"
                        : "downloadPage.body",
                    )}
            </p>
          )}

          <div className="mt-[var(--spacing-4)] flex flex-col items-center gap-[var(--spacing-3)]">
            <div className="flex flex-wrap items-center justify-center gap-[var(--spacing-3)]">
              {isDesktopApp && !selected && (
                <Button
                  variant="cta"
                  icon={null}
                  href={OPEN_DESKTOP_URL}
                  onClick={handleOpenDesktop}
                >
                  <IconAppWindow size={18} aria-hidden="true" />
                  {t("downloadPage.openDesktop")}
                </Button>
              )}

              {showHeroWaitlist && visitorOS ? (
                <DesktopWaitlist waitlist={waitlists[visitorOS]} hero />
              ) : visitorOptions.length > 0 ? (
                visitorOptions.map((option, index) => (
                  <Button
                    key={option.kind}
                    variant={
                      (isDesktopApp && !selected) || index > 0
                        ? "secondary"
                        : "cta"
                    }
                    icon={null}
                    href={option.asset.url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => handleDownload("primary", option)}
                    className="w-full max-w-[20rem]"
                  >
                    {primaryButtonContentFor(option)}
                  </Button>
                ))
              ) : mountResolutionError ? (
                <p
                  role="alert"
                  className="max-w-[18rem] text-[length:var(--b-t-label-2)] text-[var(--b-text-secondary)]"
                >
                  {t("downloadPage.mountError")}
                </p>
              ) : (
                <Button
                  variant={isDesktopApp ? "secondary" : "cta"}
                  icon={null}
                  onClick={manifestError ? handleRetry : undefined}
                  disabled={!manifestError}
                  aria-label={primaryLabel}
                  aria-busy={isManifestLoading}
                  className="w-full max-w-[18rem]"
                >
                  {primaryButtonContent}
                </Button>
              )}
            </div>

            {visitorOptions.map((option) => (
              <span key={option.kind}>{installHelpFor(option, "primary")}</span>
            ))}

            <div className="flex flex-wrap items-center justify-center font-[family-name:var(--b-font-mono)] text-[length:var(--b-t-label-2)] text-[var(--b-text-secondary)]">
              {releaseStatus && <span role="status">{releaseStatus}</span>}
              {manifestError &&
                !mountResolutionError &&
                (manifest || showHeroWaitlist) && (
                  <Button
                    variant="tertiary"
                    className="text-[var(--b-text-primary)]! underline! underline-offset-4"
                    onClick={handleRetry}
                  >
                    {t("downloadPage.retry")}
                  </Button>
                )}
              {manifestError && !mountResolutionError && (
                <Button
                  variant="tertiary"
                  className="text-[var(--b-text-primary)]! underline! underline-offset-4"
                  href={releasesPage(channel)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("downloadPage.otherDownloads")}
                </Button>
              )}
            </div>
          </div>
          {children}
        </GridInner>
      </PageSection>

      {/* All platforms — home page three-column grid */}
      <PageSection>
        <GridInner className="flex flex-wrap items-center gap-[var(--spacing-4)] border-t border-solid border-[var(--b-border-default)] px-[var(--spacing-8)] py-[var(--spacing-5)]">
          <span className="font-[family-name:var(--b-font-mono)] text-[length:var(--b-t-label-2)] font-semibold tracking-[0.02em] text-[var(--b-text-secondary)] uppercase">
            {linuxOnly
              ? "Linux"
              : macOnly
                ? "macOS"
                : t("downloadPage.allPlatforms")}
          </span>
          <div className="flex-1" />
          <ChannelToggle channel={channel} onChange={handleChannelChange} />
        </GridInner>

        <GridInner className="border-t border-solid border-[var(--b-border-default)]">
          <div
            id="platforms"
            className="grid grid-cols-3 [&>*:only-child]:col-span-full [&>*:not(:last-child)]:border-r [&>*:not(:last-child)]:border-solid [&>*:not(:last-child)]:border-[var(--b-border-subtle)] mobile:grid-cols-1 mobile:[&>*:not(:last-child)]:border-r-0 mobile:[&>*:not(:last-child)]:border-b mobile:[&>*:not(:last-child)]:border-solid mobile:[&>*:not(:last-child)]:border-[var(--b-border-subtle)]"
          >
            {platforms.map(({ name, icon: Icon }) => (
              <div
                key={name}
                id={name.toLowerCase()}
                className="flex min-w-0 flex-col gap-[var(--spacing-5)] p-[var(--spacing-8)]"
              >
                <Icon
                  size={24}
                  stroke={1.5}
                  className="text-[var(--b-text-primary)]"
                />
                <h3 className="m-0 font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-6)] font-medium text-[var(--b-text-primary)]">
                  {name}
                </h3>
                <div className="-mx-[var(--spacing-3)] flex flex-col items-stretch gap-0.5">
                  {name === "macOS" ? (
                    <>
                      <a
                        href={appleOption?.asset.url}
                        target={appleOption ? "_blank" : undefined}
                        rel={appleOption ? "noreferrer" : undefined}
                        aria-disabled={!appleOption}
                        onClick={
                          appleOption
                            ? () => handleDownload("grid", appleOption)
                            : undefined
                        }
                        className={[
                          GRID_ROW_CLASS,
                          appleOption
                            ? "text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]"
                            : "pointer-events-none text-[var(--b-text-muted)] opacity-50",
                        ].join(" ")}
                      >
                        <span className={GRID_LABEL_CLASS}>
                          {t("downloadPage.platforms.mac.gridPrimary")}
                        </span>
                        <span className={GRID_META_CLASS}>dmg</span>
                      </a>
                      {appleOption && installHelpFor(appleOption, "grid")}
                      {intelOption ? (
                        <>
                          <a
                            href={intelOption.asset.url}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => handleDownload("grid", intelOption)}
                            className={`${GRID_ROW_CLASS} text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]`}
                          >
                            <span className={GRID_LABEL_CLASS}>
                              {withInstallerVersion(
                                t("downloadPage.platforms.mac.gridAlternative"),
                                intelOption,
                              )}
                            </span>
                            <span className={GRID_META_CLASS}>dmg</span>
                          </a>
                          {installHelpFor(intelOption, "grid")}
                        </>
                      ) : macOnly ? null : (
                        <div
                          className={`${GRID_ROW_CLASS} text-[var(--b-text-muted)]`}
                        >
                          <span className={GRID_LABEL_CLASS}>
                            {t("downloadPage.platforms.mac.gridAlternative")}
                          </span>
                          <span className={GRID_META_CLASS}>
                            {manifest || manifestError
                              ? t("downloadPage.notAvailable")
                              : null}
                          </span>
                        </div>
                      )}
                    </>
                  ) : platformOptions[name].length ? (
                    platformOptions[name].map((option) => (
                      <Fragment key={option.kind}>
                        <a
                          href={option.asset.url}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => handleDownload("grid", option)}
                          className={`${GRID_ROW_CLASS} text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]`}
                        >
                          <span className={GRID_LABEL_CLASS}>
                            {withInstallerVersion(
                              t(option.gridLabelKey),
                              option,
                            )}
                          </span>{" "}
                          <span className={GRID_META_CLASS}>
                            {name === "Windows" ? "exe" : "AppImage"}
                          </span>
                        </a>
                        {installHelpFor(option, "grid")}
                      </Fragment>
                    ))
                  ) : (
                      name === "Windows" ? windowsAvailable === false : manifest
                    ) ? (
                    <div className="px-[var(--spacing-3)]">
                      <DesktopWaitlist waitlist={waitlists[name]} />
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </GridInner>
      </PageSection>

      {/* Build your own */}
      <PageSection>
        <GridInner className="grid grid-cols-3 gap-[var(--spacing-10)] border-t border-solid border-[var(--b-border-default)] px-[var(--spacing-8)] py-[var(--spacing-20)] mobile:grid-cols-1 mobile:gap-[var(--spacing-6)]">
          <div className="flex flex-col gap-[var(--spacing-3)]">
            <h2 className="m-0 font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-4)] font-medium leading-[1.15] tracking-[-0.02em] text-[var(--b-text-primary)]">
              {t("downloadPage.runFromSource")}
            </h2>
            <p className="m-0 max-w-[300px] font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-2)] leading-[1.5] text-[var(--b-text-secondary)]">
              {t("downloadPage.runFromSourceBody")}
            </p>
          </div>
          <div className="col-span-2 mobile:col-span-1">
            <CreateCommandBlock />
          </div>
        </GridInner>
      </PageSection>
    </div>
  );
}
