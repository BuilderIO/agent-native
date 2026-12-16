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
  assets: {
    name: string;
    url: string;
    size: number;
    kind: DesktopAssetKind;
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

async function findLatestDesktopRelease(
  channel: DesktopReleaseChannel,
): Promise<GhRelease | null> {
  let best: GhRelease | null = null;
  for (let page = 1; page <= MAX_RELEASE_PAGES; page++) {
    const batch = await fetchPage(page);
    if (batch.length === 0) break;
    for (const release of batch) {
      if (!belongsToChannel(release, channel)) continue;
      if (
        !best ||
        new Date(release.published_at).getTime() >
          new Date(best.published_at).getTime()
      ) {
        best = release;
      }
    }
    if (best) return best;
    if (batch.length < PER_PAGE) break;
  }
  return best;
}

export function parsePinnedDesktopReleaseTag(
  assetName: string,
  channel: DesktopReleaseChannel,
): string | null {
  const match =
    channel === "nightly"
      ? /(\d+\.\d+\.\d+-nightly(?:[.+-][A-Za-z0-9.-]+)?)/i.exec(assetName)
      : /(\d+\.\d+\.\d+)-/.exec(assetName);
  const version = match?.[1];
  return version ? `v${version}` : null;
}

const pinnedReleaseCache = new Map<string, GhRelease>();

async function fetchReleaseByTag(tag: string): Promise<GhRelease | null> {
  const cached = pinnedReleaseCache.get(tag);
  if (cached) return cached;
  const res = await fetch(
    `${RELEASES_URL_BASE}/tags/${encodeURIComponent(tag)}`,
    {
      headers: {
        accept: "application/vnd.github+json",
        "user-agent": "agent-native-docs-download-page",
      },
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new UpstreamError(
      res.status,
      `Upstream release fetch failed (${res.status})`,
    );
  }
  const release = (await res.json()) as GhRelease;
  pinnedReleaseCache.set(tag, release);
  return release;
}

export async function resolveDesktopUpdaterAssetUrl(
  channel: DesktopReleaseChannel,
  assetName: string,
  legacyName?: string,
): Promise<string | null> {
  const manifest = await getDesktopDownloadManifest(channel);
  const current =
    manifest.assets.find((item) => item.name === assetName) ??
    (legacyName
      ? manifest.assets.find((item) => item.name === legacyName)
      : undefined);
  if (current) return current.url;

  // The asset may be pinned to an older release than the latest manifest
  // (an updater still referencing the release it was built from). Resolve
  // that exact tagged release instead of 404ing, but only on an exact
  // asset-name match in a release that belongs to this channel, so a
  // missing architecture is never substituted with another one.
  if (!isAgentNativeAsset(assetName)) return null;
  const tag =
    parsePinnedDesktopReleaseTag(assetName, channel) ??
    (legacyName ? parsePinnedDesktopReleaseTag(legacyName, channel) : null);
  if (!tag) return null;
  const release = await fetchReleaseByTag(tag);
  if (!release || !belongsToChannel(release, channel)) return null;
  const pinned =
    release.assets.find((item) => item.name === assetName) ??
    (legacyName
      ? release.assets.find((item) => item.name === legacyName)
      : undefined);
  return pinned?.browser_download_url ?? null;
}

async function buildManifest(
  channel: DesktopReleaseChannel,
): Promise<DesktopDownloadManifest> {
  const latest = await findLatestDesktopRelease(channel);
  if (!latest) {
    throw createError({
      statusCode: 404,
      statusMessage: "No published desktop release found",
    });
  }

  return {
    version: latest.tag_name.replace(/^v/, ""),
    tag: latest.tag_name,
    pub_date: latest.published_at,
    notes: latest.body,
    assets: latest.assets.map((asset) => ({
      name: asset.name,
      url: asset.browser_download_url,
      size: asset.size,
      kind: classifyDesktopAsset(asset.name),
    })),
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
  pinnedReleaseCache.clear();
}
