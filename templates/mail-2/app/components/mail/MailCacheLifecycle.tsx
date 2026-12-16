import {
  callAction,
  registerSignOutCleanup,
} from "@agent-native/core/client/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef } from "react";

import {
  accountsToClearForConnectionState,
  MAIL_CONNECTION_CHECK_INTERVAL_MS,
  MailConnectionStateSchema,
  normalizeMailConnectionAccountEmail,
  rememberConnectedMailAccounts,
  type MailConnectionState,
} from "../../../shared/mail-connection-state.js";
import type {
  MailCacheScope,
  MailSplitConfiguration,
  MailSyncRequest,
  MailSyncResponse,
} from "../../../shared/mail-local-types.js";
import {
  createMailSearchCacheScope,
  mailSearchCache,
  subscribeToMailCacheClears,
} from "../../../shared/mail-search-cache.js";
import { useSurfaceHidden } from "../../hooks/use-surface-hidden";
import { mailAccountPool } from "../../lib/mail-account-pool.js";
import { useActionQuery, useSession } from "../../lib/mail-action-hooks";
import {
  clearCachedConnectionState,
  retryUnsentConnectionRead,
} from "../../lib/mail-connection-cache.js";
import { findCachedMailProfile } from "../../lib/mail-local-database.js";
import { clearMailLocalScope } from "../../lib/mail-local-lifecycle.js";
import type { MailLocalTransport } from "../../lib/mail-local-store.js";
import {
  bumpSignOutGeneration,
  LAST_VERIFIED_SCOPE_STORAGE_KEY,
  stampVerifiedGeneration,
} from "../../lib/mail-provisional-viewer.js";
import { clearCachedSplitConfiguration } from "../../lib/mail-split-config-cache.js";
import { clearMailSwrCache } from "../../lib/mail-swr-cache.js";
import { useDemoMode } from "../experience/DemoModeProvider";
import {
  isGmailThreadQueryForAccount,
  isMailQueryKeyForViewerScope,
} from "./inbox-query-cache.js";

const LAST_VERIFIED_OWNER_STORAGE_KEY = "mail-2:last-verified-cache-owner";
const CONNECTED_ACCOUNTS_STORAGE_PREFIX = "mail-2:connected-cache-accounts:";

interface VerifiedMailScope {
  scopeKey: string;
  userId: string;
  orgId: string;
  viewerQueryKeyScope: readonly string[];
}

function verifiedScopeFromIds(
  userId: unknown,
  orgId: unknown,
): VerifiedMailScope | null {
  if (
    typeof userId !== "string" ||
    typeof orgId !== "string" ||
    !userId.trim() ||
    !orgId.trim()
  ) {
    return null;
  }
  const scopeKey = createMailSearchCacheScope(userId, orgId);
  if (!scopeKey) return null;
  return {
    scopeKey,
    userId: userId.trim(),
    orgId: orgId.trim(),
    viewerQueryKeyScope: [userId.trim(), orgId.trim()],
  };
}

function readLastVerifiedScope(): VerifiedMailScope | null {
  try {
    const raw = window.sessionStorage.getItem(LAST_VERIFIED_SCOPE_STORAGE_KEY);
    if (raw === null) return null;
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value) || value.length !== 2) throw new Error();
    const scope = verifiedScopeFromIds(value[0], value[1]);
    if (!scope) throw new Error();
    return scope;
  } catch {
    throw new Error("Could not read the previous Mail cache scope.");
  }
}

function writeLastVerifiedScope(scope: VerifiedMailScope) {
  try {
    window.sessionStorage.setItem(
      LAST_VERIFIED_SCOPE_STORAGE_KEY,
      JSON.stringify([scope.userId, scope.orgId]),
    );
    stampVerifiedGeneration();
  } catch {
    // The in-memory scope remains available for this page session.
  }
}

function readLastVerifiedOwner(): string | null {
  try {
    const value = window.sessionStorage.getItem(
      LAST_VERIFIED_OWNER_STORAGE_KEY,
    );
    if (value === null) return null;
    if (!value.trim() || value !== value.trim()) throw new Error();
    return value;
  } catch {
    throw new Error("Could not read the previous Mail cache owner.");
  }
}

