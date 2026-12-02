import { getAppConfig } from "../app-config/index.js";
import { registerRecurringSweepHandler } from "../jobs/sweep-hooks.js";
import { resolveOrgIdForEmail } from "../org/index.js";
import { getSetting, putSetting } from "../settings/store.js";
import { getBuilderOAuthSession } from "./builder-oauth.js";
import { runWithRequestContext } from "./request-context.js";
import { captureRouteError } from "./sentry.js";

export const AN_USER_ID_HEADER = "x-agent-native-user-id";

// Fusion rejects any other shape, so a bad id fails here instead of as a 400 mid-run.
const AN_USER_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

const REFRESHED_AT_KEY = "an-studio-service-account-refresh";
// The refresh token lapses after 30 idle days; twice a day leaves room for missed ticks.
const REFRESH_EVERY_MS = 12 * 60 * 60 * 1000;
const RETRY_AFTER_FAILURE_MS = 60 * 60 * 1000;

export function getAnStudioServiceAccountEmail(): string | undefined {
  return getAppConfig().onboarding.anStudioBuilderAccount;
}

export function isAnStudioUserId(value: string): boolean {
  return AN_USER_ID_PATTERN.test(value);
}

/**
 * Runs `fn` as the service account's Builder grant. Fusion calls inside send
 * `anUserId` and nothing else that names the person.
 */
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

/**
 * Builder rotates the refresh token on every use, so the refresh goes through
 * the shared OAuth lease (one server at a time) and a failure alerts staff
 * instead of waiting for a person's request to find it.
 */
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
