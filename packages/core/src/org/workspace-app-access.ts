import { createHmac, randomUUID } from "node:crypto";

import { canonicalA2AAudience } from "../a2a/audience.js";
import {
  signA2AOrgMemberDelegationToken,
  signA2AToken,
} from "../a2a/client.js";
import { getAppConfig } from "../app-config/index.js";
import {
  appObjectId,
  appTypeName,
  getRegisteredAppPermissions,
} from "../authorization/manifest.js";
import {
  formatOpenFgaObject,
  formatOpenFgaSubject,
} from "../authorization/openfga-model.js";
import {
  batchCheckAuthz,
  checkAuthz,
} from "../authorization/postgres-provider.js";
import { getDbExec, type DbExec } from "../db/client.js";
import { readDeployCredentialEnv } from "../server/credential-provider.js";
import {
  isHostedWorkspaceRuntime,
  resolveVercelDeploymentProtectionHeaders,
} from "../server/deployment-protection.js";
import { isLoopbackHostname } from "../server/loopback.js";
import { effectiveOrgMemberRole } from "../server/personal-provider-key-policy.js";
import { getRequestContext } from "../server/request-context.js";
import { workspaceUserGroupsIncludeUser } from "../workspace-connections/groups.js";
import { isMissingOrganizationTableError } from "./membership.js";
import {
  invalidateMemberOrgCaches,
  workspaceAccessCache,
} from "./request-org-cache.js";
import {
  describeFetchFailure,
  isWorkspaceAppAccessUnavailable,
  registryErrorDetail,
  workspaceAppAccessUnavailable,
  WORKSPACE_APP_ACCESS_UNAVAILABLE,
  type WorkspaceAppAccessCheck,
  type WorkspaceAppAccessOutcome,
  type WorkspaceAppAccessUnavailable,
} from "./workspace-app-access-outcome.js";

export {
  WORKSPACE_APP_ACCESS_UNAVAILABLE,
  WORKSPACE_APP_ACCESS_UNAVAILABLE_MESSAGE,
  isWorkspaceAppAccessUnavailable,
  workspaceAppAccessUnavailableBody,
  type WorkspaceAppAccessCheck,
  type WorkspaceAppAccessOutcome,
  type WorkspaceAppAccessUnavailable,
  type WorkspaceAppAccessUnavailableReason,
} from "./workspace-app-access-outcome.js";

const WORKSPACE_APPS_ACTION_PATH = "/_agent-native/actions/list-workspace-apps";
const WORKSPACE_APP_CLAIM_ACTION_PATH =
  "/_agent-native/actions/claim-workspace-app-organization";
const WORKSPACE_APP_ACCESS_TIMEOUT_MS = 10_000;

type WorkspaceAppRegistryEntry = {
  id: string;
  isDispatch?: unknown;
  orgEnabled?: unknown;
  org_enabled?: unknown;
  name?: unknown;
  description?: unknown;
  path?: unknown;
};

type WorkspaceAppRegistryResult =
  | { status: "available"; apps: WorkspaceAppRegistryEntry[] }
  | WorkspaceAppAccessUnavailable;

interface HostedWorkspaceAppAuth {
  url: URL;
  audience: string;
  headers: Record<string, string>;
  protectionHeaders: Record<string, string>;
  requestKey: string;
}

// An unavailable registry is re-asked on every request, so one failing page
// load would otherwise log the same cause dozens of times. The key is
// categorical only: `detail` is upstream text, and a per-request id in it would
// grow this set without bound.
const reportedUnavailable = new Set<string>();

function reportUnavailable(
  outcome: WorkspaceAppAccessUnavailable,
): WorkspaceAppAccessUnavailable {
  const key = [
    outcome.reason,
    outcome.upstreamStatus ?? "",
    outcome.audience ?? "",
  ].join("|");
  if (reportedUnavailable.has(key)) return outcome;
  reportedUnavailable.add(key);
  console.error("[workspace-app-access] unavailable", {
    reason: outcome.reason,
    upstreamStatus: outcome.upstreamStatus,
    audience: outcome.audience,
    detail: outcome.detail,
  });
  return outcome;
}

export interface WorkspaceAppAccessContext {
  email: string;
  orgId?: string | null;
}

interface WorkspaceOrgMember {
  role: string;
  identityAuthority: string;
  identityId: string;
}

function normalizedEmail(email: string): string {
  return email.trim().toLowerCase();
}

function workspaceManifestDispatchState(
  appsJson: string | undefined,
): "missing" | "dispatch" | "no-dispatch" {
  const apps = workspaceAppsFromManifest(appsJson);
  if (!apps) return "missing";

  const hasDispatch = apps.some((entry) => {
    return (
      entry.id.trim().toLowerCase() === "dispatch" || entry.isDispatch === true
    );
  });
  return hasDispatch ? "dispatch" : "no-dispatch";
}

export function isStandaloneDispatchRuntime(): boolean {
  const app = getAppConfig().app;
  const isDispatch = [
    app.id,
    app.legacyId,
    app.template,
    app.slug,
    app.packageName,
  ].some((value) => value?.trim().toLowerCase() === "dispatch");
  return isDispatch && !isHostedWorkspaceRuntime();
}

