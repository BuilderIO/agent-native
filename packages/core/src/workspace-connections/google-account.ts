import {
  GOOGLE_SUITE_DEFAULT_PROVIDER_IDS,
  googleSuiteGrants,
  googleSuiteScopes,
  normalizeGoogleScope,
  type GoogleSuiteProviderId,
  type GoogleSuiteServiceGrant,
} from "../connections/google-suite.js";
import { GOOGLE_SUITE_LAB } from "../labs/core-labs.js";
import { registerLabs } from "../labs/registry.js";
import { getUserLabEnabled } from "../labs/store.js";
import { listOAuthAccountsByOwner } from "../oauth-tokens/store.js";
import { runWithRequestContext } from "../server/request-context.js";
import {
  listWorkspaceConnections,
  upsertWorkspaceConnection,
  type SerializedWorkspaceConnection,
} from "./store.js";

export type ReconcileGoogleConnectionsResult =
  | { ok: true; connected: string[] }
  | { ok: false; error: string };

export interface ReconcileGoogleConnectionsInput {
  /** The Google account the token row belongs to. */
  accountId: string;
  accountLabel?: string | null;
  /** The user who connected it; connections stay personal to them. */
  ownerEmail: string;
  /** Scopes the token holds, as Google reported them. */
  heldScopes: Iterable<string>;
  /** Already recorded by the caller; left alone. */
  exceptProviderId?: string;
}

function accountMatches(
  connection: SerializedWorkspaceConnection,
  accountId: string,
  ownerEmail: string,
): boolean {
  return (
    connection.accountId === accountId &&
    connection.allowedUsers.some(
      (user) => user.toLowerCase() === ownerEmail.toLowerCase(),
    )
  );
}

function sameScopes(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((scope) => b.includes(scope));
}

/**
 * Record a personal connection for every Google suite service the account's
 * token already holds, so connecting Gmail makes Calendar ready (and the
 * reverse) without a second consent. Idempotent and additive: it never lowers
 * a connection, revives a disabled one, or touches a service the token lacks.
 *
 * Runs inside the caller's request context, which names the user and
 * organization the connections belong to. A failure comes back as a typed
 * result: the caller's own connection is already saved, and the next call
 * repairs whatever this one could not write.
 */
export async function reconcileGoogleSuiteConnections(
  input: ReconcileGoogleConnectionsInput,
): Promise<ReconcileGoogleConnectionsResult> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const grants = googleSuiteGrants(input.heldScopes).filter(
    (grant) =>
      grant.provider.id !== input.exceptProviderId &&
      grant.missingScopes.length === 0 &&
      grant.scopes.length > 0,
  );
  if (grants.length === 0) return { ok: true, connected: [] };
  try {
    const existing = await listWorkspaceConnections({ includeDisabled: true });
    const connected: string[] = [];
    for (const grant of grants) {
      const current = existing.find(
        (connection) =>
          connection.provider === grant.provider.id &&
          accountMatches(connection, input.accountId, ownerEmail),
      );
      if (current?.status === "disabled") continue;
      if (
        current?.status === "connected" &&
        sameScopes(current.scopes, grant.scopes)
      ) {
        continue;
      }
      await upsertWorkspaceConnection({
        ...(current ? { id: current.id } : {}),
        provider: grant.provider.id,
        label: `${grant.provider.label}: ${input.accountLabel ?? input.accountId}`,
        accountId: input.accountId,
        accountLabel: input.accountLabel ?? input.accountId,
        status: "connected",
        scopes: grant.scopes,
        allowedApps: current?.allowedApps ?? [],
        allowedUsers: [ownerEmail],
        config: {
          ...current?.config,
          credentialMode: "oauth",
          workspaceConnectionScope: "user",
        },
        lastCheckedAt: new Date(),
        lastError: null,
      });
      connected.push(grant.provider.id);
    }
    return { ok: true, connected };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Google suite connections could not be recorded.",
    };
  }
}

function tokenScopeList(tokens: Record<string, unknown>): string[] {
  const scope = tokens.scope;
  return typeof scope === "string" ? scope.split(/[\s,]+/).filter(Boolean) : [];
}

/**
 * Scopes an app's own Google connect flow adds so the account is ready for the
 * whole default suite (Gmail and Calendar). Empty when the
 * `google-suite-connect` lab is off for the user, so the flow asks only for
 * what the app needs. A lookup failure also yields none: a narrower consent
 * is the safe direction, and the next sync reports what is still missing.
 */
export async function googleSuiteSignInScopes(
  ownerEmail: string | undefined,
  orgId?: string | null,
): Promise<string[]> {
  try {
    const enabled = await isGoogleSuiteLabEnabled(ownerEmail, orgId);
    return enabled ? googleSuiteScopes(GOOGLE_SUITE_DEFAULT_PROVIDER_IDS) : [];
  } catch {
    // coercion-ok: a narrower consent is the safe direction; the card lists what is still missing
    return [];
  }
}

