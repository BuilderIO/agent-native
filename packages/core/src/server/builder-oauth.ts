import { createHash } from "node:crypto";

import { OAuthError, OAuthErrorCode } from "@modelcontextprotocol/client";

import {
  finishMcpOAuthAuthorization,
  getMcpOAuthConnectionState,
  getMcpOAuthAccessToken,
  McpOAuthReauthorizationRequiredError,
  McpOAuthRefreshUnavailableError,
  markMcpOAuthReconnectRequired,
  readMcpOAuthCredentials,
  resolveMcpOAuthCredentialAccess,
  revokeMcpOAuthCredentials,
  saveMcpOAuthCredentials,
  startMcpOAuthAuthorization,
  validateMcpOAuthCallbackIssuer,
  type McpOAuthCredentialBundle,
  type McpOAuthCredentialAccessBundle,
} from "../mcp-client/oauth-client.js";
import { getOAuthTokens, listOAuthTokenOwners } from "../oauth-tokens/store.js";
import { invalidateAgentEngineStatusCache } from "./agent-engine-status-cache.js";
import { orderCredentialScopes } from "./credential-read-order.js";
import { isPersonalProviderKeyUseRestricted } from "./personal-provider-key-policy.js";

const resolveOrgIdForEmail: (typeof import("../org/context.js"))["resolveOrgIdForEmail"] =
  (...args) =>
    import("../org/context.js").then(({ resolveOrgIdForEmail }) =>
      resolveOrgIdForEmail(...args),
    );

export const BUILDER_OAUTH_ISSUER = "https://mcp.builder.io";
export const BUILDER_OAUTH_RESOURCE = "https://api.builder.io";
export const BUILDER_OAUTH_SCOPE = "builder:ai:invoke";
export const BUILDER_ASSETS_WRITE_SCOPE = "builder:assets:write";
export const BUILDER_CONTENT_READ_SCOPE = "builder:content:read";
export const BUILDER_CONTENT_WRITE_SCOPE = "builder:content:write";
export const BUILDER_OAUTH_SCOPES = [
  BUILDER_OAUTH_SCOPE,
  "builder:agents:run",
  "builder:browser:connect",
  BUILDER_ASSETS_WRITE_SCOPE,
  BUILDER_CONTENT_READ_SCOPE,
  BUILDER_CONTENT_WRITE_SCOPE,
  "builder:projects:read",
  "builder:projects:write",
  "builder:designsystem:read",
  "builder:designsystem:write",
] as const;
export type BuilderOAuthPermissionScope = (typeof BUILDER_OAUTH_SCOPES)[number];

function shouldMarkBuilderReconnectRequiredOnRefreshFailure(
  error: unknown,
): boolean {
  return (
    error instanceof McpOAuthReauthorizationRequiredError ||
    (error instanceof OAuthError &&
      (error.code === OAuthErrorCode.InvalidGrant ||
        error.code === OAuthErrorCode.InvalidClient ||
        error.code === OAuthErrorCode.UnauthorizedClient))
  );
}

const BUILDER_OAUTH_KEY = "builder-general-resource-v1";

const BUILDER_OAUTH_PROTECTED_RESOURCE_METADATA =
  "https://mcp.builder.io/.well-known/oauth-protected-resource/api";

export type BuilderOAuthPendingFlow = {
  codeVerifier: string;
  clientInformation: unknown;
  discoveryState?: unknown;
  redirectUri: string;
};

export type BuilderOAuthScope = "user" | "org";

/**
 * A Builder.io connection as people see it: the organization's shared one, or
 * a member's personal one. Stored as the `org` and `user` OAuth scopes.
 */
export type BuilderConnectionScope = "org" | "personal";

export function builderOAuthScopeFor(
  scope: BuilderConnectionScope,
): BuilderOAuthScope {
  return scope === "org" ? "org" : "user";
}

export function builderConnectionScopeFor(
  scope: BuilderOAuthScope,
): BuilderConnectionScope {
  return scope === "org" ? "org" : "personal";
}

export function isBuilderOrgManagerRole(
  role: string | null | undefined,
): boolean {
  return role === "owner" || role === "admin";
}

