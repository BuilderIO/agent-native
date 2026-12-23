import { canonicalA2AAudience } from "../a2a/audience.js";
import { parseAgentProfileMetadataFields } from "../shared/agent-profile.js";

/**
 * Org-directory discovery for the generic cross-app MCP verbs
 * (`list_apps` / `ask_app` in `builtin-tools.ts`).
 *
 * Phase 3b of cross-app auto-wiring. Today the cross-app verbs resolve sibling
 * apps from *local workspace* info only (`workspace-resolve.ts`), so the mail
 * agent can only reach the calendar agent in a local dev workspace. When the
 * deployment runs against an org directory (Dispatch is also the identity hub
 * for the org), this module discovers the org's *deployed* sibling apps so the
 * same verbs work cross-app in production with ZERO manual setup.
 *
 * ## The directory request
 *
 *   GET  <directoryOrigin>/_agent-native/org/apps
 *   Auth Authorization: Bearer <org A2A token>   (same signed token A2A peers
 *        already mint — reuses `resolveA2ACallerAuth()`; the org A2A secret /
 *        global `A2A_SECRET` is loaded exactly how outgoing A2A calls load it)
 *   ⇒    { org, apps: [ { id, name, url, a2aUrl, capabilities? } ] }
 *        (allow-listed first-party apps only, prod URLs — enforced by the
 *         authority side, Phase 3a, on Dispatch)
 *
 * ## Resolution + safety model
 *
 *   - A selected org's bound workspace URL wins for org-scoped requests; the
 *     deployment's `AGENT_NATIVE_ORG_DIRECTORY_URL` or
 *     `AGENT_NATIVE_IDENTITY_HUB_URL` is the fallback when no binding exists.
 *     When neither is set the feature is inactive — `fetchOrgApps()` returns
 *     `[]` and nothing changes anywhere (asserted by a test).
 *   - `fetchOrgAppsResult()` preserves directory availability for callers
 *     that cannot mistake a failed lookup for an empty directory.
 *     `fetchOrgApps()` remains the best-effort compatibility wrapper: on ANY
 *     error it returns `[]` and NEVER throws, so cross-app verbs still degrade
 *     silently to their exact current local-only behavior.
 *   - Mounted `/dispatch` requests retry at the host root only after a 404.
 *     Credentialed requests require HTTPS and use manual redirects. A short
 *     in-memory TTL cache (default 60s) is keyed by directory origin and
 *     caller identity/org scope so sibling app lists never cross tenants.
 *     Successful responses are cached for 60s; transient unavailable results
 *     are cached for 30s to avoid repeating failing directory requests.
 *     After that, a caller's last successful list is answered at once for up
 *     to 24h while one background request refreshes it. That list is also
 *     kept in the shared cache, so a new instance or deploy starts with it.
 *     When the directory refuses a caller, the shared copy is dropped and
 *     each instance drops its own at its next refresh. Service-org lookups
 *     (endpoint trust) keep their last list for 5 minutes, in memory only.
 *   - No secrets are ever logged.
 *
 * Bundled alongside `mountMCP` (no Node-only top-level imports). The A2A
 * caller-auth + a2a client are dynamically imported inside `fetchOrgApps()`.
 */

export interface OrgApp {
  id: string;
  name: string;
  url: string;
  a2aUrl: string;
  capabilities?: string[];
  description?: string;
  whenToUse?: string[];
  aliases?: string[];
}

const SUCCESS_TTL_MS = 60_000;
const UNAVAILABLE_TTL_MS = 30_000;
const SHARED_STALE_TTL_MS = 24 * 60 * 60_000;
// Service-org lookups decide which endpoints are trusted, so a removed app
// must stop being trusted within minutes, not after a day-old shared list.
const SERVICE_STALE_TTL_MS = 5 * 60_000;
type CacheResult = OrgDirectoryFetchResult;
interface LastAvailable {
  apps: OrgApp[];
  staleUntil: number;
}
interface CacheEntry {
  result: CacheResult;
  expiresAt: number;
}

export type OrgDirectoryUnavailableReason =
  | "not-configured"
  | "authentication"
  | "unauthorized"
  | "authorization"
  | "invalid-origin"
  | "missing-route"
  | "timeout"
  | "network"
  | "invalid-response"
  | "ssrf-blocked"
  | "workspace-url-unavailable"
  | "server-error"
  | "http-error";

