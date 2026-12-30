import { randomUUID } from "node:crypto";

import {
  defineEventHandler,
  setResponseHeader,
  setResponseStatus,
  getMethod,
  getRequestHeader,
  type H3Event,
} from "h3";
import * as jose from "jose";

import "../authorization/check-action.js";
import { actionArgumentsHash } from "../action-arguments-identity.js";
import {
  withExecutionFence,
  type ExecutionFence,
} from "../agent/execution-fence.js";
import {
  TURN_EXECUTION_LEASE_MS,
  TurnExecutionLeaseBusyError,
  claimTaskExecutionLease,
  releaseTurnExecutionLease,
  renewTaskExecutionLease,
} from "../agent/run-store.js";
import { redactArgsToJson } from "../audit/redact.js";
import {
  extractBearerToken,
  verifyInternalToken,
} from "../integrations/internal-token.js";
import { parseServiceIdentityEmail } from "../org/service-identity.js";
import {
  assertServicePrincipalMayRun,
  recordServicePrincipalDenial,
  ServicePrincipalRefusedError,
} from "../org/service-principal-guard.js";
import {
  readBrowserTabIdHeader,
  readViewportModeHeader,
} from "../server/agent-run-context.js";
import { getConfiguredAppBasePath } from "../server/app-base-path.js";
import { readDeployCredentialEnv } from "../server/credential-provider.js";
import { getH3App } from "../server/framework-request-handler.js";
import { publicFrameworkPath } from "../server/framework-route-prefix.js";
import { readBody } from "../server/h3-helpers.js";
import { loadAllLazyActions } from "../server/lazy-actions.js";
import { hasSameOriginBrowserEvidence } from "../server/request-origin.js";
import type { AgentProfileMetadata } from "../shared/agent-profile.js";
import { generateAgentCard } from "./agent-card.js";
import { addAgentProfileExamples } from "./app-profile.js";
import { canonicalA2AAudience } from "./audience.js";
import {
  hasConfiguredA2ASecret,
  isA2AProductionRuntime,
  isTrustedLocalRequest,
  UNSIGNED_REMOTE_REQUEST_REFUSED,
} from "./auth-policy.js";
import {
  A2A_CHANNEL_REQUESTER_CLAIM,
  isChannelAccountEmail,
  normalizeChannelRequesterEmail,
} from "./channel-requester.js";
import { handleJsonRpcH3, processA2ATaskFromQueue } from "./handlers.js";
import {
  A2A_ORG_MEMBER_DELEGATION_TYPE,
  organizationPrincipalClaims,
  resolveA2AUserWorkspace,
  verifyA2AOrganizationIdentity,
  type A2AOrganizationCredential,
} from "./organization-identity.js";
import {
  claimA2AApproval,
  a2aTaskLeaseThreadId,
  getA2AApprovalForOwner,
  settleA2AApproval,
  type A2AApprovalRecord,
} from "./task-store.js";
import type { A2AConfig, AgentSkill } from "./types.js";

const A2A_TOKEN_ALGORITHMS = ["HS256"];

// The approval must open even when what its notice reads doesn't answer.
const APPROVAL_NOTICE_TIMEOUT_MS = 8_000;
const APPROVAL_NOTICE_UNAVAILABLE =
  "Details about this action couldn't be loaded, so it can't be approved right now. Reload the page to try again.";

interface ApprovalNotice {
  text: string;
  /** False when the details couldn't be read; the action can't be approved then. */
  available: boolean;
}

/**
 * Runs in the scope the approval's task ran in, not the browser's active
 * workspace: a personal task's action stays personal.
 */
async function runWithApprovalScope<T>(
  approval: { orgId: string | null },
  userEmail: string,
  run: () => Promise<T>,
  approvedNoticeId?: string,
): Promise<T> {
  const { runWithRequestContext } =
    await import("../server/request-context.js");
  return runWithRequestContext(
    {
      userEmail,
      ...(approval.orgId
        ? { orgId: approval.orgId }
        : { orgScope: "personal" as const }),
      ...(approvedNoticeId ? { approvedNoticeId } : {}),
    },
    run,
  );
}

/**
 * The failure is shown to the owner and not logged: the notice and its errors
 * can carry their private content.
 */
async function readApprovalNotice(
  read: NonNullable<A2AConfig["approvalNotice"]>,
  approval: A2AApprovalRecord,
): Promise<ApprovalNotice | undefined> {
  const signal = AbortSignal.timeout(APPROVAL_NOTICE_TIMEOUT_MS);
  const late = new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), {
      once: true,
    });
  });
  try {
    const text = await Promise.race([read(approval, { signal }), late]);
    return text ? { text, available: true } : undefined;
  } catch {
    // coercion-ok: the page says the details are missing instead of hiding it.
    return { text: APPROVAL_NOTICE_UNAVAILABLE, available: false };
  }
}

/** The notice of an approval its owner can still give, or give again. */
async function openApprovalNotice(
  config: A2AConfig,
  approval: A2AApprovalRecord,
  userEmail: string,
): Promise<ApprovalNotice | undefined> {
  const { approvalNotice } = config;
  const open =
    approval.status === "processing" ||
    (approval.status === "pending" && approval.expiresAt > Date.now());
  if (!approvalNotice || !open) return undefined;
  return runWithApprovalScope(approval, userEmail, () =>
    readApprovalNotice(approvalNotice, approval),
  );
}

let _warnedUnauthA2A = false;
function warnA2AUnauthOnce(): void {
  if (_warnedUnauthA2A) return;
  _warnedUnauthA2A = true;
  // eslint-disable-next-line no-console
  console.warn(
    "[a2a] No A2A_SECRET or apiKeyEnv configured — A2A endpoint accepts unauthenticated requests from this machine only. " +
      "Requests from other hosts are refused. Set A2A_SECRET before exposing or deploying this app.",
  );
}

const warnedDemotions = new Set<string>();
// A token that asserts a user but resolves to an organization principal is the
// signature of misaligned A2A secrets; without this the only symptom is every
// delegated call from that org failing later with no verified user. Keyed by
// org and cause so a changed cause logs again. Never log the secret or the
// asserted email.
function warnUserAssertionDemotedOnce(
  orgId: string,
  payload: jose.JWTPayload,
  reason: string,
): void {
  if (typeof payload.sub !== "string" || !payload.sub.trim()) return;
  const key = `${orgId}\n${reason}`;
  if (warnedDemotions.has(key)) return;
  warnedDemotions.add(key);
  // eslint-disable-next-line no-console
  console.warn(`[a2a] orgId=${orgId} ${reason}`);
}

