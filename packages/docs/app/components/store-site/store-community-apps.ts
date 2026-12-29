import { useCallback, useEffect, useState } from "react";

import type { ReportResult } from "./store-community-mods";

/**
 * Community app listings from the Labs directory
 * (GET /dispatch/_agent-native/community-apps -> {apps}).
 *
 * The feed is external and untrusted: every field is validated, assets
 * (icon and tiles) may be absent or base64 PNG data URLs, and featuring
 * is accepted only from the trusted top-level `featured: true` directory
 * field. Recipes are never executed on the website.
 * A failed fetch is an error state, never placeholder listings.
 */

export interface CommunityAppListing {
  /** Directory listing id, sent with revision when reporting. */
  id: string;
  /** URL-safe slug under /apps/store/, guaranteed not to collide with official apps. */
  slug: string;
  /** Canonical "owner/repo" GitHub repository. */
  repo: string;
  /** Explicit GitHub repository owner derived strictly from `repo`. */
  owner: string;
  /** GitHub profile URL for `owner`. */
  ownerUrl: string;
  /** 40-character lowercase hex Git commit SHA. */
  revision: string;
  /** Pinned GitHub tree URL for this exact commit. */
  sourceUrl: string;
  /** Listing name. */
  name: string;
  /** Listing description (may be empty). */
  description: string;
  /** Optional validated PNG data URL for the app icon. */
  icon?: string | undefined;
  /** Optional validated PNG data URLs for preview tiles, at most two. */
  tiles: string[];
  /** Optional build/install recipe text (never executed on the website). */
  recipe?: string | undefined;
  /** GitHub star count snapshot from the directory. */
  stars: number;
  /** Curated for Discover only when the trusted directory field is strictly true. */
  featured: boolean;
}

export type CommunityAppsFeed =
  | { status: "ready"; apps: CommunityAppListing[] }
  | { status: "error" };

export type CommunityAppsState =
  | { status: "loading"; apps: CommunityAppListing[]; retry: () => void }
  | { status: "ready"; apps: CommunityAppListing[]; retry: () => void }
  | { status: "error"; apps: CommunityAppListing[]; retry: () => void };

const defaultBase =
  "https://labs.agent-native.com/dispatch/_agent-native/community-apps";

const repoPattern =
  /^([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9._-]{1,100})$/;
const shaPattern = /^[0-9a-f]{40}$/i;
const pngPrefix = "data:image/png;base64,";
const base64Pattern =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
// 512 KiB PNG in base64 is ~700 KB plus prefix.
const maxPngDataUrlLength = 750_000;
const maxRecipeLength = 16_384;

function hasControlChars(value: string, allowNewlines: boolean): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 0x7f) return true;
    if (code < 0x20) {
      if (allowNewlines && (code === 0x09 || code === 0x0a || code === 0x0d)) {
        continue;
      }
      return true;
    }
  }
  return false;
}

const communitySlugPrefix = "community-";
const communitySlugPattern = /^community-[a-z0-9][a-z0-9-]*$/;

export function isCommunityAppSlug(slug: string): boolean {
  return communitySlugPattern.test(slug);
}

export function communityAppsBase(): string {
  const configured = (
    import.meta.env.VITE_COMMUNITY_APPS_URL as string | undefined
  )?.trim();
  return (configured || defaultBase).replace(/\/+$/, "");
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function plainText(
  value: unknown,
  max: number,
  allowNewlines = false,
): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return undefined;
  if (hasControlChars(trimmed, allowNewlines)) return undefined;
  return trimmed;
}

function pngDataUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed.startsWith(pngPrefix) || trimmed.length > maxPngDataUrlLength) {
    return undefined;
  }
  const payload = trimmed.slice(pngPrefix.length);
  if (!payload || !base64Pattern.test(payload)) return undefined;
  return trimmed;
}

