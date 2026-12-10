import { getDbExec, withDbExec } from "../db/client.js";
import { ensureTableExists } from "../db/ddl-guard.js";
import { defineStore } from "../db/store-registry.js";
import {
  deleteAppSecret,
  readAppSecret,
  readAppSecretUncached,
  writeAppSecret,
} from "../secrets/storage.js";
import { deleteSetting, getSetting, putSetting } from "../settings/store.js";
import { AN_USER_ID_HEADER } from "./an-studio-service-account.js";
import {
  BuilderAccountProvisioningError,
  provisionBuilderAccount,
  removeBuilderSpaceMember,
} from "./builder-browser.js";
import {
  BUILDER_CONTENT_WRITE_SCOPE,
  getBuilderOAuthSession,
} from "./builder-oauth.js";
import {
  getRequestContext,
  type AnStudioKey,
  type AnStudioOwner,
} from "./request-context.js";

export type { AnStudioKey, AnStudioOwner };

export const AN_STUDIO_SPACES_CREATE_SQL = `CREATE TABLE IF NOT EXISTS an_studio_spaces (
  account_id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL,
  created_at BIGINT NOT NULL
)`;

export const anStudioSpacesStore = defineStore({
  id: "an_studio_spaces",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        await ensureTableExists(
          "an_studio_spaces",
          AN_STUDIO_SPACES_CREATE_SQL,
        );
      },
    },
  ],
});

const INACTIVE_KEY_MESSAGE = "Invalid or inactive personal access token";
const PROVISIONING_RETRY_DELAY_MS = 2_000;

export type AnStudioAccountErrorCode =
  | "account_exists"
  | "account_unavailable"
  | "wrong_builder_account"
  | "account_linked"
  | "not_a_member"
  | "missing_builder_access"
  | "setup_failed";

export class AnStudioAccountError extends Error {
  constructor(
    readonly code: AnStudioAccountErrorCode,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "AnStudioAccountError";
  }
}

interface AnUser {
  id: string;
  name: string | null;
}

async function readAnUserRow(email: string) {
  const { rows } = await getDbExec().execute({
    sql: `SELECT id, name FROM "user" WHERE LOWER(email) = ? LIMIT 1`,
    args: [email],
  });
  return rows[0];
}

async function readAnUserId(email: string): Promise<string | undefined> {
  const row = await readAnUserRow(email);
  return typeof row?.id === "string" ? row.id : undefined;
}

async function readAnUser(email: string): Promise<AnUser> {
  const row = await readAnUserRow(email);
  if (!row || typeof row.id !== "string") {
    throw new AnStudioAccountError(
      "setup_failed",
      "Couldn't set up AN Studio. Try again.",
    );
  }
  return { id: row.id, name: typeof row.name === "string" ? row.name : null };
}

function accountIdFor(owner: AnStudioOwner, user: AnUser): string {
  return owner.orgId ?? `user:${user.id}`;
}

async function readSpaceId(accountId: string): Promise<string | null> {
  await anStudioSpacesStore.ready();
  const { rows } = await getDbExec().execute({
    sql: `SELECT space_id FROM an_studio_spaces WHERE account_id = ? LIMIT 1`,
    args: [accountId],
  });
  const spaceId = rows[0]?.space_id;
  if (spaceId === undefined) return null;
  if (typeof spaceId !== "string" || !spaceId) {
    throw new Error("an_studio_spaces.space_id is unreadable.");
  }
  return spaceId;
}

function keyName(spaceId: string): string {
  return `an-studio-key:${spaceId}`;
}

async function readStoredKey(
  email: string,
  spaceId: string,
  read: typeof readAppSecret,
): Promise<AnStudioKey | null> {
  const secret = await read({
    key: keyName(spaceId),
    scope: "user",
    scopeId: email,
  });
  if (!secret) return null;
  const stored = JSON.parse(secret.value) as {
    privateKey?: unknown;
    builderUserId?: unknown;
  };
  if (
    typeof stored.privateKey !== "string" ||
    typeof stored.builderUserId !== "string"
  ) {
    throw new Error("Stored AN Studio key is unreadable.");
  }
  return {
    privateKey: stored.privateKey,
    builderUserId: stored.builderUserId,
    spaceId,
  };
}

function memberLockKey(email: string): string {
  return `an-studio-key:${email}`;
}

async function withAdvisoryLock<T>(
  lockKey: string,
  work: () => Promise<T>,
): Promise<T> {
  const db = getDbExec();
  if (!db.transaction) {
    throw new Error("AN Studio keys require transaction support.");
  }
  return db.transaction((tx) =>
    withDbExec(tx, async () => {
      await tx.execute({
        sql: "SELECT pg_advisory_xact_lock(hashtextextended(?, 0::bigint))",
        args: [lockKey],
      });
      return work();
    }),
  );
}

