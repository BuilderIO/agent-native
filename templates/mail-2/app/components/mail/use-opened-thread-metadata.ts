import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  normalizeMailConnectionAccountEmail,
  type MailConnectionState,
} from "../../../shared/mail-connection-state";
import type { SelectedGmailThreadMetadataResult } from "../../../shared/selected-gmail-thread-metadata";
import { actionErrorCode, useActionQuery } from "../../lib/mail-action-hooks";
import { isVerifiedMailViewer } from "./inbox-query-cache";
import {
  canReadSelectedGmailThread,
  getMailSelectionSyncStatus,
  type MailSelectionSyncState,
} from "./mail-thread-selection-sync";
import type { InboxThreadItem } from "./types";
import { isMissingThreadError } from "./use-missing-thread-exit";

const ACTION_NAME = "get-selected-gmail-thread-metadata";

// Statuses and typed codes whose identical retry cannot succeed. A refusal is
// remembered for the full authority/thread scope so a rerender, refocus, cache
// invalidation, or an A -> B -> A route cannot replay it.
const REFUSAL_STATUSES = new Set([401, 403, 409]);
const REFUSAL_ERROR_CODES = new Set([
  "unauthenticated",
  "mail_thread_not_selected",
  "mail_thread_not_found",
  "mail_connection_changed",
  "mail_thread_changed",
  "gmail_domain_policy_blocked",
]);

// Mirrors core action-failure-circuit's actionErrorStatus; kept local because
// the hooks barrel does not re-export it.
function errorStatus(error: unknown): number | undefined {
  const status = (error as { status?: unknown } | undefined)?.status;
  return typeof status === "number" ? status : undefined;
}

function isRefusalError(error: unknown): boolean {
  const status = errorStatus(error);
  if (status !== undefined && REFUSAL_STATUSES.has(status)) return true;
  const code = actionErrorCode(error);
  return code !== undefined && REFUSAL_ERROR_CODES.has(code);
}

// A just-sent or just-arrived thread reaches the store only when the background
// sync lands it, so "mailbox_syncing" is a wait, not a failure. Bounded so a
// thread that never syncs still ends in the manual Try again state.
const SYNCING_ERROR_CODE = "mailbox_syncing";
const SYNCING_RETRY_DELAYS_MS = [1_500, 2_500, 4_000];

function isSyncingError(error: unknown): boolean {
  return actionErrorCode(error) === SYNCING_ERROR_CODE;
}

function createRequestId(): string {
  return globalThis.crypto.randomUUID();
}

interface MetadataRequest {
  requestId: string;
  scopeKey: string;
  authorityKey: string;
  accountEmail: string;
  connectionId: string;
  threadId: string;
}

export interface OpenedThreadMetadataOptions {
  initialItem: InboxThreadItem | null;
  destination: "mail" | "calendar";
  source: "gmail" | "sample" | undefined;
  threadId: string | null;
  selectedId: string | null;
  accountEmail: string | undefined;
  connection: MailConnectionState["accounts"][number] | undefined;
  connectionPending?: boolean;
  viewerId: string | null | undefined;
  orgId: string | null | undefined;
  sessionStatus: string;
  selection: MailSelectionSyncState;
  onMissing?: (threadId: string) => void;
}

export interface OpenedThreadMetadataResult {
  item: InboxThreadItem | null;
  loading: boolean;
  error: boolean;
  retry: (() => void) | undefined;
}

/**
 * Recovers the metadata row for an explicitly opened Gmail conversation when the
 * inbox list has not (yet) supplied it. This is a read-only UI concern: it never
 * fetches bodies, never persists anything, and never loosens the existing
 * source/application-state guards. Recovery only starts for a confirmed open
 * route in an authorized Gmail Mail scope, and a terminal refusal is remembered
 * for the authority/thread scope so it cannot be replayed.
 */
