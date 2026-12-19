import {
  appBasePath,
  agentNativePath,
  WorkspaceAppMountResolutionError,
} from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import {
  IconAppWindow,
  IconBrandApple,
  IconBrandWindows,
  IconCheck,
  IconCopy,
  IconDownload,
  IconMail,
  IconTerminal2,
  type TablerIcon,
} from "@tabler/icons-react";
import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router";

import { isBetaDocsDeployment } from "../components/deployment-links";
import { readStoreDestination } from "../components/store-site/store-destination";
import { useModCopy } from "../components/store-site/store-mods-copy";
import { CopyDesktopLink } from "../components/store-site/store-open";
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
import { SITE_URL, withDefaultSocialImage } from "../seo";

export const meta = () =>
  withDefaultSocialImage([
    { title: "Download - Agent-Native" },
    {
      name: "description",
      content:
        "Download Agent-Native for Mac. Try open source agentic apps for meetings, design, presentations, analytics, email, and more.",
    },
  ]);

const LATEST_JSON_PATH = "/api/desktop-latest.json";
const OPEN_DESKTOP_URL = "agentnative://open";
const MANIFEST_STORAGE_KEY = "agent-native-desktop-download-manifest-v2";
const CREATE_COMMAND = `npx @agent-native/core@latest create my-platform
cd my-platform
pnpm install && pnpm dev`;

type DesktopReleaseChannel = "production" | "nightly";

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

interface Manifest {
  stale?: boolean;
  version: string;
  tag: string;
  pub_date: string | null;
  assets: {
    name: string;
    url: string;
    size: number;
    kind: string;
  }[];
}

interface ConfirmedDownload {
  placement: "primary" | "grid";
  url: string;
}

function isManifestAsset(value: unknown): value is Manifest["assets"][number] {
  if (!value || typeof value !== "object") return false;
  const asset = value as Partial<Manifest["assets"][number]>;
  return (
    typeof asset.name === "string" &&
    typeof asset.url === "string" &&
    asset.url.startsWith("https://") &&
    typeof asset.size === "number" &&
    typeof asset.kind === "string"
  );
}

function isManifest(value: unknown): value is Manifest {
  if (!value || typeof value !== "object") return false;
  const manifest = value as Partial<Manifest>;
  return (
    typeof manifest.version === "string" &&
    typeof manifest.tag === "string" &&
    (typeof manifest.pub_date === "string" || manifest.pub_date === null) &&
    Array.isArray(manifest.assets) &&
    manifest.assets.every(isManifestAsset)
  );
}

function manifestStorageKey(channel: DesktopReleaseChannel): string {
  return `${MANIFEST_STORAGE_KEY}-${channel}`;
}

function readCachedManifest(channel: DesktopReleaseChannel): Manifest | null {
  if (typeof window === "undefined") return null;
  try {
    const cached = window.localStorage.getItem(manifestStorageKey(channel));
    if (!cached) return null;
    const parsed: unknown = JSON.parse(cached);
    if (
      !isManifest(parsed) ||
      !parsed.assets.some((asset) =>
        DOWNLOAD_OPTIONS.some((option) => option.kind === asset.kind),
      )
    )
      return null;
    // Offline fallback links must still point at the exact published release.
    const base =
      "https://github.com/BuilderIO/agent-native-desktop-releases/releases/download/" +
      parsed.tag +
      "/";
    const tagPattern =
      channel === "nightly"
        ? /^v\d+\.\d+\.\d+-nightly[.+\w-]*$/
        : /^v\d+\.\d+\.\d+$/;
    return tagPattern.test(parsed.tag) &&
      parsed.tag === "v" + parsed.version &&
      parsed.assets.every(
        (asset) =>
          !DOWNLOAD_OPTIONS.some((option) => option.kind === asset.kind) ||
          (asset.url.startsWith(base) &&
            decodeURIComponent(asset.url.slice(base.length)) === asset.name &&
            !/[\\/?#]/.test(asset.name)),
      )
      ? parsed
      : null;
  } catch {
    return null;
  }
}

function writeCachedManifest(
  channel: DesktopReleaseChannel,
  manifest: Manifest,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      manifestStorageKey(channel),
      JSON.stringify(manifest),
    );
  } catch {
    // Storage can be unavailable in private browsing or locked-down contexts.
  }
}

type DownloadAssetKind =
  | "mac-arm64"
  | "mac-x64"
  | "linux-appimage-x64"
  | "linux-appimage-arm64";

const ASSET_ALIASES: Record<DownloadAssetKind, string> = {
  "mac-arm64": "Agent-Native-arm64.dmg",
  "mac-x64": "Agent-Native-x64.dmg",
  "linux-appimage-x64": "Agent-Native-x64.AppImage",
  "linux-appimage-arm64": "Agent-Native-arm64.AppImage",
};

function pickAsset(manifest: Manifest | null, kind: DownloadAssetKind) {
  if (!manifest) return null;
  // Always use a URL listed for this release tag, never the mutable
  // latest/download alias: a later release may drop an architecture (an
  // ARM-only release after a dual release), which would leave a cached
  // dual manifest offering an Intel alias that no longer exists.
  const aliasName = ASSET_ALIASES[kind];
  const assets = manifest.assets.filter((a) => a.kind === kind);
  return (
    assets.find((a) => a.name !== aliasName) ??
    assets.find((a) => a.name === aliasName) ??
    null
  );
}