function writeLastVerifiedOwner(owner: string) {
  try {
    window.sessionStorage.setItem(LAST_VERIFIED_OWNER_STORAGE_KEY, owner);
    stampVerifiedGeneration();
  } catch (error) {
    console.error("Could not save the Mail cache owner.", error);
  }
}

function forgetVerifiedOwner(owner: string) {
  clearCachedConnectionState(owner);
  clearCachedSplitConfiguration(owner);
  clearMailSwrCache(owner);
  if (readLastVerifiedOwner() === owner)
    window.sessionStorage.removeItem(LAST_VERIFIED_OWNER_STORAGE_KEY);
}

function connectedAccountsStorageKey(scopeKey: string) {
  return `${CONNECTED_ACCOUNTS_STORAGE_PREFIX}${encodeURIComponent(scopeKey)}`;
}

function readConnectedAccounts(scopeKey: string): string[] | null | undefined {
  try {
    const raw = window.localStorage.getItem(
      connectedAccountsStorageKey(scopeKey),
    );
    if (raw === null) return null;
    const value: unknown = JSON.parse(raw);
    if (
      !Array.isArray(value) ||
      !value.every(
        (accountEmail) =>
          typeof accountEmail === "string" &&
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(accountEmail),
      )
    ) {
      return undefined;
    }
    return value.map(normalizeMailConnectionAccountEmail);
  } catch {
    return undefined;
  }
}

function writeConnectedAccounts(scopeKey: string, accountEmails: string[]) {
  try {
    window.localStorage.setItem(
      connectedAccountsStorageKey(scopeKey),
      JSON.stringify(accountEmails),
    );
  } catch {
    // The in-memory list remains available while this page is open.
  }
}

function clearConnectedAccounts(scopeKey: string) {
  try {
    window.localStorage.removeItem(connectedAccountsStorageKey(scopeKey));
  } catch {
    // The scoped caches still clear even when this optional marker is blocked.
  }
}

function forgetVerifiedScope(
  scope: VerifiedMailScope,
  knownConnectedAccounts: Map<string, Set<string>>,
  clearedAccounts: Set<string>,
) {
  clearCachedConnectionState(scope.userId);
  clearCachedSplitConfiguration(scope.userId);
  clearMailSwrCache(scope.userId, scope.orgId);
  clearConnectedAccounts(scope.scopeKey);
  knownConnectedAccounts.delete(scope.scopeKey);
  clearedAccounts.forEach((key) => {
    if (key.startsWith(`${scope.scopeKey}\u0000`)) {
      clearedAccounts.delete(key);
    }
  });
  try {
    const storedScope = readLastVerifiedScope();
    if (storedScope?.scopeKey === scope.scopeKey) {
      window.sessionStorage.removeItem(LAST_VERIFIED_SCOPE_STORAGE_KEY);
    }
  } catch {
    // The cache clear is complete even if sessionStorage is blocked.
  }
}

function isInboxQueryForAccount(
  query: { queryKey: readonly unknown[]; state: { data?: unknown } },
  accountEmail: string,
): boolean {
  if (
    query.queryKey[0] !== "action" ||
    query.queryKey[1] !== "list-inbox-threads"
  ) {
    return false;
  }
  const params = query.queryKey[2];
  const requestedAccount =
    params && typeof params === "object"
      ? (params as { accountEmail?: unknown }).accountEmail
      : undefined;
  if (typeof requestedAccount === "string") {
    return (
      normalizeMailConnectionAccountEmail(requestedAccount) === accountEmail
    );
  }
  const result = query.state.data as
    | {
        source?: unknown;
        connection?: { status?: unknown; accountEmail?: unknown };
      }
    | undefined;
  return (
    result?.source === "gmail" &&
    result.connection?.status === "connected" &&
    typeof result.connection.accountEmail === "string" &&
    normalizeMailConnectionAccountEmail(result.connection.accountEmail) ===
      accountEmail
  );
}

function removeScopedMailQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  scope: VerifiedMailScope,
  accountEmail?: string,
) {
  const matches = (query: {
    queryKey: readonly unknown[];
    state: { data?: unknown };
  }) => {
    if (
      !isMailQueryKeyForViewerScope(query.queryKey, scope.viewerQueryKeyScope)
    ) {
      return false;
    }
    if (!accountEmail) return true;
    return (
      isGmailThreadQueryForAccount(
        query.queryKey,
        accountEmail,
        scope.viewerQueryKeyScope,
      ) || isInboxQueryForAccount(query, accountEmail)
    );
  };

  void queryClient.cancelQueries({ predicate: matches });
  queryClient.removeQueries({ predicate: matches });
}

function removeConnectionStateQuery(
  queryClient: ReturnType<typeof useQueryClient>,
  scope: VerifiedMailScope,
) {
  const matches = (query: { queryKey: readonly unknown[] }) =>
    query.queryKey[0] === "action" &&
    query.queryKey[1] === "get-mail-connection-state" &&
    scope.viewerQueryKeyScope.every(
      (value, index) => query.queryKey[index + 3] === value,
    );
  void queryClient.cancelQueries({ predicate: matches });
  queryClient.removeQueries({ predicate: matches });
}

async function clearLocalMailScope(
  scope: VerifiedMailScope,
  accountKey?: string,
) {
  const scopeKey = scope.scopeKey;
  const searchCacheMark = mailSearchCache.markScopeForClear(
    scopeKey,
    accountKey,
  );
  const additionalStores = Promise.all([
    import("../../hooks/use-mail-compose-drafts.js"),
    import("../../hooks/use-mail-outbox.js"),
  ]);
  const [searchMarkResult, additionalStoresResult] = await Promise.allSettled([
    searchCacheMark,
    additionalStores,
  ]);
  const stores =
    additionalStoresResult.status === "fulfilled"
      ? [
          mailSearchCache,
          additionalStoresResult.value[0].mailComposeDraftStorage,
          additionalStoresResult.value[1].mailOutboxStorage,
        ]
      : [mailSearchCache];
  const markResults = await Promise.allSettled(
    stores
      .slice(1)
      .map((store) => store.markScopeForClear(scopeKey, accountKey)),
  );
  const clearResults = await Promise.allSettled(
    stores.map((store) => store.clearScope(scopeKey, accountKey)),
  );
  const failure = [
    searchMarkResult,
    additionalStoresResult,
    ...markResults,
    ...clearResults,
  ].find((result) => result.status === "rejected");
  if (failure?.status === "rejected") throw failure.reason;
  clearMailSwrCache(
    scope.userId,
    accountKey ? scope.orgId : undefined,
    accountKey,
  );
  await clearMailLocalScope(
    scope.userId,
    accountKey ? scope.orgId : undefined,
    accountKey,
  );
}

function clearErrorLabel(accountKey?: string) {
  return accountKey
    ? "Could not clear cached mail for a disconnected account."
    : "Could not clear scoped cached mail.";
}

