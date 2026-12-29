import { useCallback, useEffect, useState } from "react";

import { hostIdsForRepo } from "./store-mod-hosts";

/**
 * Community mod listings from the Labs review service
 * (GET /dispatch/_agent-native/community-mod-review -> {mods}).
 *
 * Each item nests the submitted package and listing: {id, mod, listing,
 * repo, revision, checks, installable}. The feed is external and
 * untrusted: every field is normalized, and anything without passed basic
 * checks or without a supported host never reaches discovery, search, or
 * an install action. The server marks every listed revision
 * installable:false until a combination is proven, and this reader keeps
 * that gate closed unless a future response explicitly opens it.
 * A failed fetch is an error state, never placeholder listings.
 */

export type CheckStatus =
  | "passed"
  | "failed"
  | "pending"
  | "not_run"
  | "unchecked";

export interface CommunityMod {
  /** Review id, used for reports. */
  id: string;
  /** URL-safe slug under /apps/mods/. */
  slug: string;
  /**
   * The host this mod runs in: an official app id such as "t3", or the
   * "owner/repo" of its validated target when no official host owns that
   * repository. An id never contains "/", so the two cannot collide.
   */
  app: string;
  /** The validated mod.target repo, the app this mod changes. Not `repo`. */
  target?: { repo: string } | undefined;
  /** Listing title. */
  name: string;
  summary: string;
  tags: string[];
  /** Repository owner, using the author’s casing when it matches. */
  creator: string;
  creatorUrl?: string | undefined;
  /** "owner/name" GitHub repository of the mod's author holding this revision. */
  repo: string;
  /** Git revision (shared ownership / report key with id). */
  revision: string;
  /** Canonical package path in the repo, exactly "mods/<slug>" when bound. */
  path?: string | undefined;
  /** github.com/<repo>/tree/<revision>[/<path>] for this exact revision. */
  sourceUrl?: string | undefined;
  baseRevision: string;
  instructions: string;
  patchUrl?: string | undefined;
  /** Curated for Discover. Featuring is separate from passing checks. */
  featured: boolean;
  checks: { basic: CheckStatus; aiScan: CheckStatus };
  blocked: boolean;
  revoked: boolean;
  /** Only an explicit true from the server opens an install action. */
  installable: boolean;
  homepage?: string | undefined;
  /** Validated PNG data URLs from the listing, at most two. */
  screenshots: string[];
  /** Listing icon name (extras.icon) when it is not a URL. */
  iconName?: string | undefined;
  icon?: string | undefined;
  /** Declared host capabilities, shown before install. Never inferred. */
  access: string[];
}

export type CommunityFeed =
  | { status: "ready"; mods: CommunityMod[] }
  | { status: "error" };

const defaultBase =
  "https://labs.agent-native.com/dispatch/_agent-native/community-mod-review";

/**
 * Discover curation lives here, not in the feed: a checked listing is
 * searchable and browsable under Community, but only ids in this set are featured. Empty until the
 * first proven combinations are picked.
 */
export const featuredCommunityIds: ReadonlySet<string> = new Set([]);

export function communityModsBase(): string {
  const configured = (
    import.meta.env.VITE_COMMUNITY_MODS_URL as string | undefined
  )?.trim();
  return (configured || defaultBase).replace(/\/+$/, "");
}

function text(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : undefined;
}

function httpsUrl(value: unknown): string | undefined {
  const url = text(value, 500);
  if (!url) return undefined;
  try {
    return new URL(url).protocol === "https:" ? url : undefined;
  } catch {
    // coercion-ok: an unparsable URL is absent (undefined), never a usable https URL
    return undefined;
  }
}

function assetUrl(value: unknown): string | undefined {
  const url = text(value, 500);
  if (!url) return undefined;
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  return httpsUrl(url);
}

function pngDataUrl(value: unknown): string | undefined {
  const url = text(value, 400_000);
  return url?.startsWith("data:image/png;base64,") ? url : undefined;
}

function checkStatus(value: unknown): CheckStatus {
  if (typeof value === "boolean") return value ? "passed" : "failed";
  if (typeof value !== "string") return "unchecked";
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (
    ["passed", "pass", "ok", "complete", "completed", "success"].includes(
      normalized,
    )
  )
    return "passed";
  if (["failed", "fail", "blocked", "error"].includes(normalized))
    return "failed";
  if (["pending", "scheduled", "queued", "running"].includes(normalized))
    return "pending";
  if (["not_run", "none", "no_scan", "skipped", "na"].includes(normalized))
    return "not_run";
  return "unchecked";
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

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function stringList(
  value: unknown,
  maxItems: number,
  maxLength: number,
): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of value) {
    const label = text(entry, maxLength);
    if (!label || seen.has(label)) continue;
    seen.add(label);
    out.push(label);
    if (out.length >= maxItems) break;
  }
  return out;
}