export function useOpenedThreadMetadata(
  options: OpenedThreadMetadataOptions,
): OpenedThreadMetadataResult {
  const {
    initialItem: providedInitialItem,
    destination,
    source,
    threadId,
    selectedId,
    accountEmail,
    connection,
    connectionPending = false,
    viewerId,
    orgId,
    sessionStatus,
    selection,
    onMissing,
  } = options;
  const onMissingRef = useRef(onMissing);
  onMissingRef.current = onMissing;

  const normalizedAccountEmail = accountEmail?.trim()
    ? normalizeMailConnectionAccountEmail(accountEmail)
    : null;
  const matchingConnection =
    connection &&
    normalizedAccountEmail &&
    normalizeMailConnectionAccountEmail(connection.accountEmail) ===
      normalizedAccountEmail
      ? connection
      : undefined;
  const connectedAccountKnown = matchingConnection?.status === "connected";
  const connectionId =
    connectedAccountKnown && matchingConnection?.connectionId
      ? matchingConnection.connectionId
      : undefined;
  const connectedAccountMissingId = connectedAccountKnown && !connectionId;

  const verifiedViewer = isVerifiedMailViewer(sessionStatus, viewerId, orgId);
  const openRoute =
    destination === "mail" && threadId !== null && threadId === selectedId;
  const openIntent = source === "gmail" && openRoute;
  const initialItem =
    openRoute && providedInitialItem?.threadId !== threadId
      ? null
      : providedInitialItem;
  const selectionReady = canReadSelectedGmailThread(selection, threadId);
  const selectionStatus = getMailSelectionSyncStatus(selection, threadId);

  // Full viewport/authority identity. `requestScopeKey` additionally tracks the
  // open-route presentation so A -> B -> A mints a fresh nonce; `authorityKey`
  // is the refusal bucket that survives folder/A -> B -> A switching.
  const authorityKey = useMemo(
    () =>
      JSON.stringify([
        viewerId ?? null,
        orgId ?? null,
        normalizedAccountEmail,
        connectionId ?? null,
        threadId ?? null,
      ]),
    [viewerId, orgId, normalizedAccountEmail, connectionId, threadId],
  );
  const requestScopeKey = useMemo(
    () =>
      JSON.stringify([
        authorityKey,
        selectedId ?? null,
        destination,
        source ?? null,
      ]),
    [authorityKey, selectedId, destination, source],
  );
  const requestId = useMemo(() => createRequestId(), [requestScopeKey]);

  const refusedScopesRef = useRef(new Set<string>());
  const attemptedRef = useRef<MetadataRequest | null>(null);
  const failedRequestRef = useRef<string | null>(null);
  const currentRequestRef = useRef<MetadataRequest | null>(null);
  const liveEnabledRef = useRef(false);
  const missingNotifiedRef = useRef<string | null>(null);

  const refusedForAuthority = refusedScopesRef.current.has(authorityKey);

  const currentRequest: MetadataRequest | null =
    openIntent &&
    verifiedViewer &&
    connectedAccountKnown &&
    Boolean(connectionId) &&
    selectionReady &&
    !refusedForAuthority
      ? {
          requestId,
          scopeKey: requestScopeKey,
          authorityKey,
          accountEmail: normalizedAccountEmail as string,
          connectionId: connectionId as string,
          threadId: threadId as string,
        }
      : null;

  // Once a recovery is dispatched it must finish before a newly visible
  // initialItem can short-circuit it.
  const recoveryStarted =
    attemptedRef.current !== null &&
    currentRequest !== null &&
    attemptedRef.current.requestId === currentRequest.requestId;

  const queryEnabled =
    currentRequest !== null &&
    (initialItem === null || recoveryStarted) &&
    failedRequestRef.current !== currentRequest.requestId;

  currentRequestRef.current = currentRequest;
  liveEnabledRef.current = queryEnabled;
  // Authorization starts recovery before the asynchronous send gate, so an
  // arriving list row cannot cancel the same authorized read mid-scheduling.
  if (queryEnabled && currentRequest) attemptedRef.current = currentRequest;

  const query = useActionQuery<SelectedGmailThreadMetadataResult>(
    ACTION_NAME,
    {
      accountEmail: currentRequest?.accountEmail ?? "",
      connectionId: currentRequest?.connectionId ?? "",
      threadId: currentRequest?.threadId ?? "",
      requestId,
    },
    {
      method: "POST",
      uiOnly: true,
      enabled: queryEnabled,
      // A refused or failed recovery must never be replayed automatically.
      retry: false,
      retryOnMount: false,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      refetchInterval: false,
      staleTime: Infinity,
      gcTime: 0,
      queryKeyScope: [viewerId ?? null, orgId ?? null, requestId],
      beforeSend: async () => {
        const request = currentRequestRef.current;
        if (
          !request ||
          !liveEnabledRef.current ||
          request.requestId !== requestId
        ) {
          throw new DOMException(
            "Opened thread metadata read is not ready.",
            "AbortError",
          );
        }
        if (refusedScopesRef.current.has(request.authorityKey)) {
          throw new DOMException(
            "Opened thread metadata read was refused.",
            "AbortError",
          );
        }
        if (failedRequestRef.current === request.requestId) {
          throw new DOMException(
            "Opened thread metadata read failed.",
            "AbortError",
          );
        }
        // Mark attempted before the request leaves the client.
        attemptedRef.current = request;
      },
    },
  );

  useEffect(() => {
    if (!query.isError) return;
    const request = currentRequestRef.current;
    if (!request) return;
    if (isMissingThreadError(query.error)) {
      if (missingNotifiedRef.current === request.requestId) return;
      missingNotifiedRef.current = request.requestId;
      onMissingRef.current?.(request.threadId);
      return;
    }
    if (isRefusalError(query.error)) {
      refusedScopesRef.current.add(request.authorityKey);
    } else {
      failedRequestRef.current = request.requestId;
    }
  }, [query.isError, query.error]);

  const [syncingRetries, setSyncingRetries] = useState({
    requestId: "",
    count: 0,
  });
  const syncingRetryCount =
    syncingRetries.requestId === requestId ? syncingRetries.count : 0;
  const syncingWait =
    query.isError &&
    isSyncingError(query.error) &&
    syncingRetryCount < SYNCING_RETRY_DELAYS_MS.length;

  const retry = useCallback(() => {
    const request = currentRequestRef.current;
    if (
      !request ||
      request.requestId !== requestId ||
      refusedScopesRef.current.has(request.authorityKey)
    )
      return;
    if (isMissingThreadError(query.error)) {
      onMissingRef.current?.(request.threadId);
      return;
    }
    failedRequestRef.current = null;
    liveEnabledRef.current = true;
    void query.refetch();
  }, [query.error, query.refetch, requestId]);

  useEffect(() => {
    if (!syncingWait) return;
    const timer = setTimeout(() => {
      setSyncingRetries({ requestId, count: syncingRetryCount + 1 });
      retry();
    }, SYNCING_RETRY_DELAYS_MS[syncingRetryCount]);
    return () => clearTimeout(timer);
  }, [syncingWait, syncingRetryCount, requestId, retry]);

  const acceptedItem =
    query.data !== undefined &&
    currentRequest !== null &&
    query.data.requestId === currentRequest.requestId &&
    query.data.accountEmail === currentRequest.accountEmail &&
    query.data.connectionId === currentRequest.connectionId &&
    query.data.threadId === currentRequest.threadId &&
    query.data.item?.threadId === currentRequest.threadId
      ? query.data.item
      : null;
  const mismatchSuccess = query.data !== undefined && acceptedItem === null;
  useEffect(() => {
    if (mismatchSuccess && currentRequestRef.current) {
      failedRequestRef.current = currentRequestRef.current.requestId;
    }
  }, [mismatchSuccess, query.data]);
  const currentRefusal = query.isError && isRefusalError(query.error);

  const base = (item: InboxThreadItem | null): OpenedThreadMetadataResult => ({
    item,
    loading: false,
    error: false,
    retry: undefined,
  });

  // Not an authorized explicit Gmail open: leave existing behavior untouched.
  if (!openIntent) return base(initialItem);
  if (!verifiedViewer) {
    return {
      item: null,
      loading: sessionStatus === "loading",
      error: sessionStatus !== "loading",
      retry: undefined,
    };
  }

  // A terminal refusal stays latched for this authority/thread, even if the
  // list later produces an initialItem. Never fall back to a body read.
  if (refusedForAuthority || currentRefusal) {
    return { item: null, loading: false, error: true, retry: undefined };
  }

  // A known connected mailbox without a granted connection id cannot be read.
  if (connectedAccountMissingId) {
    return { item: null, loading: false, error: true, retry: undefined };
  }

  if (!matchingConnection || matchingConnection.status !== "connected") {
    const pending =
      connectionPending || matchingConnection?.status === "checking";
    return { item: null, loading: pending, error: !pending, retry: undefined };
  }

  // Cached rows still require the current granted mailbox before use.
  if (initialItem !== null && !recoveryStarted) return base(initialItem);

  if (selectionStatus === "error") {
    return { item: null, loading: false, error: true, retry: undefined };
  }

  // Unresolved explicit Gmail open: wait for the selection acknowledgement.
  if (!selectionReady) {
    return { item: null, loading: true, error: false, retry: undefined };
  }

  if (
    initialItem !== null &&
    currentRequest !== null &&
    initialItem.threadId === currentRequest.threadId &&
    failedRequestRef.current === currentRequest.requestId &&
    query.isError &&
    !isRefusalError(query.error)
  ) {
    return base(initialItem);
  }

  if (acceptedItem) {
    // Once recovery is accepted, a later list row is the fresher source.
    return {
      item: initialItem ?? acceptedItem,
      loading: false,
      error: false,
      retry: undefined,
    };
  }

  if (mismatchSuccess) {
    return { item: null, loading: false, error: true, retry: undefined };
  }

  if (syncingWait) {
    return { item: null, loading: true, error: false, retry: undefined };
  }

  if (query.isError) {
    return {
      item: null,
      loading: false,
      error: true,
      retry: isRefusalError(query.error) ? undefined : retry,
    };
  }

  return { item: null, loading: true, error: false, retry: undefined };
}
