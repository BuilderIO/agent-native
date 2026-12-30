import {
  appBasePath,
  WorkspaceAppMountResolutionError,
} from "@agent-native/core/client/api-path";
import { useEffect, useState } from "react";

import { isBetaDocsDeployment } from "./deployment-links";

const LATEST_JSON_PATH = "/api/desktop-latest.json";
const MANIFEST_STORAGE_KEY = "agent-native-desktop-download-manifest-v2";

export type DesktopReleaseChannel = "production" | "nightly";

function defaultReleaseChannel(): DesktopReleaseChannel {
  return isBetaDocsDeployment() ? "nightly" : "production";
}

interface Manifest {
  desktopLinkEmail?: boolean;
  stale?: boolean;
  version: string;
  tag: string;
  pub_date: string | null;
  assets: {
    name: string;
    url: string;
    size: number;
    kind: string;
    version?: string;
  }[];
}

function isManifestAsset(value: unknown): value is Manifest["assets"][number] {
  if (!value || typeof value !== "object") return false;
  const asset = value as Partial<Manifest["assets"][number]>;
  return (
    typeof asset.name === "string" &&
    typeof asset.url === "string" &&
    asset.url.startsWith("https://") &&
    typeof asset.size === "number" &&
    typeof asset.kind === "string" &&
    (asset.version === undefined || typeof asset.version === "string")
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

const RELEASES_URL =
  "https://github.com/BuilderIO/agent-native-desktop-releases/releases";

export function releasesPage(channel: DesktopReleaseChannel) {
  return channel === "nightly" ? RELEASES_URL : RELEASES_URL + "/latest";
}

function releaseBase(tag: string) {
  return RELEASES_URL + "/download/" + tag + "/";
}

function matchesChannel(manifest: Manifest, channel: DesktopReleaseChannel) {
  const tagPattern =
    channel === "nightly"
      ? /^v\d+\.\d+\.\d+-nightly[.+\w-]*$/
      : /^v\d+\.\d+\.\d+$/;
  return (
    tagPattern.test(manifest.tag) && manifest.tag === "v" + manifest.version
  );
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
    return matchesChannel(parsed, channel) &&
      parsed.assets.every((asset) => {
        if (!DOWNLOAD_OPTIONS.some((option) => option.kind === asset.kind)) {
          return true;
        }
        const version = asset.version ?? parsed.version;
        const tag = "v" + version;
        const base = releaseBase(tag);
        return (
          matchesChannel({ ...parsed, version, tag }, channel) &&
          asset.url.startsWith(base) &&
          decodeURIComponent(asset.url.slice(base.length)) === asset.name &&
          !/[\\/?#]/.test(asset.name)
        );
      })
      ? parsed
      : null;
  } catch {
    console.warn(
      "Unable to read the cached desktop release. Checking the live release instead.",
    );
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
    console.warn("Unable to cache the desktop release for offline use.");
  }
}

type DownloadAssetKind =
  | "windows-x64"
  | "windows-arm64"
  | "mac-arm64"
  | "mac-x64"
  | "linux-appimage-x64"
  | "linux-appimage-arm64";

const ASSET_ALIASES: Record<DownloadAssetKind, string> = {
  "windows-x64": "Agent-Native-x64.exe",
  "windows-arm64": "Agent-Native-arm64.exe",
  "mac-arm64": "Agent-Native-arm64.dmg",
  "mac-x64": "Agent-Native-x64.dmg",
  "linux-appimage-x64": "Agent-Native-x64.AppImage",
  "linux-appimage-arm64": "Agent-Native-arm64.AppImage",
};

function isWindowsInstaller(
  manifest: Manifest,
  asset: Manifest["assets"][number],
  channel: DesktopReleaseChannel,
) {
  // Desktop publishes Agent-Native-<version>-<arch>.exe and may also attach
  // an unversioned name to the same immutable GitHub release.
  const arch = asset.kind === "windows-arm64" ? "arm64" : "x64";
  const version = asset.version ?? manifest.version;
  const tag = "v" + version;
  return (
    asset.size > 0 &&
    matchesChannel(manifest, channel) &&
    matchesChannel({ ...manifest, version, tag }, channel) &&
    (asset.name === "Agent-Native-" + version + "-" + arch + ".exe" ||
      asset.name === "Agent-Native-" + arch + ".exe") &&
    asset.url === releaseBase(tag) + asset.name
  );
}

function pickAsset(
  manifest: Manifest | null,
  kind: DownloadAssetKind,
  channel: DesktopReleaseChannel,
) {
  if (!manifest) return null;
  // Always use a URL listed for this release tag, never the mutable
  // latest/download alias: a later release may drop an architecture (an
  // ARM-only release after a dual release), which would leave a cached
  // dual manifest offering an Intel alias that no longer exists.
  const aliasName = ASSET_ALIASES[kind];
  const assets = manifest.assets.filter(
    (a) =>
      a.kind === kind &&
      (!kind.startsWith("windows-") ||
        isWindowsInstaller(manifest, a, channel)),
  );
  return (
    assets.find((a) => a.name !== aliasName) ??
    assets.find((a) => a.name === aliasName) ??
    null
  );
}

export interface DownloadOption {
  kind: DownloadAssetKind;
  platform: "mac" | "linux" | "windows";
  asset: NonNullable<ReturnType<typeof pickAsset>>;
  primaryLabelKey: string;
  gridLabelKey: string;
  installHelpKey: string;
}

export function withInstallerVersion(label: string, option: DownloadOption) {
  return option.asset.version ? `${label} (${option.asset.version})` : label;
}

const DOWNLOAD_OPTIONS = [
  {
    kind: "windows-x64",
    platform: "windows",
    primaryLabelKey: "downloadPage.platforms.windows.primary",
    gridLabelKey: "downloadPage.platforms.linux.gridPrimary",
    installHelpKey: "downloadPage.installWindows",
  },
  {
    kind: "windows-arm64",
    platform: "windows",
    primaryLabelKey: "downloadPage.platforms.windows.primaryArm64",
    gridLabelKey: "downloadPage.platforms.linux.gridAlternative",
    installHelpKey: "downloadPage.installWindows",
  },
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

// Mac user agents can say Intel on either chip. Only use explicit client hints.
export function useMacInstaller() {
  const [kind, setKind] = useState<"mac-arm64" | "mac-x64">();
  useEffect(() => {
    if (!/Macintosh/.test(navigator.userAgent)) return;
    const hints = (
      navigator as Navigator & {
        userAgentData?: {
          getHighEntropyValues?: (
            keys: string[],
          ) => Promise<{ architecture?: string }>;
        };
      }
    ).userAgentData;
    async function detect() {
      try {
        const info = await hints?.getHighEntropyValues?.(["architecture"]);
        if (info?.architecture === "arm") setKind("mac-arm64");
        if (info?.architecture === "x86") setKind("mac-x64");
      } catch {
        // A browser may withhold this hint. Keep both installers accessible.
        setKind(undefined);
      }
    }
    void detect();
  }, []);
  return kind;
}

export function useDesktopRelease(ready: boolean) {
  const [channel, setChannel] = useState<DesktopReleaseChannel>(
    defaultReleaseChannel,
  );
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [manifestError, setManifestError] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [mountResolutionError, setMountResolutionError] = useState(false);
  const [manifestRequest, setManifestRequest] = useState(0);
  function changeChannel(next: DesktopReleaseChannel) {
    setChannel(next);
    setManifest(null);
    setManifestError(false);
    setManifestRequest(0);
  }
  useEffect(() => {
    setConfirmed(false);
    if (!ready) return;
    let cancelled = false;
    setManifest(null);
    setManifestError(false);
    setMountResolutionError(false);
    // The saved release can be old, so its links wait until the live one fails or is slow.
    function fallBack() {
      setManifest((current) => current ?? readCachedManifest(channel));
      setManifestError(true);
    }
    let manifestUrl: string;
    try {
      const latestJsonUrl = `${appBasePath()}${LATEST_JSON_PATH}`;
      manifestUrl =
        channel === "nightly"
          ? `${latestJsonUrl}?channel=nightly`
          : latestJsonUrl;
    } catch (error) {
      if (!(error instanceof WorkspaceAppMountResolutionError)) throw error;
      fallBack();
      setMountResolutionError(true);
      return () => {
        cancelled = true;
      };
    }

    // A late answer still replaces the saved release.
    const slow = setTimeout(fallBack, 8000);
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
          setConfirmed(json.stale !== true);
          setManifest(json);
          setManifestError(json.stale === true);
          writeCachedManifest(channel, json);
        }
      })
      .catch(() => {
        if (!cancelled) fallBack();
      })
      .finally(() => clearTimeout(slow));
    return () => {
      cancelled = true;
      clearTimeout(slow);
    };
  }, [channel, manifestRequest, ready]);

  const downloadOptions: DownloadOption[] = DOWNLOAD_OPTIONS.flatMap(
    (option) => {
      const asset = pickAsset(manifest, option.kind, channel);
      return asset ? [{ ...option, asset }] : [];
    },
  );
  function retry() {
    setManifestError(false);
    setManifestRequest((request) => request + 1);
  }
  return {
    channel,
    changeChannel,
    manifest,
    manifestError,
    mountResolutionError,
    downloadOptions,
    emailAvailable: confirmed
      ? manifest?.desktopLinkEmail === true
      : manifestError
        ? false
        : null,
    windowsAvailable:
      !ready || !confirmed || !manifest
        ? null
        : downloadOptions.some((option) => option.platform === "windows"),
    retry,
  };
}