/**
 * Owners and admins connect Builder.io for the organization, so they get no
 * personal connection of their own (settings-redesign open question 1). This
 * is the one predicate that encodes that call; the connect and status routes
 * both read it.
 */
export function canRoleConnectPersonalBuilder(
  role: string | null | undefined,
): boolean {
  return !isBuilderOrgManagerRole(role);
}

/**
 * Whether a member's personal Builder.io grant may be used and created. The
 * "Restrict personal API keys" org policy answers here. The reads that pick a
 * request's grant, the status route's `restricted` flag, and personal connect
 * start all call this, so the policy needs no other hook. Throws when the
 * policy cannot be read.
 */
export async function isPersonalBuilderGrantAllowed(input: {
  ownerEmail: string;
  orgId: string | null;
}): Promise<boolean> {
  return !(await isPersonalProviderKeyUseRestricted({
    email: input.ownerEmail,
    orgId: input.orgId,
  }));
}

export type BuilderOAuthSession = {
  accessToken: string;
  expiresAt?: number;
  scopes: string[];
  scope: BuilderOAuthScope;
  /** Opaque identity of the selected stored OAuth credential lane. */
  connectionId?: string;
};

export type BuilderOAuthRequestAccess = BuilderOAuthSession & {
  ownerEmail: string;
};

export type ResolvedBuilderOAuthRequestAccess = Omit<
  BuilderOAuthRequestAccess,
  "connectionId"
> & {
  connectionId: string;
};

// Builder connections follow the same scope policy as legacy Builder keys:
// owner/admin writes are shared with the org, while a member's connection is
// personal and cannot replace the org grant.
function normalizeOwnerEmail(ownerEmail: string): string {
  const email = ownerEmail.trim().toLowerCase();
  if (!email) throw new Error("Builder OAuth owner email is required");
  return email;
}

function userOAuthKey(ownerEmail: string): string {
  const digest = createHash("sha256")
    .update(normalizeOwnerEmail(ownerEmail))
    .digest("hex");
  return `${BUILDER_OAUTH_KEY}:u:${digest}`;
}

function userOwnerOptions(ownerEmail: string) {
  const scopeId = normalizeOwnerEmail(ownerEmail);
  return {
    key: userOAuthKey(scopeId),
    scope: "user" as const,
    scopeId,
    serverUrl: BUILDER_OAUTH_RESOURCE,
  };
}

// Read paths try a member's personal grant first, then the org grant. An
// explicit orgId wins over the user's active org so background work stays
// bound to the organization that authorized it. `forUse` reads pick the grant
// a request runs on, so they skip a personal grant the org policy disallows
// (disconnect still sees it so its owner can remove it), and put the org grant
// first for an owner or admin (`orderCredentialScopes`).
async function resolveBuilderOAuthOptions(
  ownerEmail: string,
  orgId?: string | null,
  {
    forUse = false,
    orgOnly = false,
  }: { forUse?: boolean; orgOnly?: boolean } = {},
) {
  const email = normalizeOwnerEmail(ownerEmail);
  const userOptions = userOwnerOptions(email);
  const resolvedOrgId =
    orgOnly && orgId === undefined
      ? null
      : orgId === undefined
        ? await resolveOrgIdForEmail(email)
        : orgId?.trim() || null;
  if (orgOnly) return resolvedOrgId ? [orgOwnerOptions(resolvedOrgId)] : [];
  const personalAllowed =
    !forUse ||
    (await isPersonalBuilderGrantAllowed({
      ownerEmail: email,
      orgId: resolvedOrgId,
    }));
  const personal = personalAllowed ? [userOptions] : [];
  const org = resolvedOrgId ? [orgOwnerOptions(resolvedOrgId)] : [];
  const options = [...personal, ...org];
  return forUse
    ? orderCredentialScopes(options, resolvedOrgId, email)
    : options;
}

async function resolveBuilderOAuthOptionsForScope(
  ownerEmail: string,
  scope: BuilderOAuthScope,
  orgId?: string | null,
) {
  if (scope === "user") return [userOwnerOptions(ownerEmail)];
  const resolvedOrgId =
    orgId === undefined
      ? await resolveOrgIdForEmail(ownerEmail)
      : orgId?.trim() || null;
  return resolvedOrgId ? [orgOwnerOptions(resolvedOrgId)] : [];
}

