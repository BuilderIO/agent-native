function stringifyValue(value: unknown): string {
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
    return String(value);
  return value == null ? "" : (JSON.stringify(value) ?? "");
}

import { AsyncLocalStorage } from "node:async_hooks";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { getCurrentAuthEndpointContext } from "@better-auth/core/context";
import {
  betterAuth,
  type BetterAuthOptions,
  type BetterAuthPlugin,
} from "better-auth";
import {
  createAuthMiddleware,
  createEmailVerificationToken,
} from "better-auth/api";
import { bearer } from "better-auth/plugins/bearer";
import { genericOAuth } from "better-auth/plugins/generic-oauth";
import { jwt } from "better-auth/plugins/jwt";
import { magicLink } from "better-auth/plugins/magic-link";
import { twoFactor } from "better-auth/plugins/two-factor";
import {
  pgTable,
  text as pgText,
  timestamp as pgTimestamp,
  boolean as pgBoolean,
  bigint as pgBigint,
} from "drizzle-orm/pg-core";
import { setCookie } from "h3";
import type { H3Event } from "h3";

import {
  enterpriseAuthAdaptersBuilt,
  getAppConfig,
} from "../app-config/index.js";
import { TEMPLATES } from "../cli/templates-meta.js";
import { getDbExec } from "../db/client.js";
import {
  assertHostedRuntimeDatabase,
  getRuntimeDatabaseUrl,
  getPgliteClient,
  isPgliteUrl,
  loadPgliteDrizzle,
  pgliteDrizzleClient,
  pgPoolOptions,
  neonPoolOptions,
  guardNeonPool,
  sharedDbPool,
  resolveSharedDbPool,
  onSharedDbPoolsClosed,
  onSharedDbPoolReplaced,
  onDbClientsClosing,
} from "../db/client.js";
import { ensureTable as ensureEmailLogTable } from "../email-catalog/log.js";
import {
  CORE_CHANGE_EMAIL_CONFIRMATION_EMAIL_ID,
  CORE_CHANGE_EMAIL_VERIFICATION_EMAIL_ID,
  CORE_MAGIC_LINK_EMAIL_ID,
  CORE_RESET_PASSWORD_EMAIL_ID,
  CORE_VERIFY_SIGNUP_EMAIL_ID,
} from "../email-catalog/system-emails.js";
import { renderTransactionalEmail } from "../email-catalog/templates.js";
import {
  executeIdentityRekey,
  rekeyIdentity,
  resumePendingIdentityRekeys,
  verifiedEmailChangeFromToken,
  type IdentityRekeyDb,
} from "../identity/rekey.js";
import { saveOAuthTokens } from "../oauth-tokens/store.js";
import { assignQuestionIntakeExperimentOnSignup } from "../observability/question-intake-experiment.js";
import { acceptPendingInvitationsForEmail } from "../org/accept-pending.js";
import {
  getAuthEmailForUserId,
  getRequiredAuthProviderForEmail,
} from "../org/auth-policy.js";
import { autoJoinDomainMatchingOrgs } from "../org/auto-join-domain.js";
import {
  createFrameworkSCIMIdentity,
  frameworkOrgBridgePlugin,
  resolveFrameworkSSOUser,
} from "../org/scim-provisioning.js";
import {
  enforceSignupAdmission,
  isBootstrapAdmin,
  isDeploymentEmailDomainAllowed,
} from "../org/signup-admission.js";
import { normalizeAnalyticsSessionId } from "../shared/analytics-session-id.js";
import type { ConsentCategory } from "../shared/consent.js";
import { normalizeCorsOrigin } from "../shared/cors-origin.js";
import { isGoogleProfileImageUrl } from "../shared/google-profile-image.js";
import { loadOptionalPeer } from "../shared/optional-peer.js";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "../shared/password-policy.js";
import {
  formatRuntimeConfigReport,
  getRuntimeConfigReport,
} from "../shared/runtime-config.js";
import { flushTracking, identify, track } from "../tracking/index.js";
import { isEmailDerivedName } from "../user-profile/shared.js";
import { getConfiguredAppBasePath } from "./app-base-path.js";
import { getAppProductionUrl } from "./app-url.js";
import {
  type SignupOrigin,
  signupAttributionContextFromCookieHeader,
  signupAttributionContextFromHeaders,
} from "./attribution.js";
import {
  MagicLinkDeliveryError,
  verificationEmailFailureLogFields,
} from "./auth-email-logging.js";
import {
  requestConsentCategoryStateFromHeaders,
  type ConsentCategoryState,
} from "./consent-route.js";
import { resolveAuthCookieNamespace } from "./cookie-namespace.js";
import { readCorsAllowedOrigins } from "./cors-origins.js";
import {
  getMissingAuthSecretKey,
  MissingAuthSecretError,
} from "./deploy-settings.js";
import { getWorkspaceA2ADerivedSecret } from "./derived-secret.js";
import { emailAuthLinkLandingUrl } from "./email-auth-links.js";
import { resolveEmailPasswordAuthPolicy } from "./email-password-auth-policy.js";
import {
  EmailProviderError,
  getDeploymentEmailReadiness,
  sendEmail,
} from "./email.js";
import {
  canonicalFrameworkPathname,
  publicFrameworkPath,
} from "./framework-route-prefix.js";
import {
  recordActiveGoogleSignInCredentials,
  resolveGoogleSignInCredentials,
} from "./google-oauth-credentials.js";
import { isBuilderPreviewHttpsEnvironment } from "./https-request.js";
import { IDENTITY_SSO_PROVIDER_ID } from "./identity-sso-provider.js";
import {
  readNewestJwks,
  withJwksRotationRecovery,
} from "./jwks-secret-rotation.js";
import { readMagicLinkSignupAttribution } from "./magic-link-attribution.js";
import {
  applyMcpSignupAttribution,
  filterMcpSignupAttributionByConsent,
} from "./mcp-signup-attribution.js";
import {
  getConfiguredOriginAllowlist,
  requestForwardedOrigin,
} from "./origin-allowlist.js";
import {
  getRequestContext,
  hasContinuationLocalRequestContext,
} from "./request-context.js";
import { keepRunnerSessionExpiry } from "./runner-session-label.js";
import { captureRouteError } from "./sentry.js";
import {
  buildChatGptOAuthProviderConfig,
  recordActiveSocialSignInProviders,
  resolveChatGptSignInCredentials,
} from "./social-sign-in-providers.js";
import { persistUserFirstTouchAttribution } from "./user-first-touch-attribution.js";

function identityRekeyDbFromExec(
  exec: Awaited<ReturnType<typeof getDbExec>>,
): IdentityRekeyDb {
  const db: IdentityRekeyDb = {
    async unsafe(sql: string, args: unknown[] = []) {
      const result = await exec.execute({ sql, args });
      return Object.assign(result.rows as Array<Record<string, unknown>>, {
        count: result.rowsAffected,
      });
    },
  };
  if (exec.transaction) {
    db.transaction = <T>(fn: (tx: IdentityRekeyDb) => Promise<T>) =>
      exec.transaction!((tx) => fn(identityRekeyDbFromExec(tx)));
  }
  return db;
}

export async function resumeIdentityRekeysForEmail(
  email: string,
): Promise<void> {
  await resumePendingIdentityRekeys(
    identityRekeyDbFromExec(getDbExec()),
    email,
    {
      ensureLedger: false,
      cacheIdle: true,
    },
  );
}

async function preflightEmailIdentityRekey(
  oldEmail: string,
  newEmail: string,
): Promise<void> {
  await rekeyIdentity(
    identityRekeyDbFromExec(getDbExec()),
    oldEmail,
    newEmail,
    {
      dryRun: true,
      revokeSessions: false,
    },
  );
}

export {
  getAuthLoginMode,
  resolveAuthLoginMode,
  resolveAuthLoginModeFromReadiness,
  type AuthLoginMode,
} from "./auth-login-mode.js";

const magicLinkIssuedTokenHookStorage = new AsyncLocalStorage<
  (email: string, token: string) => Promise<void>
>();

export function runWithMagicLinkIssuedTokenHook<T>(
  hook: (email: string, token: string) => Promise<void>,
  run: () => Promise<T>,
): Promise<T> {
  return magicLinkIssuedTokenHookStorage.run(hook, run);
}

const EXISTING_ACCOUNT_VERIFICATION_COOLDOWN_MS = 5 * 60_000;
// Signup delivery holds its transaction, connection, and per-address lock.
const VERIFICATION_EMAIL_TIMEOUT_MS = 10_000;

async function flushSignupTracking(): Promise<void> {
  try {
    await Promise.race([
      flushTracking(),
      new Promise<void>((resolve) => setTimeout(resolve, 1500)),
    ]);
  } catch {
    // Signup should never fail because analytics delivery did.
  }
}

export async function hasBetterAuthUserEmail(email: string): Promise<boolean> {
  const adapter = await getBetterAuthInternalAdapter().catch(() => undefined);
  if (!adapter) return false;
  const existing = await adapter
    .findUserByEmail(email, { includeAccounts: false })
    .catch(() => null);
  return !!existing?.user?.email;
}

/**
 * The Better Auth user id for a verified email, or `undefined` when no
 * account has that email. A failed lookup throws: a caller that treated it as
 * "no account" would tell a signed-in user to sign in.
 */
export async function findBetterAuthUserIdForEmail(
  email: string,
): Promise<string | undefined> {
  const adapter = await internalAdapterFromContext(await getBetterAuth());
  if (!adapter) return undefined;
  const existing = await adapter.findUserByEmail(email.trim().toLowerCase(), {
    includeAccounts: false,
  });
  return existing?.user?.id || undefined;
}

export async function getBetterAuthUserIdForEmail(
  email: string,
): Promise<string | undefined> {
  try {
    return await findBetterAuthUserIdForEmail(email);
  } catch (error) {
    // coercion-ok: this is analytics enrichment on the sign-in path. Failing
    // the sign-in over it would be worse, and the only consequence is one
    // event missing `auth_user_id` — never a wrong id. Logged, not swallowed.
    console.error(
      "[auth] failed to resolve the canonical user id for a signup event",
      error,
    );
    return undefined;
  }
}

export interface BetterAuthUserCreateContext {
  headers?: Headers | null;
  request?: { headers?: Headers | null; url?: string } | null;
  /** Better Auth's endpoint context; `session` is the acting user, if any. */
  context?: { session?: { user?: { id?: string } | null } | null } | null;
}

function signupMethodFromRequestUrl(
  url: string | undefined,
): "magic_link" | "password" {
  const normalized = url?.toLowerCase() ?? "";
  return normalized.includes("newusercallbackurl") ||
    normalized.includes("/magic-link")
    ? "magic_link"
    : "password";
}

