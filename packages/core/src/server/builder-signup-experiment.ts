import {
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

import {
  defineEventHandler,
  deleteCookie,
  getCookie,
  getHeader,
  getMethod,
  setCookie,
  setResponseHeader,
  setResponseStatus,
  type H3Event,
} from "h3";
import { z } from "zod";

import { getAppConfig } from "../app-config/index.js";
import { DESIGN_BUILDER_HEADLESS_AUTH_FLAG } from "../feature-flags/registry.js";
import { isFeatureFlagEnabled } from "../feature-flags/store.js";
import { trackingIdentityProperties } from "../observability/tracking-identity.js";
import {
  deleteSetting,
  getSetting,
  listSettingsByPrefix,
  mutateSetting,
  putSetting,
} from "../settings/store.js";
import { flushTracking, track } from "../tracking/index.js";
import type { AuthSession } from "./auth.js";
import { platformWaitUntil } from "./background-work.js";
import {
  getAuthSecret,
  getBetterAuthInternalAdapter,
  runWithMagicLinkIssuedTokenHook,
} from "./better-auth-instance.js";
import { awaitFrameworkBootstrapForEvent } from "./framework-request-handler.js";
import { canonicalFrameworkPathname } from "./framework-route-prefix.js";
import { readBodyWithSizeLimit } from "./h3-helpers.js";

export const BUILDER_SIGNUP_EXPERIMENT = "design_builder_signup_v1";
export const BUILDER_SIGNUP_POLICY = "builder-signup-2026-11-06";
export const BUILDER_SIGNUP_COOKIE = "an_builder_signup";
export const BUILDER_SIGNUP_LANDING_COOKIE = "an_builder_signup_landing";
export const HEADLESS_FAILED_CODE = "headless_failed";
export const HEADLESS_REFUSED_CODE = "headless_refused";
const HEADLESS_RETRY_COOLDOWN_MS = 1_000;
const HEADLESS_STALE_ATTEMPT_MS = 70_000;
const MAGIC_LINK_CHALLENGE_TTL_MS = 10 * 60 * 1000;
const DEFERRED_GOOGLE_RECEIPT_TTL_MS = 5 * 60 * 1000;
// The first page can probe readiness while the auth callback is provisioning.
const SIGNUP_READINESS_REFRESH_WINDOW_MS = 60_000;

async function builderTermsHidden(): Promise<boolean> {
  return (
    Boolean(getAppConfig().onboarding.builderHeadlessAuthSecret) &&
    (await isFeatureFlagEnabled(DESIGN_BUILDER_HEADLESS_AUTH_FLAG))
  );
}

function isHeadlessFailure(record: Record<string, unknown> | null): boolean {
  return record?.status === "fallback" && record.code === HEADLESS_FAILED_CODE;
}

function canRearmHeadless(record: Record<string, unknown> | null): boolean {
  if (record?.status === "started")
    return (
      record.headless === true &&
      Date.now() - Number(record.startedAt) >= HEADLESS_STALE_ATTEMPT_MS
    );
  return (
    isHeadlessFailure(record) &&
    Date.now() - Number(record?.completedAt) >= HEADLESS_RETRY_COOLDOWN_MS
  );
}

function justConnected(record: Record<string, unknown>): boolean {
  if (record.status !== "connected" || typeof record.completedAt !== "number")
    return false;
  const elapsed = Date.now() - record.completedAt;
  return elapsed >= 0 && elapsed < SIGNUP_READINESS_REFRESH_WINDOW_MS;
}

const TTL = 7 * 24 * 60 * 60;
const existingSignupStatusSchema = z.enum([
  "control",
  "started",
  "connected",
  "fallback",
]);
const assignmentSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{32}$/),
  variant: z.enum(["control", "automatic"]),
  issuedAt: z.number().int(),
  acceptedAt: z.number().int().optional(),
  attemptId: z.string().min(16).max(128).optional(),
  method: z.enum(["password", "magic-link", "google"]).optional(),
  email: z.string().email().max(320).optional(),
  policy: z.literal(BUILDER_SIGNUP_POLICY),
});
type Assignment = z.infer<typeof assignmentSchema>;
const consentSchema = assignmentSchema.extend({
  variant: z.literal("automatic"),
  acceptedAt: z.number().int(),
  attemptId: z.string().min(16).max(128),
  userId: z.string().min(1),
  email: z.string().email(),
  method: z.enum(["password", "magic-link", "google"]),
});

function hasSignupConsentOwnership(
  consent: z.infer<typeof consentSchema>,
  original: Assignment | null,
): boolean {
  // Google and email-link bindings happen after ownership verification.
  // Password binding happens before verification, so retain its browser binding.
  if (consent.method !== "password") return true;
  return (
    original?.id === consent.id &&
    original.attemptId === consent.attemptId &&
    original.acceptedAt === consent.acceptedAt &&
    original.method === "password"
  );
}

/** Keep deployment identity distinct from its source template, as in manual connect. */
export function getBuilderSignupTrackingIdentity() {
  const { app } = getAppConfig();
  const identity = trackingIdentityProperties();
  const deployment = app.workspaceId ?? app.id ?? identity.agent_native_app;
  const template =
    app.template ??
    app.sourceTemplate ??
    app.slug ??
    identity.agent_native_template;
  return {
    ...(deployment ? { agentNativeApp: deployment } : {}),
    ...(template ? { agentNativeTemplate: template } : {}),
  };
}

function experimentId(): string {
  return getAppConfig().onboarding.builderSignupExperimentId;
}

