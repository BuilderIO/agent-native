import { createHash } from "node:crypto";

import {
  CREDENTIAL_STORE_UNAVAILABLE_ERROR_CODE,
  GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
} from "../agent/engine/credential-errors.js";
import {
  credentialFailureProvider,
  ProviderAuthenticationError,
} from "../agent/engine/provider-auth-error.js";
import { getAppConfig } from "../app-config/index.js";
import { getDbExec, isLocalDatabase } from "../db/client.js";
import { isTransientDatabaseError } from "../db/errors.js";
import { AppSecretDecryptionError } from "../secrets/errors.js";
import type { ReadSecretResult } from "../secrets/storage.js";
import { getOrgSetting } from "../settings/org-settings.js";
import { ForbiddenError } from "../sharing/errors.js";
import { BUILDER_CREDENTIAL_KEYS } from "./builder-credential-keys.js";
import {
  BuilderOAuthScopeError,
  BUILDER_OAUTH_SCOPE,
  getBuilderOAuthSession,
  hasBuilderOAuthSession,
  hasStoredBuilderOAuthGrantForUse,
} from "./builder-oauth.js";
import {
  BUILDER_CONNECTION_CHOICE,
  readsSharedCredentialFirst,
} from "./credential-read-order.js";
import { decideCredentialWriteScope } from "./credential-write-scope.js";
import {
  isFusionPreviewRuntime,
  isHostedWorkspaceRuntime,
} from "./deployment-protection.js";
import {
  isPersonalProviderKeyUseRestricted,
  isPersonalProviderPolicyKey,
  personalRunBuilderGatewayOrgId,
  personalRunProviderKeyOrgId,
} from "./personal-provider-key-policy.js";
import { PublicServerError } from "./public-server-error.js";
export {
  isHostedWorkspaceRuntime,
  resolveVercelDeploymentProtectionHeaders,
} from "./deployment-protection.js";
import {
  getRequestContext,
  getRequestUserEmail,
  getRequestOrgId,
  getRequestBuilderStorageCredentialOrgId,
} from "./request-context.js";

const DISPATCH_VAULT_ACCESS_SETTINGS_KEY = "dispatch-vault-access-settings";

type DesignatedVaultFallbackAccess =
  | { status: "allowed" }
  | {
      status: "denied";
      reason: "missing-app-id" | "no-active-grant";
    }
  | { status: "unavailable"; cause: unknown };

async function canReadDesignatedVaultFallback(
  vaultOrgId: string,
  credentialKey: string,
): Promise<DesignatedVaultFallbackAccess> {
  const access = await getOrgSetting(
    vaultOrgId,
    DISPATCH_VAULT_ACCESS_SETTINGS_KEY,
  );
  if (access?.mode !== "manual") return { status: "allowed" };

  const app = getAppConfig().app;
  const appId = app.workspaceId ?? app.id ?? app.name;
  if (!appId) {
    return { status: "denied", reason: "missing-app-id" };
  }

  try {
    const result = await getDbExec().execute({
      // A grant names its key itself; legacy grants without `credential_key`
      // match nothing until they are backfilled.
      sql: `SELECT 1
        FROM vault_grants
        WHERE org_id = ?
          AND app_id = ?
          AND status = 'active'
          AND credential_key = ?
        LIMIT 1`,
      args: [vaultOrgId, appId, credentialKey],
    });
    return result.rows.length > 0
      ? { status: "allowed" }
      : { status: "denied", reason: "no-active-grant" };
  } catch (cause) {
    // A missing/unreadable grant table must fail closed. The app can still
    // resolve a locally scoped credential or retry after the store recovers.
    return { status: "unavailable", cause };
  }
}

/**
 * The `app_secrets` row a Builder key-pair write or delete targets, by the
 * role table every Builder save path shares (`decideCredentialWriteScope`).
 * Callers have already authorized the write and checked the personal-key
 * policy.
 */
export function resolveCredentialWriteScope(
  email: string,
  orgId: string | null | undefined,
  role: string | null | undefined,
): { scope: "user" | "org"; scopeId: string } {
  const decision = decideCredentialWriteScope({
    action: "connect",
    role,
    orgId,
    requestedScope: null,
    personalAllowed: true,
  });
  return "scope" in decision && decision.scope === "org" && orgId
    ? { scope: "org", scopeId: orgId }
    : { scope: "user", scopeId: email };
}

export class FeatureNotConfiguredError extends Error {
  readonly statusCode = 400;
  readonly errorCode = "feature_not_configured";
  readonly requiredCredential: string;
  readonly builderConnectUrl?: string;
  readonly byokDocsUrl?: string;

  constructor(opts: {
    requiredCredential: string;
    message?: string;
    builderConnectUrl?: string;
    byokDocsUrl?: string;
  }) {
    super(
      opts.message ??
        `Feature requires credential "${opts.requiredCredential}". Use Builder.io (free tier available) or set your own key.`,
    );
    this.name = "FeatureNotConfiguredError";
    this.requiredCredential = opts.requiredCredential;
    this.builderConnectUrl = opts.builderConnectUrl;
    this.byokDocsUrl = opts.byokDocsUrl;
  }
}

/**
 * A credential-store availability failure. Failed lookups are distinct from
 * absent credentials; only availability failures should invite a timed retry.
 */
export class CredentialStoreUnavailableError extends PublicServerError {
  readonly statusCode = 503;
  readonly headers = { "Retry-After": "5" };
  readonly data = { code: CREDENTIAL_STORE_UNAVAILABLE_ERROR_CODE };
  readonly errorCode = CREDENTIAL_STORE_UNAVAILABLE_ERROR_CODE;
  readonly retryable = true;

  constructor(cause?: unknown) {
    super(
      "Could not read your saved connections. Try again, or reconnect the connection if the issue continues.",
      { cause },
    );
    this.name = "CredentialStoreUnavailableError";
  }
}

export class CredentialStoreLookupError extends PublicServerError {
  readonly statusCode = 500;
  readonly errorCode = "credential_store_lookup_failed";
  readonly data = { code: this.errorCode };
  readonly retryable = false;

  constructor(cause: unknown) {
    super(
      "Could not read your saved connections. Reconnect the connection if the issue continues.",
      { cause },
    );
    this.name = "CredentialStoreLookupError";
  }
}

export function assertCredentialStoreReadable(result: {
  lookupFailed: boolean;
  cause?: unknown;
}): void {
  if (result.cause instanceof ForbiddenError) throw result.cause;
  if (result.lookupFailed) {
    if (
      result.cause instanceof CredentialStoreUnavailableError ||
      result.cause instanceof CredentialStoreLookupError
    ) {
      throw result.cause;
    }
    throw isTransientDatabaseError(result.cause, { source: "database" })
      ? new CredentialStoreUnavailableError(result.cause)
      : new CredentialStoreLookupError(result.cause);
  }
}

/**
 * Read deployment-owned configuration. LLM provider keys have an app-wide
 * fallback policy; user and workspace credentials must use scoped resolvers.
 */
export function readDeployCredentialEnv(key: string): string | undefined {
  if (
    key === "GOOGLE_APPLICATION_CREDENTIALS" &&
    (getRequestContext()?.isSyntheticTraffic === true ||
      isHostedWorkspaceRuntime() ||
      !isDeployCredentialFallbackAllowed())
  ) {
    return undefined;
  }
  if (
    (DEPLOY_LLM_PROVIDER_ENV_KEYS.has(key) ||
      BUILDER_CREDITS_DEPLOY_ENV_KEYS.has(key)) &&
    !canUseDeployCredentialFallbackForRequest(key)
  ) {
    return undefined;
  }
  if (isNetlifyAiGatewayInjected(key)) return undefined;
  return process.env[key] || undefined;
}

const DEPLOY_LLM_PROVIDER_ENV_KEYS = new Set([
  "ANTHROPIC_API_KEY",
  "COHERE_API_KEY",
  "GEMINI_API_KEY",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "GROQ_API_KEY",
  "JEV_API_KEY",
  "MISTRAL_API_KEY",
  "OPENAI_API_KEY",
  "OPENROUTER_API_KEY",
  "TYPESAFE_API_KEY",
  "VOYAGE_API_KEY",
]);

const DEPLOY_LLM_BASE_URL_ENV_KEYS = new Set([
  "ANTHROPIC_BASE_URL",
  "GOOGLE_GEMINI_BASE_URL",
  "OPENAI_BASE_URL",
  "OPENROUTER_BASE_URL",
  "TYPESAFE_BASE_URL",
]);

const NETLIFY_AI_GATEWAY_PATH = "/.netlify/ai";

/**
 * Netlify AI Gateway fills these provider vars at runtime on every credit-based
 * team that has not opted out, billing the deployer's Netlify credits. They
 * are not a model credential the app owner chose, and counting them hides the
 * Connect AI step. Netlify never writes them when the owner set their own, so a
 * match is always the gateway's.
 */
function isNetlifyAiGatewayInjected(key: string): boolean {
  const value = process.env[key]?.trim();
  if (!value) return false;
  if (DEPLOY_LLM_PROVIDER_ENV_KEYS.has(key)) {
    const gatewayKey = process.env.NETLIFY_AI_GATEWAY_KEY?.trim();
    return !!gatewayKey && value === gatewayKey;
  }
  if (DEPLOY_LLM_BASE_URL_ENV_KEYS.has(key)) {
    const gatewayUrl = process.env.NETLIFY_AI_GATEWAY_URL?.trim();
    return (
      value.includes(NETLIFY_AI_GATEWAY_PATH) ||
      (!!gatewayUrl && value.startsWith(gatewayUrl))
    );
  }
  return false;
}

const BUILDER_CREDITS_DEPLOY_ENV_KEYS = new Set([
  "BUILDER_GATEWAY_SPACE_ID",
  "BUILDER_GATEWAY_TOKEN",
]);

const APP_PROVIDED_DEPLOY_CREDENTIAL_KEYS = new Set([
  "EMAIL_FROM",
  "EMAIL_INBOUND_WEBHOOK_SECRET",
  "EMAIL_AGENT_ADDRESS",
  "OPENAI_BASE_URL",
  "OLLAMA_BASE_URL",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "NOTION_CLIENT_ID",
  "NOTION_CLIENT_SECRET",
  // The meeting-recording app's own OAuth client: the workspace sets the pair in
  // deploy configuration, exactly like the Google and Notion clients above, so a
  // signed-in member's connect flow has to read it from the environment.
  "ZOOM_CLIENT_ID",
  "ZOOM_CLIENT_SECRET",
  "GITHUB_INTEGRATION_CLIENT_ID",
  "GITHUB_INTEGRATION_CLIENT_SECRET",
  "SLACK_BOT_TOKEN",
  // Signs events from the deployed Slack app, not the integration owner's identity.
  "SLACK_SIGNING_SECRET",
  "RESEND_API_KEY",
  "SENDGRID_API_KEY",
]);

function isAppProvidedDeployCredentialKey(key: string | undefined): boolean {
  return !!key && APP_PROVIDED_DEPLOY_CREDENTIAL_KEYS.has(key);
}

const MESSAGING_BOT_DEPLOY_CREDENTIAL_PLATFORMS = new Map([
  ["TELEGRAM_BOT_TOKEN", "telegram"],
  ["TELEGRAM_WEBHOOK_SECRET", "telegram"],
  ["WHATSAPP_ACCESS_TOKEN", "whatsapp"],
  ["WHATSAPP_PHONE_NUMBER_ID", "whatsapp"],
  ["WHATSAPP_VERIFY_TOKEN", "whatsapp"],
  ["WHATSAPP_APP_SECRET", "whatsapp"],
  ["MICROSOFT_TEAMS_APP_ID", "microsoft-teams"],
  ["MICROSOFT_TEAMS_APP_PASSWORD", "microsoft-teams"],
  ["MICROSOFT_TEAMS_APP_TENANT_ID", "microsoft-teams"],
  ["MICROSOFT_TEAMS_ALLOWED_TENANT_IDS", "microsoft-teams"],
]);

function messagingBotPlatformForKey(key: string | undefined) {
  return key ? MESSAGING_BOT_DEPLOY_CREDENTIAL_PLATFORMS.get(key) : undefined;
}

/**
 * Whether this deployment's environment variables configure a bot for
 * `platform` that its owner and its replies can use. The first owner of such
 * a bot needs deployment authority, because owning it hands out those
 * credentials.
 */
export function hasDeploymentMessagingBotCredentials(
  platform: string,
): boolean {
  if (isHostedWorkspaceRuntime()) return false;
  for (const [key, keyPlatform] of MESSAGING_BOT_DEPLOY_CREDENTIAL_PLATFORMS) {
    if (keyPlatform === platform && readDeployCredentialEnv(key)) return true;
  }
  return false;
}

function isMessagingBotReplyDelivery(key: string | undefined): boolean {
  const platform = messagingBotPlatformForKey(key);
  const requestContext = getRequestContext();
  return (
    !!platform &&
    !isHostedWorkspaceRuntime() &&
    requestContext?.isIntegrationCaller === true &&
    requestContext.integrationReplyPlatform === platform
  );
}