export type OrgDirectoryFetchResult =
  | { status: "available"; apps: OrgApp[] }
  | { status: "unavailable"; reason: OrgDirectoryUnavailableReason };

const cache = new Map<string, CacheEntry>();
const lastAvailable = new Map<string, LastAvailable>();
const refreshing = new Map<string, Promise<unknown>>();
const inFlight = new Map<string, Promise<OrgDirectoryFetchResult>>();
const sharedWrites = new Set<Promise<unknown>>();

let sharedLastAvailable:
  | Promise<import("../cache/define-cache.js").Cache<LastAvailable>>
  | undefined;
function sharedLastAvailableCache() {
  sharedLastAvailable ??= import("../cache/define-cache.js").then(
    ({ defineCache }) =>
      defineCache<LastAvailable>({
        name: "org-directory-last-available",
        ttlMs: SHARED_STALE_TTL_MS,
        maxEntries: 1000,
        shared: true,
      }),
  );
  return sharedLastAvailable;
}

async function readLastAvailable(
  key: string,
  share: boolean,
): Promise<LastAvailable | undefined> {
  const local = lastAvailable.get(key);
  if (local && local.staleUntil > Date.now()) return local;
  if (!share) return undefined;
  const shared = await (await sharedLastAvailableCache()).get(key);
  if (!shared || shared.staleUntil <= Date.now()) return undefined;
  lastAvailable.set(key, shared);
  return shared;
}

function rememberLastAvailable(
  key: string,
  apps: OrgApp[],
  share: boolean,
): void {
  const ttlMs = share ? SHARED_STALE_TTL_MS : SERVICE_STALE_TTL_MS;
  const entry = { apps, staleUntil: Date.now() + ttlMs };
  lastAvailable.set(key, entry);
  if (!share) return;
  trackSharedWrite(
    sharedLastAvailableCache()
      .then((shared) => shared.set(key, entry))
      .catch((error) =>
        console.error(
          "[org-directory] could not share the directory list:",
          error,
        ),
      ),
  );
}

function forgetLastAvailable(key: string, share: boolean): void {
  lastAvailable.delete(key);
  if (!share) return;
  trackSharedWrite(
    sharedLastAvailableCache()
      .then((shared) => shared.delete(key))
      .catch((error) =>
        console.error(
          "[org-directory] could not drop a refused caller's list:",
          error,
        ),
      ),
  );
}

function trackSharedWrite(write: Promise<unknown>): void {
  sharedWrites.add(write);
  void write.finally(() => sharedWrites.delete(write));
}

export function resolveOrgDirectoryOrigin(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const raw = configuredOrgDirectoryUrl(env);
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "https:") return null;
    return trimmed;
  } catch {
    // coercion-ok: The caller converts malformed configured URLs to invalid-origin.
    return null;
  }
}

function configuredOrgDirectoryUrl(env: NodeJS.ProcessEnv): string | null {
  for (const key of [
    "AGENT_NATIVE_ORG_DIRECTORY_URL",
    "AGENT_NATIVE_IDENTITY_HUB_URL",
  ]) {
    const value = env[key]?.trim();
    if (value) return value;
  }
  return null;
}

function isAbsoluteHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    // coercion-ok: URL parse failure is the predicate's explicit false result.
    return false;
  }
}