function configuredWorkspaceDirectory(): string | null {
  const workspace = getAppConfig().workspace;
  if (workspace.appAccessStore === "database") {
    if (!isHostedWorkspaceRuntime() || workspace.authMode !== "shared") {
      throw new Error(
        "Database app access requires a shared workspace runtime.",
      );
    }
    // A single-database workspace uses the same authoritative rows directly.
    // Returning null selects the existing app/member/share checks below; it
    // never turns a registry read into an unconditional access grant.
    return null;
  }
  const orgDirectoryUrl = workspace.orgDirectoryUrl?.trim();
  if (orgDirectoryUrl) return orgDirectoryUrl;

  if (workspaceManifestDispatchState(workspace.appsJson) === "no-dispatch") {
    return null;
  }

  const gatewayUrl = workspace.gatewayUrl?.trim();
  if (!gatewayUrl) return null;

  try {
    const url = new URL(gatewayUrl);
    if (!isLoopbackHostname(url.hostname.replace(/^\[|\]$/g, ""))) {
      return gatewayUrl;
    }
    const basePath = url.pathname.replace(/\/+$/, "");
    url.pathname = basePath.endsWith("/dispatch")
      ? basePath
      : `${basePath}/dispatch`;
    url.search = "";
    url.hash = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return gatewayUrl;
  }
}

function workspaceAppsActionUrl(base: string): URL | null {
  try {
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") {
      return null;
    }
    const basePath = baseUrl.pathname.replace(/\/+$/, "");
    baseUrl.pathname = `${basePath}${WORKSPACE_APPS_ACTION_PATH}`;
    baseUrl.search = "";
    baseUrl.searchParams.set("includeAgentCards", "false");
    baseUrl.searchParams.set("audience", "all");
    baseUrl.hash = "";
    return baseUrl;
  } catch {
    // coercion-ok: malformed configured URL is a typed unavailable registry.
    return null;
  }
}

function workspaceAppsFromResponse(
  value: unknown,
): WorkspaceAppRegistryEntry[] | null {
  const apps = Array.isArray(value)
    ? value
    : value &&
        typeof value === "object" &&
        Array.isArray((value as { apps?: unknown }).apps)
      ? (value as { apps: unknown[] }).apps
      : null;
  if (
    !apps ||
    apps.some(
      (app) =>
        !app ||
        typeof app !== "object" ||
        typeof (app as { id?: unknown }).id !== "string",
    )
  ) {
    return null;
  }
  return apps as WorkspaceAppRegistryEntry[];
}

function workspaceAppsFromManifest(
  appsJson: string | undefined,
): WorkspaceAppRegistryEntry[] | null {
  if (appsJson === undefined) return null;
  if (!appsJson.trim()) {
    throw new Error("AGENT_NATIVE_WORKSPACE_APPS_JSON must not be empty.");
  }

  let manifest: unknown;
  try {
    manifest = JSON.parse(appsJson);
  } catch (error) {
    throw new Error(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON must contain valid JSON.",
      { cause: error },
    );
  }

  const apps = workspaceAppsFromResponse(manifest);
  if (!apps || apps.length === 0 || apps.some((app) => !app.id.trim())) {
    throw new Error(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON must contain apps with non-empty string ids.",
    );
  }
  return apps;
}

function workspaceAppIsDisabled(app: WorkspaceAppRegistryEntry): boolean {
  const value = app.orgEnabled ?? app.org_enabled;
  return value === false || value === 0 || value === "false" || value === "0";
}

function configuredWorkspaceApp(appId: string): {
  name: string;
  description: string | null;
  path: string;
} | null {
  const app = workspaceAppsFromManifest(
    getAppConfig().workspace.appsJson,
  )?.find((entry) => entry.id.trim() === appId);
  if (!app) return null;
  if (
    typeof app.name !== "string" ||
    !app.name.trim() ||
    typeof app.path !== "string" ||
    !app.path.startsWith("/") ||
    app.path.startsWith("//")
  ) {
    throw new Error(`Workspace app ${appId} has invalid manifest metadata.`);
  }

  const path = new URL(app.path, "https://workspace-app.invalid");
  if (
    path.origin !== "https://workspace-app.invalid" ||
    path.pathname !== app.path ||
    path.search ||
    path.hash
  ) {
    throw new Error(`Workspace app ${appId} has an invalid manifest path.`);
  }

  return {
    name: app.name.trim(),
    description: typeof app.description === "string" ? app.description : null,
    path: app.path,
  };
}

/**
 * Org access rows for apps this deployment does not build.
 *
 * In a workspace deployment the deploy decides which apps exist, so a row for
 * anything else is a leftover from an older build and shows up as a dead link
 * (a hosted workspace still offered a removed app, answering 404, after that app was removed). With no
 * configured catalog — a single-app deployment — nothing is filtered.
 */
export function unbuiltWorkspaceAppIds(
  ids: Iterable<string>,
  configured: ReadonlyArray<{ id: string }> = listConfiguredWorkspaceApps(),
): string[] {
  if (configured.length === 0) return [];
  const known = new Set(configured.map((entry) => entry.id));
  return [...ids].filter((id) => !known.has(id));
}

export function listConfiguredWorkspaceApps(): Array<{
  id: string;
  name: string;
  description: string | null;
  path: string;
}> {
  const apps =
    workspaceAppsFromManifest(getAppConfig().workspace.appsJson) ?? [];
  return apps.flatMap((entry) => {
    const id = entry.id.trim();
    const meta = configuredWorkspaceAppMetadata(id);
    return meta ? [{ id, ...meta }] : [];
  });
}

// Metadata for a deployment-configured workspace app, or null when the id is
// not in the manifest. Never throws: a manifest entry without full metadata
// must not turn an access check into a 500.
function configuredWorkspaceAppMetadata(appId: string): {
  name: string;
  description: string | null;
  path: string;
} | null {
  try {
    return configuredWorkspaceApp(appId);
    // coercion-ok: incomplete manifest entry is reported as unconfigured, per contract above
  } catch {
    return null;
  }
}