async function canUseMessagingBotForOwnerOrSetup(
  key: string,
  email: string,
): Promise<boolean> {
  const platform = messagingBotPlatformForKey(key);
  if (!platform || isHostedWorkspaceRuntime() || !readDeployCredentialEnv(key))
    return false;
  const context = getRequestContext();
  if (
    context?.agentRunAnonymous ||
    context?.integration?.principalType === "service"
  )
    return false;
  const { getIntegrationConfig } =
    await import("../integrations/config-store.js");
  const config = await getIntegrationConfig(platform);
  const owner = config?.owner?.trim();
  if (!owner) return context?.integrationSetupPlatform === platform;
  const ownerOrgId = config?.configData.ownerOrgId;
  if (ownerOrgId == null)
    return email.trim().toLowerCase() === owner.toLowerCase();
  if (typeof ownerOrgId !== "string" || getRequestOrgId() !== ownerOrgId)
    return false;
  // An installation can supply an org for an unlinked service principal.
  const { isOrgMember } = await import("../org/membership.js");
  return isOrgMember(ownerOrgId, email);
}

/**
 * Legacy deployment-level credential policy for non-provider call sites.
 * Model-provider env keys use `canUseDeployCredentialFallbackForRequest()` so
 * self-hosted apps and local PGlite development can share an app-owned
 * inference key.
 *
 * @deprecated Use `canUseDeployCredentialFallbackForRequest()` for generic
 * provider secrets. This stricter helper remains for legacy call sites with
 * identity-bearing deploy credentials.
 */
export function isDeployCredentialFallbackAllowed(): boolean {
  if (!isProductionLikeRuntime()) return true;
  return isLocalDatabase();
}

export function canUseDeployCredentialFallbackForRequest(
  key?: string,
): boolean {
  const requestContext = getRequestContext();
  // Synthetic checks must never fall through to a deploy-wide provider key.
  // Anonymous public runs must not consume the deployment owner's key either.
  if (
    requestContext?.isSyntheticTraffic === true ||
    requestContext?.agentRunAnonymous === true
  ) {
    return false;
  }
  if (key && isNetlifyAiGatewayInjected(key)) return false;
  if (key && BUILDER_CREDITS_DEPLOY_ENV_KEYS.has(key)) {
    return isBuilderCreditsPairAllowedInRuntime();
  }
  if (key && DEPLOY_LLM_PROVIDER_ENV_KEYS.has(key)) {
    const hostedWorkspace = isHostedWorkspaceRuntime();
    if (hostedWorkspace && isProductionLikeRuntime()) return false;
    if (isLocalDatabase()) return true;
    return !hostedWorkspace;
  }
  const email = getRequestUserEmail();
  if (!email) return true;
  if (isAppProvidedDeployCredentialKey(key)) return true;
  if (isMessagingBotReplyDelivery(key)) return true;
  if (isHostedWorkspaceRuntime()) return false;
  if (!isProductionLikeRuntime()) return true;
  return isLocalDatabase();
}

export const BUILDER_GATEWAY_TOKEN_ENV_VAR = "BUILDER_GATEWAY_TOKEN";
export const BUILDER_GATEWAY_SPACE_ID_ENV_VAR = "BUILDER_GATEWAY_SPACE_ID";

export { BUILDER_CREDENTIAL_KEYS };

function isBuilderCredentialKey(key: string): boolean {
  return (BUILDER_CREDENTIAL_KEYS as readonly string[]).includes(key);
}

export function hasPlatformRuntimeMarker(): boolean {
  return (
    /^(1|true)$/i.test(process.env.NETLIFY ?? "") ||
    /^(1|true)$/i.test(process.env.VERCEL ?? "") ||
    /^(1|true)$/i.test(process.env.CF_PAGES ?? "") ||
    Boolean(
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.AWS_EXECUTION_ENV ||
      process.env.FUNCTIONS_WORKER_RUNTIME ||
      process.env.K_SERVICE ||
      process.env.RENDER,
    )
  );
}

export function isProductionLikeRuntime(): boolean {
  return process.env.NODE_ENV === "production" || hasPlatformRuntimeMarker();
}

export function isTrustedSelfHostedRuntime(): boolean {
  if (isHostedWorkspaceRuntime()) return false;
  if (!isProductionLikeRuntime()) return true;
  return isLocalDatabase();
}

// Fusion mints the preview pod's pair for the project's own space, so the
// hosted-workspace block on deploy keys must not reach it.
function isBuilderCreditsPairAllowedInRuntime(): boolean {
  return isTrustedSelfHostedRuntime() || isFusionPreviewRuntime();
}

/** Deployed but refused by runtime policy, which is not the same as absent. */
function isBuilderCreditsPairRefusedByRuntime(): boolean {
  return (
    Boolean(process.env[BUILDER_GATEWAY_TOKEN_ENV_VAR]?.trim()) &&
    Boolean(process.env[BUILDER_GATEWAY_SPACE_ID_ENV_VAR]?.trim()) &&
    !isBuilderCreditsPairAllowedInRuntime()
  );
}

export function builderCreditsRefusalStatus(chatEligible: boolean): {
  builderCreditsRefused?: true;
} {
  return !chatEligible && isBuilderCreditsPairRefusedByRuntime()
    ? { builderCreditsRefused: true }
    : {};
}

let warnedBuilderCreditsRefused = false;

/** @internal Test isolation for the once-per-process refusal warning. */
export function resetBuilderCreditsRefusedWarningForTests(): void {
  warnedBuilderCreditsRefused = false;
}

function canUseBuilderDeployCredentialFallbackForRequest(): boolean {
  const email = getRequestUserEmail();
  if (!email) return true;

  const isProductionRuntime = isProductionLikeRuntime();
  const localDevOptIn =
    !isProductionRuntime &&
    /^(1|true)$/i.test(process.env.AGENT_NATIVE_LOCAL_BUILDER_ENV ?? "");

  if (isHostedWorkspaceRuntime() && !localDevOptIn) return false;

  return !isProductionRuntime || isLocalDatabase();
}

function shouldTraceCredentialResolve(): boolean {
  return /^(1|true)$/i.test(
    process.env.AGENT_NATIVE_DEBUG_CREDENTIAL_RESOLVE ??
      process.env.DEBUG_CREDENTIAL_RESOLVE ??
      "",
  );
}

// ---------------------------------------------------------------------------
// Builder credential resolution:
//
//   1. **Request-scoped credentials.** A signed-in user can connect Builder
//      through the CLI-auth flow. Owner/admin connections land at org scope;
//      member/no-org connections land at user scope.
//
//   2. **Deployment fallback.** BUILDER_PRIVATE_KEY in env still makes local
//      and single-tenant deploys work out of the box, but it no longer blocks
//      per-user connect. Request-scoped credentials win whenever present.
//
// To run multi-tenant SaaS: prefer leaving BUILDER_PRIVATE_KEY unset unless a
// shared fallback identity is intentional.
// ---------------------------------------------------------------------------

type BuilderCredentialSource = "user" | "org" | "workspace" | "env";
const BUILDER_CONNECTION_KEYS = [
  "BUILDER_PRIVATE_KEY",
  "BUILDER_PUBLIC_KEY",
] as const;
const BUILDER_CONNECTION_KEY_SET = new Set<string>(BUILDER_CONNECTION_KEYS);
const BUILDER_METADATA_KEYS = BUILDER_CREDENTIAL_KEYS.filter(
  (key) => !BUILDER_CONNECTION_KEY_SET.has(key),
);

interface BuilderResolvedCredentials {
  privateKey: string | null;
  publicKey: string | null;
  userId: string | null;
  orgName: string | null;
  orgKind: string | null;
  subscription: string | null;
  subscriptionLevel: string | null;
  subscriptionName: string | null;
  isEnterprise: boolean | null;
  isFreeAccount: boolean | null;
  source: Exclude<BuilderCredentialSource, "env">;
  optionalMetadataLookupFailure?: "unreadable" | "unavailable";
}

async function isCompleteBuilderConnection(
  creds: BuilderResolvedCredentials,
): Promise<boolean> {
  if (!creds.privateKey || !creds.publicKey) return false;
  const failure = await getBuilderCredentialAuthFailure({
    privateKey: creds.privateKey,
    publicKey: creds.publicKey,
  });
  return !failure;
}

function readOptionalBuilderBoolean(
  value: string | null | undefined,
): boolean | null {
  if (value == null || value === "") return null;
  return /^(1|true)$/i.test(value);
}

function isBuilderAuthToken(value: string | null | undefined): boolean {
  return typeof value === "string" && /^(?:bpk|btk)-/.test(value.trim());
}

async function readBuilderCredentialScope(
  readAppSecrets: typeof import("../secrets/storage.js").readAppSecrets,
  scope: "user" | "org" | "workspace",
  scopeId: string,
): Promise<BuilderResolvedCredentials> {
  const args = { scope, scopeId };
  let optionalMetadataLookupFailure: "unreadable" | "unavailable" | undefined;
  let secrets: Map<string, ReadSecretResult>;
  try {
    secrets = await readAppSecrets({
      keys: BUILDER_CREDENTIAL_KEYS,
      ...args,
    });
  } catch (error) {
    if (!(error instanceof AppSecretDecryptionError)) throw error;

    // A batch failure does not identify which row was unreadable. Re-read the
    // required pair together so corruption there still fails this scope, then
    // isolate optional metadata reads and report their failure separately.
    secrets = await readAppSecrets({ keys: BUILDER_CONNECTION_KEYS, ...args });
    const metadata = await Promise.all(
      BUILDER_METADATA_KEYS.map(async (key) => {
        try {
          return await readAppSecrets({ keys: [key], ...args });
        } catch (metadataError) {
          if (!(metadataError instanceof AppSecretDecryptionError)) {
            throw metadataError;
          }
          optionalMetadataLookupFailure ??= "unreadable";
          return new Map<string, ReadSecretResult>();
        }
      }),
    );
    for (const result of metadata) {
      for (const [key, secret] of result) secrets.set(key, secret);
    }
  }
  const value = (key: string): string | null => secrets.get(key)?.value ?? null;
  return {
    privateKey: value("BUILDER_PRIVATE_KEY"),
    publicKey: value("BUILDER_PUBLIC_KEY"),
    userId: value("BUILDER_USER_ID"),
    orgName: value("BUILDER_ORG_NAME"),
    orgKind: value("BUILDER_ORG_KIND"),
    subscription: value("BUILDER_SUBSCRIPTION"),
    subscriptionLevel: value("BUILDER_SUBSCRIPTION_LEVEL"),
    subscriptionName: value("BUILDER_SUBSCRIPTION_NAME"),
    isEnterprise: readOptionalBuilderBoolean(value("BUILDER_IS_ENTERPRISE")),
    isFreeAccount: readOptionalBuilderBoolean(value("BUILDER_IS_FREE_ACCOUNT")),
    source: scope === "workspace" ? "workspace" : scope,
    ...(optionalMetadataLookupFailure ? { optionalMetadataLookupFailure } : {}),
  };
}

async function resolveOrgIdForRequestEmail(
  email: string,
): Promise<{ orgId: string | null; cause?: unknown }> {
  try {
    const { resolveOrgIdForEmail } = await import("../org/context.js");
    return { orgId: await resolveOrgIdForEmail(email) };
  } catch (err) {
    if (err instanceof ForbiddenError) throw err;
    return { orgId: null, cause: err };
  }
}

function getRequestBuilderCredentialScope(): {
  orgId: string | null | undefined;
  storageOnly: boolean;
} {
  const requestOrgId = getRequestOrgId();
  if (requestOrgId !== undefined) {
    return { orgId: requestOrgId, storageOnly: false };
  }
  const storageOrgId = getRequestBuilderStorageCredentialOrgId();
  return storageOrgId === undefined
    ? { orgId: undefined, storageOnly: false }
    : { orgId: storageOrgId, storageOnly: true };
}

/**
 * A member's personal Builder key pair (user row, or the pre-org solo row) is
 * unused while their org restricts personal API keys. Mirrors the resolvers'
 * org choice: a background identity's explicit org, `null` for none, else the
 * request's org.
 */
function isPersonalBuilderCredentialRestricted(
  email: string,
  identity?: BuilderCredentialLookupIdentity,
  requestOrgId?: string | null,
): Promise<boolean> {
  if (identity === undefined)
    return isPersonalProviderKeyUseRestricted({ email, orgId: requestOrgId });
  if (identity.orgId === null) return Promise.resolve(false);
  const orgId = identity.orgId?.trim();
  return isPersonalProviderKeyUseRestricted(
    orgId ? { email, orgId } : { email },
  );
}

interface ScopedCredentialResult {
  value: string | null;
  source: "user" | "org" | "workspace" | null;
  cause?: unknown;
  lookupFailed: boolean;
  /** A host-managed user with no credential: no fallback may stand in. */
  hostManagedWithoutCredential?: boolean;
}