function slugFrom(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalizeItem(raw: unknown): CommunityAppListing | undefined {
  const item = record(raw);
  if (!item) return undefined;
  const id = plainText(item.id, 200);
  const repo = plainText(item.repo, 160);
  const revisionRaw = plainText(item.revision, 64);
  const name = plainText(item.name, 120);
  if (!id || !repo || !revisionRaw || !name) return undefined;

  const repoMatch = repoPattern.exec(repo);
  const owner = repoMatch?.[1];
  const repoName = repoMatch?.[2];
  if (
    !owner ||
    !repoName ||
    repoName === "." ||
    repoName === ".." ||
    repo.endsWith(".git")
  ) {
    return undefined;
  }
  if (!shaPattern.test(revisionRaw)) return undefined;
  const revision = revisionRaw.toLowerCase();

  let description = "";
  if (item.description !== undefined && item.description !== null) {
    if (typeof item.description !== "string") return undefined;
    const trimmed = item.description.trim();
    if (trimmed.length > 600 || hasControlChars(trimmed, true)) {
      return undefined;
    }
    description = trimmed;
  }

  const icon = pngDataUrl(item.icon);
  const tiles = Array.isArray(item.tiles)
    ? item.tiles
        .flatMap((tile) => {
          const valid = pngDataUrl(tile);
          return valid ? [valid] : [];
        })
        .slice(0, 2)
    : [];

  let recipe: string | undefined;
  if (typeof item.recipe === "string") {
    const trimmed = item.recipe.trim();
    if (
      trimmed &&
      trimmed.length <= maxRecipeLength &&
      !trimmed.includes("\u0000")
    ) {
      recipe = trimmed;
    }
  }

  const stars =
    typeof item.stars === "number" &&
    Number.isSafeInteger(item.stars) &&
    item.stars >= 0
      ? item.stars
      : 0;

  const baseSlug = slugFrom(repo.replace("/", "-")) || slugFrom(id);
  if (!baseSlug) return undefined;
  const slug = communitySlugPrefix + baseSlug;

  return {
    id,
    slug,
    repo,
    owner,
    ownerUrl: `https://github.com/${owner}`,
    revision,
    sourceUrl: `https://github.com/${repo}/tree/${revision}`,
    name,
    description,
    icon,
    tiles,
    recipe,
    stars,
    featured: item.featured === true,
  };
}

/** Normalizes a GET {apps} payload. Invalid items are dropped, never repaired into listings. */
export function parseCommunityApps(payload: unknown): CommunityAppListing[] {
  const body = record(payload);
  const list = Array.isArray(body?.apps) ? body.apps : undefined;
  if (!list) return [];
  const seen = new Set<string>();
  const parsed: CommunityAppListing[] = [];
  for (const raw of list) {
    const app = normalizeItem(raw);
    if (!app) continue;
    let slug = app.slug;
    if (seen.has(slug)) {
      const suffix = slugFrom(app.id).slice(0, 16) || "2";
      slug = `${app.slug}-${suffix}`;
      if (seen.has(slug)) {
        let index = 2;
        while (seen.has(`${app.slug}-${index}`)) {
          index += 1;
        }
        slug = `${app.slug}-${index}`;
      }
    }
    seen.add(slug);
    parsed.push(slug === app.slug ? app : { ...app, slug });
  }
  return parsed;
}

/** CLI command to install a pinned community app revision locally. Never executed on the website. */
export function communityAppInstallCommand(
  app: Pick<CommunityAppListing, "repo" | "revision">,
): string {
  return `npx an-mod app ${app.repo}@${app.revision}`;
}

export function communityAppPath(
  app: Pick<CommunityAppListing, "slug">,
): string {
  return "/apps/store/" + app.slug + "/";
}

let feedCache: Promise<CommunityAppsFeed> | undefined;

export function resetCommunityAppsCache() {
  feedCache = undefined;
}

export function loadCommunityApps(force = false): Promise<CommunityAppsFeed> {
  if (feedCache && !force) return feedCache;
  feedCache = (async (): Promise<CommunityAppsFeed> => {
    try {
      const response = await fetch(communityAppsBase(), {
        headers: { Accept: "application/json" },
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) return { status: "error" };
      const payload: unknown = await response.json();
      const body = record(payload);
      if (!Array.isArray(body?.apps)) return { status: "error" };
      return { status: "ready", apps: parseCommunityApps(payload) };
    } catch {
      return { status: "error" };
    }
  })();
  return feedCache;
}

export function useCommunityApps(): CommunityAppsState {
  const [state, setState] = useState<CommunityAppsFeed>({ status: "error" });
  const [started, setStarted] = useState(false);
  const retry = useCallback(() => {
    setStarted(false);
    void loadCommunityApps(true).then((feed) => {
      setState(feed);
      setStarted(true);
    });
  }, []);
  useEffect(() => {
    let live = true;
    void loadCommunityApps().then((feed) => {
      if (!live) return;
      setState(feed);
      setStarted(true);
    });
    return () => {
      live = false;
    };
  }, []);
  if (!started) return { status: "loading", apps: [], retry };
  if (state.status === "error") return { status: "error", apps: [], retry };
  return { status: "ready", apps: state.apps, retry };
}

/** Sends only {id, revision, reason}. No account, token, or browser state is attached. */
export async function reportCommunityApp(input: {
  id: string;
  revision: string;
  reason: string;
}): Promise<ReportResult> {
  const id = input.id.trim();
  const revision = input.revision.trim();
  const reason = input.reason.trim();
  if (
    !id ||
    !shaPattern.test(revision) ||
    reason.length < 3 ||
    reason.length > 500
  ) {
    return "error";
  }
  try {
    const response = await fetch(communityAppsBase() + "/report", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ id, revision: revision.toLowerCase(), reason }),
    });
    if (response.ok) return "ok";
    return response.status === 429 ? "limit" : "error";
  } catch {
    return "error";
  }
}