async function hostedWorkspaceAppAccess(
  appId: string,
  context: WorkspaceAppAccessContext,
  email: string,
): Promise<WorkspaceAppAccessCheck | null> {
  const configuredDirectory = configuredWorkspaceDirectory();
  if (!configuredDirectory) return null;

  const auth = await resolveHostedWorkspaceAppAuth(
    configuredDirectory,
    context,
    email,
  );
  if (isWorkspaceAppAccessUnavailable(auth)) return reportUnavailable(auth);

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    WORKSPACE_APP_ACCESS_TIMEOUT_MS,
  );
  try {
    const registry = await waitForRegistryResult(
      getHostedWorkspaceAppRegistry(auth),
      controller.signal,
    );
    if (!registry) {
      return reportUnavailable(
        workspaceAppAccessUnavailable("registry-timeout", {
          audience: auth.audience,
        }),
      );
    }
    if (registry.status === "unavailable") return reportUnavailable(registry);

    const matchingApp = registry.apps.find((app) => app.id === appId);
    if (matchingApp) return !workspaceAppIsDisabled(matchingApp);

    const claimed = await claimHostedWorkspaceApp(
      auth,
      appId,
      controller.signal,
    );
    return isWorkspaceAppAccessUnavailable(claimed)
      ? reportUnavailable(claimed)
      : claimed;
  } finally {
    clearTimeout(timeout);
  }
}

function cachedOrgDomain(orgId: string): Promise<string | null> {
  return workspaceAccessCache<string | null>().getOrLoad(
    `domain:${orgId}`,
    async () => {
      const { getOrgDomain } = await import("./context.js");
      return getOrgDomain(orgId);
    },
  );
}

function cachedOrgA2ASecret(orgId: string): Promise<string | null> {
  return workspaceAccessCache<string | null>().getOrLoad(
    `a2a-secret:${orgId}`,
    async () => {
      const { getOrgA2ASecret } = await import("./context.js");
      return getOrgA2ASecret(orgId);
    },
  );
}

async function resolveHostedWorkspaceAppAuth(
  configuredDirectory: string,
  context: WorkspaceAppAccessContext,
  email: string,
): Promise<HostedWorkspaceAppAuth | WorkspaceAppAccessUnavailable> {
  const url = workspaceAppsActionUrl(configuredDirectory);
  if (!url) return workspaceAppAccessUnavailable("directory-url-invalid");

  const orgId = context.orgId?.trim() || null;
  const audience = canonicalA2AAudience(configuredDirectory);
  let stage:
    | "org-domain-lookup-failed"
    | "org-a2a-secret-lookup-failed"
    | "token-signing-failed" = "org-domain-lookup-failed";
  try {
    const requestContext = getRequestContext();
    const delegatedMember =
      requestContext?.a2aIdentityAssurance === "org-member";
    const orgDomain = orgId ? await cachedOrgDomain(orgId) : null;
    const normalizedOrgDomain = orgDomain?.trim() || undefined;
    if (orgId && !normalizedOrgDomain && delegatedMember) {
      return workspaceAppAccessUnavailable("org-domain-missing", { audience });
    }
    stage = "token-signing-failed";
    const deploymentSecret = readDeployCredentialEnv("A2A_SECRET")?.trim();
    if (orgId && (delegatedMember || deploymentSecret)) {
      stage = "org-a2a-secret-lookup-failed";
    }
    const orgSecret =
      orgId && (delegatedMember || deploymentSecret)
        ? (await cachedOrgA2ASecret(orgId))?.trim() || undefined
        : undefined;
    stage = "token-signing-failed";
    const signingSecret = delegatedMember ? orgSecret : deploymentSecret;
    if (!signingSecret) {
      return workspaceAppAccessUnavailable("a2a-secret-missing", { audience });
    }
    let token: string;
    if (delegatedMember) {
      if (
        !orgId ||
        !normalizedOrgDomain ||
        requestContext.orgId?.trim() !== orgId ||
        requestContext.userEmail?.trim().toLowerCase() !== email
      ) {
        return workspaceAppAccessUnavailable("token-signing-failed", {
          audience,
          detail: "Delegated member identity is missing or out of scope.",
        });
      }
      if (!orgSecret) {
        return workspaceAppAccessUnavailable("a2a-secret-missing", {
          audience,
        });
      }
      if (orgSecret === deploymentSecret) {
        return workspaceAppAccessUnavailable("token-signing-failed", {
          audience,
          detail:
            "Organization and deployment A2A secrets must differ for delegated identity.",
        });
      }
      token = await signA2AOrgMemberDelegationToken(
        email,
        normalizedOrgDomain,
        orgSecret,
        audience,
      );
    } else {
      if (orgSecret && orgSecret === deploymentSecret) {
        return workspaceAppAccessUnavailable("token-signing-failed", {
          audience,
          detail:
            "Organization and deployment A2A secrets must differ for user identity.",
        });
      }
      token = await signA2AToken(email, normalizedOrgDomain, undefined, {
        expiresIn: "1m",
        preferGlobalSecret: true,
        audience,
        extraClaims: {
          jti: randomUUID(),
          ...(orgId && !normalizedOrgDomain ? { org_id: orgId } : {}),
        },
      });
    }

    const protectionHeaders = resolveVercelDeploymentProtectionHeaders(
      url.toString(),
    );
    const requestKey = createHmac("sha256", signingSecret)
      .update(
        JSON.stringify([
          configuredDirectory,
          email,
          orgId,
          requestContext?.a2aIdentityAssurance ?? "user",
          normalizedOrgDomain ?? null,
          getAppConfig().app.url ?? "http://localhost:3000",
          protectionHeaders,
        ]),
      )
      .digest("hex");
    return {
      url,
      audience,
      requestKey,
      protectionHeaders,
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...protectionHeaders,
      },
    };
  } catch (error) {
    console.error("[workspace-app-access] registry auth unavailable", error);
    return workspaceAppAccessUnavailable(stage, { audience });
  }
}