export function builderSignupAssignmentCookieName(): string {
  const id = experimentId();
  // Preserve existing Design assignments; other experiments get distinct names
  // even when apps share an origin under different base paths.
  return id === BUILDER_SIGNUP_EXPERIMENT
    ? BUILDER_SIGNUP_COOKIE
    : `${BUILDER_SIGNUP_COOKIE}_${Buffer.from(id).toString("hex")}`;
}

function experimentProperties(
  assignment?: Assignment,
): Record<string, unknown> {
  const identity = trackingIdentityProperties();
  return {
    ...(identity.app ? { app_name: identity.app } : {}),
    ...(identity.template ? { template_name: identity.template } : {}),
    experiment_id: experimentId(),
    ...(assignment
      ? { experiment_variant: assignment.variant, assignment_id: assignment.id }
      : {}),
  };
}

function mac(body: string): Buffer {
  return createHmac("sha256", getAuthSecret())
    .update(`${experimentId()}:${body}`)
    .digest();
}

export function encodeBuilderSignupAssignment(assignment: Assignment): string {
  const body = Buffer.from(JSON.stringify(assignment)).toString("base64url");
  return `${body}.${mac(body).toString("base64url")}`;
}

export function decodeBuilderSignupAssignment(
  value: string | undefined,
): Assignment | null {
  if (!value || value.length > 2048) return null;
  const parts = value.split(".");
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  if (!body || !signature) return null;
  const expected = mac(body);
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    return null;
  let json: unknown;
  try {
    json = JSON.parse(Buffer.from(body, "base64url").toString());
  } catch {
    // coercion-ok: malformed anonymous cookies are rejected, never used as consent.
    return null;
  }
  const parsed = assignmentSchema.safeParse(json);
  if (!parsed.success) return null;
  const assignment = parsed.data;
  if (
    assignment.issuedAt > Date.now() ||
    Date.now() - assignment.issuedAt > TTL * 1000
  )
    return null;
  if (
    assignment.acceptedAt !== undefined &&
    (assignment.acceptedAt < assignment.issuedAt ||
      assignment.acceptedAt > Date.now())
  )
    return null;
  return assignment;
}

function writeAssignment(event: H3Event, assignment: Assignment): void {
  setCookie(
    event,
    builderSignupAssignmentCookieName(),
    encodeBuilderSignupAssignment(assignment),
    {
      httpOnly: true,
      secure:
        getHeader(event, "x-forwarded-proto") === "https" ||
        getHeader(event, "host")?.includes("localhost") !== true,
      sameSite: "lax",
      path: "/",
      maxAge: TTL,
    },
  );
}

function requestHostnames(event: H3Event): string[] {
  return [getHeader(event, "host"), getHeader(event, "x-forwarded-host")]
    .flatMap((value) => value?.split(",") ?? [])
    .map((value) => value.trim().toLowerCase().replace(/:\d+$/, ""))
    .filter(Boolean);
}

export function isBuilderSignupExperimentEnabled(event: H3Event): boolean {
  const config = getAppConfig().onboarding;
  if (config.builderSignupExperimentOverride !== undefined)
    return config.builderSignupExperimentOverride;
  if (config.builderSignupExperiment) return true;
  const hosts = requestHostnames(event);
  return (
    hosts.length > 0 &&
    hosts.every((host) => config.builderSignupHostedHosts.includes(host))
  );
}

/** Server-resolved attribution for a browser-reported activation failure. */
export function builderSignupClientFailureExperimentId(
  event: H3Event,
  eventName: string,
): string | undefined {
  return eventName === "builder_signup_experiment_client_failed" &&
    isBuilderSignupExperimentEnabled(event)
    ? experimentId()
    : undefined;
}

export async function bindBuilderSignupAttempt(
  event: H3Event,
  attemptId: unknown,
  method: "password" | "magic-link" | "google",
  email: string,
): Promise<{ userId: string } | false> {
  if (!isBuilderSignupExperimentEnabled(event)) return false;
  const assignment = decodeBuilderSignupAssignment(
    getCookie(event, builderSignupAssignmentCookieName()),
  );
  if (!assignment) return false;
  const normalizedEmail = email.trim().toLowerCase();
  const adapter = await getBetterAuthInternalAdapter();
  if (!adapter) throw new Error("Signup identity store is unavailable");
  const identity = await adapter.findUserByEmail(normalizedEmail, {
    includeAccounts: false,
  });
  const createdAt = identity?.user.createdAt;
  const createdAtMs = createdAt ? new Date(createdAt).getTime() : Number.NaN;
  if (
    !identity ||
    !Number.isFinite(createdAtMs) ||
    createdAtMs < assignment.issuedAt ||
    (assignment.acceptedAt !== undefined && createdAtMs < assignment.acceptedAt)
  )
    return false;
  track(
    "builder_signup_experiment_enrolled",
    { ...experimentProperties(assignment), method },
    { authUserId: identity.user.id, userId: normalizedEmail },
  );
  if (assignment.variant === "control") {
    const key = `${experimentId()}:${identity.user.id}`;
    const record = await mutateSetting(
      key,
      (current) =>
        current ?? {
          id: assignment.id,
          variant: "control",
          issuedAt: assignment.issuedAt,
          policy: assignment.policy,
          userId: identity.user.id,
          status: "control",
        },
    );
    if (record.id === assignment.id && record.status === "control") {
      track(
        "builder_signup_experiment_outcome",
        {
          ...experimentProperties(assignment),
          status: "control",
        },
        { authUserId: identity.user.id, userId: normalizedEmail },
      );
    }
    return false;
  }
  if (
    typeof attemptId !== "string" ||
    attemptId.length > 128 ||
    !assignment.acceptedAt ||
    assignment.attemptId !== attemptId
  )
    return false;
  const key = `${experimentId()}:attempt:${attemptId}`;
  if (
    assignment.method !== method ||
    (assignment.email && assignment.email !== normalizedEmail)
  )
    return false;
  const bound = z
    .object({ id: z.string(), boundUserId: z.string() })
    .parse(
      await mutateSetting(
        key,
        (current) =>
          current ?? { id: assignment.id, boundUserId: identity.user.id },
      ),
    );
  if (bound.id !== assignment.id || bound.boundUserId !== identity.user.id)
    return false;
  await mutateSetting(
    `${experimentId()}:consent:${identity.user.id}`,
    (current) =>
      current ?? {
        ...assignment,
        userId: identity.user.id,
        email: normalizedEmail,
      },
  );
  setCookie(event, "an_builder_signup_pending", "1", {
    path: "/",
    sameSite: "lax",
    maxAge: TTL,
    secure: getHeader(event, "host")?.includes("localhost") !== true,
  });
  return { userId: identity.user.id };
}