export async function emitSignupEventForCreatedUser(
  user: {
    id?: string;
    email?: string;
    name?: string | null;
    emailVerified?: boolean;
  },
  context?: BetterAuthUserCreateContext | null,
): Promise<void> {
  const email = user?.email;
  if (!email) return;

  const requestHeaders = context?.headers ?? context?.request?.headers ?? null;
  if (!requestHeaders) return;
  const cookieHeader = requestHeaders.get("cookie");
  const consent = {
    performance: requestConsentCategoryStateFromHeaders(
      requestHeaders,
      "performance",
    ),
    targeting: requestConsentCategoryStateFromHeaders(
      requestHeaders,
      "targeting",
    ),
  };
  const performanceAllowed = consent.performance === "allowed";
  const targetingAllowed = consent.targeting === "allowed";
  const requestSessionId = performanceAllowed
    ? normalizeAnalyticsSessionId(
        requestHeaders.get("x-agent-native-session-id"),
      )
    : undefined;

  const scoped = hasContinuationLocalRequestContext()
    ? getRequestContext()
    : undefined;
  let attribution: Record<string, string> | undefined;
  let anonymousId: string | undefined;
  let sessionId: string | undefined;
  let magicLinkAttribution:
    | ReturnType<typeof readMagicLinkSignupAttribution>
    | undefined;
  let mcpSignupAttribution:
    | ReturnType<typeof filterMcpSignupAttributionByConsent>
    | undefined;
  try {
    magicLinkAttribution = context?.request?.url?.includes("newUserCallbackURL")
      ? readMagicLinkSignupAttribution(context.request.url, getAuthSecret())
      : undefined;
    if (magicLinkAttribution) {
      mcpSignupAttribution = filterMcpSignupAttributionByConsent(
        magicLinkAttribution.mcpSignupAttribution,
        cookieHeader,
        { performance: performanceAllowed, targeting: targetingAllowed },
      );
      const filteredMagicLinkAttribution = { ...magicLinkAttribution };
      delete filteredMagicLinkAttribution.mcpSignupAttribution;
      if (!performanceAllowed) {
        delete filteredMagicLinkAttribution.anonymousId;
        delete filteredMagicLinkAttribution.sessionId;
      }
      magicLinkAttribution = {
        ...filteredMagicLinkAttribution,
        ...(mcpSignupAttribution ? { mcpSignupAttribution } : {}),
      };
    }
    const browser =
      magicLinkAttribution ??
      scoped?.signupAttribution ??
      signupAttributionContextFromHeaders(requestHeaders) ??
      signupAttributionContextFromCookieHeader(cookieHeader);
    attribution = targetingAllowed ? browser?.attribution : undefined;
    anonymousId = performanceAllowed ? browser?.anonymousId : undefined;
    sessionId = performanceAllowed
      ? (normalizeAnalyticsSessionId(browser?.sessionId) ?? requestSessionId)
      : undefined;
  } catch (err) {
    console.error("[auth] failed to derive signup attribution", err);
  }

  // The browser's first touch belongs to whoever is signed in on this request,
  // so an account created by another signed-in user (admin or API creation)
  // must not inherit it.
  const actingUserId = context?.context?.session?.user?.id;
  const ownsSignupAttribution = !actingUserId || actingUserId === user.id;
  const eventMcpSignupAttribution = ownsSignupAttribution
    ? mcpSignupAttribution
    : undefined;
  const eventAttribution = ownsSignupAttribution
    ? (applyMcpSignupAttribution(attribution, eventMcpSignupAttribution) as
        | Record<string, string>
        | undefined)
    : undefined;
  const eventAnonymousId = ownsSignupAttribution
    ? (anonymousId ?? eventMcpSignupAttribution?.anonymousId)
    : undefined;
  const eventSessionId = ownsSignupAttribution
    ? (sessionId ?? eventMcpSignupAttribution?.sessionId)
    : undefined;
  if (user.id && eventAttribution) {
    try {
      await persistUserFirstTouchAttribution(user.id, eventAttribution);
    } catch (err) {
      // The signup itself already succeeded; the event below still carries
      // the attribution, so only the row copy is missing, and loudly so.
      console.error("[auth] failed to persist signup attribution", err);
      const { captureError } = await import("./capture-error.js");
      captureError(err, {
        route: "auth.signup",
        tags: { failureClass: "signup-attribution-persist" },
      });
    }
  }

  await trackSignupEvent({
    authProvider: "better-auth",
    origin:
      scoped?.signupOrigin ??
      (eventMcpSignupAttribution ? "mcp_oauth" : "browser_signup"),
    signupMethod: signupMethodFromRequestUrl(context?.request?.url),
    authUserId: user.id,
    email,
    emailVerified: user.emailVerified,
    name: user.name,
    attribution: eventAttribution,
    anonymousId: eventAnonymousId,
    sessionId: eventSessionId,
    consent: ownsSignupAttribution ? consent : undefined,
  });
}

export async function hasGoogleAuthIdentity(
  email: string,
): Promise<boolean | undefined> {
  const adapter = await getBetterAuthInternalAdapter();
  if (!adapter) return undefined;
  const existing = await adapter.findUserByEmail(email.trim().toLowerCase(), {
    includeAccounts: true,
  });
  return (
    existing?.accounts.some((account) => account.providerId === "google") ??
    false
  );
}

export async function trackSignupEvent({
  authProvider,
  origin,
  signupMethod,
  authUserId,
  email,
  emailVerified,
  name,
  attribution,
  anonymousId,
  sessionId,
  consent,
}: {
  authProvider: string;
  origin: SignupOrigin;
  signupMethod?: "google" | "magic_link" | "password";
  authUserId?: string;
  email: string;
  emailVerified?: boolean;
  name?: string | null;
  /**
   * First-touch referral attribution derived from the visitor's `an_ft`
   * cookie (see `server/attribution.ts`). Snake_case keys such as
   * `referral_source`, `referrer_user`, and the UTM passthrough are merged
   * into the `signup` event so we can measure where new users came from.
   * `undefined` values are dropped; a missing object is a clean no-op — and
   * it must stay a no-op rather than defaulting to `direct`, so a signup we
   * could not attribute stays visibly different from an unattributed visit.
   */
  attribution?: Record<string, string | undefined>;
  anonymousId?: string;
  sessionId?: string;
  consent?: Record<ConsentCategory, ConsentCategoryState>;
}): Promise<void> {
  identify(email, {
    email,
    name: name ?? undefined,
    authUserId,
  });
  const cleanAttribution: Record<string, string> = {};
  if (attribution) {
    for (const [key, value] of Object.entries(attribution)) {
      if (typeof value === "string" && value.length > 0) {
        cleanAttribution[key] = value;
      }
    }
  }
  delete cleanAttribution.email_verified;
  track(
    "signup",
    {
      ...resolveSignupTrackingProperties(),
      auth_provider: authProvider,
      signup_origin: origin,
      ...(signupMethod ? { signup_method: signupMethod } : {}),
      ...(authUserId ? { auth_user_id: authUserId } : {}),
      ...cleanAttribution,
      ...(typeof emailVerified === "boolean"
        ? { email_verified: emailVerified }
        : {}),
      ...(consent && consent.performance !== "allowed"
        ? { analytics_consent: consent.performance }
        : {}),
      ...(consent && consent.targeting !== "allowed"
        ? { attribution_consent: consent.targeting }
        : {}),
    },
    {
      userId: email,
      authUserId,
      ...(anonymousId ? { anonymousId } : {}),
      ...(sessionId ? { sessionId } : {}),
    },
  );
  await flushSignupTracking();
}

export const DEV_AUTH_SECRET_PATH = path.join(
  ".agent-native",
  "dev-auth-secret",
);

/**
 * A persisted dev auth secret exists but cannot be used, or cannot be
 * persisted. Deliberately not caught anywhere: a local dev runtime that
 * cannot keep a stable session-signing secret fails the boot loudly instead
 * of silently rotating sessions on every restart.
 */
export class DevAuthSecretFileError extends Error {
  constructor(
    message: string,
    readonly reason:
      | "unreadable"
      | "empty"
      | "unsafe"
      | "create-failed"
      | "race-unreadable",
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "DevAuthSecretFileError";
  }
}

type DevAuthSecretFileRead =
  | { status: "absent" }
  | { status: "ok"; value: string };

function readDevAuthSecretFile(filePath: string): DevAuthSecretFileRead {
  let descriptor: number | undefined;
  let content: string;
  try {
    const pathStat = fs.lstatSync(filePath);
    if (pathStat.isSymbolicLink() || !pathStat.isFile()) {
      throw new DevAuthSecretFileError(
        `The persisted local dev auth secret at ${filePath} must be a regular file, not a symlink or special file. Delete it to generate a safe replacement.`,
        "unsafe",
      );
    }
    if (process.platform !== "win32" && (pathStat.mode & 0o077) !== 0) {
      throw new DevAuthSecretFileError(
        `The persisted local dev auth secret at ${filePath} is accessible to other users. Set its permissions to 0600 or delete it.`,
        "unsafe",
      );
    }
    descriptor = fs.openSync(
      filePath,
      fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0),
    );
    const openedStat = fs.fstatSync(descriptor);
    if (
      !openedStat.isFile() ||
      openedStat.dev !== pathStat.dev ||
      openedStat.ino !== pathStat.ino
    ) {
      throw new DevAuthSecretFileError(
        `The persisted local dev auth secret at ${filePath} changed while it was being opened. Delete it to generate a safe replacement.`,
        "unsafe",
      );
    }
    content = fs.readFileSync(descriptor, "utf8");
  } catch (error) {
    if (error instanceof DevAuthSecretFileError) throw error;
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT" || code === "ENOTDIR") {
      return { status: "absent" };
    }
    throw new DevAuthSecretFileError(
      `The persisted local dev auth secret at ${filePath} exists but could not be read. Fix its permissions or delete it.`,
      "unreadable",
      { cause: error },
    );
  } finally {
    if (descriptor !== undefined) fs.closeSync(descriptor);
  }
  const value = content.trim();
  if (!value) {
    throw new DevAuthSecretFileError(
      `The persisted local dev auth secret at ${filePath} is empty. Delete the file to generate a fresh one.`,
      "empty",
    );
  }
  return { status: "ok", value };
}

/**
 * Read the persisted local dev secret from
 * `<appRoot>/.agent-native/dev-auth-secret` (gitignored), creating it
 * exclusively on first use. Existing files are reused verbatim and never
 * overwritten, and the secret value is never logged.
 *
 * Throws `DevAuthSecretFileError` — never degrades — when the file exists
 * but is unreadable or empty, when it cannot be created, or when the file a
 * concurrent creator left behind cannot be read back. Absence is the only
 * non-throwing "create it" outcome.
 */
export function resolvePersistedDevAuthSecret(
  appRoot: string,
  generateSecret: () => string,
): string {
  const filePath = path.join(appRoot, DEV_AUTH_SECRET_PATH);
  const existing = readDevAuthSecretFile(filePath);
  if (existing.status === "ok") return existing.value;

  const secret = generateSecret();
  const dir = path.dirname(filePath);
  const tempPath = path.join(
    dir,
    `${path.basename(filePath)}.tmp-${process.pid}-${crypto.randomBytes(4).toString("hex")}`,
  );
  let createdTemp = false;
  try {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(tempPath, `${secret}\n`, { flag: "wx", mode: 0o600 });
    createdTemp = true;
    try {
      fs.linkSync(tempPath, filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "EEXIST") {
        const winner = readDevAuthSecretFile(filePath);
        if (winner.status === "ok") return winner.value;
        throw new DevAuthSecretFileError(
          `Another process created the dev auth secret at ${filePath} but it could not be read back.`,
          "race-unreadable",
          { cause: error },
        );
      }
      throw new DevAuthSecretFileError(
        `Could not persist the local dev auth secret at ${filePath}.`,
        "create-failed",
        { cause: error },
      );
    }
  } catch (error) {
    if (error instanceof DevAuthSecretFileError) throw error;
    throw new DevAuthSecretFileError(
      `Could not persist the local dev auth secret at ${filePath}.`,
      "create-failed",
      { cause: error },
    );
  } finally {
    if (createdTemp) {
      try {
        fs.unlinkSync(tempPath);
      } catch {
        // coercion-ok: best-effort cleanup of only the temp file this
        // invocation created; the persisted secret is already in place.
      }
    }
  }
  return secret;
}

/**
 * Resolve the Better Auth signing secret.
 *
 * Resolution order:
 *   1. `BETTER_AUTH_SECRET` env var — explicit, recommended for prod.
 *   2. Hosted workspace deploys can derive a per-purpose secret from the
 *      already-required `A2A_SECRET` root. This keeps fresh workspace branches
 *      bootable without reusing the raw A2A key as a cookie-signing key.
 *   3. Existing `.env.local` values in the template cwd — read-only
 *      compatibility for projects that already configured this secret.
 *   4. Generate a random 32-byte hex secret in local development and persist
 *      it at `<cwd>/.agent-native/dev-auth-secret` (mode 0600, created
 *      exclusively) so sessions survive dev-server restarts. Persistence
 *      failures throw rather than degrade.
 *
 * Why this matters: before this helper existed, missing `BETTER_AUTH_SECRET`
 * fell through to `GOOGLE_CLIENT_SECRET` / `ACCESS_TOKEN` / a hardcoded
 * string. If a template happened to have none of those, each dev-server
 * boot would re-fall back to the hardcoded value (still stable) — but
 * rotating Google credentials, toggling `ACCESS_TOKEN`, or churning the
 * fallback chain would invalidate every signed cookie and force everyone
 * to sign in again. We still read explicit env configuration, but never
 * auto-write a generated secret into env files.
 */
// One refusal per process and missing key: every caller rethrows the same
// error instead of rebuilding the report, so error capture sees one failure,
// not one new error per request.
let missingAuthSecretRefusal:
  | { key: string; error: MissingAuthSecretError }
  | undefined;