function waitForRegistryResult(
  request: Promise<WorkspaceAppRegistryResult>,
  signal: AbortSignal,
): Promise<WorkspaceAppRegistryResult | null> {
  if (signal.aborted) return Promise.resolve(null);
  let removeAbortListener = () => {};
  const aborted = new Promise<null>((resolve) => {
    const onAbort = () => resolve(null);
    signal.addEventListener("abort", onAbort, { once: true });
    removeAbortListener = () => signal.removeEventListener("abort", onAbort);
  });
  return Promise.race([request, aborted]).finally(removeAbortListener);
}

function getHostedWorkspaceAppRegistry(
  auth: HostedWorkspaceAppAuth,
): Promise<WorkspaceAppRegistryResult> {
  // Keyed by the HMAC over the caller, org, and directory, so one caller's
  // registry never answers another. Only a successful read is held: an
  // unavailable registry must be re-asked on the next request.
  return workspaceAccessCache<WorkspaceAppRegistryResult>().getOrLoad(
    `registry:${auth.requestKey}`,
    () => fetchHostedWorkspaceAppRegistry(auth),
    {
      cacheIf: (registry) => registry.status === "available",
      shareInFlight: true,
    },
  );
}

async function fetchHostedWorkspaceAppRegistry(
  auth: HostedWorkspaceAppAuth,
): Promise<WorkspaceAppRegistryResult> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    WORKSPACE_APP_ACCESS_TIMEOUT_MS,
  );
  try {
    const response = await fetch(auth.url, {
      headers: auth.headers,
      ...(auth.protectionHeaders["x-vercel-protection-bypass"]
        ? { redirect: "manual" as const }
        : {}),
      signal: controller.signal,
    });
    if (!response.ok) {
      return workspaceAppAccessUnavailable("registry-http-error", {
        upstreamStatus: response.status,
        audience: auth.audience,
        detail: registryErrorDetail(
          // coercion-ok: an unreadable error body only drops the optional detail; the status is already on the outcome.
          await response.json().catch(() => null),
        ),
      });
    }
    const apps = workspaceAppsFromResponse(
      // coercion-ok: malformed registry JSON is an authorization failure.
      await response.json().catch(() => null),
    );
    return apps
      ? { status: "available", apps }
      : workspaceAppAccessUnavailable("registry-malformed-response", {
          upstreamStatus: response.status,
          audience: auth.audience,
        });
  } catch (error) {
    console.error("[workspace-app-access] registry access check failed", error);
    return registryFetchFailure(error, auth);
  } finally {
    clearTimeout(timeout);
  }
}

function registryFetchFailure(
  error: unknown,
  auth: HostedWorkspaceAppAuth,
): WorkspaceAppAccessUnavailable {
  const failure = describeFetchFailure(error);
  return failure.timedOut
    ? workspaceAppAccessUnavailable("registry-timeout", {
        audience: auth.audience,
      })
    : workspaceAppAccessUnavailable("registry-fetch-failed", {
        audience: auth.audience,
        detail: failure.detail,
      });
}

async function claimHostedWorkspaceApp(
  auth: HostedWorkspaceAppAuth,
  appId: string,
  signal: AbortSignal,
): Promise<WorkspaceAppAccessCheck> {
  const timedOut = () =>
    workspaceAppAccessUnavailable("registry-timeout", {
      audience: auth.audience,
    });
  if (signal.aborted) return timedOut();

  const claimUrl = new URL(auth.url);
  claimUrl.pathname = claimUrl.pathname.replace(
    WORKSPACE_APPS_ACTION_PATH,
    WORKSPACE_APP_CLAIM_ACTION_PATH,
  );
  claimUrl.search = "";
  try {
    const claimResponse = await fetch(claimUrl, {
      method: "POST",
      headers: {
        ...auth.headers,
        "content-type": "application/json",
      },
      ...(auth.protectionHeaders["x-vercel-protection-bypass"]
        ? { redirect: "manual" as const }
        : {}),
      body: JSON.stringify({ appId }),
      signal,
    });
    if (signal.aborted) return timedOut();
    if (!claimResponse.ok) {
      return workspaceAppAccessUnavailable("claim-http-error", {
        upstreamStatus: claimResponse.status,
        audience: auth.audience,
        detail: registryErrorDetail(
          // coercion-ok: an unreadable error body only drops the optional detail; the status is already on the outcome.
          await claimResponse.json().catch(() => null),
        ),
      });
    }
    const claim = (await claimResponse.json().catch(() => null)) as {
      allowed?: unknown;
    } | null;
    if (!claim || typeof claim.allowed !== "boolean") {
      return workspaceAppAccessUnavailable("claim-malformed-response", {
        upstreamStatus: claimResponse.status,
        audience: auth.audience,
      });
    }
    if (!claim.allowed) return false;
    // A cached registry predates this claim and would keep requesting one.
    invalidateMemberOrgCaches();

    const refreshedResponse = await fetch(auth.url, {
      headers: auth.headers,
      ...(auth.protectionHeaders["x-vercel-protection-bypass"]
        ? { redirect: "manual" as const }
        : {}),
      signal,
    });
    if (signal.aborted) return timedOut();
    if (!refreshedResponse.ok) {
      return workspaceAppAccessUnavailable("registry-http-error", {
        upstreamStatus: refreshedResponse.status,
        audience: auth.audience,
        detail: registryErrorDetail(
          // coercion-ok: an unreadable error body only drops the optional detail; the status is already on the outcome.
          await refreshedResponse.json().catch(() => null),
        ),
      });
    }
    const refreshedApps = workspaceAppsFromResponse(
      // coercion-ok: malformed registry JSON is an authorization failure.
      await refreshedResponse.json().catch(() => null),
    );
    if (!refreshedApps) {
      return workspaceAppAccessUnavailable("registry-malformed-response", {
        upstreamStatus: refreshedResponse.status,
        audience: auth.audience,
      });
    }
    const refreshedApp = refreshedApps.find((app) => app.id === appId);
    return refreshedApp ? !workspaceAppIsDisabled(refreshedApp) : false;
  } catch (error) {
    console.error("[workspace-app-access] registry access check failed", error);
    return registryFetchFailure(error, auth);
  }
}

