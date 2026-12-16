import { appBasePath } from "@agent-native/core/client/api-path";
import { actionErrorCode, callAction } from "@agent-native/core/client/hooks";
import { isNetworkLevelFailure } from "@agent-native/core/client/use-action";
import {
  addSurfaceVisibilityListener,
  isSurfaceHidden,
} from "@agent-native/core/surface-visibility";
import { QueryClientContext } from "@tanstack/react-query";
import {
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { z } from "zod";

import type { GmailOutboxThreadState } from "../../actions/get-gmail-outbox-thread-state.js";
import {
  configuredInboxSplits,
  resolveInboxSplitId,
} from "../../shared/configured-inbox-splits.js";
import type { InboxThreadsResult } from "../../shared/inbox-threads.js";
import type { MailConnectionState } from "../../shared/mail-connection-state.js";
import { MAIL_LOCAL_FIRST_PROBE_HEADER } from "../../shared/mail-feature-flags.js";
import { parseMailIdentityAliases } from "../../shared/mail-identity.js";
import { mailFirstPaintRowCount } from "../../shared/mail-list-viewport.js";
import { createDefaultMailSplitSettings } from "../../shared/mail-local-model.js";
import type {
  MailLabelReference,
  MailListState,
  MailSyncRequest,
  MailSplitConfiguration,
  MailSyncResponse,
  MailSyncProfile,
} from "../../shared/mail-local-types.js";
import { mailboxFolderQueries } from "../../shared/mail-provider-query.js";
import { compareThreadOrder } from "../../shared/mail-thread-order.js";
import type { InboxThreadDetailResult } from "../../shared/thread-detail.js";
import { resolveMailViewerIdentity } from "../components/mail/inbox-query-cache.js";
import { mailAccountPool } from "../lib/mail-account-pool.js";
import { callInteractiveMailAction } from "../lib/mail-action-hooks";
import { MAIL_INBOX_PUSH_EVENT } from "../lib/mail-inbox-push-events.js";
import {
  captureMailAccountProfileVersions,
  findCachedMailProfile,
  prepareMailProfileRefresh,
  readActiveMailConnection,
  readCachedMailInboxPreview,
  recordActiveMailConnection,
} from "../lib/mail-local-database.js";
import {
  clearMailLocalScope,
  ensureMailLocalScopeAvailable,
} from "../lib/mail-local-lifecycle.js";
import {
  MailCacheClosedError,
  MailListContentionError,
  MailLocalStore,
  type MailLocalTransport,
  isProviderRateLimit,
  type MailLocalSnapshot,
} from "../lib/mail-local-store.js";
import { isMailReadCancelled } from "../lib/mail-read-cancellation.js";
import {
  readCachedSplitConfiguration,
  withCachedSplitConfiguration,
  writeCachedSplitConfiguration,
} from "../lib/mail-split-config-cache.js";
import {
  mailListIdToSwrScope,
  readMailSwrLabels,
  readMailSwrList,
  toInboxThreadItemsFromSwr,
  toMailSwrInboxSummaries,
  writeMailSwrDefaultAccount,
  writeMailSwrLabels,
  writeMailSwrList,
} from "../lib/mail-swr-cache.js";

const EMPTY_SNAPSHOT: MailLocalSnapshot = {
  revision: 0,
  status: "opening",
  configuration: {
    accountEmail: "",
    settings: createDefaultMailSplitSettings(),
    labels: [],
  },
  lists: new Map(),
  progress: new Map(),
  splits: [],
  error: null,
  initialSyncComplete: false,
  bodies: new Map(),
  historyId: null,
};
const getEmptySnapshot = () => EMPTY_SNAPSHOT;

/**
 * A scan in progress can publish a snapshot whose list is momentarily empty
 * (the list is rebuilt, not merged), which blanks the inbox for seconds and
 * reads as a reset. Hold the last non-empty page for the same list until the
 * scan completes; a genuinely empty list still shows empty once coverage is
 * complete, and searches are never held.
 */
/**
 * A lost or revoked provider connection needs a reconnect, not a retry: the
 * original surfaces it as "Reconnect required" and retrying
 * an unavailable connection can never succeed. `gmail_connection_unavailable`
 * used to fall through to the generic Try again state with an empty inbox
 * (team-QA triage 11/4 #4).
 */
export function mailNeedsReconnect(
  errorCode: string | undefined,
  status: string | undefined,
): boolean {
  return (
    errorCode === "gmail_reconnect_required" ||
    errorCode === "gmail_connection_unavailable" ||
    status === "needs_reauth"
  );
}

export function holdInboxItemsWhileScanning<
  T extends { threadId: string; date: string },
>({
  held,
  raw,
  key,
  searching,
  complete,
  error,
  interrupted = false,
  remember,
  routable,
  selectedThreadId,
}: {
  held: { key: string; items: ReadonlyArray<T> };
  raw: ReadonlyArray<T>;
  key: string;
  searching: boolean;
  complete: boolean;
  error: boolean;
  interrupted?: boolean;
  remember: (next: { key: string; items: ReadonlyArray<T> }) => void;
  /**
   * Whether a held row may still be shown for this list. A row the reader moved
   * out (archived, trashed, relabelled) is no longer part of the list's route in
   * the cache, and holding it is what made an archived row stay on screen until
   * the list was reopened. A thread the cache has no record of yet is still held:
   * that is the half-rebuilt list this hold exists for.
   */
  routable?: (threadId: string) => boolean;
  selectedThreadId?: string | null;
}): T[] {
  const seen = new Map<string, "current" | "held">();
  const rows = raw.filter(({ threadId }) => {
    if (seen.has(threadId)) return false;
    seen.set(threadId, "current");
    return true;
  });
  if (rows.length > 0) remember({ key, items: rows });
  const scanning = !searching && (!complete || interrupted) && !error;
  if (!scanning || held.key !== key) return rows;
  // A scan can leave gaps in the rebuilt list. Keep routed rows to fill them
  // without indexing the current list again or sorting the raw snapshot.
  const merged = rows.slice();
  for (const item of held.items) {
    const { threadId } = item;
    const source = seen.get(threadId);
    if (source === "current") continue;
    if (threadId !== selectedThreadId && !(routable?.(threadId) ?? true))
      continue;
    if (source === "held") continue;
    seen.set(threadId, "held");
    merged.push(item);
  }
  merged.sort((left, right) =>
    compareThreadOrder(
      { sort: Date.parse(left.date), id: left.threadId },
      { sort: Date.parse(right.date), id: right.threadId },
    ),
  );
  remember({ key, items: merged });
  return merged;
}

export function inboxRowsBeforeStoreOpens<T>(
  storeItems: readonly T[] | undefined,
  cachedRows: readonly T[] | undefined,
  opening: boolean,
): readonly T[] {
  if (storeItems && (storeItems.length || !opening)) return storeItems;
  return cachedRows ?? storeItems ?? [];
}

/**
 * Every store publish rebuilds the hook result; handing consumers the previous
 * array when no row object changed keeps their memoised work and renders idle.
 */
export function reuseUnchangedItems<T>(
  previous: ReadonlyArray<T>,
  next: ReadonlyArray<T>,
): ReadonlyArray<T> {
  return previous.length === next.length &&
    next.every((item, index) => item === previous[index])
    ? previous
    : next;
}

/** How often a first open re-reads the profile while the mailbox syncs. */
const MAILBOX_SYNCING_RETRY_MS = 3_000;
const MAILBOX_SYNCING_MAX_ATTEMPTS = 4;
const MAILBOX_SYNCING_RETRY_MAX_MS = 60_000;
const LOST_CONNECTION_RETRY_MS = 500;

export function mailboxSyncingRetryDelayMs(attempt: number): number {
  const exponent = Math.min(Math.max(attempt - 1, 0), 8);
  return Math.min(
    MAILBOX_SYNCING_RETRY_MS * 2 ** exponent,
    MAILBOX_SYNCING_RETRY_MAX_MS,
  );
}

export function lostConnectionRetryDelayMs(attempt: number): number {
  return LOST_CONNECTION_RETRY_MS * 2 ** (attempt - 1);
}

function waitForVisibleSurface(signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.reject(signal.reason);
  if (!isSurfaceHidden()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      unsubscribe();
      signal.removeEventListener("abort", abort);
    };
    const abort = () => {
      cleanup();
      reject(signal.reason);
    };
    const unsubscribe = addSurfaceVisibilityListener(() => {
      if (isSurfaceHidden()) return;
      cleanup();
      resolve();
    });
    signal.addEventListener("abort", abort, { once: true });
  });
}