const NOT_FOUND: ScopedCredentialResult = {
  value: null,
  source: null,
  lookupFailed: false,
};

/**
 * Host hook: an app hosted inside Builder, with Builder as its identity
 * provider, already holds the caller's own Builder credential. When a
 * provider answers for the request's user, every Builder-backed feature (the
 * AI gateway engine, Fusion containers, credits, deploys) uses that
 * credential instead of a stored per-app Builder connection, so Builder sees
 * and authorizes the real user in the real space.
 */
export interface DelegatedBuilderCredentials {
  /** The user's own bearer (e.g. a Builder Firebase ID token). */
  token: string;
  /** The Builder space the user is acting in. */
  spaceId: string;
  userId?: string;
}

/**
 * What a host's provider says about a user:
 * - credentials: the caller's own Builder credential, used for every Builder
 *   feature;
 * - `null`: not a host-managed user, so ordinary stored credentials apply;
 * - `"none"`: a host-managed user with no usable credential right now (it
 *   expired, or was never exchanged). Lookup stops: a shared or stored
 *   credential must never stand in for the user's own, and the host asks them
 *   to sign in again.
 * A provider that throws is an outage, reported as a failed lookup rather than
 * as the absence of a credential.
 * It may answer asynchronously, so a host on serverless can keep the
 * credential in shared storage rather than per-instance memory.
 */
export type DelegatedBuilderCredentialsResult =
  | DelegatedBuilderCredentials
  | null
  | "none";

type DelegatedBuilderCredentialsProvider = (
  email: string,
) =>
  | DelegatedBuilderCredentialsResult
  | Promise<DelegatedBuilderCredentialsResult>;

let delegatedBuilderCredentials: DelegatedBuilderCredentialsProvider | null =
  null;

export function registerDelegatedBuilderCredentials(
  provider: DelegatedBuilderCredentialsProvider | null,
): void {
  delegatedBuilderCredentials = provider;
}

async function resolveScopedBuilderCredential(
  key: string,
  identity?: BuilderCredentialLookupIdentity,
): Promise<ScopedCredentialResult> {
  const email =
    identity === undefined ? getRequestUserEmail() : identity.userEmail?.trim();
  if (!email) return NOT_FOUND;
  // Without a provider (nearly every deployment) this stays synchronous.
  let delegated: DelegatedBuilderCredentialsResult = null;
  if (delegatedBuilderCredentials) {
    try {
      delegated = await delegatedBuilderCredentials(email);
    } catch (cause) {
      // A host's provider failing is an unreadable store like any other: no
      // deployment credential may stand in for the user's own.
      return {
        value: null,
        source: null,
        cause: new CredentialStoreUnavailableError(cause),
        lookupFailed: true,
      };
    }
  }
  if (delegated === "none") {
    return {
      value: null,
      source: null,
      lookupFailed: false,
      hostManagedWithoutCredential: true,
    };
  }
  if (delegated) {
    if (key === "BUILDER_PRIVATE_KEY") {
      return { value: delegated.token, source: "user", lookupFailed: false };
    }
    if (key === "BUILDER_PUBLIC_KEY") {
      return { value: delegated.spaceId, source: "user", lookupFailed: false };
    }
  }

  const traceLookup = shouldTraceCredentialResolve();
  let scopeAttempted = "user";
  let orgLookupCause: unknown;
  try {
    const { readAppSecret } = await import("../secrets/storage.js");
    const requestScope =
      identity === undefined
        ? getRequestBuilderCredentialScope()
        : { orgId: undefined, storageOnly: false };
    const requestOrgId = requestScope.orgId;

    if (requestScope.storageOnly) {
      if (!requestOrgId) return NOT_FOUND;
      for (const scope of ["org", "workspace"] as const) {
        scopeAttempted = scope;
        const secret = await readAppSecret({
          key,
          scope,
          scopeId: requestOrgId,
        });
        if (secret) {
          return {
            value: secret.value,
            source: scope,
            lookupFailed: false,
          };
        }
      }
      return NOT_FOUND;
    }

    const personalRestricted = await isPersonalBuilderCredentialRestricted(
      email,
      identity,
      requestOrgId,
    );

    let orgId: string | null | undefined =
      identity === undefined ? requestOrgId : identity.orgId?.trim();
    let orgSource: "request" | "email-fallback" | "none" = orgId
      ? "request"
      : "none";
    if (
      !orgId &&
      requestOrgId !== null &&
      !(identity !== undefined && identity.orgId === null)
    ) {
      const resolved = await resolveOrgIdForRequestEmail(email);
      orgLookupCause = resolved.cause;
      orgId = resolved.orgId;
      if (orgId) orgSource = "email-fallback";
    }

    // 1. Per-user override: a member's own key overrules the org-shared one
    const readPersonal = async (): Promise<ScopedCredentialResult | null> => {
      if (personalRestricted) return null;
      const userSecret = await readAppSecret({
        key,
        scope: "user",
        scopeId: email,
      });
      if (!userSecret) return null;
      if (traceLookup) {
        console.log(
          `[builder-credential] key=${key} email=${email} scope=user hit=true`,
        );
      }
      return { value: userSecret.value, source: "user", lookupFailed: false };
    };
    if (orgLookupCause !== undefined) {
      return {
        value: null,
        source: null,
        lookupFailed: true,
        cause: orgLookupCause,
      };
    }
    let personal: ScopedCredentialResult | null = null;
    let personalReadError: AppSecretDecryptionError | undefined;
    try {
      personal = await readPersonal();
    } catch (error) {
      if (!(error instanceof AppSecretDecryptionError)) throw error;
      personalReadError = error;
    }
    const orgCredentialFirst =
      Boolean(personal || personalReadError) &&
      (await readsSharedCredentialFirst(key, orgId, email));
    if (personalReadError && !orgCredentialFirst) throw personalReadError;
    if (personal && !orgCredentialFirst) {
      return personal;
    }

    // 2. Per-org shared credential: when one teammate connects Builder
    //    as an owner/admin we write the OAuth result at org scope so
    //    every member of that org gets the AI chat working without
    //    re-running the connect flow. Resolution falls back here
    //    silently — the caller never has to know which scope answered.
    if (orgId) {
      scopeAttempted = "org";
      const orgSecret = await readAppSecret({
        key,
        scope: "org",
        scopeId: orgId,
      });
      if (orgSecret) {
        if (traceLookup) {
          console.log(
            `[builder-credential] key=${key} email=${email} orgId=${orgId} orgSource=${orgSource} scope=org hit=true`,
          );
        }
        return { value: orgSecret.value, source: "org", lookupFailed: false };
      }

      scopeAttempted = "workspace";
      const workspaceSecret = await readAppSecret({
        key,
        scope: "workspace",
        scopeId: orgId,
      });
      if (workspaceSecret) {
        if (traceLookup) {
          console.log(
            `[builder-credential] key=${key} email=${email} orgId=${orgId} orgSource=${orgSource} scope=workspace hit=true`,
          );
        }
        return {
          value: workspaceSecret.value,
          source: "workspace",
          lookupFailed: false,
        };
      }
      if (traceLookup) {
        console.log(
          `[builder-credential] key=${key} email=${email} orgId=${orgId} orgSource=${orgSource} miss tried=user,org,workspace`,
        );
      }
    }
    if (personalReadError) throw personalReadError;
    if (personal) return personal;

    // 3. Solo-workspace fallback: always checked, even when an org id was
    //    found above. Older no-org connect flows wrote here, so a credential
    //    written before the user joined/created an org must not become
    //    unreachable once that org exists.
    scopeAttempted = "workspace-solo";
    const soloWorkspaceSecret = personalRestricted
      ? null
      : await readAppSecret({
          key,
          scope: "workspace",
          scopeId: `solo:${email}`,
        });
    if (soloWorkspaceSecret) {
      if (traceLookup) {
        console.log(
          `[builder-credential] key=${key} email=${email} orgId=${orgId ?? "(none)"} orgSource=${orgSource} scope=workspace-solo hit=true`,
        );
      }
      return {
        value: soloWorkspaceSecret.value,
        source: "workspace",
        lookupFailed: false,
      };
    }
    if (traceLookup) {
      console.log(
        `[builder-credential] key=${key} email=${email} orgId=${orgId ?? "(none)"} orgSource=${orgSource} miss tried=${orgId ? "user,org,workspace,workspace-solo" : "user,workspace-solo"}`,
      );
    }
  } catch (err) {
    if (err instanceof ForbiddenError) throw err;
    if (traceLookup) {
      console.log(
        `[builder-credential] key=${key} email=${email} scope=${scopeAttempted} error=${(err as Error)?.message ?? err}`,
      );
    }
    return {
      value: null,
      source: null,
      lookupFailed: true,
      cause: err,
    };
  }
  return {
    value: null,
    source: null,
    lookupFailed: orgLookupCause !== undefined,
    cause: orgLookupCause,
  };
}

interface ScopedBuilderCredentialsResult {
  creds: BuilderResolvedCredentials | null;
  cause?: unknown;
  /** True when a lookup failed, rather than answering cleanly with "no row". */
  lookupFailed: boolean;
  /** A host-managed user with no credential: no fallback may stand in. */
  hostManagedWithoutCredential?: boolean;
}

export interface BuilderCredentialLookupIdentity {
  userEmail?: string | null;
  orgId?: string | null;
}

async function resolveScopedBuilderCredentials(
  identity?: BuilderCredentialLookupIdentity,
): Promise<ScopedBuilderCredentialsResult> {
  const email =
    identity === undefined ? getRequestUserEmail() : identity.userEmail?.trim();
  if (!email) return { creds: null, lookupFailed: false };
  let delegated: DelegatedBuilderCredentialsResult = null;
  if (delegatedBuilderCredentials) {
    try {
      delegated = await delegatedBuilderCredentials(email);
    } catch (cause) {
      return {
        creds: null,
        cause: new CredentialStoreUnavailableError(cause),
        lookupFailed: true,
      };
    }
  }
  if (delegated === "none") {
    return {
      creds: null,
      lookupFailed: false,
      hostManagedWithoutCredential: true,
    };
  }
  if (delegated) {
    return {
      creds: {
        privateKey: delegated.token,
        publicKey: delegated.spaceId,
        userId: delegated.userId ?? null,
        orgName: null,
        orgKind: null,
        subscription: null,
        subscriptionLevel: null,
        subscriptionName: null,
        isEnterprise: null,
        isFreeAccount: null,
        source: "user",
      },
      lookupFailed: false,
    };
  }

  const traceLookup = shouldTraceCredentialResolve();
  let scopeAttempted = "user";
  let orgLookupCause: unknown;
  try {
    const { prefetchAppSecrets, readAppSecrets } =
      await import("../secrets/storage.js");
    const traceScope = async (
      creds: BuilderResolvedCredentials,
      scopeId: string,
      extra = "",
    ) => {
      if (!traceLookup) return;
      console.log(
        `[builder-credential] scope=${creds.source} scopeId=${scopeId} email=${email}${extra} complete=${await isCompleteBuilderConnection(creds)} private=${Boolean(creds.privateKey)} public=${Boolean(creds.publicKey)}`,
      );
    };

    const requestScope =
      identity === undefined
        ? getRequestBuilderCredentialScope()
        : { orgId: undefined, storageOnly: false };
    const requestOrgId = requestScope.orgId;

    if (requestScope.storageOnly) {
      if (!requestOrgId) return { creds: null, lookupFailed: false };
      for (const scope of ["org", "workspace"] as const) {
        scopeAttempted = scope;
        const creds = await readBuilderCredentialScope(
          readAppSecrets,
          scope,
          requestOrgId,
        );
        await traceScope(creds, requestOrgId);
        if (await isCompleteBuilderConnection(creds)) {
          return { creds, lookupFailed: false };
        }
      }
      return { creds: null, lookupFailed: false };
    }

    const personalRestricted = await isPersonalBuilderCredentialRestricted(
      email,
      identity,
      requestOrgId,
    );

    let orgId: string | null | undefined =
      identity === undefined ? requestOrgId : identity.orgId?.trim();
    let orgSource: "request" | "email-fallback" | "none" = orgId
      ? "request"
      : "none";
    if (
      !orgId &&
      requestOrgId !== null &&
      !(identity !== undefined && identity.orgId === null)
    ) {
      const resolved = await resolveOrgIdForRequestEmail(email);
      orgLookupCause = resolved.cause;
      orgId = resolved.orgId;
      if (orgId) orgSource = "email-fallback";
    }

    const tryPersonal =
      async (): Promise<BuilderResolvedCredentials | null> => {
        if (personalRestricted) return null;
        const userCreds = await readBuilderCredentialScope(
          readAppSecrets,
          "user",
          email,
        );
        await traceScope(userCreds, email);
        return (await isCompleteBuilderConnection(userCreds))
          ? userCreds
          : null;
      };
    const tryOrg = async (): Promise<BuilderResolvedCredentials | null> => {
      if (!orgId) return null;
      scopeAttempted = "org";
      const orgCreds = await readBuilderCredentialScope(
        readAppSecrets,
        "org",
        orgId,
      );
      await traceScope(orgCreds, orgId, ` orgSource=${orgSource}`);
      if (await isCompleteBuilderConnection(orgCreds)) return orgCreds;

      scopeAttempted = "workspace";
      const workspaceCreds = await readBuilderCredentialScope(
        readAppSecrets,
        "workspace",
        orgId,
      );
      await traceScope(workspaceCreds, orgId, ` orgSource=${orgSource}`);
      return (await isCompleteBuilderConnection(workspaceCreds))
        ? workspaceCreds
        : null;
    };

    if (orgLookupCause !== undefined) {
      return { creds: null, lookupFailed: true, cause: orgLookupCause };
    }
    await prefetchAppSecrets({
      keys: BUILDER_CREDENTIAL_KEYS,
      scopes: [
        { scope: "user", scopeId: email },
        ...(orgId
          ? [
              { scope: "org" as const, scopeId: orgId },
              { scope: "workspace" as const, scopeId: orgId },
            ]
          : []),
        { scope: "workspace", scopeId: `solo:${email}` },
      ],
    }).catch(() => undefined);
    let personal: BuilderResolvedCredentials | null = null;
    let personalReadError: AppSecretDecryptionError | undefined;
    try {
      personal = await tryPersonal();
    } catch (error) {
      if (!(error instanceof AppSecretDecryptionError)) throw error;
      personalReadError = error;
    }
    const orgCredentialFirst =
      Boolean(personal || personalReadError) &&
      (await readsSharedCredentialFirst(
        BUILDER_CONNECTION_CHOICE,
        orgId,
        email,
      ));
    if (personalReadError && !orgCredentialFirst) throw personalReadError;
    if (personal && !orgCredentialFirst) {
      return { creds: personal, lookupFailed: false };
    }
    const creds = await tryOrg();
    if (creds) return { creds, lookupFailed: false };
    if (personalReadError) throw personalReadError;
    if (personal) return { creds: personal, lookupFailed: false };

    scopeAttempted = "workspace-solo";
    const soloScopeId = `solo:${email}`;
    if (!personalRestricted) {
      const soloCreds = await readBuilderCredentialScope(
        readAppSecrets,
        "workspace",
        soloScopeId,
      );
      await traceScope(
        soloCreds,
        soloScopeId,
        ` orgId=${orgId ?? "(none)"} orgSource=${orgSource}`,
      );
      if (await isCompleteBuilderConnection(soloCreds)) {
        return { creds: soloCreds, lookupFailed: false };
      }
    }
  } catch (err) {
    if (err instanceof ForbiddenError) throw err;
    if (traceLookup) {
      console.log(
        `[builder-credential] email=${email} scope=${scopeAttempted} credentials error=${(err as Error)?.message ?? err}`,
      );
    }
    return { creds: null, lookupFailed: true, cause: err };
  }
  return {
    creds: null,
    lookupFailed: orgLookupCause !== undefined,
    cause: orgLookupCause,
  };
}

