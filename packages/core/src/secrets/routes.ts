/**
 * H3 event handlers for the framework secrets registry.
 *
 * Mounted under `/_agent-native/secrets/*` by `core-routes-plugin`.
 *
 * NEVER return a secret's plain-text value from any of these handlers.
 */

import {
  defineEventHandler,
  getMethod,
  getQuery,
  setResponseStatus,
  type H3Event,
} from "h3";

import { isPersonalCredentialScope } from "../server/credential-read-order.js";
import { readBody } from "../server/h3-helpers.js";
import { isLoopbackHost } from "../server/origin-allowlist.js";
import { runWithRequestContext } from "../server/request-context.js";
import type { ResolvedAliasedSecret } from "../server/secret-key-aliases.js";
import {
  SessionResolutionUnavailableError,
  sessionResolutionFailure,
} from "../server/session-resolution-errors.js";
import { ForbiddenError } from "../sharing/errors.js";
import {
  AppSecretDecryptionError,
  type CredentialMethod,
  type CredentialSecretScope,
} from "./errors.js";

async function getSecretOrgContext(event: H3Event) {
  const org = await import("../org/context.js");
  try {
    const context = await org.getOrgContext(event);
    if (org.hasForbiddenOrgScope(event)) throw new ForbiddenError();
    if (org.hasOrgScopeResolutionUnavailable(event))
      throw (
        org.getOrgScopeResolutionError(event) ??
        new SessionResolutionUnavailableError()
      );
    return context;
  } catch (cause) {
    throw sessionResolutionFailure(cause);
  }
}

async function canMutateWorkspaceScope(
  event: H3Event,
  scopeId: string,
): Promise<boolean> {
  if (scopeId.startsWith("solo:")) return true;
  const ctx = await getSecretOrgContext(event);
  if (!ctx.orgId || ctx.orgId !== scopeId) return false;
  return ctx.role === "owner" || ctx.role === "admin";
}

/**
 * Whether the caller may see and manage workspace- and org-scoped rows. A
 * solo caller owns its own `solo:` workspace; in an org only owners and admins
 * do, matching `listApiKeys`.
 */
async function callerManagesSharedSecrets(event: H3Event): Promise<boolean> {
  const ctx = await getSecretOrgContext(event);
  return !ctx.orgId || ctx.role === "owner" || ctx.role === "admin";
}

/**
 * Org-scoped secrets (`scope: "org"`) live alongside `workspace` scope but
 * are stricter: they always require an active org and an owner/admin role.
 * No solo fallback — if the caller has no org, an org-scoped write makes no
 * sense and we refuse rather than write to an ambiguous row.
 */
async function canMutateOrgScope(
  event: H3Event,
  scopeId: string,
): Promise<boolean> {
  const ctx = await getSecretOrgContext(event);
  if (!ctx?.orgId || ctx.orgId !== scopeId) return false;
  return ctx.role === "owner" || ctx.role === "admin";
}
import { listOAuthAccountsByOwner } from "../oauth-tokens/store.js";
import {
  isPersonalProviderKeyUseRestricted,
  isPersonalProviderPolicyKey,
  PERSONAL_PROVIDER_KEYS_RESTRICTED_ERROR_CODE,
  resolvePersonalProviderKeySaveDenial,
} from "../server/personal-provider-key-policy.js";
import { canonicalSecretKey, secretKeyNames } from "./key-aliases.js";
import {
  isManagedDeleteAllowed,
  managedDeleteRefusal,
  resolveSecretManagedBy,
} from "./managed-keys.js";
import {
  listRequiredSecrets,
  getRequiredSecret,
  type RegisteredSecret,
  type SecretManagedBy,
  type SecretScope,
  type SecretUsage,
} from "./register.js";
import {
  writeAppSecret,
  updateAppSecretUrlAllowlist,
  deleteAppSecret,
  last4,
  listAppSecretSummaries,
  listAppSecretsForScope,
  readAppSecretMeta,
  type SecretMeta,
} from "./storage.js";
import {
  registeredUrlAllowlist,
  validateUrlAllowlist,
} from "./substitution.js";
import { describeSecretUsage } from "./usage.js";
import { isVaultManagedSecret } from "./vault-managed.js";

export type SecretSource = "personal" | "workspace" | "vault";

export const SECRET_REJECTED_ERROR_CODE = "secret_rejected";
export const SECRET_VALIDATION_UNAVAILABLE_ERROR_CODE =
  "secret_validation_unavailable";

function secretSource(
  scope: SecretScope,
  meta: Pick<SecretMeta, "description" | "createdBy"> | null | undefined,
): SecretSource {
  if (scope === "user") return "personal";
  return isVaultManagedSecret(meta) ? "vault" : "workspace";
}