async function localOrganizationAppEnabled(
  appId: string,
  orgId: string | null,
): Promise<boolean | null> {
  if (!orgId) return null;
  try {
    return await workspaceAccessCache<boolean | null>().getOrLoad(
      `local-app:${appId}:${orgId}`,
      async () => {
        const result = await getDbExec().execute({
          sql: `SELECT org_enabled FROM workspace_apps
                WHERE id = ? AND org_id = ? LIMIT 1`,
          args: [appId, orgId],
        });
        const row = Array.isArray(result.rows)
          ? (result.rows[0] as { org_enabled?: unknown } | undefined)
          : undefined;
        if (!row) return null;
        return !(
          row.org_enabled === false ||
          row.org_enabled === 0 ||
          row.org_enabled === "false" ||
          row.org_enabled === "0"
        );
      },
      { cacheIf: (enabled) => enabled !== null },
    );
  } catch (error) {
    if (!isMissingOrganizationTableError(error)) {
      console.error(
        "[workspace-app-access] local organization app state unavailable",
        error,
      );
    }
    return null;
  }
}

type WorkspaceAppRow = {
  owner_email?: unknown;
  org_id?: unknown;
  visibility?: unknown;
  org_enabled?: unknown;
};

function cachedWorkspaceAppRow(
  db: DbExec,
  appId: string,
): Promise<WorkspaceAppRow | undefined> {
  return workspaceAccessCache<WorkspaceAppRow | undefined>().getOrLoad(
    `app:${appId}`,
    async () => {
      const appResult = await db.execute({
        sql: `SELECT owner_email, org_id, visibility, org_enabled
              FROM workspace_apps WHERE id = ? LIMIT 1`,
        args: [appId],
      });
      return appResult.rows[0] as WorkspaceAppRow | undefined;
    },
  );
}

async function cachedWorkspaceOrgMember(
  db: DbExec,
  orgId: string,
  email: string,
): Promise<WorkspaceOrgMember | null> {
  return workspaceAccessCache<WorkspaceOrgMember | null>().getOrLoad(
    `member:${orgId}:${email}`,
    () => loadWorkspaceOrgMember(db, orgId, email),
    { cacheIf: (member) => member !== null },
  );
}

async function loadWorkspaceOrgMember(
  db: DbExec,
  orgId: string,
  email: string,
): Promise<WorkspaceOrgMember | null> {
  let memberResult;
  try {
    memberResult = await db.execute({
      sql: `SELECT m.role,
                   o.identity_authority AS "identityAuthority",
                   o.identity_id AS "identityId"
            FROM org_members m
            LEFT JOIN organizations o ON o.id = m.org_id
            WHERE m.org_id = ? AND LOWER(m.email) = ?
              AND m.federation_removal_pending_at IS NULL
            LIMIT 1`,
      args: [orgId, email],
    });
  } catch (error) {
    if (!isMissingOrganizationTableError(error)) throw error;
    if (!isStandaloneDispatchRuntime()) throw error;
    memberResult = await db.execute({
      sql: `SELECT role FROM org_members
            WHERE org_id = ? AND LOWER(email) = ?
              AND federation_removal_pending_at IS NULL
            LIMIT 1`,
      args: [orgId, email],
    });
  }

  const row = memberResult.rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    role: String(row.role ?? ""),
    identityAuthority: String(
      row.identityAuthority ?? row.identity_authority ?? "",
    ).trim(),
    identityId: String(row.identityId ?? row.identity_id ?? "").trim(),
  };
}

async function isActiveWorkspaceOrgMember(
  member: WorkspaceOrgMember,
  orgId: string,
  email: string,
): Promise<boolean> {
  if (!member.identityAuthority && !member.identityId) return true;
  const { validateFederatedOrganizationMembershipForCurrentRequest } =
    await import("./federation.js");
  const membership =
    await validateFederatedOrganizationMembershipForCurrentRequest({
      orgId,
      email,
    });
  return membership.active;
}

async function registerConfiguredWorkspaceApp(
  db: DbExec,
  appId: string,
): Promise<boolean> {
  const configuredApp = configuredWorkspaceApp(appId);
  if (configuredApp) {
    const now = Date.now();
    await db.execute({
      sql: `INSERT INTO workspace_apps
              (id, owner_email, org_id, visibility, name, description, path, created_at, updated_at)
            VALUES (?, '', NULL, 'org', ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO NOTHING`,
      args: [
        appId,
        configuredApp.name,
        configuredApp.description,
        configuredApp.path,
        now,
        now,
      ],
    });
    invalidateMemberOrgCaches();
    return true;
  }
  return false;
}

async function claimWorkspaceAppOrganization(
  db: DbExec,
  appId: string,
  orgId: string,
  member: WorkspaceOrgMember,
): Promise<boolean> {
  if (member.role !== "owner" && member.role !== "admin") {
    return false;
  }
  await registerConfiguredWorkspaceApp(db, appId);
  const claim = await db.execute({
    sql: `UPDATE workspace_apps SET org_id = ?
          WHERE id = ? AND org_id IS NULL
            AND TRIM(owner_email) = '' AND visibility = 'org'
          RETURNING org_id`,
    args: [orgId, appId],
  });
  invalidateMemberOrgCaches();
  if (claim.rows.length > 0) return true;

  const current = await db.execute({
    sql: `SELECT org_id FROM workspace_apps WHERE id = ? LIMIT 1`,
    args: [appId],
  });
  return current.rows[0]?.org_id === orgId;
}