function resolveAuthSecret(appRoot = process.cwd()): string {
  if (process.env.BETTER_AUTH_SECRET) return process.env.BETTER_AUTH_SECRET;
  const workspaceDerivedSecret = getWorkspaceA2ADerivedSecret("better-auth");
  if (workspaceDerivedSecret) return workspaceDerivedSecret;

  // In production, beyond the workspace A2A-derived fallback above, never
  // auto-generate or use legacy fallbacks. A generated secret invalidates every
  // signed session cookie on the next cold start (serverless filesystems
  // aren't persistent), and the legacy hardcoded fallback is identical across
  // every deploy that hits it — both are serious enough to fail the boot loudly
  // so the deployer notices. The setup page that replaces sign-in reports the
  // same decision through getMissingDeploySettings(), so keep it the only one.
  const missingKey = getMissingAuthSecretKey();
  if (missingKey !== null) {
    if (missingAuthSecretRefusal?.key === missingKey) {
      throw missingAuthSecretRefusal.error;
    }
    const report = getRuntimeConfigReport(
      process.env,
      { authEnabled: true, databaseRequired: false },
      {
        environment: "production",
        phase: "runtime",
        appName: process.env.APP_NAME,
      },
    );
    const refusal = new MissingAuthSecretError(
      formatRuntimeConfigReport(report),
    );
    missingAuthSecretRefusal = { key: missingKey, error: refusal };
    throw refusal;
  }

  const existing = readEnvLocalSecret(path.resolve(appRoot, ".env.local"));
  if (existing) return existing;

  return resolvePersistedDevAuthSecret(appRoot, () =>
    crypto.randomBytes(32).toString("hex"),
  );
}

function readEnvLocalSecret(envLocalPath: string): string | undefined {
  try {
    const content = fs.readFileSync(envLocalPath, "utf8");
    const m = content.match(
      /^(?:export\s+)?BETTER_AUTH_SECRET\s*=\s*"?([^"\r\n]+)"?\s*$/m,
    );
    return m?.[1]?.trim() || undefined;
  } catch {
    return undefined;
  }
}

function normalizeTrackingSlug(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  const unscoped = trimmed.startsWith("@")
    ? (trimmed.split("/").pop() ?? trimmed)
    : trimmed;
  const slug = unscoped
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || undefined;
}

function knownTemplateSlug(value: string | undefined): string | undefined {
  const slug = normalizeTrackingSlug(value);
  if (!slug) return undefined;
  const withoutPrefix = slug.startsWith("agent-native-")
    ? slug.slice("agent-native-".length)
    : slug;
  return TEMPLATES.some((template) => template.name === withoutPrefix)
    ? withoutPrefix
    : undefined;
}

function readPackageName(): string | undefined {
  try {
    const pkgPath = path.join(process.cwd(), "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
      name?: string;
    };
    return pkg.name;
  } catch {
    return undefined;
  }
}

function appSlugFromUrl(value: string | undefined): string | undefined {
  if (!value?.trim()) return undefined;
  try {
    const raw = /^[a-z][a-z0-9+.-]*:\/\//i.test(value)
      ? value
      : `https://${value}`;
    const hostname = new URL(raw).hostname.toLowerCase();
    if (hostname.endsWith(".agent-native.com")) {
      return normalizeTrackingSlug(
        hostname.slice(0, -".agent-native.com".length),
      );
    }
    return normalizeTrackingSlug(hostname.split(".")[0]);
  } catch {
    return undefined;
  }
}

/** @internal */
export function resolveSignupTrackingIdentity(): {
  app?: string;
  template?: string;
} {
  const explicitApp =
    normalizeTrackingSlug(process.env.AGENT_NATIVE_APP) ||
    normalizeTrackingSlug(process.env.VITE_AGENT_NATIVE_APP);
  const packageApp =
    normalizeTrackingSlug(process.env.npm_package_name) ||
    normalizeTrackingSlug(readPackageName());
  const urlApp =
    appSlugFromUrl(process.env.APP_URL) ||
    appSlugFromUrl(process.env.BETTER_AUTH_URL) ||
    appSlugFromUrl(process.env.URL) ||
    appSlugFromUrl(process.env.DEPLOY_URL) ||
    appSlugFromUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    appSlugFromUrl(process.env.VERCEL_URL);
  const app =
    explicitApp ||
    urlApp ||
    packageApp ||
    normalizeTrackingSlug(process.env.APP_NAME);

  const template =
    knownTemplateSlug(process.env.AGENT_NATIVE_TEMPLATE) ||
    knownTemplateSlug(process.env.VITE_AGENT_NATIVE_TEMPLATE) ||
    knownTemplateSlug(process.env.APP_TEMPLATE) ||
    knownTemplateSlug(process.env.VITE_APP_TEMPLATE) ||
    knownTemplateSlug(app) ||
    knownTemplateSlug(packageApp) ||
    knownTemplateSlug(urlApp);

  return {
    ...(app ? { app } : {}),
    ...(template ? { template } : {}),
  };
}

/** @internal */
export function resolveSignupTrackingProperties(): Record<string, string> {
  const identity = resolveSignupTrackingIdentity();
  return {
    ...identity,
    ...(identity.app ? { agent_native_app: identity.app } : {}),
    ...(identity.template ? { agent_native_template: identity.template } : {}),
  };
}

export { isDeployPreview } from "./deploy-environment.js";
export {
  resolveEmailPasswordAuthPolicy,
  shouldSkipEmailVerification,
} from "./email-password-auth-policy.js";

export function getAuthSecret(): string {
  return resolveAuthSecret();
}

export interface BetterAuthInstance {
  handler: (request: Request) => Promise<Response>;
  api: {
    getSession: (opts: { headers: Headers }) => Promise<{
      user: {
        id: string;
        email: string;
        name: string;
        emailVerified: boolean;
      };
      session: {
        id: string;
        token: string;
        expiresAt: Date;
      };
    } | null>;
    signInEmail: (opts: {
      body: { email: string; password: string };
      headers?: Headers;
      returnHeaders?: boolean;
    }) => Promise<any>;
    signInMagicLink: (opts: {
      body: {
        email: string;
        name?: string;
        callbackURL?: string;
        newUserCallbackURL?: string;
        errorCallbackURL?: string;
        metadata?: Record<string, unknown>;
      };
      headers: Headers;
    }) => Promise<{ status: boolean }>;
    listUserAccounts: (opts: {
      headers: Headers;
    }) => Promise<Array<{ providerId: string }>>;
    setPassword: (opts: {
      body: { newPassword: string };
      headers: Headers;
    }) => Promise<{ status: boolean }>;
    changePassword: (opts: {
      body: { currentPassword: string; newPassword: string };
      headers: Headers;
    }) => Promise<{ status: boolean }>;
    signUpEmail: (opts: {
      body: {
        email: string;
        password: string;
        name: string;
        callbackURL?: string;
      };
      headers?: Headers;
    }) => Promise<any>;
    signOut: (opts: {
      headers: Headers;
      returnHeaders?: boolean;
    }) => Promise<any>;
    enableTwoFactor: (opts: {
      body: { method: "totp"; password?: string };
      headers: Headers;
      returnHeaders?: boolean;
    }) => Promise<any>;
    disableTwoFactor: (opts: {
      body: { password?: string };
      headers: Headers;
      returnHeaders?: boolean;
    }) => Promise<any>;
    verifyTOTP: (opts: {
      body: { code: string; trustDevice?: boolean };
      headers: Headers;
      returnHeaders?: boolean;
    }) => Promise<any>;
  };
}

export interface BetterAuthConfig {
  basePath?: string;
  sessionMaxAge?: number;
  socialProviders?: BetterAuthOptions["socialProviders"];
  plugins?: BetterAuthOptions["plugins"];
  googleScopes?: string[];
}

let _auth: BetterAuthInstance | undefined;
let _initPromise: Promise<BetterAuthInstance> | undefined;
let _authInitGeneration = 0;
let _neonAuthPool: any;