export async function getBuilderSignupConnectError(
  event: H3Event,
  userId: string | undefined,
): Promise<
  { code: "account_exists"; message: string; at: number } | undefined
> {
  if (!userId || !isBuilderSignupExperimentEnabled(event)) return undefined;
  const record = await getSetting(`${experimentId()}:${userId}`);
  if (record?.status !== "fallback" || record.code !== "account_exists")
    return undefined;
  const error = z
    .object({ message: z.string(), completedAt: z.number().finite() })
    .parse(record);
  return {
    code: "account_exists",
    message: error.message,
    at: error.completedAt,
  };
}

const SAFE_BUILDER_SIGNUP_CODE_RE = /^[a-z0-9_]{1,64}$/;

function sanitizeBuilderSignupCode(code: string | undefined): string | null {
  if (!code) return null;
  return SAFE_BUILDER_SIGNUP_CODE_RE.test(code) ? code : "provision_failed";
}

const acceptedMagicLinkAssignmentSchema = assignmentSchema.extend({
  variant: z.literal("automatic"),
  acceptedAt: z.number().int(),
  attemptId: z.string().min(16).max(128),
  method: z.literal("magic-link"),
  email: z.string().email().max(320),
});

const magicLinkChallengeSchema = z.object({
  assignment: acceptedMagicLinkAssignmentSchema,
  experimentId: z.string().min(1),
  hosts: z.array(z.string().min(1)).min(1),
  email: z.string().email().max(320),
  attemptId: z.string().min(16).max(128),
  issuedAt: z.number().int(),
  expiresAt: z.number().int(),
  consumedAt: z.number().int().nullable(),
});

const deferredGoogleReceiptSchema = z.object({
  experimentId: z.string().min(1),
  hosts: z.array(z.string().min(1)).min(1),
  email: z.string().email().max(320),
  attemptId: z.string().min(16).max(128),
  expiresAt: z.number().int(),
  consumedAt: z.number().int().nullable(),
});

function canonicalRequestHosts(event: H3Event): string[] {
  return [...new Set(requestHostnames(event))].sort();
}

function hostsMatch(
  stored: readonly string[],
  current: readonly string[],
): boolean {
  return (
    stored.length > 0 &&
    stored.length === current.length &&
    stored.every((host, index) => host === current[index])
  );
}

function isSecureCookieRequest(event: H3Event): boolean {
  return (
    getHeader(event, "x-forwarded-proto") === "https" ||
    getHeader(event, "host")?.includes("localhost") !== true
  );
}

const HANDOFF_PRUNE_BATCH = 100;

function magicLinkChallengePrefix(): string {
  return `${experimentId()}:ml-challenge:`;
}

function deferredGoogleReceiptPrefix(): string {
  return `${experimentId()}:google-handoff:`;
}

async function pruneExpiredHandoffs(prefix: string): Promise<void> {
  const now = Date.now();
  const rows = await listSettingsByPrefix(prefix, {
    limit: HANDOFF_PRUNE_BATCH,
  });
  await Promise.all(
    rows
      .filter(
        ({ value }) =>
          typeof value.expiresAt !== "number" ||
          value.expiresAt < now ||
          value.consumedAt != null,
      )
      .map(({ key }) => deleteSetting(key)),
  );
}

function magicLinkChallengeKey(token: string): string {
  const digest = createHmac("sha256", getAuthSecret())
    .update(`magic-link-challenge:${experimentId()}:${token}`)
    .digest("hex");
  return `${magicLinkChallengePrefix()}${digest}`;
}

function magicLinkLandingCookieValue(token: string, attemptId: string): string {
  return createHmac("sha256", getAuthSecret())
    .update(`magic-link-landing:${experimentId()}:${token}:${attemptId}`)
    .digest("base64url");
}

function deferredGoogleReceiptKey(sessionToken: string): string {
  const digest = createHmac("sha256", getAuthSecret())
    .update(`deferred-google-signup:${experimentId()}:${sessionToken}`)
    .digest("hex");
  return `${deferredGoogleReceiptPrefix()}${digest}`;
}

function extractMagicLinkNewUserAttemptId(
  newUserCallbackURL: string | undefined,
  expectedOrigin: string,
): string | null {
  if (!newUserCallbackURL) return null;
  try {
    const parsed = new URL(newUserCallbackURL, expectedOrigin);
    if (parsed.origin !== expectedOrigin) return null;
    if (
      !canonicalFrameworkPathname(parsed.pathname).endsWith(
        "/_agent-native/auth/magic-link/new-user",
      )
    ) {
      return null;
    }
    const attemptId = parsed.searchParams.get("builder_signup_attempt");
    if (
      typeof attemptId !== "string" ||
      attemptId.length < 16 ||
      attemptId.length > 128
    ) {
      return null;
    }
    return attemptId;
  } catch {
    // coercion-ok: malformed callback metadata fails closed.
    return null;
  }
}