/**
 * Result of verifying an inbound A2A JWT. `email` is present for deployment
 * user assertions or an explicitly opted-in org-member delegation. `orgDomain`
 * and `orgId` are bound to local organization metadata when present.
 */
export interface A2ATokenPayload {
  email: string | null;
  orgDomain: string | null;
  orgId?: string;
  identityAssurance?: "user" | "organization" | "org-member";
  /**
   * Who tagged the chat bot, on a user assertion for the channel's shared
   * account bound to an org. Unchecked until the receiver confirms membership.
   */
  channelRequester?: string;
  claims?: jose.JWTPayload;
}

export class A2AIdentityVerificationUnavailableError extends Error {
  override readonly cause: unknown;

  constructor(cause: unknown) {
    super("A2A identity verification is temporarily unavailable");
    this.name = "A2AIdentityVerificationUnavailableError";
    this.cause = cause;
  }
}

export function isA2AIdentityVerificationUnavailableError(
  error: unknown,
): error is A2AIdentityVerificationUnavailableError {
  return (
    error instanceof A2AIdentityVerificationUnavailableError ||
    (error instanceof Error &&
      error.name === "A2AIdentityVerificationUnavailableError")
  );
}

interface A2ATokenVerification {
  payload: A2ATokenPayload;
  /** Set only when the token's org claim was bound to local metadata. */
  verifiedOrgId?: string;
}

function identityPayload(
  payload: jose.JWTPayload,
  audienceOptions?: { includeClaims?: boolean },
  verifiedOrganization?: { orgId: string; orgDomain: string | null },
  identityAssurance?: "org-member",
): A2ATokenPayload {
  const email =
    typeof payload.sub === "string" && payload.sub.trim()
      ? payload.sub.trim()
      : null;
  const claims = verifiedOrganization
    ? {
        ...payload,
        org_id: verifiedOrganization.orgId,
        ...(verifiedOrganization.orgDomain
          ? { org_domain: verifiedOrganization.orgDomain }
          : { org_domain: undefined }),
      }
    : payload;
  const channelRequester =
    verifiedOrganization && !identityAssurance && isChannelAccountEmail(email)
      ? normalizeChannelRequesterEmail(payload[A2A_CHANNEL_REQUESTER_CLAIM])
      : null;
  return {
    email,
    orgDomain:
      verifiedOrganization?.orgDomain ?? (payload.org_domain as string) ?? null,
    ...(verifiedOrganization ? { orgId: verifiedOrganization.orgId } : {}),
    ...(!email && verifiedOrganization
      ? { identityAssurance: "organization" as const }
      : {}),
    ...(identityAssurance ? { identityAssurance } : {}),
    ...(channelRequester ? { channelRequester } : {}),
    ...(audienceOptions?.includeClaims ? { claims } : {}),
  };
}

function validOrgMemberDelegationClaims(payload: jose.JWTPayload): boolean {
  const email = typeof payload.sub === "string" ? payload.sub.trim() : "";
  const jti = typeof payload.jti === "string" ? payload.jti.trim() : "";
  const issuedAt = payload.iat;
  const expiresAt = payload.exp;
  const now = Math.floor(Date.now() / 1_000);
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  return (
    payload.typ === A2A_ORG_MEMBER_DELEGATION_TYPE &&
    email.length <= 320 &&
    email.includes("@") &&
    !/[\u0000-\u001f\u007f]/.test(email) &&
    jti.length > 0 &&
    jti.length <= 128 &&
    !/[\u0000-\u001f\u007f]/.test(jti) &&
    typeof issuedAt === "number" &&
    Number.isSafeInteger(issuedAt) &&
    typeof expiresAt === "number" &&
    Number.isSafeInteger(expiresAt) &&
    issuedAt <= now + 60 &&
    expiresAt > now &&
    expiresAt > issuedAt &&
    expiresAt - issuedAt <= 15 * 60 &&
    audiences.some(
      (audience) => typeof audience === "string" && audience.trim(),
    )
  );
}

async function verifyJwtWithSecret(
  token: string,
  secret: string,
  options: jose.JWTVerifyOptions,
): Promise<jose.JWTPayload | null> {
  try {
    const { payload } = await jose.jwtVerify(
      token,
      new TextEncoder().encode(secret),
      options,
    );
    return isMcpCredential(payload) ? null : payload;
  } catch {
    // coercion-ok: invalid signatures, expiry, or audience are rejected tokens; credential lookup failures throw separately.
    return null;
  }
}

function isMcpCredential(payload: jose.JWTPayload): boolean {
  return (
    payload.scope === "mcp-connect" || payload.typ === "agent-native-mcp-oauth"
  );
}

/**
 * Resolve the audience (`aud`) value to expect in an inbound JWT. We use the
 * receiver's app URL — it's the natural identifier of "who this token was
 * minted for". Returns undefined when no app URL is configured and no request
 * host is derivable; `verifyA2AToken` then rejects any token that carries an
 * `aud` claim (fail closed — a correctly signed token minted for another
 * service must not verify here). Only tokens without an `aud` claim (minted
 * before the audience claim shipped) skip the audience check.
 */
function expectedJwtAudience(
  event: any,
  options?: {
    routePrefix?: string;
    allowBaseAudience?: boolean;
  },
): string | string[] | undefined {
  const fromEnv =
    process.env.APP_URL ||
    process.env.URL ||
    process.env.DEPLOY_URL ||
    process.env.BETTER_AUTH_URL;
  const receiverBasePath = getConfiguredAppBasePath() || undefined;
  if (fromEnv) {
    return audienceForRoute(
      canonicalA2AAudience(String(fromEnv), receiverBasePath),
      options,
    );
  }
  try {
    const proto = getRequestHeader(event, "x-forwarded-proto") || "https";
    const host = getRequestHeader(event, "host");
    if (host) {
      return audienceForRoute(
        canonicalA2AAudience(`${proto}://${host}`, receiverBasePath),
        options,
      );
    }
    // coercion-ok: undefined makes audience-bearing token verification fail closed.
  } catch {}
  return undefined;
}

function audienceForRoute(
  baseAudience: string,
  options:
    | {
        routePrefix?: string;
        allowBaseAudience?: boolean;
      }
    | undefined,
): string | string[] {
  const trimmedPrefix = options?.routePrefix?.replace(/^\/+|\/+$/g, "");
  if (!trimmedPrefix || trimmedPrefix === "_agent-native") return baseAudience;
  const normalizedPrefix = `/${trimmedPrefix}`;
  const routeAudience = `${baseAudience.replace(/\/+$/, "")}${normalizedPrefix}`;
  return options?.allowBaseAudience
    ? [routeAudience, baseAudience]
    : routeAudience;
}