const pgAuthSchema = {
  user: pgTable("user", {
    id: pgText("id").primaryKey(),
    name: pgText("name").notNull(),
    email: pgText("email").notNull().unique(),
    emailVerified: pgBoolean("email_verified").notNull().default(false),
    twoFactorEnabled: pgBoolean("two_factor_enabled").notNull().default(false),
    onboardingRole: pgText("onboarding_role"),
    image: pgText("image"),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: pgTimestamp("updated_at", { withTimezone: true }).notNull(),
  }),
  twoFactor: pgTable("twoFactor", {
    id: pgText("id").primaryKey(),
    secret: pgText("secret").notNull(),
    backupCodes: pgText("backup_codes").notNull(),
    // guard:allow-identity-column — immutable Better Auth user id owned by the auth plugin
    userId: pgText("user_id").notNull(),
    verified: pgBoolean("verified").notNull().default(true),
    failedVerificationCount: pgBigint("failed_verification_count", {
      mode: "number",
    })
      .notNull()
      .default(0),
    lockedUntil: pgTimestamp("locked_until", { withTimezone: true }),
  }),
  session: pgTable("session", {
    id: pgText("id").primaryKey(),
    expiresAt: pgTimestamp("expires_at", { withTimezone: true }).notNull(),
    token: pgText("token").notNull().unique(),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: pgTimestamp("updated_at", { withTimezone: true }).notNull(),
    ipAddress: pgText("ip_address"),
    userAgent: pgText("user_agent"),
    userId: pgText("user_id").notNull(),
    activeOrganizationId: pgText("active_organization_id"),
  }),
  account: pgTable("account", {
    id: pgText("id").primaryKey(),
    accountId: pgText("account_id").notNull(),
    providerId: pgText("provider_id").notNull(),
    userId: pgText("user_id").notNull(),
    accessToken: pgText("access_token"),
    refreshToken: pgText("refresh_token"),
    idToken: pgText("id_token"),
    accessTokenExpiresAt: pgTimestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: pgTimestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: pgText("scope"),
    password: pgText("password"),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: pgTimestamp("updated_at", { withTimezone: true }).notNull(),
  }),
  verification: pgTable("verification", {
    id: pgText("id").primaryKey(),
    identifier: pgText("identifier").notNull(),
    value: pgText("value").notNull(),
    expiresAt: pgTimestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: pgTimestamp("updated_at", { withTimezone: true }).notNull(),
  }),
  organization: pgTable("organization", {
    id: pgText("id").primaryKey(),
    name: pgText("name").notNull(),
    slug: pgText("slug").notNull().unique(),
    logo: pgText("logo"),
    metadata: pgText("metadata"),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: pgTimestamp("updated_at", { withTimezone: true }).notNull(),
  }),
  member: pgTable("member", {
    id: pgText("id").primaryKey(),
    organizationId: pgText("organization_id").notNull(),
    userId: pgText("user_id").notNull(),
    role: pgText("role").notNull().default("member"),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: pgTimestamp("updated_at", { withTimezone: true }).notNull(),
  }),
  invitation: pgTable("invitation", {
    id: pgText("id").primaryKey(),
    organizationId: pgText("organization_id").notNull(),
    email: pgText("email").notNull(),
    role: pgText("role"),
    status: pgText("status").notNull().default("pending"),
    expiresAt: pgTimestamp("expires_at", { withTimezone: true }).notNull(),
    inviterId: pgText("inviter_id").notNull(),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: pgTimestamp("updated_at", { withTimezone: true }).notNull(),
  }),
  jwks: pgTable("jwks", {
    id: pgText("id").primaryKey(),
    publicKey: pgText("public_key").notNull(),
    privateKey: pgText("private_key").notNull(),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    expiresAt: pgTimestamp("expires_at", { withTimezone: true }),
    alg: pgText("alg"),
    crv: pgText("crv"),
  }),
  ssoProvider: pgTable("sso_provider", {
    id: pgText("id").primaryKey(),
    issuer: pgText("issuer").notNull(),
    oidcConfig: pgText("oidc_config"),
    samlConfig: pgText("saml_config"),
    userId: pgText("user_id"),
    providerId: pgText("provider_id").notNull().unique(),
    organizationId: pgText("organization_id"),
    domain: pgText("domain").notNull(),
    domainVerified: pgBoolean("domain_verified"),
  }),
  scimManagedConnection: pgTable("scim_managed_connection", {
    id: pgText("id").primaryKey(),
    creationRequestId: pgText("creation_request_id").notNull().unique(),
    connectionId: pgText("connection_id").notNull().unique(),
    provisioningDomainId: pgText("provisioning_domain_id").notNull(),
    status: pgText("status").notNull(),
    revision: pgBigint("revision", { mode: "number" }).notNull(),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    createdBy: pgText("created_by").notNull(),
    decommissionStartedAt: pgTimestamp("decommission_started_at", {
      withTimezone: true,
    }),
    decommissionStartedBy: pgText("decommission_started_by"),
    decommissionedAt: pgTimestamp("decommissioned_at", {
      withTimezone: true,
    }),
    decommissionedBy: pgText("decommissioned_by"),
  }),
  scimManagedCredential: pgTable("scim_managed_credential", {
    id: pgText("id").primaryKey(),
    connectionRecordId: pgText("connection_record_id").notNull(),
    credentialId: pgText("credential_id").notNull().unique(),
    tokenDigest: pgText("token_digest").notNull(),
    hashVersion: pgText("hash_version").notNull(),
    activeSlotKey: pgText("active_slot_key").notNull().unique(),
    status: pgText("status").notNull(),
    serializedScopes: pgText("serialized_scopes").notNull(),
    expiresAt: pgTimestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    createdBy: pgText("created_by").notNull(),
    lastUsedAt: pgTimestamp("last_used_at", { withTimezone: true }),
    revokedAt: pgTimestamp("revoked_at", { withTimezone: true }),
    revokedBy: pgText("revoked_by"),
    decommissionedAt: pgTimestamp("decommissioned_at", {
      withTimezone: true,
    }),
  }),
  scimManagedConnectionEvent: pgTable("scim_managed_connection_event", {
    id: pgText("id").primaryKey(),
    connectionRecordId: pgText("connection_record_id").notNull(),
    eventKey: pgText("event_key").notNull().unique(),
    sequence: pgBigint("sequence", { mode: "number" }).notNull(),
    type: pgText("type").notNull(),
    actorId: pgText("actor_id").notNull(),
    credentialId: pgText("credential_id"),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
  }),
  scimConnectionBinding: pgTable("scim_connection_binding", {
    id: pgText("id").primaryKey(),
    connectionId: pgText("connection_id").notNull(),
    connectionKey: pgText("connection_key").notNull().unique(),
    provisioningDomainId: pgText("provisioning_domain_id").notNull(),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    decommissionedAt: pgTimestamp("decommissioned_at", {
      withTimezone: true,
    }),
    decommissionStatus: pgText("decommission_status")
      .notNull()
      .default("active"),
    decommissionCursorUserId: pgText("decommission_cursor_user_id"),
    decommissionReconciledUserCount: pgBigint(
      "decommission_reconciled_user_count",
      { mode: "number" },
    )
      .notNull()
      .default(0),
    decommissionBatchCount: pgBigint("decommission_batch_count", {
      mode: "number",
    })
      .notNull()
      .default(0),
    decommissionRevision: pgBigint("decommission_revision", {
      mode: "number",
    })
      .notNull()
      .default(0),
    decommissionCompletedAt: pgTimestamp("decommission_completed_at", {
      withTimezone: true,
    }),
    decommissionLeaseId: pgText("decommission_lease_id"),
    decommissionLeaseExpiresAt: pgTimestamp("decommission_lease_expires_at", {
      withTimezone: true,
    }),
  }),
  scimIdentityTombstone: pgTable("scim_identity_tombstone", {
    id: pgText("id").primaryKey(),
    connectionId: pgText("connection_id").notNull(),
    provisioningDomainId: pgText("provisioning_domain_id").notNull(),
    externalId: pgText("external_id").notNull(),
    externalIdKey: pgText("external_id_key").notNull().unique(),
    userId: pgText("user_id").notNull(),
    profile: pgText("profile").notNull(),
    deletedAt: pgTimestamp("deleted_at", { withTimezone: true }).notNull(),
  }),
  scimSubject: pgTable("scim_subject", {
    id: pgText("id").primaryKey(),
    userId: pgText("user_id").notNull().unique(),
    profileSourceId: pgText("profile_source_id"),
    revision: pgBigint("revision", { mode: "number" }).notNull(),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: pgTimestamp("updated_at", { withTimezone: true }).notNull(),
  }),
  scimUser: pgTable("scim_user", {
    id: pgText("id").primaryKey(),
    connectionId: pgText("connection_id").notNull(),
    provisioningDomainId: pgText("provisioning_domain_id").notNull(),
    userId: pgText("user_id").notNull(),
    connectionUserKey: pgText("connection_user_key").notNull().unique(),
    userName: pgText("user_name").notNull(),
    userNameKey: pgText("user_name_key").notNull().unique(),
    primaryEmail: pgText("primary_email").notNull(),
    workEmailValueIndex: pgText("work_email_value_index").notNull(),
    emailValueIndex: pgText("email_value_index").notNull(),
    displayName: pgText("display_name").notNull(),
    formattedName: pgText("formatted_name").notNull(),
    givenName: pgText("given_name"),
    familyName: pgText("family_name"),
    serializedEmails: pgText("serialized_emails").notNull(),
    serializedAttributes: pgText("serialized_attributes"),
    externalId: pgText("external_id"),
    externalIdKey: pgText("external_id_key").unique(),
    active: pgBoolean("active").notNull(),
    orderKey: pgText("order_key").notNull().unique(),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: pgTimestamp("updated_at", { withTimezone: true }).notNull(),
  }),
  scimProjectionGrant: pgTable("scim_projection_grant", {
    id: pgText("id").primaryKey(),
    connectionId: pgText("connection_id").notNull(),
    provisioningDomainId: pgText("provisioning_domain_id").notNull(),
    scimUserId: pgText("scim_user_id").notNull(),
    userId: pgText("user_id").notNull(),
    sourceKind: pgText("source_kind").notNull(),
    sourceId: pgText("source_id").notNull(),
    sourceValue: pgText("source_value"),
    role: pgText("role").notNull(),
    grantKey: pgText("grant_key").notNull().unique(),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: pgTimestamp("updated_at", { withTimezone: true }).notNull(),
  }),
  scimGroup: pgTable("scim_group", {
    id: pgText("id").primaryKey(),
    connectionId: pgText("connection_id").notNull(),
    provisioningDomainId: pgText("provisioning_domain_id").notNull(),
    revision: pgBigint("revision", { mode: "number" }).notNull().default(0),
    displayName: pgText("display_name").notNull(),
    displayNameKey: pgText("display_name_key").notNull().unique(),
    externalId: pgText("external_id"),
    externalIdKey: pgText("external_id_key").unique(),
    orderKey: pgText("order_key").notNull().unique(),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: pgTimestamp("updated_at", { withTimezone: true }).notNull(),
  }),
  scimGroupMember: pgTable("scim_group_member", {
    id: pgText("id").primaryKey(),
    connectionId: pgText("connection_id").notNull(),
    groupId: pgText("group_id").notNull(),
    scimUserId: pgText("scim_user_id").notNull(),
    membershipKey: pgText("membership_key").notNull().unique(),
    createdAt: pgTimestamp("created_at", { withTimezone: true }).notNull(),
  }),
  frameworkOrganization: pgTable("organizations", {
    id: pgText("id").primaryKey(),
    name: pgText("name").notNull(),
    createdBy: pgText("created_by").notNull(),
    createdAt: pgBigint("created_at", { mode: "number" }).notNull(),
    allowedDomain: pgText("allowed_domain"),
  }),
  orgMember: pgTable("org_members", {
    id: pgText("id").primaryKey(),
    orgId: pgText("org_id").notNull(),
    email: pgText("email").notNull(),
    role: pgText("role").notNull(),
    joinedAt: pgBigint("joined_at", { mode: "number" }).notNull(),
    federationRemovalPendingAt: pgBigint("federation_removal_pending_at", {
      mode: "number",
    }),
  }),
  agentAuditLog: pgTable("agent_audit_log", {
    id: pgText("id").primaryKey(),
    createdAt: pgBigint("created_at", { mode: "number" }).notNull(),
    action: pgText("action").notNull(),
    caller: pgText("caller").notNull(),
    actorKind: pgText("actor_kind").notNull(),
    actorEmail: pgText("actor_email"),
    orgId: pgText("org_id"),
    targetType: pgText("target_type"),
    targetId: pgText("target_id"),
    status: pgText("status").notNull(),
    summary: pgText("summary"),
    input: pgText("input"),
    ownerEmail: pgText("owner_email"),
    visibility: pgText("visibility").notNull().default("private"),
  }),
  orgScimMembership: pgTable("org_scim_memberships", {
    id: pgText("id").primaryKey(),
    orgId: pgText("org_id").notNull(),
    userId: pgText("user_id").notNull(),
    memberId: pgText("member_id"),
    createdMembership: pgBoolean("created_membership").notNull(),
    createdAt: pgBigint("created_at", { mode: "number" }).notNull(),
  }),
  appMemberRole: pgTable("app_member_roles", {
    id: pgText("id").primaryKey(),
    orgId: pgText("org_id").notNull(),
    appId: pgText("app_id").notNull(),
    email: pgText("email").notNull(),
    role: pgText("role").notNull(),
    updatedBy: pgText("updated_by").notNull(),
    updatedAt: pgBigint("updated_at", { mode: "number" }).notNull(),
  }),
};

async function mirrorGoogleAccountToOAuthTokens(account: {
  providerId?: string;
  userId?: string;
  accountId?: string;
  accessToken?: string | null;
  refreshToken?: string | null;
  accessTokenExpiresAt?: Date | string | number | null;
  scope?: string | null;
  idToken?: string | null;
}): Promise<void> {
  if (!account || account.providerId !== "google") return;
  if (!account.userId) return;

  const accessToken = account.accessToken ?? undefined;
  if (!accessToken) {
    return;
  }

  const db = getDbExec();
  let email: string | undefined;
  try {
    const { rows } = await db.execute({
      sql: 'SELECT email FROM "user" WHERE id = ?',
      args: [account.userId],
    });
    email = (rows[0]?.email as string | undefined) ?? undefined;
  } catch (err) {
    console.error(
      "[auth] mirror Google tokens: failed to resolve user email from userId",
      err,
    );
    return;
  }
  if (!email) return;

  let expiryDate: number | undefined;
  const raw = account.accessTokenExpiresAt;
  if (raw instanceof Date) {
    expiryDate = raw.getTime();
  } else if (typeof raw === "number") {
    expiryDate = raw;
  } else if (typeof raw === "string") {
    const ms = Date.parse(raw);
    expiryDate = Number.isFinite(ms) ? ms : undefined;
  }

  const tokens: Record<string, unknown> = {
    access_token: accessToken,
    token_type: "Bearer",
  };
  if (account.refreshToken) tokens.refresh_token = account.refreshToken;
  if (expiryDate) tokens.expiry_date = expiryDate;
  if (account.scope) tokens.scope = account.scope;
  if (account.idToken) tokens.id_token = account.idToken;

  await saveOAuthTokens("google", email, tokens, email);
}

export async function getBetterAuth(
  config?: BetterAuthConfig,
): Promise<BetterAuthInstance> {
  if (_auth) return _auth;
  if (_initPromise) return _initPromise;

  const generation = _authInitGeneration;
  let initPromise: Promise<BetterAuthInstance>;
  initPromise = createBetterAuthInstance(config)
    .then((auth) => {
      if (generation !== _authInitGeneration) {
        throw new Error(
          "Better Auth initialization was invalidated before it completed.",
        );
      }
      _auth = auth;
      return auth;
    })
    .catch((error) => {
      if (_initPromise === initPromise) _initPromise = undefined;
      throw error;
    });
  _initPromise = initPromise;
  return initPromise;
}

export function getBetterAuthSync(): BetterAuthInstance | undefined {
  return _auth;
}

const BETTER_AUTH_MAGIC_LINK_VERIFY_MARKER =
  "/_agent-native/auth/ba/magic-link/verify";
const DESKTOP_MAGIC_LINK_CALLBACK_MARKER =
  "/_agent-native/auth/magic-link/desktop-callback";
const DESKTOP_MAGIC_LINK_LANDING_MARKER =
  "/_agent-native/auth/magic-link/desktop-landing";

export function desktopMagicLinkLandingUrl(value: string): string | undefined {
  try {
    const verificationUrl = new URL(value);
    const callbackValue = verificationUrl.searchParams.get("callbackURL");
    if (!callbackValue) return undefined;
    const callbackUrl = new URL(callbackValue, verificationUrl.origin);
    if (callbackUrl.origin !== verificationUrl.origin) return undefined;
    if (
      !canonicalFrameworkPathname(callbackUrl.pathname).endsWith(
        DESKTOP_MAGIC_LINK_CALLBACK_MARKER,
      )
    ) {
      return undefined;
    }

    const verificationPathname = canonicalFrameworkPathname(
      verificationUrl.pathname,
    );
    const verifyMarkerIndex = verificationPathname.lastIndexOf(
      BETTER_AUTH_MAGIC_LINK_VERIFY_MARKER,
    );
    if (verifyMarkerIndex < 0) return undefined;

    const landingUrl = new URL(verificationUrl.origin);
    landingUrl.pathname = publicFrameworkPath(
      verificationPathname.slice(0, verifyMarkerIndex) +
        DESKTOP_MAGIC_LINK_LANDING_MARKER,
    );
    for (const key of [
      "token",
      "callbackURL",
      "newUserCallbackURL",
      "errorCallbackURL",
    ]) {
      const queryValue = verificationUrl.searchParams.get(key);
      if (queryValue) landingUrl.searchParams.set(key, queryValue);
    }
    return landingUrl.toString();
  } catch {
    // coercion-ok: malformed provider URLs keep the original link unchanged.
    return undefined;
  }
}