export async function resolveBuilderCredential(
  key: string,
  identity?: BuilderCredentialLookupIdentity,
): Promise<string | null> {
  const scoped = await resolveScopedBuilderCredential(key, identity);
  if (scoped.lookupFailed)
    throw new CredentialStoreUnavailableError(scoped.cause);
  if (scoped.value) return scoped.value;
  if (scoped.hostManagedWithoutCredential) return null;
  const storageOnly =
    identity === undefined && getRequestBuilderCredentialScope().storageOnly;
  const envValue =
    !storageOnly && canUseBuilderDeployCredentialFallbackForRequest()
      ? (readDeployCredentialEnv(key) ?? null)
      : null;
  return envValue;
}

export function isBuilderEnvManaged(): boolean {
  return !!process.env.BUILDER_PRIVATE_KEY;
}

export async function resolveBuilderPrivateKey(
  identity?: BuilderCredentialLookupIdentity,
): Promise<string | null> {
  return resolveBuilderCredential("BUILDER_PRIVATE_KEY", identity);
}

export async function resolveBuilderAuthHeader(): Promise<string | null> {
  const key = await resolveBuilderPrivateKey();
  return key ? `Bearer ${key}` : null;
}

export async function resolveHasBuilderPrivateKey(): Promise<boolean> {
  return !!(await resolveBuilderPrivateKey());
}

export async function resolveHasCompleteBuilderConnection(): Promise<boolean> {
  const { hasUsableBuilderConnection } =
    await import("../agent/engine/registry.js");
  return hasUsableBuilderConnection();
}

/**
 * Resolve where the effective Builder assistant connection came from. This
 * intentionally requires a complete private+public key pair from one scope so
 * status UIs don't report a mixed user/org credential set as connected.
 */
export async function resolveBuilderCredentialSource(): Promise<BuilderCredentialSource | null> {
  const detailed = await resolveBuilderCredentialsDetailed();
  return detailed.source;
}

export interface BuilderCredentialsDetailed {
  privateKey: string | null;
  publicKey: string | null;
  userId: string | null;
  orgName: string | null;
  orgKind: string | null;
  subscription: string | null;
  subscriptionLevel: string | null;
  subscriptionName: string | null;
  isEnterprise: boolean | null;
  isFreeAccount: boolean | null;
  source: BuilderCredentialSource | null;
  /** True when a lookup failed, rather than answering cleanly with "no row". */
  lookupFailed: boolean;
  /** Optional Builder profile metadata failed after the required key pair was read. */
  optionalMetadataLookupFailure?: "unreadable" | "unavailable";
  cause?: unknown;
  /** A host-managed user with no credential: no fallback may stand in. */
  hostManagedWithoutCredential?: boolean;
}

export async function resolveBuilderCredentialsDetailed(
  identity?: BuilderCredentialLookupIdentity,
): Promise<BuilderCredentialsDetailed> {
  const {
    creds: scoped,
    lookupFailed,
    cause,
    hostManagedWithoutCredential,
  } = await resolveScopedBuilderCredentials(identity);
  if (scoped) {
    const {
      privateKey,
      publicKey,
      userId,
      orgName,
      orgKind,
      subscription,
      subscriptionLevel,
      subscriptionName,
      isEnterprise,
      isFreeAccount,
      source,
    } = scoped;
    return {
      privateKey,
      publicKey,
      userId,
      orgName,
      orgKind,
      subscription,
      subscriptionLevel,
      subscriptionName,
      isEnterprise,
      isFreeAccount,
      source,
      lookupFailed: false,
      ...(scoped.optionalMetadataLookupFailure
        ? {
            optionalMetadataLookupFailure: scoped.optionalMetadataLookupFailure,
          }
        : {}),
    };
  }
  if (lookupFailed) {
    return {
      privateKey: null,
      publicKey: null,
      userId: null,
      orgName: null,
      orgKind: null,
      subscription: null,
      subscriptionLevel: null,
      subscriptionName: null,
      isEnterprise: null,
      isFreeAccount: null,
      source: null,
      lookupFailed: true,
      cause,
    };
  }
  if (hostManagedWithoutCredential) {
    return {
      privateKey: null,
      publicKey: null,
      userId: null,
      orgName: null,
      orgKind: null,
      subscription: null,
      subscriptionLevel: null,
      subscriptionName: null,
      isEnterprise: null,
      isFreeAccount: null,
      source: null,
      lookupFailed: false,
      hostManagedWithoutCredential: true,
    };
  }
  const canUseEnv =
    !(
      identity === undefined && getRequestBuilderCredentialScope().storageOnly
    ) && canUseBuilderDeployCredentialFallbackForRequest();
  const privateKey = canUseEnv
    ? (readDeployCredentialEnv("BUILDER_PRIVATE_KEY") ?? null)
    : null;
  const publicKey = canUseEnv
    ? (readDeployCredentialEnv("BUILDER_PUBLIC_KEY") ?? null)
    : null;
  const userId = canUseEnv
    ? (readDeployCredentialEnv("BUILDER_USER_ID") ?? null)
    : null;
  const orgName = canUseEnv
    ? (readDeployCredentialEnv("BUILDER_ORG_NAME") ?? null)
    : null;
  const orgKind = canUseEnv
    ? (readDeployCredentialEnv("BUILDER_ORG_KIND") ?? null)
    : null;
  const subscription = canUseEnv
    ? (readDeployCredentialEnv("BUILDER_SUBSCRIPTION") ?? null)
    : null;
  const subscriptionLevel = canUseEnv
    ? (readDeployCredentialEnv("BUILDER_SUBSCRIPTION_LEVEL") ?? null)
    : null;
  const subscriptionName = canUseEnv
    ? (readDeployCredentialEnv("BUILDER_SUBSCRIPTION_NAME") ?? null)
    : null;
  const isEnterprise = canUseEnv
    ? readOptionalBuilderBoolean(
        readDeployCredentialEnv("BUILDER_IS_ENTERPRISE"),
      )
    : null;
  const isFreeAccount = canUseEnv
    ? readOptionalBuilderBoolean(
        readDeployCredentialEnv("BUILDER_IS_FREE_ACCOUNT"),
      )
    : null;
  // The deploy-level fallback is a candidate scope like any other: a pair the
  // gateway already rejected must not be handed back as the "configured"
  // credential just because no per-user/org row exists to shadow it.
  const envFailure =
    privateKey && publicKey
      ? await getBuilderCredentialAuthFailure({ privateKey, publicKey })
      : null;
  if (envFailure) {
    return {
      privateKey: null,
      publicKey: null,
      userId: null,
      orgName: null,
      orgKind: null,
      subscription: null,
      subscriptionLevel: null,
      subscriptionName: null,
      isEnterprise: null,
      isFreeAccount: null,
      source: null,
      lookupFailed,
      cause,
    };
  }
  return {
    privateKey,
    publicKey,
    userId,
    orgName,
    orgKind,
    subscription,
    subscriptionLevel,
    subscriptionName,
    isEnterprise,
    isFreeAccount,
    source: canUseEnv && privateKey ? "env" : null,
    lookupFailed,
    cause,
  };
}

export async function resolveBuilderCredentials(
  identity?: BuilderCredentialLookupIdentity,
): Promise<{
  privateKey: string | null;
  publicKey: string | null;
  userId: string | null;
  orgName: string | null;
  orgKind: string | null;
  subscription: string | null;
  subscriptionLevel: string | null;
  subscriptionName: string | null;
  isEnterprise: boolean | null;
  isFreeAccount: boolean | null;
  lookupFailed?: boolean;
  optionalMetadataLookupFailure?: "unreadable" | "unavailable";
}> {
  const {
    privateKey,
    publicKey,
    userId,
    orgName,
    orgKind,
    subscription,
    subscriptionLevel,
    subscriptionName,
    isEnterprise,
    isFreeAccount,
    lookupFailed,
    optionalMetadataLookupFailure,
  } = await resolveBuilderCredentialsDetailed(identity);
  return {
    privateKey,
    publicKey,
    userId,
    orgName,
    orgKind,
    subscription,
    subscriptionLevel,
    subscriptionName,
    isEnterprise,
    isFreeAccount,
    ...(lookupFailed ? { lookupFailed: true } : {}),
    ...(optionalMetadataLookupFailure ? { optionalMetadataLookupFailure } : {}),
  };
}

export type BuilderGatewayLane = "identity" | "gateway-deploy";

export interface BuilderGatewayCredentialsDetailed extends BuilderCredentialsDetailed {
  lane: BuilderGatewayLane | null;
}

export async function resolveUsableBuilderGatewayDeployCredentials(): Promise<{
  token: string;
  spaceId: string;
} | null> {
  const token = canUseDeployCredentialFallbackForRequest(
    BUILDER_GATEWAY_TOKEN_ENV_VAR,
  )
    ? readDeployCredentialEnv(BUILDER_GATEWAY_TOKEN_ENV_VAR)
    : undefined;
  const spaceId = canUseDeployCredentialFallbackForRequest(
    BUILDER_GATEWAY_SPACE_ID_ENV_VAR,
  )
    ? readDeployCredentialEnv(BUILDER_GATEWAY_SPACE_ID_ENV_VAR)
    : undefined;
  if (!token || !spaceId) {
    if (
      !warnedBuilderCreditsRefused &&
      isBuilderCreditsPairRefusedByRuntime()
    ) {
      warnedBuilderCreditsRefused = true;
      console.warn(
        "[agent-native] BUILDER_GATEWAY_TOKEN and BUILDER_GATEWAY_SPACE_ID are set, but this runtime does not allow Builder.io credits, so chat will ask for an AI connection.",
      );
    }
    return null;
  }
  const failure = await getProviderCredentialAuthFailure({
    key: BUILDER_GATEWAY_TOKEN_ENV_VAR,
    value: token,
  });
  return failure ? null : { token, spaceId };
}