export async function claimWorkspaceAppForOrganization(
  appId: string,
  context: WorkspaceAppAccessContext,
): Promise<boolean> {
  const normalizedAppId = appId.trim();
  const email = normalizedEmail(context.email);
  const orgId = context.orgId?.trim() || null;
  if (!normalizedAppId || !email || !orgId) return false;

  try {
    const db = getDbExec();
    const member = await loadWorkspaceOrgMember(db, orgId, email);
    if (!member || !(await isActiveWorkspaceOrgMember(member, orgId, email))) {
      return false;
    }
    const role = effectiveOrgMemberRole(member.role, orgId, email);
    return role
      ? claimWorkspaceAppOrganization(db, normalizedAppId, orgId, {
          ...member,
          role,
        })
      : false;
  } catch (error) {
    console.error("[workspace-app-access] organization claim failed", error);
    return false;
  }
}

async function isDispatchWorkspaceAppAccessAllowed(
  context: WorkspaceAppAccessContext,
  email: string,
): Promise<boolean> {
  const orgId = context.orgId?.trim() || null;
  if (!orgId) return true;

  try {
    const member = await cachedWorkspaceOrgMember(getDbExec(), orgId, email);
    return Boolean(
      member && (await isActiveWorkspaceOrgMember(member, orgId, email)),
    );
  } catch (error) {
    if (
      isMissingOrganizationTableError(error) &&
      isStandaloneDispatchRuntime()
    ) {
      return true;
    }
    console.error("[workspace-app-access] Dispatch access check failed", error);
    return false;
  }
}

/**
 * Keeps the contract this function has always had: `true`, `false`, or the
 * `"unavailable"` sentinel. Use `checkWorkspaceAppAccess` to learn why a verdict
 * could not be reached.
 */
export async function isWorkspaceAppAccessAllowed(
  appId: string,
  context: WorkspaceAppAccessContext,
): Promise<WorkspaceAppAccessOutcome> {
  const check = await checkWorkspaceAppAccess(appId, context);
  return isWorkspaceAppAccessUnavailable(check)
    ? WORKSPACE_APP_ACCESS_UNAVAILABLE
    : check;
}

export async function checkWorkspaceAppAccess(
  appId: string,
  context: WorkspaceAppAccessContext,
): Promise<WorkspaceAppAccessCheck> {
  const normalizedAppId = appId.trim();
  const email = normalizedEmail(context.email);
  if (!normalizedAppId || !email) {
    return true;
  }
  if (normalizedAppId.toLowerCase() === "dispatch") {
    return isDispatchWorkspaceAppAccessAllowed(context, email);
  }

  if (configuredWorkspaceDirectory()) {
    const locallyEnabled = await localOrganizationAppEnabled(
      normalizedAppId,
      context.orgId?.trim() || null,
    );
    if (locallyEnabled === false) return false;
  }

  const hostedAccess = await hostedWorkspaceAppAccess(
    normalizedAppId,
    context,
    email,
  );
  if (hostedAccess !== null) {
    if (hostedAccess === true) {
      const requestOrgId = context.orgId?.trim() || null;
      if (requestOrgId) {
        const entitlementVerdict = await evaluateOrgAppEntitlementAccess(
          getDbExec(),
          requestOrgId,
          normalizedAppId,
          email,
          () => false,
        );
        if (entitlementVerdict === false) return false;
      }
    }
    return hostedAccess;
  }

  return checkWorkspaceAppRowAccess(normalizedAppId, context, email, true);
}

/**
 * Decides access to a workspace app from this deployment's own app, member and
 * share rows, as {@link checkWorkspaceAppAccess} does once it reaches them, but
 * never asks a hosted directory and never registers or claims an app. A caller
 * who could only be admitted by registering or claiming one is denied.
 */
export async function checkWorkspaceAppAccessFromRows(
  appId: string,
  context: WorkspaceAppAccessContext,
): Promise<boolean> {
  const normalizedAppId = appId.trim();
  const email = normalizedEmail(context.email);
  if (!normalizedAppId || !email) return false;
  return checkWorkspaceAppRowAccess(normalizedAppId, context, email, false);
}

type OrgAppEntitlementRow = {
  owner_email: string;
  status: string;
  access_mode: string;
};

function isMissingOrgEntitlementTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as {
    code?: unknown;
    cause?: { code?: unknown };
    message?: unknown;
  };
  const code = e.code ?? e.cause?.code;
  if (code === "42P01") return true;
  const message = String(e.message ?? "").toLowerCase();
  return (
    message.includes("org_app_entitlements") &&
    (message.includes("does not exist") || message.includes("no such table"))
  );
}

async function cachedOrgAppEntitlement(
  db: DbExec,
  orgId: string,
  appId: string,
): Promise<OrgAppEntitlementRow | null> {
  return workspaceAccessCache<OrgAppEntitlementRow | null>().getOrLoad(
    `entitlement:${orgId}\0${appId}`,
    async () => {
      try {
        const result = await db.execute({
          sql: `SELECT owner_email, status, access_mode
                FROM org_app_entitlements
                WHERE org_id = ? AND app_id = ?
                LIMIT 1`,
          args: [orgId, appId],
        });
        const row = result.rows[0] as Record<string, unknown> | undefined;
        if (!row) return null;
        return {
          owner_email: String(row.owner_email ?? ""),
          status: String(row.status ?? "active"),
          access_mode: String(row.access_mode ?? "restricted"),
        };
      } catch (error) {
        if (isMissingOrgEntitlementTableError(error)) return null;
        throw error;
      }
    },
  );
}