export interface BetterAuthInternalAdapter {
  findUserByEmail: (
    email: string,
    options?: { includeAccounts: boolean },
  ) => Promise<{
    user: {
      id: string;
      email: string;
      name?: string;
      image?: string | null;
      emailVerified?: boolean;
      twoFactorEnabled?: boolean | null;
      onboardingRole?: string | null;
      createdAt?: Date | string;
    };
    accounts: Array<{ id: string; providerId: string; accountId: string }>;
  } | null>;
  listUsers?: (
    limit?: number,
    offset?: number,
    sortBy?: { field: string; direction: "asc" | "desc" },
    where?: Array<{
      field: string;
      value: string | number | boolean | string[] | number[] | Date | null;
      operator?:
        | "eq"
        | "ne"
        | "lt"
        | "lte"
        | "gt"
        | "gte"
        | "in"
        | "not_in"
        | "contains"
        | "starts_with"
        | "ends_with";
      connector?: "AND" | "OR";
      mode?: "sensitive" | "insensitive";
    }>,
  ) => Promise<
    Array<{
      id: string;
      email: string;
      name?: string;
      image?: string | null;
    }>
  >;
  linkAccount: (account: {
    userId: string;
    providerId: string;
    accountId: string;
  }) => Promise<unknown>;
  createUser: (user: {
    email: string;
    name: string;
    image?: string | null;
    emailVerified?: boolean;
  }) => Promise<{ id: string }>;
  createSession: (
    userId: string,
    dontRememberMe?: boolean,
    override?: { expiresAt?: Date; userAgent?: string; ipAddress?: string },
    overrideAll?: boolean,
  ) => Promise<{ token: string }>;
  deleteSession: (token: string) => Promise<void>;
  createOAuthUser?: (
    user: {
      email: string;
      name: string;
      image?: string | null;
      emailVerified?: boolean;
    },
    account: { providerId: string; accountId: string },
  ) => Promise<{ user: { id: string }; account: unknown }>;
  findAccountByProviderId: (
    accountId: string,
    providerId: string,
  ) => Promise<{ id: string; userId: string } | null>;
  replaceUnverifiedCredentialWithGoogle: (input: {
    userId: string;
    email: string;
    accountId: string;
  }) => Promise<void>;
  updateUser?: (
    userId: string,
    data: {
      name?: string;
      image?: string | null;
      emailVerified?: boolean;
      onboardingRole?: string | null;
    },
  ) => Promise<unknown>;
}

type BetterAuthContextAdapter = Omit<
  BetterAuthInternalAdapter,
  "replaceUnverifiedCredentialWithGoogle" | "findAccountByProviderId"
> & {
  findAccountByProviderId?: BetterAuthInternalAdapter["findAccountByProviderId"];
  findAccountByKey?: (accountKey: {
    accountId: string;
    providerId: string;
  }) => Promise<{ id: string; userId: string } | null>;
};

export function normalizeBetterAuthInternalAdapter(
  adapter: BetterAuthContextAdapter,
): BetterAuthInternalAdapter | undefined {
  const findAccountByProviderId =
    adapter.findAccountByProviderId ??
    (typeof adapter.findAccountByKey === "function"
      ? (accountId: string, providerId: string) =>
          adapter.findAccountByKey!({ accountId, providerId })
      : undefined);

  if (
    typeof adapter.findUserByEmail !== "function" ||
    typeof adapter.linkAccount !== "function" ||
    typeof adapter.createUser !== "function" ||
    typeof adapter.createSession !== "function" ||
    typeof adapter.deleteSession !== "function" ||
    typeof findAccountByProviderId !== "function"
  ) {
    return undefined;
  }

  return {
    ...adapter,
    findAccountByProviderId,
    replaceUnverifiedCredentialWithGoogle,
  } as BetterAuthInternalAdapter;
}

/**
 * Replace the only unverified credential account and add Google in one
 * database transaction. The read in ensureGoogleAuthIdentityWithAdapter is
 * only a fast path check; this method revalidates the account set while the
 * transaction owns the user row so a stale lookup cannot delete a different
 * identity.
 */
export async function replaceUnverifiedCredentialWithGoogle(input: {
  userId: string;
  email: string;
  accountId: string;
}): Promise<void> {
  const db = getDbExec();
  if (!db.transaction) {
    throw new Error(
      "Cannot replace an unverified credential identity without a database transaction",
    );
  }

  const timestamp = new Date().toISOString();
  const unverified = false;

  await db.transaction(async (tx) => {
    await tx.execute({
      sql: "SELECT pg_advisory_xact_lock(hashtextextended(?, 0::bigint))",
      args: [`google:${input.accountId}`],
    });

    const currentUser = await tx.execute({
      sql: 'SELECT id FROM "user" WHERE id = ? AND email = ? AND email_verified = ? FOR UPDATE',
      args: [input.userId, input.email, unverified],
    });
    if (currentUser.rows.length !== 1) {
      throw new Error(
        "The unverified credential identity changed before Google linking",
      );
    }

    const linkedGoogle = await tx.execute({
      sql: 'SELECT user_id FROM "account" WHERE provider_id = ? AND account_id = ? FOR UPDATE',
      args: ["google", input.accountId],
    });
    const linkedUserId = linkedGoogle.rows[0]?.user_id;
    if (linkedUserId && linkedUserId !== input.userId) {
      throw new Error("Google account is already linked to another user");
    }
    if (linkedUserId === input.userId) return;

    const accounts = await tx.execute({
      sql: 'SELECT id, provider_id FROM "account" WHERE user_id = ?',
      args: [input.userId],
    });
    const credentialRows = accounts.rows.filter(
      (row) => row.provider_id === "credential",
    );
    const claimRows = accounts.rows.filter(
      (row) =>
        row.provider_id !== "credential" &&
        row.provider_id !== IDENTITY_SSO_PROVIDER_ID,
    );
    if (credentialRows.length !== 1 || claimRows.length > 0) {
      throw new Error("Cannot link Google to an ambiguous unverified identity");
    }

    const credentialId = credentialRows[0]?.id;
    const deleted = await tx.execute({
      sql: 'DELETE FROM "account" WHERE id = ? AND user_id = ? AND provider_id = ?',
      args: [credentialId, input.userId, "credential"],
    });
    if (deleted.rowsAffected !== 1) {
      throw new Error(
        "The unverified credential identity changed before Google linking",
      );
    }

    await tx.execute({
      sql: 'DELETE FROM "session" WHERE user_id = ?',
      args: [input.userId],
    });
    await tx.execute({
      sql: "DELETE FROM sessions WHERE LOWER(email) = LOWER(?)",
      args: [input.email],
    });

    const updated = await tx.execute({
      sql: 'UPDATE "user" SET email_verified = ?, updated_at = ? WHERE id = ? AND email = ? AND email_verified = ?',
      args: [true, timestamp, input.userId, input.email, unverified],
    });
    if (updated.rowsAffected !== 1) {
      throw new Error(
        "The unverified credential identity changed before Google linking",
      );
    }

    await tx.execute({
      sql: 'INSERT INTO "account" (id, account_id, provider_id, user_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [
        crypto.randomUUID(),
        input.accountId,
        "google",
        input.userId,
        timestamp,
        timestamp,
      ],
    });
  });
}

export async function getBetterAuthInternalAdapter(
  config?: BetterAuthConfig,
): Promise<BetterAuthInternalAdapter | undefined> {
  const auth = await getBetterAuth(config);
  try {
    return await internalAdapterFromContext(auth);
  } catch {
    // Context resolution failed — caller falls back to the signup path.
  }
  return undefined;
}

async function internalAdapterFromContext(
  auth: BetterAuthInstance,
): Promise<BetterAuthInternalAdapter | undefined> {
  const ctx = await (
    auth as unknown as {
      $context?: Promise<{ internalAdapter?: BetterAuthContextAdapter }>;
    }
  ).$context;
  const ia = ctx?.internalAdapter;
  return ia ? normalizeBetterAuthInternalAdapter(ia) : undefined;
}

type BetterAuthActionSessionOverrides = {
  auth?: BetterAuthInstance;
  createSession?: typeof createBetterAuthSessionForEmail;
  adapter?: BetterAuthInternalAdapter;
};

const BRIDGED_SESSION_TTL_MS = 60_000;
const BRIDGED_SESSION_CLEANUP_TIMEOUT_MS = 5_000;
// ponytail: the short TTL bounds cleanup leaks; add a durable retry queue if failures need stronger guarantees.

export async function withBetterAuthActionSession<T>(
  email: string,
  requestHeaders: Headers,
  action: (headers: Headers) => Promise<T>,
  overrides?: BetterAuthActionSessionOverrides,
): Promise<T> {
  const auth = overrides?.auth ?? (await getBetterAuth());
  const existingSession = await auth.api.getSession({
    headers: requestHeaders,
  });
  if (existingSession) {
    if (
      existingSession.user.email.trim().toLowerCase() !==
      email.trim().toLowerCase()
    ) {
      throw new Error("Authenticated user mismatch.");
    }
    return action(new Headers(requestHeaders));
  }

  const createSession =
    overrides?.createSession ?? createBetterAuthSessionForEmail;
  const session = await createSession(email, undefined, {
    expiresAt: new Date(Date.now() + BRIDGED_SESSION_TTL_MS),
  });
  if (!session) throw new Error("Better Auth session is unavailable.");

  let outcome: { ok: true; value: T } | { ok: false; error: unknown };
  try {
    const headers = new Headers(requestHeaders);
    const authContext = await (
      auth as unknown as {
        $context: Promise<{
          authCookies: {
            sessionToken: { name: string };
            sessionData?: { name: string };
            dontRememberToken: { name: string };
          };
          secret: string;
        }>;
      }
    ).$context;
    const signCookieValue = (value: string) =>
      crypto
        .createHmac("sha256", authContext.secret)
        .update(value)
        .digest("base64");
    const sessionCookieName = authContext.authCookies.sessionToken.name;
    const sessionDataCookieName = authContext.authCookies.sessionData?.name;
    const dontRememberTokenCookieName =
      authContext.authCookies.dontRememberToken.name;
    const sessionCookie = `${sessionCookieName}=${encodeURIComponent(`${session.token}.${signCookieValue(session.token)}`)}`;
    const dontRememberTokenCookie = `${dontRememberTokenCookieName}=${encodeURIComponent(`true.${signCookieValue("true")}`)}`;
    const existingCookies = (headers.get("cookie") ?? "")
      .split(";")
      .filter((part) => {
        const cookieName = part.split("=", 1)[0]?.trim() ?? "";
        return (
          cookieName !== sessionCookieName &&
          cookieName !== dontRememberTokenCookieName &&
          (!sessionDataCookieName ||
            (cookieName !== sessionDataCookieName &&
              !cookieName.startsWith(`${sessionDataCookieName}.`)))
        );
      })
      .filter(Boolean);
    headers.set(
      "cookie",
      [...existingCookies, sessionCookie, dontRememberTokenCookie].join("; "),
    );
    outcome = { ok: true, value: await action(headers) };
  } catch (error) {
    outcome = { ok: false, error };
  }

  try {
    const adapter =
      overrides?.adapter ?? (await getBetterAuthInternalAdapter());
    if (!adapter)
      throw new Error("Better Auth session cleanup is unavailable.");
    let cleanupTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        adapter.deleteSession(session.token),
        new Promise<never>((_, reject) => {
          cleanupTimer = setTimeout(() => {
            reject(new Error("Better Auth session cleanup timed out."));
          }, BRIDGED_SESSION_CLEANUP_TIMEOUT_MS);
        }),
      ]);
    } finally {
      if (cleanupTimer) clearTimeout(cleanupTimer);
    }
  } catch (error) {
    console.error(
      "[auth] failed to delete temporary Better Auth session",
      error,
    );
  }

  if (!outcome.ok) throw outcome.error;
  return outcome.value;
}

export async function createBetterAuthSessionForEmail(
  email: string,
  config?: BetterAuthConfig,
  options?: { expiresAt?: Date },
): Promise<{ email: string; token: string; userId: string } | null> {
  // This helper is used by framework action bridges, but it still creates a
  // real Better Auth session. Do not let it mint a password-shaped session for
  // an organization that requires a provider-specific sign-in.
  if (await getRequiredAuthProviderForEmail(email)) return null;
  const adapter = await getBetterAuthInternalAdapter(config);
  if (!adapter) return null;
  const existing = await adapter.findUserByEmail(email, {
    includeAccounts: false,
  });
  if (!existing) return null;
  const session = options
    ? await adapter.createSession(existing.user.id, true, options, true)
    : await adapter.createSession(existing.user.id);
  return {
    email: existing.user.email,
    token: session.token,
    userId: existing.user.id,
  };
}

