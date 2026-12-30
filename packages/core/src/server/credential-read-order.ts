import { requestScopedMap } from "../cache/index.js";
import { AGENT_PROVIDER_CATALOG } from "../client/agent-provider-catalog.js";
import { WORKSPACE_CONNECTION_PROVIDERS } from "../connections/catalog.js";
import { MANAGED_MCP_OAUTH_CLIENTS } from "../mcp-client/managed-oauth-clients.js";
import { canonicalSecretKey } from "../secrets/key-aliases.js";
import {
  getUserSettingEntry,
  mutateUserSetting,
} from "../settings/user-settings.js";
import { invalidateAgentEngineStatusCache } from "./agent-engine-status-cache.js";
import { BUILDER_CREDENTIAL_KEYS } from "./builder-credential-keys.js";
import { readOrgMemberRole } from "./personal-provider-key-policy.js";
import { getRequestContext } from "./request-context.js";

/** User setting `credential-choices:<orgId>`: `{ shared: string[] }`. */
export const CREDENTIAL_CHOICES_SETTING_PREFIX = "credential-choices:";

/** One choice covers a Builder.io connection's keys and its OAuth grant. */
export const BUILDER_CONNECTION_CHOICE = "builder";

export type CredentialChoice = "personal" | "shared";

/** The name a choice about `key` is stored under. */
export function credentialChoiceName(key: string): string {
  if ((BUILDER_CREDENTIAL_KEYS as readonly string[]).includes(key)) {
    return BUILDER_CONNECTION_CHOICE;
  }
  return canonicalSecretKey(key);
}

let connectorGroups: Map<string, ReadonlySet<string>> | undefined;

function buildConnectorGroups(): Map<string, ReadonlySet<string>> {
  const groups = new Map<string, ReadonlySet<string>>();
  const join = (keys: readonly (string | undefined)[]) => {
    const merged = new Set<string>();
    for (const key of keys) {
      if (!key) continue;
      const name = credentialChoiceName(key);
      for (const member of groups.get(name) ?? [name]) merged.add(member);
    }
    for (const name of merged) groups.set(name, merged);
  };
  for (const option of AGENT_PROVIDER_CATALOG) {
    join([option.key, option.endpointKey]);
  }
  for (const provider of WORKSPACE_CONNECTION_PROVIDERS) {
    join(provider.credentialKeys.map((entry) => entry.key));
  }
  for (const client of MANAGED_MCP_OAUTH_CLIENTS) {
    join(client.credentialPairs.flat());
  }
  return groups;
}

/**
 * Names whose choice moves with `key`'s: every credential of the connector
 * `key` belongs to, since those only work together. Stored choices keep their
 * own names, so a connector that gains or loses a key keeps its choice.
 */
export function credentialChoiceGroup(key: string): readonly string[] {
  connectorGroups ??= buildConnectorGroups();
  const name = credentialChoiceName(key);
  const group = connectorGroups.get(name);
  return group ? [...group] : [name];
}

/** True when `choices` hold the organization's credential for `key`. */
export function choosesSharedCredential(
  choices: ReadonlySet<string>,
  key: string,
): boolean {
  return credentialChoiceGroup(key).some((name) => choices.has(name));
}

function choicesSettingKey(orgId: string): string {
  return `${CREDENTIAL_CHOICES_SETTING_PREFIX}${orgId}`;
}

function sharedNames(value: unknown, orgId: string): string[] {
  const shared = (value as { shared?: unknown } | null)?.shared;
  if (
    Array.isArray(shared) &&
    shared.every((name): name is string => typeof name === "string")
  ) {
    return shared;
  }
  throw new Error(
    `User setting ${choicesSettingKey(orgId)} is not { shared: string[] }.`,
  );
}

const requestCache = requestScopedMap<Promise<Set<string>>>();

function forgetRequestAnswer(email: string, orgId: string): void {
  requestCache()?.delete(`${email}\u0000${orgId}`);
}

function isMissingOrgMembersTable(error: unknown): boolean {
  const candidate = error as { code?: unknown; message?: unknown } | null;
  if (candidate?.code === "42P01") return true;
  return /relation ["']?org_members["']? does not exist/i.test(
    String(candidate?.message ?? error),
  );
}

async function listPersonalCredentialNames(email: string): Promise<string[]> {
  const [{ listAppSecretSummaries }, { listSettingsByPrefix }, builderOAuth] =
    await Promise.all([
      import("../secrets/storage.js"),
      import("../settings/store.js"),
      import("./builder-oauth.js"),
    ]);
  const legacyPrefix = `u:${email}:credential:`;
  const [userRows, soloRows, legacyRows, builderGrant] = await Promise.all([
    listAppSecretSummaries("user", email),
    listAppSecretSummaries("workspace", `solo:${email}`),
    listSettingsByPrefix(legacyPrefix),
    builderOAuth.hasStoredBuilderOAuthGrant(email, "user"),
  ]);
  const names = new Set<string>();
  for (const row of [...userRows, ...soloRows]) {
    names.add(credentialChoiceName(row.key));
  }
  for (const row of legacyRows) {
    names.add(credentialChoiceName(row.key.slice(legacyPrefix.length)));
  }
  if (builderGrant) names.add(BUILDER_CONNECTION_CHOICE);
  return [...names].sort();
}