function tokenHasAudienceClaim(token: string): boolean {
  return typeof jose.decodeJwt(token).aud !== "undefined";
}

function isDirectReadSkill(skill: AgentSkill): boolean {
  return (
    skill.readOnly === true ||
    (skill.readOnly === undefined && skill.publicAgent?.readOnly === true)
  );
}

/**
 * Verify an inbound A2A bearer token (HS256) exactly as the
 * `/_agent-native/a2a` endpoint does: it peeks at the unverified `org_domain`
 * claim to locate an org credential after trying the global credential, then
 * verifies the JWT — checking
 * `aud`/`iss` when the token carries them and `exp` always. Returns the
 * caller's email (`sub`) and org domain on success, or an organization-only
 * identity with no email when an org secret verifies. Invalid tokens return
 * `{ email: null, orgDomain: null }`. If the organization credential cannot
 * be read, throws
 * `A2AIdentityVerificationUnavailableError` so callers cannot treat an
 * unreadable authorization lookup as an unauthenticated fallback.
 *
 * Exported so workspaces can accept A2A callers on the HTTP action route with
 * the same routine — including organization-only credentials — instead of
 * reimplementing a partial verifier. Pass the H3 `event` to enable org-domain →
 * org-secret lookup and audience derivation; it is optional. A custom mounted
 * JSON-RPC route also passes its prefix so endpoint-bound tokens verify against
 * the same audience the client derived from the advertised URL.
 */
export async function verifyA2AToken(
  token: string,
  event?: any,
  audienceOptions?: {
    routePrefix?: string;
    /** Trusted audience(s) supplied by the mounted route that is verifying the token. */
    expectedAudience?: string | string[];
    allowBaseAudience?: boolean;
    includeClaims?: boolean;
    /** Only use the deployment-wide secret, never an org-domain secret. */
    globalSecretOnly?: boolean;
    /** Only use this explicitly configured credential; never fall back. */
    verificationSecret?: string;
    /** Dedicated verifier for the typed Anthropic continuation credential. */
    allowAnthropicManagedContinuation?: boolean;
    requireAudience?: boolean;
  },
): Promise<A2ATokenPayload> {
  return (await verifyA2ATokenInternal(token, event, audienceOptions)).payload;
}

export type A2ATokenFailureCause =
  | "malformed"
  | "secret-missing"
  | "audience-unresolvable"
  | "audience"
  | "issuer"
  | "expired"
  | "signature"
  | "algorithm"
  | "invalid-claims"
  | "mcp-credential"
  | "missing-subject"
  | "org-binding"
  | "org-lookup-failed"
  | "undetermined";

type SecretCheck =
  | { payload: jose.JWTPayload }
  | { cause: A2ATokenFailureCause };

async function checkAgainstSecret(
  token: string,
  secret: string,
  options: jose.JWTVerifyOptions,
): Promise<SecretCheck> {
  try {
    const { payload } = await jose.jwtVerify(
      token,
      new TextEncoder().encode(secret),
      options,
    );
    return { payload };
  } catch (error) {
    const { code, claim } = error as { code?: unknown; claim?: unknown };
    if (code === "ERR_JOSE_ALG_NOT_ALLOWED") return { cause: "algorithm" };
    if (code === "ERR_JWT_EXPIRED") return { cause: "expired" };
    if (code === "ERR_JWS_SIGNATURE_VERIFICATION_FAILED") {
      return { cause: "signature" };
    }
    if (code === "ERR_JWT_CLAIM_VALIDATION_FAILED") {
      if (claim === "aud") return { cause: "audience" };
      if (claim === "iss") return { cause: "issuer" };
    }
    return { cause: "invalid-claims" };
  }
}

async function diagnoseVerifiedPayload(
  payload: jose.JWTPayload,
): Promise<A2ATokenFailureCause> {
  if (isMcpCredential(payload)) return "mcp-credential";
  if (typeof payload.sub !== "string" || !payload.sub.trim()) {
    return "missing-subject";
  }
  try {
    const organization = await verifyA2AOrganizationIdentity(payload);
    return organization === null ? "org-binding" : "undetermined";
  } catch {
    // coercion-ok: an unreadable organization registry is the typed "org-lookup-failed" cause.
    return "org-lookup-failed";
  }
}

/**
 * Names why a token that `verifyA2AToken` resolved no identity for was
 * refused. `verifyA2AToken` collapses a wrong audience, a wrong secret and an
 * unbound organization into one empty identity; this re-checks the same inputs,
 * against the deploy secret and then the organization's, to tell them apart.
 * Diagnostic only: it never grants anything, and its answer must not be used as
 * an authorization result.
 */
export async function diagnoseA2ATokenFailure(
  token: string,
  event?: any,
  audienceOptions?: { routePrefix?: string },
): Promise<A2ATokenFailureCause> {
  let claims: jose.JWTPayload;
  try {
    claims = jose.decodeJwt(token);
  } catch {
    // coercion-ok: an undecodable token is the typed "malformed" cause.
    return "malformed";
  }
  const secret = readDeployCredentialEnv("A2A_SECRET")?.trim();

  const options: jose.JWTVerifyOptions = { algorithms: A2A_TOKEN_ALGORITHMS };
  if (typeof claims.aud !== "undefined") {
    const audience = expectedJwtAudience(event, audienceOptions);
    if (!audience) return "audience-unresolvable";
    options.audience = audience;
  }
  if (typeof claims.iss === "string" && claims.iss.length > 0) {
    options.issuer = claims.iss;
  }

  // The verifier goes on to the organization's own secret when the deploy secret
  // is unset or does not verify the token, so neither is the final answer yet.
  let deployCause: A2ATokenFailureCause = "secret-missing";
  if (secret) {
    const deploy = await checkAgainstSecret(token, secret, options);
    if ("payload" in deploy) return diagnoseVerifiedPayload(deploy.payload);
    deployCause = deploy.cause;
  }

  const orgDomain =
    typeof claims.org_domain === "string" ? claims.org_domain.trim() : "";
  if (
    (deployCause !== "signature" && deployCause !== "secret-missing") ||
    !orgDomain
  ) {
    return deployCause;
  }

  let organization: A2AOrganizationCredential | null;
  try {
    const { resolveA2AOrganizationCredentialsByDomain } =
      await import("../org/context.js");
    organization = await resolveA2AOrganizationCredentialsByDomain(orgDomain);
  } catch {
    // coercion-ok: an unreadable organization registry is the typed "org-lookup-failed" cause.
    return "org-lookup-failed";
  }
  if (!organization) return deployCause;

  const orgCheck = await checkAgainstSecret(
    token,
    organization.secret,
    options,
  );
  if ("cause" in orgCheck) return orgCheck.cause;
  return organizationPrincipalClaims(orgCheck.payload, organization)
    ? "undetermined"
    : "org-binding";
}