async function writeBuilderOAuthOptions(input: {
  ownerEmail: string;
  orgId?: string | null;
  role?: string | null;
  scope?: BuilderOAuthScope;
}) {
  if (input.scope === "user") return userOwnerOptions(input.ownerEmail);
  if (input.scope === "org") {
    // An explicit org write must never fall back to personal custody: that
    // is how a grant meant for everyone would silently shadow nobody's.
    const orgId =
      input.orgId?.trim() || (await resolveOrgIdForEmail(input.ownerEmail));
    if (!orgId) {
      throw new Error(
        "An organization is required to save the shared Builder connection",
      );
    }
    return orgOwnerOptions(orgId);
  }
  if (isBuilderOrgManagerRole(input.role)) {
    const orgId =
      input.orgId?.trim() || (await resolveOrgIdForEmail(input.ownerEmail));
    if (orgId) return orgOwnerOptions(orgId);
  }
  return userOwnerOptions(input.ownerEmail);
}

function orgOwnerOptions(orgId: string) {
  return {
    key: builderOAuthKey(orgId),
    scope: "org" as const,
    scopeId: orgId,
    serverUrl: BUILDER_OAUTH_RESOURCE,
  };
}

function builderOAuthKey(orgId: string): string {
  const digest = createHash("sha256").update(orgId).digest("hex");
  return `${BUILDER_OAUTH_KEY}:o:${digest}`;
}

/**
 * RFC 6749 §5.1 lets a token response omit `scope` when the grant matches what
 * was requested. Record what this flow asked for, so a stored credential always
 * states its own scopes: inferring them later cannot tell a new two-scope grant
 * from a pre-change AI-only one, and either guess is wrong for the other.
 */
function withRecordedScopes(
  credentials: McpOAuthCredentialBundle,
): McpOAuthCredentialBundle {
  if (typeof credentials.tokens.scope === "string") return credentials;
  return {
    ...credentials,
    tokens: { ...credentials.tokens, scope: BUILDER_OAUTH_SCOPES.join(" ") },
  };
}

// Builder's token endpoint always sets `scope`, and `withRecordedScopes` backs
// that up for anything this flow stores, so an absent claim can only be a grant
// predating both. Those were AI-only and must not be credited with an upload
// scope the user never consented to.
function scopesFrom(credentials: McpOAuthCredentialAccessBundle): string[] {
  const declared = credentials.tokens.scope;
  if (typeof declared !== "string") return [BUILDER_OAUTH_SCOPE];
  return declared.split(/\s+/).filter(Boolean);
}

function resourceUrlsMatch(left: string, right: string): boolean {
  try {
    return new URL(left).href === new URL(right).href;
  } catch {
    return left === right;
  }
}

function isBuilderDiscoveryState(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const discovery = value as {
    authorizationServerUrl?: unknown;
    authorizationServerMetadata?: { issuer?: unknown };
    resourceMetadata?: { resource?: unknown };
  };
  const resource = discovery.resourceMetadata?.resource;
  return (
    discovery.authorizationServerUrl === BUILDER_OAUTH_ISSUER &&
    discovery.authorizationServerMetadata?.issuer === BUILDER_OAUTH_ISSUER &&
    typeof resource === "string" &&
    resourceUrlsMatch(resource, BUILDER_OAUTH_RESOURCE)
  );
}

function isBuilderCredential(
  credentials: McpOAuthCredentialAccessBundle,
): boolean {
  return (
    resourceUrlsMatch(credentials.serverUrl, BUILDER_OAUTH_RESOURCE) &&
    credentials.clientInformation.issuer === BUILDER_OAUTH_ISSUER &&
    credentials.tokens.issuer === BUILDER_OAUTH_ISSUER &&
    isBuilderDiscoveryState(credentials.discoveryState)
  );
}

const ALLOWED_BUILDER_OAUTH_APP_ORIGINS = new Set([
  "https://builder.io",
  "https://beta.builder.io",
  "https://qa.builder.io",
]);