const NOT_RESOLVED: ResolvedAliasedSecret = {
  value: null,
  lookupFailed: false,
};

async function asRequestUser<T>(
  event: H3Event,
  fn: () => Promise<T>,
  anonymous: T,
): Promise<T> {
  const { getSession } = await import("../server/auth.js");
  const session = await getSession(event);
  if (!session?.email) return anonymous;
  const ctx = await getSecretOrgContext(event);
  return runWithRequestContext(
    { userEmail: session.email, orgId: ctx?.orgId ?? undefined },
    fn,
  );
}

export interface SecretStatusPayload {
  key: string;
  label: string;
  description?: string;
  docsUrl?: string;
  scope: SecretScope;
  kind: "api-key" | "oauth";
  required: boolean;
  /**
   * "set" = value present; "unset" = not configured; "invalid" = the
   * provider rejected the value in effect (see `rejectedAt`); "unknown" = the
   * credential store could not be read; "unreadable" = a value is saved
   * but this deployment can't decrypt it.
   */
  status: "set" | "unset" | "invalid" | "unknown" | "unreadable";
  /** How the credential authenticates, when its provider says. */
  method?: CredentialMethod;
  /** Whose value is in effect: the caller's own, or the organization's. */
  secretScope?: CredentialSecretScope;
  /**
   * When the provider last rejected the value in effect (ms). Stays until a
   * call with it succeeds or the value is replaced. Metadata such as `last4`
   * is still reported so the row can offer Replace.
   */
  rejectedAt?: number;
  effectiveScope?: SecretScope;
  /** Where the effective value comes from — only when status is "set" or "invalid". */
  source?: SecretSource;
  managedHere?: boolean;
  overrides?: Exclude<SecretSource, "personal">;
  overriddenScope?: Exclude<SecretScope, "user">;
  /** The value `overrides` names is the active organization's own, so `set-credential-choice` can switch to it. */
  orgChoosable?: true;
  /**
   * The caller saved their own value, but the organization's answers instead:
   * by their choice (`set-credential-choice` switches back), or because the
   * organization restricts personal provider keys.
   */
  personalUnused?: "choice" | "policy";
  /** Last 4 chars — for api-key kind when status is "set" or "invalid". */
  last4?: string;
  /** Timestamp (ms) of the last write — when status is "set" or "invalid". */
  updatedAt?: number;
  oauthProvider?: string;
  oauthConnectUrl?: string;
  error?: string;
  /** What uses the key, per app and feature. Empty when nothing is known to. */
  usedFor: SecretUsage[];
  /** Present when another Settings surface owns this key. */
  managedBy?: SecretManagedBy;
}

function redactSecretFromMessage(message: string, secretValue: string): string {
  if (!message || !secretValue) return message;
  return message.split(secretValue).join("[redacted]");
}

async function hasOAuthSecretForEvent(
  event: H3Event,
  secret: RegisteredSecret,
): Promise<boolean> {
  if (!secret.oauthProvider) return false;
  const { getSession } = await import("../server/auth.js");
  const session = await getSession(event);
  if (!session?.email) return false;
  const accounts = await listOAuthAccountsByOwner(
    secret.oauthProvider,
    session.email,
  );
  return accounts.length > 0;
}

async function resolveScopeId(
  event: H3Event,
  scope: SecretScope,
): Promise<{ scopeId: string | null; reason?: string }> {
  const { getSession } = await import("../server/auth.js");
  if (scope === "user") {
    const session = await getSession(event);
    if (!session?.email) {
      return { scopeId: null, reason: "Authentication required" };
    }
    return { scopeId: session.email };
  }
  if (scope === "org") {
    const ctx = await getSecretOrgContext(event);
    if (ctx?.orgId) return { scopeId: ctx.orgId };
    return { scopeId: null, reason: "No active organization" };
  }
  const ctx = await getSecretOrgContext(event);
  if (ctx?.orgId) return { scopeId: ctx.orgId };
  const session = await getSession(event);
  if (session?.email) return { scopeId: `solo:${session.email}` };
  return { scopeId: null, reason: "No workspace or session context" };
}

