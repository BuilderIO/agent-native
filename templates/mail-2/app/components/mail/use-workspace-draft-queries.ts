import { useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useMemo,
  type RefObject,
  type Dispatch,
  type SetStateAction,
} from "react";

import type {
  GmailDraftListItem,
  listGmailDrafts,
} from "../../../server/lib/gmail-draft-list";
import { useMailDraftContinuation } from "../../hooks/use-mail-draft-continuation";
import { useMailDraftPagination } from "../../hooks/use-mail-draft-pagination";
import { useMailDraftSession } from "../../hooks/use-mail-draft-session";
import {
  callInteractiveMailAction,
  useActionQuery,
} from "../../lib/mail-action-hooks";
import {
  draftListKey,
  readCachedDraftsPage,
  readFallbackDraftsPage,
  writeCachedDraftsPage,
} from "../../lib/mail-drafts-cache";
import { isViewerQueryKeyScopeReady } from "../../lib/viewer-query-scope";
import { composeRecipientContactItem } from "./compose-recipient-contact";
import { filterVisibleDrafts, highlightedDraft } from "./DraftsList";
import {
  EMPTY_INBOX_ROW_SELECTION,
  getNextInboxSelectionIndex,
  reduceInboxRowSelection,
  type InboxRowSelection,
} from "./inbox-keyboard";
import { GMAIL_THREAD_GC_TIME_MS } from "./inbox-query-cache";
import type { LocalMailDraft } from "./LocalCompose";
import type { MailComposeMode } from "./use-workspace-compose-navigation";
import type { GmailDraftThreading } from "./workspace-composer-shortcut";