const repoPattern = /^[A-Za-z0-9-]+\/(?!\.{1,2}$)[A-Za-z0-9_.-]+$/;

/** Only the whole-repo target {repo, subdir: "."} counts. Anything else is no target. */
function targetOf(value: unknown): { repo: string } | undefined {
  const target = record(value);
  const repo = text(target?.repo, 200);
  if (!target || target.subdir !== "." || !repo || !repoPattern.test(repo))
    return undefined;
  return { repo };
}

/** Whether the mod targets a GitHub app that has no official host in the Store. */
export function isRepoHostMod(mod: Pick<CommunityMod, "app" | "target">) {
  return (
    !!mod.target && mod.app.toLowerCase() === mod.target.repo.toLowerCase()
  );
}

/**
 * The command that installs a repository-hosted mod. Known hosts keep the
 * source-link command.
 */
export function communityInstallCommand(
  mod: Pick<CommunityMod, "app" | "target" | "path" | "sourceUrl">,
  plan = false,
): string {
  if (!mod.path || !mod.sourceUrl) return "";
  return (
    "npx an-mod@latest " +
    (isRepoHostMod(mod) && mod.target
      ? mod.target.repo + " " + mod.sourceUrl
      : "add " + mod.sourceUrl) +
    (plan ? " --plan" : "")
  );
}

function normalizeItem(raw: unknown): CommunityMod | undefined {
  const item = record(raw);
  if (!item) return undefined;
  const id = text(item.id, 200);
  const pkg = record(item.mod);
  const listing = record(item.listing);
  if (!id || !pkg || !listing) return undefined;
  const target = targetOf(pkg.target);
  const declared = text(pkg.app, 80);
  // A target decides the host. A package that names an official app but
  // targets another repository must not borrow that app's name or page.
  const official = target ? hostIdsForRepo(target.repo) : [];
  const app = target
    ? declared && official.includes(declared)
      ? declared
      : ((official.length === 1 ? official[0] : undefined) ?? target.repo)
    : declared;
  const name = text(listing.title, 200);
  const summary = text(listing.summary, 600);
  const repo = text(item.repo, 200);
  if (!app || !name || !summary || !repo) return undefined;
  if (!repoPattern.test(repo)) return undefined;
  const owner = repo.split("/")[0] ?? "";
  const author = text(pkg.author, 120);
  const creator =
    author?.toLowerCase() === owner.toLowerCase() ? author : owner;
  if (!creator) return undefined;
  const checks = record(item.checks);
  if (!checks) return undefined;
  const basic = checkStatus(checks.basic);
  const aiScan = checkStatus(checks.aiScan);
  const extras = record(listing.extras);
  const iconValue = text(extras?.icon, 500);
  const compatibility = record(pkg.compatibility);
  const path = text(item.path, 100);
  const validPath =
    path && /^mods\/[a-z0-9][a-z0-9-]{0,79}$/.test(path) ? path : undefined;
  const slug =
    slugFrom(validPath?.slice("mods/".length) ?? "") ||
    slugFrom(text(pkg.id, 200) ?? name) ||
    slugFrom(id);
  if (!slug) return undefined;
  const revision = text(item.revision, 120) ?? "";
  const sourceUrl = /^[a-f0-9]{40}$/i.test(revision)
    ? `https://github.com/${repo}/tree/${revision}${validPath ? "/" + validPath : ""}`
    : undefined;
  return {
    id,
    slug,
    app,
    target,
    name,
    summary,
    tags: stringList(listing.tags, 8, 32),
    creator,
    creatorUrl: /^[A-Za-z0-9-]+$/.test(owner)
      ? `https://github.com/${owner}`
      : undefined,
    repo,
    revision,
    path: validPath,
    sourceUrl,
    baseRevision: text(pkg.base, 120) ?? "",
    patchUrl:
      sourceUrl &&
      (!path || validPath) &&
      basic === "passed" &&
      aiScan !== "failed" &&
      !item.blocked &&
      !item.revoked &&
      item.status !== "revoked"
        ? `https://raw.githubusercontent.com/${repo}/${revision}/${validPath ? validPath + "/changes.patch" : "change.patch"}`
        : undefined,
    instructions: text(pkg.instructions, 4000) ?? "",
    featured: featuredCommunityIds.has(id),
    checks: { basic, aiScan },
    blocked: item.blocked === true || basic === "failed",
    revoked: item.revoked === true || item.status === "revoked",
    installable: item.installable === true,
    homepage: httpsUrl(extras?.homepage),
    screenshots: Array.isArray(listing.screenshots)
      ? listing.screenshots
          .flatMap((shot) => {
            const url = pngDataUrl(shot);
            return url ? [url] : [];
          })
          .slice(0, 2)
      : [],
    iconName:
      iconValue &&
      iconValue.length <= 16 &&
      /^\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D]*$/u.test(
        iconValue,
      )
        ? iconValue
        : undefined,
    icon: assetUrl(iconValue),
    access: stringList(compatibility?.capabilities, 8, 60),
  };
}