export function createListSecretsHandler() {
  return defineEventHandler(async (event: H3Event) => {
    const [
      { prefetchSecrets, readProviderCredentialRejections },
      { resolveSecretWithAliasesDetailed },
    ] = await Promise.all([
      import("../server/credential-provider.js"),
      import("../server/secret-key-aliases.js"),
    ]);
    if (getMethod(event) !== "GET") {
      setResponseStatus(event, 405);
      return { error: "Method not allowed" };
    }

    const { credentialMethodForKey } = await import("../provider-api/index.js");
    const methodForKey = (key: string) => {
      const method = credentialMethodForKey(key);
      return method ? { method } : {};
    };
    const secrets = listRequiredSecrets();
    const apiKeys = secrets
      .filter((secret) => secret.kind !== "oauth")
      .map((secret) => secret.key);
    const resolved = await asRequestUser(
      event,
      async () => {
        await prefetchSecrets(apiKeys.flatMap((key) => secretKeyNames(key)));
        return new Map(
          await Promise.all(
            apiKeys.map(
              async (key) =>
                [key, await resolveSecretWithAliasesDetailed(key)] as const,
            ),
          ),
        );
      },
      new Map<string, ResolvedAliasedSecret>(),
    );
    // null means the markers couldn't be read: the keys report "unknown"
    // rather than "set", since nobody knows whether they still work.
    let rejections: Awaited<
      ReturnType<typeof readProviderCredentialRejections>
    > | null;
    try {
      rejections = await readProviderCredentialRejections(
        [...resolved].flatMap(([key, detail]) =>
          detail.value && detail.source && detail.source !== "env"
            ? [{ key, value: detail.value }]
            : [],
        ),
      );
    } catch (error) {
      console.warn("[secrets] could not read provider rejection markers", {
        error: error instanceof Error ? error.message : String(error),
      });
      rejections = null;
    }
    const payload: SecretStatusPayload[] = [];
    // Solo rows are read after the org's whatever the choice, so only `user`
    // rows can be chosen over it.
    let personalNames: Promise<Set<string>> | undefined;
    const savedPersonally = async (key: string, email: string) => {
      personalNames ??= listAppSecretSummaries("user", email).then(
        (rows) => new Set(rows.map((row) => canonicalSecretKey(row.key))),
      );
      return (await personalNames).has(canonicalSecretKey(key));
    };
    let sharedScopeAccess: Promise<boolean> | undefined;
    const canManageSharedScope = () =>
      (sharedScopeAccess ??= callerManagesSharedSecrets(event));

    for (const secret of secrets) {
      const base: SecretStatusPayload = {
        key: secret.key,
        label: secret.label,
        description: secret.description,
        docsUrl: secret.docsUrl,
        scope: secret.scope,
        kind: secret.kind,
        required: !!secret.required,
        status: "unset",
        usedFor: describeSecretUsage(secret.key),
        ...(secret.kind === "oauth"
          ? { method: "oauth" as const }
          : methodForKey(secret.key)),
        ...(secret.managedBy ? { managedBy: secret.managedBy } : {}),
      };

      if (secret.kind === "oauth") {
        base.oauthProvider = secret.oauthProvider;
        base.oauthConnectUrl = secret.oauthConnectUrl;
        if (secret.oauthProvider) {
          try {
            const has = await hasOAuthSecretForEvent(event, secret);
            base.status = has ? "set" : "unset";
          } catch {
            base.status = "unset";
          }
        }
        payload.push(base);
        continue;
      }

      const { scopeId } = await resolveScopeId(event, secret.scope);
      const effective = resolved.get(secret.key) ?? NOT_RESOLVED;
      if (!effective.value) {
        if (effective.cause instanceof AppSecretDecryptionError) {
          base.status = "unreadable";
          base.error = effective.cause.message;
        } else if (effective.lookupFailed) {
          base.status = "unknown";
          base.error = "Could not read the credential store";
        }
        payload.push(base);
        continue;
      }
      if (
        !effective.source ||
        effective.source === "env" ||
        !effective.scopeId
      ) {
        if (effective.lookupFailed) {
          base.status = "unknown";
          base.error = "Could not read the credential store";
        }
        payload.push(base);
        continue;
      }
      const rejection = rejections?.get(secret.key);
      if (!rejections) {
        base.status = "unknown";
        base.error = "Could not check whether the provider rejected this key";
      } else if (rejection) {
        base.status = "invalid";
        base.error = "The provider rejected this key";
        base.rejectedAt = rejection.at;
      } else {
        base.status = "set";
      }
      const hit = {
        key: effective.key ?? secret.key,
        scope: effective.source,
        scopeId: effective.scopeId,
      };
      base.effectiveScope = hit.scope;
      base.secretScope = isPersonalCredentialScope(hit) ? "user" : "org";
      const meta = await readAppSecretMeta(hit);
      base.source = secretSource(hit.scope, meta);
      if (
        secret.scope === "user" &&
        scopeId &&
        !isPersonalCredentialScope(hit)
      ) {
        const ctx = await getSecretOrgContext(event);
        if (ctx.orgId && (await savedPersonally(secret.key, scopeId))) {
          const restricted =
            isPersonalProviderPolicyKey(secret.key) &&
            (await isPersonalProviderKeyUseRestricted({
              email: scopeId,
              orgId: ctx.orgId,
              role: ctx.role,
            }));
          base.personalUnused = restricted ? "policy" : "choice";
        }
      }
      // Members see that a shared key is set, never its fingerprint, and
      // cannot rotate or delete it.
      if (hit.scope !== "user" && !(await canManageSharedScope())) {
        base.managedHere = false;
        payload.push(base);
        continue;
      }
      base.last4 = meta?.last4 || last4(effective.value);
      base.updatedAt = meta?.updatedAt;
      base.managedHere = hit.scope === secret.scope && hit.scopeId === scopeId;
      if (base.managedHere && secret.scope === "user") {
        const shared = await asRequestUser(
          event,
          () =>
            resolveSecretWithAliasesDetailed(secret.key, {
              skipUserScope: true,
            }),
          NOT_RESOLVED,
        );
        if (shared.value && shared.source && shared.source !== "env") {
          if (shared.source === "org" || shared.source === "workspace") {
            base.overriddenScope = shared.source;
            const ctx = await getSecretOrgContext(event);
            if (ctx.orgId && shared.scopeId === ctx.orgId) {
              base.orgChoosable = true;
            }
          }
          const sharedMeta = shared.scopeId
            ? await readAppSecretMeta({
                key: shared.key ?? secret.key,
                scope: shared.source,
                scopeId: shared.scopeId,
              })
            : null;
          const sharedSource = secretSource(shared.source, sharedMeta);
          base.overrides = sharedSource === "vault" ? "vault" : "workspace";
        }
      }
      payload.push(base);
    }

    return payload;
  });
}

