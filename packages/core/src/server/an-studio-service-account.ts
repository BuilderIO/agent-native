import { readDefaultAgentEngineSettingDetailed } from "../agent/default-agent-engine.js";
import { PROVIDER_ENV_VARS } from "../agent/engine/provider-env-vars.js";
import type { AgentEngine } from "../agent/engine/types.js";
import { getAppConfig } from "../app-config/index.js";
import { AN_STUDIO_FLAG } from "../feature-flags/registry.js";
import { evaluateFeatureFlag } from "../feature-flags/store.js";
import { registerRecurringSweepHandler } from "../jobs/sweep-hooks.js";
import { getSetting, putSetting } from "../settings/store.js";
import { getUserSetting } from "../settings/user-settings.js";
import {
  hasBuilderApiCredentialCustody,
  hasStoredBuilderApiOAuthGrant,
} from "./builder-api-auth.js";
import { getBuilderOAuthSession } from "./builder-oauth.js";
import { resolveSecretDetailed } from "./credential-provider.js";
import {
  getRequestOrgId,
  getRequestUserEmail,
  runWithRequestContext,
} from "./request-context.js";
import { captureRouteError } from "./sentry.js";

export const AN_USER_ID_HEADER = "x-agent-native-user-id";

const resolveOrgIdForEmail: (typeof import("../org/context.js"))["resolveOrgIdForEmail"] =
  (...args) =>
    import("../org/context.js").then(({ resolveOrgIdForEmail }) =>
      resolveOrgIdForEmail(...args),
    );

const AN_USER_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

const REFRESHED_AT_KEY = "an-studio-service-account-refresh";
const REFRESH_EVERY_MS = 12 * 60 * 60 * 1000;
const RETRY_AFTER_FAILURE_MS = 60 * 60 * 1000;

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

export const AN_STUDIO_ACCOUNT_KEY = "an-studio-account";

export interface AnStudioAccountRecord {
  netNew: boolean;
  userId?: string;
}

export async function readAnStudioAccountRecord(
  email: string,
): Promise<AnStudioAccountRecord | null> {
  const stored = await getUserSetting(email, AN_STUDIO_ACCOUNT_KEY);
  return stored && typeof stored.netNew === "boolean"
    ? {
        netNew: stored.netNew,
        ...(typeof stored.userId === "string" ? { userId: stored.userId } : {}),
      }
    : null;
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

async function usesOwnAi(): Promise<boolean> {
  if (
    (await hasBuilderApiCredentialCustody()) ||
    (await hasStoredBuilderApiOAuthGrant())
  ) {
    return true;
  }
  const saved = await readDefaultAgentEngineSettingDetailed();
  if (
    (saved.source === "user" || saved.source === "org") &&
    typeof saved.value?.engine === "string"
  ) {
    return true;
  }
  const keys = await Promise.all(
    PROVIDER_ENV_VARS.map((key) => resolveSecretDetailed(key)),
  );
  return keys.some(
    ({ value, source }) =>
      Boolean(value?.trim()) &&
      (source === "user" || source === "org" || source === "workspace"),
  );
}

function staysOnOwnAi(userEmail: string, reason: string): null {
  console.info(
    `[an-studio] chat for ${userEmail} stays on the user's own AI: ${reason}`,
  );
  return null;
}

export async function resolveAnStudioChatIdentity(): Promise<AnStudioChatIdentity | null> {
  const email = getAnStudioServiceAccountEmail();
  const userEmail = getRequestUserEmail();
  if (!email || !userEmail || !chatHooks) return null;
  const enabled = await evaluateFeatureFlag(AN_STUDIO_FLAG.key, {
    userEmail,
    orgId: getRequestOrgId() ?? null,
  });
  if (!enabled) return null;
  const record = await readAnStudioAccountRecord(userEmail);
  if (!record) {
    return staysOnOwnAi(userEmail, "no AN Studio account record yet");
  }
  if (!record.netNew || !record.userId) {
    return staysOnOwnAi(userEmail, "account is not net-new");
  }
  if (await usesOwnAi()) {
    return staysOnOwnAi(userEmail, "user has their own Builder or AI key");
  }
  return {
    email,
    orgId: await resolveOrgIdForEmail(email),
    anUserId: record.userId,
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