function resolvedListId(listId: string, snapshot: MailLocalSnapshot): string {
  if (listId.startsWith("folder:")) return listId;
  return resolveInboxSplitId(
    listId,
    configuredInboxSplits(snapshot.configuration.settings, snapshot.splits),
    snapshot.configuration.settings.splits,
  );
}

function renderedThreadIds(): string[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>(
      ".mail-row-shell[data-mail-thread-id]",
    ),
  )
    .map((row) => row.dataset.mailThreadId)
    .filter((id): id is string => Boolean(id))
    .slice(0, 100);
}

// One foreground read per mailbox push burst while background sync is paused.
const PAUSED_PUSH_REFRESH_GAP_MS = 15_000;

const archiveCompletion = z.object({
  tool: z.literal("manage-gmail-thread"),
  completedSideEffect: z.literal(true),
  isError: z.literal(false),
  writeId: z.string().uuid(),
});

export function useMailLocalInbox({
  enabled,
  deferBackgroundPaging = false,
  probe = false,
  sessionStatus,
  userId: sessionUserId,
  orgId: sessionOrgId,
  accountEmail,
  connectionState,
  listId,
  selectedThreadId = null,
  bodyThreadId = selectedThreadId,
  observeAllBodies = true,
  searchQuery,
}: {
  enabled: boolean;
  deferBackgroundPaging?: boolean;
  probe?: boolean;
  sessionStatus: string;
  userId: string | null | undefined;
  orgId: string | null | undefined;
  accountEmail: string;
  connectionState: MailConnectionState | undefined;
  listId: string;
  selectedThreadId?: string | null;
  bodyThreadId?: string | null;
  observeAllBodies?: boolean;
  searchQuery: string;
}) {
  // Muted and Snippets render through their own data sources.
  const syncListId =
    listId === "folder:muted" || listId === "folder:snippets"
      ? "inbox"
      : listId;
  const queryClient = useContext(QueryClientContext);
  const visibleListId = useRef(syncListId);
  visibleListId.current = syncListId;
  const backgroundPaging = useRef<Promise<void> | null>(null);
  useEffect(() => {
    if (!deferBackgroundPaging) return;
    let resumePaging = () => {};
    backgroundPaging.current = new Promise<void>((resolve) => {
      resumePaging = resolve;
    });
    return () => {
      backgroundPaging.current = null;
      resumePaging();
    };
  }, [deferBackgroundPaging]);
  const accounts = connectionState?.accounts ?? [];
  const rawAccountEmail = accountEmail.trim();
  const chosenAccount =
    rawAccountEmail.toLowerCase() ||
    (accounts.length === 1 ? accounts[0]!.accountEmail.toLowerCase() : "");
  const splitConfigQueryAccount = rawAccountEmail || chosenAccount;
  const account = accounts.find(
    (candidate) => candidate.accountEmail.toLowerCase() === chosenAccount,
  );
  const viewerIdentity = resolveMailViewerIdentity(
    sessionStatus,
    sessionUserId,
    sessionOrgId,
  );
  const viewerVerified = viewerIdentity.state === "verified";
  const hasLocalViewer = viewerIdentity.state !== "none";
  const userId = hasLocalViewer ? viewerIdentity.userId : null;
  const orgId = hasLocalViewer ? viewerIdentity.orgId : null;
  const cachedLabels = useMemo(
    () =>
      readMailSwrLabels({
        ownerId: userId,
        orgId,
        accountEmail: chosenAccount,
      }),
    [chosenAccount, orgId, userId],
  );
  const rememberLabels = useCallback(
    (accountEmail: string, labels: readonly MailLabelReference[]) => {
      if (accountEmail.trim().toLowerCase() !== chosenAccount) return;
      writeMailSwrLabels(
        { ownerId: userId, orgId, accountEmail: chosenAccount },
        labels,
      );
    },
    [chosenAccount, orgId, userId],
  );
  const readable =
    enabled &&
    hasLocalViewer &&
    Boolean(
      account &&
      account.status !== "needs_reauth" &&
      account.status !== "disabled",
    );
  const verified = readable && viewerVerified;
  const sessionPhase =
    readable && sessionStatus === "loading" ? "authenticated" : sessionStatus;
  const sessionVerifiedRef = useRef(viewerVerified);
  sessionVerifiedRef.current = viewerVerified;
  const openSessionGate = useRef<(() => void) | null>(null);
  const scopeIdentity = readable
    ? JSON.stringify([userId, orgId ?? null, chosenAccount])
    : null;
  const [state, setState] = useState<{
    identity: string;
    store: MailLocalStore;
    profileVerified: boolean;
  } | null>(null);
  const [startupPreview, setStartupPreview] = useState<{
    activation: string;
    listId: string;
    items: readonly InboxThreadsResult["items"][number][];
  } | null>(null);
  const [failure, setFailure] = useState<{
    identity: string | null;
    error: unknown;
  } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [retryGeneration, setRetryGeneration] = useState(0);
  const [profileRetryScope, setProfileRetryScope] = useState<string | null>(
    null,
  );
  // A store closed under a read (scope change, another tab clearing the cache) is reopened and
  // the read retried by the activation effect. Only a second close without an open in between
  // is a failure the reader sees, so a real fault is never turned into an empty list.
  const closedReopens = useRef(0);
  const reopening = useRef<MailLocalStore | null>(null);
  const replacedConnection = useRef<string | null>(null);
  const deviceConnection = useRef<{
    activation: string;
    connectionId: string;
  } | null>(null);
  const reportReadFailure = (
    readStore: MailLocalStore,
    scope: string,
    scopeKey: string | null,
    error: unknown,
  ) => {
    if (currentActivationScope.current !== scope) return;
    if (error instanceof MailListContentionError) return;
    if (
      error instanceof MailCacheClosedError ||
      readStore.getSnapshot().status === "closed"
    ) {
      // Several reads fail together when one store closes; they share one reopen.
      if (reopening.current === readStore) return;
      if (closedReopens.current < 1) {
        closedReopens.current += 1;
        reopening.current = readStore;
        setRetryGeneration((value) => value + 1);
        return;
      }
    }
    if (!isMailReadCancelled(error)) setFailure({ identity: scopeKey, error });
  };
  const policyFailure = useRef<{
    identity: string | null;
    error: unknown | null;
  }>({ identity: scopeIdentity, error: null });
  if (policyFailure.current.identity !== scopeIdentity)
    policyFailure.current = { identity: scopeIdentity, error: null };
  const activationScope = JSON.stringify([
    scopeIdentity,
    readable,
    sessionPhase,
    probe,
    retryGeneration,
  ]);
  const currentActivationScope = useRef(activationScope);
  /**
   * Interactive admissions left for the list the reader is looking at: one per
   * store open, plus one for each explicit refetch. A restored, previously
   * synced inbox never sends a first page, so keying this on "first-ever page"
   * sent every open refresh out plain and foreground-only refused it.
   */
  const foregroundRefreshAllowance = useRef(1);
  const foregroundListPageAllowance = useRef(0);
  // The open's one interactive first page and configuration read. A reader's
  // Try again re-arms them: a retried open is foreground work like the open,
  // and under a foreground-only pause a background retry is always refused.
  const bootstrapAllowance = useRef({ page: true, configuration: true });
  currentActivationScope.current = activationScope;
  const priorViewer = useRef<{
    ownerId: string;
    orgId: string | null;
    accountEmail: string;
  } | null>(null);
  const pooledStore =
    readable && userId && chosenAccount
      ? mailAccountPool.getAccount(userId, orgId ?? null, chosenAccount)?.store
      : undefined;
  const store =
    state?.identity === scopeIdentity ? state.store : (pooledStore ?? null);
  // A mounted Desktop pane can receive an explicit tool completion while
  // hidden. Verify this one write against local SQL, without waking sync.
  useEffect(() => {
    if (!verified || !store || store.scope.accountEmail !== chosenAccount)
      return;
    const pending = new Set<string>();
    let active = true;
    const onDone = (event: Event) => {
      const parsed = archiveCompletion.safeParse((event as CustomEvent).detail);
      if (!parsed.success) return;
      const { writeId } = parsed.data;
      if (pending.has(writeId) || store.hasSettledMutation(writeId)) return;
      pending.add(writeId);
      void callAction<GmailOutboxThreadState>(
        "get-gmail-outbox-thread-state",
        { accountEmail: chosenAccount, clientMutationId: writeId },
        { method: "POST", uiOnly: true },
      )
        .then((result) => {
          if (
            !active ||
            result.accountEmail !== chosenAccount ||
            result.connectionId !== store.scope.connectionId ||
            result.clientMutationId !== writeId ||
            result.completedArchiveCreatedAt === undefined
          )
            return;
          return store.settleRemoteArchive(
            writeId,
            result.completedArchiveCreatedAt,
            result.facts,
          );
        })
        .catch(() => {
          // An expired receipt or concurrent edit defers to normal visible sync.
        })
        .finally(() => pending.delete(writeId));
    };
    window.addEventListener("agent-native:tool-done", onDone);
    return () => {
      active = false;
      window.removeEventListener("agent-native:tool-done", onDone);
    };
  }, [chosenAccount, store, verified]);
  const [subscribedSnapshot, setSubscribedSnapshot] = useState(() => ({
    store,
    snapshot: store ? store.getSnapshot() : getEmptySnapshot(),
  }));
  useEffect(() => {
    if (!store) {
      setSubscribedSnapshot((previous) =>
        previous.store === null && previous.snapshot === EMPTY_SNAPSHOT
          ? previous
          : { store: null, snapshot: getEmptySnapshot() },
      );
      return;
    }
    let lastPublished: MailLocalSnapshot | undefined;
    const sync = (bodyOnly?: true) => {
      const next = store.getSnapshot();
      if (
        bodyOnly &&
        !observeAllBodies &&
        lastPublished &&
        (!bodyThreadId ||
          lastPublished.bodies.get(bodyThreadId) ===
            next.bodies.get(bodyThreadId))
      ) {
        return;
      }
      lastPublished = next;
      startTransition(() => {
        setSubscribedSnapshot((previous) =>
          previous.store === store && previous.snapshot === next
            ? previous
            : { store, snapshot: next },
        );
      });
    };
    sync();
    const unsubscribe = store.subscribe(sync);
    return () => {
      unsubscribe();
    };
  }, [store, bodyThreadId, observeAllBodies]);
  const storeSnapshot =
    subscribedSnapshot.store === store
      ? subscribedSnapshot.snapshot
      : store
        ? store.getSnapshot()
        : getEmptySnapshot();
  const splitCacheReadOwner = userId?.trim() || null;
  const splitCacheOwner = viewerVerified ? splitCacheReadOwner : null;
  const opening = storeSnapshot.status === "opening";
  const cachedSplitConfiguration = useMemo(
    () =>
      opening
        ? readCachedSplitConfiguration(chosenAccount, splitCacheReadOwner)
        : undefined,
    [opening, chosenAccount, splitCacheReadOwner],
  );
  const snapshot = useMemo(
    () => withCachedSplitConfiguration(storeSnapshot, cachedSplitConfiguration),
    [storeSnapshot, cachedSplitConfiguration],
  );
  useEffect(() => {
    if (!splitCacheOwner || storeSnapshot.status === "opening") return;
    writeCachedSplitConfiguration(storeSnapshot.configuration, splitCacheOwner);
  }, [splitCacheOwner, storeSnapshot.status, storeSnapshot.configuration]);
  const observedConnection = useRef({
    identity: scopeIdentity,
    updatedAt: account?.updatedAt,
  });
  useEffect(() => {
    const previous = observedConnection.current;
    const updatedAt = account?.updatedAt;
    if (previous.identity !== scopeIdentity || !previous.updatedAt) {
      observedConnection.current = { identity: scopeIdentity, updatedAt };
      return;
    }
    if (!updatedAt || Date.parse(updatedAt) <= Date.parse(previous.updatedAt))
      return;
    // A summary refetch alone does not renew credentials; OAuth rewrites the
    // connection timestamp. Consume it before opening so a failed retry stops.
    observedConnection.current = { identity: scopeIdentity, updatedAt };
    if (
      account?.status === "connected" &&
      store?.hasTerminalSyncFailure() &&
      !policyFailure.current.error
    )
      setRetryGeneration((generation) => generation + 1);
  }, [account?.status, account?.updatedAt, scopeIdentity, store]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    let opened: MailLocalStore | null = null;
    setFailure(null);
    if (!readable || !scopeIdentity || !userId) {
      setState(null);
      const previous = priorViewer.current;
      if (sessionPhase === "unauthenticated" || sessionPhase === "signing-out")
        mailAccountPool.disposeOwner(previous?.ownerId ?? userId ?? "");
      else if (
        previous &&
        (account?.status === "needs_reauth" ||
          account?.status === "disabled" ||
          (connectionState &&
            !accounts.some(
              (candidate) =>
                candidate.accountEmail.toLowerCase() === previous.accountEmail,
            )))
      )
        mailAccountPool.disposeAccount(
          previous.ownerId,
          previous.orgId,
          previous.accountEmail,
        );
      if (
        previous &&
        (sessionPhase === "unauthenticated" ||
          sessionPhase === "signing-out" ||
          account?.status === "needs_reauth" ||
          account?.status === "disabled" ||
          (connectionState &&
            !accounts.some(
              (candidate) =>
                candidate.accountEmail.toLowerCase() === previous.accountEmail,
            )))
      ) {
        void clearMailLocalScope(
          previous.ownerId,
          sessionPhase === "authenticated" ? previous.orgId : undefined,
          sessionPhase === "authenticated" ? previous.accountEmail : undefined,
        ).catch((error) => {
          if (active) setFailure({ identity: scopeIdentity, error });
        });
      }
      return () => {
        active = false;
        controller.abort();
      };
    }
    if (retryGeneration > 0)
      mailAccountPool.disposeAccount(userId, orgId ?? null, chosenAccount);
    priorViewer.current = {
      ownerId: userId,
      orgId: orgId ?? null,
      accountEmail: chosenAccount,
    };
    let resolveVerifiedProfile!: (profile: MailSyncProfile) => void;
    let rejectVerifiedProfile!: (error: unknown) => void;
    const verifiedProfile = new Promise<MailSyncProfile>((resolve, reject) => {
      resolveVerifiedProfile = resolve;
      rejectVerifiedProfile = reject;
    });
    void verifiedProfile.catch(() => {});
    const sessionGate = new Promise<void>((resolve) => {
      openSessionGate.current = resolve;
    });
    const releaseSessionGate = openSessionGate.current;
    if (sessionVerifiedRef.current) releaseSessionGate?.();
    void (async () => {
      bootstrapAllowance.current = { page: true, configuration: true };
      // A new store is a new open: it may admit one interactive refresh of the
      // visible list even though its cache is already complete.
      foregroundRefreshAllowance.current = 1;
      const assertActive = () => {
        if (!active || currentActivationScope.current !== activationScope)
          throw new DOMException(
            "The Mail account scope is closed.",
            "AbortError",
          );
        if (policyFailure.current.error)
          throw Object.assign(
            new Error("Mail access is blocked by workspace policy."),
            { errorCode: "gmail_domain_policy_blocked", status: 403 },
          );
      };
      const beforeProfileRead = async () => {
        await sessionGate;
        assertActive();
        await waitForVisibleSurface(controller.signal);
        assertActive();
        await opened?.waitForBackgroundNetwork();
        assertActive();
      };
      const probeHeaders = probe
        ? { headers: { [MAIL_LOCAL_FIRST_PROBE_HEADER]: "1" } }
        : {};
      const readProfileOnce = async (): Promise<MailSyncResponse> => {
        await beforeProfileRead();
        const read = isSurfaceHidden() ? callAction : callInteractiveMailAction;
        return read(
          "sync-mail-cache",
          { accountEmail: chosenAccount, mode: "profile", refresh: true },
          {
            method: "POST",
            uiOnly: true,
            ...probeHeaders,
            signal: controller.signal,
            beforeSend: beforeProfileRead,
          },
        );
      };
      const splitConfigQueryKey = [
        "action",
        "get-mail-split-config",
        { accountEmail: splitConfigQueryAccount },
        splitConfigQueryAccount,
      ] as const;
      // A cold open has no store until the profile lands, so the store's own
      // configuration read would queue behind the profile and then ahead of the
      // first page. The read needs only the account, so it starts with the
      // profile and the store's first read adopts it.
      let configurationPrefetch: Promise<MailSplitConfiguration> | null = null;
      const startConfigurationPrefetch = () => {
        if (!bootstrapAllowance.current.configuration || isSurfaceHidden())
          return;
        bootstrapAllowance.current.configuration = false;
        const read = (async () => {
          await beforeProfileRead();
          if (queryClient && !probe) {
            const fetched =
              await queryClient.fetchQuery<MailSplitConfiguration>({
                queryKey: splitConfigQueryKey,
                staleTime: retryGeneration === 0 ? 10_000 : 0,
                queryFn: ({ signal }) =>
                  callInteractiveMailAction<MailSplitConfiguration>(
                    "get-mail-split-config",
                    { accountEmail: chosenAccount },
                    {
                      method: "GET",
                      uiOnly: true,
                      signal,
                      beforeSend: beforeProfileRead,
                    },
                  ),
              });
            assertActive();
            return fetched;
          }
          return callInteractiveMailAction<MailSplitConfiguration>(
            "get-mail-split-config",
            { accountEmail: chosenAccount },
            {
              method: "GET",
              uiOnly: true,
              ...probeHeaders,
              signal: controller.signal,
              beforeSend: beforeProfileRead,
            },
          );
        })();
        void read.catch(() => {});
        configurationPrefetch = read;
      };
      const readProfile = async (): Promise<MailSyncProfile> => {
        let result: MailSyncResponse;
        for (let attempt = 1; ; attempt += 1) {
          try {
            result = await readProfileOnce();
            break;
          } catch (error) {
            const status = (error as { status?: unknown } | null)?.status;
            const lostConnection = isNetworkLevelFailure(error);
            if (
              (!lostConnection &&
                status !== 408 &&
                status !== 502 &&
                status !== 503 &&
                status !== 504 &&
                actionErrorCode(error) !== "gmail_background_deferred") ||
              controller.signal.aborted ||
              attempt >= MAILBOX_SYNCING_MAX_ATTEMPTS
            )
              throw error;
            setProfileRetryScope(activationScope);
            await new Promise((resolve) =>
              setTimeout(
                resolve,
                lostConnection
                  ? lostConnectionRetryDelayMs(attempt)
                  : mailboxSyncingRetryDelayMs(attempt),
              ),
            );
            assertActive();
          }
        }
        if (result.kind !== "profile")
          throw new Error("The Mail profile response is invalid.");
        if (result.accountEmail.trim().toLowerCase() !== chosenAccount)
          throw new Error(
            "The Mail profile does not match the selected account.",
          );
        if (!parseMailIdentityAliases(result.aliases, chosenAccount))
          throw new Error(
            "The Mail profile is missing verified alias metadata.",
          );
        return result;
      };
      let profileRateLimit: unknown = null;
      const activate = async (
        profile: MailSyncProfile,
      ): Promise<MailLocalStore | null> => {
        if (!active) return null;
        const storeController = new AbortController();
        const throwPolicyFailure = () => {
          const error = policyFailure.current.error;
          if (!error) return;
          if (error instanceof Error) throw error;
          throw new Error("Mail access is blocked by workspace policy.", {
            cause: error,
          });
        };
        const beforeStoreRead = async (priority = false) => {
          await sessionGate;
          storeController.signal.throwIfAborted();
          throwPolicyFailure();
          await waitForVisibleSurface(storeController.signal);
          storeController.signal.throwIfAborted();
          throwPolicyFailure();
          if (!priority) await transportStore.waitForBackgroundNetwork();
        };
        // Resolve against the store at send time: configuration can settle
        // before React has painted the newly selected split.
        const storeScope = {
          ownerId: userId,
          orgId: orgId ?? null,
          accountEmail: chosenAccount,
          connectionId: profile.connectionId,
        };
        let nextStore!: MailLocalStore;
        let transportStore!: MailLocalStore;
        const visibleCoverageListId = () =>
          transportStore.getCoverageListId(
            resolvedListId(visibleListId.current, transportStore.getSnapshot()),
          );
        const beforeBackgroundPage = async () => {
          while (backgroundPaging.current) {
            await backgroundPaging.current;
            storeController.signal.throwIfAborted();
          }
          await beforeStoreRead();
        };
        const transport: MailLocalTransport = {
          visibleThreadIds: () => renderedThreadIds(),
          visibleListIds: () => [visibleCoverageListId()],
          visibleSplitListId: () =>
            resolvedListId(visibleListId.current, transportStore.getSnapshot()),
          withHistoryRefresh: async (run) => {
            const foreground =
              active &&
              currentActivationScope.current === activationScope &&
              !isSurfaceHidden() &&
              foregroundRefreshAllowance.current > 0;
            if (foreground) assertActive();
            if (foreground) {
              await verifiedProfile;
              assertActive();
            }
            if (foreground) foregroundRefreshAllowance.current -= 1;
            await run(foreground);
          },
          sync: async (request: MailSyncRequest, options) => {
            await beforeStoreRead();
            if (
              request.mode === "page" &&
              mailboxFolderQueries.has(request.listId)
            ) {
              // A verified store can still lead another tab's folder reads
              // after this tab switches accounts. Disposal ends that lease.
              const verified = await verifiedProfile;
              storeController.signal.throwIfAborted();
              if (verified.connectionId !== storeScope.connectionId)
                throw new MailCacheClosedError();
            }
            // Unrelated, hidden and continuation reads share this transport;
            // only the matched visible first page spends the bootstrap slot.
            const bootstrapPage =
              bootstrapAllowance.current.page &&
              request.mode === "page" &&
              request.accountEmail.trim().toLowerCase() === chosenAccount &&
              !request.pageToken &&
              request.listId === visibleCoverageListId() &&
              !isSurfaceHidden();
            if (bootstrapPage) bootstrapAllowance.current.page = false;
            const scopedHistoryRefresh =
              options?.historyRefresh === true &&
              request.accountEmail.trim().toLowerCase() === chosenAccount &&
              !isSurfaceHidden() &&
              (request.mode === "history" ||
                request.mode === "profile" ||
                (request.mode === "page" &&
                  !request.pageToken &&
                  request.listId === visibleCoverageListId()));
            const requestedListPage =
              request.mode === "page" &&
              request.accountEmail.trim().toLowerCase() === chosenAccount &&
              foregroundListPageAllowance.current > 0 &&
              request.listId === visibleCoverageListId() &&
              !isSurfaceHidden();
            if (requestedListPage) foregroundListPageAllowance.current -= 1;
            // The store's bounded fill of a split that a page left nearly
            // empty: foreground, or a paused deployment refuses it.
            const visibleFill =
              options?.visibleFill === true &&
              request.mode === "page" &&
              request.accountEmail.trim().toLowerCase() === chosenAccount &&
              request.listId === visibleCoverageListId() &&
              !isSurfaceHidden();
            // A requested page spends its own admission, not the open history refresh.
            const visibleRefresh =
              !bootstrapPage &&
              !requestedListPage &&
              foregroundRefreshAllowance.current > 0 &&
              request.mode === "page" &&
              request.listId === visibleCoverageListId() &&
              !request.pageToken &&
              request.accountEmail.trim().toLowerCase() === chosenAccount &&
              !isSurfaceHidden();
            if (visibleRefresh) foregroundRefreshAllowance.current -= 1;
            const reconciliation =
              options?.reconciliation === true &&
              request.mode === "thread" &&
              request.accountEmail.trim().toLowerCase() === chosenAccount &&
              !isSurfaceHidden();
            const read =
              reconciliation ||
              bootstrapPage ||
              visibleRefresh ||
              requestedListPage ||
              visibleFill ||
              scopedHistoryRefresh
                ? callInteractiveMailAction
                : callAction;
            const listHeight =
              document.querySelector<HTMLElement>(
                ".mail-density-list",
              )?.clientHeight;
            const prioritized =
              request.mode === "page" &&
              (bootstrapPage ||
                visibleRefresh ||
                requestedListPage ||
                visibleFill) &&
              listHeight
                ? {
                    ...request,
                    visibleRowCount: mailFirstPaintRowCount(listHeight),
                  }
                : request.mode === "history"
                  ? { ...request, visibleThreadIds: renderedThreadIds() }
                  : request;
            return read("sync-mail-cache", prioritized, {
              method: "POST",
              uiOnly: true,
              ...probeHeaders,
              signal: storeController.signal,
              beforeSend:
                request.mode === "page" && read === callAction
                  ? beforeBackgroundPage
                  : beforeStoreRead,
            });
          },
          configuration: async () => {
            await beforeStoreRead();
            const prefetched = configurationPrefetch;
            configurationPrefetch = null;
            if (prefetched) return prefetched;
            const bootstrapConfiguration =
              bootstrapAllowance.current.configuration && !isSurfaceHidden();
            bootstrapAllowance.current.configuration = false;
            const read = bootstrapConfiguration
              ? callInteractiveMailAction
              : callAction;
            const result = await read<MailSplitConfiguration>(
              "get-mail-split-config",
              { accountEmail: chosenAccount },
              {
                method: "GET",
                uiOnly: true,
                ...probeHeaders,
                signal: storeController.signal,
                beforeSend: beforeStoreRead,
              },
            );
            if (queryClient) {
              queryClient.setQueryData(splitConfigQueryKey, result);
            }
            return result;
          },
          prefetchBody: async (threadId, options) => {
            const verified = await verifiedProfile;
            if (!active)
              throw new DOMException(
                "The Mail account scope is closed.",
                "AbortError",
              );
            if (verified.connectionId !== nextStore.scope.connectionId)
              throw new Error("The Mail connection changed before prefetch.");
            return callAction<InboxThreadDetailResult>(
              "prefetch-mail-thread",
              {
                accountEmail: chosenAccount,
                threadId,
                connectionId: nextStore.scope.connectionId,
              },
              {
                method: "POST",
                uiOnly: true,
                ...probeHeaders,
                signal: storeController.signal,
                beforeSend:
                  options?.priority === true
                    ? () => beforeStoreRead(true)
                    : beforeBackgroundPage,
              },
            );
          },
        };
        let created: MailLocalStore | undefined;
        const retained = await mailAccountPool.open(storeScope, profile, () => {
          created = new MailLocalStore(storeScope, transport);
          nextStore = created;
          transportStore = created;
          return {
            scope: storeScope,
            store: created,
            transport,
            sync: async () => nextStore.requestPushSync(),
            dispose: () => storeController.abort(),
          };
        });
        if (controller.signal.aborted) return null;
        nextStore = retained.store;
        transportStore = retained.store;
        if (created !== retained.store) {
          const updated = mailAccountPool.updateTransport({
            scope: storeScope,
            transport,
            sync: async () => nextStore.requestPushSync(),
            dispose: () => storeController.abort(),
          });
          if (!updated) throw new MailCacheClosedError();
        }
        if (profileRateLimit)
          retained.store.observeProviderFailure(profileRateLimit);
        opened = retained.store;
        setState({
          identity: scopeIdentity,
          store: retained.store,
          profileVerified: false,
        });
        return retained.store;
      };
      // The request goes out first: nothing it needs waits on the cache or on
      // a cross-tab lock another Mail tab may be holding.
      const expectedConnectionId = readActiveMailConnection(
        userId,
        orgId ?? null,
        chosenAccount,
      );
      startConfigurationPrefetch();
      const profileRead = readProfile().finally(() => {
        if (active) setProfileRetryScope(null);
      });
      void profileRead.catch((error) => {
        if (!active || !isProviderRateLimit(error)) return;
        profileRateLimit = error;
        opened?.observeProviderFailure(error);
        if (currentActivationScope.current === activationScope)
          setFailure({ identity: scopeIdentity, error });
      });
      await ensureMailLocalScopeAvailable(userId, orgId ?? null, chosenAccount);
      const cached = await findCachedMailProfile(
        userId,
        orgId ?? null,
        chosenAccount,
      );
      deviceConnection.current = cached
        ? { activation: activationScope, connectionId: cached.connectionId }
        : null;
      if (cached && !controller.signal.aborted) {
        const listId = visibleListId.current;
        const previewScope = {
          ownerId: userId,
          orgId: orgId ?? null,
          accountEmail: chosenAccount,
          connectionId: cached.connectionId,
        };
        void sessionGate
          .then(() =>
            active && sessionVerifiedRef.current
              ? readCachedMailInboxPreview(
                  previewScope,
                  cached,
                  listId,
                  mailFirstPaintRowCount(window.innerHeight),
                )
              : [],
          )
          .then((items) => {
            if (
              active &&
              currentActivationScope.current === activationScope &&
              items.length
            )
              setStartupPreview({ activation: activationScope, listId, items });
          })
          .catch(() => {
            if (active) setStartupPreview(null);
          });
      }
      const restored = cached ? await activate(cached) : null;
      if (!active) return;
      const observedProfileVersions = await captureMailAccountProfileVersions(
        userId,
        orgId ?? null,
        chosenAccount,
      );
      if (!active) return;
      const profile = await profileRead;
      if (!active) return;
      await ensureMailLocalScopeAvailable(userId, orgId ?? null, chosenAccount);
      const expectedProfileVersion = await prepareMailProfileRefresh(
        {
          ownerId: userId,
          orgId: orgId ?? null,
          accountEmail: chosenAccount,
          connectionId: profile.connectionId,
        },
        profile,
        observedProfileVersions,
      );
      if (!active) return;
      if (!cached) {
        const activated = await activate(profile);
        if (active && activated) {
          await activated.updateProfile(profile, expectedProfileVersion);
          await activated.assertPersistedProfile(profile);
          await recordActiveMailConnection(
            {
              ownerId: userId,
              orgId: orgId ?? null,
              accountEmail: chosenAccount,
              connectionId: profile.connectionId,
            },
            profile,
            expectedConnectionId,
          );
        }
      } else if (cached.connectionId !== profile.connectionId && active) {
        replacedConnection.current = scopeIdentity;
        mailAccountPool.disposeAccount(userId, orgId ?? null, chosenAccount);
        restored?.close();
        const activated = await activate(profile);
        if (active && activated) {
          await activated.updateProfile(profile, expectedProfileVersion);
          await activated.assertPersistedProfile(profile);
          await recordActiveMailConnection(
            {
              ownerId: userId,
              orgId: orgId ?? null,
              accountEmail: chosenAccount,
              connectionId: profile.connectionId,
            },
            profile,
            expectedConnectionId,
          );
        }
      } else if (restored && active) {
        const hadRecoverableError =
          restored.getSnapshot().status === "error" &&
          !restored.hasTerminalSyncFailure();
        await restored.updateProfile(profile, expectedProfileVersion);
        if (!controller.signal.aborted) {
          await recordActiveMailConnection(
            {
              ownerId: userId,
              orgId: orgId ?? null,
              accountEmail: chosenAccount,
              connectionId: profile.connectionId,
            },
            profile,
            expectedConnectionId,
          );
          if (
            hadRecoverableError &&
            restored.getSnapshot().status === "error"
          ) {
            resolveVerifiedProfile(profile);
            foregroundRefreshAllowance.current = Math.max(
              1,
              foregroundRefreshAllowance.current,
            );
            void restored.syncHistory().catch((error) => {
              reportReadFailure(
                restored,
                activationScope,
                scopeIdentity,
                error,
              );
            });
          }
        }
      }
      if (active) {
        resolveVerifiedProfile(profile);
        setState((current) =>
          current?.store === opened
            ? { ...current, profileVerified: true }
            : current,
        );
      }
    })().catch((error) => {
      rejectVerifiedProfile(error);
      if (
        active &&
        currentActivationScope.current === activationScope &&
        !isMailReadCancelled(error)
      ) {
        if (actionErrorCode(error) === "gmail_domain_policy_blocked") {
          policyFailure.current.error = error;
          opened?.observeProviderFailure(error);
        }
        setFailure({ identity: scopeIdentity, error });
      }
    });
    return () => {
      active = false;
      controller.abort();
      releaseSessionGate?.();
      rejectVerifiedProfile(controller.signal.reason);
    };
  }, [
    account?.status,
    activationScope,
    chosenAccount,
    orgId,
    probe,
    queryClient,
    readable,
    retryGeneration,
    scopeIdentity,
    sessionPhase,
    splitConfigQueryAccount,
    userId,
  ]);
  useEffect(() => {
    if (viewerVerified) openSessionGate.current?.();
  }, [viewerVerified, activationScope]);

  const error: unknown =
    (failure?.identity === scopeIdentity ? failure.error : snapshot.error) ??
    snapshot.rateLimit?.error ??
    null;
  const errorCode = actionErrorCode(error);
  const errorDetailsSource = (
    error as { details?: { source?: unknown } } | null | undefined
  )?.details?.source;
  const errorSource =
    typeof errorDetailsSource === "string" ? errorDetailsSource : undefined;
  const needsReauth = mailNeedsReconnect(errorCode, snapshot.status);
  const errorStatus = (error as { status?: unknown } | null)?.status;
  const accessFailure =
    needsReauth ||
    errorCode === "gmail_domain_policy_blocked" ||
    errorCode === "gmail_connection_changed" ||
    errorCode === "unauthenticated" ||
    errorStatus === 401 ||
    errorStatus === 403;
  const heldItems = useRef<{
    key: string;
    items: ReadonlyArray<InboxThreadsResult["items"][number]>;
  }>({
    key: "",
    items: [],
  });
  const returnedItems = useRef<
    ReadonlyArray<InboxThreadsResult["items"][number]>
  >([]);
  const effectiveListId = resolvedListId(listId, snapshot);
  const swrListScope = useMemo(
    () => (searchQuery ? null : mailListIdToSwrScope(effectiveListId)),
    [effectiveListId, searchQuery],
  );
  const listComplete =
    effectiveListId === "inbox" || effectiveListId.startsWith("folder:")
      ? snapshot.progress.get(effectiveListId)?.complete === true
      : snapshot.splits.some(
          (split) => split.id === effectiveListId && split.complete === true,
        );
  const swrStartupRows = useMemo(() => {
    const connectionMismatch =
      deviceConnection.current !== null &&
      store !== null &&
      deviceConnection.current.connectionId !== store.scope.connectionId;
    if (
      (store && !opening && (snapshot.initialSyncComplete || listComplete)) ||
      connectionMismatch ||
      !enabled ||
      !hasLocalViewer ||
      !userId ||
      !orgId ||
      !chosenAccount ||
      !swrListScope ||
      accessFailure
    ) {
      return undefined;
    }
    const cached = readMailSwrList(
      { ownerId: userId, orgId, accountEmail: chosenAccount },
      swrListScope,
    );
    return cached?.snapshot.threads.length
      ? toInboxThreadItemsFromSwr(cached.snapshot.threads)
      : undefined;
  }, [
    accessFailure,
    chosenAccount,
    enabled,
    hasLocalViewer,
    listComplete,
    opening,
    orgId,
    snapshot.initialSyncComplete,
    store,
    swrListScope,
    userId,
  ]);
  const heldThreadId =
    selectedThreadId &&
    !searchQuery &&
    store?.routesThreadToList(selectedThreadId, effectiveListId) === false
      ? selectedThreadId
      : null;
  const data = useMemo<InboxThreadsResult | undefined>(() => {
    if (!enabled || !hasLocalViewer || !connectionState) return undefined;
    const choices = accounts
      .filter(
        (candidate) =>
          candidate.status === "connected" ||
          candidate.status === "needs_reauth",
      )
      .map((candidate) => ({
        email: candidate.accountEmail,
        status:
          needsReauth && candidate.accountEmail.toLowerCase() === chosenAccount
            ? ("needs_reauth" as const)
            : (candidate.status as "connected" | "needs_reauth"),
      }));
    const startupRows =
      (!store || opening) &&
      !searchQuery &&
      !accessFailure &&
      startupPreview?.activation === activationScope &&
      startupPreview.listId === effectiveListId
        ? startupPreview.items
        : undefined;
    const connection: InboxThreadsResult["connection"] = !chosenAccount
      ? choices.length
        ? { status: "selection_required", accounts: choices }
        : { status: "not_connected" }
      : account?.status === "needs_reauth" || needsReauth
        ? {
            status: "needs_reauth",
            accountEmail: chosenAccount,
            accounts: choices,
          }
        : account && account.status !== "disabled"
          ? {
              status: "connected",
              accountEmail: chosenAccount,
              accounts: choices,
              canWrite: account.status === "connected" && account.canWrite,
              availability:
                account.status === "connected"
                  ? "online"
                  : account.status === "checking"
                    ? "checking"
                    : "offline",
            }
          : { status: "not_connected" };
    const splitId = listId.startsWith("folder:")
      ? resolveInboxSplitId("important", snapshot.splits)
      : effectiveListId;
    const pageProgress = snapshot.progress.get(
      store?.getCoverageListId(effectiveListId) ?? effectiveListId,
    );
    const terminalIncomplete =
      (
        pageProgress as
          | (MailListState & { metadataTraversalComplete?: boolean })
          | undefined
      )?.metadataTraversalComplete === true;
    const nextCursor =
      listComplete || terminalIncomplete
        ? null
        : (pageProgress?.pageToken ?? null);
    const hasMore = Boolean(nextCursor);
    const storeItems = store?.getItems(effectiveListId, searchQuery);
    const showCachedWhileOpening =
      (opening || !snapshot.initialSyncComplete) &&
      replacedConnection.current !== scopeIdentity;
    const rawItems = inboxRowsBeforeStoreOpens(
      storeItems,
      startupRows ?? swrStartupRows,
      showCachedWhileOpening,
    );
    const cachedStandIn =
      Boolean(store) && showCachedWhileOpening && !storeItems?.length;
    // A scan in progress can publish a snapshot whose list is momentarily
    // empty (the list is rebuilt, not merged), which blanks Steve's inbox for
    // seconds and shows up as a "reset". Hold the last non-empty page for the
    // same list until the scan completes; a genuinely empty list still shows
    // empty once coverage is complete, and searches are never held.
    // The hold is per mailbox, per connection, per list: an account or
    // connection change must replace the rows, never carry them over.
    const holdKey = [
      userId ?? "",
      orgId ?? "",
      chosenAccount ?? "",
      store?.scope.connectionId ?? "",
      effectiveListId,
      searchQuery,
    ].join("\u0000");
    const items = holdInboxItemsWhileScanning({
      held: heldItems.current,
      raw: rawItems,
      key: holdKey,
      searching: Boolean(searchQuery),
      complete: listComplete,
      error: accessFailure,
      interrupted:
        (Boolean(error) || snapshot.providerPaused === true) && !accessFailure,
      selectedThreadId: heldThreadId,
      routable: (threadId) =>
        store?.routesThreadToList(threadId, effectiveListId) ?? true,
      remember: (next) => {
        if (!cachedStandIn) heldItems.current = next;
      },
    });
    const stableItems = reuseUnchangedItems(returnedItems.current, items);
    returnedItems.current = stableItems;
    return {
      source: "gmail",
      connection,
      splits: snapshot.splits.map((split) => ({
        ...split,
        ...(!split.complete &&
        snapshot.progress.get(store?.getCoverageListId(split.id) ?? split.id)
          ?.pageToken
          ? { hasMore: true }
          : {}),
      })),
      activeSplitId: splitId,
      items: stableItems as InboxThreadsResult["items"],
      page: { hasMore, nextCursor },
      sync: {
        status: error
          ? needsReauth
            ? "needs_reauth"
            : "error"
          : snapshot.initialSyncComplete
            ? "ready"
            : "initial",
        coverage: listComplete ? "complete" : "recent",
        hasMore,
        lastSyncedAt: null,
        ...(errorCode ? { errorCode } : {}),
        ...(errorSource ? { errorSource } : {}),
      },
    };
  }, [
    account,
    accessFailure,
    accounts,
    chosenAccount,
    connectionState,
    effectiveListId,
    enabled,
    hasLocalViewer,
    error,
    errorCode,
    errorSource,
    heldThreadId,
    listComplete,
    listId,
    needsReauth,
    opening,
    searchQuery,
    startupPreview,
    swrStartupRows,
    activationScope,
    snapshot.initialSyncComplete,
    snapshot.lists,
    snapshot.progress,
    snapshot.providerPaused,
    snapshot.splits,
    store,
  ]);
  useEffect(() => {
    if (
      !store ||
      !viewerVerified ||
      !userId ||
      !orgId ||
      !chosenAccount ||
      searchQuery ||
      accessFailure ||
      account?.status !== "connected" ||
      snapshot.status === "opening"
    ) {
      return;
    }
    const basePath = appBasePath();
    const scope = { ownerId: userId, orgId, accountEmail: chosenAccount };
    const now = Date.now();
    writeMailSwrDefaultAccount({ ownerId: userId, orgId }, chosenAccount, now);
    if (swrListScope) {
      const activeItems = store.getItems(effectiveListId, "");
      if (
        activeItems.length > 0 ||
        (listComplete && snapshot.initialSyncComplete)
      ) {
        writeMailSwrList(
          scope,
          swrListScope,
          toMailSwrInboxSummaries(activeItems, chosenAccount, basePath),
          now,
        );
      }
    }
    if (effectiveListId !== "inbox") {
      const inboxItems = store.getItems("inbox", "");
      if (inboxItems.length > 0) {
        writeMailSwrList(
          scope,
          { folder: "inbox", split: "" },
          toMailSwrInboxSummaries(inboxItems, chosenAccount, basePath),
          now,
          { updateDefaultAccount: false },
        );
      }
    }
  }, [
    accessFailure,
    account?.status,
    chosenAccount,
    effectiveListId,
    listComplete,
    orgId,
    searchQuery,
    snapshot.initialSyncComplete,
    snapshot.revision,
    snapshot.status,
    store,
    swrListScope,
    userId,
    viewerVerified,
  ]);
  const visibleList = listId.startsWith("folder:")
    ? syncListId
    : data?.activeSplitId;
  const visibleCoverageId = visibleList
    ? store?.getCoverageListId(visibleList)
    : undefined;
  const visibleCoverage = visibleCoverageId
    ? snapshot.progress.get(visibleCoverageId)
    : undefined;
  const visibleCoverageMirrorIncomplete =
    (visibleCoverage as { mirrorIncomplete?: boolean } | undefined)
      ?.mirrorIncomplete === true;
  const visibleListSettled = listId.startsWith("folder:")
    ? visibleCoverage?.complete === true
    : listComplete;
  const needsVisibleFirstPage =
    !visibleListSettled &&
    (!visibleCoverage ||
      (visibleCoverage.minSort === null &&
        !visibleCoverage.pageToken &&
        !visibleCoverageMirrorIncomplete));
  useEffect(() => {
    if (
      !store ||
      !visibleCoverageId ||
      !state?.profileVerified ||
      !snapshot.initialSyncComplete ||
      !needsVisibleFirstPage ||
      policyFailure.current.error
    )
      return;
    let active = true;
    foregroundListPageAllowance.current = 1;
    void store.ensureVisibleList(visibleCoverageId).catch((error) => {
      if (active)
        reportReadFailure(store, activationScope, scopeIdentity, error);
    });
    return () => {
      active = false;
    };
  }, [
    activationScope,
    listId,
    needsVisibleFirstPage,
    scopeIdentity,
    snapshot.initialSyncComplete,
    state?.profileVerified,
    store,
    visibleCoverageId,
  ]);
  const refetch = useCallback(
    async (options?: { restartRead?: boolean }) => {
      if (
        currentActivationScope.current !== activationScope ||
        isSurfaceHidden() ||
        !verified ||
        policyFailure.current.error ||
        actionErrorCode(store?.getSnapshot().error) ===
          "gmail_domain_policy_blocked"
      )
        return;
      if (options?.restartRead) {
        bootstrapAllowance.current = { page: true, configuration: true };
        setRetryGeneration((value) => value + 1);
        return;
      }
      if (
        store &&
        snapshot.status !== "closed" &&
        (!snapshot.initialSyncComplete || snapshot.status === "error") &&
        failure?.identity !== scopeIdentity
      ) {
        bootstrapAllowance.current = { page: true, configuration: true };
        if (store.retryInitialSync()) return;
      }
      if (
        !store ||
        snapshot.status === "closed" ||
        !snapshot.initialSyncComplete ||
        failure?.identity === scopeIdentity
      ) {
        setRetryGeneration((value) => value + 1);
        return;
      }
      // A folder read has no interval poll behind it, so its Try again reloads
      // the folder that failed instead of only running the inbox history walk.
      if (listId.startsWith("folder:")) {
        const coverageId = store.getCoverageListId(effectiveListId);
        const coverage = snapshot.progress.get(coverageId);
        if (
          !coverage ||
          coverage.complete !== true ||
          coverage.pageToken ||
          coverage.minSort === null
        ) {
          foregroundListPageAllowance.current = 1;
          try {
            await store.ensureVisibleList(coverageId);
          } catch (error) {
            reportReadFailure(store, activationScope, scopeIdentity, error);
          }
          return;
        }
      }
      foregroundRefreshAllowance.current = Math.max(
        1,
        foregroundRefreshAllowance.current,
      );
      await store.syncHistory({ retryFailedPending: true });
    },
    [
      activationScope,
      effectiveListId,
      failure?.identity,
      listId,
      scopeIdentity,
      snapshot.initialSyncComplete,
      snapshot.progress,
      snapshot.status,
      store,
      verified,
    ],
  );
  const awaitingProfile =
    !failure && (state?.identity !== scopeIdentity || !state.profileVerified);
  const lastVisibilityRefresh = useRef(-Infinity);
  useEffect(() => {
    lastVisibilityRefresh.current = -Infinity;
  }, [scopeIdentity]);
  useEffect(() => {
    let foreground = !isSurfaceHidden();
    return addSurfaceVisibilityListener(() => {
      const nextForeground = !isSurfaceHidden();
      const returned = !foreground && nextForeground;
      foreground = nextForeground;
      if (
        !returned ||
        !verified ||
        (awaitingProfile && store?.getSnapshot().status !== "closed") ||
        policyFailure.current.error ||
        Date.now() - lastVisibilityRefresh.current < 15_000
      )
        return;
      lastVisibilityRefresh.current = Date.now();
      if (!store || store.getSnapshot().status === "closed") {
        setRetryGeneration((value) => value + 1);
        return;
      }
      // Desktop chat focus leaves this document visible; only a hidden surface
      // returning spends a refresh, without closing its live IndexedDB handle.
      foregroundRefreshAllowance.current = 1;
      void store.syncHistory({ refreshProfile: true }).catch((error) => {
        reportReadFailure(store, activationScope, scopeIdentity, error);
      });
    });
  }, [activationScope, awaitingProfile, scopeIdentity, store, verified]);
  // With background sync paused the store drops mailbox pushes, so new mail
  // would wait for the reader's next action. A push while the reader is looking
  // is their mailbox changing in front of them: spend one foreground history
  // refresh, at most one per gap, and fold a burst into a single trailing read.
  useEffect(() => {
    if (!store || !verified) return;
    let lastPushRefresh = -Infinity;
    let trailing: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      trailing = null;
      if (
        isSurfaceHidden() ||
        policyFailure.current.error ||
        currentActivationScope.current !== activationScope ||
        store.getSnapshot().status === "closed" ||
        !store.getSnapshot().backgroundPaused
      )
        return;
      lastPushRefresh = Date.now();
      foregroundRefreshAllowance.current = 1;
      void store.syncHistory().catch((error) => {
        reportReadFailure(store, activationScope, scopeIdentity, error);
      });
    };
    const onPush = (event: Event) => {
      const pushed = (event as CustomEvent<{ accountEmail?: unknown }>).detail
        ?.accountEmail;
      if (pushed !== chosenAccount || !store.getSnapshot().backgroundPaused)
        return;
      if (trailing) return;
      const wait = lastPushRefresh + PAUSED_PUSH_REFRESH_GAP_MS - Date.now();
      if (wait <= 0) refresh();
      else trailing = setTimeout(refresh, wait);
    };
    window.addEventListener(MAIL_INBOX_PUSH_EVENT, onPush);
    return () => {
      window.removeEventListener(MAIL_INBOX_PUSH_EVENT, onPush);
      if (trailing) clearTimeout(trailing);
    };
  }, [activationScope, chosenAccount, scopeIdentity, store, verified]);
  useEffect(() => {
    if (state?.profileVerified) closedReopens.current = 0;
  }, [state?.profileVerified]);
  const loadMore = useCallback(async () => {
    if (!store || loadingMore) return;
    setLoadingMore(true);
    try {
      foregroundListPageAllowance.current = 1;
      const effectiveListId = listId.startsWith("folder:")
        ? syncListId
        : (data?.activeSplitId ?? listId);
      const coverageListId = store.getCoverageListId(effectiveListId);
      if (coverageListId === "inbox" && data?.page?.nextCursor) {
        await store.loadInboxContinuation(data.page.nextCursor);
        return;
      }
      store.resumeInboxScan();
      await store.loadList(
        coverageListId,
        (snapshot.lists.get(coverageListId)?.length ?? 0) + 100,
        // A folder page covers one bounded Gmail metadata batch. Let a
        // single scroll fill the requested window across those batches.
        mailboxFolderQueries.has(coverageListId) ? 10 : 1,
      );
    } catch (error) {
      reportReadFailure(store, activationScope, scopeIdentity, error);
    } finally {
      foregroundListPageAllowance.current = 0;
      setLoadingMore(false);
    }
  }, [
    activationScope,
    data?.activeSplitId,
    data?.page?.nextCursor,
    listId,
    loadingMore,
    scopeIdentity,
    snapshot.lists,
    store,
    syncListId,
  ]);
  const saveConfiguration = useCallback(
    async (settings: MailSplitConfiguration["settings"]) => {
      if (!store) throw new Error("A verified local Mail store is required.");
      const { revision, ...value } = settings;
      const current = store.getSnapshot().configuration;
      store.previewConfiguration({ ...current, settings });
      let configuration: MailSplitConfiguration;
      try {
        configuration = await callInteractiveMailAction(
          "update-mail-split-config",
          {
            accountEmail: chosenAccount,
            expectedRevision: revision,
            settings: value,
          },
          { method: "PUT" },
        );
      } catch (error) {
        store.previewConfiguration(null);
        throw error;
      }
      try {
        await store.setConfiguration(configuration);
      } catch (error) {
        store.previewConfiguration(null);
        throw error;
      }
      return configuration;
    },
    [chosenAccount, store],
  );
  return {
    cachedLabels,
    rememberLabels,
    data,
    store,
    snapshot,
    refetch,
    loadMore,
    loadingMore,
    saveConfiguration,
    visibleListSettled,
    profileRetryPending: profileRetryScope === activationScope,
    // A restored mailbox can open a cold folder before profile verification.
    // Keep it loading while the first-page read above waits for verification.
    visibleFirstPagePending: Boolean(
      enabled &&
      !error &&
      store &&
      state?.identity === scopeIdentity &&
      account?.status !== "error" &&
      navigator.onLine !== false &&
      snapshot.initialSyncComplete &&
      needsVisibleFirstPage &&
      !data?.items.length &&
      !policyFailure.current.error,
    ),
    isLoading: Boolean(
      enabled &&
      !error &&
      (!hasLocalViewer ||
        !connectionState ||
        (account?.status === "connected" &&
          !snapshot.initialSyncComplete &&
          !data?.items.length)),
    ),
    error,
  };
}