const MAX_LOGGED_CLAIM_LENGTH = 200;

function loggableClaim(value: unknown): string | undefined {
  if (typeof value === "undefined") return undefined;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text
    .slice(0, MAX_LOGGED_CLAIM_LENGTH)
    .replace(/[^\s"@]*@[^\s"@]*/g, "[redacted]");
}

const reportedTokenRefusals = new Set<
  A2ATokenFailureCause | "diagnosis-failed"
>();

async function reportTokenRefusalOnce(
  token: string,
  event: H3Event,
  routePrefix: string,
): Promise<void> {
  try {
    const cause = await diagnoseA2ATokenFailure(token, event, { routePrefix });
    if (reportedTokenRefusals.has(cause)) return;
    const claims = cause === "malformed" ? undefined : jose.decodeJwt(token);
    const facts = {
      cause,
      expectedAudience: loggableClaim(
        expectedJwtAudience(event, { routePrefix }),
      ),
      ...(claims
        ? {
            iss: loggableClaim(claims.iss),
            aud: loggableClaim(claims.aud),
            typ: loggableClaim(claims.typ),
            orgDomain: loggableClaim(claims.org_domain),
            hasOrgDomain: claims.org_domain !== undefined,
            hasOrgId: claims.org_id !== undefined,
            hasSub: claims.sub !== undefined,
          }
        : {}),
    };
    reportedTokenRefusals.add(cause);
    console.warn("[a2a] refused bearer token", facts);
  } catch (error) {
    if (reportedTokenRefusals.has("diagnosis-failed")) return;
    reportedTokenRefusals.add("diagnosis-failed");
    console.warn("[a2a] could not diagnose a refused bearer token", {
      error: error instanceof Error ? error.name : typeof error,
    });
  }
}

async function verifyA2ATokenInternal(
  token: string,
  event?: any,
  audienceOptions?: {
    routePrefix?: string;
    expectedAudience?: string | string[];
    allowBaseAudience?: boolean;
    includeClaims?: boolean;
    globalSecretOnly?: boolean;
    verificationSecret?: string;
    allowAnthropicManagedContinuation?: boolean;
    requireAudience?: boolean;
  },
): Promise<A2ATokenVerification> {
  // Step 1: Peek at JWT claims WITHOUT verification to get org_domain.
  // This is safe because we only use org_domain to look up the secret,
  // then verify the full JWT with that secret. If someone forges a JWT
  // with a fake org_domain, verification will fail because they don't
  // have the real secret.
  let orgDomainHint: string | undefined;
  let unverifiedPayload: jose.JWTPayload | undefined;
  try {
    unverifiedPayload = jose.decodeJwt(token);
    const domain = unverifiedPayload.org_domain;
    if (typeof domain === "string" && domain.trim()) {
      orgDomainHint = domain.trim();
    }
  } catch {
    // Malformed token — fall through to global secret attempt
  }

  // An explicit verification credential is isolated from the deployment-wide
  // and org-level credentials so a caller cannot use one app's trust grant as
  // another app's identity.
  const hasExplicitVerificationSecret =
    audienceOptions?.verificationSecret !== undefined;
  const globalSecret = (
    hasExplicitVerificationSecret
      ? audienceOptions?.verificationSecret
      : readDeployCredentialEnv("A2A_SECRET")
  )?.trim();

  // Step 2: Build verification options once, then try the explicit/global
  // credential first. A token accepted by that credential remains a global
  // or explicitly delegated caller and does not depend on org-table reads.
  //
  // - `audience`: passed only when the token carries an `aud` claim
  //   (backward-compat: tokens minted by older `signA2AToken` versions
  //   don't include one).
  // - `issuer`: enforced when the token carries an `iss` claim. The
  //   sender's `signA2AToken` (`a2a/client.ts:42`) sets the issuer to its
  //   own app URL, so a verified token must self-identify a non-empty
  //   string issuer. We accept any string the token claims (we don't pin
  //   a specific expected issuer because dispatchers may legitimately
  //   mint tokens from many sender URLs — dev tunnels, multi-deploy
  //   setups). The pin is "issuer must match the value the token says
  //   it was minted from", which `jose.jwtVerify` validates exactly when
  //   `issuer` is supplied as a string. Backward-compat: when the token
  //   has no `iss`, we skip the check.
  const hasAudience =
    unverifiedPayload && typeof unverifiedPayload.aud !== "undefined";
  if (audienceOptions?.requireAudience && !hasAudience) {
    return { payload: { email: null, orgDomain: null } };
  }

  const verifyOptions: jose.JWTVerifyOptions = {
    algorithms: A2A_TOKEN_ALGORITHMS,
  };
  if (hasAudience) {
    // Fail closed: the token was minted for a specific audience, but this
    // receiver can't derive its own expected audience (no APP_URL/URL and no
    // usable request host). Accepting here would let a correctly-signed token
    // whose `aud` targets ANOTHER service verify against a shared secret. A
    // token that self-declares an audience must be checked against ours, so
    // when we have nothing to check it against we reject rather than skip.
    const aud =
      audienceOptions?.expectedAudience ??
      expectedJwtAudience(event, audienceOptions);
    if (!aud || (Array.isArray(aud) && aud.length === 0)) {
      return { payload: { email: null, orgDomain: null } };
    }
    verifyOptions.audience = aud;
  }
  if (
    unverifiedPayload &&
    typeof unverifiedPayload.iss === "string" &&
    unverifiedPayload.iss.length > 0
  ) {
    verifyOptions.issuer = unverifiedPayload.iss;
  }

  if (globalSecret) {
    const payload = await verifyJwtWithSecret(
      token,
      globalSecret,
      verifyOptions,
    );
    if (payload) {
      // Typed credentials have their own verifier. Only the managed-agent
      // confirmation verifier may accept its continuation token here.
      if (typeof payload.typ !== "undefined") {
        const managedContinuation =
          payload.typ === "anthropic-managed-continuation" &&
          audienceOptions?.globalSecretOnly === true &&
          audienceOptions.allowAnthropicManagedContinuation === true &&
          audienceOptions.includeClaims === true;
        if (!managedContinuation) {
          return { payload: { email: null, orgDomain: null } };
        }
      }
      if (typeof payload.org_domain === "string" && payload.org_domain.trim()) {
        let organization: {
          orgId: string;
          orgDomain: string;
          secret: string;
        } | null;
        try {
          const { resolveA2AOrganizationCredentialsByDomain } =
            await import("../org/context.js");
          organization = await resolveA2AOrganizationCredentialsByDomain(
            payload.org_domain.trim(),
          );
        } catch (cause) {
          throw new A2AIdentityVerificationUnavailableError(cause);
        }
        if (organization?.secret.trim() === globalSecret) {
          const claims = organizationPrincipalClaims(payload, organization);
          if (!claims) {
            return { payload: { email: null, orgDomain: null } };
          }
          warnUserAssertionDemotedOnce(
            organization.orgId,
            payload,
            "user assertion demoted: org secret equals deploy secret",
          );
          return {
            payload: {
              email: null,
              orgDomain: organization.orgDomain,
              orgId: organization.orgId,
              identityAssurance: "organization",
              ...(audienceOptions?.includeClaims ? { claims } : {}),
            },
            verifiedOrgId: organization.orgId,
          };
        }
      }

      let verifiedOrganization: Awaited<
        ReturnType<typeof verifyA2AOrganizationIdentity>
      >;
      try {
        verifiedOrganization = await verifyA2AOrganizationIdentity(payload);
      } catch (cause) {
        throw new A2AIdentityVerificationUnavailableError(cause);
      }
      if (verifiedOrganization === null) {
        return { payload: { email: null, orgDomain: null } };
      }
      return {
        payload: identityPayload(
          payload,
          audienceOptions,
          verifiedOrganization,
        ),
        ...(verifiedOrganization
          ? { verifiedOrgId: verifiedOrganization.orgId }
          : {}),
      };
    }
  }

  if (
    !orgDomainHint ||
    audienceOptions?.globalSecretOnly ||
    hasExplicitVerificationSecret
  ) {
    return { payload: { email: null, orgDomain: null } };
  }

  let organization: A2AOrganizationCredential | null;
  try {
    const { resolveA2AOrganizationCredentialsByDomain } =
      await import("../org/context.js");
    organization =
      await resolveA2AOrganizationCredentialsByDomain(orgDomainHint);
  } catch (cause) {
    throw new A2AIdentityVerificationUnavailableError(cause);
  }
  if (!organization) return { payload: { email: null, orgDomain: null } };

  const payload = await verifyJwtWithSecret(
    token,
    organization.secret,
    verifyOptions,
  );
  if (!payload) return { payload: { email: null, orgDomain: null } };

  const claims = organizationPrincipalClaims(payload, organization);
  if (!claims) return { payload: { email: null, orgDomain: null } };

  if (payload.typ === A2A_ORG_MEMBER_DELEGATION_TYPE) {
    if (!validOrgMemberDelegationClaims(payload)) {
      return { payload: { email: null, orgDomain: null } };
    }
    if (organization.secret.trim() === globalSecret) {
      return { payload: { email: null, orgDomain: null } };
    }

    let isCurrentMember = false;
    if (organization.a2aMemberDelegationEnabled) {
      try {
        const { isOrgMemberForA2A } = await import("../org/membership.js");
        isCurrentMember = await isOrgMemberForA2A(
          organization.orgId,
          String(payload.sub).trim(),
          event,
        );
      } catch (cause) {
        throw new A2AIdentityVerificationUnavailableError(cause);
      }
    }
    if (isCurrentMember) {
      return {
        payload: identityPayload(
          payload,
          audienceOptions,
          organization,
          "org-member",
        ),
        verifiedOrgId: organization.orgId,
      };
    }
    return {
      payload: {
        email: null,
        orgDomain: organization.orgDomain,
        orgId: organization.orgId,
        identityAssurance: "organization",
        ...(audienceOptions?.includeClaims ? { claims } : {}),
      },
      verifiedOrgId: organization.orgId,
    };
  }

  warnUserAssertionDemotedOnce(
    organization.orgId,
    payload,
    "user token verified only with org secret",
  );
  return {
    payload: {
      email: null,
      orgDomain: organization.orgDomain,
      orgId: organization.orgId,
      identityAssurance: "organization",
      ...(audienceOptions?.includeClaims ? { claims } : {}),
    },
    verifiedOrgId: organization.orgId,
  };
}

