/**
 * Resolvers for credentials stored under more than one key name. The names,
 * and why they exist, are in `secrets/key-aliases.ts`.
 */

import { recordCredentialFallback } from "../credentials/fallback-telemetry.js";
import { AppSecretDecryptionError } from "../secrets/errors.js";
import { GEMINI_API_KEY, secretKeyNames } from "../secrets/key-aliases.js";
import {
  assertCredentialStoreReadable,
  prefetchSecrets,
  readDeployCredentialEnv,
  resolveSecret,
  resolveSecretDetailed,
  type ResolvedSecretDetail,
} from "./credential-provider.js";

export {
  GEMINI_API_KEY,
  LEGACY_GEMINI_API_KEY,
  canonicalSecretKey,
  secretKeyNames,
} from "../secrets/key-aliases.js";

export interface ResolvedAliasedSecret extends ResolvedSecretDetail {
  /** The stored name that answered. Absent when nothing did. */
  key?: string;
}

/**
 * Lower answers first. Mirrors `resolveSecretDetailed`'s own walk (personal,
 * organization, organization workspace, solo workspace, deploy env, then a
 * personal run's org fallback) so a personal row under either name still
 * beats a shared row under the other, unless the caller chose the shared one.
 */
function precedence(detail: ResolvedSecretDetail): number {
  // A personal run reads its org's rows only after the deploy env, so a
  // deployment key under one name beats the org's key under the other. Among
  // those rows the org still beats its workspace, as it does in any other run.
  if (detail.personalRunOrgFallback) return detail.source === "org" ? 6 : 7;
  if (detail.afterSharedChoice) return 3;
  switch (detail.source) {
    case "user":
      return 0;
    case "org":
      return 1;
    case "workspace":
      return detail.scopeId?.startsWith("solo:") ? 4 : 2;
    case "env":
      return 5;
    default:
      return 8;
  }
}

function isLowerPriorityAliasFailure(
  failed: { name: string; detail: ResolvedSecretDetail },
  best: { name: string; detail: ResolvedSecretDetail },
  names: readonly string[],
): boolean {
  if (failed.detail.afterSharedChoice) {
    const rank = precedence(best.detail) - precedence(failed.detail);
    return rank < 0 || (rank === 0 && best.name === names[0]);
  }
  if (
    failed.name === names[0] ||
    best.name !== names[0] ||
    best.detail.source !== "org" ||
    !(failed.detail.cause instanceof AppSecretDecryptionError)
  ) {
    return false;
  }
  return (
    failed.detail.cause.scope === "workspace" ||
    (failed.detail.cause.scope === "org" &&
      failed.detail.cause.scopeId === best.detail.scopeId)
  );
}

/**
 * `resolveSecretDetailed` across every name of the credential. The best
 * scope wins regardless of name; at the same scope the canonical name wins.
 */
export async function resolveSecretWithAliasesDetailed(
  key: string,
  options: { skipUserScope?: boolean } = {},
): Promise<ResolvedAliasedSecret> {
  const names = secretKeyNames(key);
  if (names.length === 1) {
    const detail = await resolveSecretDetailed(key, options);
    return detail.value ? { ...detail, key } : detail;
  }
  await prefetchSecrets(names);
  const details: { name: string; detail: ResolvedSecretDetail }[] = [];
  for (const name of names) {
    const detail = await resolveSecretDetailed(name, options);
    details.push({ name, detail });
    if (detail.value && precedence(detail) === 0) break;
  }
  let best: (typeof details)[number] | undefined;
  for (const entry of details) {
    if (!entry.detail.value) continue;
    if (!best || precedence(entry.detail) < precedence(best.detail)) {
      best = entry;
    }
  }
  const failedLookups = details.filter(({ detail }) => detail.lookupFailed);
  const unresolvedFailures = best
    ? failedLookups.filter(
        (entry) => !isLowerPriorityAliasFailure(entry, best, names),
      )
    : failedLookups;
  const lookupFailed = unresolvedFailures.length > 0;
  const cause = unresolvedFailures[0]?.detail.cause;
  if (!best) {
    return { value: null, lookupFailed, ...(lookupFailed ? { cause } : {}) };
  }
  const canonicalName = names[0];
  if (canonicalName && best.name !== canonicalName) {
    recordCredentialFallback("gemini-key-alias", {
      name: canonicalName,
      answeredBy: best.name,
    });
  }
  return {
    ...best.detail,
    key: best.name,
    lookupFailed,
    ...(lookupFailed ? { cause } : {}),
  };
}

/**
 * `resolveSecret` across every name of the credential: the value, or null
 * when no name has one. Throws `CredentialStoreUnavailableError` when the
 * store could not be read, exactly like `resolveSecret`.
 */
export async function resolveSecretWithAliases(
  key: string,
): Promise<string | null> {
  if (secretKeyNames(key).length === 1) return resolveSecret(key);
  const resolved = await resolveSecretWithAliasesDetailed(key);
  if (resolved.lookupFailed) assertCredentialStoreReadable(resolved);
  if (resolved.value) return resolved.value;
  assertCredentialStoreReadable(resolved);
  return null;
}

/** The Gemini key under either name, or null. Throws when the store is unreadable. */
export function resolveGeminiApiKey(): Promise<string | null> {
  return resolveSecretWithAliases(GEMINI_API_KEY);
}

/** {@link resolveGeminiApiKey} with the source and the name that answered. */
export function resolveGeminiApiKeyDetailed(options?: {
  skipUserScope?: boolean;
}): Promise<ResolvedAliasedSecret> {
  return resolveSecretWithAliasesDetailed(GEMINI_API_KEY, options);
}

/** `readDeployCredentialEnv` across both Gemini names, canonical first. */
export function readGeminiDeployCredentialEnv(): string | undefined {
  for (const name of secretKeyNames(GEMINI_API_KEY)) {
    const value = readDeployCredentialEnv(name);
    if (!value) continue;
    if (name !== GEMINI_API_KEY) {
      recordCredentialFallback("gemini-key-alias", {
        name: GEMINI_API_KEY,
        answeredBy: name,
      });
    }
    return value;
  }
  return undefined;
}
