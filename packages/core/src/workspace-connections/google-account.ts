import {
  googleSuiteGrants,
  normalizeGoogleScope,
  type GoogleSuiteProviderId,
  type GoogleSuiteServiceGrant,
} from "../connections/google-suite.js";
import { listOAuthAccountsByOwner } from "../oauth-tokens/store.js";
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

export interface GoogleAccountService {
  providerId: GoogleSuiteProviderId;
  label: string;
  state: "connected" | "needs_access" | "needs_reconnect";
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
    const scope = account.tokens.scope;
    const tokenScopes =
      typeof scope === "string" ? scope.split(/[\s,]+/).filter(Boolean) : [];
    const connectionScopes = own
      .filter((connection) => connection.status === "connected")
      .flatMap((connection) => connection.scopes);
    const held = tokenScopes.length > 0 ? tokenScopes : connectionScopes;
    return {
      accountId: account.accountId,
      displayName: account.displayName,
      services: googleSuiteGrants(held).map((grant) => ({
        providerId: grant.id,
        label: grant.provider.label,
        state: serviceState(
          grant,
          own.find((connection) => connection.provider === grant.provider.id),
        ),
        missingScopes: grant.missingScopes.map(normalizeGoogleScope),
      })),
    };
  });
}