async function requestStudioKey(
  email: string,
  user: AnUser,
  accountId: string,
  spaceId: string | null,
  builderAccessToken?: string,
) {
  const request = () =>
    provisionBuilderAccount({
      email,
      ...(user.name ? { name: user.name } : {}),
      studio: {
        agentNativeUserId: user.id,
        agentNativeOrgId: accountId,
        ...(spaceId ? { spaceId } : {}),
        ...(builderAccessToken ? { builderAccessToken } : {}),
      },
    });
  try {
    try {
      return await request();
    } catch (error) {
      if (
        !(error instanceof BuilderAccountProvisioningError) ||
        error.code !== "account_provisioning"
      ) {
        throw error;
      }
      await new Promise((resolve) =>
        setTimeout(resolve, PROVISIONING_RETRY_DELAY_MS),
      );
      return await request();
    }
  } catch (error) {
    const code =
      error instanceof BuilderAccountProvisioningError ? error.code : null;
    if (code === "account_exists") {
      throw new AnStudioAccountError(
        "account_exists",
        "This email already has a Builder account. Connect Builder to continue.",
        { cause: error },
      );
    }
    if (code === "invalid_builder_token" || code === "email_mismatch") {
      throw new AnStudioAccountError(
        "wrong_builder_account",
        `Sign in to Builder as ${email}.`,
        { cause: error },
      );
    }
    if (code === "account_linked") {
      throw new AnStudioAccountError(
        "account_linked",
        "This Builder account belongs to a different Agent-Native user.",
        { cause: error },
      );
    }
    if (code === "insufficient_scope") {
      throw new AnStudioAccountError(
        "missing_builder_access",
        "Allow Builder access to edit content and projects, then try again.",
        { cause: error },
      );
    }
    if (code === "account_disabled") {
      throw new AnStudioAccountError(
        "account_unavailable",
        "AN Studio isn't available for this account.",
        { cause: error },
      );
    }
    throw new AnStudioAccountError(
      "setup_failed",
      "Couldn't set up AN Studio. Try again.",
      { cause: error },
    );
  }
}

async function provisionAnStudioKey(
  email: string,
  user: AnUser,
  accountId: string,
  failingKey?: string,
  link?: { builderAccessToken: string; orgId: string | null },
): Promise<AnStudioKey> {
  const lockKey = (await readSpaceId(accountId))
    ? memberLockKey(email)
    : `an-studio-space:${accountId}`;
  return withAdvisoryLock(lockKey, async () => {
    if (link?.orgId) {
      const removed = await getSetting(anStudioRemovedKey(link.orgId, email), {
        bypassCache: true,
      });
      const { rows } = await getDbExec().execute({
        sql: `SELECT 1 FROM org_members
              WHERE org_id = ? AND LOWER(email) = ?
                AND federation_removal_pending_at IS NULL
                AND joined_at > ?
              LIMIT 1 FOR SHARE`,
        args: [
          link.orgId,
          email,
          typeof removed?.at === "number" ? removed.at : 0,
        ],
      });
      if (rows.length === 0) {
        throw new AnStudioAccountError(
          "not_a_member",
          "You're no longer a member of this workspace.",
        );
      }
    }
    const spaceId = await readSpaceId(accountId);
    if (spaceId) {
      const stored = await readStoredKey(email, spaceId, readAppSecretUncached);
      if (stored && stored.privateKey !== failingKey) return stored;
    }
    const credentials = await requestStudioKey(
      email,
      user,
      accountId,
      spaceId,
      link?.builderAccessToken,
    );
    const issuedSpaceId = credentials.publicKey;
    if (
      !issuedSpaceId ||
      !credentials.userId ||
      (spaceId && issuedSpaceId !== spaceId)
    ) {
      throw new AnStudioAccountError(
        "setup_failed",
        "Couldn't set up AN Studio. Try again.",
      );
    }
    if (!spaceId) {
      await getDbExec().execute({
        sql: `INSERT INTO an_studio_spaces (account_id, space_id, created_at) VALUES (?, ?, ?)`,
        args: [accountId, issuedSpaceId, Date.now()],
      });
    }
    await writeAppSecret({
      key: keyName(issuedSpaceId),
      value: JSON.stringify({
        privateKey: credentials.privateKey,
        builderUserId: credentials.userId,
      }),
      scope: "user",
      scopeId: email,
      description: "AN Studio Builder key",
    });
    return {
      privateKey: credentials.privateKey,
      builderUserId: credentials.userId,
      spaceId: issuedSpaceId,
    };
  }).catch(async (error: unknown) => {
    if (
      error instanceof AnStudioAccountError &&
      error.code === "account_exists"
    ) {
      await putSetting(anStudioLinkPendingKey(email), { at: Date.now() });
    }
    throw error;
  });
}