export async function setBetterAuthSessionCookie(
  event: H3Event,
  token: string,
): Promise<void> {
  const auth = (await getBetterAuth()) as unknown as {
    $context?: Promise<{
      authCookies: {
        sessionToken: {
          name: string;
          attributes: Record<string, unknown>;
        };
        sessionData: {
          name: string;
          attributes: Record<string, unknown>;
        };
        dontRememberToken: {
          name: string;
          attributes: Record<string, unknown>;
        };
      };
      secret: string;
      sessionConfig: { expiresIn: number };
    }>;
  };
  const context = await auth.$context;
  if (!context) throw new Error("Better Auth context is unavailable.");

  const signCookieValue = (value: string) =>
    crypto.createHmac("sha256", context.secret).update(value).digest("base64");
  const sessionCookie = context.authCookies.sessionToken;
  setCookie(event, sessionCookie.name, `${token}.${signCookieValue(token)}`, {
    ...sessionCookie.attributes,
    maxAge: context.sessionConfig.expiresIn,
  } as any);

  const incomingCookieNames = (event.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.split("=", 1)[0]?.trim() ?? "")
    .filter(Boolean);
  const sessionDataCookie = context.authCookies.sessionData;
  const sessionDataNames = new Set([
    sessionDataCookie.name,
    ...incomingCookieNames.filter((name) =>
      name.startsWith(`${sessionDataCookie.name}.`),
    ),
  ]);
  for (const name of sessionDataNames) {
    setCookie(event, name, "", {
      ...sessionDataCookie.attributes,
      maxAge: 0,
    } as any);
  }
  setCookie(event, context.authCookies.dontRememberToken.name, "", {
    ...context.authCookies.dontRememberToken.attributes,
    maxAge: 0,
  } as any);
}

export interface GoogleAuthIdentity {
  email: string;
  accountId: string;
  name?: string;
  image?: string;
}

function googleProfileImage(identity: GoogleAuthIdentity): string | undefined {
  return isGoogleProfileImageUrl(identity.image)
    ? identity.image.trim()
    : undefined;
}

async function syncGoogleProfile(
  adapter: BetterAuthInternalAdapter,
  existing: NonNullable<
    Awaited<ReturnType<BetterAuthInternalAdapter["findUserByEmail"]>>
  >,
  email: string,
  identity: GoogleAuthIdentity,
): Promise<void> {
  if (!adapter.updateUser) return;

  const name = identity.name?.trim();
  const image = googleProfileImage(identity);
  const updates: {
    name?: string;
    image?: string;
    emailVerified?: boolean;
  } = {};
  if (existing.user.emailVerified !== true) updates.emailVerified = true;
  if (
    name &&
    isEmailDerivedName(existing.user.name, email) &&
    existing.user.name?.trim() !== name
  ) {
    updates.name = name;
  }
  if (image && existing.user.image !== image) updates.image = image;
  if (Object.keys(updates).length > 0) {
    await adapter.updateUser(existing.user.id, updates);
  }
}

export async function ensureGoogleAuthIdentity(
  identity: GoogleAuthIdentity,
): Promise<boolean> {
  const adapter = await getBetterAuthInternalAdapter();
  if (!adapter) {
    throw new Error("Better Auth internal adapter is unavailable");
  }
  return ensureGoogleAuthIdentityWithAdapter(adapter, identity);
}

export async function ensureGoogleAuthIdentityWithAdapter(
  adapter: BetterAuthInternalAdapter,
  identity: GoogleAuthIdentity,
): Promise<boolean> {
  const email = identity.email.trim().toLowerCase();
  const accountId = identity.accountId.trim();
  if (!isDeploymentEmailDomainAllowed(email))
    throw new Error("Account domain is not allowed for this deployment");
  if (!email || !accountId) {
    throw new Error("Google identity is missing an email or account id");
  }

  const reconcilePendingInvitations = async (): Promise<void> => {
    try {
      await acceptPendingInvitationsForEmail(email);
    } catch (error) {
      console.error(
        "[auth] failed to reconcile pending invitations after Google verification",
        error,
      );
    }
  };

  const name = identity.name?.trim() || email.split("@")[0] || "User";
  const image = googleProfileImage(identity);
  const user = {
    email,
    name,
    emailVerified: true,
    ...(image ? { image } : {}),
  };
  const findExisting = () =>
    adapter.findUserByEmail(email, { includeAccounts: true });
  let existing = await findExisting();

  if (!existing) await enforceSignupAdmission(user);

  let linkedAccount = await adapter.findAccountByProviderId(
    accountId,
    "google",
  );
  if (linkedAccount) {
    if (!existing || linkedAccount.userId !== existing.user.id) {
      throw new Error("Google account is already linked to another user");
    }
    await syncGoogleProfile(adapter, existing, email, identity);
    return false;
  }

  if (!existing) {
    if (adapter.createOAuthUser) {
      try {
        await adapter.createOAuthUser(user, {
          providerId: "google",
          accountId,
        });
        return true;
      } catch (error) {
        // A concurrent first sign-in may have won the unique-email race. Only
        // continue if the canonical row now exists; otherwise preserve the
        // real adapter error and do not issue a legacy session.
        existing = await findExisting();
        if (!existing) throw error;

        // The account may have been linked by the concurrent sign-in that won
        // the create race. Re-read it before falling through to the legacy
        // link path, which must never create a duplicate association.
        linkedAccount = await adapter.findAccountByProviderId(
          accountId,
          "google",
        );
        if (linkedAccount) {
          if (linkedAccount.userId !== existing.user.id) {
            throw new Error("Google account is already linked to another user");
          }
          await syncGoogleProfile(adapter, existing, email, identity);
          return false;
        }
      }
    } else {
      const created = await adapter.createUser(user);
      await adapter.linkAccount({
        userId: created.id,
        providerId: "google",
        accountId,
      });
      await reconcilePendingInvitations();
      return true;
    }
  }

  if (!existing) {
    throw new Error("Could not resolve the canonical Google user");
  }
  const alreadyLinked = existing.accounts.some(
    (account) =>
      account.providerId === "google" && account.accountId === accountId,
  );
  if (alreadyLinked) {
    await syncGoogleProfile(adapter, existing, email, identity);
    return false;
  }

  // A password signup reserves the email before verification. If that row is
  // credential-only, remove the unverified credential and promote the same
  // canonical user to the verified Google identity. A third-party account makes
  // the claimant ambiguous, so keep the account-claim protection. The
  // framework's own identity-SSO link is not a third party: cross-app JIT
  // provisioning writes it alongside an unusable password credential, so
  // counting it as a claim left federated users permanently unable to sign in
  // with Google against a password account they never knowingly created.
  if (existing.user.emailVerified !== true) {
    const credentialAccounts = existing.accounts.filter(
      (account) => account.providerId === "credential",
    );
    const hasOtherAccounts = existing.accounts.some(
      (account) =>
        account.providerId !== "credential" &&
        account.providerId !== IDENTITY_SSO_PROVIDER_ID,
    );
    if (credentialAccounts.length !== 1 || hasOtherAccounts) {
      throw new Error(
        "Cannot link Google to an unverified email/password identity",
      );
    }

    await adapter.replaceUnverifiedCredentialWithGoogle({
      userId: existing.user.id,
      email,
      accountId,
    });
    await syncGoogleProfile(adapter, existing, email, identity);
    await reconcilePendingInvitations();
    return false;
  }
  await adapter.linkAccount({
    userId: existing.user.id,
    providerId: "google",
    accountId,
  });
  await syncGoogleProfile(adapter, existing, email, identity);
  return false;
}

type BetterAuthInitContext = Parameters<
  NonNullable<BetterAuthPlugin["init"]>
>[0];

/**
 * Better Auth runs mail callbacks through `runInBackgroundOrAwait`, which logs
 * and swallows their errors. Track the delivery promises so the runner can hand
 * them back and a failed send fails the request.
 */
export function trackAuthEmailDeliveries(ctx: BetterAuthInitContext) {
  const deliveries = new WeakSet<Promise<unknown>>();
  const emailVerification = ctx.options.emailVerification;
  const sendVerificationEmail = emailVerification?.sendVerificationEmail;
  if (emailVerification && sendVerificationEmail) {
    emailVerification.sendVerificationEmail = (...args) => {
      const delivery = sendVerificationEmail(...args);
      if (delivery instanceof Promise) deliveries.add(delivery);
      return delivery;
    };
  }
  const changeEmail = ctx.options.user?.changeEmail;
  const sendChangeEmailConfirmation = changeEmail?.sendChangeEmailConfirmation;
  if (changeEmail && sendChangeEmailConfirmation) {
    changeEmail.sendChangeEmailConfirmation = (...args) => {
      const delivery = sendChangeEmailConfirmation(...args);
      if (delivery instanceof Promise) deliveries.add(delivery);
      return delivery;
    };
  }
  if (!sendVerificationEmail && !sendChangeEmailConfirmation) return;
  const passwordOptions = ctx.options.emailAndPassword;
  const onExistingUserSignUp = passwordOptions?.onExistingUserSignUp;
  if (passwordOptions && onExistingUserSignUp) {
    passwordOptions.onExistingUserSignUp = (...args) => {
      const delivery = onExistingUserSignUp(...args);
      deliveries.add(delivery);
      return delivery;
    };
  }
  const runInBackgroundOrAwait = ctx.runInBackgroundOrAwait.bind(ctx);
  return {
    context: {
      runInBackgroundOrAwait(
        task: Parameters<BetterAuthInitContext["runInBackgroundOrAwait"]>[0],
      ) {
        // Better Auth swallows even awaited task errors; verification and
        // email-change mail must fail the request before the UI can claim
        // mail was sent.
        if (task instanceof Promise && deliveries.has(task)) return task;
        return runInBackgroundOrAwait(task);
      },
    },
  };
}

export async function resetBetterAuth(): Promise<void> {
  _authInitGeneration++;
  _auth = undefined;
  _initPromise = undefined;
  _neonAuthPool = undefined;
}

let _poolCloseHookRegistered = false;
let _dbExecCloseHookRegistered = false;
function resetAuthInstanceState(): void {
  _authInitGeneration++;
  _auth = undefined;
  _initPromise = undefined;
  _neonAuthPool = undefined;
}

function resetAuthOnPoolClose(driver?: string, url?: string): void {
  if (_poolCloseHookRegistered) return;
  _poolCloseHookRegistered = true;
  onSharedDbPoolsClosed(resetAuthInstanceState);
  if (driver && url) {
    onSharedDbPoolReplaced(driver, url, resetAuthInstanceState);
  }
}

function resetAuthOnDbExecClose(): void {
  if (_dbExecCloseHookRegistered) return;
  _dbExecCloseHookRegistered = true;
  // Nitro can close this worker's PGlite client before the process exits.
  onDbClientsClosing(() => {
    resetAuthInstanceState();
    _dbExecCloseHookRegistered = false;
  });
}