export function MailCacheLifecycle() {
  const demoMode = useDemoMode().enabled;
  const { session, status: sessionStatus } = useSession();
  const queryClient = useQueryClient();
  const userId =
    sessionStatus === "authenticated"
      ? (session?.authUserId ?? session?.userId)
      : undefined;
  const orgId = sessionStatus === "authenticated" ? session?.orgId : undefined;
  const authenticatedIdentity =
    sessionStatus === "authenticated" ? JSON.stringify([userId, orgId]) : null;
  const previousIdentityRef = useRef<string | null>(null);
  const authenticationGenerationRef = useRef(0);
  if (
    authenticatedIdentity &&
    authenticatedIdentity !== previousIdentityRef.current
  )
    authenticationGenerationRef.current += 1;
  previousIdentityRef.current = authenticatedIdentity;
  const activeScope = useMemo(() => {
    if (sessionStatus !== "authenticated") return null;
    return verifiedScopeFromIds(userId, orgId);
  }, [orgId, sessionStatus, userId]);
  const lastVerifiedScopeRef = useRef<VerifiedMailScope | null>(null);
  const lastVerifiedOwnerRef = useRef<string | null>(null);
  if (typeof userId === "string" && userId.trim())
    lastVerifiedOwnerRef.current = userId.trim();
  if (activeScope) lastVerifiedScopeRef.current = activeScope;

  const surfaceHidden = useSurfaceHidden();
  const connectionQuery = useActionQuery<MailConnectionState>(
    "get-mail-connection-state",
    {},
    {
      enabled: Boolean(activeScope),
      ...(activeScope
        ? { queryKeyScope: activeScope.viewerQueryKeyScope }
        : {}),
      refetchInterval: surfaceHidden
        ? false
        : MAIL_CONNECTION_CHECK_INTERVAL_MS,
      refetchIntervalInBackground: false,
      refetchOnWindowFocus: (query) =>
        Date.now() - query.state.dataUpdatedAt >= 5_000,
      staleTime: 0,
      retry: retryUnsentConnectionRead,
    },
  );
  const knownConnectedAccountsRef = useRef(new Map<string, Set<string>>());
  const clearingScopesRef = useRef(new Set<string>());
  const clearedAccountsRef = useRef(new Set<string>());
  const terminalClearsRef = useRef(new Set<string>());
  const inFlightClearsRef = useRef(new Map<string, Promise<void>>());
  const clearOnce = useCallback((key: string, clear: () => Promise<void>) => {
    const existing = inFlightClearsRef.current.get(key);
    if (existing) return existing;
    let operation: Promise<void>;
    try {
      operation = clear();
    } catch (error) {
      operation = Promise.reject(error);
    }
    inFlightClearsRef.current.set(key, operation);
    const remove = () => {
      if (inFlightClearsRef.current.get(key) === operation)
        inFlightClearsRef.current.delete(key);
    };
    void operation.then(remove, remove);
    return operation;
  }, []);

  useEffect(() => {
    if (typeof userId === "string" && userId.trim()) {
      const owner = userId.trim();
      writeLastVerifiedOwner(owner);
      terminalClearsRef.current.delete(`owner:${owner}`);
    }
  }, [userId]);

  useEffect(() => {
    if (!activeScope) return;
    writeLastVerifiedScope(activeScope);
    terminalClearsRef.current.delete(activeScope.scopeKey);
  }, [activeScope]);

  useEffect(
    () =>
      registerSignOutCleanup(async () => {
        bumpSignOutGeneration();
        const scope = lastVerifiedScopeRef.current ?? readLastVerifiedScope();
        const owner = lastVerifiedOwnerRef.current ?? readLastVerifiedOwner();
        const generation = authenticationGenerationRef.current;
        if (owner) mailAccountPool.disposeOwner(owner);
        if (!scope) {
          if (owner) {
            const key = `owner:${owner}`;
            terminalClearsRef.current.add(key);
            try {
              await clearOnce(key, () => clearMailLocalScope(owner));
              if (authenticationGenerationRef.current !== generation)
                throw new Error(
                  "Mail authentication changed during local cleanup.",
                );
              forgetVerifiedOwner(owner);
            } catch (error) {
              terminalClearsRef.current.delete(key);
              throw error;
            }
          }
          return;
        }
        terminalClearsRef.current.add(scope.scopeKey);
        removeScopedMailQueries(queryClient, scope);
        removeConnectionStateQuery(queryClient, scope);
        try {
          await clearOnce(`scope:${scope.scopeKey}`, () =>
            clearLocalMailScope(scope),
          );
          if (owner && owner !== scope.userId)
            await clearOnce(`owner:${owner}`, () => clearMailLocalScope(owner));
          if (authenticationGenerationRef.current !== generation)
            throw new Error(
              "Mail authentication changed during local cleanup.",
            );
          forgetVerifiedScope(
            scope,
            knownConnectedAccountsRef.current,
            clearedAccountsRef.current,
          );
          if (owner) forgetVerifiedOwner(owner);
        } catch (error) {
          terminalClearsRef.current.delete(scope.scopeKey);
          throw error;
        }
      }),
    [clearOnce, queryClient],
  );

  useEffect(() => {
    const terminalSession =
      sessionStatus === "unauthenticated" || sessionStatus === "signing-out";
    if (!terminalSession) return;
    bumpSignOutGeneration();
    const generation = authenticationGenerationRef.current;

    let scope: VerifiedMailScope | null;
    let owner: string | null;
    try {
      scope = lastVerifiedScopeRef.current ?? readLastVerifiedScope();
      owner = lastVerifiedOwnerRef.current ?? readLastVerifiedOwner();
    } catch (error) {
      console.error(clearErrorLabel(), error);
      return;
    }
    if (!scope) {
      if (!owner) return;
      mailAccountPool.disposeOwner(owner);
      const key = `owner:${owner}`;
      if (terminalClearsRef.current.has(key)) return;
      terminalClearsRef.current.add(key);
      void clearOnce(key, () => clearMailLocalScope(owner))
        .then(() => {
          if (authenticationGenerationRef.current === generation)
            forgetVerifiedOwner(owner);
        })
        .catch((error) => {
          terminalClearsRef.current.delete(key);
          console.error(clearErrorLabel(), error);
        });
      return;
    }
    if (terminalClearsRef.current.has(scope.scopeKey)) return;
    mailAccountPool.disposeOwner(scope.userId);
    terminalClearsRef.current.add(scope.scopeKey);
    removeScopedMailQueries(queryClient, scope);
    removeConnectionStateQuery(queryClient, scope);

    void clearOnce(`scope:${scope.scopeKey}`, () => clearLocalMailScope(scope))
      .then(async () => {
        if (authenticationGenerationRef.current !== generation) return;
        if (owner && owner !== scope.userId)
          await clearOnce(`owner:${owner}`, () => clearMailLocalScope(owner));
        if (authenticationGenerationRef.current !== generation) return;
        forgetVerifiedScope(
          scope,
          knownConnectedAccountsRef.current,
          clearedAccountsRef.current,
        );
        if (owner) forgetVerifiedOwner(owner);
      })
      .catch((error) => {
        terminalClearsRef.current.delete(scope.scopeKey);
        console.error(clearErrorLabel(), error);
      });
  }, [clearOnce, queryClient, sessionStatus]);

  useEffect(() => {
    if (
      !activeScope ||
      connectionQuery.isFetching ||
      !connectionQuery.isSuccess ||
      connectionQuery.isError
    ) {
      return;
    }
    const parsed = MailConnectionStateSchema.safeParse(connectionQuery.data);
    if (!parsed.success) return;

    const { scopeKey } = activeScope;
    if (clearingScopesRef.current.has(scopeKey)) return;
    clearingScopesRef.current.add(scopeKey);
    let previouslyConnected = knownConnectedAccountsRef.current.get(scopeKey);
    let canDetectRemovedAccounts = previouslyConnected !== undefined;
    if (!previouslyConnected) {
      const storedAccounts = readConnectedAccounts(scopeKey);
      canDetectRemovedAccounts = storedAccounts !== undefined;
      previouslyConnected = new Set(storedAccounts ?? []);
      if (canDetectRemovedAccounts)
        knownConnectedAccountsRef.current.set(scopeKey, previouslyConnected);
      else console.error("Could not read connected Mail cache accounts.");
    }

    for (const account of parsed.data.accounts) {
      if (account.status === "connected") {
        clearedAccountsRef.current.delete(
          `${scopeKey}\u0000${normalizeMailConnectionAccountEmail(account.accountEmail)}`,
        );
      }
    }

    const accountsToClear = accountsToClearForConnectionState(
      canDetectRemovedAccounts ? [...previouslyConnected] : [],
      parsed.data,
    );
    void (async () => {
      const failedClears = new Set<string>();
      for (const accountEmail of accountsToClear) {
        const clearKey = `${scopeKey}\u0000${accountEmail}`;
        if (clearedAccountsRef.current.has(clearKey)) continue;
        mailAccountPool.disposeAccount(
          activeScope.userId,
          activeScope.orgId,
          accountEmail,
        );
        removeScopedMailQueries(queryClient, activeScope, accountEmail);
        try {
          await clearLocalMailScope(activeScope, accountEmail);
          clearedAccountsRef.current.add(clearKey);
        } catch (error) {
          failedClears.add(accountEmail);
          console.error(clearErrorLabel(accountEmail), error);
        }
      }

      const nextConnected = new Set(
        rememberConnectedMailAccounts([...previouslyConnected], parsed.data),
      );
      for (const accountEmail of failedClears) {
        if (previouslyConnected.has(accountEmail)) {
          nextConnected.add(accountEmail);
        }
      }
      if (canDetectRemovedAccounts) {
        knownConnectedAccountsRef.current.set(scopeKey, nextConnected);
        writeConnectedAccounts(scopeKey, [...nextConnected]);
      }
    })().finally(() => clearingScopesRef.current.delete(scopeKey));
  }, [
    activeScope,
    connectionQuery.data,
    connectionQuery.dataUpdatedAt,
    connectionQuery.isError,
    connectionQuery.isFetching,
    connectionQuery.isSuccess,
    queryClient,
  ]);

  useEffect(
    () =>
      subscribeToMailCacheClears((notice) => {
        const scope =
          (activeScope?.scopeKey === notice.scopeKey ? activeScope : null) ??
          (lastVerifiedScopeRef.current?.scopeKey === notice.scopeKey
            ? lastVerifiedScopeRef.current
            : null);
        if (!scope) return;
        const accountEmail = notice.accountKey
          ? normalizeMailConnectionAccountEmail(notice.accountKey)
          : undefined;
        removeScopedMailQueries(queryClient, scope, accountEmail);
      }),
    [activeScope, queryClient],
  );

  useEffect(() => {
    if (demoMode || !activeScope || !connectionQuery.isSuccess) return;
    const connected = connectionQuery.data.accounts.filter(
      (account) => account.status === "connected",
    );
    const lifecycle = new AbortController();
    const isStopped = () => lifecycle.signal.aborted;
    void (async () => {
      for (const [index, account] of connected.entries()) {
        if (index) await new Promise((resolve) => setTimeout(resolve, 1_500));
        if (isStopped()) return;
        const accountEmail = normalizeMailConnectionAccountEmail(
          account.accountEmail,
        );
        if (
          mailAccountPool.getAccount(
            activeScope.userId,
            activeScope.orgId,
            accountEmail,
          )
        )
          continue;
        try {
          const profile = await findCachedMailProfile(
            activeScope.userId,
            activeScope.orgId,
            accountEmail,
          );
          if (!profile || isStopped()) continue;
          const { MailLocalStore } =
            await import("../../lib/mail-local-store.js");
          if (isStopped()) return;
          const controller = new AbortController();
          const scope: MailCacheScope = {
            ownerId: activeScope.userId,
            orgId: activeScope.orgId,
            accountEmail,
            connectionId: profile.connectionId,
          };
          const transport: MailLocalTransport = {
            sync: (request: MailSyncRequest) =>
              callAction<MailSyncResponse>("sync-mail-cache", request, {
                method: "POST",
                uiOnly: true,
                signal: controller.signal,
              }),
            configuration: () =>
              callAction<MailSplitConfiguration>(
                "get-mail-split-config",
                { accountEmail },
                { method: "GET", uiOnly: true, signal: controller.signal },
              ),
          };
          await mailAccountPool.open(scope, profile, () => {
            const store = new MailLocalStore(scope, transport);
            return {
              scope,
              store,
              transport,
              sync: async () => store.requestPushSync(),
              dispose: () => controller.abort(),
            };
          });
        } catch (error) {
          if (!isStopped())
            console.error("Could not warm a Mail account cache.", error);
        }
      }
    })();
    return () => {
      lifecycle.abort();
    };
  }, [activeScope, connectionQuery.data, connectionQuery.isSuccess, demoMode]);

  useEffect(() => {
    if (demoMode || !activeScope) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const lifecycle = new AbortController();
    const isStopped = () => lifecycle.signal.aborted;
    const runStaggered = async (reason: "poll" | "visibility" | "online") => {
      if (
        isStopped() ||
        document.visibilityState === "hidden" ||
        !navigator.onLine
      )
        return;
      const entries = mailAccountPool.list();
      for (const [index, entry] of entries.entries()) {
        if (isStopped()) return;
        await new Promise<void>((resolve) => {
          timer = setTimeout(resolve, index * 1_500);
        });
        if (isStopped()) return;
        await entry.sync(reason);
      }
    };
    const onWake = (reason: "visibility" | "online") => {
      if (reason === "visibility" && document.visibilityState === "hidden")
        return;
      void runStaggered(reason);
    };
    const onVisibility = () => onWake("visibility");
    const onOnline = () => onWake("online");
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    const interval = window.setInterval(
      () => void runStaggered("poll"),
      60_000,
    );
    return () => {
      lifecycle.abort();
      if (timer !== null) clearTimeout(timer);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
    };
  }, [activeScope, demoMode]);

  return null;
}
