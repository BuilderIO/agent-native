import { createError } from "h3";

const RELEASES_URL_BASE =
  "https://api.github.com/repos/BuilderIO/agent-native-desktop-releases/releases";
const PER_PAGE = 100;
const MAX_RELEASE_PAGES = 10;
const CACHE_FRESH_MS = 5 * 60_000;

export const DESKTOP_RELEASE_CACHE_CONTROL =
  "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400";

export const DESKTOP_RELEASE_CACHE_HEADERS = {
  "cache-control": DESKTOP_RELEASE_CACHE_CONTROL,
  "cdn-cache-control": DESKTOP_RELEASE_CACHE_CONTROL,
  "netlify-cdn-cache-control":
    "public, durable, s-maxage=300, stale-while-revalidate=86400, stale-if-error=86400",
} as const;

const DESKTOP_UPDATE_METADATA = new Set([
  "latest-mac.yml",
  "latest.yml",
  "latest-linux.yml",
  "latest-linux-arm64.yml",
]);

interface GhAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

interface GhRelease {
  tag_name: string;
  name: string;
  published_at: string;
  draft: boolean;
  prerelease: boolean;
  assets: GhAsset[];
  body?: string;
}

export type DesktopAssetKind =
  | "mac-arm64"
  | "mac-x64"
  | "windows-x64"
  | "windows-arm64"
  | "linux-tar-x64"
  | "linux-tar-arm64"
  | "linux-appimage-x64"
  | "linux-appimage-arm64"
  | "linux-deb-x64"
  | "linux-deb-arm64"
  | "unknown";

export type DesktopReleaseChannel = "production" | "nightly";

export interface DesktopDownloadManifest {
  version: string;
  tag: string;
  pub_date: string | null;
  notes?: string;
  stale?: boolean;
  assets: {
    name: string;
    url: string;
    size: number;
    kind: DesktopAssetKind;
    version?: string;
  }[];
}

class UpstreamError extends Error {
  statusCode: number;

  constructor(status: number, message: string) {
    super(message);
    this.statusCode = status;
  }
}

function isAgentNativeAsset(name: string): boolean {
  const n = name.toLowerCase();
  return (
    n.startsWith("agent-native-") ||
    n.startsWith("agent-native nightly-") ||
    n.startsWith("agent native-") ||
    n.startsWith("agent native nightly-") ||
    n.startsWith("agent.native-")
  );
}

export function classifyDesktopAsset(name: string): DesktopAssetKind {
  if (!isAgentNativeAsset(name)) return "unknown";
  const n = name.toLowerCase();
  if (n.endsWith(".dmg")) {
    if (n.includes("arm64") || n.includes("aarch64")) return "mac-arm64";
    if (n.includes("x64") || n.includes("x86_64") || n.includes("amd64")) {
      return "mac-x64";
    }
  }
  if (n.endsWith(".exe")) {
    return n.includes("arm64") || n.includes("aarch64")
      ? "windows-arm64"
      : "windows-x64";
  }
  if (n.endsWith(".tar.xz")) {
    return n.includes("arm64") || n.includes("aarch64")
      ? "linux-tar-arm64"
      : "linux-tar-x64";
  }
  if (n.endsWith(".appimage")) {
    return n.includes("arm64") || n.includes("aarch64")
      ? "linux-appimage-arm64"
      : "linux-appimage-x64";
  }
  if (n.endsWith(".deb")) {
    return n.includes("arm64") || n.includes("aarch64")
      ? "linux-deb-arm64"
      : "linux-deb-x64";
  }
  return "unknown";
}

export function isDesktopUpdateMetadataAsset(name: string): boolean {
  return DESKTOP_UPDATE_METADATA.has(name);
}

export function isDesktopUpdaterAsset(name: string): boolean {
  const n = name.toLowerCase();
  const archiveName = n.replace(/\.blockmap$/, "");
  if (archiveName.endsWith(".zip")) {
    return (
      isAgentNativeAsset(name) &&
      /-(?:arm64|x64|universal|mac)\.zip$/.test(archiveName)
    );
  }

  return (
    classifyDesktopAsset(name) !== "unknown" ||
    isDesktopUpdateMetadataAsset(name) ||
    (isAgentNativeAsset(name) && n.endsWith(".blockmap"))
  );
}