async function createBetterAuthInstance(
  config?: BetterAuthConfig,
): Promise<BetterAuthInstance> {
  // Better Auth derives every URL it hands out — social-provider callbacks,
  // magic-link verification, password reset — from this base path, so it
  // must be the PUBLIC one. The framework still mounts the handler on the
  // internal path and passes Better Auth a request in public form.
  const basePath = publicFrameworkPath(
    `${getConfiguredAppBasePath()}${config?.basePath ?? "/_agent-native/auth/ba"}`,
  );
  const access = getAppConfig().access;

  const socialProviders: BetterAuthOptions["socialProviders"] = {
    ...config?.socialProviders,
  };

  const extraScopes = config?.googleScopes ?? [];
  const configuredGoogleProvider =
    typeof config?.socialProviders?.google === "function"
      ? await config.socialProviders.google()
      : config?.socialProviders?.google;
  const configuredGoogleCredentials =
    configuredGoogleProvider &&
    typeof configuredGoogleProvider.clientId === "string" &&
    typeof configuredGoogleProvider.clientSecret === "string"
      ? {
          clientId: configuredGoogleProvider.clientId,
          clientSecret: configuredGoogleProvider.clientSecret,
        }
      : null;
  const googleCredentials =
    extraScopes.length > 0
      ? process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
        ? {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          }
        : configuredGoogleCredentials
      : (resolveGoogleSignInCredentials() ?? configuredGoogleCredentials);
  recordActiveGoogleSignInCredentials(googleCredentials);
  if (googleCredentials) {
    // When the template requests broader scopes (Gmail, Calendar, etc.)
    // ask for them on the primary sign-in flow so a separate "Connect
    // Google" round-trip isn't needed. `accessType: "offline"` plus
    // `prompt: "consent"` ensures we always receive a refresh token back —
    // Google only re-issues a refresh token on consent, so re-signing in
    // (e.g. after switching machines) would otherwise leave us with an
    // access token that can't be refreshed.
    const baseScopes = ["openid", "email", "profile"];
    const mergedScopes = Array.from(new Set([...baseScopes, ...extraScopes]));
    socialProviders.google = {
      ...(configuredGoogleProvider ?? {}),
      clientId: googleCredentials.clientId,
      clientSecret: googleCredentials.clientSecret,
      ...(extraScopes.length > 0
        ? {
            scope: mergedScopes,
            accessType: "offline" as const,
            prompt: "consent" as const,
          }
        : {}),
    };
  }

  if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
    socialProviders.github = {
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    };
  }
  const chatgptCredentials = resolveChatGptSignInCredentials();
  const chatgptPlugins: BetterAuthPlugin[] = chatgptCredentials
    ? [
        genericOAuth({
          config: [buildChatGptOAuthProviderConfig(chatgptCredentials)],
        }),
      ]
    : [];
  const configuredSocialProviderIds = [
    ...Object.entries(socialProviders)
      .filter(([, provider]) => Boolean(provider))
      .map(([id]) => id),
    ...(chatgptCredentials ? ["chatgpt"] : []),
  ];

  const database = await buildDatabaseConfig();

  const secret = resolveAuthSecret();

  const appUrl = getAppProductionUrl();
  // A UI served from another origin calls auth endpoints with credentials
  // once CORS admits it, so Better Auth's origin check must admit it too.
  const configuredOrigins = [
    ...new Set([
      ...getConfiguredOriginAllowlist(),
      ...readCorsAllowedOrigins().map(normalizeCorsOrigin),
    ]),
  ];
  const cookieNamespace = resolveAuthCookieNamespace();
  const emailReadiness = getDeploymentEmailReadiness();
  const { requireEmailVerification, disableSignUp } =
    resolveEmailPasswordAuthPolicy(emailReadiness);
  console.info("[auth] email/password sign-up policy", {
    emailProvider: emailReadiness.provider,
    emailReadiness: emailReadiness.status,
    requireEmailVerification,
    disableSignUp,
  });

  const shouldMirrorGoogleAccountTokens =
    (config?.googleScopes?.length ?? 0) > 0;

  const configuredPlugins = config?.plugins ?? [];
  const hasConfiguredTwoFactor = configuredPlugins.some(
    (plugin) => plugin.id === "two-factor",
  );

  const enterprisePlugins: BetterAuthPlugin[] = [];
  if (
    enterpriseAuthAdaptersBuilt &&
    (access.sso.enabled || access.scim.enabled)
  ) {
    enterprisePlugins.push(
      frameworkOrgBridgePlugin as unknown as BetterAuthPlugin,
    );
  }
  if (enterpriseAuthAdaptersBuilt && access.sso.enabled) {
    const { sso } = await loadOptionalPeer(
      "@better-auth/sso",
      () => import("@better-auth/sso"),
    );
    enterprisePlugins.push(
      sso({
        domainVerification: { enabled: true },
        resolveUser: ({ providerId, providerUser }, context) =>
          resolveFrameworkSSOUser(
            { providerId, email: providerUser.email },
            context.database,
          ),
        provisionUserOnEveryLogin: true,
        provisionUser: async ({ user }) => {
          await autoJoinDomainMatchingOrgs(user.email, {
            activateJoinedOrg: "if-missing",
          });
          await acceptPendingInvitationsForEmail(user.email);
        },
      }),
    );
  }
  if (!enterpriseAuthAdaptersBuilt && access.sso.enabled) {
    throw new Error(
      "Organization SSO is enabled, but this deployment was built without enterprise auth adapters. Rebuild with AUTH_SSO=true.",
    );
  }
  if (enterpriseAuthAdaptersBuilt && access.scim.enabled) {
    const { scim } = await loadOptionalPeer(
      "@better-auth/scim",
      () => import("@better-auth/scim"),
    );
    // Better Auth intentionally requires a separate 32-character HMAC secret
    // for managed SCIM credentials. Falling back to the deployment auth secret
    // keeps the opt-in feature usable for existing deployments while allowing
    // operators to rotate the SCIM boundary independently via app-config.
    const credentialHashSecret = access.scim.credentialHashSecret ?? secret;
    if (credentialHashSecret.length < 32) {
      throw new Error(
        "AUTH_SCIM_CREDENTIAL_HASH_SECRET (or BETTER_AUTH_SECRET) must contain at least 32 characters when SCIM is enabled",
      );
    }
    enterprisePlugins.push(
      scim({
        connections: [],
        managedConnections: { credentialHashSecret },
        identity: createFrameworkSCIMIdentity(),
      }),
    );
  }
  if (!enterpriseAuthAdaptersBuilt && access.scim.enabled) {
    throw new Error(
      "Organization SCIM is enabled, but this deployment was built without enterprise auth adapters. Rebuild with AUTH_SCIM=true.",
    );
  }

  const magicLinkPlugin = magicLink({
    expiresIn: 60 * 5,
    storeToken: "hashed",
    rateLimit: { window: 60, max: 5 },
    disableSignUp,
    sendMagicLink: async ({ email, url, token }) => {
      let urlPath: string | undefined;
      let urlQueryKeys: string[] | undefined;
      try {
        const parsedURL = new URL(url);
        urlPath = parsedURL.pathname;
        urlQueryKeys = [...parsedURL.searchParams.keys()].sort();
      } catch {
        // coercion-ok: diagnostics must never make email delivery fail.
        // Better Auth owns URL construction; keep diagnostics non-fatal.
      }
      if (typeof token === "string") {
        console.info("[agent-native][magic-link]", {
          phase: "issued",
          tokenDigest: crypto
            .createHash("sha256")
            .update(token)
            .digest("hex")
            .slice(0, 16),
          expectedStoredIdentifierPrefix: crypto
            .createHash("sha256")
            .update(token)
            .digest("base64url")
            .slice(0, 16),
          urlPath,
          urlQueryKeys,
        });
      }
      if (typeof token === "string" && token) {
        const hook = magicLinkIssuedTokenHookStorage.getStore();
        if (hook) {
          try {
            await hook(email, token);
          } catch (error) {
            console.warn(
              "[agent-native][magic-link] failed to record Builder signup challenge:",
              error instanceof Error ? error.name : typeof error,
            );
            const { captureError } = await import("./capture-error.js");
            captureError(error, {
              route: "magic-link",
              tags: { phase: "builder-signup-challenge" },
            });
          }
        }
      }
      const deliveredMagicLinkUrl =
        desktopMagicLinkLandingUrl(url) ?? emailAuthLinkLandingUrl(url) ?? url;
      const { subject, html, text, appSender } = await renderTransactionalEmail(
        CORE_MAGIC_LINK_EMAIL_ID,
        {
          email,
          magicLinkUrl: deliveredMagicLinkUrl,
        },
      );
      try {
        await sendEmail({
          to: email,
          subject,
          html,
          text,
          ...(appSender ? { appSender } : {}),
          disableClickTracking: true,
          templateId: CORE_MAGIC_LINK_EMAIL_ID,
          authCritical: true,
        });
      } catch (error) {
        if (!(error instanceof EmailProviderError)) throw error;
        const failure = new MagicLinkDeliveryError();
        const tags = {
          provider: error.provider,
          provider_status: String(error.responseStatus),
        };
        if (
          !getRequestContext()?.isSyntheticTraffic &&
          !captureRouteError(failure, { route: "magic-link", tags })
        ) {
          console.error("[auth] sign-in email rejected", tags);
        }
        throw failure;
      }
    },
  });

  const sendVerificationEmail: NonNullable<
    NonNullable<BetterAuthOptions["emailVerification"]>["sendVerificationEmail"]
  > = async ({ user, url, token }) => {
    const deliveredVerifyUrl = emailAuthLinkLandingUrl(url) ?? url;
    const emailChange = await verifiedEmailChangeFromToken(
      token,
      secret,
      user.email,
    );
    if (emailChange)
      await preflightEmailIdentityRekey(
        emailChange.oldEmail,
        emailChange.newEmail,
      );
    const renderedEmail = await renderTransactionalEmail(
      emailChange
        ? CORE_CHANGE_EMAIL_VERIFICATION_EMAIL_ID
        : CORE_VERIFY_SIGNUP_EMAIL_ID,
      { email: user.email, verifyUrl: deliveredVerifyUrl },
    );
    try {
      await sendEmail({
        to: user.email,
        ...renderedEmail,
        disableClickTracking: true,
        templateId: emailChange
          ? CORE_CHANGE_EMAIL_VERIFICATION_EMAIL_ID
          : CORE_VERIFY_SIGNUP_EMAIL_ID,
        authCritical: true,
        timeoutMs: VERIFICATION_EMAIL_TIMEOUT_MS,
      });
    } catch (error) {
      console.error(
        "[auth] verification email send failed",
        verificationEmailFailureLogFields(error, emailReadiness, user.email),
      );
      throw error;
    }
  };

  const auth = betterAuth({
    basePath,
    baseURL: appUrl,
    database,
    trustedOrigins: appUrl.startsWith("https://")
      ? configuredOrigins
      : (request) => [...configuredOrigins, requestForwardedOrigin(request)],
    secret,
    emailAndPassword: {
      enabled: true,
      disableSignUp,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      // Email verification is enabled only when a provider is ready. Without
      // one, hosted deployments keep password signup available.
      requireEmailVerification,
      onExistingUserSignUp: requireEmailVerification
        ? async ({ user }) => {
            // Duplicate signup is unauthenticated, and direct auth.api calls
            // such as the register route skip Better Auth's IP rate limit.
            // The lock makes a concurrent signup for this address wait for
            // this transaction, so it sees the sent row before checking.
            const db = getDbExec();
            await db.execute({
              sql: "SELECT pg_advisory_xact_lock(hashtextextended(?, 0::bigint))",
              args: [`existing-account-verification:${user.email}`],
            });
            const { rows } = await db.execute({
              sql: `SELECT 1 FROM email_log
                WHERE template_id = ? AND recipient = ? AND status = 'sent' AND created_at > ?
                LIMIT 1`,
              args: [
                CORE_VERIFY_SIGNUP_EMAIL_ID,
                user.email,
                Date.now() - EXISTING_ACCOUNT_VERIFICATION_COOLDOWN_MS,
              ],
            });
            if (rows.length > 0) return;
            const endpoint = getCurrentAuthEndpointContext();
            const callbackURL =
              typeof endpoint.body?.callbackURL === "string" &&
              endpoint.body.callbackURL
                ? endpoint.body.callbackURL
                : "/";
            const token = await createEmailVerificationToken(
              secret,
              user.email,
            );
            const url = `${endpoint.context.baseURL}/verify-email?token=${token}&callbackURL=${encodeURIComponent(callbackURL)}`;
            await sendVerificationEmail({ user, url, token });
          }
        : undefined,
      sendResetPassword: async ({ user, token }) => {
        const appBasePath = (
          process.env.VITE_APP_BASE_PATH ||
          process.env.APP_BASE_PATH ||
          ""
        ).replace(/\/$/, "");
        const resetUrl = `${appUrl}${appBasePath}${publicFrameworkPath("/_agent-native/auth/reset")}?token=${encodeURIComponent(token)}`;
        const { subject, html, text, appSender } =
          await renderTransactionalEmail(CORE_RESET_PASSWORD_EMAIL_ID, {
            email: user.email,
            resetUrl,
          });
        await sendEmail({
          to: user.email,
          subject,
          html,
          text,
          appSender,
          disableClickTracking: true,
          templateId: CORE_RESET_PASSWORD_EMAIL_ID,
          authCritical: true,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: requireEmailVerification,
      autoSignInAfterVerification: true,
      sendVerificationEmail,
      afterEmailVerification: async (user, request) => {
        if (!request) return;
        const token = new URL(request.url).searchParams.get("token");
        if (!token) return;
        const emailChange = await verifiedEmailChangeFromToken(
          token,
          secret,
          user.email,
        );
        if (!emailChange) {
          track(
            "email_verified",
            { ...resolveSignupTrackingProperties(), email_verified: true },
            { userId: user.email, authUserId: user.id },
          );
          return;
        }
        const db = getDbExec();
        try {
          await executeIdentityRekey(
            identityRekeyDbFromExec(db),
            emailChange.oldEmail,
            emailChange.newEmail,
            {
              accountAlreadyUpdated: true,
              actorEmail: user.email,
              caller: "email-verification",
            },
          );
        } catch (error) {
          console.error("[identity] email rekey deferred for retry", error);
        }
      },
    },
    user: {
      changeEmail: {
        enabled: emailReadiness.status === "ready",
        updateEmailWithoutVerification: false,
        sendChangeEmailConfirmation: async ({ user, newEmail, url }) => {
          await preflightEmailIdentityRekey(user.email, newEmail);
          const confirmationUrl = emailAuthLinkLandingUrl(url) ?? url;
          const renderedEmail = await renderTransactionalEmail(
            CORE_CHANGE_EMAIL_CONFIRMATION_EMAIL_ID,
            { email: user.email, newEmail, confirmationUrl },
          );
          await sendEmail({
            to: user.email,
            ...renderedEmail,
            disableClickTracking: true,
            templateId: CORE_CHANGE_EMAIL_CONFIRMATION_EMAIL_ID,
            authCritical: true,
          });
        },
      },
      additionalFields: {
        onboardingRole: {
          type: "string",
          required: false,
          input: false,
        },
      },
    },
    socialProviders,
    account: {
      // Merge accounts when a user signs in with a social provider using an
      // email that already has a local email/password account (or vice versa).
      // Only providers listed in `trustedProviders` auto-link — these are the
      // ones that verify emails at the identity layer. Never add a provider
      // here that lets users claim an unverified email; that would be an
      // account-takeover vector.
      accountLinking: {
        enabled: true,
        trustedProviders: ["google", "github"],
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session, context) => {
            const email = await getAuthEmailForUserId(
              session.userId,
              context?.context.adapter,
            );
            if (!isDeploymentEmailDomainAllowed(email)) return false;
            const requiredProvider =
              await getRequiredAuthProviderForEmail(email);
            if (!requiredProvider) return;

            const path = stringifyValue(context?.path ?? "").toLowerCase();
            const requestUrl = context?.request?.url ?? "";
            const providerValues = [
              path,
              requestUrl,
              String(
                (context?.params as Record<string, unknown> | undefined)
                  ?.provider ?? "",
              ),
              String(
                (context?.params as Record<string, unknown> | undefined)?.id ??
                  "",
              ),
              String(
                (context?.params as Record<string, unknown> | undefined)
                  ?.providerId ?? "",
              ),
              String(
                (context?.body as Record<string, unknown> | undefined)
                  ?.provider ?? "",
              ),
              String(
                (context?.body as Record<string, unknown> | undefined)
                  ?.providerId ?? "",
              ),
            ].map((value) => value.toLowerCase());
            if (requiredProvider === "google") {
              if (!providerValues.some((value) => value.includes("google"))) {
                return false;
              }
              return;
            }

            const providerId = requiredProvider.slice(4).toLowerCase();
            const providerParams = context?.params as
              | Record<string, unknown>
              | undefined;
            const explicitProvider = [
              providerParams?.providerId,
              providerParams?.provider,
              providerParams?.id,
              (context?.body as Record<string, unknown> | undefined)
                ?.providerId,
            ]
              .map((value) => String(value ?? "").toLowerCase())
              .filter(Boolean);
            const pathMatchesProvider = providerValues.some((value) => {
              if (!value.includes("/sso/")) return false;
              try {
                const path = value.startsWith("http")
                  ? new URL(value).pathname
                  : value.split("?", 1)[0];
                return path
                  .split("/")
                  .some((part) => decodeURIComponent(part) === providerId);
              } catch (error) {
                console.warn(
                  "[auth] could not parse SSO provider callback path",
                  error,
                );
                return false;
              }
            });
            if (
              !explicitProvider.includes(providerId) &&
              !pathMatchesProvider
            ) {
              return false;
            }
          },
          after: async (session) => {
            const email = await getAuthEmailForUserId(session.userId);
            if (!isBootstrapAdmin(email)) return;
            const adapter = await getBetterAuthInternalAdapter();
            const existing = await adapter?.findUserByEmail(email, {
              includeAccounts: false,
            });
            if (existing?.user.emailVerified !== true) return;
            const { bootstrapAdminOrganization } =
              await import("../org/context.js");
            await bootstrapAdminOrganization(email);
          },
        },
        update: {
          before: async (session, context) =>
            keepRunnerSessionExpiry(session, context),
        },
      },
      user: {
        create: {
          before: async (user, context) => {
            await enforceSignupAdmission(user, context);
          },
          after: async (
            user: {
              id?: string;
              email?: string;
              name?: string | null;
              emailVerified?: boolean;
            },
            context?: BetterAuthUserCreateContext | null,
          ) => {
            const email = user?.email;
            if (!email) return;

            await emitSignupEventForCreatedUser(user, context);

            const actingUserId = context?.context?.session?.user?.id;
            if (user.id && (!actingUserId || actingUserId === user.id)) {
              let experimentId: string | undefined;
              try {
                const questionIntakeConfig =
                  getAppConfig().agent.questionIntake;
                experimentId = questionIntakeConfig?.experimentId;
                // raw-sql-ok: the assignment store binds the authenticated user ID as a query argument.
                await assignQuestionIntakeExperimentOnSignup(
                  questionIntakeConfig,
                  user.id,
                );
              } catch (error) {
                console.error(
                  "[auth] question-intake assignment failed after retry",
                  {
                    code: "question_intake_assignment_failed",
                    experimentId,
                  },
                );
                if (experimentId) {
                  try {
                    track(
                      "agent_experiment_assignment_failed",
                      {
                        experiment_id: experimentId,
                        failure_stage: "signup",
                        error_code: "question_intake_assignment_failed",
                      },
                      { authUserId: user.id, userId: email },
                    );
                  } catch {
                    console.error(
                      "[auth] failed to track question-intake assignment failure",
                      { code: "question_intake_assignment_tracking_failed" },
                    );
                  }
                }
                try {
                  const { captureError } = await import("./capture-error.js");
                  captureError(error, {
                    route: "auth.signup",
                    tags: {
                      failureClass: "question-intake-assignment",
                      errorCode: "question_intake_assignment_failed",
                    },
                    extra: { experimentId },
                  });
                } catch {
                  console.error(
                    "[auth] failed to report question-intake assignment failure",
                    { code: "question_intake_assignment_reporting_failed" },
                  );
                }
              }
            }

            if (user.emailVerified !== true) return;

            try {
              await acceptPendingInvitationsForEmail(email);
            } catch (err) {
              console.error(
                "[auth] failed to auto-accept pending invitations",
                err,
              );
            }
            try {
              await autoJoinDomainMatchingOrgs(email);
            } catch (err) {
              console.error(
                "[auth] failed to auto-join domain-matching orgs",
                err,
              );
            }
          },
        },
      },
      account: {
        // Mirror Google account tokens into `oauth_tokens` so existing
        // template code (mail's Gmail client, calendar's events fetcher)
        // can pick up Gmail/Calendar credentials from the primary sign-in
        // flow — no separate "Set up Google" page required.
        //
        // Better Auth fires `create` for first-time social sign-in and
        // `update` whenever a session re-issues tokens (e.g., the user
        // re-signs in to refresh the token). Both branches do the same
        // mirroring work; failures never block sign-in.
        create: {
          after: async (account: any) => {
            if (!shouldMirrorGoogleAccountTokens) return;
            await mirrorGoogleAccountToOAuthTokens(account).catch((err) => {
              console.error(
                "[auth] failed to mirror Google account tokens to oauth_tokens (create)",
                err,
              );
            });
          },
        },
        update: {
          after: async (account: any) => {
            if (!shouldMirrorGoogleAccountTokens) return;
            await mirrorGoogleAccountToOAuthTokens(account).catch((err) => {
              console.error(
                "[auth] failed to mirror Google account tokens to oauth_tokens (update)",
                err,
              );
            });
          },
        },
      },
    },
    session: {
      expiresIn: config?.sessionMaxAge ?? 60 * 60 * 24 * 30,
      updateAge: Math.min(
        60 * 60 * 24,
        config?.sessionMaxAge ?? 60 * 60 * 24 * 30,
      ), // refresh daily, or sooner for short custom sessions
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60, // 5 min cache
      },
    },
    advanced: {
      cookiePrefix: cookieNamespace.betterAuthCookiePrefix,
      // Keep callback URL validation active in test runs as well as production.
      disableOriginCheck: false,
      ...(appUrl.startsWith("https://") || isBuilderPreviewHttpsEnvironment()
        ? {
            defaultCookieAttributes: {
              sameSite: "none" as const,
              secure: true,
              partitioned: true,
            },
          }
        : {}),
      // When an effective shared cookie domain is set, share Better Auth's
      // session cookie across that domain. First-party `*.agent-native.com`
      // apps intentionally do not use this path because their auth DBs are
      // separate; Dispatch identity federation handles cross-app sign-in.
      ...(cookieNamespace.betterAuthCookieDomain
        ? {
            crossSubDomainCookies: {
              enabled: true,
              domain: cookieNamespace.betterAuthCookieDomain,
            },
          }
        : {}),
    },
    plugins: [
      magicLinkPlugin,
      // JWT: issue tokens for A2A calls, JWKS endpoint for verification. The
      // optional response header signs on every session check; it must not
      // turn a valid cookie session into a 500 when a key is stale.
      withJwksRotationRecovery(
        jwt({
          jwt: {
            issuer: appUrl,
            expirationTime: "15m",
          },
          disableSettingJwtHeader: true,
          adapter: { getJwks: (ctx) => readNewestJwks(ctx.context.adapter) },
        }),
      ),
      bearer(),
      ...(hasConfiguredTwoFactor
        ? []
        : [
            twoFactor({
              issuer: getAppConfig().app.name || "Agent-Native",
              allowPasswordless: true,
              accountLockout: { enabled: true },
            }),
          ]),
      ...chatgptPlugins,
      ...enterprisePlugins,
      ...configuredPlugins,
      {
        id: "verification-email-delivery",
        hooks: {
          before: [
            {
              matcher: (ctx) =>
                ctx.path === "/sign-up/email" && requireEmailVerification,
              handler: createAuthMiddleware(async () => {
                // A failed delivery rolls signup back; lazy log DDL must not
                // leave its readiness cache pointing at a rolled-back table.
                await ensureEmailLogTable();
              }),
            },
          ],
        },
        init: trackAuthEmailDeliveries,
      },
    ],
  });

  recordActiveSocialSignInProviders(configuredSocialProviderIds);
  return auth as unknown as BetterAuthInstance;
}

