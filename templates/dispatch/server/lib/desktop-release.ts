const RELEASES_URL =
  "https://api.github.com/repos/BuilderIO/agent-native-desktop-releases/releases/latest";
const CACHE_TTL_MS = 5 * 60_000;
const CACHE_RETRY_BACKOFF_MS = 60_000;

export const DESKTOP_RELEASE_CACHE_HEADERS = {
  "cache-control":
    "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400",
  "cdn-cache-control":
    "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400",
  "netlify-cdn-cache-control":
    "public, durable, s-maxage=300, stale-while-revalidate=86400, stale-if-error=86400",
} as const;

export type DesktopAssetKind =
  | "mac-universal"
  | "mac-arm64"
  | "mac-x64"
  | "windows-exe"
  | "linux-appimage"
  | "linux-deb"
  | "linux-rpm"
  | "unknown";

export interface DesktopRelease {
  version: string;
  tag: string;
  pub_date: string | null;
  assets: {
    name: string;
    url: string;
    size: number;
    kind: Exclude<DesktopAssetKind, "unknown">;
  }[];
}

interface GhRelease {
  tag_name: string;
  published_at: string | null;
  draft: boolean;
  prerelease: boolean;
  assets: { name: string; browser_download_url: string; size: number }[];
}

export class DesktopReleaseError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function classifyDesktopAsset(name: string): DesktopAssetKind {
  const n = name.toLowerCase();
  if (n.endsWith(".dmg")) {
    if (n.includes("universal")) return "mac-universal";
    if (n.includes("arm64") || n.includes("aarch64")) return "mac-arm64";
    if (n.includes("x64") || n.includes("x86_64")) return "mac-x64";
    return "mac-universal";
  }
  if (n.endsWith(".exe")) return "windows-exe";
  if (n.endsWith(".appimage")) return "linux-appimage";
  if (n.endsWith(".deb")) return "linux-deb";
  if (n.endsWith(".rpm")) return "linux-rpm";
  return "unknown";
}

async function buildRelease(): Promise<DesktopRelease> {
  const res = await fetch(RELEASES_URL, {
    headers: {
      accept: "application/vnd.github+json",
      "user-agent": "agent-native-dispatch-download-page",
    },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new DesktopReleaseError(
      502,
      `Upstream release fetch failed (${res.status})`,
    );
  }
  const release = (await res.json()) as GhRelease;
  const assets: DesktopRelease["assets"] = [];
  for (const asset of release.assets) {
    const kind = classifyDesktopAsset(asset.name);
    if (kind === "unknown") continue;
    assets.push({
      name: asset.name,
      url: asset.browser_download_url,
      size: asset.size,
      kind,
    });
  }
  if (release.draft || release.prerelease || assets.length === 0) {
    throw new DesktopReleaseError(
      404,
      "No published desktop release with installers found",
    );
  }
  return {
    version: release.tag_name.replace(/^v/, ""),
    tag: release.tag_name,
    pub_date: release.published_at,
    assets,
  };
}

let cache: { data: DesktopRelease; ts: number } | null = null;
let inFlight: Promise<DesktopRelease> | null = null;
let retryAfter = 0;

function refresh(): Promise<DesktopRelease> {
  if (inFlight) return inFlight;
  const request = buildRelease()
    .then((data) => {
      cache = { data, ts: Date.now() };
      retryAfter = 0;
      return data;
    })
    .catch((error: unknown) => {
      retryAfter = Date.now() + CACHE_RETRY_BACKOFF_MS;
      throw error;
    })
    .finally(() => {
      inFlight = null;
    });
  inFlight = request;
  return request;
}

export async function getDesktopRelease(
  waitUntil?: (promise: Promise<unknown>) => void,
): Promise<DesktopRelease> {
  if (!cache) return refresh();
  if (Date.now() - cache.ts >= CACHE_TTL_MS && Date.now() >= retryAfter) {
    const background = refresh().catch(() => undefined);
    waitUntil?.(background);
  }
  return cache.data;
}

export function resetDesktopReleaseCache(): void {
  cache = null;
  inFlight = null;
  retryAfter = 0;
}