function normalizeAllowedBuilderAppOrigin(
  raw: string | undefined,
): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const origin = new URL(trimmed).origin;
    return ALLOWED_BUILDER_OAUTH_APP_ORIGINS.has(origin) ? origin : null;
  } catch {
    // coercion-ok: malformed optional Builder app origin is ignored.
    return null;
  }
}

function resolveConfiguredBuilderAppOrigin(): string | null {
  for (const key of [
    "BUILDER_APP_HOST",
    "BUILDER_PUBLIC_APP_HOST",
    "BUILDER_APP_URL",
    "BUILDER_ORIGIN",
  ] as const) {
    const raw = process.env[key]; // config-ok: matches Builder host env resolution in builder-browser.ts.
    const origin = normalizeAllowedBuilderAppOrigin(raw);
    if (origin) return origin;
  }
  return null;
}

export async function startBuilderOAuthAuthorization(input: {
  ownerEmail: string;
  redirectUri: string;
  state: string;
  scopes?: readonly string[];
  appOrigin?: string;
}): Promise<{ authorizationUrl: string; pending: BuilderOAuthPendingFlow }> {
  normalizeOwnerEmail(input.ownerEmail);
  return startBuilderOAuthSignIn(input);
}

export async function startBuilderOAuthSignIn(input: {
  redirectUri: string;
  state: string;
  scopes?: readonly string[];
  appOrigin?: string;
}): Promise<{ authorizationUrl: string; pending: BuilderOAuthPendingFlow }> {
  const started = await startMcpOAuthAuthorization({
    serverUrl: BUILDER_OAUTH_RESOURCE,
    redirectUrl: input.redirectUri,
    state: input.state,
    scope: (input.scopes ?? BUILDER_OAUTH_SCOPES).join(" "),
    resourceMetadataUrl: BUILDER_OAUTH_PROTECTED_RESOURCE_METADATA,
  });
  const authorizationUrl = new URL(started.authorizationUrl.toString());
  const appOrigin =
    normalizeAllowedBuilderAppOrigin(input.appOrigin) ??
    resolveConfiguredBuilderAppOrigin();
  if (appOrigin) {
    authorizationUrl.searchParams.set("app_origin", appOrigin);
  }
  return {
    authorizationUrl: authorizationUrl.toString(),
    pending: {
      codeVerifier: started.codeVerifier,
      clientInformation: started.clientInformation,
      discoveryState: started.discoveryState,
      redirectUri: input.redirectUri,
    },
  };
}

export async function exchangeBuilderOAuthAuthorization(input: {
  ownerEmail: string;
  code: string;
  iss?: string;
  pending: BuilderOAuthPendingFlow;
}): Promise<McpOAuthCredentialBundle> {
  return exchangeBuilderOAuthSignIn(input);
}

export async function exchangeBuilderOAuthSignIn(input: {
  code: string;
  iss?: string;
  pending: BuilderOAuthPendingFlow;
}): Promise<McpOAuthCredentialBundle> {
  validateMcpOAuthCallbackIssuer(
    input.pending.discoveryState as never,
    input.iss,
  );
  const result = await finishMcpOAuthAuthorization({
    serverUrl: BUILDER_OAUTH_RESOURCE,
    redirectUrl: input.pending.redirectUri,
    state: "callback-state-validated-by-route",
    codeVerifier: input.pending.codeVerifier,
    clientInformation: input.pending.clientInformation as never,
    discoveryState: input.pending.discoveryState as never,
    authorizationCode: input.code,
    iss: input.iss,
  });
  if (!isBuilderCredential(result.credentials)) {
    throw new Error(
      "Builder OAuth exchange returned credentials for another resource",
    );
  }
  return withRecordedScopes(result.credentials);
}

/**
 * Store a completed grant. An explicit `scope` decides custody outright (the
 * caller has already authorized it); without one, an owner/admin role writes
 * the org grant and anyone else a personal grant.
 */
