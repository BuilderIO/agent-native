import {
  getWorkspaceConnection,
  upsertWorkspaceConnection,
} from "@agent-native/core/workspace-connections";

import { mailAccountAvatarUrl } from "../../shared/mail-connection-state.js";
import {
  fetchGoogleProfileJson,
  type Mail2GmailConnection,
} from "./gmail-connection.js";

const RETRY_AFTER_MS = 24 * 60 * 60 * 1000;
const BACKFILL_DEADLINE_MS = 2_500;
const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";
const PEOPLE_PHOTOS_URL =
  "https://people.googleapis.com/v1/people/me?personFields=photos";
const PROFILE_SCOPES = [
  "profile",
  "https://www.googleapis.com/auth/userinfo.profile",
];
const PEOPLE_PHOTO_SCOPES = [
  ...PROFILE_SCOPES,
  "https://www.googleapis.com/auth/contacts.readonly",
  "https://www.googleapis.com/auth/contacts",
];

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as never) : {};
}

function hasAnyScope(connection: Mail2GmailConnection, scopes: string[]) {
  return scopes.some((scope) => connection.scopes?.includes(scope));
}

async function readPhoto(
  connection: Mail2GmailConnection,
): Promise<string | undefined> {
  const attempts: Array<() => Promise<string | undefined>> = [];
  if (hasAnyScope(connection, PROFILE_SCOPES)) {
    attempts.push(async () =>
      mailAccountAvatarUrl(
        record(await fetchGoogleProfileJson(connection as never, USERINFO_URL))
          .picture,
      ),
    );
  }
  if (hasAnyScope(connection, PEOPLE_PHOTO_SCOPES)) {
    attempts.push(async () => {
      const photos = record(
        await fetchGoogleProfileJson(connection as never, PEOPLE_PHOTOS_URL),
      ).photos;
      if (!Array.isArray(photos)) return undefined;
      for (const photo of photos) {
        const url = mailAccountAvatarUrl(record(photo).url);
        if (url) return url;
      }
      return undefined;
    });
  }
  let failure: unknown;
  for (const attempt of attempts) {
    try {
      const url = await attempt();
      if (url) return url;
    } catch (error) {
      failure = error;
    }
  }
  if (failure) throw failure;
  return undefined;
}

async function persist(
  connectionId: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const current = await getWorkspaceConnection(connectionId);
  if (!current) return;
  // The upsert replaces every column, so each existing value is passed back.
  await upsertWorkspaceConnection({
    id: current.id,
    provider: current.provider,
    label: current.label,
    accountId: current.accountId,
    accountLabel: current.accountLabel,
    status: current.status,
    scopes: current.scopes,
    allowedApps: current.allowedApps,
    allowedUsers: current.allowedUsers,
    allowedUserGroups: current.allowedUserGroups ?? [],
    credentialRefs: current.credentialRefs,
    lastCheckedAt: current.lastCheckedAt ?? null,
    lastError: current.lastError ?? null,
    config: { ...current.config, ...patch },
  });
}

async function backfillOne(
  connection: Mail2GmailConnection,
  now: number,
): Promise<Mail2GmailConnection> {
  const config = record(connection.config);
  if (mailAccountAvatarUrl(config.avatarUrl) || !connection.id) {
    return connection;
  }
  if (connection.status !== "connected") return connection;
  // No granted scope can return a photo: nothing to ask Google, nothing to
  // remember. A reconnect with the profile scope changes this answer.
  if (!hasAnyScope(connection, PEOPLE_PHOTO_SCOPES)) return connection;
  const checkedAt = config.avatarCheckedAt;
  if (typeof checkedAt === "number" && now - checkedAt < RETRY_AFTER_MS) {
    return connection;
  }
  let patch: Record<string, unknown>;
  try {
    const avatarUrl = await readPhoto(connection);
    patch = avatarUrl ? { avatarUrl } : { avatarCheckedAt: now };
  } catch (error) {
    console.error("mail-2 account photo lookup failed", {
      account: connection.accountId,
      error: error instanceof Error ? error.message : String(error),
    });
    patch = { avatarCheckedAt: now };
  }
  const updated = { ...connection, config: { ...config, ...patch } };
  try {
    await persist(connection.id, patch);
  } catch (error) {
    console.error("mail-2 account photo was not stored", {
      account: connection.accountId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
  return updated;
}

/**
 * Fills a missing account photo from Google once, lazily, behind the first
 * connection-state read. A failed or empty lookup is stored with a timestamp
 * so it is retried at most once a day. Never throws: a photo is cosmetic.
 */
export async function backfillMailAccountAvatars(
  connections: Mail2GmailConnection[],
  now = Date.now(),
): Promise<Mail2GmailConnection[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<"late">((resolve) => {
    timer = setTimeout(() => resolve("late"), BACKFILL_DEADLINE_MS);
  });
  const results = await Promise.all(
    connections.map(async (connection) => {
      const work = backfillOne(connection, now).catch(() => connection);
      const first = await Promise.race([work, deadline]);
      return first === "late" ? connection : first;
    }),
  );
  clearTimeout(timer);
  return results;
}