function normalizeApp(raw: unknown, strict = false): OrgApp | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const profile = parseAgentProfileMetadataFields({
    ...(r.description !== undefined ? { description: r.description } : {}),
    ...(r.whenToUse !== undefined ? { whenToUse: r.whenToUse } : {}),
    ...(r.aliases !== undefined ? { aliases: r.aliases } : {}),
  });
  const id = typeof r.id === "string" ? r.id.trim().toLowerCase() : "";
  const url = typeof r.url === "string" ? r.url.trim() : "";
  if (!id || !url || !isAbsoluteHttpUrl(url)) return null;
  if (strict && profile.invalidFields.length > 0) {
    console.warn("[org-directory] dropped invalid peer profile fields", {
      fields: profile.invalidFields,
    });
  }
  if (
    strict &&
    ((r.name !== undefined && typeof r.name !== "string") ||
      (r.a2aUrl !== undefined && typeof r.a2aUrl !== "string") ||
      (r.capabilities !== undefined &&
        typeof r.capabilities !== "string" &&
        (!Array.isArray(r.capabilities) ||
          r.capabilities.some((item) => typeof item !== "string"))))
  ) {
    return null;
  }
  const name = typeof r.name === "string" && r.name.trim() ? r.name.trim() : id;
  const explicitA2aUrl = typeof r.a2aUrl === "string" ? r.a2aUrl.trim() : "";
  if (strict && r.a2aUrl !== undefined && !isAbsoluteHttpUrl(explicitA2aUrl)) {
    return null;
  }
  const a2aUrl = isAbsoluteHttpUrl(explicitA2aUrl) ? explicitA2aUrl : url;
  const capabilities =
    typeof r.capabilities === "string"
      ? r.capabilities.trim()
        ? [r.capabilities.trim()]
        : undefined
      : Array.isArray(r.capabilities)
        ? r.capabilities.filter((c): c is string => typeof c === "string")
        : undefined;
  const { description, whenToUse, aliases } = profile.metadata;
  return {
    id,
    name,
    url: url.replace(/\/+$/, ""),
    a2aUrl: a2aUrl.replace(/\/+$/, ""),
    ...(capabilities && capabilities.length ? { capabilities } : {}),
    ...(description ? { description } : {}),
    ...(whenToUse?.length ? { whenToUse } : {}),
    ...(aliases?.length ? { aliases } : {}),
  };
}

function sameAppBaseUrl(a: string, b: string): boolean {
  try {
    const ua = new URL(a);
    const ub = new URL(b);
    const normalizePath = (pathname: string) =>
      pathname.replace(/\/+$/, "") || "/";
    return (
      ua.origin === ub.origin &&
      normalizePath(ua.pathname) === normalizePath(ub.pathname)
    );
  } catch {
    return a.replace(/\/+$/, "") === b.replace(/\/+$/, "");
  }
}

function scopedCacheKey(
  origin: string,
  auth: {
    userEmail?: string;
    orgId?: string;
    orgDomain?: string;
  },
  includeDirectoryApp = false,
  strictValidation = true,
): string {
  return [
    origin,
    `user:${auth.userEmail ?? ""}`,
    `org:${auth.orgId ?? auth.orgDomain ?? ""}`,
    `include-directory:${includeDirectoryApp ? "1" : "0"}`,
    `validation:${strictValidation ? "strict" : "permissive"}`,
  ].join("|");
}

function authTokenAttempts(auth: {
  apiKey?: string;
  apiKeyFallbacks?: string[];
}): string[] {
  return [auth.apiKey, ...(auth.apiKeyFallbacks ?? [])].filter(
    (token): token is string => typeof token === "string" && token.length > 0,
  );
}

function serviceScopedCacheKey(
  origin: string,
  orgId: string,
  includeDirectoryApp = false,
  strictValidation = true,
): string {
  return [
    origin,
    `service-org:${orgId}`,
    `include-directory:${includeDirectoryApp ? "1" : "0"}`,
    `validation:${strictValidation ? "strict" : "permissive"}`,
  ].join("|");
}

export interface FetchOrgAppsOptions {
  selfId?: string;
  selfOrigin?: string;
  directoryBaseUrl?: string;
  includeDirectoryApp?: boolean;
  serviceOrgId?: string;
  env?: NodeJS.ProcessEnv;
}

async function fetchOrgAppsResultInternal(
  opts?: FetchOrgAppsOptions,
  strictValidation = true,
): Promise<OrgDirectoryFetchResult> {
  const env = opts?.env ?? process.env;
  const directoryBase = await resolveDirectoryBaseUrl(opts, env);
  if (!directoryBase.ok) return directoryBase.result;
  const result = await fetchOrgAppsAtBaseUrl(
    { ...opts, directoryBaseUrl: directoryBase.url },
    strictValidation,
  );
  if (result.status !== "unavailable" || result.reason !== "missing-route") {
    return result;
  }

  const rootUrl = new URL(directoryBase.url).origin;
  if (rootUrl === directoryBase.url.replace(/\/+$/, "")) return result;
  return fetchOrgAppsAtBaseUrl(
    { ...opts, directoryBaseUrl: rootUrl },
    strictValidation,
  );
}