export function createWriteSecretHandler() {
  return defineEventHandler(async (event: H3Event) => {
    const method = getMethod(event);
    const key = extractKeyFromEvent(event);

    if (!key) {
      setResponseStatus(event, 400);
      return { error: "Secret key required" };
    }

    const secret = getRequiredSecret(key);
    if (!secret) {
      setResponseStatus(event, 404);
      return { error: `Secret "${key}" is not registered` };
    }

    if (method === "POST" || method === "PUT") {
      return handleWrite(event, secret);
    }
    if (method === "DELETE") {
      return handleDelete(event, secret);
    }
    setResponseStatus(event, 405);
    return { error: "Method not allowed" };
  });
}

async function handleWrite(event: H3Event, secret: RegisteredSecret) {
  if (secret.kind === "oauth") {
    setResponseStatus(event, 400);
    return {
      error: `"${secret.key}" is an OAuth-kind secret — connect via ${secret.oauthConnectUrl ?? "the OAuth flow"} instead`,
    };
  }
  const body = (await readBody(event).catch(() => ({}))) as {
    value?: unknown;
    urlAllowlist?: unknown;
  };

  const value = typeof body.value === "string" ? body.value.trim() : "";
  if (!value) {
    setResponseStatus(event, 400);
    return { error: "value is required" };
  }

  let urlAllowlist: string | undefined;
  if (body.urlAllowlist !== undefined) {
    const normalized = normalizeUrlAllowlist(
      body.urlAllowlist,
      registeredUrlAllowlist(secret.key),
    );
    if (normalized.ok === false) {
      setResponseStatus(event, 400);
      return { error: normalized.error };
    }
    urlAllowlist = JSON.stringify(normalized.origins);
  }

  const { scopeId, reason } = await resolveScopeId(event, secret.scope);
  if (!scopeId) {
    setResponseStatus(event, 401);
    return { error: reason ?? "Unable to resolve scope" };
  }

  if (
    secret.scope === "workspace" &&
    !(await canMutateWorkspaceScope(event, scopeId))
  ) {
    setResponseStatus(event, 403);
    return {
      error:
        "Only organization owners and admins can set workspace-scoped secrets",
    };
  }
  if (secret.scope === "org" && !(await canMutateOrgScope(event, scopeId))) {
    setResponseStatus(event, 403);
    return {
      error: "Only organization owners and admins can set org-scoped secrets",
    };
  }
  if (secret.scope === "user") {
    const denial = await resolvePersonalProviderKeySaveDenial(
      event,
      scopeId,
      secret.key,
    );
    if (denial) {
      setResponseStatus(event, 403);
      return {
        error: denial,
        errorCode: PERSONAL_PROVIDER_KEYS_RESTRICTED_ERROR_CODE,
      };
    }
  }

  if (secret.validator) {
    try {
      const result = await secret.validator(value);
      const ok = typeof result === "boolean" ? result : result?.ok === true;
      if (!ok) {
        const retryable =
          typeof result === "object" && result?.retryable === true;
        setResponseStatus(event, retryable ? 503 : 400);
        const err =
          typeof result === "object" && result && result.error
            ? String(result.error)
            : "Validator rejected the value";
        return {
          error: redactSecretFromMessage(err, value),
          errorCode: retryable
            ? SECRET_VALIDATION_UNAVAILABLE_ERROR_CODE
            : SECRET_REJECTED_ERROR_CODE,
          ...(result !== null &&
          typeof result === "object" &&
          typeof result.validationCode === "string"
            ? { validationCode: result.validationCode }
            : {}),
          retryable,
        };
      }
    } catch (err) {
      // A validator that cannot reach its provider (network, timeout) has
      // not judged the value; answering 400 told users a good key was bad.
      setResponseStatus(event, 503);
      const message =
        err instanceof Error
          ? `Could not verify the value right now: ${err.message}`
          : "Could not verify the value right now";
      return {
        error: redactSecretFromMessage(message, value),
        errorCode: SECRET_VALIDATION_UNAVAILABLE_ERROR_CODE,
        retryable: true,
      };
    }
  }

  try {
    await writeAppSecret({
      key: secret.key,
      value,
      scope: secret.scope,
      scopeId,
      ...(urlAllowlist === undefined ? {} : { urlAllowlist }),
    });
  } catch (err) {
    setResponseStatus(event, 500);
    const message =
      err instanceof Error
        ? `Failed to save secret: ${err.message}`
        : "Failed to save secret";
    return {
      error: redactSecretFromMessage(message, value),
    };
  }

  return { ok: true, status: "set" };
}