async function firstReadChoices(
  email: string,
  orgId: string,
): Promise<string[]> {
  let role: string | null;
  try {
    role = await readOrgMemberRole(orgId, email);
  } catch (error) {
    if (!isMissingOrgMembersTable(error)) throw error;
    role = null;
  }
  return role === "owner" || role === "admin"
    ? listPersonalCredentialNames(email)
    : [];
}

async function seedChoices(email: string, orgId: string): Promise<Set<string>> {
  const seeded = await firstReadChoices(email, orgId);
  const stored = await mutateUserSetting(
    email,
    choicesSettingKey(orgId),
    (current) => current ?? { shared: seeded },
  );
  return new Set(sharedNames(stored, orgId));
}

async function readChoices(email: string, orgId: string): Promise<Set<string>> {
  const entry = await getUserSettingEntry(email, choicesSettingKey(orgId));
  if (entry.found) return new Set(sharedNames(entry.value, orgId));
  if (getRequestContext()?.a2aIdentityAssurance === "org-member") {
    return new Set(await firstReadChoices(email, orgId));
  }
  return seedChoices(email, orgId);
}

/**
 * Names `email` chose the organization's credential for in `orgId`; their own
 * credential is then the fallback. The first read records the choices: an
 * owner or admin, who ran on the organization's credentials first, gets every
 * credential they hold personally, anyone else none. A delegated request
 * gets that same answer without recording it. Throws when the choices cannot be read.
 */
export async function readSharedCredentialChoices(
  orgId: string,
  email: string,
): Promise<Set<string>> {
  const member = email.trim().toLowerCase();
  const cache = requestCache();
  const cacheKey = `${member}\u0000${orgId}`;
  const cached = cache?.get(cacheKey);
  if (cached) return cached;
  const pending = readChoices(member, orgId);
  if (cache) {
    cache.set(cacheKey, pending);
    // A failed read must be retried, not remembered.
    pending.catch(() => {
      if (cache.get(cacheKey) === pending) cache.delete(cacheKey);
    });
  }
  return pending;
}

/** True when `email` chose `orgId`'s credential over their own for `key`. */
export async function readsSharedCredentialFirst(
  key: string,
  orgId: string | null | undefined,
  email: string,
): Promise<boolean> {
  const org = orgId?.trim();
  const member = email.trim().toLowerCase();
  if (!org || !member) return false;
  const choices = await readSharedCredentialChoices(org, member);
  return choosesSharedCredential(choices, key);
}

/** Record which credential `email` runs on for `key` in `orgId`. */
export async function writeCredentialChoice(input: {
  email: string;
  orgId: string;
  key: string;
  use: CredentialChoice;
}): Promise<void> {
  const email = input.email.trim().toLowerCase();
  const orgId = input.orgId.trim();
  const names = credentialChoiceGroup(input.key);
  try {
    await readChoices(email, orgId);
    await mutateUserSetting(email, choicesSettingKey(orgId), (current) => {
      const shared = new Set(sharedNames(current, orgId));
      for (const name of names) {
        if (input.use === "shared") shared.add(name);
        else shared.delete(name);
      }
      return { shared: [...shared].sort() };
    });
  } finally {
    forgetRequestAnswer(email, orgId);
    invalidateAgentEngineStatusCache();
  }
}

/** The caller's own rows: their `user` row and pre-organization `solo:` row. */
export function isPersonalCredentialScope(ref: {
  scope: string;
  scopeId: string;
}): boolean {
  return ref.scope === "user" || ref.scopeId.startsWith("solo:");
}

/**
 * `refs` in read order for `key`: unchanged, or the organization's rows ahead
 * of the caller's own when they chose the organization's. Reads the choices
 * only when `refs` hold both kinds.
 */
export async function orderCredentialScopes<
  T extends { scope: string; scopeId: string },
>(
  refs: readonly T[],
  key: string,
  orgId: string | null | undefined,
  email: string,
): Promise<T[]> {
  const personal = refs.filter(isPersonalCredentialScope);
  const shared = refs.filter((ref) => !isPersonalCredentialScope(ref));
  if (personal.length === 0 || shared.length === 0) return [...refs];
  return (await readsSharedCredentialFirst(key, orgId, email))
    ? [...shared, ...personal]
    : [...refs];
}