async function resolveDirectoryBaseUrl(
  opts: FetchOrgAppsOptions | undefined,
  env: NodeJS.ProcessEnv,
): Promise<
  | { ok: true; url: string }
  | {
      ok: false;
      result: Extract<OrgDirectoryFetchResult, { status: "unavailable" }>;
    }
> {
  if (opts?.directoryBaseUrl !== undefined) {
    const url = normalizeDirectoryBaseUrl(opts.directoryBaseUrl);
    return url
      ? { ok: true, url }
      : {
          ok: false,
          result: { status: "unavailable", reason: "invalid-origin" },
        };
  }

  const serviceOrgId = opts?.serviceOrgId?.trim();
  let orgId = serviceOrgId || undefined;
  try {
    if (!orgId) {
      const { getRequestOrgId } = await import("../server/request-context.js");
      orgId = getRequestOrgId();
    }
    if (orgId) {
      const { getOrgWorkspaceUrl } = await import("../org/context.js");
      const workspaceUrl = await getOrgWorkspaceUrl(orgId);
      if (workspaceUrl) {
        const url = normalizeOrgWorkspaceDirectoryBaseUrl(workspaceUrl);
        return url
          ? { ok: true, url }
          : {
              ok: false,
              result: { status: "unavailable", reason: "invalid-origin" },
            };
      }
    }
  } catch {
    return {
      ok: false,
      result: { status: "unavailable", reason: "workspace-url-unavailable" },
    };
  }

  const configuredUrl = configuredOrgDirectoryUrl(env);
  const url = resolveOrgDirectoryOrigin(env);
  if (url) return { ok: true, url };
  return {
    ok: false,
    result: {
      status: "unavailable",
      reason: configuredUrl ? "invalid-origin" : "not-configured",
    },
  };
}

function normalizeOrgWorkspaceDirectoryBaseUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.pathname !== "/" && url.pathname !== "")
    ) {
      return null;
    }
    return `${url.origin}/dispatch`;
  } catch {
    // coercion-ok: Invalid bindings become typed invalid-origin failures above.
    return null;
  }
}

async function fetchOrgAppsAtBaseUrl(
  opts: FetchOrgAppsOptions | undefined,
  strictValidation: boolean,
  serveStale = true,
): Promise<OrgDirectoryFetchResult> {
  const env = opts?.env ?? process.env;
  const hasExplicitBaseUrl = opts?.directoryBaseUrl !== undefined;
  const hasConfiguredEnvUrl = configuredOrgDirectoryUrl(env) !== null;
  const origin = hasExplicitBaseUrl
    ? normalizeDirectoryBaseUrl(opts.directoryBaseUrl ?? "")
    : resolveOrgDirectoryOrigin(env);
  if (!origin) {
    return {
      status: "unavailable",
      reason:
        hasExplicitBaseUrl || hasConfiguredEnvUrl
          ? "invalid-origin"
          : "not-configured",
    };
  }

  const selfId = (opts?.selfId ?? "").trim().toLowerCase();
  const selfOrigin = (opts?.selfOrigin ?? "").trim();

  const stripSelf = (apps: OrgApp[]): OrgApp[] =>
    apps.filter((a) => {
      if (selfId && a.id === selfId) return false;
      if (selfOrigin && sameAppBaseUrl(a.url, selfOrigin)) return false;
      return true;
    });

  const cachedResult = async (
    key: string,
  ): Promise<OrgDirectoryFetchResult | undefined> => {
    const cached = cache.get(key);
    const fresh =
      cached && cached.expiresAt > Date.now() ? cached.result : undefined;
    if (fresh?.status === "available") {
      return { status: "available", apps: stripSelf(fresh.apps) };
    }
    return (await staleResult(key, fresh === undefined)) ?? fresh;
  };
  const staleResult = async (
    key: string,
    refresh: boolean,
  ): Promise<OrgDirectoryFetchResult | undefined> => {
    if (!serveStale) return undefined;
    const stale = await readLastAvailable(key, shareStale);
    if (!stale) return undefined;
    if (refresh && !refreshing.has(key)) {
      const refresh = fetchOrgAppsAtBaseUrl(opts, strictValidation, false)
        .catch(() => undefined)
        .finally(() => refreshing.delete(key));
      refreshing.set(key, refresh);
    }
    return { status: "available", apps: stripSelf(stale.apps) };
  };

  let cacheKey: string | null = null;
  const serviceOrgId = opts?.serviceOrgId?.trim();
  const shareStale = !serviceOrgId;
  if (serviceOrgId) {
    const serviceCacheKey = serviceScopedCacheKey(
      origin,
      serviceOrgId,
      opts?.includeDirectoryApp,
      strictValidation,
    );
    const cached = await cachedResult(serviceCacheKey);
    if (cached) return cached;
    cacheKey = serviceCacheKey;
  }
  try {
    const directoryUrl = `${origin}/_agent-native/org/apps`;
    const audience = canonicalA2AAudience(directoryUrl);
    const auth = serviceOrgId
      ? await resolveOrgDirectoryServiceAuth(serviceOrgId, audience)
      : await resolveOrgDirectoryCallerAuth(audience);
    const attempts = authTokenAttempts(auth);
    if (attempts.length === 0) {
      return { status: "unavailable", reason: "authentication" };
    }
    if (!cacheKey) {
      cacheKey = scopedCacheKey(
        origin,
        auth,
        opts?.includeDirectoryApp,
        strictValidation,
      );
      const cached = await cachedResult(cacheKey);
      if (cached) return cached;
    }

    const key = cacheKey;
    let request = inFlight.get(key);
    if (!request) {
      request = requestOrgApps(
        directoryUrl,
        attempts,
        key,
        opts?.includeDirectoryApp,
        strictValidation,
        shareStale,
      ).finally(() => inFlight.delete(key));
      inFlight.set(key, request);
    }
    const result = await request;
    return result.status === "available"
      ? { status: "available", apps: stripSelf(result.apps) }
      : result;
  } catch (error) {
    return rememberUnavailable(cacheKey, classifyFetchError(error));
  }
}