export function isBuilderGatewayDeployConfigured(): boolean {
  // The preview carries the published site's token but is read by the owner.
  if (isFusionPreviewRuntime()) return false;
  return (
    canUseDeployCredentialFallbackForRequest(BUILDER_GATEWAY_TOKEN_ENV_VAR) &&
    Boolean(readDeployCredentialEnv(BUILDER_GATEWAY_TOKEN_ENV_VAR))
  );
}

export function gatewayLaneUnavailableMessage(ownerFacing: string): string {
  return isBuilderGatewayDeployConfigured()
    ? GATEWAY_UNAVAILABLE_VISITOR_MESSAGE
    : ownerFacing;
}

/**
 * A personal automation run, with no org of its own, for the user a Builder
 * lookup is for: `identity` (or the request) names neither an org nor
 * explicitly none. The org is the one chat would use for that user.
 */
function personalRunBuilderCandidate(
  identity?: BuilderCredentialLookupIdentity,
): { email: string; orgId: string } | undefined {
  if (identity?.orgId !== undefined) return undefined;
  const email =
    identity === undefined ? getRequestUserEmail() : identity.userEmail?.trim();
  const orgId = personalRunBuilderGatewayOrgId(email);
  if (!email || !orgId) return undefined;
  if (
    identity === undefined &&
    getRequestBuilderCredentialScope().storageOnly
  ) {
    return undefined;
  }
  return { email, orgId };
}

/**
 * Whether a Builder lookup is for a personal automation run that may fall back
 * to its org's connection. Synchronous, so every other request skips
 * `resolvePersonalRunBuilderOrgId` without waiting on it.
 */
export function isPersonalRunBuilderLookup(
  identity?: BuilderCredentialLookupIdentity,
): boolean {
  return personalRunBuilderCandidate(identity) !== undefined;
}

function hasOwnBuilderGatewayCredentials(
  own: BuilderGatewayCredentialsDetailed,
): boolean {
  return (
    own.lookupFailed ||
    own.hostManagedWithoutCredential === true ||
    Boolean(own.privateKey && own.publicKey)
  );
}

async function personalRunBuilderFallbackOrgId(
  identity: BuilderCredentialLookupIdentity | undefined,
  own: BuilderGatewayCredentialsDetailed,
): Promise<string | undefined> {
  if (hasOwnBuilderGatewayCredentials(own)) return undefined;
  const candidate = personalRunBuilderCandidate(identity);
  if (!candidate) return undefined;
  // Even an expired personal sign-in is the run's own: it asks to reconnect.
  if (await hasStoredBuilderOAuthGrantForUse(candidate.email, null)) {
    return undefined;
  }
  // So is a single `bpk-` key, which single-key setups still authenticate on.
  if ((await resolveBuilderPrivateKey(identity))?.trim()) return undefined;
  return candidate.orgId;
}

/**
 * The org whose Builder.io connection a personal automation run's model calls
 * use when the run has none of its own: no personal sign-in, even an expired
 * one, and no key pair it can use. It is the org chat would use for the run's
 * creator, so its connection runs their personal automations too, while a run
 * with a connection of its own keeps it.
 */
export async function resolvePersonalRunBuilderOrgId(
  identity?: BuilderCredentialLookupIdentity,
): Promise<string | undefined> {
  if (!personalRunBuilderCandidate(identity)) return undefined;
  return personalRunBuilderFallbackOrgId(
    identity,
    await resolveOwnBuilderGatewayCredentialsDetailed(identity),
  );
}

/** An org's own Builder.io key pair: its org row, else its workspace row. */
async function readOrgBuilderConnection(
  orgId: string,
): Promise<BuilderResolvedCredentials | null> {
  const { readAppSecrets } = await import("../secrets/storage.js");
  for (const scope of ["org", "workspace"] as const) {
    const creds = await readBuilderCredentialScope(
      readAppSecrets,
      scope,
      orgId,
    );
    if (await isCompleteBuilderConnection(creds)) return creds;
  }
  return null;
}

/**
 * Gateway-lane credentials. Fall-through: the request's own Builder connection,
 * then the deployment's credits pair, then the legacy pair, then, for a
 * personal automation run with none of those, its org's connection.
 *
 * Identity-bearing calls (asset upload, design systems, Admin GraphQL, browser
 * agent) must keep using `resolveBuilderCredentials`: a `['gateway']` token 403s
 * on all of them.
 */
export async function resolveBuilderGatewayCredentialsDetailed(
  identity?: BuilderCredentialLookupIdentity,
): Promise<BuilderGatewayCredentialsDetailed> {
  if (!isPersonalRunBuilderLookup(identity)) {
    return resolveOwnBuilderGatewayCredentialsDetailed(identity);
  }
  const own = await resolveOwnBuilderGatewayCredentialsDetailed(identity);
  try {
    const orgId = await personalRunBuilderFallbackOrgId(identity, own);
    const org = orgId ? await readOrgBuilderConnection(orgId) : null;
    return org ? { ...org, lookupFailed: false, lane: "identity" } : own;
  } catch (cause) {
    return { ...own, lookupFailed: true, cause };
  }
}

async function resolveOwnBuilderGatewayCredentialsDetailed(
  identity?: BuilderCredentialLookupIdentity,
): Promise<BuilderGatewayCredentialsDetailed> {
  const scoped = await resolveBuilderCredentialsDetailed(identity);
  // A host-managed user with no credential gets none: the shared gateway
  // deploy credential must not act in their place.
  if (scoped.hostManagedWithoutCredential) return { ...scoped, lane: null };
  if (scoped.source && scoped.source !== "env") {
    return { ...scoped, lane: "identity" };
  }
  if (scoped.privateKey && scoped.publicKey) {
    return { ...scoped, lane: "identity" };
  }
  if (
    identity === undefined &&
    getRequestBuilderCredentialScope().storageOnly
  ) {
    return { ...scoped, lane: null };
  }
  const gateway = await resolveUsableBuilderGatewayDeployCredentials();
  if (gateway) {
    // Same discipline as `resolveBuilderCredential`: a deploy fallback must not
    // turn an unreadable credential store into a clean connected result.
    assertCredentialStoreReadable(scoped);
    return {
      privateKey: gateway.token,
      publicKey: gateway.spaceId,
      userId: null,
      orgName: null,
      orgKind: null,
      subscription: null,
      subscriptionLevel: null,
      subscriptionName: null,
      isEnterprise: null,
      isFreeAccount: null,
      source: "env",
      lookupFailed: scoped.lookupFailed,
      cause: scoped.cause,
      lane: "gateway-deploy",
    };
  }
  return { ...scoped, lane: scoped.source ? "identity" : null };
}

/**
 * @deprecated Use `resolveBuilderGatewayAuth()` instead — it also checks the
 * request owner's Builder OAuth grant, which this key-only shape cannot
 * represent. Kept only so an external caller built against the old export
 * does not break; no code in this repo calls it anymore.
 */
export async function resolveBuilderGatewayCredentials(
  identity?: BuilderCredentialLookupIdentity,
): Promise<{
  privateKey: string | null;
  publicKey: string | null;
  userId: string | null;
  orgName: string | null;
  orgKind: string | null;
  subscription: string | null;
  subscriptionLevel: string | null;
  subscriptionName: string | null;
  isEnterprise: boolean | null;
  isFreeAccount: boolean | null;
}> {
  const {
    privateKey,
    publicKey,
    userId,
    orgName,
    orgKind,
    subscription,
    subscriptionLevel,
    subscriptionName,
    isEnterprise,
    isFreeAccount,
  } = await resolveBuilderGatewayCredentialsDetailed(identity);
  return {
    privateKey,
    publicKey,
    userId,
    orgName,
    orgKind,
    subscription,
    subscriptionLevel,
    subscriptionName,
    isEnterprise,
    isFreeAccount,
  };
}

export interface BuilderGatewayAuth {
  authorization: string;
  /**
   * Send as `x-builder-api-key`. Null for a legacy single-key deployment, or
   * for an OAuth access token: the token itself carries the caller's identity,
   * so the gateway does not require a space id alongside it.
   */
  spaceId: string | null;
  userId: string | null;
}

export class BuilderCredentialLookupError extends Error {
  override readonly cause: unknown;

  constructor(cause?: unknown) {
    super("Builder credential lookup is temporarily unavailable.");
    this.name = "BuilderCredentialLookupError";
    this.cause = cause;
  }
}

export async function resolveHasBuilderGatewayCredential(): Promise<boolean> {
  return Boolean(await resolveBuilderGatewayAuth());
}

export async function resolveBuilderGatewayAuth(
  identity?: BuilderCredentialLookupIdentity,
): Promise<BuilderGatewayAuth | null> {
  const ownerEmail =
    identity === undefined ? getRequestUserEmail() : identity.userEmail?.trim();
  const credentialScope =
    identity === undefined
      ? getRequestBuilderCredentialScope()
      : { orgId: identity.orgId, storageOnly: false };
  let orgId = credentialScope.orgId;
  let orgOnly = credentialScope.storageOnly;
  let hasOAuthSession = false;
  if (ownerEmail) {
    try {
      hasOAuthSession = orgOnly
        ? await hasBuilderOAuthSession(ownerEmail, orgId, { orgOnly: true })
        : await hasBuilderOAuthSession(ownerEmail, orgId);
      const fallbackOrgId =
        hasOAuthSession || !isPersonalRunBuilderLookup(identity)
          ? undefined
          : await resolvePersonalRunBuilderOrgId(identity);
      if (fallbackOrgId) {
        orgId = fallbackOrgId;
        orgOnly = true;
        hasOAuthSession = await hasBuilderOAuthSession(ownerEmail, orgId, {
          orgOnly: true,
        });
      }
    } catch (error) {
      if (error instanceof ForbiddenError) throw error;
      throw new BuilderCredentialLookupError(error);
    }
  }
  if (ownerEmail && hasOAuthSession) {
    try {
      const session = orgOnly
        ? await getBuilderOAuthSession(ownerEmail, orgId, BUILDER_OAUTH_SCOPE, {
            orgOnly: true,
          })
        : await getBuilderOAuthSession(ownerEmail, orgId, BUILDER_OAUTH_SCOPE);
      return session
        ? {
            authorization: `Bearer ${session.accessToken}`,
            spaceId: null,
            userId: null,
          }
        : null;
    } catch (error) {
      if (error instanceof ForbiddenError) throw error;
      if (error instanceof BuilderOAuthScopeError) return null;
      throw new BuilderCredentialLookupError(error);
    }
  }
  try {
    const creds = await resolveBuilderGatewayCredentialsDetailed(identity);
    if (creds.lookupFailed) {
      throw new BuilderCredentialLookupError(creds.cause);
    }
    const token = creds.privateKey?.trim();
    const spaceId = creds.publicKey?.trim();
    if (token && spaceId) {
      return {
        authorization: `Bearer ${token}`,
        spaceId,
        userId: creds.userId?.trim() || null,
      };
    }
    // Single-key deployments predate the space id and still authenticate on a
    // `bpk-` private key alone. A gateway token never reaches this branch — its
    // pair is required above.
    const legacyKey = (await resolveBuilderPrivateKey(identity))?.trim();
    return legacyKey
      ? { authorization: `Bearer ${legacyKey}`, spaceId: null, userId: null }
      : null;
  } catch (error) {
    if (error instanceof CredentialStoreUnavailableError) {
      throw new BuilderCredentialLookupError(error);
    }
    throw error;
  }
}

/**
 * Both auth-failure markers below are fingerprinted on the credential VALUE, so
 * a rotated or corrected credential never matches the old marker and is usable
 * immediately — the TTL is not what unpins it. The TTL covers only the case
 * where the SAME value starts working again: a plan upgrade, a re-enabled
 * gateway, a transient upstream 401.
 *
 * Re-admitting on a flat timer means a credential that is simply wrong is
 * retested on that cadence forever, and each retest is paid for by whichever
 * user's turn happens to land first — they get a 401 while the next lane serves
 * everyone after them. That is the whole shape of the recurring "the saved
 * provider key was rejected" report. Back off per consecutive strike so a dead
 * credential stops costing a turn every quarter hour, while one that genuinely
 * recovers is still retried within the day.
 */
const AUTH_FAILURE_MAX_TTL_MS = 24 * 60 * 60 * 1000;
const AUTH_FAILURE_MAX_STRIKES = 8;

function authFailureStrikes(row: Record<string, unknown> | null): number {
  const raw = row?.strikes;
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 1
    ? Math.min(Math.floor(raw), AUTH_FAILURE_MAX_STRIKES)
    : 1;
}

function authFailureTtlMs(
  baseTtlMs: number,
  row: Record<string, unknown> | null,
): number {
  return Math.min(
    baseTtlMs * 2 ** (authFailureStrikes(row) - 1),
    AUTH_FAILURE_MAX_TTL_MS,
  );
}

async function nextAuthFailureStrikes(settingKey: string): Promise<number> {
  const { getSetting } = await import("../settings/store.js");
  const prior = await getSetting(settingKey, { bypassCache: true });
  return Math.min(
    authFailureStrikes(prior) + (prior ? 1 : 0),
    AUTH_FAILURE_MAX_STRIKES,
  );
}