/** The `google-suite-connect` lab for a user; its default when nobody is named yet. */
export async function isGoogleSuiteLabEnabled(
  ownerEmail: string | undefined,
  orgId?: string | null,
): Promise<boolean> {
  registerLabs([GOOGLE_SUITE_LAB]);
  const email = ownerEmail?.trim().toLowerCase();
  if (!email) return GOOGLE_SUITE_LAB.defaultEnabled === true;
  return getUserLabEnabled(email, GOOGLE_SUITE_LAB, {
    ...(orgId ? { orgId } : {}),
  });
}

export interface ReconcileGoogleAfterSignInInput {
  /** The Google account the app just saved tokens for. */
  accountId: string;
  /** The owner the token row was saved under. */
  ownerEmail: string;
  orgId?: string | null | undefined;
}

export type ReconcileGoogleAfterSignInResult =
  | ReconcileGoogleConnectionsResult
  | { ok: true; connected: []; skipped: "lab_off" | "no_token_row" };

/**
 * For an app that runs its own Google sign-in (Mail, Calendar): once the token
 * row is saved, record every suite service it holds in the connection catalog,
 * so connecting in one app makes the others ready. Honors the
 * `google-suite-connect` lab. Never throws; the caller's sign-in has already
 * succeeded and a failure here is repaired by the next sync.
 */
export async function reconcileGoogleSuiteAfterAppSignIn(
  input: ReconcileGoogleAfterSignInInput,
): Promise<ReconcileGoogleAfterSignInResult> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const orgId = input.orgId?.trim() || undefined;
  try {
    return await runWithRequestContext(
      { userEmail: ownerEmail, ...(orgId ? { orgId } : {}) },
      async () => {
        const enabled = await isGoogleSuiteLabEnabled(ownerEmail, orgId);
        if (!enabled) return { ok: true, connected: [], skipped: "lab_off" };
        const accounts = await listOAuthAccountsByOwner("google", ownerEmail);
        const account = accounts.find((a) => a.accountId === input.accountId);
        if (!account) {
          return { ok: true, connected: [], skipped: "no_token_row" };
        }
        return reconcileGoogleSuiteConnections({
          accountId: account.accountId,
          accountLabel: account.accountId,
          ownerEmail,
          heldScopes: tokenScopeList(account.tokens),
        });
      },
    );
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Google suite connections could not be recorded.",
    };
  }
}

/**
 * Repair for accounts connected before this existed: reconcile every Google
 * account the user holds. Same idempotent, additive rules as the sign-in step.
 */
export async function syncGoogleSuiteConnections(
  ownerEmail: string,
): Promise<ReconcileGoogleConnectionsResult> {
  const owner = ownerEmail.trim().toLowerCase();
  const accounts = await listOAuthAccountsByOwner("google", owner);
  const connected: string[] = [];
  for (const account of accounts) {
    const result = await reconcileGoogleSuiteConnections({
      accountId: account.accountId,
      accountLabel: account.accountId,
      ownerEmail: owner,
      heldScopes: tokenScopeList(account.tokens),
    });
    if (!result.ok) return result;
    connected.push(...result.connected);
  }
  return { ok: true, connected };
}

export interface GoogleAccountService {
  providerId: GoogleSuiteProviderId;
  label: string;
  state: "connected" | "needs_access" | "needs_reconnect";
  /** A catalog connection row records this service for the account. */
  recorded: boolean;
  /** Required scopes this account does not hold yet. */
  missingScopes: string[];
}

export interface GoogleAccountSummary {
  accountId: string;
  displayName: string | null;
  services: GoogleAccountService[];
}

function serviceState(
  grant: GoogleSuiteServiceGrant,
  connection: SerializedWorkspaceConnection | undefined,
): GoogleAccountService["state"] {
  if (grant.missingScopes.length > 0) return "needs_access";
  if (connection && connection.status !== "connected") {
    return "needs_reconnect";
  }
  return "connected";
}

/**
 * One row per Google account the user connected, with each suite service's
 * state. Read from the token row's held scopes, so an account connected
 * through an app's own Google sign-in shows up too. Returns no token values.
 */
export async function listGoogleAccountSummaries(
  ownerEmail: string,
): Promise<GoogleAccountSummary[]> {
  const owner = ownerEmail.trim().toLowerCase();
  const [accounts, connections] = await Promise.all([
    listOAuthAccountsByOwner("google", owner),
    listWorkspaceConnections({ includeDisabled: true }),
  ]);
  return accounts.map((account) => {
    const own = connections.filter((connection) =>
      accountMatches(connection, account.accountId, owner),
    );
    const tokenScopes = tokenScopeList(account.tokens);
    const connectionScopes = own
      .filter((connection) => connection.status === "connected")
      .flatMap((connection) => connection.scopes);
    const held = tokenScopes.length > 0 ? tokenScopes : connectionScopes;
    return {
      accountId: account.accountId,
      displayName: account.displayName,
      services: googleSuiteGrants(held).map((grant) => {
        const connection = own.find(
          (candidate) => candidate.provider === grant.provider.id,
        );
        return {
          providerId: grant.id,
          label: grant.provider.label,
          state: serviceState(grant, connection),
          recorded: connection?.status === "connected",
          missingScopes: grant.missingScopes.map(normalizeGoogleScope),
        };
      }),
    };
  });
}