export async function buildDatabaseConfig(): Promise<
  BetterAuthOptions["database"]
> {
  assertHostedRuntimeDatabase();

  const url = getRuntimeDatabaseUrl("pglite:./data/pglite");
  const {
    buildResilientNeonPool,
    buildResilientPostgresJsClient,
    isNeonUrl,
    scopeDbToPoolTransactions,
  } = await import("../db/create-get-db.js");

  if (isPgliteUrl(url)) {
    resetAuthOnDbExecClose();
    const { drizzle } = await loadPgliteDrizzle();
    const client = await getPgliteClient(url);
    const db = drizzle({
      client: pgliteDrizzleClient(url, client),
      schema: pgAuthSchema,
    });
    const { drizzleAdapter } = await import("better-auth/adapters/drizzle");
    return drizzleAdapter(db, {
      provider: "pg",
      schema: pgAuthSchema,
      transaction: true,
    });
  }

  if (isNeonUrl(url)) {
    const { Pool } = await import("@neondatabase/serverless");
    resetAuthOnPoolClose("neon", url);
    _neonAuthPool = sharedDbPool(
      "neon",
      url,
      () => new Pool({ connectionString: url, ...neonPoolOptions() }),
    );
    const getActivePool = () => resolveSharedDbPool("neon", url, _neonAuthPool);
    guardNeonPool(_neonAuthPool, url, "db/neon-auth");
    const { drizzle } = await import("drizzle-orm/neon-serverless");
    const db = scopeDbToPoolTransactions(
      drizzle(buildResilientNeonPool(_neonAuthPool, getActivePool), {
        schema: pgAuthSchema,
      }),
      _neonAuthPool,
      getActivePool,
    );
    const { drizzleAdapter } = await import("better-auth/adapters/drizzle");
    return drizzleAdapter(db, {
      provider: "pg",
      schema: pgAuthSchema,
      transaction: true,
    });
  }

  const { default: postgres } = await import("postgres");
  resetAuthOnPoolClose("postgres-js", url);
  const sql = sharedDbPool("postgres-js", url, () =>
    postgres(url, pgPoolOptions(url)),
  );
  const getActivePool = () => resolveSharedDbPool("postgres-js", url, sql);
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const db = scopeDbToPoolTransactions(
    drizzle(buildResilientPostgresJsClient(sql, getActivePool), {
      schema: pgAuthSchema,
    }),
    sql,
    getActivePool,
  );
  const { drizzleAdapter } = await import("better-auth/adapters/drizzle");
  return drizzleAdapter(db, {
    provider: "pg",
    schema: pgAuthSchema,
    transaction: true,
  });
}