function isSameOriginLandingPost(
  event: H3Event,
  expectedOrigin: string,
): boolean {
  const fetchSite = getHeader(event, "sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") return false;
  const normalizedExpected = expectedOrigin.replace(/\/+$/, "");
  const origin = getHeader(event, "origin");
  if (
    origin &&
    origin !== "null" &&
    origin.replace(/\/+$/, "") !== normalizedExpected
  ) {
    return false;
  }
  const referer = getHeader(event, "referer");
  if (referer) {
    try {
      if (new URL(referer).origin !== normalizedExpected) return false;
    } catch {
      // coercion-ok: malformed Referer fails closed.
      return false;
    }
  }
  return true;
}

function readAcceptedMagicLinkBuilderSignup(
  event: H3Event,
  attemptId: unknown,
  email: string,
): z.infer<typeof acceptedMagicLinkAssignmentSchema> | null {
  if (!isBuilderSignupExperimentEnabled(event)) return null;
  if (
    typeof attemptId !== "string" ||
    attemptId.length < 16 ||
    attemptId.length > 128
  ) {
    return null;
  }
  const assignment = decodeBuilderSignupAssignment(
    getCookie(event, builderSignupAssignmentCookieName()),
  );
  if (!assignment) return null;
  const parsed = acceptedMagicLinkAssignmentSchema.safeParse(assignment);
  if (!parsed.success) return null;
  const normalizedEmail = email.trim().toLowerCase();
  if (
    parsed.data.attemptId !== attemptId ||
    parsed.data.email !== normalizedEmail
  ) {
    return null;
  }
  return parsed.data;
}

async function signupIdentityExists(email: string): Promise<boolean> {
  const adapter = await getBetterAuthInternalAdapter();
  if (!adapter) throw new Error("Signup identity store is unavailable");
  return Boolean(
    await adapter.findUserByEmail(email, { includeAccounts: false }),
  );
}

export async function withMagicLinkBuilderSignupRecorder<T>(
  event: H3Event,
  attemptId: unknown,
  email: string,
  run: () => Promise<T>,
): Promise<T> {
  const accepted = readAcceptedMagicLinkBuilderSignup(event, attemptId, email);
  if (!accepted) return run();
  const hosts = canonicalRequestHosts(event);
  if (hosts.length === 0) return run();
  const currentExperimentId = experimentId();
  return runWithMagicLinkIssuedTokenHook(async (issuedEmail, token) => {
    if (!token || issuedEmail.trim().toLowerCase() !== accepted.email) return;
    const now = Date.now();
    await pruneExpiredHandoffs(magicLinkChallengePrefix());
    await putSetting(magicLinkChallengeKey(token), {
      assignment: accepted,
      experimentId: currentExperimentId,
      hosts,
      email: accepted.email,
      attemptId: accepted.attemptId,
      issuedAt: now,
      expiresAt: now + MAGIC_LINK_CHALLENGE_TTL_MS,
      consumedAt: null,
    });
  }, run);
}

export async function prepareMagicLinkLandingBuilderSignup(
  event: H3Event,
  token: string,
  newUserCallbackURL: string | undefined,
  callbackOrigin: string,
): Promise<boolean> {
  if (!isBuilderSignupExperimentEnabled(event) || !token) return false;
  const attemptId = extractMagicLinkNewUserAttemptId(
    newUserCallbackURL,
    callbackOrigin,
  );
  if (!attemptId) return false;
  const raw = await getSetting(magicLinkChallengeKey(token));
  const parsed = magicLinkChallengeSchema.safeParse(raw);
  if (!parsed.success) return false;
  const challenge = parsed.data;
  const now = Date.now();
  if (
    challenge.consumedAt !== null ||
    now > challenge.expiresAt ||
    challenge.experimentId !== experimentId() ||
    !hostsMatch(challenge.hosts, canonicalRequestHosts(event)) ||
    challenge.attemptId !== attemptId ||
    challenge.assignment.attemptId !== attemptId ||
    challenge.assignment.email !== challenge.email ||
    challenge.assignment.issuedAt > challenge.assignment.acceptedAt ||
    challenge.assignment.acceptedAt > now
  ) {
    return false;
  }
  if (await signupIdentityExists(challenge.email)) return false;
  const existingCookie = decodeBuilderSignupAssignment(
    getCookie(event, builderSignupAssignmentCookieName()),
  );
  if (
    existingCookie &&
    existingCookie.id === challenge.assignment.id &&
    existingCookie.attemptId === challenge.attemptId &&
    existingCookie.acceptedAt === challenge.assignment.acceptedAt &&
    existingCookie.method === "magic-link" &&
    existingCookie.email === challenge.email
  ) {
    return false;
  }
  setCookie(
    event,
    BUILDER_SIGNUP_LANDING_COOKIE,
    magicLinkLandingCookieValue(token, attemptId),
    {
      httpOnly: true,
      secure: isSecureCookieRequest(event),
      sameSite: "lax",
      path: "/",
      maxAge: Math.ceil(MAGIC_LINK_CHALLENGE_TTL_MS / 1000),
    },
  );
  return !(await builderTermsHidden());
}

