import { isOpenAiMcpAppHost } from "@agent-native/core/client/agent-chat";
import {
  callAction,
  isTerminalActionError,
  useSession,
} from "@agent-native/core/client/hooks";
import { isEmbedMcpChatBridgeActive } from "@agent-native/core/client/host";
import { useT } from "@agent-native/core/client/i18n";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import type { Document } from "@shared/api";
import { addsOnlyTo, hasWholeChange } from "@shared/document-intent-merge";
import { isCancelledError, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { QueryErrorState } from "@/components/QueryErrorState";
import {
  documentQueryFilter,
  ensurePreviewDocumentDraftRead,
  isDocumentUpdateConflict,
  isDocumentUpdatePreservationRequired,
  isDocumentUpdateSuperseded,
  usePreviewDocumentDraft,
  useResolvePreviewDocumentDraft,
  useUpdateDocument,
  useUpdatePreviewDocumentDraft,
} from "@/hooks/use-documents";
import {
  isDocumentCreationConfirmed,
  isDocumentCreationPending,
} from "@/lib/optimistic-document";
import {
  readDocumentShapeHint,
  readPageIconRowHint,
} from "@/lib/page-startup-hints";

import { documentBodyHydrationIsPending } from "./body-hydration";
import { saveDocumentWithRebase } from "./document-save-rebase";
import { authoredCandidateMatchesContent } from "./document-save-retry";
import { DocumentEditorSkeleton } from "./DocumentEditorSkeleton";
import { DocumentReconcileRecovery } from "./DocumentReconcileRecovery";
import { LiveEditorSessionContext } from "./live-editor-session";
import {
  clearPageDraftJournal,
  liveDraftWriterIds,
  readPageDraftJournal,
  sweepLegacyRetainedPageDraftMarkers,
  writePageDraftJournal,
} from "./page-draft-journal";

// A tab whose save fails keeps a draft of its text, and another tab holding
// the same text through collaboration can still save it. Once the page holds
// the draft, filing it in History or offering it in the chooser repeats the
// page.
function pageHoldsDraft(
  draft: { title: string; content: string },
  page: { title: string; content: string },
): boolean {
  return draft.title === page.title && draft.content === page.content;
}

// The page can move on from a draft and still have all of its changes: the
// editor that wrote it, or the live copy it typed into, saved them since.
// Offering such a draft as "my version" would take out everything newer.
function pageHoldsDraftChanges(
  draft: { title: string; content: string },
  base: { title: string; content: string },
  page: { title: string; content: string },
): boolean {
  return (
    (draft.title === page.title || draft.title === base.title) &&
    hasWholeChange(page.content, base.content, draft.content)
  );
}

// A draft goes back onto the page as an edit of the page's body, so only while
// the page still holds the body the draft was written on. The timestamp alone
// cannot show that: a tab can stamp it from a copy that paired its body with
// the timestamp of a body another writer saved. A title or metadata change moves
// updatedAt without changing the body; when the draft already carries the
// page's current title, the body hash (corroborated by the journal's monotonic
// body revision) proves the body is unchanged.
function draftWrittenOnPage(
  draft: {
    title: string;
    baseDocumentUpdatedAt: string | null;
    baseContentHash?: string | null;
  },
  page: { title: string; updatedAt: string; contentHash?: string },
): boolean {
  if (!draft.baseContentHash || draft.baseContentHash !== page.contentHash) {
    return false;
  }
  return (
    draft.baseDocumentUpdatedAt === page.updatedAt || draft.title === page.title
  );
}

// Only a journal known to be empty lets an editor show before its draft is
// checked; an unreadable one waits for the check, which reports the failure.
function journalHoldsNoEntry(
  scope: Parameters<typeof readPageDraftJournal>[0],
): boolean {
  try {
    return readPageDraftJournal(scope) === null;
  } catch {
    // coercion-ok: unreadable is not "empty"; the journal effect reports it.
    return false;
  }
}

export function PageDraftRecovery({
  document,
  documentFresh = true,
  loading,
  children,
}: {
  document: Document;
  /**
   * Whether `document` comes from this open's read. A page drawn from its
   * cached read decides nothing about drafts until that read returns.
   */
  documentFresh?: boolean;
  /** Drawn instead of the page skeleton while the page's drafts are checked. */
  loading?: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  const navigate = useNavigate();
  const openAiWidget = isOpenAiMcpAppHost();
  const widgetBridgeActive = isEmbedMcpChatBridgeActive();
  const scopedWidgetReadOnly = document.mcpDirectoryWidgetReadOnly === true;
  // A switched page's body is written through its live copy, and one body
  // write from here would send it back to the legacy path. Its drafts go to
  // History instead of being saved over the page.
  const bodyWritesThroughLiveCopy = document.writePath === "live_copy";
  const skipDraftRecovery =
    openAiWidget ||
    scopedWidgetReadOnly ||
    document.canEdit !== true ||
    document.source?.mode === "local-files";
  const { session } = useSession();
  const scopeKey = session?.email
    ? JSON.stringify([
        session.email.trim().toLowerCase(),
        session.orgId ?? null,
        document.id,
      ])
    : null;
  const queryClient = useQueryClient();
  const creationPending = isDocumentCreationPending(queryClient, document);
  const skipCreationDraftRecoveryRef = useRef(
    creationPending || isDocumentCreationConfirmed(queryClient, document),
  );
  if (creationPending || isDocumentCreationConfirmed(queryClient, document)) {
    skipCreationDraftRecoveryRef.current = true;
  }
  const skipCreationDraftRecovery = skipCreationDraftRecoveryRef.current;
  const drafts = usePreviewDocumentDraft(document.id, {
    enabled:
      !creationPending && !skipDraftRecovery && !skipCreationDraftRecovery,
    createdAt: document.createdAt,
  });
  const update = useUpdateDocument({ saveOrigin: "recovery" });
  const updateDraft = useUpdatePreviewDocumentDraft();
  const resolveDraft = useResolvePreviewDocumentDraft();
  const showDraftFiled = (
    choice: "keep_mine" | "use_saved" | "save_separately" | undefined,
    urlPath: string | undefined,
  ) => {
    if (choice === "use_saved")
      toast.success(t("editor.previewDraftSavedToHistory"));
    if (choice === "save_separately")
      toast.success(t("editor.previewDraftSavedSeparately"), {
        action: urlPath
          ? {
              label: t("editor.previewDraftOpenSavedPage"),
              onClick: () => void navigate(urlPath),
            }
          : undefined,
      });
  };
  const [releasedScopeKey, setReleasedScopeKey] = useState<string | null>(null);
  const [verifiedScopeKey, setVerifiedScopeKey] = useState<string | null>(null);
  const [verificationRevision, setVerificationRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(false);
  const [reviewFailedKey, setReviewFailedKey] = useState<string | null>(null);
  const [journalState, setJournalState] = useState<
    "checking" | "promoting" | "waiting_sql" | "ready" | "failed"
  >("checking");
  const [journalRevision, setJournalRevision] = useState(0);
  // Another tab's open editor settles its own journal entries; replaying one
  // here races its save queue and sends a save for text nobody typed here.
  // A query only knows the editors open when it ran, so it holds for the
  // journal entry and SQL draft it was taken for; a tab opened since writes
  // entries it misses.
  const [liveWriters, setLiveWriters] = useState<{
    scopeKey: string;
    entryKey: string | null;
    draftKey: string | null;
    writerIds: ReadonlySet<string>;
  } | null>(null);
  const scopeLiveWriters =
    liveWriters && liveWriters.scopeKey === scopeKey ? liveWriters : null;
  const skippedWriterIds = scopeLiveWriters?.writerIds;
  const journalAttemptRef = useRef<string | null>(null);
  // Only the original writer's journal can corroborate a matching SQL stamp.
  // Earlier clients also stamped displaced drafts with the winning page.
  const [verifiedDraft, setVerifiedDraft] = useState<{
    key: string;
    title: string;
    content: string;
    clear: () => void;
  } | null>(null);
  // The page a reviewed draft was typed on. The draft row keeps only its hash.
  const [reviewedDraft, setReviewedDraft] = useState<{
    title: string;
    content: string;
    base: { title: string; content: string };
  } | null>(null);
  const automaticRecoveryRef = useRef<string | null>(null);
  const outdatedDraftRef = useRef<string | null>(null);
  const automaticLegacyRecoveryRef = useRef<string | null>(null);
  const [liveEditorSessionId, setLiveEditorSessionId] = useState<string | null>(
    null,
  );
  // The live editor settles drafts it wrote itself; swapping it for a
  // skeleton here would remount it and jump the page to the top.
  const draft =
    drafts.data?.draft &&
    liveEditorSessionId &&
    drafts.data.draft.editorSessionId === liveEditorSessionId
      ? null
      : drafts.data?.draft;
  // So does an editor open in another tab; settling its draft here would move
  // text it is still saving to History. Its draft can outlive its journal
  // entry, or have none when that write failed, so the draft is checked too.
  const draftKey = draft?.editorSessionId
    ? `${draft.editorSessionId}:${draft.editGeneration}:${draft.version}`
    : null;
  const proofKey = JSON.stringify([
    scopeKey,
    draftKey,
    document.revision,
    document.updatedAt,
  ]);
  const draftLivenessKnown =
    draftKey === null || scopeLiveWriters?.draftKey === draftKey;
  // Journal entries this page leaves alone: those of editors known to be
  // open, this page's own included before its writer lock is seen. Both the
  // journal and the SQL draft checks skip the same entries, or each would
  // leave an entry to the other.
  const journalSkippedWriterIds = useMemo(
    () =>
      liveEditorSessionId
        ? new Set([...(skippedWriterIds ?? []), liveEditorSessionId])
        : skippedWriterIds,
    [liveEditorSessionId, skippedWriterIds],
  );
  const draftOpenElsewhere = Boolean(
    draft?.editorSessionId && skippedWriterIds?.has(draft.editorSessionId),
  );
  // No scope until the session read returns; the session cache expires, so a
  // page opened later can mount before then. Unverified until it does.
  const scopeVerified = scopeKey !== null && verifiedScopeKey === scopeKey;
  const editorReleased =
    scopeVerified && releasedScopeKey === scopeKey && !draft;
  // Drafts are settled against this open's reads of the page and its draft.
  const decisionsReady = scopeVerified && documentFresh;
  // A visited page shows its editor while those reads run when nothing here
  // can need recovering: its last draft read found none, and this browser's
  // journal holds no entry for it, not even an open editor's. Decided once
  // per page and account. A draft the reads then find is handled as it is
  // before any editor shows.
  const openedBeforeDraftReadRef = useRef<{
    scopeKey: string;
    open: boolean;
  } | null>(null);
  if (
    session &&
    scopeKey &&
    openedBeforeDraftReadRef.current?.scopeKey !== scopeKey
  ) {
    openedBeforeDraftReadRef.current = {
      scopeKey,
      open:
        !skipDraftRecovery &&
        !skipCreationDraftRecovery &&
        !creationPending &&
        !documentBodyHydrationIsPending(document) &&
        drafts.data?.draft === null &&
        drafts.data.editable !== false &&
        journalHoldsNoEntry({
          accountId: session.email.trim().toLowerCase(),
          orgId: session.orgId ?? null,
          documentId: document.id,
        }),
    };
  }
  const openedBeforeDraftRead =
    scopeKey !== null &&
    openedBeforeDraftReadRef.current?.scopeKey === scopeKey &&
    openedBeforeDraftReadRef.current.open;

  useEffect(() => {
    setVerifiedScopeKey(null);
    setReleasedScopeKey(null);
    if (
      !scopeKey ||
      creationPending ||
      skipDraftRecovery ||
      skipCreationDraftRecovery
    )
      return;
    let cancelled = false;
    // A visited page mounts this with its editor, so this check can start
    // before the page-open draft read, which replaces the read in flight. A
    // read cancelled that way is read again, not reported as failed.
    const readDraft = (retries: number): Promise<void> =>
      ensurePreviewDocumentDraftRead(
        queryClient,
        document.id,
        document.createdAt,
      ).catch((error: unknown) => {
        if (cancelled || retries === 0 || !isCancelledError(error)) throw error;
        return readDraft(retries - 1);
      });
    void readDraft(2)
      .then(() => {
        if (!cancelled) setVerifiedScopeKey(scopeKey);
      })
      .catch(() => {
        if (!cancelled) setJournalState("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [
    creationPending,
    document.id,
    skipDraftRecovery,
    skipCreationDraftRecovery,
    scopeKey,
    verificationRevision,
  ]);

  useEffect(() => {
    setJournalState("checking");
    journalAttemptRef.current = null;
  }, [document.id, session?.email, session?.orgId]);

  useEffect(() => {
    // A mounted editor owns its journal entry until its save queue settles.
    // Replaying it here would race that queue from a stale base and remount
    // the editor mid-edit.
    if (journalState === "promoting" || editorReleased) return;
    // A failed replay waits for Retry. Its save rewrote the journal entry, so
    // running again would read it as a new attempt and resend that save on
    // every pass.
    if (journalState === "failed") return;
    if (
      !drafts.data ||
      !decisionsReady ||
      creationPending ||
      documentBodyHydrationIsPending(document)
    )
      return;
    const accountId = session?.email?.trim().toLowerCase();
    if (!accountId) return;
    const scope = {
      accountId,
      orgId: session?.orgId ?? null,
      documentId: document.id,
    };
    let entry;
    try {
      entry = readPageDraftJournal(scope, journalSkippedWriterIds);
    } catch {
      setJournalState("failed");
      return;
    }
    const entryKey = entry
      ? `${entry.scope.writerId}:${entry.snapshot.editGeneration}:${entry.writtenAt}`
      : null;
    if (
      scopeKey &&
      ((entryKey !== null && scopeLiveWriters?.entryKey !== entryKey) ||
        !draftLivenessKnown)
    ) {
      let cancelled = false;
      void liveDraftWriterIds().then(
        (writerIds) => {
          // Without Web Locks no writer reads as live, so every entry
          // replays, as it did before writer locks.
          if (!cancelled)
            setLiveWriters({
              scopeKey,
              entryKey,
              draftKey,
              writerIds: writerIds ?? new Set(),
            });
        },
        () => {
          if (!cancelled) setJournalState("failed");
        },
      );
      return () => {
        cancelled = true;
      };
    }
    if (!entry) {
      sweepLegacyRetainedPageDraftMarkers();
      setJournalState("ready");
      return;
    }
    const matchingSqlDraft =
      draft?.editorSessionId === entry.scope.writerId &&
      draft.editGeneration === entry.snapshot.editGeneration &&
      draft.content === entry.snapshot.content;
    // The SQL draft can contain a title update whose localStorage write failed.
    // Only adopt it when the writer, generation, and body all identify this journal.
    let journalStorageSnapshot = entry.snapshot;
    const journalTitleIsClean =
      entry.snapshot.title === entry.snapshot.baseTitle;
    let journalSnapshot =
      matchingSqlDraft &&
      journalTitleIsClean &&
      draft.title !== entry.snapshot.title
        ? {
            ...entry.snapshot,
            title: draft.title,
            baseTitle: draft.title,
          }
        : entry.snapshot;
    const matchingSqlDraftHasLocalTitleConflict =
      matchingSqlDraft &&
      !journalTitleIsClean &&
      entry.snapshot.title !== draft?.title;
    const sameAsCanonical =
      journalSnapshot.title === document.title &&
      journalSnapshot.content === document.content;
    const sameAsSqlDraft =
      draft?.title === journalSnapshot.title &&
      draft.content === journalSnapshot.content;
    // Live pages continue to file their own drafts as before.
    if (
      bodyWritesThroughLiveCopy &&
      (sameAsCanonical ||
        (sameAsSqlDraft && draft.baseDocumentUpdatedAt === document.updatedAt))
    ) {
      try {
        clearPageDraftJournal(entry.scope, journalStorageSnapshot);
        setJournalState("checking");
        setJournalRevision((revision) => revision + 1);
      } catch {
        setJournalState("failed");
      }
      return;
    }
    const finishJournal = () => {
      if (!clearPageDraftJournal(entry.scope, journalStorageSnapshot))
        throw new Error("The journal changed during draft recovery.");
      setJournalState("checking");
      setJournalRevision((revision) => revision + 1);
    };
    if (
      draft &&
      !matchingSqlDraftHasLocalTitleConflict &&
      (!sameAsSqlDraft ||
        (!bodyWritesThroughLiveCopy && !matchingSqlDraft && !sameAsCanonical))
    ) {
      setJournalState("waiting_sql");
      return;
    }
    const attempt = `${accountId}:${scope.orgId ?? ""}:${document.id}:${entry.scope.writerId}:${entry.snapshot.editGeneration}:${entry.writtenAt}`;
    if (journalAttemptRef.current === attempt) return;
    journalAttemptRef.current = attempt;
    setJournalState("promoting");
    const promote = async (
      disposition: "file" | "review" | "preserved" = "file",
    ) => {
      const alreadyPreserved = disposition === "preserved";
      const review = disposition !== "file";
      let retainedDraft =
        sameAsSqlDraft &&
        draft &&
        draft.title === journalSnapshot.title &&
        (!alreadyPreserved || draft.deferredReason === "conflict") &&
        draft.content === journalSnapshot.content
          ? draft
          : null;
      if (!retainedDraft) {
        const retained = await updateDraft.mutateAsync({
          operation: "upsert",
          documentId: document.id,
          expectedVersion: draft?.version ?? null,
          draft: {
            title: journalSnapshot.title,
            content: journalSnapshot.content,
            baseDocumentUpdatedAt:
              journalSnapshot.baseUpdatedAt ??
              (journalSnapshot.baseTitle === document.title &&
              journalSnapshot.baseContent === document.content
                ? document.updatedAt
                : null),
            // Bound to be filed: only a choice in the chooser puts it
            // back on the page.
            baseContentHash: null,
            loadedContentWasEmpty: journalSnapshot.baseContent === "",
            deferredReason: "conflict",
            ...(review
              ? {
                  editorSessionId: entry.scope.writerId,
                  editGeneration: journalSnapshot.editGeneration,
                }
              : {}),
          },
        });
        if (review && retained.status === "superseded") {
          if (!clearPageDraftJournal(entry.scope, journalStorageSnapshot))
            throw new Error("The journal changed during draft recovery.");
          await queryClient.refetchQueries(documentQueryFilter(document.id));
          await drafts.refetch();
          setJournalState("checking");
          setJournalRevision((revision) => revision + 1);
          return;
        }
        retainedDraft = retained.draft;
      }
      if (
        retainedDraft?.title !== journalSnapshot.title ||
        retainedDraft.content !== journalSnapshot.content
      )
        throw new Error("The journal was not retained for recovery.");
      // A displacement already has its History checkpoint. Filing it again
      // creates a second copy. Keep the exact draft for explicit comparison.
      if (review) {
        setReviewedDraft({
          title: journalSnapshot.title,
          content: journalSnapshot.content,
          base: {
            title: journalSnapshot.baseTitle,
            content: journalSnapshot.baseContent,
          },
        });
        finishJournal();
        if (alreadyPreserved)
          toast.success(t("editor.previewDraftSavedToHistory"));
        return;
      }
      // The closing tab's last save can land after this page was read.
      const preserved = await fileOnCurrentPage(
        retainedDraft,
        document.updatedAt,
      );
      if (preserved.status !== "resolved") {
        // The server keeps the draft and the page offers it for review, or the
        // page holds the text already.
        if (
          preserved.document &&
          pageHoldsDraft(retainedDraft, preserved.document)
        )
          await discardDraft(retainedDraft, true);
        finishJournal();
        await queryClient.refetchQueries(documentQueryFilter(document.id));
        await drafts.refetch();
        return;
      }
      if (!clearPageDraftJournal(entry.scope, journalStorageSnapshot))
        throw new Error("The journal changed during preservation.");
      showDraftFiled(preserved.choice, preserved.urlPath);
      await queryClient.refetchQueries(documentQueryFilter(document.id));
      await drafts.refetch();
      setJournalState("checking");
    };
    void (async () => {
      const attemptIds = [
        journalSnapshot.saveAttemptId,
        ...(journalSnapshot.equivalentSaveAttemptIds ?? []),
      ].filter((attemptId): attemptId is string => !!attemptId);
      for (const attemptId of attemptIds) {
        const receipt = await callAction<{
          found: boolean;
          preservationRequired?: {
            reason: "structure" | "provenance";
            checkpointId: string;
          };
          displacedPreserved?: {
            checkpointId?: string;
            revision: string;
            updatedAt: string;
          };
          browserSaveAttempt?: {
            result?: string;
          };
        }>(
          "get-document-save-attempt",
          {
            id: document.id,
            browserSaveAttemptId: attemptId,
          },
          { method: "GET" },
        );
        if (
          !bodyWritesThroughLiveCopy &&
          receipt.found &&
          (receipt.preservationRequired ||
            receipt.displacedPreserved ||
            receipt.browserSaveAttempt?.result === "displaced-preserved")
        ) {
          if (sameAsCanonical) finishJournal();
          else await promote("preserved");
          return;
        }
        if (receipt.found && receipt.preservationRequired) {
          if (!clearPageDraftJournal(entry.scope, journalStorageSnapshot))
            throw new Error("The journal changed during History preservation.");
          toast.success(t("editor.previewDraftSavedToHistory"));
          setJournalState("checking");
          return;
        }
        if (
          receipt.found &&
          (receipt.displacedPreserved ||
            receipt.browserSaveAttempt?.result === "displaced-preserved")
        ) {
          await promote();
          return;
        }
        if (receipt.found) {
          clearPageDraftJournal(entry.scope, journalStorageSnapshot);
          await queryClient.refetchQueries(documentQueryFilter(document.id));
          setJournalState("checking");
          return;
        }
      }
      if (sameAsCanonical) {
        finishJournal();
        return;
      }
      if (!bodyWritesThroughLiveCopy && draft && sameAsSqlDraft) {
        const sameTimestamp =
          draft.baseDocumentUpdatedAt === document.updatedAt &&
          journalSnapshot.baseUpdatedAt === document.updatedAt;
        const sameBodyRevisionWithCurrentTitle =
          draft.title === document.title &&
          !!journalSnapshot.baseRevision &&
          journalSnapshot.baseRevision === document.revision;
        if (
          matchingSqlDraft &&
          draftWrittenOnPage(draft, document) &&
          !draft.deferredReason &&
          journalSnapshot.baseContent === document.content &&
          (sameTimestamp || sameBodyRevisionWithCurrentTitle) &&
          (!journalSnapshot.baseRevision ||
            journalSnapshot.baseRevision === document.revision) &&
          (journalSnapshot.authoredBaseContent === undefined ||
            journalSnapshot.authoredBaseContent === document.content) &&
          (!journalSnapshot.authoredBaseRevision ||
            journalSnapshot.authoredBaseRevision === document.revision)
        ) {
          // Keep the proof through an interrupted restore. A draft acknowledgement
          // alone is not a page save.
          setVerifiedDraft({
            key: proofKey,
            title: draft.title,
            content: draft.content,
            clear: finishJournal,
          });
          setJournalState("waiting_sql");
        } else finishJournal();
        return;
      }
      if (
        !bodyWritesThroughLiveCopy &&
        !draft &&
        attemptIds.length &&
        (journalSnapshot.baseContent !== document.content ||
          (journalSnapshot.baseRevision &&
            journalSnapshot.baseRevision !== document.revision))
      ) {
        if (
          pageHoldsDraftChanges(
            journalSnapshot,
            {
              title: journalSnapshot.baseTitle,
              content: journalSnapshot.baseContent,
            },
            document,
          )
        ) {
          finishJournal();
          return;
        }
        await promote("review");
        return;
      }
      const baseUpdatedAt =
        journalSnapshot.baseUpdatedAt ??
        (journalSnapshot.baseTitle === document.title &&
        journalSnapshot.baseContent === document.content
          ? document.updatedAt
          : null);
      const localChangedTitle =
        journalSnapshot.title !== journalSnapshot.baseTitle;
      const titleConflict =
        localChangedTitle &&
        document.title !== journalSnapshot.baseTitle &&
        document.title !== journalSnapshot.title;
      if (bodyWritesThroughLiveCopy || !baseUpdatedAt || titleConflict) {
        await promote();
        return;
      }
      let winnerTitle = document.title;
      let attemptedContent = journalSnapshot.content;
      const outcome = await saveDocumentWithRebase({
        base: {
          content: journalSnapshot.baseContent,
          updatedAt: baseUpdatedAt,
          revision: journalSnapshot.baseRevision,
        },
        content: journalSnapshot.content,
        canRetry: (winner) => {
          winnerTitle = winner.title;
          return (
            !localChangedTitle ||
            winner.title === journalSnapshot.baseTitle ||
            winner.title === journalSnapshot.title
          );
        },
        confirmsWrite: (winner) =>
          winner.title ===
          (localChangedTitle ? journalSnapshot.title : winnerTitle),
        persist: (content, base) => {
          attemptedContent = content;
          const saveAttemptId = crypto.randomUUID();
          const nextSnapshot = {
            ...journalSnapshot,
            content,
            baseContent: base.content,
            baseUpdatedAt: base.updatedAt,
            baseRevision: base.revision,
            saveAttemptId,
            priorSaveAttemptIds: undefined,
            equivalentSaveAttemptIds: undefined,
          };
          const written = writePageDraftJournal({
            scope: entry.scope,
            snapshot: nextSnapshot,
          });
          if (written.snapshot.saveAttemptId !== saveAttemptId)
            throw new Error("A newer local edit superseded journal replay.");
          journalStorageSnapshot = written.snapshot;
          journalSnapshot = nextSnapshot;
          return update.mutateAsync({
            id: document.id,
            browserSaveAttemptId: saveAttemptId,
            ...(localChangedTitle ? { title: journalSnapshot.title } : {}),
            content,
            baseUpdatedAt: base.updatedAt ?? undefined,
            baseRevision: base.revision,
            ...(localChangedTitle
              ? { baseTitle: journalSnapshot.baseTitle }
              : {}),
            loadedUpdatedAt: base.updatedAt ?? undefined,
            loadedContentWasEmpty: base.content === "",
            editorSessionId: entry.scope.writerId,
            editorEditGeneration: journalSnapshot.editGeneration,
            editorSnapshotTitle: localChangedTitle
              ? journalSnapshot.title
              : winnerTitle,
            editorSnapshotContent: content,
            liveCopyAware: true,
            ...(journalSnapshot.authoredBaseRevision &&
            journalSnapshot.authoredBaseContent !== undefined &&
            authoredCandidateMatchesContent(
              content,
              journalSnapshot.authoredCandidateContent,
            )
              ? {
                  authoredBaseRevision: journalSnapshot.authoredBaseRevision,
                  authoredBaseContent: journalSnapshot.authoredBaseContent,
                  authoredCandidateContent:
                    journalSnapshot.authoredCandidateContent,
                }
              : {}),
          });
        },
      }).catch((error: unknown) => {
        // A save the server refused outright can't land by sending it again,
        // so its text goes where an unsettled draft goes and the page opens.
        if (isTerminalActionError(error)) return null;
        throw error;
      });
      if (!outcome) {
        await promote();
        return;
      }
      if (outcome.status === "superseded") {
        clearPageDraftJournal(entry.scope, journalStorageSnapshot);
        await queryClient.refetchQueries(documentQueryFilter(document.id));
        await drafts.refetch();
        setJournalState("checking");
        return;
      }
      if (
        outcome.status === "preservation" ||
        outcome.status === "displaced-preserved"
      ) {
        await promote("preserved");
        return;
      }
      const intentOutcome =
        outcome.status === "saved" && "bodyIntentOutcome" in outcome.document
          ? outcome.document.bodyIntentOutcome
          : undefined;
      if (
        outcome.status !== "saved" ||
        (outcome.document.content !== attemptedContent &&
          !(
            intentOutcome &&
            typeof intentOutcome === "object" &&
            "status" in intentOutcome &&
            intentOutcome.status === "applied"
          )) ||
        outcome.document.title !==
          (localChangedTitle ? entry.snapshot.title : winnerTitle)
      ) {
        await promote();
        return;
      }
      clearPageDraftJournal(entry.scope, journalStorageSnapshot);
      await queryClient.refetchQueries(documentQueryFilter(document.id));
      await drafts.refetch();
      setJournalState("checking");
    })().catch(() => setJournalState("failed"));
  }, [
    bodyWritesThroughLiveCopy,
    creationPending,
    decisionsReady,
    document,
    draft,
    drafts.data,
    editorReleased,
    journalRevision,
    journalSkippedWriterIds,
    journalState,
    proofKey,
    scopeKey,
    scopeLiveWriters,
    session?.email,
    session?.orgId,
  ]);

  useEffect(() => {
    if (
      drafts.data?.draft === null &&
      decisionsReady &&
      journalState === "ready"
    )
      setReleasedScopeKey(scopeKey);
  }, [decisionsReady, drafts.data, journalState, scopeKey]);

  async function restoreVerifiedDraft() {
    if (!draft || busy || !verifiedDraft || verifiedDraft.key !== proofKey)
      return;
    setBusy(true);
    setFailure(false);
    try {
      const identifiedDraft = Boolean(
        draft.editorSessionId && typeof draft.editGeneration === "number",
      );
      const draftDiffers =
        draft.title !== document.title || draft.content !== document.content;
      if (identifiedDraft || draftDiffers) {
        if (draftDiffers && !draft.baseDocumentUpdatedAt) {
          throw new Error("The draft has no original document version.");
        }
        if (draft.content !== document.content && !document.revision) {
          throw new Error("The current body revision is unavailable.");
        }
        const saved = await update.mutateAsync({
          id: document.id,
          title: draft.title,
          content: draft.content,
          liveCopyAware: true,
          ...(draft.content !== document.content
            ? {
                authoredBaseReviewed: true as const,
                baseRevision: document.revision,
                baseTitle: document.title,
                authoredBaseRevision: document.revision,
                authoredBaseContent: document.content,
                authoredCandidateContent: draft.content,
                browserSaveAttemptId: crypto.randomUUID(),
              }
            : {}),
          ...(draft.baseDocumentUpdatedAt
            ? {
                baseUpdatedAt: draft.baseDocumentUpdatedAt,
                loadedUpdatedAt: draft.baseDocumentUpdatedAt,
              }
            : {}),
          loadedContentWasEmpty: draft.loadedContentWasEmpty === 1,
          ...(identifiedDraft || draft.content !== document.content
            ? {
                editorSessionId: identifiedDraft
                  ? draft.editorSessionId!
                  : `preview-recovery:${document.id}:${draft.version}`,
                editorEditGeneration: identifiedDraft
                  ? draft.editGeneration! + 1
                  : 0,
                editorSnapshotTitle: draft.title,
                editorSnapshotContent: draft.content,
              }
            : {}),
        });
        if (isDocumentUpdateSuperseded(saved)) {
          await queryClient.refetchQueries(documentQueryFilter(document.id));
          await drafts.refetch();
          return;
        }
        if (
          isDocumentUpdateConflict(saved) ||
          isDocumentUpdatePreservationRequired(saved)
        ) {
          // The draft is durable, but the page moved while we were saving.
          // A preservation receipt already points at its History copy.
          verifiedDraft.clear();
          setVerifiedDraft(null);
          await queryClient.refetchQueries(documentQueryFilter(document.id));
          return;
        }
        if (saved.content !== draft.content || saved.title !== draft.title) {
          throw new Error("Draft restoration was not confirmed.");
        }
        if (identifiedDraft) {
          await queryClient.refetchQueries(documentQueryFilter(document.id));
          await drafts.refetch();
          verifiedDraft.clear();
          setVerifiedDraft(null);
          return;
        }
      }
      await discardDraft(draft);
    } catch {
      // The reply may have been lost. Keep both copies and re-read the page.
      setVerifiedDraft(null);
      await queryClient.refetchQueries(documentQueryFilter(document.id));
      await drafts.refetch();
    } finally {
      setBusy(false);
    }
  }

  async function discardDraft(
    settled: NonNullable<typeof draft>,
    ifPageHoldsDraft = false,
  ) {
    const result = await updateDraft.mutateAsync({
      operation: "delete",
      documentId: document.id,
      expectedVersion: settled.version,
      expectedTitle: settled.title,
      expectedContent: settled.content,
      ...(settled.editorSessionId
        ? { expectedEditorSessionId: settled.editorSessionId }
        : {}),
      ...(typeof settled.editGeneration === "number"
        ? { expectedEditGeneration: settled.editGeneration }
        : {}),
      ...(ifPageHoldsDraft ? { ifPageHoldsDraft: true as const } : {}),
    });
    // A page that moved on since this tab read it is recovered against
    // its newer version once both are read again.
    if (result.status !== "deleted" && !ifPageHoldsDraft)
      throw new Error("The saved draft changed during recovery.");
    await queryClient.refetchQueries(documentQueryFilter(document.id));
    await drafts.refetch();
  }

  // This tab's copy of the page can trail the server, and a rename shows
  // before it saves, so the server checks the stored page before deleting.
  async function discardHeldDraft(held: NonNullable<typeof draft>) {
    if (busy) return;
    setBusy(true);
    setFailure(false);
    try {
      await discardDraft(held, true);
    } catch {
      setFailure(true);
      await drafts.refetch();
    } finally {
      setBusy(false);
    }
  }

  /** Files a draft, following the page while others keep saving it. */
  async function fileOnCurrentPage(
    filed: { version: number; title: string; content: string },
    expectedDocumentUpdatedAt: string,
  ) {
    for (let attempt = 1; ; attempt++) {
      const result = await resolveDraft.mutateAsync({
        choice: "automatic",
        documentId: document.id,
        expectedDraftVersion: filed.version,
        expectedDraftTitle: filed.title,
        expectedDraftContent: filed.content,
        expectedDocumentUpdatedAt,
      });
      if (
        result.status !== "document_conflict" ||
        attempt === 3 ||
        !result.document ||
        pageHoldsDraft(filed, result.document) ||
        result.document.updatedAt === expectedDocumentUpdatedAt
      )
        return result;
      expectedDocumentUpdatedAt = result.document.updatedAt;
    }
  }

  async function fileDraft(
    filed: NonNullable<typeof draft>,
    savedPage: Document | null,
  ) {
    try {
      const result = await fileOnCurrentPage(
        filed,
        savedPage?.updatedAt ?? document.updatedAt,
      );
      if (result.status === "document_conflict") {
        if (result.document && pageHoldsDraft(filed, result.document)) {
          await discardDraft(filed, true);
          return;
        }
        setFailure(true);
        return;
      }
      if (result.status !== "resolved")
        throw new Error("The draft could not be resolved.");
      showDraftFiled(result.choice, result.urlPath);
      await queryClient.refetchQueries(documentQueryFilter(document.id));
      await releaseFiledDraft(filed);
    } catch {
      setFailure(true);
      await drafts.refetch();
    }
  }

  async function releaseFiledDraft(filed: NonNullable<typeof draft>) {
    const reread = await drafts.refetch();
    // Another editor can write this exact draft again after it's resolved, as
    // a second browser filing the same typing does. Resolving it only finds
    // the claim that already keeps it, so nothing else frees the page's draft
    // slot and the page would wait on it at every open.
    const writtenAgain = reread.data?.draft;
    if (
      writtenAgain?.version === filed.version &&
      writtenAgain.title === filed.title &&
      writtenAgain.content === filed.content
    )
      await discardDraft(writtenAgain);
  }

  // The editor is open beside the draft, so this neither covers it nor fails
  // it: a draft that stays is tried again once the page is saved again.
  async function settleOutdatedDraft(
    outdated: NonNullable<typeof draft>,
    changesHeld: boolean,
  ) {
    try {
      if (changesHeld) {
        await discardDraft(outdated);
        return;
      }
      const result = await fileOnCurrentPage(outdated, document.updatedAt);
      if (result.status !== "resolved") return;
      showDraftFiled(result.choice, result.urlPath);
      await releaseFiledDraft(outdated);
    } catch {
      // coercion-ok: the draft is still stored; the next save tries again.
      await drafts.refetch();
    }
  }

  async function fileDraftAutomatically() {
    if (!draft || busy) return;
    setBusy(true);
    setFailure(false);
    try {
      await fileDraft(draft, null);
    } finally {
      setBusy(false);
    }
  }

  const hasEditIdentity = Boolean(
    draft?.editorSessionId && draft.editGeneration !== null,
  );
  // "changes": the page has everything the draft changed. "text": the page it
  // was typed on isn't known, but all of its text is there. What it deleted may
  // not be, so that draft goes to History.
  const outdated = useMemo(() => {
    if (
      !draft ||
      bodyWritesThroughLiveCopy ||
      pageHoldsDraft(draft, document) ||
      draftWrittenOnPage(draft, document)
    )
      return null;
    if (
      reviewedDraft?.title === draft.title &&
      reviewedDraft.content === draft.content
    )
      return pageHoldsDraftChanges(draft, reviewedDraft.base, document)
        ? "changes"
        : null;
    return draft.title === document.title &&
      addsOnlyTo(draft.content, document.content)
      ? "text"
      : null;
  }, [bodyWritesThroughLiveCopy, document, draft, reviewedDraft]);
  useEffect(() => {
    if (
      !outdated ||
      !draft ||
      !draftLivenessKnown ||
      draftOpenElsewhere ||
      busy ||
      failure ||
      journalState !== "ready" ||
      !decisionsReady ||
      documentBodyHydrationIsPending(document)
    )
      return;
    const attempt = `${draft.version}:${document.updatedAt}`;
    if (outdatedDraftRef.current === attempt) return;
    outdatedDraftRef.current = attempt;
    void settleOutdatedDraft(draft, outdated === "changes");
  }, [
    busy,
    decisionsReady,
    document,
    draft,
    draftLivenessKnown,
    draftOpenElsewhere,
    failure,
    journalState,
    outdated,
  ]);
  const needsReview = !!(
    draft &&
    !outdated &&
    !bodyWritesThroughLiveCopy &&
    !pageHoldsDraft(draft, document) &&
    (draft.deferredReason === "conflict" ||
      !draftWrittenOnPage(draft, document) ||
      verifiedDraft?.key !== proofKey ||
      draft.content !== verifiedDraft.content ||
      draft.title !== verifiedDraft.title)
  );
  useEffect(() => {
    if (
      needsReview ||
      outdated ||
      !draft ||
      hasEditIdentity ||
      busy ||
      failure ||
      journalState === "checking" ||
      journalState === "promoting" ||
      !decisionsReady
    )
      return;
    const attempt = `${draft.version}:${document.updatedAt}`;
    if (automaticLegacyRecoveryRef.current === attempt) return;
    automaticLegacyRecoveryRef.current = attempt;
    void fileDraftAutomatically();
  }, [
    busy,
    decisionsReady,
    document.updatedAt,
    draft,
    failure,
    hasEditIdentity,
    journalState,
    needsReview,
    outdated,
  ]);

  useEffect(() => {
    if (
      needsReview ||
      outdated ||
      !draft ||
      !hasEditIdentity ||
      !draftLivenessKnown ||
      draftOpenElsewhere ||
      busy ||
      failure ||
      journalState === "checking" ||
      journalState === "promoting" ||
      !decisionsReady ||
      documentBodyHydrationIsPending(document)
    )
      return;
    const attempt = `${draft.editorSessionId}:${draft.editGeneration}:${draft.version}:${document.updatedAt}`;
    if (automaticRecoveryRef.current === attempt) return;
    if (pageHoldsDraft(draft, document)) {
      automaticRecoveryRef.current = attempt;
      void discardHeldDraft(draft);
      return;
    }
    if (!bodyWritesThroughLiveCopy && draftWrittenOnPage(draft, document)) {
      automaticRecoveryRef.current = attempt;
      void restoreVerifiedDraft();
      return;
    }
    if (session?.email) {
      try {
        const journal = readPageDraftJournal(
          {
            accountId: session.email.trim().toLowerCase(),
            orgId: session.orgId ?? null,
            documentId: document.id,
          },
          journalSkippedWriterIds,
        );
        if (
          journal?.snapshot.title === draft.title &&
          journal.snapshot.content === draft.content
        )
          return;
      } catch {
        setJournalState("failed");
        return;
      }
    }
    automaticRecoveryRef.current = attempt;
    void fileDraftAutomatically();
  }, [
    bodyWritesThroughLiveCopy,
    busy,
    decisionsReady,
    document,
    draft,
    draftLivenessKnown,
    draftOpenElsewhere,
    failure,
    hasEditIdentity,
    journalSkippedWriterIds,
    journalState,
    needsReview,
    outdated,
    session?.email,
    session?.orgId,
  ]);

  // Keep the editor at one tree position so a notice never remounts it.
  const withNotice = (notice: ReactNode) => (
    <LiveEditorSessionContext.Provider value={setLiveEditorSessionId}>
      {notice}
      {children}
    </LiveEditorSessionContext.Provider>
  );
  // Scoped widget tickets identify the document, not a cookie session whose
  // private draft journal can be verified.
  if (skipDraftRecovery || skipCreationDraftRecovery) return withNotice(null);
  if (editorReleased) return withNotice(null);
  if (drafts.isError)
    return (
      <QueryErrorState
        onRetry={() => {
          setVerificationRevision((revision) => revision + 1);
          void drafts.refetch();
        }}
        retrying={drafts.isFetching}
      />
    );
  if (journalState === "failed")
    return (
      <QueryErrorState
        onRetry={() => {
          journalAttemptRef.current = null;
          setJournalState("checking");
          setVerificationRevision((revision) => revision + 1);
          void drafts.refetch();
        }}
        retrying={drafts.isFetching}
      />
    );
  // A closed editor's journal entry found since is filed like any other,
  // with the editor out of the way.
  if (openedBeforeDraftRead && !draft && journalState !== "promoting")
    return withNotice(null);
  if (
    !drafts.data ||
    !scopeVerified ||
    journalState === "checking" ||
    journalState === "promoting"
  )
    return (
      loading ?? (
        <DocumentEditorSkeleton
          title={document.title}
          iconRow={readPageIconRowHint(document.id)}
          shape={readDocumentShapeHint(document)}
          stalledLoad={
            widgetBridgeActive
              ? {
                  stage: t("editor.widgetDraftCheckStage"),
                  action: "get-preview-document-draft",
                }
              : undefined
          }
        />
      )
    );
  if (!draft || draftOpenElsewhere) return withNotice(null);
  if (outdated && !failure) return withNotice(null);
  // A live page still files legacy drafts automatically.
  if (!hasEditIdentity && !failure && !needsReview) return withNotice(null);
  if (needsReview && !failure && decisionsReady && draftLivenessKnown) {
    async function choose(
      choice: "keep_mine" | "use_saved" | "save_separately",
    ) {
      if (!draft || busy) return false;
      setBusy(true);
      setReviewFailedKey(null);
      try {
        let expectedDocumentUpdatedAt = document.updatedAt;
        let result = await resolveDraft.mutateAsync({
          choice,
          documentId: document.id,
          expectedDraftVersion: draft.version,
          expectedDraftTitle: draft.title,
          expectedDraftContent: draft.content,
          expectedDocumentUpdatedAt,
        });
        for (
          let attempt = 1;
          choice !== "keep_mine" &&
          attempt < 3 &&
          result.status === "document_conflict";
          attempt++
        ) {
          if (!result.document) break;
          if (pageHoldsDraft(draft, result.document)) {
            await discardDraft(draft, true);
            return true;
          }
          if (result.document.updatedAt === expectedDocumentUpdatedAt) break;
          expectedDocumentUpdatedAt = result.document.updatedAt;
          result = await resolveDraft.mutateAsync({
            choice,
            documentId: document.id,
            expectedDraftVersion: draft.version,
            expectedDraftTitle: draft.title,
            expectedDraftContent: draft.content,
            expectedDocumentUpdatedAt,
          });
        }
        await queryClient.refetchQueries(documentQueryFilter(document.id));
        await drafts.refetch();
        if (result.status !== "resolved") return false;
        showDraftFiled(result.choice, result.urlPath);
        return true;
      } catch {
        setReviewFailedKey(proofKey);
        toast.error(t("editor.reconcileSaveFailed"));
        return false;
      } finally {
        setBusy(false);
      }
    }
    return withNotice(
      <DocumentReconcileRecovery
        key={proofKey}
        state={{
          reason: reviewFailedKey === proofKey ? "save-failed" : "conflict",
          localDraft: draft.content,
          localTitle: draft.title,
          saving: busy,
        }}
        server={document}
        canEdit={!!document.canEdit}
        onKeepMine={() => choose("keep_mine")}
        onUseSaved={() => choose("use_saved")}
        onSaveSeparately={() => choose("save_separately")}
        onCopy={async () => {
          if (await writeClipboardText(draft.content))
            toast.success(t("editor.unsavedTextCopied"));
          else toast.error(t("editor.toolbar.clipboardAccessUnavailable"));
        }}
        onClose={() => {}}
      />,
    );
  }
  if (!failure)
    return (
      loading ?? (
        <DocumentEditorSkeleton
          title={document.title}
          iconRow={readPageIconRowHint(document.id)}
          shape={readDocumentShapeHint(document)}
        />
      )
    );
  return (
    <QueryErrorState
      onRetry={() => {
        automaticRecoveryRef.current = null;
        automaticLegacyRecoveryRef.current = null;
        setFailure(false);
        void queryClient.refetchQueries(documentQueryFilter(document.id));
        void drafts.refetch();
      }}
      retrying={busy || drafts.isFetching}
    />
  );
}