export async function saveBuilderOAuthCredentials(input: {
  ownerEmail: string;
  orgId?: string | null;
  role?: string | null;
  scope?: BuilderOAuthScope;
  credentials: McpOAuthCredentialBundle;
}): Promise<BuilderOAuthScope> {
  const options = await writeBuilderOAuthOptions(input);
  await saveMcpOAuthCredentials({
    ...options,
    credentials: {
      ...input.credentials,
      connectedAt: Date.now(),
      ...(options.scope === "org"
        ? { connectedBy: normalizeOwnerEmail(input.ownerEmail) }
        : {}),
    },
  });
  invalidateAgentEngineStatusCache();
  return options.scope;
}

export async function finishBuilderOAuthAuthorization(input: {
  ownerEmail: string;
  orgId?: string | null;
  role?: string | null;
  scope?: BuilderOAuthScope;
  code: string;
  iss?: string;
  pending: BuilderOAuthPendingFlow;
}): Promise<void> {
  const credentials = await exchangeBuilderOAuthAuthorization(input);
  await saveBuilderOAuthCredentials({
    ownerEmail: input.ownerEmail,
    orgId: input.orgId,
    role: input.role,
    scope: input.scope,
    credentials,
  });
}

export async function markBuilderOAuthReconnectRequired(
  ownerEmail: string,
  scope?: BuilderOAuthScope,
  orgId?: string | null,
): Promise<void> {
  const options = scope
    ? await resolveBuilderOAuthOptionsForScope(ownerEmail, scope, orgId)
    : await resolveBuilderOAuthOptions(ownerEmail, orgId, { forUse: true });
  for (const candidate of options) {
    if (
      (await getOAuthTokens(
        "mcp",
        candidate.key,
        `${candidate.scope}:${candidate.scopeId}`,
      )) !== null
    ) {
      await markMcpOAuthReconnectRequired(candidate);
      return;
    }
  }
}

export async function getBuilderOAuthSession(
  ownerEmail: string,
  orgId?: string | null,
  requiredScope?: BuilderOAuthPermissionScope,
  access: { forceRefresh?: boolean; orgOnly?: boolean } = {},
): Promise<BuilderOAuthSession | null> {
  let missingRequiredScope = false;
  let transientRefreshFailure: McpOAuthRefreshUnavailableError | null = null;
  for (const options of await resolveBuilderOAuthOptions(ownerEmail, orgId, {
    forUse: true,
    orgOnly: access.orgOnly,
  })) {
    const stored = await getOAuthTokens(
      "mcp",
      options.key,
      `${options.scope}:${options.scopeId}`,
    );
    if (stored === null) continue;
    let accessToken: string | null;
    try {
      accessToken = await getMcpOAuthAccessToken({
        ...options,
        ...(access.forceRefresh !== undefined
          ? { forceRefresh: access.forceRefresh }
          : {}),
        throwOnTransientRefreshFailure: true,
        shouldMarkReconnectRequiredOnRefreshFailure:
          shouldMarkBuilderReconnectRequiredOnRefreshFailure,
      });
    } catch (error) {
      if (!(error instanceof McpOAuthRefreshUnavailableError)) throw error;
      transientRefreshFailure ??= error;
      continue;
    }
    if (!accessToken) continue;
    const credentials = await readMcpOAuthCredentials(options);
    if (!credentials || !isBuilderCredential(credentials)) continue;
    const scopes = scopesFrom(credentials);
    if (requiredScope && !scopes.includes(requiredScope)) {
      missingRequiredScope = true;
      continue;
    }
    return {
      accessToken,
      expiresAt: credentials.tokenExpiresAt,
      scopes,
      scope: options.scope,
      connectionId: options.key,
    };
  }
  if (transientRefreshFailure) throw transientRefreshFailure;
  if (requiredScope && missingRequiredScope) {
    throw new BuilderOAuthScopeError(requiredScope);
  }
  return null;
}

export class BuilderOAuthScopeError extends Error {
  constructor(scope: BuilderOAuthPermissionScope) {
    super(`Builder OAuth connection does not grant ${scope}`);
    this.name = "BuilderOAuthScopeError";
  }
}