function classifyFetchError(
  error: unknown,
): Extract<OrgDirectoryFetchResult, { status: "unavailable" }> {
  return {
    status: "unavailable",
    reason:
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
        ? "timeout"
        : error instanceof Error && error.message.startsWith("SSRF blocked:")
          ? "ssrf-blocked"
          : error instanceof SyntaxError
            ? "invalid-response"
            : "network",
  };
}

function rememberUnavailable(
  cacheKey: string | null,
  unavailable: Extract<OrgDirectoryFetchResult, { status: "unavailable" }>,
): OrgDirectoryFetchResult {
  if (
    cacheKey &&
    (unavailable.reason === "timeout" || unavailable.reason === "network")
  ) {
    cache.set(cacheKey, {
      result: unavailable,
      expiresAt: Date.now() + UNAVAILABLE_TTL_MS,
    });
  }
  return unavailable;
}

async function requestOrgApps(
  directoryUrl: string,
  attempts: string[],
  cacheKey: string,
  includeDirectoryApp: boolean | undefined,
  strictValidation: boolean,
  shareStale: boolean,
): Promise<OrgDirectoryFetchResult> {
  try {
    const [{ resolveVercelDeploymentProtectionHeaders }, { ssrfSafeFetch }] =
      await Promise.all([
        import("../server/credential-provider.js"),
        import("../extensions/url-safety.js"),
      ]);
    const protectionHeaders =
      resolveVercelDeploymentProtectionHeaders(directoryUrl);

    for (let i = 0; i < attempts.length; i++) {
      const res = await ssrfSafeFetch(
        directoryUrl,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${attempts[i]}`,
            Accept: "application/json",
            ...protectionHeaders,
            ...(includeDirectoryApp
              ? { "X-Agent-Native-Include-Directory-App": "1" }
              : {}),
          },
          signal: AbortSignal.timeout(4000),
        },
        { maxRedirects: 0, followRedirects: false, httpsOnly: true },
      );
      if (res.status >= 300 && res.status < 400) {
        return { status: "unavailable", reason: "http-error" };
      }
      if (res.ok) {
        const json = (await res.json()) as { apps?: unknown };
        if (!Array.isArray(json?.apps))
          return { status: "unavailable", reason: "invalid-response" };
        const normalizedApps = json.apps.map((app) =>
          normalizeApp(app, strictValidation),
        );
        if (strictValidation && normalizedApps.some((app) => app === null)) {
          return { status: "unavailable", reason: "invalid-response" };
        }
        const apps = normalizedApps.filter((a): a is OrgApp => a !== null);
        cache.set(cacheKey, {
          result: { status: "available", apps },
          expiresAt: Date.now() + SUCCESS_TTL_MS,
        });
        rememberLastAvailable(cacheKey, apps, shareStale);
        return { status: "available", apps };
      }
      if (res.status === 401 && i < attempts.length - 1) continue;
      const unavailable: OrgDirectoryFetchResult = {
        status: "unavailable",
        reason:
          res.status === 404
            ? "missing-route"
            : res.status === 401
              ? "unauthorized"
              : res.status === 403
                ? "authorization"
                : res.status === 429 || res.status >= 500
                  ? "server-error"
                  : "http-error",
      };
      if (
        unavailable.reason === "unauthorized" ||
        unavailable.reason === "authorization"
      ) {
        forgetLastAvailable(cacheKey, shareStale);
      }
      if (unavailable.reason === "server-error") {
        cache.set(cacheKey, {
          result: unavailable,
          expiresAt: Date.now() + UNAVAILABLE_TTL_MS,
        });
      }
      return unavailable;
    }
  } catch (error) {
    return rememberUnavailable(cacheKey, classifyFetchError(error));
  }
  return { status: "unavailable", reason: "authorization" };
}

function normalizeDirectoryBaseUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      return null;
    }
    return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
  } catch {
    // coercion-ok: The caller returns this as invalid-origin, not as an empty directory.
    return null;
  }
}

export async function fetchOrgAppsResult(
  opts?: FetchOrgAppsOptions,
): Promise<OrgDirectoryFetchResult> {
  return fetchOrgAppsResultInternal(opts, true);
}

export async function fetchOrgApps(
  opts?: FetchOrgAppsOptions,
): Promise<OrgApp[]> {
  const result = await fetchOrgAppsResultInternal(opts, false);
  return result.status === "available" ? result.apps : [];
}

export async function _settleOrgDirectoryRefreshes(): Promise<void> {
  await Promise.all(refreshing.values());
  await Promise.all(sharedWrites);
}

export function _resetOrgDirectoryCache(): void {
  cache.clear();
  lastAvailable.clear();
  refreshing.clear();
  inFlight.clear();
}

async function resolveOrgDirectoryCallerAuth(audience: string): Promise<{
  apiKey?: string;
  apiKeyFallbacks?: string[];
  userEmail?: string;
  orgId?: string;
  orgDomain?: string;
}> {
  const { resolveA2ACallerAuth } = await import("../a2a/caller-auth.js");
  return resolveA2ACallerAuth({ audience });
}

async function resolveOrgDirectoryServiceAuth(
  orgId: string,
  audience: string,
): Promise<{
  apiKey?: string;
  apiKeyFallbacks?: string[];
  orgId?: string;
  orgDomain?: string;
}> {
  const trimmedOrgId = orgId.trim();
  if (!trimmedOrgId) return {};
  let orgDomain: string | undefined;
  let orgSecret: string | undefined;
  try {
    const { getOrgDomain, getOrgA2ASecret } = await import("../org/context.js");
    orgDomain = (await getOrgDomain(trimmedOrgId)) ?? undefined;
    orgSecret = (await getOrgA2ASecret(trimmedOrgId)) ?? undefined;
  } catch {}
  try {
    const { getGlobalA2ASecret, signA2AOrganizationToken } =
      await import("../a2a/client.js");
    const apiKeyAttempts: string[] = [];
    const addApiKeyAttempt = (token: string | undefined) => {
      if (token && !apiKeyAttempts.includes(token)) apiKeyAttempts.push(token);
    };
    if (getGlobalA2ASecret()) {
      try {
        addApiKeyAttempt(
          await signA2AOrganizationToken(orgDomain, orgSecret, undefined, {
            expiresIn: "5m",
            preferGlobalSecret: true,
            audience,
          }),
        );
      } catch {}
    }
    if (orgSecret) {
      try {
        addApiKeyAttempt(
          await signA2AOrganizationToken(orgDomain, orgSecret, undefined, {
            expiresIn: "5m",
            preferGlobalSecret: false,
            audience,
          }),
        );
      } catch {}
    }
    return {
      apiKey: apiKeyAttempts[0],
      ...(apiKeyAttempts.length > 1
        ? { apiKeyFallbacks: apiKeyAttempts.slice(1) }
        : {}),
      orgId: trimmedOrgId,
      orgDomain,
    };
  } catch {
    return { orgId: trimmedOrgId, orgDomain };
  }
}