/** Normalizes a GET {mods} payload. Invalid items are dropped, never repaired into listings. */
export function parseCommunityMods(payload: unknown): CommunityMod[] {
  const body = record(payload);
  const list = Array.isArray(body?.mods) ? body.mods : undefined;
  if (!list) return [];
  const seen = new Set<string>();
  const mods: CommunityMod[] = [];
  const casing = new Map<string, string>();
  for (const raw of list) {
    let mod = normalizeItem(raw);
    if (!mod) continue;
    if (mod.target && isRepoHostMod(mod)) {
      // One group per repository, however a package spells its owner.
      const key = mod.target.repo.toLowerCase();
      const repo = casing.get(key) ?? mod.target.repo;
      casing.set(key, repo);
      mod = { ...mod, app: repo, target: { repo } };
    }
    let slug = mod.slug;
    if (seen.has(slug)) {
      const suffix = slugFrom(mod.id).slice(0, 24);
      slug = suffix ? `${mod.slug}-${suffix}` : `${mod.slug}-2`;
      if (seen.has(slug)) continue;
    }
    seen.add(slug);
    mods.push(slug === mod.slug ? mod : { ...mod, slug });
  }
  return mods;
}

export function isListableCommunityMod(
  mod: CommunityMod,
  isSupportedHost: (appId: string) => boolean,
): boolean {
  return (
    !mod.blocked &&
    !mod.revoked &&
    mod.checks.basic === "passed" &&
    mod.checks.aiScan !== "failed" &&
    !!mod.slug &&
    !!mod.creator &&
    !!mod.revision &&
    (isRepoHostMod(mod) || isSupportedHost(mod.app))
  );
}

export function listableCommunityMods(
  mods: readonly CommunityMod[],
  isSupportedHost: (appId: string) => boolean,
): CommunityMod[] {
  return mods.filter((mod) => isListableCommunityMod(mod, isSupportedHost));
}

/** Install stays closed unless the server explicitly marks this revision supported. */
export function isInstallableCommunityMod(
  mod: CommunityMod,
  isSupportedHost: (appId: string) => boolean,
): boolean {
  return mod.installable && isListableCommunityMod(mod, isSupportedHost);
}

let feedCache: Promise<CommunityFeed> | undefined;

export function loadCommunityMods(force = false): Promise<CommunityFeed> {
  if (feedCache && !force) return feedCache;
  feedCache = (async (): Promise<CommunityFeed> => {
    try {
      const response = await fetch(communityModsBase() + "?view=catalog", {
        headers: { Accept: "application/json" },
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) return { status: "error" };
      const payload: unknown = await response.json();
      return { status: "ready", mods: parseCommunityMods(payload) };
    } catch {
      return { status: "error" };
    }
  })();
  return feedCache;
}

export type CommunityModsState =
  | { status: "loading"; mods: CommunityMod[]; retry: () => void }
  | { status: "ready"; mods: CommunityMod[]; retry: () => void }
  | { status: "error"; mods: CommunityMod[]; retry: () => void };

export function useCommunityMods(): CommunityModsState {
  const [state, setState] = useState<CommunityFeed>({ status: "error" });
  const [started, setStarted] = useState(false);
  const retry = useCallback(() => {
    setStarted(false);
    void loadCommunityMods(true).then((feed) => {
      setState(feed);
      setStarted(true);
    });
  }, []);
  useEffect(() => {
    let live = true;
    void loadCommunityMods().then((feed) => {
      if (!live) return;
      setState(feed);
      setStarted(true);
    });
    return () => {
      live = false;
    };
  }, []);
  if (!started) return { status: "loading", mods: [], retry };
  if (state.status === "error") return { status: "error", mods: [], retry };
  return { status: "ready", mods: state.mods, retry };
}

export type ReportResult = "ok" | "limit" | "error";

/** Sends only {id, revision, reason}. No account, token, or browser state is attached. */
export async function reportCommunityMod(input: {
  id: string;
  revision: string;
  reason: string;
}): Promise<ReportResult> {
  const id = input.id.trim();
  const revision = input.revision.trim();
  const reason = input.reason.trim();
  if (!id || !revision || reason.length < 3 || reason.length > 500)
    return "error";
  try {
    const response = await fetch(communityModsBase() + "/report", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ id, revision, reason }),
    });
    if (response.ok) return "ok";
    return response.status === 429 ? "limit" : "error";
  } catch {
    return "error";
  }
}

export function communityModPath(mod: Pick<CommunityMod, "slug">): string {
  return "/apps/mods/" + mod.slug + "/";
}