export function useWorkspaceDraftQueries({
  gmailAccountEmail,
  hydratedDraftIdRef,
  beginRecovery,
  pendingSend,
  composeOpen,
  setComposeAttachments,
  setPendingRecipients,
  setProviderAttachmentFingerprint,
  setProviderMessageId,
  draftsFolderOpen,
  sampleMode,
  viewerQueryKeyScope,
  destination,
  openedDraftId,
  selectedDraftId,
  updateParams,
  setComposeDraft,
  setComposeCc,
  setComposeBcc,
  setLocalDraftId,
  setComposeMode,
  setGmailDraftThreading,
  setGmailDraftOriginal,
  setGmailDraftOriginalRecipients,
  setGmailDraftHasAttachments,
  setComposeNotice,
  setListKeyboardFocused,
  setSelectedDraftIds,
  setDraftSelection,
  queryText,
}: {
  gmailAccountEmail: string | undefined;
  hydratedDraftIdRef: RefObject<string | null>;
  beginRecovery: () => void;
  pendingSend: unknown;
  composeOpen: boolean;
  setComposeAttachments: Dispatch<SetStateAction<File[]>>;
  setPendingRecipients: Dispatch<
    SetStateAction<{ to: string; cc: string; bcc: string }>
  >;
  setProviderAttachmentFingerprint: Dispatch<SetStateAction<string | null>>;
  setProviderMessageId: Dispatch<SetStateAction<string | null>>;
  draftsFolderOpen: boolean;
  sampleMode: boolean;
  viewerQueryKeyScope: string[];
  destination: "mail" | "calendar";
  openedDraftId: string | null;
  selectedDraftId: string | null;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
  ) => void;
  setComposeDraft: Dispatch<SetStateAction<LocalMailDraft>>;
  setComposeCc: Dispatch<SetStateAction<string[]>>;
  setComposeBcc: Dispatch<SetStateAction<string[]>>;
  setLocalDraftId: Dispatch<SetStateAction<string | null>>;
  setComposeMode: Dispatch<SetStateAction<MailComposeMode>>;
  setGmailDraftThreading: Dispatch<SetStateAction<GmailDraftThreading | null>>;
  setGmailDraftOriginal: Dispatch<SetStateAction<LocalMailDraft | null>>;
  setGmailDraftOriginalRecipients: Dispatch<
    SetStateAction<{ cc: string[]; bcc: string[] } | null>
  >;
  setGmailDraftHasAttachments: Dispatch<SetStateAction<boolean>>;
  setComposeNotice: Dispatch<SetStateAction<string>>;
  setListKeyboardFocused: Dispatch<SetStateAction<boolean>>;
  setSelectedDraftIds: Dispatch<SetStateAction<Set<string>>>;
  setDraftSelection: Dispatch<SetStateAction<InboxRowSelection>>;
  queryText: string;
}) {
  const queryClient = useQueryClient();
  const viewerReady = isViewerQueryKeyScopeReady(viewerQueryKeyScope);
  const draftsEnabled =
    draftsFolderOpen &&
    Boolean(gmailAccountEmail) &&
    !sampleMode &&
    viewerReady;
  // A deep-linked draft reads only that draft, not the Drafts list.
  const draftDetailEnabled =
    draftsEnabled ||
    (destination === "mail" &&
      Boolean(gmailAccountEmail) &&
      !sampleMode &&
      viewerReady);
  const { session: draftSession, state: draftSessionState } =
    useMailDraftSession(gmailAccountEmail ?? null, [
      ...viewerQueryKeyScope,
      destination,
    ]);
  const listKey = useMemo(
    () =>
      sampleMode
        ? undefined
        : draftListKey(gmailAccountEmail, viewerQueryKeyScope, destination),
    [sampleMode, gmailAccountEmail, viewerQueryKeyScope, destination],
  );
  const gmailDraftsQuery = useActionQuery<
    Awaited<ReturnType<typeof listGmailDrafts>>
  >(
    "list-gmail-drafts",
    { accountEmail: gmailAccountEmail ?? "" },
    {
      method: "GET",
      enabled: draftsEnabled,
      // Keep the page so leaving and re-entering Drafts paints from cache.
      gcTime: 5 * 60_000,
      staleTime: () => {
        const { firstPageUpdatedAt } = draftSession.getSnapshot();
        const stale =
          firstPageUpdatedAt !== null &&
          Date.now() - firstPageUpdatedAt > 30_000;
        return draftSession.started && !stale ? Infinity : 0;
      },
      refetchOnMount: !draftSession.started || draftSessionState.firstPageReady,
      retryOnMount: false,
      onRequestStart: () => {
        draftSession.started = true;
        return draftSession.getSnapshot().generation;
      },
      onServerResult: (page, { requestContext }) => {
        if (requestContext === draftSession.getSnapshot().generation) {
          writeCachedDraftsPage(listKey, page);
          draftSession.update({
            firstPageError: null,
            recentDraft: null,
            firstPageReady: true,
            firstPageUpdatedAt: Date.now(),
          });
        }
      },
      retry: false,
      // Serve the page this browser saw last time as real data, not as a
      // placeholder: a placeholder is dropped the moment the refetch fails, and
      // then a throttled read left Drafts with an empty screen even though the
      // list on disk was fine (sprint-mail-2#533). As initial data it survives
      // the error, so the list stays and the notice explains the refusal.
      initialData: () => readCachedDraftsPage(listKey),
      initialDataUpdatedAt: 0,
      queryKeyScope: [...viewerQueryKeyScope, destination],
    },
  );
  const firstPageNotBefore =
    gmailDraftsQuery.data?.partialError || gmailDraftsQuery.data?.stale
      ? gmailDraftsQuery.data.nextPageNotBefore
      : undefined;
  const scheduledFirstPage =
    typeof firstPageNotBefore === "number" &&
    Number.isFinite(firstPageNotBefore)
      ? firstPageNotBefore
      : undefined;
  const resumeFirstPage = useCallback(async () => {
    const current = draftSession.getSnapshot();
    if (
      !listKey ||
      !gmailAccountEmail ||
      current.loading ||
      current.firstPageError
    )
      return;
    draftSession.update({ loading: true });
    try {
      const page = await callInteractiveMailAction<
        Awaited<ReturnType<typeof listGmailDrafts>>
      >(
        "list-gmail-drafts",
        { accountEmail: gmailAccountEmail },
        { method: "GET", uiOnly: true },
      );
      if (draftSession.getSnapshot().generation !== current.generation) return;
      writeCachedDraftsPage(listKey, page);
      queryClient.setQueryData(listKey, page);
      draftSession.update({
        loading: false,
        recentDraft: null,
        firstPageReady: true,
        firstPageUpdatedAt: Date.now(),
      });
    } catch (error) {
      if (draftSession.getSnapshot().generation === current.generation)
        draftSession.update({
          loading: false,
          firstPageError:
            error instanceof Error ? error : new Error(String(error)),
        });
    }
  }, [draftSession, gmailAccountEmail, queryClient, listKey]);
  useMailDraftContinuation({
    session: draftSession,
    enabled:
      draftsEnabled &&
      !gmailDraftsQuery.isFetching &&
      !gmailDraftsQuery.isError &&
      !draftSessionState.firstPageError,
    cursor: undefined,
    notBefore: scheduledFirstPage,
    resume: resumeFirstPage,
  });

  // Retained pages are display-only until the provider confirms a fresh list.
  const cachedDraftsPage = draftsEnabled
    ? readFallbackDraftsPage(listKey)?.page
    : undefined;

  const providerReady =
    draftsEnabled &&
    draftSessionState.firstPageReady &&
    !gmailDraftsQuery.isError &&
    !gmailDraftsQuery.data?.partialError &&
    !gmailDraftsQuery.data?.stale;
  const draftPagination = useMailDraftPagination({
    accountEmail: gmailAccountEmail ?? null,
    enabled: providerReady && !gmailDraftsQuery.isFetching,
    firstPage: gmailDraftsQuery.data ?? cachedDraftsPage,
    viewerScope: [...viewerQueryKeyScope, destination],
  });
  const contactDraft =
    providerReady &&
    !draftSessionState.firstPageError &&
    !composeOpen &&
    gmailDraftsQuery.data
      ? highlightedDraft(
          filterVisibleDrafts(draftPagination.drafts, queryText),
          selectedDraftId,
        )
      : null;
  const gmailDraftQuery = useActionQuery(
    "get-gmail-draft",
    { accountEmail: gmailAccountEmail ?? "", id: openedDraftId ?? "" },
    {
      uiOnly: true,
      method: "GET",
      batchRefetches: false,
      enabled: draftDetailEnabled && Boolean(openedDraftId),
      gcTime: GMAIL_THREAD_GC_TIME_MS,
      // The composer hydrates from this read once per draft. Sync-driven
      // refetches go out as background reads, which the foreground-only Gmail
      // pause refuses, so they only produced a stream of 503s.
      staleTime: Number.POSITIVE_INFINITY,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      retry: false,
      resources: ["mail-draft-detail"],
      queryKeyScope: [...viewerQueryKeyScope, destination],
    },
  );
  const focusDraftItem = useCallback((id: string) => {
    window.requestAnimationFrame(() => {
      const row = Array.from(
        document.querySelectorAll<HTMLButtonElement>("[data-mail-draft-id]"),
      ).find((element) => element.dataset.mailDraftId === id);
      row?.focus();
    });
  }, []);
  const moveDraftSelection = useCallback(
    (direction: 1 | -1, initialHighlight = false, startId?: string) => {
      const drafts = filterVisibleDrafts(draftPagination.drafts, queryText);
      let currentIndex = drafts.findIndex(
        (draft) => draft.draftId === (startId ?? selectedDraftId),
      );
      if (currentIndex < 0 && initialHighlight) currentIndex = 0;
      const nextIndex = getNextInboxSelectionIndex(
        drafts.length,
        currentIndex,
        direction,
      );
      if (nextIndex === null) return;
      const nextDraft = drafts[nextIndex];
      if (nextDraft === undefined) return;
      setListKeyboardFocused(true);
      updateParams({ selectedDraft: nextDraft.draftId }, true);
      focusDraftItem(nextDraft.draftId);
    },
    [
      focusDraftItem,
      draftPagination.drafts,
      queryText,
      selectedDraftId,
      updateParams,
    ],
  );

  const toggleDraftSelection = useCallback(
    (draftId: string, range = false) => {
      const ids = filterVisibleDrafts(draftPagination.drafts, queryText).map(
        (draft) => draft.draftId,
      );
      setDraftSelection((current) =>
        reduceInboxRowSelection(current, {
          type: range ? "range" : "toggle",
          threadId: draftId,
          orderedThreadIds: ids,
        }),
      );
    },
    [draftPagination.drafts, queryText, setDraftSelection],
  );

  const selectAllDrafts = useCallback(() => {
    const ids = filterVisibleDrafts(draftPagination.drafts, queryText).map(
      (draft) => draft.draftId,
    );
    if (ids.length === 0) return;
    setDraftSelection((current) =>
      reduceInboxRowSelection(current, {
        type: "select-all",
        threadId: ids[0] ?? "",
        orderedThreadIds: ids,
      }),
    );
  }, [draftPagination.drafts, queryText, setDraftSelection]);

  const clearDraftSelection = useCallback(() => {
    setDraftSelection(EMPTY_INBOX_ROW_SELECTION);
  }, [setDraftSelection]);

  const openGmailDraft = useCallback(
    (draft: GmailDraftListItem) => {
      if (pendingSend || composeOpen) return;
      beginRecovery();
      setComposeAttachments([]);
      setPendingRecipients({ to: "", cc: "", bcc: "" });
      setProviderAttachmentFingerprint(null);
      setProviderMessageId(null);
      hydratedDraftIdRef.current = null;
      setSelectedDraftIds(new Set());
      setDraftSelection(EMPTY_INBOX_ROW_SELECTION);
      setListKeyboardFocused(false);
      setComposeNotice("");
      setGmailDraftThreading(null);
      setGmailDraftOriginal(null);
      setGmailDraftOriginalRecipients(null);
      setGmailDraftHasAttachments(false);
      updateParams({
        destination: "mail",
        folder: "drafts",
        selectedDraft: draft.draftId,
        draftId: draft.draftId,
        selected: null,
        thread: null,
        compose: null,
      });
    },
    [updateParams, beginRecovery, pendingSend, composeOpen],
  );

  return {
    gmailDraftsQuery: {
      ...gmailDraftsQuery,
      isError:
        gmailDraftsQuery.isError ||
        Boolean(draftSessionState.firstPageError) ||
        Boolean(gmailDraftsQuery.data?.partialError),
      error:
        draftSessionState.firstPageError ??
        gmailDraftsQuery.data?.partialError ??
        gmailDraftsQuery.error,
      refetch: (...args: Parameters<typeof gmailDraftsQuery.refetch>) => {
        draftSession.reset();
        return gmailDraftsQuery.refetch(...args);
      },
    },
    draftPagination,
    draftContact: composeRecipientContactItem(
      contactDraft?.to,
      gmailAccountEmail,
    ),
    contactDraftId: contactDraft?.draftId ?? null,
    recentDraft: draftSessionState.recentDraft,
    // A saved edit invalidates the detail while the list can still use its
    // cached rows. The composer hydrates once per draft ID, so giving it the
    // invalidated body here would pin the previous revision after the refetch.
    gmailDraftQuery: {
      data: gmailDraftQuery.isStale ? undefined : gmailDraftQuery.data,
      error: gmailDraftQuery.error,
      isError: gmailDraftQuery.isError,
      refetch: gmailDraftQuery.refetch,
    },
    moveDraftSelection,
    focusDraftItem,
    toggleDraftSelection,
    selectAllDrafts,
    clearDraftSelection,
    openGmailDraft,
  };
}