async function handleDelete(event: H3Event, secret: RegisteredSecret) {
  if (secret.kind === "oauth") {
    setResponseStatus(event, 400);
    return {
      error: `"${secret.key}" is an OAuth-kind secret — disconnect via the OAuth flow instead`,
    };
  }
  const refusal = refuseManagedDelete(event, secret.key);
  if (refusal) return refusal;
  const { scopeId, reason } = await resolveScopeId(event, secret.scope);
  if (!scopeId) {
    setResponseStatus(event, 401);
    return { error: reason ?? "Unable to resolve scope" };
  }
  if (
    secret.scope === "workspace" &&
    !(await canMutateWorkspaceScope(event, scopeId))
  ) {
    setResponseStatus(event, 403);
    return {
      error:
        "Only organization owners and admins can delete workspace-scoped secrets",
    };
  }
  if (secret.scope === "org" && !(await canMutateOrgScope(event, scopeId))) {
    setResponseStatus(event, 403);
    return {
      error:
        "Only organization owners and admins can delete org-scoped secrets",
    };
  }
  // Removing a key removes it under every name it is stored as, or a row saved
  // under an older name would keep the credential working after "Remove".
  const removals = await Promise.all(
    secretKeyNames(secret.key).map((key) =>
      deleteAppSecret({ key, scope: secret.scope, scopeId }),
    ),
  );
  return { ok: true, removed: removals.some(Boolean) };
}

/**
 * A managed key is removed from its owner surface, which names itself with
 * `?managedBy=<id>`. Returns the 409 body to send, or null to continue.
 */
function refuseManagedDelete(event: H3Event, key: string) {
  const managedBy = resolveSecretManagedBy(key);
  if (!managedBy) return null;
  const requestedBy = getQuery(event).managedBy;
  if (
    isManagedDeleteAllowed(
      managedBy,
      typeof requestedBy === "string" ? requestedBy : null,
    )
  ) {
    return null;
  }
  setResponseStatus(event, 409);
  return managedDeleteRefusal(key, managedBy);
}