export function mountA2A(
  nitroApp: any,
  config: A2AConfig,
  routePrefix = "/_agent-native",
): void {
  // Public agent card endpoint (no auth required).
  //
  // SECURITY: per-user / per-org MCP tools are filtered out of the public
  // skills list. Their merged-key prefix (`mcp__user_<emailhash>_…` or
  // `mcp__org_<orgid>_…`) discloses (a) which users have integrations
  // attached, and (b) what those integrations are — fingerprinting the
  // tenant. Template- and framework-defined skills stay; only the dynamic
  // per-tenant MCP entries are dropped. See finding #7 in
  // /tmp/security-audit/12-mcp-a2a-agent.md.
  getH3App(nitroApp).use(
    "/.well-known/agent-card.json",
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "GET") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }
      setResponseHeader(event, "cache-control", "private, no-store");
      const protocol =
        getRequestHeader(event, "x-forwarded-proto") ||
        (event.url?.protocol?.replace(":", "") ?? "http");
      const host = getRequestHeader(event, "host") ?? "localhost";
      const baseUrl = `${protocol}://${host}`;

      let skills = filterPublicAgentCardSkills(config);
      let description = config.description;
      let profileResolved = false;
      if (
        config.authenticatedSkills?.length ||
        config.resolveAuthenticatedProfile ||
        config.resolvePublicProfile
      ) {
        const bearer = extractBearerToken(
          getRequestHeader(event, "authorization"),
        );
        if (bearer) {
          try {
            const { payload } = await verifyA2ATokenInternal(bearer, event, {
              routePrefix,
              allowBaseAudience: true,
            });
            if (payload.email) {
              if (config.authenticatedSkills?.length) {
                skills = tokenHasAudienceClaim(bearer)
                  ? config.authenticatedSkills
                  : config.authenticatedSkills.filter(
                      (skill) => !isDirectReadSkill(skill),
                    );
              }
              let profile: AgentProfileMetadata | undefined;
              try {
                profile = await config.resolveAuthenticatedProfile?.({
                  userEmail: payload.email,
                  ...(payload.orgId ? { orgId: payload.orgId } : {}),
                });
              } catch {
                console.warn("[a2a] authenticated profile resolution failed");
              }
              if (profile) {
                description = profile.description ?? description;
                skills = addAgentProfileExamples(skills, profile);
                profileResolved = true;
              }
            }
          } catch (error) {
            if (!(error instanceof A2AIdentityVerificationUnavailableError)) {
              throw error;
            }
            setResponseStatus(event, 503);
            return {
              error: "A2A identity verification is temporarily unavailable",
            };
          }
        }
      }

      if (!profileResolved) {
        try {
          const profile = await config.resolvePublicProfile?.();
          if (profile) {
            description = profile.description ?? description;
            skills = addAgentProfileExamples(skills, profile);
          }
        } catch {
          console.warn("[a2a] public profile resolution failed");
        }
      }

      return generateAgentCard(
        { ...config, description, skills },
        baseUrl,
        publicFrameworkPath(`${routePrefix}/a2a`),
      );
    }),
  );

  // Human-only continuation for consequential A2A tool calls. The opaque id
  // is a lookup handle, not authorization: every read and mutation also
  // requires the task owner's live browser session. Ordinary A2A bearer
  // tokens never reach this control plane and cannot approve themselves.
  getH3App(nitroApp).use(
    `${routePrefix}/a2a/approvals`,
    defineEventHandler(async (event) => {
      await loadAllLazyActions();
      const approvalId = (event.path || "")
        .split("?")[0]
        .replace(/^\//, "")
        .split("/")[0];
      if (!approvalId) {
        setResponseStatus(event, 404);
        return { error: "Approval not found" };
      }

      const { getBrowserCookieSession } = await import("../server/auth.js");
      const session = await getBrowserCookieSession(event);
      if (!session?.email) {
        setResponseStatus(event, 401);
        return { error: "Sign in to review this approval" };
      }

      if (getMethod(event) === "GET") {
        const approval = await getA2AApprovalForOwner(
          approvalId,
          session.email,
          session.orgId ?? null,
        );
        if (!approval) {
          setResponseStatus(event, 404);
          return { error: "Approval not found" };
        }
        const safeInput =
          redactArgsToJson(approval.input, {
            redactGenericOpaqueStrings: "except-ids",
          }) ?? "{}";
        const esc = (value: string) =>
          value.replace(
            /[&<>"']/g,
            (char) =>
              ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;",
              })[char] ?? char,
          );
        setResponseHeader(event, "content-type", "text/html; charset=utf-8");
        setResponseHeader(event, "cache-control", "no-store");
        setResponseHeader(event, "x-frame-options", "DENY");
        setResponseHeader(
          event,
          "content-security-policy",
          "frame-ancestors 'none'",
        );
        setResponseHeader(event, "referrer-policy", "no-referrer");
        const expired = approval.expiresAt <= Date.now();
        const pending = approval.status === "pending" && !expired;
        const notice = await openApprovalNotice(
          config,
          approval,
          session.email,
        );
        // Each line is its own block, and a wrapped line is indented, so text
        // inside a value can't stand where the page's own labels start.
        const noticeHtml = notice
          ? `<div class="notice">${notice.text
              .split("\n")
              .map((line) => `<div>${esc(line)}</div>`)
              .join("")}</div>`
          : "";
        const active =
          (pending || approval.status === "processing") &&
          notice?.available !== false;
        const displayStatus = expired ? "expired" : approval.status;
        // guard:allow-raw-color — this standalone approval page has no app theme stylesheet to consume.
        return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Review agent action</title><style>body{font:15px/1.5 ui-sans-serif,system-ui;background:#f7f7f5;color:#171717;margin:0}.card{max-width:680px;margin:8vh auto;background:white;border:1px solid #ddd;border-radius:14px;padding:28px;box-shadow:0 12px 36px #0001}h1{font-size:22px;margin:0 0 8px}p{color:#555}.notice{margin:14px 0;overflow-wrap:anywhere}.notice div{min-height:.75em;padding-left:1.5em;text-indent:-1.5em}pre{white-space:pre-wrap;word-break:break-word;background:#f4f4f2;padding:16px;border-radius:9px;max-height:45vh;overflow:auto}button{background:#171717;color:white;border:0;border-radius:8px;padding:11px 16px;font-weight:650;cursor:pointer}button[disabled]{opacity:.5;cursor:default}#status{margin-left:10px;color:#555}</style></head><body><main class="card"><h1>Review agent action</h1>${pending ? "<p>This action is paused until you approve it. Approval can be used once.</p>" : ""}<h2>${esc(approval.tool)}</h2>${noticeHtml}<pre>${esc(safeInput)}</pre><button id="approve" ${active ? "" : "disabled"}>${pending ? "Approve and run" : esc(displayStatus)}</button><span id="status">${pending || approval.status === "processing" ? "" : esc(approval.result ?? displayStatus)}</span><script>const approvalPending=${pending},noticeId="${notice?.available ? actionArgumentsHash(notice.text) : ""}";document.getElementById('approve').onclick=async function(){this.disabled=true;document.getElementById('status').textContent='Running…';try{const r=await fetch(location.href,{method:'POST',credentials:'include',headers:{'content-type':'application/json'},body:JSON.stringify({noticeId})});const j=await r.json();document.getElementById('status').textContent=j.output||j.error||'Done';if(r.status===409&&!j.reload)this.disabled=false;}catch(e){document.getElementById('status').textContent='Could not run the action.';if(!approvalPending)this.disabled=false;}}</script></main></body></html>`;
      }

      if (getMethod(event) !== "POST") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }
      if (!hasSameOriginBrowserEvidence(event)) {
        setResponseStatus(event, 403);
        return { error: "Cross-origin approval denied" };
      }
      const { executeApproval } = config;
      if (!executeApproval) {
        setResponseStatus(event, 501);
        return { error: "Approval execution is not configured" };
      }

      const existing = await getA2AApprovalForOwner(
        approvalId,
        session.email,
        session.orgId ?? null,
      );
      if (!existing) {
        setResponseStatus(event, 404);
        return { error: "Approval not found" };
      }

      // What the notice describes can change while the page is open. The owner
      // approved what they read, so anything else is shown to them first.
      const notice = await openApprovalNotice(config, existing, session.email);
      if (notice && !notice.available) {
        setResponseStatus(event, 409);
        return { error: notice.text, reload: true };
      }
      const approvedNoticeId = notice
        ? actionArgumentsHash(notice.text)
        : undefined;
      if (approvedNoticeId) {
        const { noticeId } = await readBody<{ noticeId?: unknown }>(event);
        if (noticeId !== approvedNoticeId) {
          setResponseStatus(event, 409);
          return {
            error:
              "This changed after you opened the page. Reload it to see what you're approving.",
            reload: true,
          };
        }
      }

      let fence: ExecutionFence;
      try {
        fence = await claimTaskExecutionLease(
          a2aTaskLeaseThreadId(existing.taskId),
          existing.taskId,
          `a2a-approval:${randomUUID()}`,
        );
      } catch (error) {
        if (!(error instanceof TurnExecutionLeaseBusyError)) throw error;
        setResponseStatus(event, 409);
        return { error: "Approval is already processing" };
      }

      const controller = new AbortController();
      let renewing = false;
      const renewTimer = setInterval(
        () => {
          if (renewing) return;
          renewing = true;
          void renewTaskExecutionLease(fence)
            .catch(() => controller.abort())
            .finally(() => {
              renewing = false;
            });
        },
        Math.max(1_000, Math.floor(TURN_EXECUTION_LEASE_MS / 3)),
      );

      try {
        const approval = await withExecutionFence(fence, () =>
          claimA2AApproval(approvalId, session.email, session.orgId ?? null),
        );
        if (!approval) {
          const current = await getA2AApprovalForOwner(
            approvalId,
            session.email,
            session.orgId ?? null,
          );
          setResponseStatus(event, current ? 409 : 404);
          return {
            error: current
              ? `Approval is ${current.status} and cannot be run again`
              : "Approval not found",
          };
        }

        let execution: import("./types.js").A2AActionExecutionResult;
        try {
          execution = await runWithApprovalScope(
            approval,
            session.email,
            () =>
              withExecutionFence(fence, () =>
                executeApproval(approval, {
                  signal: controller.signal,
                  threadId: fence.threadId,
                  turnId: fence.turnId,
                }),
              ),
            approvedNoticeId,
          );
        } catch (error) {
          execution = {
            status: "failed",
            output:
              error instanceof Error
                ? error.message
                : "Approval execution failed",
          };
        }
        await withExecutionFence(fence, () =>
          settleA2AApproval(approval.id, execution.status, execution.output),
        );
        if (execution.status === "failed") setResponseStatus(event, 500);
        return execution;
      } finally {
        clearInterval(renewTimer);
        await releaseTurnExecutionLease(fence).catch(() => {});
      }
    }),
  );

  // Async-mode processor route. MUST be mounted BEFORE the `/a2a` catch-all
  // below, since h3's `.use()` matches by prefix and `/a2a` would otherwise
  // swallow `/a2a/_process-task` and return a JSON-RPC "Invalid token" error
  // (the JSON-RPC handler doesn't know about taskId-only bodies).
  //
  // When `message/send` is called with `async: true`, the JSON-RPC handler
  // enqueues the task and self-fires a POST to this route on the same
  // deployment so the actual handler runs in a fresh function execution (its
  // own full timeout). Authenticated with an HMAC token bound to the task id
  // (5-minute lifetime, signed with A2A_SECRET — same scheme as the
  // integration webhook queue).
  getH3App(nitroApp).use(
    `${routePrefix}/a2a/_process-task`,
    defineEventHandler(async (event) => {
      await loadAllLazyActions();
      if (getMethod(event) !== "POST") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }

      const body = (await readBody(event)) as { taskId?: unknown } | null;
      const taskId = body && typeof body.taskId === "string" ? body.taskId : "";
      if (!taskId) {
        setResponseStatus(event, 400);
        return { error: "taskId required" };
      }

      if (hasConfiguredA2ASecret()) {
        const auth = getRequestHeader(event, "authorization");
        const tok = extractBearerToken(auth);
        if (!verifyInternalToken(taskId, tok ?? "")) {
          setResponseStatus(event, 401);
          return { error: "Invalid or expired processor token" };
        }
      } else if (isA2AProductionRuntime()) {
        setResponseStatus(event, 503);
        return {
          error:
            "A2A processor not configured — set A2A_SECRET on this deployment to enable async A2A.",
        };
      } else if (!isTrustedLocalRequest(event)) {
        setResponseStatus(event, 401);
        return { error: UNSIGNED_REMOTE_REQUEST_REFUSED };
      } else {
        warnA2AUnauthOnce();
      }

      try {
        await processA2ATaskFromQueue(taskId, config, event);
        return { ok: true };
      } catch (err: any) {
        console.error("[a2a] process-task failed:", err);
        setResponseStatus(
          event,
          err instanceof ServicePrincipalRefusedError ? err.statusCode : 500,
        );
        return { error: err?.message ?? "process-task failed" };
      }
    }),
  );

  getH3App(nitroApp).use(
    `${routePrefix}/a2a`,
    defineEventHandler(async (event) => {
      await loadAllLazyActions();
      if (getMethod(event) !== "POST") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }

      const sub = (event.path || "/").split("?")[0].replace(/^\//, "");
      if (sub.startsWith("_process-task")) return;

      const authHeader = getRequestHeader(event, "authorization");
      const bearerToken = extractBearerToken(authHeader);
      let verifiedCallerEmail: string | null = null;
      let verifiedOrgDomain: string | null = null;
      let verifiedOrgId: string | undefined;
      let verifiedOrgFromSoleMembership = false;
      let verifiedChannelRequester: string | undefined;
      let verifiedIdentityAssurance:
        | "user"
        | "organization"
        | "org-member"
        | undefined;
      let servicePrincipalAllowedActions: string[] | null | undefined;
      let verifiedAudienceBound = false;
      let legacyApiKeyAuthenticated = false;
      let bearerTokenVerified = false;
      let bearerTokenRejectedByJwt = false;

      const hasA2ASecret = hasConfiguredA2ASecret();
      const hasApiKey = !!(config.apiKeyEnv && process.env[config.apiKeyEnv]);

      if (bearerToken) {
        let tokenPayload: A2ATokenPayload;
        try {
          const verification = await verifyA2ATokenInternal(
            bearerToken,
            event,
            { routePrefix },
          );
          tokenPayload = verification.payload;
          verifiedOrgId = verification.verifiedOrgId;
        } catch (error) {
          if (!(error instanceof A2AIdentityVerificationUnavailableError)) {
            throw error;
          }
          setResponseStatus(event, 503);
          return {
            jsonrpc: "2.0",
            id: null,
            error: {
              code: -32003,
              message: "A2A identity verification is temporarily unavailable",
            },
          };
        }
        try {
          const admission = await assertServicePrincipalMayRun(
            tokenPayload.email,
            verifiedOrgId,
          );
          if (parseServiceIdentityEmail(tokenPayload.email)) {
            servicePrincipalAllowedActions = admission.allowedActions;
          }
        } catch (error) {
          if (!(error instanceof ServicePrincipalRefusedError)) throw error;
          if (error.statusCode === 403) {
            await recordServicePrincipalDenial({
              email: tokenPayload.email,
              orgId: verifiedOrgId,
              actionName: "a2a:admission",
              caller: "a2a",
              error,
            });
          }
          setResponseStatus(event, error.statusCode);
          return {
            jsonrpc: "2.0",
            id: null,
            error: {
              code: error.statusCode === 503 ? -32003 : -32001,
              message: error.message,
              data: { errorCode: error.errorCode },
            },
          };
        }
        verifiedCallerEmail = tokenPayload.email;
        verifiedOrgDomain = tokenPayload.orgDomain;
        verifiedIdentityAssurance =
          tokenPayload.identityAssurance ??
          (tokenPayload.email ? "user" : undefined);
        bearerTokenVerified = verifiedIdentityAssurance !== undefined;
        verifiedAudienceBound =
          bearerTokenVerified && tokenHasAudienceClaim(bearerToken);
        bearerTokenRejectedByJwt = !bearerTokenVerified;

        if (
          verifiedIdentityAssurance === "user" &&
          verifiedCallerEmail &&
          !verifiedOrgId &&
          !verifiedOrgDomain &&
          !parseServiceIdentityEmail(verifiedCallerEmail)
        ) {
          try {
            verifiedOrgId = await resolveA2AUserWorkspace(
              verifiedCallerEmail,
              event,
            );
            verifiedOrgFromSoleMembership = !!verifiedOrgId;
          } catch (error) {
            console.error("[a2a] user workspace lookup failed:", error);
            setResponseStatus(event, 503);
            return {
              jsonrpc: "2.0",
              id: null,
              error: {
                code: -32003,
                message: "A2A identity verification is temporarily unavailable",
              },
            };
          }
        }

        if (
          tokenPayload.channelRequester &&
          verifiedIdentityAssurance === "user" &&
          verifiedOrgId &&
          isChannelAccountEmail(verifiedCallerEmail)
        ) {
          try {
            const { isOrgMemberForA2A } = await import("../org/membership.js");
            if (
              await isOrgMemberForA2A(
                verifiedOrgId,
                tokenPayload.channelRequester,
                event,
              )
            ) {
              verifiedChannelRequester = tokenPayload.channelRequester;
            }
          } catch (error) {
            console.error(
              "[a2a] channel requester membership check failed:",
              error,
            );
            setResponseStatus(event, 503);
            return {
              jsonrpc: "2.0",
              id: null,
              error: {
                code: -32003,
                message: "A2A identity verification is temporarily unavailable",
              },
            };
          }
        }
      }

      if (!bearerTokenVerified && config.apiKeyEnv) {
        const expectedKey = process.env[config.apiKeyEnv];
        if (expectedKey) {
          if (!bearerToken) {
            setResponseStatus(event, 401);
            return {
              jsonrpc: "2.0",
              id: null,
              error: { code: -32001, message: "Authentication required" },
            };
          }
          if (bearerToken !== expectedKey) {
            setResponseStatus(event, 401);
            return {
              jsonrpc: "2.0",
              id: null,
              error: { code: -32001, message: "Invalid API key" },
            };
          }
          legacyApiKeyAuthenticated = true;
        }
      }

      if (!bearerTokenVerified && !legacyApiKeyAuthenticated) {
        // Any supplied bearer token that failed JWT verification is an auth
        // failure after the legacy exact-match apiKeyEnv path has had a
        // chance to succeed. Do not let bad tokens fall through to tasks/get
        // and get reported as lookup misses.
        if (bearerToken && bearerTokenRejectedByJwt) {
          await reportTokenRefusalOnce(bearerToken, event, routePrefix);
          setResponseStatus(event, 401);
          return {
            jsonrpc: "2.0",
            id: null,
            error: {
              code: -32001,
              message: "Invalid or expired A2A token",
            },
          };
        }

        const authConfigured = hasA2ASecret || hasApiKey;
        if (!authConfigured && isA2AProductionRuntime()) {
          setResponseStatus(event, 503);
          return {
            jsonrpc: "2.0",
            id: null,
            error: {
              code: -32001,
              message:
                "A2A authentication not configured. Set A2A_SECRET (preferred) or configure apiKeyEnv to accept inbound A2A traffic.",
            },
          };
        }
        if (!isTrustedLocalRequest(event)) {
          setResponseStatus(event, 401);
          return {
            jsonrpc: "2.0",
            id: null,
            error: {
              code: -32001,
              message: authConfigured
                ? "Authentication required"
                : UNSIGNED_REMOTE_REQUEST_REFUSED,
            },
          };
        }
        if (!authConfigured) warnA2AUnauthOnce();
      }

      if (verifiedCallerEmail) {
        event.context.__a2aVerifiedEmail = verifiedCallerEmail;
      }
      if (verifiedIdentityAssurance) {
        event.context.__a2aIdentityAssurance = verifiedIdentityAssurance;
      }
      if (verifiedAudienceBound) {
        event.context.__a2aAudienceVerified = true;
        const expected = expectedJwtAudience(event, { routePrefix });
        event.context.__a2aVerifiedAudiences =
          typeof expected === "string" ? [expected] : (expected ?? []);
      }
      if (verifiedOrgDomain) {
        event.context.__a2aOrgDomain = verifiedOrgDomain;
      }
      if (verifiedOrgId) {
        event.context.__a2aVerifiedOrgId = verifiedOrgId;
      }
      if (verifiedOrgFromSoleMembership) {
        event.context.__a2aOrgFromSoleMembership = true;
      }
      if (verifiedChannelRequester && verifiedOrgId) {
        event.context.__a2aChannelMember = {
          requesterEmail: verifiedChannelRequester,
          orgId: verifiedOrgId,
        };
      }
      if (servicePrincipalAllowedActions !== undefined) {
        event.context.__a2aServicePrincipalAllowedActions =
          servicePrincipalAllowedActions;
      }
      const browserTabId = readBrowserTabIdHeader(event);
      if (browserTabId) {
        event.context.__a2aBrowserTabId = browserTabId;
      }
      const viewportMode = readViewportModeHeader(event);
      if (viewportMode) {
        event.context.__a2aViewportMode = viewportMode;
      }

      const body = await readBody(event);
      return handleJsonRpcH3(body, event, config);
    }),
  );
}

export function filterPublicAgentCardSkills(config: A2AConfig) {
  return (config.skills ?? []).filter((skill) => {
    const id =
      (skill as { id?: string; name?: string }).id ??
      (skill as { name?: string }).name ??
      "";
    if (typeof id === "string") {
      if (id.startsWith("mcp__user_") || id.startsWith("mcp__org_")) {
        return false;
      }
    }

    if (skill.public === false || skill.requiresAuth || skill.isConsequential) {
      return false;
    }

    if (!config.publicSkillsOnly) return true;

    if (skill.publicAgent) {
      return (
        skill.publicAgent.expose === true &&
        skill.publicAgent.readOnly === true &&
        skill.publicAgent.requiresAuth !== true &&
        skill.publicAgent.isConsequential !== true
      );
    }

    return skill.public === true && skill.readOnly !== false;
  });
}