export async function confirmMagicLinkLandingBuilderSignup(
  event: H3Event,
  token: string,
  newUserCallbackURL: string | undefined,
  expectedOrigin: string,
  isTokenActive: () => Promise<boolean>,
  callbackOrigin = expectedOrigin,
): Promise<boolean> {
  const presentedLandingCookie = getCookie(
    event,
    BUILDER_SIGNUP_LANDING_COOKIE,
  );
  if (presentedLandingCookie) {
    deleteCookie(event, BUILDER_SIGNUP_LANDING_COOKIE, { path: "/" });
  }
  if (!isBuilderSignupExperimentEnabled(event) || !token) return false;
  if (!presentedLandingCookie) return false;
  if (!isSameOriginLandingPost(event, expectedOrigin)) return false;
  const attemptId = extractMagicLinkNewUserAttemptId(
    newUserCallbackURL,
    callbackOrigin,
  );
  if (!attemptId) return false;
  const expectedCookie = Buffer.from(
    magicLinkLandingCookieValue(token, attemptId),
  );
  const actualCookie = Buffer.from(presentedLandingCookie);
  if (
    actualCookie.length !== expectedCookie.length ||
    !timingSafeEqual(actualCookie, expectedCookie)
  ) {
    return false;
  }
  if (!(await isTokenActive())) return false;
  const challengeKey = magicLinkChallengeKey(token);
  const pending = magicLinkChallengeSchema.safeParse(
    await getSetting(challengeKey),
  );
  if (!pending.success) return false;
  if (await signupIdentityExists(pending.data.email)) return false;
  const currentHosts = canonicalRequestHosts(event);
  const currentExperimentId = experimentId();
  const consumed: {
    assignment: z.infer<typeof acceptedMagicLinkAssignmentSchema> | null;
  } = { assignment: null };
  await mutateSetting(challengeKey, (current) => {
    consumed.assignment = null;
    const parsed = magicLinkChallengeSchema.safeParse(current);
    const now = Date.now();
    if (
      !parsed.success ||
      parsed.data.consumedAt !== null ||
      now > parsed.data.expiresAt ||
      parsed.data.experimentId !== currentExperimentId ||
      !hostsMatch(parsed.data.hosts, currentHosts) ||
      parsed.data.attemptId !== attemptId ||
      parsed.data.assignment.attemptId !== attemptId ||
      parsed.data.assignment.email !== parsed.data.email ||
      parsed.data.assignment.issuedAt > parsed.data.assignment.acceptedAt ||
      parsed.data.assignment.acceptedAt > now
    ) {
      return current ?? { invalid: true };
    }
    consumed.assignment = parsed.data.assignment;
    return {
      ...parsed.data,
      consumedAt: now,
    };
  });
  if (!consumed.assignment) return false;
  writeAssignment(event, consumed.assignment);
  setCookie(event, "an_builder_signup_pending", "1", {
    path: "/",
    sameSite: "lax",
    maxAge: TTL,
    secure: isSecureCookieRequest(event),
  });
  await deleteSetting(challengeKey);
  return true;
}

export async function recordDeferredGoogleSignupReceipt(
  event: H3Event,
  sessionToken: string,
  attemptId: unknown,
  email: string,
): Promise<void> {
  if (!isBuilderSignupExperimentEnabled(event) || !sessionToken) return;
  if (
    typeof attemptId !== "string" ||
    attemptId.length < 16 ||
    attemptId.length > 128
  ) {
    return;
  }
  const hosts = canonicalRequestHosts(event);
  if (hosts.length === 0) return;
  await pruneExpiredHandoffs(deferredGoogleReceiptPrefix());
  await putSetting(deferredGoogleReceiptKey(sessionToken), {
    experimentId: experimentId(),
    hosts,
    email: email.trim().toLowerCase(),
    attemptId,
    expiresAt: Date.now() + DEFERRED_GOOGLE_RECEIPT_TTL_MS,
    consumedAt: null,
  });
}

export async function readDeferredGoogleSignupReceipt(
  event: H3Event,
  sessionToken: string,
  email: string,
): Promise<string | null> {
  if (!isBuilderSignupExperimentEnabled(event) || !sessionToken) return null;
  const assignment = decodeBuilderSignupAssignment(
    getCookie(event, builderSignupAssignmentCookieName()),
  );
  if (
    assignment?.variant !== "automatic" ||
    !assignment.acceptedAt ||
    assignment.method !== "google"
  )
    return null;
  const parsed = deferredGoogleReceiptSchema.safeParse(
    await getSetting(deferredGoogleReceiptKey(sessionToken)),
  );
  if (
    !parsed.success ||
    parsed.data.consumedAt !== null ||
    Date.now() > parsed.data.expiresAt ||
    parsed.data.experimentId !== experimentId() ||
    !hostsMatch(parsed.data.hosts, canonicalRequestHosts(event)) ||
    parsed.data.email !== email.trim().toLowerCase() ||
    parsed.data.attemptId !== assignment.attemptId
  )
    return null;
  return parsed.data.attemptId;
}

export async function deleteDeferredGoogleSignupReceipt(
  sessionToken: string,
): Promise<void> {
  await deleteSetting(deferredGoogleReceiptKey(sessionToken));
}

async function finishSignupActivation(
  key: string,
  attempt: string,
  outcome: {
    status: "connected" | "fallback";
    code?: string;
    message?: string;
  },
) {
  let changed = false;
  const safeCode = sanitizeBuilderSignupCode(outcome.code);
  const commit = () =>
    mutateSetting(key, (current) => {
      changed = false;
      if (!current || current.attempt !== attempt)
        throw new Error("Signup activation reservation ownership changed");
      const status = z
        .enum(["started", "connected", "fallback"])
        .parse(current.status);
      if (status !== "started") return current;
      changed = true;
      return {
        ...current,
        status: outcome.status,
        code: safeCode,
        message: outcome.message ?? null,
        completedAt: Date.now(),
      };
    });
  // Retrying the owned terminal write is idempotent; the provider is never retried.
  const retryCommit = async () => {
    await new Promise((resolve) => setTimeout(resolve, 250));
    return commit();
  };
  const committed = await commit().catch(retryCommit).catch(retryCommit);
  return {
    ...z
      .object({
        status: z.enum(["connected", "fallback"]),
        code: z.string().nullable().optional(),
      })
      .parse(committed),
    changed,
  };
}