interface DownloadOption {
  kind: DownloadAssetKind;
  platform: "mac" | "linux";
  asset: NonNullable<ReturnType<typeof pickAsset>>;
  primaryLabelKey: string;
  gridLabelKey: string;
  installHelpKey: string;
}

const DOWNLOAD_OPTIONS = [
  {
    kind: "mac-arm64",
    platform: "mac",
    primaryLabelKey: "downloadPage.platforms.mac.primary",
    gridLabelKey: "downloadPage.platforms.mac.gridPrimary",
    installHelpKey: "downloadPage.installMac",
  },
  {
    kind: "mac-x64",
    platform: "mac",
    primaryLabelKey: "downloadPage.platforms.mac.primaryIntel",
    gridLabelKey: "downloadPage.platforms.mac.gridAlternative",
    installHelpKey: "downloadPage.installMac",
  },
  {
    kind: "linux-appimage-x64",
    platform: "linux",
    primaryLabelKey: "downloadPage.platforms.linux.primary",
    gridLabelKey: "downloadPage.platforms.linux.gridPrimary",
    installHelpKey: "downloadPage.installLinux",
  },
  {
    kind: "linux-appimage-arm64",
    platform: "linux",
    primaryLabelKey: "downloadPage.platforms.linux.primaryArm64",
    gridLabelKey: "downloadPage.platforms.linux.gridAlternative",
    installHelpKey: "downloadPage.installLinux",
  },
] as const;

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
    const href = path("/download") + (selection?.hash ?? "");
    const subject = name ? "Agent-Native · " + name : "Agent-Native";
    const draft =
      "mailto:?subject=" +
      encodeURIComponent(subject) +
      "&body=" +
      encodeURIComponent(SITE_URL + href);
    return (
      <div className="builder-brand-tokens">
        <PageSection>
          <GridInner className="flex flex-col items-center gap-6 px-[var(--spacing-6)] py-[var(--spacing-24)] text-center">
            <h1 className="m-0 text-[length:var(--b-t-heading-3)] font-medium">
              {t("downloadPage.mobileTitle")}
            </h1>
            {listing}
            <p className="m-0 max-w-sm text-base leading-relaxed text-[var(--b-text-secondary)]">
              {t("downloadPage.emailHint")}
            </p>
            <Button variant="cta" href={draft} icon={null}>
              <IconMail size={18} aria-hidden />
              {t("downloadPage.emailDraft")}
            </Button>
            <CopyDesktopLink key={href} href={href} />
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
    <DesktopDownload ready={mobile === false} selected={!!selection}>
      {selection && (
        <div className="flex flex-col items-center gap-3 text-sm">
          {listing}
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
  selected,
  children,
}: {
  ready: boolean;
  selected: boolean;
  children: React.ReactNode;
}) {
  const t = useT();
  const [channel, setChannel] = useState<DesktopReleaseChannel>(() =>
    isBetaDocsDeployment() ? "nightly" : "production",
  );
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [manifestError, setManifestError] = useState(false);
  const [mountResolutionError, setMountResolutionError] = useState(false);
  const [manifestRequest, setManifestRequest] = useState(0);
  const [confirmedDownload, setConfirmedDownload] =
    useState<ConfirmedDownload | null>(null);
  const waitlists = {
    Windows: useDesktopWaitlist("Windows"),
    Linux: useDesktopWaitlist("Linux"),
  };
  const [visitorOS, setVisitorOS] = useState<"Windows" | "Linux">();
  const [isDesktopApp, setIsDesktopApp] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    setIsDesktopApp(/AgentNativeDesktop/i.test(ua));
    if (/Windows NT/i.test(ua)) setVisitorOS("Windows");
    else if (/Linux/i.test(ua) && !/Android/i.test(ua)) setVisitorOS("Linux");
  }, []);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    if (!manifestRequest) setManifest(readCachedManifest(channel));
    setManifestError(false);
    setMountResolutionError(false);
    let manifestUrl: string;
    try {
      const latestJsonUrl = `${appBasePath()}${LATEST_JSON_PATH}`;
      manifestUrl =
        channel === "nightly"
          ? `${latestJsonUrl}?channel=nightly`
          : latestJsonUrl;
    } catch (error) {
      if (!(error instanceof WorkspaceAppMountResolutionError)) throw error;
      setManifestError(true);
      setMountResolutionError(true);
      return () => {
        cancelled = true;
      };
    }

    const request = manifestRequest
      ? fetch(manifestUrl, { cache: "reload" })
      : fetch(manifestUrl);
    request
      .then((response) =>
        response.ok ? response.json() : Promise.reject(new Error("failed")),
      )
      .then((json) => {
        if (!isManifest(json)) throw new Error("invalid manifest");
        if (!cancelled) {
          setManifest(json);
          setManifestError(json.stale === true);
          writeCachedManifest(channel, json);
        }
      })
      .catch(() => {
        if (!cancelled) setManifestError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [channel, manifestRequest, ready]);

  const isNightly = channel === "nightly";
  // Browsers do not reliably report Mac CPU architecture (Safari on Apple
  // silicon sends an Intel user agent), so never pick an architecture from
  // the user agent. Offer every Mac installer the manifest actually carries.
  const downloadOptions: DownloadOption[] = DOWNLOAD_OPTIONS.flatMap(
    (option) => {
      const asset = pickAsset(manifest, option.kind);
      return asset ? [{ ...option, asset }] : [];
    },
  );
  const macOptions = downloadOptions.filter((o) => o.platform === "mac");
  const linuxOptions = downloadOptions.filter((o) => o.platform === "linux");
  const appleOption = macOptions.find((o) => o.kind === "mac-arm64") ?? null;
  const intelOption = macOptions.find((o) => o.kind === "mac-x64") ?? null;
  // Linux is live only when the release carries an AppImage; otherwise it
  // stays on the waitlist. A Linux visitor sees the waitlist only after the
  // manifest settles, so the hero never flashes a waitlist button the
  // release is about to replace.
  const linuxLive = linuxOptions.length > 0;
  const visitorOptions =
    visitorOS === "Linux" && linuxLive ? linuxOptions : macOptions;
  const showHeroWaitlist =
    !isDesktopApp &&
    (visitorOS === "Windows" ||
      (visitorOS === "Linux" && !linuxLive && !!manifest));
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
    setManifest(null);
    setManifestError(false);
    setConfirmedDownload(null);
    setManifestRequest(0);
    setChannel(nextChannel);
  }

  function handleRetry() {
    setManifestError(false);
    setConfirmedDownload(null);
    setManifestRequest((request) => request + 1);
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
      platform: visitorOS === "Linux" ? "linux" : "mac",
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
        <span className="truncate">{label}</span>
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
          <div className="flex flex-wrap items-center justify-center gap-[var(--spacing-2)]">
            <h1 className="m-0 font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-1)] font-medium leading-[1.05] tracking-[-0.02em] text-[var(--b-text-primary)] mobile:leading-[1.2]">
              {t("downloadPage.title")}
              {isNightly && <> {t("downloadPage.nightly")}</>}
            </h1>
            <AppStatusBadge appId="desktop" />
          </div>
          {appleOption && (
            <p className="m-0 max-w-[560px] font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-1)] leading-[1.4] text-[var(--b-text-secondary)]">
              {linuxLive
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
                    className="w-full max-w-[18rem]"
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

            <div className="flex items-center font-[family-name:var(--b-font-mono)] text-[length:var(--b-t-label-2)] text-[var(--b-text-secondary)]">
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
            </div>
          </div>
          {children}
        </GridInner>
      </PageSection>

      {/* All platforms — home page three-column grid */}
      <PageSection>
        <GridInner className="flex flex-wrap items-center gap-[var(--spacing-4)] border-t border-solid border-[var(--b-border-default)] px-[var(--spacing-8)] py-[var(--spacing-5)]">
          <span className="font-[family-name:var(--b-font-mono)] text-[length:var(--b-t-label-2)] font-semibold tracking-[0.02em] text-[var(--b-text-secondary)] uppercase">
            {t("downloadPage.allPlatforms")}
          </span>
          <div className="flex-1" />
          <ChannelToggle channel={channel} onChange={handleChannelChange} />
        </GridInner>

        <GridInner className="border-t border-solid border-[var(--b-border-default)]">
          <div
            id="platforms"
            className="grid grid-cols-3 [&>*:not(:last-child)]:border-r [&>*:not(:last-child)]:border-solid [&>*:not(:last-child)]:border-[var(--b-border-subtle)] mobile:grid-cols-1 mobile:[&>*:not(:last-child)]:border-r-0 mobile:[&>*:not(:last-child)]:border-b mobile:[&>*:not(:last-child)]:border-solid mobile:[&>*:not(:last-child)]:border-[var(--b-border-subtle)]"
          >
            {PLATFORMS.map(({ name, icon: Icon }) => (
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
                              {t("downloadPage.platforms.mac.gridAlternative")}
                            </span>
                            <span className={GRID_META_CLASS}>dmg</span>
                          </a>
                          {installHelpFor(intelOption, "grid")}
                        </>
                      ) : (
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
                  ) : name === "Linux" && linuxLive ? (
                    linuxOptions.map((option) => (
                      <Fragment key={option.kind}>
                        <a
                          href={option.asset.url}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => handleDownload("grid", option)}
                          className={`${GRID_ROW_CLASS} text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]`}
                        >
                          <span className={GRID_LABEL_CLASS}>
                            {t(option.gridLabelKey)}
                          </span>
                          <span className={GRID_META_CLASS}>AppImage</span>
                        </a>
                        {installHelpFor(option, "grid")}
                      </Fragment>
                    ))
                  ) : (
                    <div className="px-[var(--spacing-3)]">
                      <DesktopWaitlist waitlist={waitlists[name]} />
                    </div>
                  )}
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