async function fetchPage(page: number): Promise<GhRelease[]> {
  const res = await fetch(
    `${RELEASES_URL_BASE}?per_page=${PER_PAGE}&page=${page}`,
    {
      headers: {
        accept: "application/vnd.github+json",
        "user-agent": "agent-native-docs-download-page",
      },
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!res.ok) {
    throw new UpstreamError(
      res.status,
      `Upstream releases fetch failed (${res.status})`,
    );
  }
  return (await res.json()) as GhRelease[];
}

function hasDesktopAssets(release: GhRelease): boolean {
  return release.assets.some(
    (asset) => classifyDesktopAsset(asset.name) !== "unknown",
  );
}

function belongsToChannel(
  release: GhRelease,
  channel: DesktopReleaseChannel,
): boolean {
  if (release.draft || !hasDesktopAssets(release)) return false;

  const tag = release.tag_name;
  if (channel === "production") {
    return !release.prerelease && /^v\d+\.\d+\.\d+$/.test(tag);
  }

  return (
    (release.prerelease || /-nightly(?:[.+-]|$)/i.test(tag)) &&
    /^v\d+\.\d+\.\d+-nightly(?:[.+-]|$)/i.test(tag)
  );
}

// Releases go public with the Apple silicon installer first. These follow later,
// or never if their build fails.
const LATER_INSTALLERS = [
  "mac-x64",
  "windows-x64",
  "linux-appimage-x64",
  "linux-appimage-arm64",
] as const satisfies DesktopAssetKind[];

function hasInstaller(release: GhRelease, kind: DesktopAssetKind): boolean {
  return release.assets.some(
    (asset) => classifyDesktopAsset(asset.name) === kind,
  );
}

async function findLatestDesktopReleases(
  channel: DesktopReleaseChannel,
): Promise<{
  latest: GhRelease;
  newestWith: Map<DesktopAssetKind, GhRelease>;
} | null> {
  let best: GhRelease | null = null;
  const newestWith = new Map<DesktopAssetKind, GhRelease>();
  const isNewer = (release: GhRelease, current: GhRelease | null | undefined) =>
    !current ||
    new Date(release.published_at).getTime() >
      new Date(current.published_at).getTime();
  for (let page = 1; page <= MAX_RELEASE_PAGES; page++) {
    const batch = await fetchPage(page);
    if (batch.length === 0) break;
    for (const release of batch) {
      if (!belongsToChannel(release, channel)) continue;
      if (isNewer(release, best)) best = release;
      for (const kind of LATER_INSTALLERS) {
        if (
          hasInstaller(release, kind) &&
          isNewer(release, newestWith.get(kind))
        ) {
          newestWith.set(kind, release);
        }
      }
    }
    if (best) return { latest: best, newestWith };
    if (batch.length < PER_PAGE) break;
  }
  return null;
}

// The updater endpoint serves only the legacy com.agentnative.desktop app.
// Current Agent-Native builds (com.agentnative.app) read their GitHub feed directly. Their
// bundle cannot satisfy a legacy client's code requirement, so a legacy client is told
// there is no update instead of being redirected to a download that can never install.
const LEGACY_NO_UPDATE_VERSION = "0.0.1";
const EMPTY_SHA512 =
  "z4PhNX7vuL3xVChQ1m2AB9Yg5AULVxXcg/SpIdNs6c5H0NE8XYXysP+DGNKHfuwvY7kxvUdBeoGlODJ6+SfaPg==";

export function legacyNoUpdateManifest(): string {
  const file = `Agent-Native-${LEGACY_NO_UPDATE_VERSION}-arm64.zip`;
  return [
    `version: ${LEGACY_NO_UPDATE_VERSION}`,
    "files:",
    `  - url: ${file}`,
    `    sha512: ${EMPTY_SHA512}`,
    "    size: 0",
    `path: ${file}`,
    `sha512: ${EMPTY_SHA512}`,
    "releaseDate: '2020-01-01T00:00:00.000Z'",
    "",
  ].join("\n");
}

async function buildManifest(
  channel: DesktopReleaseChannel,
): Promise<DesktopDownloadManifest> {
  const found = await findLatestDesktopReleases(channel);
  if (!found) {
    throw createError({
      statusCode: 404,
      statusMessage: "No published desktop release found",
    });
  }

  const { latest, newestWith } = found;
  const describe = (asset: GhAsset) => ({
    name: asset.name,
    url: asset.browser_download_url,
    size: asset.size,
    kind: classifyDesktopAsset(asset.name),
  });
  const olderInstallers = LATER_INSTALLERS.flatMap((kind) => {
    const release = newestWith.get(kind);
    if (!release || release === latest) return [];
    return release.assets
      .map(describe)
      .filter((asset) => asset.kind === kind)
      .map((asset) => ({
        ...asset,
        version: release.tag_name.replace(/^v/, ""),
      }));
  });

  return {
    version: latest.tag_name.replace(/^v/, ""),
    tag: latest.tag_name,
    pub_date: latest.published_at,
    notes: latest.body,
    assets: [...latest.assets.map(describe), ...olderInstallers],
  };
}

function refreshDesktopDownloadManifest(
  channel: DesktopReleaseChannel,
): Promise<DesktopDownloadManifest> {
  const pending = inFlight.get(channel);
  if (pending) return pending;
  const request = (async () => {
    const data = await buildManifest(channel);
    cache.set(channel, { data, ts: Date.now() });
    return data;
  })();
  inFlight.set(
    channel,
    request.finally(() => {
      inFlight.delete(channel);
    }),
  );
  return inFlight.get(channel)!;
}

const cache = new Map<
  DesktopReleaseChannel,
  { data: DesktopDownloadManifest; ts: number }
>();
const inFlight = new Map<
  DesktopReleaseChannel,
  Promise<DesktopDownloadManifest>
>();

export async function getDesktopDownloadManifest(
  channel: DesktopReleaseChannel = "production",
): Promise<DesktopDownloadManifest> {
  const now = Date.now();
  const cached = cache.get(channel);
  if (cached) {
    if (now - cached.ts >= CACHE_FRESH_MS) {
      void refreshDesktopDownloadManifest(channel).catch(() => undefined);
      return { ...cached.data, stale: true };
    }
    return cached.data;
  }
  return refreshDesktopDownloadManifest(channel);
}

export function getDesktopReleaseError(error: unknown): {
  statusCode: number;
  statusMessage: string;
} {
  const e = error as {
    statusCode?: number;
    statusMessage?: string;
    message?: string;
  };
  return {
    statusCode: typeof e.statusCode === "number" ? e.statusCode : 502,
    statusMessage:
      e.statusMessage ?? e.message ?? "Upstream releases fetch failed",
  };
}

export function resetDesktopDownloadManifestCacheForTests(): void {
  cache.clear();
  inFlight.clear();
}