const BUILDER_AUTH_FAILURE_SETTING_PREFIX = "builder-auth-failure:";
export const BUILDER_AUTH_FAILURE_TTL_MS = 15 * 60 * 1000;

export interface BuilderCredentialAuthFailure {
  fingerprint: string;
  message: string;
  provider?: string;
  status?: number;
  code?: string;
  at: number;
  ownerEmail?: string | null;
  orgId?: string | null;
}

export function builderCredentialFingerprint(
  privateKey?: string | null,
  publicKey?: string | null,
): string | null {
  if (!privateKey || !publicKey) return null;
  return createHash("sha256")
    .update(privateKey)
    .update("\0")
    .update(publicKey)
    .digest("hex")
    .slice(0, 24);
}

function builderAuthFailureSettingKey(fingerprint: string): string {
  return `${BUILDER_AUTH_FAILURE_SETTING_PREFIX}${fingerprint}`;
}

export async function getBuilderCredentialAuthFailure(
  creds: {
    privateKey?: string | null;
    publicKey?: string | null;
  } = {},
): Promise<BuilderCredentialAuthFailure | null> {
  const fingerprint = builderCredentialFingerprint(
    creds.privateKey,
    creds.publicKey,
  );
  if (!fingerprint) return null;
  try {
    const settings = await import("../settings/store.js");
    const settingKey = builderAuthFailureSettingKey(fingerprint);
    const row = await settings.getSetting(settingKey);
    if (!row) return null;
    const at = typeof row.at === "number" ? row.at : Date.now();
    // Expired means "usable again", not "never failed": the row stays so the
    // strike count survives, and a credential that fails on re-admission backs
    // off further instead of resetting to the base TTL. A success clears it.
    if (Date.now() - at > authFailureTtlMs(BUILDER_AUTH_FAILURE_TTL_MS, row)) {
      return null;
    }
    return {
      fingerprint,
      ...new ProviderAuthenticationError(
        "builder",
        typeof row.status === "number" ? row.status : undefined,
      ).details(),
      at,
      ownerEmail:
        typeof row.ownerEmail === "string" ? row.ownerEmail : undefined,
      orgId: typeof row.orgId === "string" ? row.orgId : undefined,
    };
  } catch {
    return null;
  }
}

export async function recordBuilderCredentialAuthFailure(details?: {
  status?: number;
  code?: string;
  message?: string;
}): Promise<void> {
  try {
    const creds = await resolveBuilderCredentials();
    const fingerprint = builderCredentialFingerprint(
      creds.privateKey,
      creds.publicKey,
    );
    if (!fingerprint) return;
    const { putSetting } = await import("../settings/store.js");
    const settingKey = builderAuthFailureSettingKey(fingerprint);
    const strikes = await nextAuthFailureStrikes(settingKey);
    await putSetting(settingKey, {
      fingerprint,
      ...new ProviderAuthenticationError("builder", details?.status).details(),
      strikes,
      at: Date.now(),
      ownerEmail: getRequestUserEmail() ?? null,
      orgId: getRequestOrgId() ?? null,
    });
  } catch {
    // Best-effort marker only; the chat error is still returned to the user.
  }
}

export async function clearBuilderCredentialAuthFailure(creds: {
  privateKey?: string | null;
  publicKey?: string | null;
}): Promise<void> {
  const fingerprint = builderCredentialFingerprint(
    creds.privateKey,
    creds.publicKey,
  );
  if (!fingerprint) return;
  try {
    const { deleteSetting } = await import("../settings/store.js");
    await deleteSetting(builderAuthFailureSettingKey(fingerprint));
  } catch {
    // A stale failure marker should not block writing fresh credentials.
  }
}

const PROVIDER_AUTH_FAILURE_SETTING_PREFIX = "provider-auth-failure:";
export const PROVIDER_AUTH_FAILURE_TTL_MS = 15 * 60 * 1000;

export interface ProviderCredentialAuthFailure {
  fingerprint: string;
  key: string;
  message: string;
  provider?: string;
  status?: number;
  code?: string;
  at: number;
  ownerEmail?: string | null;
  orgId?: string | null;
}

export function providerCredentialFingerprint(
  key?: string | null,
  value?: string | null,
): string | null {
  const normalizedKey = key?.trim().toUpperCase();
  const normalizedValue = value?.trim();
  if (!normalizedKey || !normalizedValue) return null;
  return createHash("sha256")
    .update(normalizedKey)
    .update("\0")
    .update(normalizedValue)
    .digest("hex")
    .slice(0, 24);
}

function providerAuthFailureSettingKey(fingerprint: string): string {
  return `${PROVIDER_AUTH_FAILURE_SETTING_PREFIX}${fingerprint}`;
}

export async function getProviderCredentialAuthFailure(opts: {
  key?: string | null;
  value?: string | null;
  throwOnReadError?: boolean;
}): Promise<ProviderCredentialAuthFailure | null> {
  const key = opts.key?.trim().toUpperCase() ?? "";
  const fingerprint = providerCredentialFingerprint(key, opts.value);
  if (!fingerprint) return null;
  try {
    const settings = await import("../settings/store.js");
    const settingKey = providerAuthFailureSettingKey(fingerprint);
    const row = await settings.getSetting(settingKey);
    if (!row) return null;
    if (row.fingerprint !== fingerprint) return null;
    const at = typeof row.at === "number" ? row.at : Date.now();
    if (Date.now() - at > authFailureTtlMs(PROVIDER_AUTH_FAILURE_TTL_MS, row)) {
      return null;
    }
    return {
      fingerprint,
      key,
      ...new ProviderAuthenticationError(
        key === BUILDER_GATEWAY_TOKEN_ENV_VAR
          ? "builder"
          : credentialFailureProvider(key),
        typeof row.status === "number" ? row.status : undefined,
      ).details(),
      at,
      ownerEmail:
        typeof row.ownerEmail === "string" ? row.ownerEmail : undefined,
      orgId: typeof row.orgId === "string" ? row.orgId : undefined,
    };
  } catch (error) {
    if (opts.throwOnReadError) throw error;
    return null;
  }
}

/** Rejection summaries expose only typed metadata and fixed application copy. */
export interface ProviderCredentialRejection {
  at: number;
  status?: number;
}

/**
 * The last rejection recorded for each exact key/value pair, keyed by `key`,
 * whether or not its backoff has passed: the engine retries an expired
 * marker, but only a successful call or a new value clears it, so Settings
 * shows the key as rejected until then. Throws when the markers can't be read,
 * unlike `getProviderCredentialAuthFailure`, so an unreadable marker is never
 * reported as a working key.
 */
export async function readProviderCredentialRejections(
  credentials: ReadonlyArray<{ key: string; value: string }>,
): Promise<Map<string, ProviderCredentialRejection>> {
  const fingerprints = new Map<string, string>();
  for (const { key, value } of credentials) {
    const fingerprint = providerCredentialFingerprint(key, value);
    if (fingerprint) fingerprints.set(key, fingerprint);
  }
  const result = new Map<string, ProviderCredentialRejection>();
  if (fingerprints.size === 0) return result;
  const { getSettings } = await import("../settings/store.js");
  const rows = await getSettings(
    [...fingerprints.values()].map(providerAuthFailureSettingKey),
  );
  for (const [key, fingerprint] of fingerprints) {
    const row = rows.get(providerAuthFailureSettingKey(fingerprint));
    if (!row || row.fingerprint !== fingerprint) continue;
    if (typeof row.at !== "number") continue;
    result.set(key, {
      at: row.at,
      ...(typeof row.status === "number" ? { status: row.status } : {}),
    });
  }
  return result;
}

export async function recordProviderCredentialAuthFailure(opts: {
  key?: string | null;
  value?: string | null;
  status?: number;
  code?: string;
  message?: string;
}): Promise<void> {
  try {
    const key = opts.key?.trim().toUpperCase() ?? "";
    const value = opts.value?.trim();
    const fingerprint = providerCredentialFingerprint(key, value);
    if (!fingerprint) return;
    const { putSetting } = await import("../settings/store.js");
    const settingKey = providerAuthFailureSettingKey(fingerprint);
    const strikes = await nextAuthFailureStrikes(settingKey);
    await putSetting(settingKey, {
      fingerprint,
      key,
      ...new ProviderAuthenticationError(
        key === BUILDER_GATEWAY_TOKEN_ENV_VAR
          ? "builder"
          : credentialFailureProvider(key),
        opts.status,
      ).details(),
      strikes,
      at: Date.now(),
      ownerEmail: getRequestUserEmail() ?? null,
      orgId: getRequestOrgId() ?? null,
    });
  } catch {
    // Best-effort marker only; the chat error is still returned to the user.
  }
}

export async function clearProviderCredentialAuthFailure(opts: {
  key?: string | null;
  value?: string | null;
}): Promise<void> {
  const fingerprint = providerCredentialFingerprint(opts.key, opts.value);
  if (!fingerprint) return;
  try {
    const { deleteSetting } = await import("../settings/store.js");
    await deleteSetting(providerAuthFailureSettingKey(fingerprint));
  } catch {
    // A stale failure marker should not block writing or using fresh keys.
  }
}

export async function recordBuilderGatewayAuthFailure(details?: {
  status?: number;
  code?: string;
  message?: string;
}): Promise<void> {
  try {
    const creds = await resolveBuilderGatewayCredentialsDetailed();
    if (creds.lane === "gateway-deploy" && creds.privateKey) {
      await recordProviderCredentialAuthFailure({
        key: BUILDER_GATEWAY_TOKEN_ENV_VAR,
        value: creds.privateKey,
        ...details,
      });
      return;
    }
  } catch {
    return;
  }
  await recordBuilderCredentialAuthFailure(details);
}

export async function clearBuilderGatewayAuthFailure(creds: {
  privateKey?: string | null;
  publicKey?: string | null;
}): Promise<void> {
  await clearBuilderCredentialAuthFailure(creds);
  await clearProviderCredentialAuthFailure({
    key: BUILDER_GATEWAY_TOKEN_ENV_VAR,
    value: creds.privateKey,
  });
}

function automaticSignupReceiptDescription(receipt: string): string {
  return `Automatic Builder signup: ${receipt}`;
}

/** Recover only this provider attempt's completed authorized credential write. */
export async function hasCompletedAutomaticBuilderSignup(
  email: string,
  receipt: string,
  startedAt: number,
  options?: { orgId?: string | null; role?: string | null },
): Promise<boolean> {
  const target = resolveCredentialWriteScope(
    email,
    options?.orgId ?? null,
    options?.role ?? null,
  );
  const { readAppSecretMeta, readAppSecrets } =
    await import("../secrets/storage.js");
  const meta = await readAppSecretMeta({
    key: "BUILDER_PRIVATE_KEY",
    scope: target.scope,
    scopeId: target.scopeId,
  });
  if (
    !meta ||
    !meta.last4 ||
    meta.description !== automaticSignupReceiptDescription(receipt) ||
    meta.updatedAt < startedAt
  )
    return false;
  const keys = await readAppSecrets({
    keys: ["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"],
    scope: target.scope,
    scopeId: target.scopeId,
  });
  const privateKey = keys.get("BUILDER_PRIVATE_KEY");
  const publicKey = keys.get("BUILDER_PUBLIC_KEY");
  if (!privateKey || !publicKey || privateKey.updatedAt !== meta.updatedAt)
    return false;
  return !(await getBuilderCredentialAuthFailure({
    privateKey: privateKey.value,
    publicKey: publicKey.value,
  }));
}