async function evaluateOrgAppEntitlementAccess(
  db: DbExec,
  requestOrgId: string,
  normalizedAppId: string,
  email: string,
  deny: (branch: string, extra?: Record<string, unknown>) => false,
): Promise<boolean | null> {
  const entitlement = await cachedOrgAppEntitlement(
    db,
    requestOrgId,
    normalizedAppId,
  );
  if (!entitlement) return null;
  if (entitlement.status === "disabled") {
    return deny("entitlement-disabled", {
      row: true,
      org: true,
    });
  }
  const member = await cachedWorkspaceOrgMember(db, requestOrgId, email);
  if (
    !member ||
    !(await isActiveWorkspaceOrgMember(member, requestOrgId, email))
  ) {
    return deny("entitlement-not-a-member", {
      row: true,
      org: true,
    });
  }
  const memberRole = effectiveOrgMemberRole(member.role, requestOrgId, email);
  if (!memberRole) return false;
  if (entitlement.access_mode === "all") return true;
  if (normalizedEmail(entitlement.owner_email) === email) return true;
  if (memberRole === "owner" || memberRole === "admin") return true;
  const manifest = getRegisteredAppPermissions(normalizedAppId);
  const subject = formatOpenFgaSubject("user", email);
  if (manifest && manifest.catalog.defaultOrgAccess === "all-members") {
    const object = formatOpenFgaObject(
      appTypeName(normalizedAppId),
      appObjectId(requestOrgId, normalizedAppId),
    );
    const explicitRelations = [
      "creator",
      ...manifest.catalog.relations
        .filter((r) => r.classification === "assignable_role")
        .map((r) => r.relation),
    ];
    const results = await batchCheckAuthz(
      requestOrgId,
      explicitRelations.map((relation) => ({
        user: subject,
        relation,
        object,
      })),
    );
    return results.some((r) => r.allowed)
      ? true
      : deny("entitlement-restricted", { row: true, org: true });
  }
  const objectType = manifest
    ? appTypeName(normalizedAppId)
    : "app_installation";
  const decision = await checkAuthz(requestOrgId, {
    user: subject,
    relation: "can_access",
    object: formatOpenFgaObject(
      objectType,
      appObjectId(requestOrgId, normalizedAppId),
    ),
  });
  if (decision.allowed) return true;
  if (!manifest) {
    const hasLegacyRole = await workspaceAccessCache<boolean>().getOrLoad(
      `legacy-role:${requestOrgId}\0${normalizedAppId}\0${email}`,
      async () => {
        try {
          const roleRes = await db.execute({
            sql: `SELECT 1 FROM app_member_roles
                  WHERE org_id = ? AND app_id = ? AND LOWER(email) = ?
                  LIMIT 1`,
            args: [requestOrgId, normalizedAppId, email],
          });
          return roleRes.rows.length > 0;
        } catch (error) {
          const code =
            error && typeof error === "object"
              ? ((error as { code?: unknown; cause?: { code?: unknown } })
                  .code ??
                (error as { cause?: { code?: unknown } }).cause?.code)
              : undefined;
          if (code !== "42P01") throw error;
          return false;
        }
      },
    );
    if (hasLegacyRole) return true;
  }
  return deny("entitlement-restricted", { row: true, org: true });
}