export function createTestSecretHandler() {
  return defineEventHandler(async (event: H3Event) => {
    const { resolveSecretWithAliasesDetailed } =
      await import("../server/secret-key-aliases.js");
    if (getMethod(event) !== "POST") {
      setResponseStatus(event, 405);
      return { error: "Method not allowed" };
    }
    const key = extractKeyFromEvent(event, { suffix: "/test" });
    if (!key) {
      setResponseStatus(event, 400);
      return { error: "Secret key required" };
    }
    const secret = getRequiredSecret(key);
    if (!secret) {
      setResponseStatus(event, 404);
      return { error: `Secret "${key}" is not registered` };
    }
    if (secret.kind === "oauth") {
      const has = await hasOAuthSecretForEvent(event, secret).catch(
        () => false,
      );
      return { ok: has };
    }

    const body = (await readBody(event).catch(() => ({}))) as {
      value?: unknown;
    };
    const hasCandidateValue = Object.hasOwn(body, "value");
    const candidateValue =
      typeof body.value === "string" ? body.value.trim() : undefined;

    if (hasCandidateValue && !candidateValue) {
      setResponseStatus(event, 400);
      return { error: "value must be a non-empty string" };
    }

    const { scopeId, reason } = await resolveScopeId(event, secret.scope);
    if (!scopeId) {
      setResponseStatus(event, 401);
      return { error: reason ?? "Unable to resolve scope" };
    }
    if (
      secret.scope === "workspace" &&
      !(await canMutateWorkspaceScope(event, scopeId))
    ) {
      setResponseStatus(event, 403);
      return {
        error:
          "Only organization owners and admins can set workspace-scoped secrets",
      };
    }
    if (secret.scope === "org" && !(await canMutateOrgScope(event, scopeId))) {
      setResponseStatus(event, 403);
      return {
        error: "Only organization owners and admins can set org-scoped secrets",
      };
    }

    if (!secret.validator) {
      return { ok: true, note: "No validator registered" };
    }

    let value = candidateValue;
    if (!value) {
      const stored = await asRequestUser(
        event,
        () => resolveSecretWithAliasesDetailed(secret.key),
        NOT_RESOLVED,
      );
      if (!stored.value) {
        setResponseStatus(event, 404);
        return { error: "No value stored" };
      }
      value = stored.value;
    }

    try {
      const result = await secret.validator(value);
      const ok = typeof result === "boolean" ? result : result?.ok === true;
      if (!ok) {
        const err =
          typeof result === "object" && result && result.error
            ? String(result.error)
            : "Validator rejected the value";
        return {
          ok: false,
          error: redactSecretFromMessage(err, value),
        };
      }
      return { ok: true };
    } catch (err) {
      const message =
        err instanceof Error
          ? `Validator threw: ${err.message}`
          : "Validator threw";
      return {
        ok: false,
        error: redactSecretFromMessage(message, value),
      };
    }
  });
}

export interface AdHocSecretPayload {
  name: string;
  scope: SecretScope;
  scopeId: string;
  source: Exclude<SecretSource, "env">;
  description: string | null;
  last4: string;
  urlAllowlist: string[] | null;
  createdAt: number;
  updatedAt: number;
  /** What uses the key. Empty when nothing is known to. */
  usedFor: SecretUsage[];
  /** Present when another Settings surface owns this key. */
  managedBy?: SecretManagedBy;
}

const AD_HOC_NAME_REGEX = /^[A-Za-z0-9_-]+$/;

function metaToPayload(meta: SecretMeta): AdHocSecretPayload {
  const managedBy = resolveSecretManagedBy(meta.key);
  return {
    usedFor: describeSecretUsage(canonicalSecretKey(meta.key)),
    ...(managedBy ? { managedBy } : {}),
    name: meta.key,
    scope: meta.scope,
    scopeId: meta.scopeId,
    source: secretSource(meta.scope, meta),
    description: meta.description,
    last4: meta.last4,
    urlAllowlist: meta.urlAllowlist,
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
  };
}

export function createAdHocSecretHandler() {
  return defineEventHandler(async (event: H3Event) => {
    const method = getMethod(event);
    const name = extractAdHocName(event);

    if (method === "GET" && !name) {
      return handleAdHocList(event);
    }
    if (method === "POST" && !name) {
      return handleAdHocWrite(event);
    }
    if (method === "PATCH" && name) {
      return handleAdHocPolicyUpdate(event, name);
    }
    if (method === "DELETE" && name) {
      return handleAdHocDelete(event, name);
    }
    setResponseStatus(event, 405);
    return { error: "Method not allowed" };
  });
}

async function handleAdHocList(event: H3Event) {
  const scope: SecretScope = "user";
  const { scopeId, reason } = await resolveScopeId(event, scope);
  if (!scopeId) {
    setResponseStatus(event, 401);
    return { error: reason ?? "Unable to resolve scope" };
  }

  const registeredScope = new Map(
    listRequiredSecrets().map((s) => [s.key, s.scope] as const),
  );
  const userRows = await listAppSecretsForScope("user", scopeId);
  // Members never see shared rows here: Vault keys live at org scope, and
  // their fingerprint, description and allowlist are admin-only.
  const managesShared = await callerManagesSharedSecrets(event);
  const workspaceContext = managesShared
    ? await resolveScopeId(event, "workspace")
    : { scopeId: null };
  const workspaceRows = workspaceContext.scopeId
    ? await listAppSecretsForScope("workspace", workspaceContext.scopeId)
    : [];
  const orgContext = managesShared
    ? await resolveScopeId(event, "org")
    : { scopeId: null };
  const orgRows = orgContext.scopeId
    ? await listAppSecretsForScope("org", orgContext.scopeId)
    : [];

  const payload: AdHocSecretPayload[] = [];
  for (const row of [...userRows, ...workspaceRows, ...orgRows]) {
    if (registeredScope.has(row.key)) continue;
    // A row under an older name of a registered key (GEMINI_API_KEY) at that
    // key's scope already shows as its status, and the key's Remove clears
    // it. At any other scope (Brain once saved GEMINI_API_KEY for the whole
    // workspace) this list is the only place it can be removed.
    if (registeredScope.get(canonicalSecretKey(row.key)) === row.scope) {
      continue;
    }
    payload.push(metaToPayload(row));
  }
  return payload;
}

