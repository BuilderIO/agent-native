import type { AgentEngine } from "../agent/engine/types.js";
import { getAppConfig } from "../app-config/index.js";
import { registerRecurringSweepHandler } from "../jobs/sweep-hooks.js";
import { isLaunchDarklyFlagEnabled } from "../launchdarkly/evaluate.js";
import { resolveOrgIdForEmail } from "../org/context.js";
import { getSetting, putSetting } from "../settings/store.js";
import { getBuilderOAuthSession } from "./builder-oauth.js";
import {
  getRequestContext,
  getRequestOrgId,
  getRequestUserEmail,
  runWithRequestContext,
} from "./request-context.js";
import { captureRouteError } from "./sentry.js";

export const AN_USER_ID_HEADER = "x-agent-native-user-id";

const AN_USER_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

const REFRESHED_AT_KEY = "an-studio-service-account-refresh";
const REFRESH_EVERY_MS = 12 * 60 * 60 * 1000;
const RETRY_AFTER_FAILURE_MS = 60 * 60 * 1000;

const AN_STUDIO_FLAG_KEY = "an-studio";

export function isAnStudioFlagEnabled(actor: {
  userEmail: string | null | undefined;
  orgId: string | null | undefined;
}): Promise<boolean> {
  return isLaunchDarklyFlagEnabled(
    AN_STUDIO_FLAG_KEY,
    { userEmail: actor.userEmail ?? null, orgId: actor.orgId ?? null },
    false,
  );
}

export function getAnStudioServiceAccountEmail(): string | undefined {
  return getAppConfig().onboarding.anStudioBuilderAccount;
}

export function isAnStudioUserId(value: string): boolean {
  return AN_USER_ID_PATTERN.test(value);
}

export async function runAsAnStudioServiceAccount<T>(
  anUserId: string,
  fn: () => Promise<T>,
): Promise<T> {
  const email = getAnStudioServiceAccountEmail();
  if (!email) {
    throw new Error("AN Studio service account is not configured.");
  }
  if (!isAnStudioUserId(anUserId)) {
    throw new Error("AN user id is not valid for Fusion.");
  }
  const orgId = await resolveOrgIdForEmail(email);
  return runWithRequestContext(
    { userEmail: email, ...(orgId ? { orgId } : {}), anStudioUserId: anUserId },
    fn,
  );
}

interface RefreshRecord {
  at: number;
  ok: boolean;
}

async function readRefreshRecord(): Promise<RefreshRecord | null> {
  const stored = await getSetting(REFRESHED_AT_KEY);
  return stored && typeof stored.at === "number"
    ? { at: stored.at, ok: stored.ok === true }
    : null;
}

function refreshDueAt(record: RefreshRecord | null): number {
  return record
    ? record.at + (record.ok ? REFRESH_EVERY_MS : RETRY_AFTER_FAILURE_MS)
    : 0;
}

export async function refreshAnStudioServiceAccount(
  now = Date.now(),
): Promise<void> {
  const email = getAnStudioServiceAccountEmail();
  if (!email || now < refreshDueAt(await readRefreshRecord())) return;
  try {
    const session = await getBuilderOAuthSession(
      email,
      await resolveOrgIdForEmail(email),
      "builder:projects:write",
      { forceRefresh: true },
    );
    if (!session) {
      throw new Error("AN Studio service account needs to be reconnected.");
    }
  } catch (error) {
    await putSetting(REFRESHED_AT_KEY, { at: now, ok: false });
    captureRouteError(error, {
      route: "an-studio-service-account-refresh",
      tags: { an_studio_service_account: "reconnect_required" },
    });
    throw error;
  }
  await putSetting(REFRESHED_AT_KEY, { at: now, ok: true });
}

export function registerAnStudioServiceAccountRefresh(): () => void {
  return registerRecurringSweepHandler(
    "an-studio-service-account-refresh",
    () => refreshAnStudioServiceAccount(),
    {
      nextDueAt: async () =>
        getAnStudioServiceAccountEmail()
          ? refreshDueAt(await readRefreshRecord())
          : null,
    },
  );
}

export interface AnStudioChatIdentity {
  email: string;
  orgId: string | null;
  anUserId: string;
}

export interface AnStudioChatUser {
  email: string;
  orgId: string | null;
}

export interface AnStudioChatHooks {
  assertWithinLimits(user: AnStudioChatUser): Promise<void>;
  recordCredits(user: AnStudioChatUser, credits: number): Promise<void>;
}

let chatHooks: AnStudioChatHooks | null = null;

export function registerAnStudioChatHooks(
  hooks: AnStudioChatHooks,
): () => void {
  chatHooks = hooks;
  return () => {
    if (chatHooks === hooks) chatHooks = null;
  };
}

export function getAnStudioChatHooks(): AnStudioChatHooks | null {
  return chatHooks;
}

async function isAnStudioFlagOnForChat(): Promise<boolean> {
  const userEmail = getRequestUserEmail();
  if (!userEmail || !getRequestContext()?.authUserId || !chatHooks) {
    return false;
  }
  return isAnStudioFlagEnabled({ userEmail, orgId: getRequestOrgId() });
}

export async function isAnStudioChatActive(): Promise<boolean> {
  return (
    !!getAnStudioServiceAccountEmail() && (await isAnStudioFlagOnForChat())
  );
}

export async function resolveAnStudioChatIdentity(): Promise<AnStudioChatIdentity | null> {
  const anUserId = getRequestContext()?.authUserId;
  if (!anUserId || !(await isAnStudioFlagOnForChat())) return null;
  const email = getAnStudioServiceAccountEmail();
  // Returning null would hand chat to the user's own Builder key, which
  // ai-services refuses for the user id that key carries.
  if (!email) {
    throw new Error(
      "AN Studio is on but AN_STUDIO_BUILDER_ACCOUNT is not set, so chat has no service account to run on.",
    );
  }
  return {
    email,
    orgId: await resolveOrgIdForEmail(email),
    anUserId,
  };
}

const chatEngineIdentities = new WeakMap<object, AnStudioChatIdentity>();

export function tagAnStudioChatEngine(
  engine: AgentEngine,
  identity: AnStudioChatIdentity,
): void {
  chatEngineIdentities.set(engine, identity);
}

export function isAnStudioChatEngine(engine: AgentEngine): boolean {
  return chatEngineIdentities.has(engine);
}