/**
 * The owner's Studio key for their organization's space, provisioned on first
 * use. The owner need not be signed in.
 */
export async function getAnStudioKey(
  owner: AnStudioOwner,
): Promise<{ key: AnStudioKey; anUserId: string }> {
  const email = owner.email.trim().toLowerCase();
  const user = await readAnUser(email);
  const accountId = accountIdFor(owner, user);
  const spaceId = await readSpaceId(accountId);
  const stored = spaceId
    ? await readStoredKey(email, spaceId, readAppSecret)
    : null;
  return {
    key:
      stored ??
      (await provisionOrLinkAnStudioKey(owner, email, user, accountId)),
    anUserId: user.id,
  };
}

async function provisionOrLinkAnStudioKey(
  owner: AnStudioOwner,
  email: string,
  user: AnUser,
  accountId: string,
): Promise<AnStudioKey> {
  try {
    return await provisionAnStudioKey(email, user, accountId);
  } catch (error) {
    if (
      !(error instanceof AnStudioAccountError) ||
      error.code !== "account_exists"
    ) {
      throw error;
    }
    const session = await getBuilderOAuthSession(
      email,
      owner.orgId,
      "builder:projects:write",
    );
    if (!session?.scopes.includes(BUILDER_CONTENT_WRITE_SCOPE)) throw error;
    let key: AnStudioKey;
    try {
      key = await linkAnStudioKey(owner, session.accessToken);
    } catch (linkError) {
      if (!(linkError instanceof AnStudioAccountError)) throw linkError;
      console.warn(
        `[an-studio] background link failed (${linkError.code}); showing connect card`,
      );
      throw error;
    }
    await deleteSetting(anStudioLinkPendingKey(email));
    return key;
  }
}

function anStudioRemovedKey(orgId: string, email: string): string {
  return `an-studio-removed:${orgId}:${email}`;
}

export function anStudioLinkPendingKey(email: string): string {
  return `an-studio-link:${email.trim().toLowerCase()}`;
}

/**
 * Links the owner's existing Builder account (proved by a Builder OAuth access
 * token) into their organization's Studio space and stores the key.
 */
export async function linkAnStudioKey(
  owner: AnStudioOwner,
  builderAccessToken: string,
): Promise<AnStudioKey> {
  const email = owner.email.trim().toLowerCase();
  const user = await readAnUser(email);
  return provisionAnStudioKey(
    email,
    user,
    accountIdFor(owner, user),
    undefined,
    { builderAccessToken, orgId: owner.orgId },
  );
}

/** Headers naming the AN user a Studio call is made for. */
export function anStudioRequestHeaders(): Record<string, string> {
  const studio = getRequestContext()?.anStudio;
  return studio ? { [AN_USER_ID_HEADER]: studio.anUserId } : {};
}

/**
 * `fetch` for Builder calls that may run with an owner's Studio key. When
 * Builder refuses that key as inactive, asks for a fresh key once and resends.
 */
export async function fetchWithAnStudioKey(
  input: URL | string,
  init: RequestInit = {},
): Promise<Response> {
  const response = await fetch(input, init);
  const studio = getRequestContext()?.anStudio;
  if (!studio || response.status !== 401) return response;
  const text = await response.clone().text();
  if (!text.includes(INACTIVE_KEY_MESSAGE)) return response;
  const email = studio.owner.email.trim().toLowerCase();
  const user = await readAnUser(email);
  studio.key = await provisionAnStudioKey(
    email,
    user,
    accountIdFor(studio.owner, user),
    studio.key.privateKey,
  );
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${studio.key.privateKey}`);
  return fetch(input, { ...init, headers });
}

/**
 * Offboarding: takes a departed member out of their organization's Studio
 * space and deletes their stored key. The workspace founder stays in the space.
 */
export async function removeAnStudioMember(
  owner: AnStudioOwner,
): Promise<void> {
  const email = owner.email.trim().toLowerCase();
  const orgId = owner.orgId;
  if (!orgId) return;
  await withAdvisoryLock(memberLockKey(email), async () => {
    await putSetting(anStudioRemovedKey(orgId, email), { at: Date.now() });
    const spaceId = await readSpaceId(orgId);
    if (!spaceId) return;
    try {
      await removeBuilderSpaceMember({
        email,
        spaceId,
        agentNativeUserId: await readAnUserId(email),
      });
    } catch (error) {
      const code =
        error instanceof BuilderAccountProvisioningError ? error.code : null;
      if (code !== "member_not_found" && code !== "owner_cannot_be_removed") {
        throw error;
      }
    }
    await deleteAppSecret({
      key: keyName(spaceId),
      scope: "user",
      scopeId: email,
    });
  });
}