async function handleAdHocWrite(event: H3Event) {
  const body = (await readBody(event).catch(() => ({}))) as {
    name?: unknown;
    value?: unknown;
    description?: unknown;
    scope?: unknown;
    urlAllowlist?: unknown;
  };

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || !AD_HOC_NAME_REGEX.test(name)) {
    setResponseStatus(event, 400);
    return {
      error:
        "name is required and may only contain letters, digits, underscores, and dashes",
    };
  }
  if (getRequiredSecret(name)) {
    setResponseStatus(event, 400);
    return {
      error: `"${name}" is a registered secret — use POST /_agent-native/secrets/${name} instead`,
    };
  }

  const value = typeof body.value === "string" ? body.value.trim() : "";
  if (!value) {
    setResponseStatus(event, 400);
    return { error: "value is required" };
  }

  const scope: SecretScope = body.scope === "workspace" ? "workspace" : "user";

  const description =
    typeof body.description === "string" && body.description.trim()
      ? body.description.trim()
      : undefined;

  let urlAllowlistJson: string | undefined;
  if (body.urlAllowlist !== undefined && body.urlAllowlist !== null) {
    const normalized = normalizeUrlAllowlist(body.urlAllowlist);
    if (normalized.ok === false) {
      setResponseStatus(event, 400);
      return { error: normalized.error };
    }
    urlAllowlistJson = JSON.stringify(normalized.origins);
  }

  const { scopeId, reason } = await resolveScopeId(event, scope);
  if (!scopeId) {
    setResponseStatus(event, 401);
    return { error: reason ?? "Unable to resolve scope" };
  }

  if (
    scope === "workspace" &&
    !(await canMutateWorkspaceScope(event, scopeId))
  ) {
    setResponseStatus(event, 403);
    return {
      error:
        "Only organization owners and admins can set workspace-scoped secrets",
    };
  }

  try {
    await writeAppSecret({
      key: name,
      value,
      scope,
      scopeId,
      description,
      urlAllowlist: urlAllowlistJson,
    });
  } catch (err) {
    setResponseStatus(event, 500);
    const message =
      err instanceof Error
        ? `Failed to save secret: ${err.message}`
        : "Failed to save secret";
    return {
      error: redactSecretFromMessage(message, value),
    };
  }

  return { ok: true, key: name };
}

async function handleAdHocPolicyUpdate(event: H3Event, name: string) {
  if (getRequiredSecret(name) || resolveSecretManagedBy(name)) {
    setResponseStatus(event, 403);
    return { error: "This key is managed by another settings surface" };
  }
  const rawBody: unknown = await readBody(event);
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    setResponseStatus(event, 400);
    return { error: "A policy update body is required" };
  }
  const body = rawBody as {
    scope?: unknown;
    owner?: unknown;
    urlAllowlist?: unknown;
  };
  if (
    body.scope !== "user" &&
    body.scope !== "org" &&
    body.scope !== "workspace"
  ) {
    setResponseStatus(event, 400);
    return { error: "A saved key scope is required" };
  }
  if (
    (body.owner !== "user" && body.owner !== "org") ||
    (body.owner === "user" && body.scope === "org") ||
    (body.owner === "org" && body.scope === "user")
  ) {
    setResponseStatus(event, 400);
    return { error: "A saved key owner is required" };
  }
  const normalized = normalizeUrlAllowlist(body.urlAllowlist);
  if (normalized.ok === false) {
    setResponseStatus(event, 400);
    return { error: normalized.error };
  }
  const scope = body.scope;
  const resolved = await resolveScopeId(
    event,
    scope === "workspace" && body.owner === "user" ? "user" : scope,
  );
  const scopeId =
    resolved.scopeId && scope === "workspace" && body.owner === "user"
      ? `solo:${resolved.scopeId}`
      : resolved.scopeId;
  if (!scopeId) {
    setResponseStatus(event, 401);
    return { error: resolved.reason ?? "Unable to resolve scope" };
  }
  if (body.owner === "org" && !(await canMutateOrgScope(event, scopeId))) {
    setResponseStatus(event, 403);
    return {
      error: "Only organization owners and admins can edit shared keys",
    };
  }
  const updated = await updateAppSecretUrlAllowlist(
    { key: name, scope, scopeId },
    normalized.origins,
  );
  if (!updated) {
    setResponseStatus(event, 404);
    return { error: "Saved key not found" };
  }
  return { ok: true, key: name, urlAllowlist: normalized.origins };
}