let verifiedSignupStarter:
  | ((event: H3Event, session: AuthSession) => Promise<unknown>)
  | undefined;

export function setBuilderSignupVerifiedStarter(
  starter: (event: H3Event, session: AuthSession) => Promise<unknown>,
): void {
  verifiedSignupStarter = starter;
}

/** Called only after the auth provider issued this verified signup's session. */
export async function startBuilderSignupForVerifiedSession(
  event: H3Event,
  session: AuthSession,
): Promise<void> {
  if (
    !isBuilderSignupExperimentEnabled(event) ||
    !session.userId ||
    !session.token ||
    session.emailVerified !== true
  )
    return;
  if (!verifiedSignupStarter) await awaitFrameworkBootstrapForEvent(event);
  if (!verifiedSignupStarter)
    throw new Error("Builder signup activation handler is unavailable");
  await verifiedSignupStarter(event, session);
}

export function createBuilderSignupExperiment(dependencies: {
  getSession: (event: H3Event) => Promise<AuthSession | null>;
  sameOrigin: (event: H3Event) => boolean;
  activate: (
    event: H3Event,
    session: AuthSession,
    owner: { experimentId: string; attempt: string; headless: boolean },
  ) => Promise<{ ok: boolean; code?: string; message?: string }>;
  isHeadless?: (session: AuthSession) => Promise<boolean>;
  needsHeadlessRegrant?: (session: AuthSession) => Promise<boolean>;
  reconcile?: (
    event: H3Event,
    session: AuthSession,
    owner: { experimentId: string; attempt: string; startedAt: number },
  ) => Promise<boolean>;
}) {
  const needsRegrant = async (
    record: Record<string, unknown> | null,
    session: AuthSession,
  ) =>
    record?.status === "connected" &&
    record.headless === true &&
    (await dependencies.needsHeadlessRegrant?.(session)) === true;
  const reconcile = async (
    event: H3Event,
    session: AuthSession,
    key: string,
    existing: Record<string, unknown>,
    assignment: Assignment | null,
  ) => {
    const { attempt, startedAt } = existing;
    if (
      !session.userId ||
      !dependencies.reconcile ||
      typeof attempt !== "string" ||
      typeof startedAt !== "number" ||
      !Number.isFinite(startedAt) ||
      Date.now() - startedAt < 60_000
    )
      return null;
    if (
      !(await dependencies.reconcile(event, session, {
        experimentId: experimentId(),
        attempt,
        startedAt,
      }))
    )
      return null;
    const result = await finishSignupActivation(key, attempt, {
      status: "connected",
      code: "connection_reconciled",
    });
    if (result.changed) {
      track(
        "builder_signup_experiment_outcome",
        {
          ...experimentProperties(assignment ?? undefined),
          status: result.status,
          code: result.code ?? result.status,
          replayed: false,
          activation_duration_ms: Date.now() - startedAt,
        },
        { userId: session.email, authUserId: session.userId },
      );
      await flushTracking();
    }
    deleteCookie(event, "an_builder_signup_pending", { path: "/" });
    return {
      status: result.status,
      ...(result.code ? { code: result.code } : {}),
    };
  };
  const handle = async (
    event: H3Event,
    verifiedSignupSession?: AuthSession,
  ) => {
    setResponseHeader(event, "Cache-Control", "no-store");
    const refuse = (status: number, code: string) => {
      if (!verifiedSignupSession) setResponseStatus(event, status);
      return { status: "unavailable" as const, code };
    };
    if (!isBuilderSignupExperimentEnabled(event)) {
      if (getCookie(event, "an_builder_signup_pending"))
        deleteCookie(event, "an_builder_signup_pending", { path: "/" });
      return { status: "disabled" as const };
    }
    const method = verifiedSignupSession ? "POST" : getMethod(event);
    if (method !== "GET" && method !== "POST")
      return refuse(405, "method_not_allowed");
    if (!verifiedSignupSession && !dependencies.sameOrigin(event))
      return refuse(403, "cross_origin");
    const session =
      verifiedSignupSession ?? (await dependencies.getSession(event));
    let assignment = decodeBuilderSignupAssignment(
      getCookie(event, builderSignupAssignmentCookieName()),
    );
    if (method === "GET") {
      if (session) return { status: "disabled" as const };
      const { builderSignupAutomaticPercent } = getAppConfig().onboarding;
      if (
        assignment?.variant === "control" &&
        builderSignupAutomaticPercent === 100
      ) {
        track("builder_signup_experiment_reassigned", {
          ...experimentProperties(assignment),
          reason: "full_rollout",
        });
        assignment = null;
      }
      if (!assignment) {
        assignment = {
          id: randomBytes(16).toString("hex"),
          variant:
            randomInt(100) < builderSignupAutomaticPercent
              ? "automatic"
              : "control",
          issuedAt: Date.now(),
          policy: BUILDER_SIGNUP_POLICY,
        };
        writeAssignment(event, assignment);
      }
      return {
        status: "assigned" as const,
        ...assignment,
        experimentId: experimentId(),
        ...((await builderTermsHidden()) ? { termsHidden: true } : {}),
      };
    }
    if (
      !verifiedSignupSession &&
      !/^application\/json\s*(;|$)/i.test(
        getHeader(event, "content-type") ?? "",
      )
    )
      return refuse(415, "json_required");
    const body = z
      .object({
        operation: z.enum(["accept", "activate", "start", "status"]),
        assignmentId: z.string().optional(),
        attemptId: z.string().min(16).max(128).optional(),
        method: z.enum(["password", "magic-link", "google"]).optional(),
        email: z.string().email().max(320).optional(),
      })
      .safeParse(
        verifiedSignupSession
          ? { operation: "start" }
          : await readBodyWithSizeLimit(event, 4096),
      );
    if (!body.success) return refuse(400, "invalid_request");
    const waitUntil =
      body.data.operation === "start"
        ? platformWaitUntil(event.req)
        : undefined;
    // Consent was bound to the newly created identity during signup. Browser
    // cookies are transport hints; a callback or later visit can lose them.
    const consent =
      body.data.operation !== "accept" &&
      session?.emailVerified &&
      session.userId
        ? await getSetting(`${experimentId()}:consent:${session.userId}`)
        : null;
    if (consent && session?.userId) {
      const saved = consentSchema.safeParse(consent);
      if (
        !saved.success ||
        saved.data.issuedAt > saved.data.acceptedAt ||
        saved.data.acceptedAt > Date.now() ||
        saved.data.userId !== session.userId ||
        saved.data.email !== session.email.trim().toLowerCase()
      ) {
        track(
          "builder_signup_experiment_activation_unavailable",
          {
            ...experimentProperties(assignment ?? undefined),
            code: "consent_invalid",
          },
          { userId: session.email, authUserId: session.userId },
        );
        return refuse(409, "consent_invalid");
      }
      if (!hasSignupConsentOwnership(saved.data, assignment)) {
        deleteCookie(event, "an_builder_signup_pending", { path: "/" });
        return {
          status: "disabled" as const,
          code: "password_acceptance_cookie_required",
        };
      }
      assignment = saved.data;
    }
    // start is checked on every signed-in load, including when an unrelated
    // anonymous assignment cookie survived. Only durable enrollment enters it.
    if (body.data.operation === "start") {
      if (!session?.emailVerified || !session.userId)
        return refuse(401, "verified_session_required");
      if (!consent) {
        deleteCookie(event, "an_builder_signup_pending", { path: "/" });
        return { status: "disabled" as const, code: "not_enrolled" };
      }
    }
    if (
      body.data.operation === "status" ||
      (body.data.operation === "start" && !waitUntil && !verifiedSignupSession)
    ) {
      if (!session?.emailVerified || !session.userId)
        return refuse(401, "verified_session_required");
      if (!consent) {
        deleteCookie(event, "an_builder_signup_pending", { path: "/" });
        return { status: "disabled" as const, code: "not_enrolled" };
      }
      const existing = await getSetting(`${experimentId()}:${session.userId}`);
      if (existing) {
        const status = existingSignupStatusSchema.parse(existing.status);
        if (status === "started") {
          // Age cannot prove the provider has stopped. Keep the reservation
          // until its owner records an outcome; the client offers bounded Retry.
          return (
            (await reconcile(
              event,
              session,
              `${experimentId()}:${session.userId}`,
              existing,
              assignment ?? null,
            )) ?? { status: "pending" as const }
          );
        }
        if (isHeadlessFailure(existing))
          return { status: "fallback" as const, code: HEADLESS_FAILED_CODE };
        if (
          body.data.operation === "start" &&
          (await needsRegrant(existing, session))
        )
          return { status: "eligible" as const };
        deleteCookie(event, "an_builder_signup_pending", { path: "/" });
        if (body.data.operation === "start" && justConnected(existing))
          return { status: "connected" as const };
        return { status: "disabled" as const, code: "already_completed" };
      }
      return { status: "eligible" as const };
    }
    if (
      !assignment &&
      (body.data.operation === "activate" || body.data.operation === "start") &&
      session?.emailVerified &&
      session.userId
    ) {
      deleteCookie(event, "an_builder_signup_pending", { path: "/" });
      return { status: "disabled" as const, code: "not_enrolled" };
    }
    if (!assignment) {
      deleteCookie(event, "an_builder_signup_pending", { path: "/" });
      if (body.data.operation === "activate") {
        if (session?.emailVerified && session.userId)
          track(
            "builder_signup_experiment_unattributed",
            {
              ...experimentProperties(),
              code: "assignment_missing",
            },
            { userId: session.email, authUserId: session.userId },
          );
        return { status: "fallback" as const, code: "assignment_missing" };
      }
      return refuse(409, "assignment_missing");
    }
    if (body.data.operation === "accept") {
      if (session || body.data.assignmentId !== assignment.id)
        return refuse(409, "assignment_mismatch");
      if (assignment.variant !== "automatic")
        return { status: "not_required" as const };
      if (
        !body.data.attemptId ||
        !body.data.method ||
        (body.data.method !== "google" && !body.data.email)
      )
        return refuse(400, "attempt_required");
      assignment = {
        ...assignment,
        acceptedAt: Date.now(),
        attemptId: body.data.attemptId,
        method: body.data.method,
        ...(body.data.email
          ? { email: body.data.email.trim().toLowerCase() }
          : {}),
      };
      writeAssignment(event, assignment);
      setCookie(event, "an_builder_signup_pending", "1", {
        path: "/",
        sameSite: "lax",
        maxAge: TTL,
        secure: getHeader(event, "host")?.includes("localhost") !== true,
      });
      return { status: "accepted" as const };
    }
    if (!session?.emailVerified || !session.userId)
      return refuse(401, "verified_session_required");
    const trackingSource = {
      userId: session.email,
      authUserId: session.userId,
    };
    const terminal = (
      status: "connected" | "fallback",
      code?: string,
      durationMs?: number,
      clearCookie = true,
    ) => {
      track(
        "builder_signup_experiment_outcome",
        {
          ...experimentProperties(assignment),
          status,
          code: code ?? status,
          replayed: false,
          ...(durationMs === undefined
            ? {}
            : { activation_duration_ms: durationMs }),
        },
        trackingSource,
      );
      if (clearCookie)
        deleteCookie(event, "an_builder_signup_pending", { path: "/" });
      return { status, ...(code ? { code } : {}) };
    };
    if (assignment.variant !== "automatic")
      return terminal("fallback", "control");
    if (!assignment.acceptedAt || !assignment.attemptId)
      return terminal("fallback", "acceptance_missing");
    if (
      !consent ||
      consent.attemptId !== assignment.attemptId ||
      consent.id !== assignment.id ||
      consent.userId !== session.userId ||
      consent.email !== session.email.trim().toLowerCase()
    )
      return terminal("fallback", "signup_attempt_unbound");
    const adapter = await getBetterAuthInternalAdapter();
    if (!adapter) {
      track(
        "builder_signup_experiment_activation_unavailable",
        {
          ...experimentProperties(assignment),
          code: "identity_unavailable",
        },
        { userId: session.email, authUserId: session.userId },
      );
      return refuse(503, "identity_unavailable");
    }
    const identity = await adapter.findUserByEmail(session.email, {
      includeAccounts: false,
    });
    const createdAt = identity?.user.createdAt;
    const createdAtMs = createdAt ? new Date(createdAt).getTime() : Number.NaN;
    if (
      !identity ||
      identity.user.id !== session.userId ||
      !Number.isFinite(createdAtMs) ||
      createdAtMs < assignment.acceptedAt
    )
      return terminal("fallback", "identity_ineligible");
    const key = `${experimentId()}:${session.userId}`;
    const existing = await getSetting(key);
    const regrant = await needsRegrant(existing, session);
    if (regrant && body.data.operation === "start")
      return { status: "eligible" as const };
    let rearm =
      body.data.operation === "activate" &&
      (regrant || (isHeadlessFailure(existing) && canRearmHeadless(existing)));
    if (existing && !rearm) {
      const status = existingSignupStatusSchema.parse(existing.status);
      if (status === "control") {
        deleteCookie(event, "an_builder_signup_pending", { path: "/" });
        return { status: "disabled" as const, code: "control" };
      }
      if (
        status !== "started" &&
        body.data.operation === "start" &&
        !justConnected(existing) &&
        !isHeadlessFailure(existing)
      ) {
        deleteCookie(event, "an_builder_signup_pending", { path: "/" });
        return { status: "disabled" as const, code: "already_completed" };
      }
      if (status === "started") {
        const recovered = await reconcile(
          event,
          session,
          key,
          existing,
          assignment,
        );
        if (recovered) return recovered;
        rearm =
          body.data.operation === "activate" && canRearmHeadless(existing);
      }
      if (!rearm) {
        if (status !== "started") {
          deleteCookie(event, "an_builder_signup_pending", { path: "/" });
          const code = z.string().nullable().optional().parse(existing.code);
          return { status, ...(code ? { code } : {}) };
        }
        return { status: "pending" as const };
      }
    }
    let headless = false;
    try {
      headless = (await dependencies.isHeadless?.(session)) ?? false;
    } catch {
      return { status: "fallback" as const, code: HEADLESS_FAILED_CODE };
    }
    const attempt = randomBytes(16).toString("hex");
    const record = await mutateSetting(key, (current) =>
      current &&
      !(
        rearm &&
        (canRearmHeadless(current) ||
          (current.status === "connected" && current.headless === true))
      )
        ? current
        : {
            ...assignment,
            status: "started",
            startedAt: Date.now(),
            attempt,
            userId: session.userId,
            ...(headless ? { headless: true } : {}),
          },
    );
    if (record.attempt !== attempt) return { status: "pending" as const };
    track(
      "builder_signup_experiment_activation_started",
      {
        ...experimentProperties(assignment),
      },
      { userId: session.email, authUserId: session.userId },
    );
    // Start and own the provider request in this first POST, rather than
    // waiting for a second browser round trip. Netlify keeps it alive when
    // a new user closes the page; the atomic reservation still permits one call.
    const complete = async () => {
      let result: { ok: boolean; code?: string; message?: string };
      try {
        result = await dependencies.activate(event, session, {
          experimentId: experimentId(),
          attempt,
          headless,
        });
      } catch {
        result = {
          ok: false,
          code: headless ? HEADLESS_FAILED_CODE : "activation_interrupted",
        };
      }
      try {
        const committed = await finishSignupActivation(key, attempt, {
          status: result.ok ? "connected" : "fallback",
          ...(result.code ? { code: result.code } : {}),
          ...(result.message ? { message: result.message } : {}),
        });
        const status = committed.status;
        if (!committed.changed)
          return {
            status,
            ...(committed.code ? { code: committed.code } : {}),
          };
        const outcome = terminal(
          status,
          committed.code ?? undefined,
          Date.now() - z.number().parse(record.startedAt),
          !waitUntil,
        );
        return outcome;
      } catch {
        track(
          "builder_signup_experiment_activation_unavailable",
          {
            ...experimentProperties(assignment),
            code: "outcome_write_failed",
          },
          trackingSource,
        );
        // Credentials may already be saved. Keep the result explicitly pending;
        // neither claim provider failure nor call the provider a second time.
        return { status: "pending" as const, code: "outcome_write_failed" };
      } finally {
        if (waitUntil) await flushTracking();
      }
    };
    const completion = complete();
    if (waitUntil) {
      waitUntil(completion);
      return { status: "pending" as const };
    }
    // Hosts without a durable background lifetime must await the write.
    return completion;
  };
  return {
    handler: defineEventHandler((event) => handle(event)),
    startVerifiedSignup: (event: H3Event, session: AuthSession) =>
      handle(event, session),
  };
}