async function checkWorkspaceAppRowAccess(
  normalizedAppId: string,
  context: WorkspaceAppAccessContext,
  email: string,
  mayWrite: boolean,
): Promise<boolean> {
  // One line per denial naming the branch that denied, so the next person (or the
  // next session) reads the answer instead of adding a fourth hypothesis. 11/5: a
  // fresh account's first action on a configured app was denied and three different
  // upstream repairs changed nothing, because none of them was the denying branch.
  // No email or ids in the line: the app, the branch, and whether an org id and a
  // row were present are enough to reproduce it.
  const deny = (branch: string, extra: Record<string, unknown> = {}): false => {
    try {
      console.warn(
        `[workspace-access] deny ${normalizedAppId} branch=${branch} ${JSON.stringify(extra)}`,
      );
      // coercion-ok: diagnostic log must never change the denial result
    } catch {}
    return false;
  };

  try {
    const db = getDbExec();
    const requestOrgId = context.orgId?.trim() || null;
    if (requestOrgId) {
      const entitlementVerdict = await evaluateOrgAppEntitlementAccess(
        db,
        requestOrgId,
        normalizedAppId,
        email,
        deny,
      );
      if (entitlementVerdict !== null) return entitlementVerdict;
      const manifest = getRegisteredAppPermissions(normalizedAppId);
      if (manifest?.catalog.defaultOrgAccess === "admins-only") {
        const existingApp = await cachedWorkspaceAppRow(db, normalizedAppId);
        const existingAppOrgId =
          typeof existingApp?.org_id === "string"
            ? existingApp.org_id.trim()
            : "";
        if (
          existingApp &&
          (!existingAppOrgId || existingAppOrgId === requestOrgId) &&
          (existingApp.org_enabled === false || existingApp.org_enabled === 0)
        ) {
          return deny("manifest-default-disabled", { row: true, org: true });
        }
        const member = await cachedWorkspaceOrgMember(db, requestOrgId, email);
        if (
          !member ||
          !(await isActiveWorkspaceOrgMember(member, requestOrgId, email))
        ) {
          return deny("manifest-default-not-a-member", {
            row: false,
            org: true,
          });
        }
        const memberRole = effectiveOrgMemberRole(
          member.role,
          requestOrgId,
          email,
        );
        if (!memberRole) return false;
        if (memberRole === "owner" || memberRole === "admin") return true;
        const decision = await checkAuthz(requestOrgId, {
          user: formatOpenFgaSubject("user", email),
          relation: "can_access",
          object: formatOpenFgaObject(
            appTypeName(normalizedAppId),
            appObjectId(requestOrgId, normalizedAppId),
          ),
        });
        return decision.allowed
          ? true
          : deny("manifest-default-restricted", { row: false, org: true });
      }
    }

    let app = await cachedWorkspaceAppRow(db, normalizedAppId);
    if (!app) {
      if (!mayWrite) return deny("no-row-read-only", { row: false });
      const orgId = context.orgId?.trim() || null;
      if (!orgId) return deny("no-row-no-org", { row: false, org: false });
      const member = await loadWorkspaceOrgMember(db, orgId, email);
      if (
        !member ||
        !(await isActiveWorkspaceOrgMember(member, orgId, email))
      ) {
        return deny("no-row-not-a-member", { row: false, org: true });
      }
      const role = effectiveOrgMemberRole(member.role, orgId, email);
      if (
        role === "member" &&
        (await registerConfiguredWorkspaceApp(db, normalizedAppId))
      ) {
        // A concurrent insert may have won with a private or owned row.
        app = await cachedWorkspaceAppRow(db, normalizedAppId);
        if (!app)
          return deny("no-row-after-registration", { row: false, org: true });
      } else {
        return role
          ? claimWorkspaceAppOrganization(db, normalizedAppId, orgId, {
              ...member,
              role,
            })
          : false;
      }
    }

    const ownerEmail = normalizedEmail(
      typeof app.owner_email === "string" ? app.owner_email : "",
    );
    const resourceOrgId =
      (typeof app.org_id === "string" ? app.org_id : "").trim() || null;
    const orgId = context.orgId?.trim() || null;
    const sameOrg = !!resourceOrgId && resourceOrgId === orgId;
    const orgEnabled =
      app.org_enabled !== false &&
      app.org_enabled !== 0 &&
      app.org_enabled !== "false" &&
      app.org_enabled !== "0";
    const canClaimCallerOrg =
      !resourceOrgId && !ownerEmail && app.visibility === "org" && !!orgId;

    if (sameOrg && !orgEnabled) return false;
    if (ownerEmail === email && (!resourceOrgId || sameOrg)) return true;
    // A deployment-configured workspace app (from AGENT_NATIVE_WORKSPACE_APPS_JSON)
    // is the workspace's own app, shared by every organization, not a resource
    // one org owns exclusively. A registered app another org claimed stays
    // open to any active member; app data stays scoped to the caller's
    // organization and user. The claiming org keeps ownership for access
    // administration.
    const sharedConfiguredApp =
      !sameOrg &&
      !!resourceOrgId &&
      configuredWorkspaceAppMetadata(normalizedAppId) !== null;
    // A deployment-configured app is the workspace's own app, shared by every
    // organization — the app switcher lists it as mode "all" for a caller whose org
    // does not exist yet, and a fresh account's first click lands here before boot
    // has created its personal org. Measured 11/5 (branch=row-shape, row=true,
    // org=false, sharedConfiguredApp=true): requiring an org id denied exactly that
    // caller while every later call allowed them. The caller is already
    // authenticated at this point; only an app this deployment does not configure
    // still needs the org and membership checks below.
    if (sharedConfiguredApp && !orgId) return true;
    if ((!sameOrg && !canClaimCallerOrg && !sharedConfiguredApp) || !orgId)
      return deny("row-shape", {
        row: true,
        org: !!orgId,
        sameOrg,
        canClaim: canClaimCallerOrg,
        sharedConfiguredApp,
      });

    const member = await cachedWorkspaceOrgMember(db, orgId, email);
    if (!member || !(await isActiveWorkspaceOrgMember(member, orgId, email))) {
      return false;
    }
    const memberRole = effectiveOrgMemberRole(member.role, orgId, email);
    if (!memberRole) return false;
    if (canClaimCallerOrg) {
      if (
        memberRole === "member" &&
        configuredWorkspaceApp(normalizedAppId) !== null
      ) {
        return true;
      }
      if (!mayWrite) return deny("claim-read-only", { row: true, org: true });
      if (
        !(await claimWorkspaceAppOrganization(db, normalizedAppId, orgId, {
          ...member,
          role: memberRole,
        }))
      ) {
        return false;
      }
    }
    if (memberRole === "owner" || memberRole === "admin") return true;

    if (app.visibility === "org") return true;
    if (app.visibility !== "private") return false;

    const userShare = await db.execute({
      sql: `SELECT 1 FROM workspace_app_shares
            WHERE resource_id = ? AND principal_type = 'user'
              AND LOWER(principal_id) = ? LIMIT 1`,
      args: [normalizedAppId, email],
    });
    if (userShare.rows.length > 0) return true;

    const orgShare = await db.execute({
      sql: `SELECT 1 FROM workspace_app_shares
            WHERE resource_id = ? AND principal_type = 'org'
              AND principal_id = ? LIMIT 1`,
      args: [normalizedAppId, orgId],
    });
    if (orgShare.rows.length > 0) return true;

    const groupShares = await db.execute({
      sql: `SELECT principal_id FROM workspace_app_shares
            WHERE resource_id = ? AND principal_type = 'group'`,
      args: [normalizedAppId],
    });
    const groupIds = groupShares.rows
      .map((row) =>
        typeof row.principal_id === "string" ? row.principal_id : "",
      )
      .filter(Boolean);
    return workspaceUserGroupsIncludeUser(resourceOrgId, groupIds, email);
  } catch (error) {
    console.error("[workspace-app-access] access check failed", error);
    return false;
  }
}