export async function writeBuilderCredentials(
  email: string,
  creds: {
    privateKey: string;
    publicKey: string;
    userId?: string | null;
    orgName?: string | null;
    orgKind?: string | null;
    subscription?: string | null;
    subscriptionLevel?: string | null;
    subscriptionName?: string | null;
    isEnterprise?: boolean | null;
    isFreeAccount?: boolean | null;
  },
  options?: {
    orgId?: string | null;
    role?: string | null;
    automaticSignupReceipt?: string;
  },
): Promise<{ scope: "user" | "org"; scopeId: string }> {
  const privateKey = creds.privateKey.trim();
  const publicKey = creds.publicKey.trim();
  if (!isBuilderAuthToken(privateKey)) {
    throw new Error(
      "Builder returned an unsupported credential (expected a bpk- private key or btk- personal access token). Restart the Builder connect flow and choose a space that can issue a usable credential.",
    );
  }
  if (!publicKey) {
    throw new Error(
      "Builder did not return a public API key. Restart the Builder connect flow.",
    );
  }

  const { writeAppSecret, deleteAppSecret } =
    await import("../secrets/storage.js");
  const target = resolveCredentialWriteScope(
    email,
    options?.orgId ?? null,
    options?.role ?? null,
  );

  const cleanups: Array<Promise<unknown>> = BUILDER_CREDENTIAL_KEYS.map((key) =>
    deleteAppSecret({
      key,
      scope: target.scope,
      scopeId: target.scopeId,
    }).catch(() => {}),
  );
  if (target.scope === "org") {
    for (const key of BUILDER_CREDENTIAL_KEYS) {
      cleanups.push(
        deleteAppSecret({ key, scope: "user", scopeId: email }).catch(() => {}),
      );
    }
  }
  await Promise.all(cleanups);

  const entries: Array<{ key: string; value: string }> = [
    { key: "BUILDER_PRIVATE_KEY", value: privateKey },
    { key: "BUILDER_PUBLIC_KEY", value: publicKey },
  ];
  if (creds.userId) {
    entries.push({ key: "BUILDER_USER_ID", value: creds.userId });
  }
  if (creds.orgName) {
    entries.push({ key: "BUILDER_ORG_NAME", value: creds.orgName });
  }
  if (creds.orgKind) {
    entries.push({ key: "BUILDER_ORG_KIND", value: creds.orgKind });
  }
  if (creds.subscription) {
    entries.push({ key: "BUILDER_SUBSCRIPTION", value: creds.subscription });
  }
  if (creds.subscriptionLevel) {
    entries.push({
      key: "BUILDER_SUBSCRIPTION_LEVEL",
      value: creds.subscriptionLevel,
    });
  }
  if (creds.subscriptionName) {
    entries.push({
      key: "BUILDER_SUBSCRIPTION_NAME",
      value: creds.subscriptionName,
    });
  }
  if (typeof creds.isEnterprise === "boolean") {
    entries.push({
      key: "BUILDER_IS_ENTERPRISE",
      value: String(creds.isEnterprise),
    });
  }
  if (typeof creds.isFreeAccount === "boolean") {
    entries.push({
      key: "BUILDER_IS_FREE_ACCOUNT",
      value: String(creds.isFreeAccount),
    });
  }
  // For automatic signup, commit the private key last. Its atomic metadata
  // receipt proves every other credential write finished before recovery
  // releases the activation cover, even if the terminal settings write fails.
  const receipt = options?.automaticSignupReceipt;
  const firstEntries = receipt
    ? entries.filter(({ key }) => key !== "BUILDER_PRIVATE_KEY")
    : entries;
  const writes = await Promise.allSettled(
    firstEntries.map(({ key, value }) =>
      writeAppSecret({
        key,
        value,
        scope: target.scope,
        scopeId: target.scopeId,
      }),
    ),
  );
  const failedWrite = writes.find((result) => result.status === "rejected");
  if (failedWrite?.status === "rejected") {
    throw new Error("Could not persist Builder credentials", {
      cause: failedWrite.reason,
    });
  }
  if (receipt) {
    await writeAppSecret({
      key: "BUILDER_PRIVATE_KEY",
      value: privateKey,
      scope: target.scope,
      scopeId: target.scopeId,
      description: automaticSignupReceiptDescription(receipt),
    });
  }
  await clearBuilderCredentialAuthFailure({
    privateKey,
    publicKey,
  });
  return target;
}

export async function deleteBuilderCredentials(
  email: string,
  options?: { orgId?: string | null; role?: string | null },
): Promise<{ scope: "user" | "org"; scopeId: string }> {
  const { deleteAppSecret } = await import("../secrets/storage.js");
  const target = resolveCredentialWriteScope(
    email,
    options?.orgId ?? null,
    options?.role ?? null,
  );
  await Promise.all(
    BUILDER_CREDENTIAL_KEYS.map((key) =>
      deleteAppSecret({
        key,
        scope: target.scope,
        scopeId: target.scopeId,
      }),
    ),
  );
  return target;
}

export interface BuilderKeyConnectionSummary {
  /** When the stored private key was last written; null when unrecorded. */
  connectedAt: number | null;
  /** Stored but unusable: its public key is missing or Builder rejected it. */
  needsReconnect: boolean;
}

export interface BuilderKeyConnections {
  org?: BuilderKeyConnectionSummary;
  personal?: BuilderKeyConnectionSummary;
}

async function summarizeBuilderKeyScope(
  readAppSecrets: typeof import("../secrets/storage.js").readAppSecrets,
  scope: "user" | "org",
  scopeId: string,
): Promise<BuilderKeyConnectionSummary | null> {
  const secrets = await readAppSecrets({
    keys: ["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"],
    scope,
    scopeId,
  });
  const privateKey = secrets.get("BUILDER_PRIVATE_KEY");
  if (!privateKey) return null;
  const publicKey = secrets.get("BUILDER_PUBLIC_KEY");
  const usable =
    Boolean(publicKey) &&
    !(await getBuilderCredentialAuthFailure({
      privateKey: privateKey.value,
      publicKey: publicKey?.value,
    }));
  return {
    connectedAt: privateKey.updatedAt || null,
    needsReconnect: !usable,
  };
}

/**
 * The Builder key pairs stored as the org's shared connection and as this
 * user's personal one, each read on its own: unlike the resolvers, a personal
 * pair never hides the org's. These are the rows `deleteBuilderCredentials`
 * removes at each scope. Throws when the store cannot be read, so "no keys"
 * and "could not look" stay different answers.
 */
export async function getBuilderKeyConnections(
  email: string,
  orgId: string | null,
): Promise<BuilderKeyConnections> {
  const { readAppSecrets } = await import("../secrets/storage.js");
  const [personal, org] = await Promise.all([
    summarizeBuilderKeyScope(readAppSecrets, "user", email),
    orgId ? summarizeBuilderKeyScope(readAppSecrets, "org", orgId) : null,
  ]);
  const connections: BuilderKeyConnections = {};
  if (org) connections.org = org;
  if (personal) connections.personal = personal;
  return connections;
}

// ---------------------------------------------------------------------------
// Generic request-scoped secret resolution
//
// New consumers should prefer this over reading `process.env.X` directly.
// User-pasted and shared secrets live in `app_secrets` (encrypted). The
// settings UI / onboarding panels can write user, org, or workspace rows.
// Deploy-level env vars are the fallback for unauthenticated/CLI/background
// contexts where there's no user to scope by. Hosted requests never use a
// deploy-level model-provider key; personal and shared keys live in app_secrets.
// ---------------------------------------------------------------------------

/**
 * Warm this request's secret memo for many keys with one statement.
 *
 * `resolveSecret` walks four scopes per key, so a status endpoint asking about
 * a dozen keys costs ~50 round trips against a remote database. Reading every
 * scope for the whole key set at once collapses that to one, and the
 * subsequent `resolveSecret` calls answer from the per-request memo — same
 * precedence, same identity scoping, no new cache to invalidate.
 *
 * Best-effort on purpose: a failed statement memoizes nothing, so each key's
 * own lookup runs and reports the failure. It must never turn an unreadable
 * store into "not set".
 */
export async function prefetchSecrets(keys: readonly string[]): Promise<void> {
  const email = getRequestUserEmail();
  if (!email || keys.length === 0) return;
  const { prefetchAppSecrets } = await import("../secrets/storage.js");
  const syntheticTraffic = getRequestContext()?.isSyntheticTraffic === true;
  const orgId = syntheticTraffic
    ? undefined
    : getRequestOrgId() || (await resolveOrgIdForRequestEmail(email)).orgId;
  const scopes: Array<{
    scope: "user" | "org" | "workspace";
    scopeId: string;
  }> = [{ scope: "user", scopeId: email }];
  if (orgId && !syntheticTraffic) {
    scopes.push(
      { scope: "org", scopeId: orgId },
      { scope: "workspace", scopeId: orgId },
    );
  }
  if (!syntheticTraffic) {
    scopes.push({ scope: "workspace", scopeId: `solo:${email}` });
  }
  await prefetchAppSecrets({ keys, scopes }).catch(() => undefined);
}

/**
 * Resolve a request-scoped secret. Reads from `app_secrets` first (current
 * user override, active org, workspace row for that org, the solo workspace
 * row, then the explicitly designated workspace vault organization); falls
 * back to `process.env` only when the deploy fallback policy allows it.
 *
 * Resolving several keys in one request? Call `prefetchSecrets` first.
 */
export async function resolveSecret(key: string): Promise<string | null> {
  const resolved = await resolveSecretDetailed(key);
  if (resolved.value) return resolved.value;
  assertCredentialStoreReadable(resolved);
  return null;
}

type SecretPairKeys = readonly [string, string];
type ResolveSecretPairOptions = {
  allowUserScope?: boolean;
  preferWorkspaceScope?: boolean;
};

export async function resolveSecretPairs(
  keyPairs: ReadonlyArray<SecretPairKeys>,
  options?: ResolveSecretPairOptions,
): Promise<[string, string] | null> {
  if (keyPairs.length === 0) return null;

  const allowUserScope = options?.allowUserScope ?? true;
  const preferWorkspaceScope = options?.preferWorkspaceScope ?? false;
  const readPair = async (
    keys: SecretPairKeys,
    scope: "user" | "org" | "workspace",
    scopeId: string,
  ): Promise<[string, string] | null> => {
    const { readAppSecrets } = await import("../secrets/storage.js");
    const secrets = await readAppSecrets({ keys, scope, scopeId });
    const [firstKey, secondKey] = keys;
    const first = secrets.get(firstKey)?.value;
    const second = secrets.get(secondKey)?.value;
    return first && second ? [first, second] : null;
  };
  const readPairs = async (
    scope: "user" | "org" | "workspace",
    scopeId: string,
  ): Promise<[string, string] | null> => {
    for (const keys of keyPairs) {
      const pair = await readPair(keys, scope, scopeId);
      if (pair) return pair;
    }
    return null;
  };
  const readEnvironmentPairs = (): [string, string] | null => {
    for (const [firstKey, secondKey] of keyPairs) {
      if (
        !canUseDeployCredentialFallbackForRequest(firstKey) ||
        !canUseDeployCredentialFallbackForRequest(secondKey)
      ) {
        continue;
      }
      const first = process.env[firstKey];
      const second = process.env[secondKey];
      if (first && second) return [first, second];
    }
    return null;
  };

  const email = getRequestUserEmail();
  if (!email) return readEnvironmentPairs();
  await prefetchSecrets(keyPairs.flat());

  let lookupFailed = false;
  let cause: unknown;
  let personal: [string, string] | null = null;
  let personalReadError: AppSecretDecryptionError | undefined;
  try {
    let pair: [string, string] | null = null;
    if (allowUserScope) {
      try {
        personal = await readPairs("user", email);
      } catch (error) {
        if (!(error instanceof AppSecretDecryptionError)) throw error;
        personalReadError = error;
      }
    }

    let orgId: string | null | undefined = getRequestOrgId();
    if (!orgId) {
      const resolved = await resolveOrgIdForRequestEmail(email);
      cause = resolved.cause;
      lookupFailed = cause !== undefined;
      orgId = resolved.orgId;
    }
    if (lookupFailed) {
      if (personalReadError) throw personalReadError;
      const environmentPair = readEnvironmentPairs();
      if (environmentPair) return environmentPair;
      throw cause;
    }

    const orgCredentialFirst =
      Boolean(personal || personalReadError) &&
      (await readsSharedCredentialFirst(keyPairs[0]?.[0] ?? "", orgId, email));
    if (personalReadError && !orgCredentialFirst) throw personalReadError;
    if (personal && !orgCredentialFirst) {
      return personal;
    }

    if (orgId) {
      if (preferWorkspaceScope) {
        pair = await readPairs("workspace", orgId);
        if (pair) return pair;
      }
      pair = await readPairs("org", orgId);
      if (pair) return pair;
      if (!preferWorkspaceScope) {
        pair = await readPairs("workspace", orgId);
        if (pair) return pair;
      }
    }
    if (personalReadError) throw personalReadError;
    if (personal) return personal;

    if (allowUserScope) {
      pair = await readPairs("workspace", `solo:${email}`);
      if (pair) return pair;
    }

    const vaultOrgId = process.env.AGENT_VAULT_ORG_ID?.trim();
    if (vaultOrgId && vaultOrgId !== orgId) {
      const readDesignatedVaultPairs = async (
        scope: "org" | "workspace",
      ): Promise<[string, string] | null> => {
        for (const keys of keyPairs) {
          const access = await Promise.all(
            keys.map((key) => canReadDesignatedVaultFallback(vaultOrgId, key)),
          );
          const unavailable = access.find(
            (result) => result.status === "unavailable",
          );
          if (unavailable?.status === "unavailable") {
            lookupFailed = true;
            cause = unavailable.cause;
            continue;
          }
          if (access.every((result) => result.status === "allowed")) {
            const pair = await readPair(keys, scope, vaultOrgId);
            if (pair) return pair;
          }
        }
        return null;
      };
      const designatedScopes: Array<"org" | "workspace"> = preferWorkspaceScope
        ? ["workspace", "org"]
        : ["org", "workspace"];
      for (const scope of designatedScopes) {
        pair = await readDesignatedVaultPairs(scope);
        if (pair) return pair;
      }
    }
  } catch (error) {
    if (error instanceof ForbiddenError) throw error;
    lookupFailed = true;
    cause = error;
  }

  const unreadableSavedCredential = personalReadError ?? cause;
  if (unreadableSavedCredential instanceof AppSecretDecryptionError) {
    assertCredentialStoreReadable({
      lookupFailed: true,
      cause: unreadableSavedCredential,
    });
  }
  const environmentPair = readEnvironmentPairs();
  if (environmentPair) return environmentPair;
  assertCredentialStoreReadable({ lookupFailed, cause });
  return null;
}