async function handleAdHocDelete(event: H3Event, name: string) {
  if (getRequiredSecret(name)) {
    setResponseStatus(event, 400);
    return {
      error: `"${name}" is a registered secret — delete via the registered route instead`,
    };
  }
  const refusal = refuseManagedDelete(event, name);
  if (refusal) return refusal;
  // The list can hold a personal and a workspace row under one name, so the
  // row's own scope says which one to remove. Without it, personal first.
  const requestedScope = getQuery(event).scope;
  if (
    requestedScope !== undefined &&
    requestedScope !== "user" &&
    requestedScope !== "workspace"
  ) {
    setResponseStatus(event, 400);
    return { error: 'scope must be "user" or "workspace"' };
  }
  if (requestedScope === "workspace") {
    const { scopeId, reason } = await resolveScopeId(event, "workspace");
    if (!scopeId) {
      setResponseStatus(event, 401);
      return { error: reason ?? "Unable to resolve scope" };
    }
    if (!(await canMutateWorkspaceScope(event, scopeId))) {
      setResponseStatus(event, 403);
      return {
        error:
          "Only organization owners and admins can delete workspace-scoped secrets",
      };
    }
    const removed = await deleteAppSecret({
      key: name,
      scope: "workspace",
      scopeId,
    });
    return { ok: true, removed };
  }
  const scope: SecretScope = "user";
  const { scopeId, reason } = await resolveScopeId(event, scope);
  if (!scopeId) {
    setResponseStatus(event, 401);
    return { error: reason ?? "Unable to resolve scope" };
  }
  const removed = await deleteAppSecret({ key: name, scope, scopeId });
  if (requestedScope === "user") return { ok: true, removed };
  if (!removed) {
    // Fall back to workspace scope so the agent / UI can clean up shared keys.
    // Gate the fallback behind the org-admin check so a regular member can't
    // DoS every other member's automations by deleting shared workspace keys.
    const workspaceContext = await resolveScopeId(event, "workspace");
    if (workspaceContext.scopeId) {
      if (!(await canMutateWorkspaceScope(event, workspaceContext.scopeId))) {
        return { ok: true, removed: false };
      }
      const removedWorkspace = await deleteAppSecret({
        key: name,
        scope: "workspace",
        scopeId: workspaceContext.scopeId,
      });
      return { ok: true, removed: removedWorkspace };
    }
  }
  return { ok: true, removed };
}

function extractAdHocName(event: H3Event): string | null {
  const pathname = (event.url?.pathname || "")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
  if (!pathname) return null;
  const parts = pathname.split("/");
  const candidate = parts[0];
  if (!candidate) return null;
  return AD_HOC_NAME_REGEX.test(candidate) ? candidate : null;
}

function normalizeUrlAllowlist(
  input: unknown,
  maximum: readonly string[] | null = null,
): { ok: true; origins: string[] } | { ok: false; error: string } {
  if (!Array.isArray(input) || !input.every((v) => typeof v === "string")) {
    return { ok: false, error: "urlAllowlist must be an array of strings" };
  }

  const origins: string[] = [];
  for (const raw of input) {
    const value = raw.trim();
    if (!value) continue;
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return {
        ok: false,
        error: `urlAllowlist entry "${value}" is not a valid URL`,
      };
    }
    if (
      url.protocol !== "https:" &&
      !(url.protocol === "http:" && isLoopbackHost(url.host))
    ) {
      return {
        ok: false,
        error: `urlAllowlist entry "${value}" must use https (or local loopback http)`,
      };
    }
    if (url.username || url.password) {
      return {
        ok: false,
        error: "urlAllowlist entries cannot contain credentials",
      };
    }
    if (!origins.includes(url.origin)) origins.push(url.origin);
  }
  if (
    maximum &&
    origins.some((origin) => !validateUrlAllowlist(origin, maximum))
  ) {
    return {
      ok: false,
      error: "urlAllowlist exceeds the registered provider policy",
    };
  }
  return { ok: true, origins };
}

function extractKeyFromEvent(
  event: H3Event,
  opts: { suffix?: string } = {},
): string | null {
  const pathname = (event.url?.pathname || "")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
  if (!pathname) return null;
  const parts = pathname.split("/");
  if (opts.suffix === "/test") {
    if (parts.length < 2 || parts[parts.length - 1] !== "test") return null;
    return parts[0];
  }
  return parts[0];
}