export async function hasBuilderOAuthSession(
  ownerEmail: string,
  orgId?: string | null,
  access: { orgOnly?: boolean } = {},
): Promise<boolean> {
  for (const options of await resolveBuilderOAuthOptions(ownerEmail, orgId, {
    forUse: true,
    orgOnly: access.orgOnly,
  })) {
    const stored = await getOAuthTokens(
      "mcp",
      options.key,
      `${options.scope}:${options.scopeId}`,
    );
    if (
      stored !== null &&
      typeof stored === "object" &&
      !Array.isArray(stored) &&
      Object.keys(stored).length > 0
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Whether a grant `hasBuilderOAuthSession` would consider is stored at all,
 * including one this deployment can no longer decrypt. Such a row is not
 * custody, but it is why its owner's Builder requests fail, so status
 * surfaces must ask them to reconnect rather than report never-connected.
 */
export async function hasStoredBuilderOAuthGrantForUse(
  ownerEmail: string,
  orgId?: string | null,
  access: { orgOnly?: boolean } = {},
): Promise<boolean> {
  for (const options of await resolveBuilderOAuthOptions(ownerEmail, orgId, {
    forUse: true,
    orgOnly: access.orgOnly ?? false,
  })) {
    const stored = await getOAuthTokens(
      "mcp",
      options.key,
      `${options.scope}:${options.scopeId}`,
    );
    if (stored !== null) return true;
  }
  return false;
}

export async function hasOwnStoredBuilderOAuthGrantForUse(
  ownerEmail: string,
  orgId?: string | null,
): Promise<boolean> {
  const email = normalizeOwnerEmail(ownerEmail);
  const resolvedOrgId =
    orgId === undefined
      ? await resolveOrgIdForEmail(email)
      : orgId?.trim() || null;
  const options = await resolveBuilderOAuthOptions(email, resolvedOrgId, {
    forUse: true,
  });
  for (const candidate of options) {
    const state = await getMcpOAuthConnectionState(candidate);
    if (state.kind === "missing") continue;
    if (state.kind === "malformed" || !isBuilderCredential(state.credential)) {
      throw new Error("The stored Builder OAuth grant could not be read.");
    }
    if (candidate.scope === "org" && state.credential.connectedBy !== email) {
      continue;
    }
    if (state.kind === "connected") return true;
    if (state.kind === "reconnect_required") continue;
    const accessToken = await getMcpOAuthAccessToken({
      ...candidate,
      throwOnTransientRefreshFailure: true,
      shouldMarkReconnectRequiredOnRefreshFailure:
        shouldMarkBuilderReconnectRequiredOnRefreshFailure,
    });
    if (accessToken) return true;
  }
  return false;
}

/**
 * Read the saved Builder grant without refreshing its access token. The
 * status route and chat preflight need a cheap readiness answer; runtime
 * dispatch owns token refresh and reports a reconnect error if refresh fails.
 */
export async function hasUsableBuilderOAuthSessionForReadiness(
  ownerEmail: string,
  orgId?: string | null,
  requiredScope: BuilderOAuthPermissionScope = BUILDER_OAUTH_SCOPE,
): Promise<boolean> {
  for (const options of await resolveBuilderOAuthOptions(ownerEmail, orgId, {
    forUse: true,
  })) {
    if (
      (await getOAuthTokens(
        "mcp",
        options.key,
        `${options.scope}:${options.scopeId}`,
      )) === null
    ) {
      continue;
    }
    const credentials = await readMcpOAuthCredentials(options);
    if (
      !credentials ||
      !isBuilderCredential(credentials) ||
      credentials.oauthLifecycle?.reconnectReason ||
      !scopesFrom(credentials).includes(requiredScope)
    ) {
      continue;
    }
    return true;
  }
  return false;
}

export async function getBuilderOAuthConnectionScope(
  ownerEmail: string,
  orgId?: string | null,
): Promise<BuilderOAuthScope | null> {
  const session = await getBuilderOAuthSession(ownerEmail, orgId);
  return session?.scope ?? null;
}

export async function getBuilderOAuthStoredScope(
  ownerEmail: string,
  orgId?: string | null,
): Promise<BuilderOAuthScope | null> {
  for (const options of await resolveBuilderOAuthOptions(ownerEmail, orgId)) {
    const stored = await getOAuthTokens(
      "mcp",
      options.key,
      `${options.scope}:${options.scopeId}`,
    );
    if (stored !== null) return options.scope;
  }
  return null;
}

export interface BuilderOAuthGrantSummary {
  /** When this grant was saved; null for grants saved before that was recorded. */
  connectedAt: number | null;
  /** The grant is stored but unusable until someone reconnects it. */
  needsReconnect: boolean;
}

export interface BuilderOAuthGrants {
  org?: BuilderOAuthGrantSummary;
  personal?: BuilderOAuthGrantSummary & {
    /** Stored, but the org's personal-key restriction keeps it unused. */
    restricted: boolean;
  };
}

async function summarizeBuilderOAuthGrant(options: {
  key: string;
  scope: BuilderOAuthScope;
  scopeId: string;
  serverUrl: string;
}): Promise<BuilderOAuthGrantSummary | null> {
  const stored = await getOAuthTokens(
    "mcp",
    options.key,
    `${options.scope}:${options.scopeId}`,
  );
  if (stored === null) return null;
  const credentials = await readMcpOAuthCredentials(options);
  // A stored row that no longer reads as a Builder grant still exists and
  // still wins custody, so it must surface as needing reconnect, not vanish.
  if (!credentials || !isBuilderCredential(credentials)) {
    return { connectedAt: null, needsReconnect: true };
  }
  return {
    connectedAt:
      typeof credentials.connectedAt === "number"
        ? credentials.connectedAt
        : null,
    needsReconnect: Boolean(credentials.oauthLifecycle?.reconnectReason),
  };
}

/**
 * Which Builder grants exist for this caller, each read on its own: the org's
 * shared grant and the caller's personal grant. Unlike the session readers,
 * one grant never hides the other here.
 */
export async function getBuilderOAuthGrants(
  ownerEmail: string,
  orgId?: string | null,
): Promise<BuilderOAuthGrants> {
  const email = normalizeOwnerEmail(ownerEmail);
  const resolvedOrgId =
    orgId === undefined
      ? await resolveOrgIdForEmail(email)
      : orgId?.trim() || null;
  const [personal, org] = await Promise.all([
    summarizeBuilderOAuthGrant(userOwnerOptions(email)),
    resolvedOrgId
      ? summarizeBuilderOAuthGrant(orgOwnerOptions(resolvedOrgId))
      : null,
  ]);
  const grants: BuilderOAuthGrants = {};
  if (org) grants.org = org;
  if (personal) {
    grants.personal = {
      ...personal,
      restricted: !(await isPersonalBuilderGrantAllowed({
        ownerEmail: email,
        orgId: resolvedOrgId,
      })),
    };
  }
  return grants;
}

export async function hasStoredBuilderOAuthGrant(
  ownerEmail: string,
  scope: BuilderOAuthScope,
  orgId?: string | null,
): Promise<boolean> {
  for (const options of await resolveBuilderOAuthOptionsForScope(
    ownerEmail,
    scope,
    orgId,
  )) {
    const stored = await getOAuthTokens(
      "mcp",
      options.key,
      `${options.scope}:${options.scopeId}`,
    );
    if (stored !== null) return true;
  }
  return false;
}

/**
 * Which of `ownerEmails` have a personal Builder.io OAuth grant stored, in a
 * bounded number of reads. Same presence rule as `hasStoredBuilderOAuthGrant`
 * with scope "user".
 */
export async function listUsersWithStoredBuilderOAuthGrant(
  ownerEmails: readonly string[],
): Promise<Set<string>> {
  const expected = new Map<string, { email: string; owner: string }>();
  for (const email of ownerEmails) {
    const options = userOwnerOptions(email);
    expected.set(options.key, {
      email,
      owner: `${options.scope}:${options.scopeId}`,
    });
  }
  const holders = new Set<string>();
  for (const row of await listOAuthTokenOwners("mcp", [...expected.keys()])) {
    const match = expected.get(row.accountId);
    if (match && row.owner === match.owner) holders.add(match.email);
  }
  return holders;
}

export async function resolveBuilderOAuthRequestAccess(input: {
  ownerEmail: string;
  requiredScope: BuilderOAuthPermissionScope;
  orgId?: string | null;
}): Promise<BuilderOAuthRequestAccess | null> {
  const session = await getBuilderOAuthSession(
    input.ownerEmail,
    input.orgId,
    input.requiredScope,
  );
  if (!session) return null;
  return { ...session, ownerEmail: input.ownerEmail.trim().toLowerCase() };
}

export type BuilderOAuthRequestAccessState =
  | { kind: "not_connected" }
  | { kind: "unusable" }
  /**
   * Every stored grant is ciphertext this process's key cannot open. Signing in
   * again would work, but so would the key that saved it, so it must not read
   * as an expired sign-in.
   */
  | { kind: "unreadable" }
  | { kind: "available"; access: ResolvedBuilderOAuthRequestAccess };

/** Resolve grant custody and request access together for model dispatch. */
export async function resolveBuilderOAuthRequestAccessState(input: {
  ownerEmail: string;
  requiredScope: BuilderOAuthPermissionScope;
  orgId?: string | null;
  forceRefresh?: boolean;
  connectionId?: string;
}): Promise<BuilderOAuthRequestAccessState> {
  const ownerEmail = normalizeOwnerEmail(input.ownerEmail);
  const options = await resolveBuilderOAuthOptions(ownerEmail, input.orgId, {
    forUse: true,
  });
  const candidates =
    input.connectionId !== undefined
      ? options.filter((candidate) => candidate.key === input.connectionId)
      : options;
  let storedGrant = input.connectionId !== undefined;
  let unreadable = false;
  let unusable = false;
  let transientRefreshFailure = false;

  for (const candidate of candidates) {
    const resolved = await resolveMcpOAuthCredentialAccess({
      ...candidate,
      forceRefresh: input.forceRefresh ?? false,
      shouldMarkReconnectRequiredOnRefreshFailure:
        shouldMarkBuilderReconnectRequiredOnRefreshFailure,
    });
    if (resolved.refreshFailure === "transient") {
      transientRefreshFailure = true;
      continue;
    }
    if (resolved.state.kind === "missing") continue;
    storedGrant = true;
    if (
      resolved.state.kind === "malformed" &&
      resolved.state.reason === "unreadable"
    ) {
      unreadable = true;
      continue;
    }
    if (
      resolved.state.kind !== "connected" ||
      !resolved.accessToken ||
      !isBuilderCredential(resolved.state.credential)
    ) {
      unusable = true;
      continue;
    }

    const scopes = scopesFrom(resolved.state.credential);
    if (!scopes.includes(input.requiredScope)) {
      unusable = true;
      continue;
    }
    return {
      kind: "available",
      access: {
        accessToken: resolved.accessToken,
        ...(resolved.state.credential.tokenExpiresAt !== undefined
          ? { expiresAt: resolved.state.credential.tokenExpiresAt }
          : {}),
        scopes,
        scope: candidate.scope,
        connectionId: candidate.key,
        ownerEmail,
      },
    };
  }

  if (transientRefreshFailure) throw new McpOAuthRefreshUnavailableError();
  if (!storedGrant) return { kind: "not_connected" };
  return unreadable && !unusable
    ? { kind: "unreadable" }
    : { kind: "unusable" };
}

export async function deleteBuilderOAuthSession(
  ownerEmail: string,
  scope?: BuilderOAuthScope,
  orgId?: string | null,
): Promise<{ localDeleted: boolean; remoteRevoked: boolean }> {
  const options = scope
    ? await resolveBuilderOAuthOptionsForScope(ownerEmail, scope, orgId)
    : await resolveBuilderOAuthOptions(ownerEmail, orgId);
  let selected: (typeof options)[number] | null = null;
  for (const candidate of options) {
    if (
      (await getOAuthTokens(
        "mcp",
        candidate.key,
        `${candidate.scope}:${candidate.scopeId}`,
      )) !== null
    ) {
      selected = candidate;
      break;
    }
  }
  if (!selected) return { localDeleted: false, remoteRevoked: false };
  const result = await revokeMcpOAuthCredentials(selected);
  if (result.local === "deleted") invalidateAgentEngineStatusCache();
  return {
    localDeleted: result.local === "deleted",
    remoteRevoked: result.remote === "succeeded",
  };
}