export async function resolveSecretPair(
  keys: SecretPairKeys,
  options?: ResolveSecretPairOptions,
): Promise<[string, string] | null> {
  return resolveSecretPairs([keys], options);
}

export type ResolvedSecretSource = "user" | "org" | "workspace" | "env";

export interface ResolvedSecretDetail {
  value: string | null;
  lookupFailed: boolean;
  cause?: unknown;
  source?: ResolvedSecretSource;
  scopeId?: string;
  /** A personal run's org fallback answered, which ranks after the deploy env. */
  personalRunOrgFallback?: true;
  /** The caller chose the org's credential, which has no row under this name. */
  afterSharedChoice?: true;
}

async function readOrgScopedSecret(
  key: string,
  orgId: string,
  email: string,
): Promise<ResolvedSecretDetail | null> {
  const traceLookup = shouldTraceCredentialResolve();
  const { readAppSecret } = await import("../secrets/storage.js");
  const [orgRead, workspaceRead] = await Promise.allSettled([
    readAppSecret({ key, scope: "org", scopeId: orgId }),
    readAppSecret({ key, scope: "workspace", scopeId: orgId }),
  ]);
  const unwrap = <T>(settled: PromiseSettledResult<T>): T => {
    if (settled.status === "rejected") throw settled.reason;
    return settled.value;
  };

  const orgSecret = unwrap(orgRead);
  if (orgSecret?.value) {
    if (traceLookup) {
      console.log(
        `[resolve-secret] key=${key} email=${email} orgId=${orgId} scope=org hit=true`,
      );
    }
    return {
      value: orgSecret.value,
      lookupFailed: false,
      source: "org",
      scopeId: orgId,
    };
  }

  const workspaceSecret = unwrap(workspaceRead);
  if (workspaceSecret?.value) {
    if (traceLookup) {
      console.log(
        `[resolve-secret] key=${key} email=${email} orgId=${orgId} scope=workspace hit=true`,
      );
    }
    return {
      value: workspaceSecret.value,
      lookupFailed: false,
      source: "workspace",
      scopeId: orgId,
    };
  }
  return null;
}

export async function resolveSecretDetailed(
  key: string,
  options: {
    skipUserScope?: boolean;
    /** Provenance of the API key that will be sent to the endpoint `key` names. */
    endpointForCredential?: { scope: string; scopeId?: string };
  } = {},
): Promise<ResolvedSecretDetail> {
  const traceLookup = shouldTraceCredentialResolve();
  const email = getRequestUserEmail();
  const syntheticTraffic = getRequestContext()?.isSyntheticTraffic === true;
  const fallbackOrgId = personalRunProviderKeyOrgId(
    key,
    options.endpointForCredential,
  );
  // An endpoint is only sent the key of whoever saved it, so an endpoint for a
  // key reads only that owner's rows; any other pairing is refused downstream.
  const endpointFor = options.endpointForCredential;
  const keyIsPersonal =
    endpointFor?.scope === "user" ||
    (endpointFor?.scope === "workspace" &&
      Boolean(endpointFor.scopeId?.startsWith("solo:")));
  const keyIsShared =
    endpointFor?.scope === "org" ||
    (endpointFor?.scope === "workspace" && !keyIsPersonal);
  const skipPersonalEndpoint = endpointFor !== undefined && !keyIsPersonal;
  const skipSharedEndpoint = endpointFor !== undefined && !keyIsShared;
  const sharedEndpointFrom = (scopeId: string) =>
    endpointFor === undefined ||
    (keyIsShared && endpointFor.scopeId === scopeId);
  let lookupFailed = false;
  let cause: unknown;
  if (email) {
    await prefetchSecrets([key]);
    try {
      const { readAppSecret } = await import("../secrets/storage.js");
      // A restricted member's own provider keys stay stored but unused: skip
      // both personal rows (user and pre-org solo workspace), never delete.
      const personalRestricted =
        skipPersonalEndpoint ||
        (isPersonalProviderPolicyKey(key) &&
          (await isPersonalProviderKeyUseRestricted(
            fallbackOrgId ? { email, orgId: fallbackOrgId } : { email },
          )));

      let personalReadError: AppSecretDecryptionError | undefined;
      let userSecret: ReadSecretResult | null = null;
      const skipUserScope =
        options.skipUserScope ||
        getRequestContext()?.skipUserScopeSecrets === true;
      if (!skipUserScope && !personalRestricted) {
        try {
          userSecret = await readAppSecret({
            key,
            scope: "user",
            scopeId: email,
          });
        } catch (error) {
          if (!(error instanceof AppSecretDecryptionError)) throw error;
          personalReadError = error;
        }
      }
      const personal: ResolvedSecretDetail | null = userSecret?.value
        ? {
            value: userSecret.value,
            lookupFailed: false,
            source: "user",
            scopeId: email,
          }
        : null;
      if (personal && traceLookup) {
        console.log(
          `[resolve-secret] key=${key} email=${email} scope=user hit=true`,
        );
      }

      // The beta suite writes one user-scoped credential and must never turn a
      // rejected or missing test key into a charge against a shared scope.
      if (syntheticTraffic) {
        if (personalReadError) {
          return { value: null, lookupFailed: true, cause: personalReadError };
        }
        return personal ?? { value: null, lookupFailed: false };
      }

      let orgId: string | null | undefined = getRequestOrgId();
      if (!orgId) {
        const resolved = await resolveOrgIdForRequestEmail(email);
        cause = resolved.cause;
        lookupFailed = cause !== undefined;
        orgId = resolved.orgId;
      }

      if (lookupFailed) {
        return { value: null, lookupFailed: true, cause };
      }

      const orgCredentialFirst =
        !skipSharedEndpoint &&
        Boolean(personal || personalReadError) &&
        (await readsSharedCredentialFirst(key, orgId, email));
      if (personalReadError && !orgCredentialFirst) {
        return { value: null, lookupFailed: true, cause: personalReadError };
      }
      if (personal && !orgCredentialFirst) {
        return personal;
      }

      if (orgId && sharedEndpointFrom(orgId)) {
        const fromOrg = await readOrgScopedSecret(key, orgId, email);
        if (fromOrg) return fromOrg;
      }
      if (personalReadError) {
        return {
          value: null,
          lookupFailed: true,
          cause: personalReadError,
          afterSharedChoice: true,
        };
      }
      if (personal) return { ...personal, afterSharedChoice: true };

      // Solo-workspace fallback: always checked, even when an org id was found
      // above. A secret written before the user joined/created an org lives
      // here, and must not become unreachable once that org exists. It stays
      // inside this try so a failed org-scoped read still surfaces as
      // retryable instead of being answered by a stale pre-org row.
      const soloWorkspaceSecret =
        personalRestricted || skipUserScope
          ? null
          : await readAppSecret({
              key,
              scope: "workspace",
              scopeId: `solo:${email}`,
            });
      if (soloWorkspaceSecret?.value) {
        if (traceLookup) {
          console.log(
            `[resolve-secret] key=${key} email=${email} orgId=${orgId ?? "(none)"} scope=workspace-solo hit=true`,
          );
        }
        return {
          value: soloWorkspaceSecret.value,
          lookupFailed: false,
          source: "workspace",
          scopeId: `solo:${email}`,
        };
      }

      const vaultOrgId = process.env.AGENT_VAULT_ORG_ID?.trim();
      if (
        vaultOrgId &&
        vaultOrgId !== orgId &&
        sharedEndpointFrom(vaultOrgId)
      ) {
        const designatedVaultAccess = await canReadDesignatedVaultFallback(
          vaultOrgId,
          key,
        );
        if (designatedVaultAccess.status === "unavailable") {
          lookupFailed = true;
          cause = designatedVaultAccess.cause;
        }
        if (designatedVaultAccess.status === "allowed") {
          const [vaultOrgRead, vaultWorkspaceRead] = await Promise.allSettled([
            readAppSecret({ key, scope: "org", scopeId: vaultOrgId }),
            readAppSecret({ key, scope: "workspace", scopeId: vaultOrgId }),
          ]);
          const unwrap = <T>(settled: PromiseSettledResult<T>): T => {
            if (settled.status === "rejected") throw settled.reason;
            return settled.value;
          };
          const vaultOrgSecret = unwrap(vaultOrgRead);
          if (vaultOrgSecret?.value) {
            if (traceLookup) {
              console.log(
                `[resolve-secret] key=${key} email=${email} vaultOrgId=${vaultOrgId} scope=org-vault hit=true`,
              );
            }
            return {
              value: vaultOrgSecret.value,
              lookupFailed: false,
              source: "org",
              scopeId: vaultOrgId,
            };
          }
          const vaultWorkspaceSecret = unwrap(vaultWorkspaceRead);
          if (vaultWorkspaceSecret?.value) {
            if (traceLookup) {
              console.log(
                `[resolve-secret] key=${key} email=${email} vaultOrgId=${vaultOrgId} scope=workspace-vault hit=true`,
              );
            }
            return {
              value: vaultWorkspaceSecret.value,
              lookupFailed: false,
              source: "workspace",
              scopeId: vaultOrgId,
            };
          }
        }
      }
    } catch (err) {
      if (err instanceof ForbiddenError) throw err;
      if (traceLookup) {
        console.log(
          `[resolve-secret] key=${key} email=${email} scope=error err=${(err as Error)?.message ?? err}`,
        );
      }
      lookupFailed = true;
      cause = err;
    }
    if (
      lookupFailed &&
      (cause instanceof AppSecretDecryptionError ||
        !isTrustedSelfHostedRuntime())
    ) {
      return { value: null, lookupFailed: true, cause };
    }
    let envAllowed = isBuilderCredentialKey(key)
      ? canUseBuilderDeployCredentialFallbackForRequest()
      : canUseDeployCredentialFallbackForRequest(key);
    if (!envAllowed && MESSAGING_BOT_DEPLOY_CREDENTIAL_PLATFORMS.has(key)) {
      try {
        envAllowed = await canUseMessagingBotForOwnerOrSetup(key, email);
      } catch (err) {
        return { value: null, lookupFailed: true, cause: err };
      }
    }
    const envFallback = envAllowed ? process.env[key] || null : null;
    if (traceLookup) {
      console.log(
        `[resolve-secret] key=${key} email=${email} orgId=${getRequestOrgId() ?? "(none)"} scope=${envFallback ? "env-fallback" : "none"} hit=${!!envFallback}`,
      );
    }
    // An endpoint for the org's key takes the org's row over the deployment's,
    // so that key never reaches the deployment's gateway.
    const isEndpointLookup = options.endpointForCredential !== undefined;
    if (fallbackOrgId && !lookupFailed && (!envFallback || isEndpointLookup)) {
      try {
        const fromOrg = await readOrgScopedSecret(key, fallbackOrgId, email);
        if (fromOrg) return { ...fromOrg, personalRunOrgFallback: true };
      } catch (err) {
        return { value: null, lookupFailed: true, cause: err };
      }
    }
    return {
      value: envFallback,
      lookupFailed,
      cause,
      ...(envFallback ? { source: "env" as const } : {}),
    };
  }
  const value = canUseDeployCredentialFallbackForRequest(key)
    ? process.env[key] || null
    : null;
  if (traceLookup) {
    console.log(
      `[resolve-secret] key=${key} email=(none) scope=env-anonymous hit=${!!value}`,
    );
  }
  return {
    value,
    lookupFailed: false,
    ...(value ? { source: "env" as const } : {}),
  };
}

export function hasBuilderPrivateKey(): boolean {
  return !!process.env.BUILDER_PRIVATE_KEY;
}

export function getBuilderProxyOrigin(): string {
  return (
    process.env.BUILDER_PROXY_ORIGIN ||
    process.env.AIR_HOST ||
    process.env.BUILDER_API_HOST ||
    "https://api.builder.io"
  );
}

export function getBuilderImageGenerationBaseUrl(): string {
  return (
    process.env.BUILDER_IMAGE_GENERATION_BASE_URL ||
    "https://api.builder.io/agent-native/images/v1"
  );
}

export function getBuilderEmbeddingsBaseUrl(): string {
  return "https://api.builder.io/agent-native/embeddings/v1";
}

export function getBuilderVideoGenerationBaseUrl(): string {
  return "https://api.builder.io/agent-native/videos/v1";
}

export function getBuilderWebSearchBaseUrl(): string {
  return (
    process.env.BUILDER_WEB_SEARCH_BASE_URL ||
    "https://api.builder.io/agent-native/web-search/v1"
  );
}

export function getBuilderAuthHeader(): string | null {
  const key = process.env.BUILDER_PRIVATE_KEY;
  return key ? `Bearer ${key}` : null;
}
