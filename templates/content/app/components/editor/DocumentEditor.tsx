import { generateTabId } from "@agent-native/core/client/agent-chat";
import { trackEvent } from "@agent-native/core/client/analytics";
import { readClientAppState } from "@agent-native/core/client/application-state";
import {
  isReconcileLeadClient,
  useCollaborativeDoc,
  emailToColor,
  emailToName,
  type CollabUpdateAck,
  type CollabUser,
  type DisplacedCollabEdits,
} from "@agent-native/core/client/collab";
import { useFeatureFlag } from "@agent-native/core/client/feature-flags";
import {
  actionErrorMessage,
  callAction,
  setClientAppState,
  subscribeSessionInvalidation,
  tryCallActionKeepalive,
  useAvatarUrl,
  useDbSync,
  useSession,
} from "@agent-native/core/client/hooks";
import { isEmbedMcpChatBridgeActive } from "@agent-native/core/client/host";
import { useT } from "@agent-native/core/client/i18n";
import { useLab } from "@agent-native/core/client/labs";
import {
  useCreateResourceSuggestionProposal,
  useDecideResourceSuggestion,
  useDecideResourceSuggestionProposal,
  useReopenResourceSuggestion,
  useResourceSuggestions,
  useUpdateResourceSuggestion,
} from "@agent-native/core/client/review";
import type {
  ResourceSuggestion,
  SuggestionDecision,
} from "@agent-native/core/review";
import { normalizeDocumentTitle } from "@agent-native/core/shared";
import { BlockRegistryProvider } from "@agent-native/toolkit/app/blocks";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import type { TiptapComposerHandle } from "@agent-native/toolkit/composer";
import type {
  ContentNavigationPathEntry,
  Document,
  DocumentProperty,
  DocumentSyncStatus,
} from "@shared/api";
import type { EditorBlockIds } from "@shared/block-identity-ids";
import { readBlockLink, withoutBlockLink } from "@shared/block-link";
import { suggestionBlocksFieldId } from "@shared/blocks-field-suggestions";
import type { CommentAiRequest } from "@shared/comment-ai";
import { commentPropertyTarget } from "@shared/comment-property-target";
import { DOCUMENT_FLUSH_PROTOCOL } from "@shared/document-flush-protocol";
import {
  bodyHoldsChanges,
  changedBlocksBetween,
  mergeDocumentBodyIntents,
} from "@shared/document-intent-merge";
import {
  claimedEditorSave,
  editorSaveState,
  publishesEditorSaveState,
} from "@shared/editor-save-state";
import { LIVE_BODY_BACKFILL_FLAG } from "@shared/feature-flags";
import { CONTENT_SAVE_CHECK } from "@shared/labs";
import { isLocalSourceDirectoryId } from "@shared/local-source-directory";
import { canonicalizeNfm, docToNfm } from "@shared/nfm";
import { sameSourceMarkdown } from "@shared/source-markdown";
import {
  joinRewrittenParagraphs,
  listNumberDifferences,
  markdownSuggestionOperations,
} from "@shared/suggestion-diff";
import {
  SuggestionFormattingMappingError,
  suggestionMarkedSourceRanges,
} from "@shared/suggestion-formatting";
import { resolveMarkdownSuggestionRange } from "@shared/suggestion-rebase";
import { IconDatabase, IconLoader2 } from "@tabler/icons-react";
import { IconLock } from "@tabler/icons-react";
import {
  hashKey,
  type QueryClient,
  useQueryClient,
} from "@tanstack/react-query";
import { yDocToProsemirrorJSON } from "@tiptap/y-tiptap";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import type {
  ClipboardEvent,
  CSSProperties,
  MutableRefObject,
  ReactNode,
} from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import type { Awareness } from "y-protocols/awareness";
import type { Doc as YDoc } from "yjs";

import {
  contentBlockRegistry,
  createContentBlockRenderContext,
} from "@/blocks/contentBlockRegistry";
import { FormPageProvider } from "@/components/editor/form-canvas/FormPageProvider";
import { useAgentPanelSlot } from "@/components/layout/agent-panel-host";
import {
  type ContentCommentSurfaces,
  type ContentPanelLayout,
  resolveCommentSurfaces,
  resolveContentPanel,
  sameContentCommentSurfaces,
  sameContentPanelLayout,
} from "@/components/layout/content-layout";
import { useSidebarTrigger } from "@/components/layout/sidebar-trigger";
import { useContentLayout } from "@/components/layout/use-content-layout";
import { QueryErrorState } from "@/components/QueryErrorState";
import {
  remainingPageAfterDelete,
  stillOnPageOpenedForDelete,
} from "@/components/sidebar/document-sidebar-actions";
import {
  createContentSpaceSelectionQueue,
  SELECTED_CONTENT_SPACE_STORAGE_KEY,
  selectContentSpace,
} from "@/components/sidebar/select-content-space";
import { Button } from "@/components/ui/button";
import { flushDocumentPropertyWrites } from "@/hooks/document-property-persistence";
import {
  documentPropertyUndo,
  documentPropertyUndoKey,
} from "@/hooks/document-property-undo";
import { useComments, type CommentThread } from "@/hooks/use-comments";
import {
  useContentDatabaseRowView,
  useDeleteContentDatabase,
  useProcessBuilderBodyHydration,
} from "@/hooks/use-content-database";
import { useRecordContentVisit } from "@/hooks/use-content-recent";
import {
  useContentSpaces,
  type ContentSpaceSummary,
} from "@/hooks/use-content-spaces";
import { isPrivateDocumentEditorPath } from "@/hooks/use-db-sync";
import {
  documentPropertiesResponseMatchesScope,
  useDocumentProperties,
} from "@/hooks/use-document-properties";
import {
  mergeDocumentIntoDocumentCache,
  isDocumentUpdateConflict,
  isDocumentUpdateDisplacedPreserved,
  isDocumentUpdatePreservationRequired,
  isDocumentUpdateSuperseded,
  patchDocumentCaches,
  documentQueryFilter,
  documentQueryKey,
  startPageOpenCompanionReads,
  useContentNavigationContext,
  useDeleteDocument,
  useDocuments,
  usePageOpenDocument,
  useResolvePreviewDocumentDraft,
  useUpdatePreviewDocumentDraft,
  useUpdateDocument,
} from "@/hooks/use-documents";
import type { DocumentUpdateResult } from "@/hooks/use-documents";
import { useElementWidthValue } from "@/hooks/use-element-width-value";
import { useConvertPageToLiveCopyOnOpen } from "@/hooks/use-live-copy-backfill";
import { useLocalStorage } from "@/hooks/use-local-storage";
import {
  documentSyncStatusQueryKey,
  useDocumentSyncStatus,
  usePushDocumentToNotion,
} from "@/hooks/use-notion";
import {
  useOptimisticDocumentTitle,
  refreshLandingTitleHintCache,
} from "@/hooks/use-optimistic-document-title";
import { usePageTabTitle } from "@/hooks/use-page-tab-title";
import { usePendingTrash } from "@/hooks/use-pending-trash";
import { workspaceReferenceErrorMessage } from "@/lib/content-action-errors";
import { rememberContentLandingDocument } from "@/lib/content-landing";
import { withContentSaveOrigin } from "@/lib/content-save-telemetry";
import type { DesktopContentFileRevision } from "@/lib/desktop-content-files";
import { documentContentHash } from "@/lib/document-content-hash";
import { registerDocumentHistoryRestoreController } from "@/lib/document-history-restore-controller";
import { documentReadFailure } from "@/lib/document-read-failures";
import { rememberLandingTitleHint } from "@/lib/document-title-hint";
import {
  cachedFilesRootDocumentIds,
  cachedFilesSiblingDocumentIds,
} from "@/lib/files-navigation";
import { filesRootHintScope } from "@/lib/files-root-hint";
import { rememberLastLocationHint } from "@/lib/last-location-hint";
import {
  canWriteLinkedLocalSource,
  readDocumentFromLinkedLocalSource,
  watchLinkedLocalSource,
  writeDocumentToLinkedLocalSource,
} from "@/lib/local-content-source-files";
import {
  clearDocumentCreationConfirmed,
  getDocumentCreationBaseline,
  isDocumentCreationConfirmed,
  isDocumentCreationPending,
} from "@/lib/optimistic-document";
import {
  readDocumentShapeHint,
  readPageIconRowHint,
  readPageShapeHint,
  rememberPageIconRow,
  rememberPageShape,
} from "@/lib/page-startup-hints";
import { startupAnchor } from "@/lib/startup-timing";
import { cn } from "@/lib/utils";

import { ContentIcon } from "../icons/ContentIcon";
import {
  createAuthoredContentBase,
  type AuthoredContentBase,
} from "./authored-content-base";
import { commentRailThreads } from "./block-field-comment-threads";
import {
  BlockFieldCommentsProvider,
  useBlockFieldComments,
} from "./block-field-comments";
import {
  flushAllBlockFieldSaveControllersForDocument,
  flushBlockFieldSaveController,
  peekBlockFieldSaveController,
  readBlockFieldEditorState,
} from "./blockFieldSaveRegistry";
import {
  blockFieldVisit,
  visibleBlockFieldEditor,
  type BlockFieldVisit,
} from "./blockFieldTabs";
import {
  BlocksFieldSuggestionsProvider,
  useBlocksFieldSuggestions,
} from "./blocks-field-suggestion-sessions";
import {
  documentBodyHydrationIsPending,
  isEffectivelyEmptyDocumentContent,
} from "./body-hydration";
import { BuilderBodySyncingNotice } from "./BuilderBodySyncingNotice";
import {
  clipCommentThreads,
  useClipCommentFocus,
  useClipCommentHost,
  useClipCommentSources,
  type ClipCommentHost,
} from "./clip-embed/clip-comments";
import { flushBeforeSave } from "./collab-flush-before-save";
import {
  buildFollowUpConvergedContent,
  rebaseDivergedPeerEdit,
} from "./collab-save-rebase";
import {
  isCommentAiWorkingOn,
  missingCommentAiReplyIds,
  noteCommentAiPageChanges,
  useCommentAiRequests,
} from "./comment-ai";
import type { CommentTextAnchor } from "./comment-anchors";
import {
  commentThreadAt,
  commentThreadHoverHandlers,
  commentThreadMarkSelector,
  commentThreadQuote,
  type CommentBlockTarget,
} from "./comment-block-anchors";
import {
  CommentDraftProvider,
  CommentHistoryScrollContainer,
} from "./comment-drafts";
import { observeCommentLane } from "./comment-lane";
import {
  CommentsSidebar,
  preserveCommentComposerEscape,
  useCommentReplyDrafts,
  usePendingCommentDraft,
} from "./CommentsSidebar";
import { ContentImportDialog } from "./ContentImportDialog";
import { convergedContentNeedsSave } from "./converged-remote-save";
import { creationSaveBarrierIsSettled } from "./creation-save-barrier";
import { prepareInitialCreationSave } from "./creation-save-baseline";
import { BuilderArticleRowAutosaveRunner } from "./database-sources/BuilderArticleAutosave";
import type { DatabaseExportContext } from "./database/DatabaseExportDialog";
import {
  type DatabaseRowView,
  databaseRowPropertyOrder,
} from "./database/row-view-layout";
import {
  DatabaseItemPreviewPlaceholder,
  type DatabaseItemPreviewRow,
} from "./DatabaseItemPreviewPlaceholder";
import { directoryWidgetEditability } from "./directory-widget-editability";
import {
  DiscussionPeekBar,
  discussionPeekThread,
  isPageCommentThread,
  pageCommentMarks,
  pulseShownSubject,
} from "./discussion-panel";
import {
  displacedTypingMarkdown,
  keepDisplacedTyping,
} from "./displaced-typing";
import {
  isViewOnlyGitHubPage,
  shouldUseLiveDocumentCollaboration,
} from "./document-collaboration";
import {
  DOCUMENT_EDITOR_ADD_ICON_ROW_CLASS_NAME,
  DOCUMENT_EDITOR_COLUMN_CONTAINER_CLASS_NAME,
  DOCUMENT_EDITOR_DATABASE_TITLE_SIZE_CLASS_NAME,
  DOCUMENT_EDITOR_PAGE_TITLE_SIZE_CLASS_NAME,
  DOCUMENT_EDITOR_TITLE_CLASS_NAME,
  documentEditorBodyClassName,
  documentEditorDatabaseRegionClassName,
  documentEditorIconRowClassName,
  documentEditorTitleRegionClassName,
  type DocumentEditorIconRow,
} from "./document-editor-layout";
import {
  createDocumentFlushParticipant,
  createFlushObservedRef,
  type FlushLocalSnapshot,
} from "./document-flush-participant";
import { createHistorySession } from "./document-history-session";
import {
  type DocumentPagePanelTab,
  keepFocusInPagePanel,
  pagePanelEscapeCloses,
  returnFocusFromPagePanel,
  sendPagePanelAgentCommand,
  useAgentPanelState,
  usePagePanelEscape,
  usePagePanelMotion,
  usePagePanelShortcuts,
} from "./document-page-panel-state";
import {
  saveDocumentWithRebase,
  type DocumentContentBase,
} from "./document-save-rebase";
import {
  authoredCandidateMatchesContent,
  pendingSaveRetrySnapshot,
} from "./document-save-retry";
import { DocumentAccessScreen } from "./DocumentAccessScreen";
import { BacklinkCount } from "./DocumentBacklinks";
import { DocumentBlockFields } from "./DocumentBlockFields";
import { DocumentDatabase } from "./DocumentDatabase";
import { DocumentEditorSkeleton } from "./DocumentEditorSkeleton";
import { DocumentInfoPanel } from "./DocumentInfoPanel";
import { DocumentPagePanel } from "./DocumentPagePanel";
import { DocumentProperties } from "./DocumentProperties";
import { DocumentReconcileRecovery } from "./DocumentReconcileRecovery";
import {
  DocumentToolbar,
  type ToolbarBreadcrumbItem,
  type ToolbarBreadcrumbOpen,
} from "./DocumentToolbar";
import { isEditorContentClean } from "./editor-clean";
import type { EditorDraftSaveResult } from "./editor-draft-save";
import { reportEditorMerge } from "./editor-merge-telemetry";
import { EmojiPicker } from "./EmojiPicker";
import { LinkedLocalDocumentAgentBridge } from "./LinkedLocalDocumentAgentBridge";
import { useRegisterLiveEditorSession } from "./live-editor-session";
import {
  classifyLocalSourceRead,
  localSourceRevisionForQueuedEdit,
  localSourceRevisionForSave,
  type PendingLocalSourceWrite,
} from "./local-source-write-state";
import { NewPageStartingPoints } from "./NewPageStartingPoints";
import { NotionConflictBanner } from "./NotionConflictBanner";
import {
  PageChecksProvider,
  usePageChecks,
} from "./page-checks/page-checks-context";
import { PageCheckDialog } from "./page-checks/PageCheckDialog";
import {
  PageChecksPill,
  pageChecksToLookAt,
  PageChecksSection,
} from "./page-checks/PageChecksSection";
import {
  clearPageDraftJournalGeneration,
  listPageDraftJournal,
  syncPageDraftJournalBeforePersistingRecoveryDraft,
  writePageDraftJournal,
} from "./page-draft-journal";
import { PageDraftRecovery } from "./PageDraftRecovery";
import {
  AbandonedPageSaveError,
  mayClearRecoveryDraft,
  ownRecoveryDraftSupersededBySave,
  runPageSaveIfSessionActive,
  savePageWithRecovery,
  type PageSaveResult as DocumentSaveResult,
} from "./pageSession";
import {
  settleAcceptedDocumentPersistence,
  settleRevertedDocumentPersistence,
  trackPendingDocumentPersistence,
  type DocumentPersistenceFailure,
} from "./pending-document-persistence";
import { usePreviewControls } from "./preview-controls";
import {
  bodyCommentThreads,
  openThreadsByProperty,
  PropertyCommentsContext,
  revealPendingComment,
  threadPropertyId,
  type PropertyCommentsValue,
} from "./property-comments";
import { useReviewMarginSlide } from "./review-margin-slide";
import { StaticDocumentBody } from "./StaticDocumentBody";
import {
  enqueueSuggestionDecision,
  queuedSuggestionDecisions,
  singleDecisionMember,
  suggestionDecisionsSettled,
  suggestionDecisionView,
  updateQueuedSuggestionDecisions,
  useQueuedSuggestionDecisions,
  useSuggestionDecisionView,
  type QueuedSuggestionDecision,
} from "./suggestion-decision-queue";
import { scrollSuggestionIntoPageView } from "./suggestion-page-view";
import {
  createSuggestionAutosave,
  markSuggestionAutosaveSaved,
  queueSuggestionAutosave,
  resetSuggestionAutosave,
  retrySuggestionAutosave,
  SUGGESTION_AUTOSAVE_IDLE_MS,
} from "./suggestions/autosave-schedule";
import {
  canonicalSuggestionRevision,
  createSuggestionDraftSession,
  previewSuggestionDraft,
  editableSuggestionDraft,
  freshestSavedSuggestions,
  recordSuggestionReplacementIntent,
  suggestionDraftOperations,
  suggestionOperationKey,
  suggestionSessionVisuals,
  planSuggestionDraftPersistence,
  saveUnlessSuggestionChanged,
  suggestionAmendmentIdempotencyKey,
  suggestionProposalCreationIdempotencyKey,
  forgetSuggestionProposalCreationIdempotencyKey,
  type DraftSuggestion,
  type SuggestionDraftSession,
  type SuggestionPersistenceEntry,
  unpersistedDraftSuggestions,
  withdrawnSessionSuggestionIds,
} from "./suggestions/draft-session";
import { suggestedEditorIsolation } from "./suggestions/editor-isolation";
import { useRememberedEditorMode } from "./suggestions/editor-mode-memory";
import {
  carryOwnSuggestions,
  laterPage,
  readPageOnLiveCopyChange,
  suggestionPageFollow,
} from "./suggestions/follow-page";
import {
  createDraftSuggestionPresentationTransition,
  createObservedSuggestionPresentationTransition,
  drawnSuggestionPresentationOperations,
  hydrateSuggestionPresentationTransitions,
  preciseSuggestionPresentationOperations,
  retainCommittedSuggestionPresentationTransitions,
  resolveSuggestionPresentationRange,
  resolveSuggestionPresentationRangeInDraft,
  suggestionPresentationTransitionKey,
  type SuggestionPresentationTransition,
  type SuggestionPresentationTransitions,
} from "./suggestions/presentation-rebase";
import {
  acceptedPieces,
  forgetAccept,
  forgetPageRedos,
  forgetRedo,
  redoAfterUndo,
  redoMembers,
  rememberAccept,
  rememberRedo,
  reopenFailureIsFinal,
  settleAccept,
  undoAfterAccept,
  type RedoableAccept,
  type RedoAfterUndo,
  type UndoableAccept,
  type UndoAfterAccept,
} from "./suggestions/undo-accept";
import { SyncedPageBanner } from "./SyncedPageBanner";
import { T3AgentRequestSync } from "./T3AgentRequestSync";
import {
  refreshedProposalMembers,
  reviewedAsOne,
  reviewedInThread,
  reviewUnits,
  suggestionSourceThreadId,
  withReviewUnits,
} from "./thread-suggestions";
import {
  normalizeTitleText,
  stripMarkdownHeadingPrefixFromTitlePaste,
} from "./title-text";
import {
  useDocumentReconcileRecovery,
  type DocumentReconcileRecoveryState,
  type ReconcileRecoveryDraft,
  type ReconcileSaveBase,
  type UnsentReconcileSave,
} from "./useDocumentReconcileRecovery";
import {
  canProjectAcceptedSuggestion,
  getContentEditorSchema,
  VisualEditor,
} from "./VisualEditor";
import type {
  VisualEditorInitialSelection,
  VisualEditorSuggestion,
  VisualEditorHistoryController,
  VisualEditorHistoryState,
  VisualEditorPersistenceController,
  VisualEditorSelectionController,
  VisualEditorExternalContent,
  VisualEditorSelectionSnapshot,
  VisualEditorSuggestionPlacements,
  VisualEditorTextSelection,
} from "./VisualEditor";
import { WidgetVisualEditorBoundary } from "./WidgetLoadDiagnostic";

const NO_COMMENT_THREADS: CommentThread[] = [];
const NO_DRAFT_SUGGESTIONS: DraftSuggestion[] = [];

export function observeAcceptedCanonicalSettlement(args: {
  ydoc: YDoc;
  beforeContent: string;
  readbackContent: string;
  onRendered: () => void;
  onOutdated: (actualContent: string) => void;
  onError: (error: unknown) => void;
}) {
  const before = canonicalizeNfm(args.beforeContent);
  const readback = canonicalizeNfm(args.readbackContent);
  let rendered = false;
  const check = () => {
    if (rendered) return;
    try {
      const actual = canonicalizeNfm(
        docToNfm(yDocToProsemirrorJSON(args.ydoc, "default") as any),
      );
      if (actual === readback && actual !== before) {
        rendered = true;
        args.onRendered();
      } else if (actual !== before && actual !== readback) {
        args.onOutdated(actual);
      }
    } catch (error) {
      args.onError(error);
    }
  };
  args.ydoc.on("update", check);
  check();
  return () => args.ydoc.off("update", check);
}

export function shouldResumeSelectedSuggestionFromPageActions(
  capturedSelection: VisualEditorSelectionSnapshot | null,
  fromSelectionToolbar = false,
) {
  return capturedSelection == null && !fromSelectionToolbar;
}

export function restoreCapturedEditorSelection(
  controller: VisualEditorSelectionController | null,
  snapshot: VisualEditorSelectionSnapshot | null,
) {
  controller?.releaseSelectionPreservation();
  if (!controller || !snapshot) return false;
  return controller.restoreSelection(snapshot);
}

export function documentEditorCommentThreads(
  threads: CommentThread[] | null | undefined,
) {
  return threads ?? NO_COMMENT_THREADS;
}

const TAB_ID = generateTabId();

export function applyHistoryToDocumentBody(
  hasDatabase: boolean,
  controller: VisualEditorHistoryController | null,
  restored: Pick<
    Document,
    "content" | "updatedAt" | "revision" | "collabContentRevision"
  >,
) {
  if (hasDatabase) return true;
  return (
    controller?.replaceWithAuthoritativeContent({
      content: restored.content,
      contentUpdatedAt: restored.updatedAt,
      contentRevision: restored.revision ?? null,
      ...(restored.collabContentRevision !== undefined
        ? { collabContentRevision: restored.collabContentRevision }
        : {}),
    }) ?? false
  );
}

export function isHistoryRestoreReady(
  hasDatabase: boolean,
  controller: VisualEditorHistoryController | null,
  controllerDocumentId: string | null,
  documentId: string,
) {
  return (
    hasDatabase || (controller !== null && controllerDocumentId === documentId)
  );
}

interface DocumentEditorProps {
  documentId: string;
  databaseId?: string | null;
  databaseDocumentId?: string | null;
  viewId?: string | null;
  /** The view a row's full page was opened from, named in its address. */
  rowViewId?: string | null;
  foreground?: boolean;
}

export interface PageEditorSession {
  flush: () => Promise<void>;
  focusTitle: () => void;
}

/**
 * Opens the Page with its Comments showing: one thread when `threadId` is
 * set, a new comment on the Property `propertyId` names, a new comment on the
 * whole Page when `pageComment` is set, otherwise the list. A new `key` asks
 * again.
 */
export interface PageCommentIntent {
  key: number;
  documentId: string;
  threadId?: string | null;
  propertyId?: string;
  pageComment?: true;
}

export interface PageEditorSurfaceProps extends DocumentEditorProps {
  host: "page" | "preview";
  /** The view showing the row panel, which lays out its Properties. */
  rowView?: DatabaseRowView | null;
  /** The row whose panel holds this surface, drawn until its page is read. */
  previewRow?: DatabaseItemPreviewRow;
  onSessionChange?: (session: PageEditorSession | null) => void;
  onDelete?: () => Promise<void>;
  focusTitle?: boolean;
  onTitleFocused?: () => void;
  commentIntent?: PageCommentIntent | null;
}

type FieldSaveWatermark = { title: string; updatedAt: string | null };
type ContentSaveWatermark = {
  content: string;
  updatedAt: string | null;
  revision?: string;
};
type DocumentUtilityPanel = "info" | "comments" | null;

export function documentCanonicalMutationsEnabled(
  editorCanEdit: boolean,
  isSuggesting: boolean,
) {
  return editorCanEdit && !isSuggesting;
}

export function isSuggestionConflictActionError(error: unknown) {
  return (
    (error as { errorCode?: unknown } | null)?.errorCode ===
    "suggestion_conflict"
  );
}

export function isSuggestionStaleActionError(error: unknown) {
  return (
    (error as { errorCode?: unknown } | null)?.errorCode === "suggestion_stale"
  );
}

export function suggestionAmendmentTargetIsResolved(
  editingSuggestionId: string | null,
  suggestions: Array<Pick<ResourceSuggestion, "id" | "status">>,
) {
  if (!editingSuggestionId) return false;
  const suggestion = suggestions.find(
    (candidate) => candidate.id === editingSuggestionId,
  );
  return !!suggestion && suggestion.status !== "pending";
}

export function suggestionAmendmentResolutionConflicts(
  editingSuggestionId: string | null,
  suggestions: Array<Pick<ResourceSuggestion, "id" | "status">>,
  ownedDecisions: ReadonlyArray<{ id: string; decision: SuggestionDecision }>,
) {
  if (!suggestionAmendmentTargetIsResolved(editingSuggestionId, suggestions))
    return false;
  const suggestion = suggestions.find(
    (candidate) => candidate.id === editingSuggestionId,
  );
  return !ownedDecisions.some(
    (owned) =>
      owned.id === editingSuggestionId && owned.decision === suggestion?.status,
  );
}

export function suggestionDecisionPreviewContent(
  suggestion: Pick<ResourceSuggestion, "operations">,
  decision: SuggestionDecision,
  canonicalContent: string,
  optimistic = true,
) {
  if (!optimistic || decision === "rejected") return canonicalContent;
  const after = suggestion.operations[0]?.after as {
    markdown?: unknown;
  } | null;
  return typeof after?.markdown === "string"
    ? after.markdown
    : canonicalContent;
}

export function materializedSuggestionForDraft(
  persisted: ReadonlyMap<string, ResourceSuggestion>,
  draft: Pick<DraftSuggestion, "operations">,
) {
  const exact = persisted.get(suggestionOperationKey(draft.operations[0]!));
  if (exact) return exact;
  return persisted.size === 1
    ? (persisted.values().next().value ?? null)
    : null;
}

export function visibleSavedSuggestionsDuringDraftMaterialization(
  saved: ResourceSuggestion[],
  drafts: DraftSuggestion[],
  submitting: boolean,
  materializedIds: ReadonlySet<string>,
) {
  if (!submitting || drafts.length === 0) return saved;
  // The session's other saved suggestions stay on screen while it saves.
  const draftKeys = new Set(
    drafts.flatMap((draft) =>
      draft.operations[0] ? [suggestionOperationKey(draft.operations[0])] : [],
    ),
  );
  return saved.filter(
    (suggestion) =>
      !materializedIds.has(suggestion.id) ||
      !suggestion.operations[0] ||
      !draftKeys.has(suggestionOperationKey(suggestion.operations[0])),
  );
}

type SuggestionPresentationRecord = Pick<
  ResourceSuggestion,
  "id" | "status" | "operations"
> & { revision?: ResourceSuggestion["revision"] };

// While a decision made in Suggesting mode saves, the editor shows the Page as
// the decision leaves it, not the draft. The session's other edits are drawn
// on that Page the way saved suggestions are: drawn as drafts, they'd look for
// their typed text, which isn't on it, and drop out until the Page reads back.
export function sessionEditsDrawnAsSaved(
  saved: ResourceSuggestion[],
  sessionEdits: DraftSuggestion[],
  deciding: ReadonlySet<string>,
): SuggestionPresentationRecord[] {
  const edits = new Map(sessionEdits.map((edit) => [edit.id, edit]));
  const drawn: SuggestionPresentationRecord[] = saved.map((suggestion) => {
    const edit = edits.get(suggestion.id);
    return edit && !deciding.has(suggestion.id)
      ? { ...suggestion, operations: edit.operations }
      : suggestion;
  });
  const savedIds = new Set(saved.map((suggestion) => suggestion.id));
  for (const edit of sessionEdits) {
    if (savedIds.has(edit.id) || deciding.has(edit.id)) continue;
    drawn.push({ id: edit.id, status: "pending", operations: edit.operations });
  }
  return drawn;
}

type EditedSuggestionRevision = Pick<
  ResourceSuggestion,
  "id" | "revision" | "baseRevision"
>;

// A suggestion typed in Suggesting mode is saved before it's decided. Its
// saved copy is the one the save matched to it, and a saved suggestion the
// save amended is decided at the revision the save gave it. The suggestion
// being edited comes back from a save with nothing left to change when an
// earlier save already amended it, so it takes the revision the session
// recorded then, unless the card already shows a newer one.
export function suggestionToDecideAfterSave(
  persisted: ReadonlyMap<string, ResourceSuggestion>,
  target: ResourceSuggestion | DraftSuggestion,
  editing: EditedSuggestionRevision | null,
): ResourceSuggestion | null {
  if ("durability" in target)
    return materializedSuggestionForDraft(persisted, target);
  if (target.id === editing?.id)
    return (
      [...persisted.values()][0] ??
      (editing.revision > target.revision
        ? {
            ...target,
            revision: editing.revision,
            baseRevision: editing.baseRevision,
          }
        : target)
    );
  return (
    [...persisted.values()].find((saved) => saved.id === target.id) ?? target
  );
}

export function sameSuggestionAnchorIds(
  current: string[] | null,
  next: string[],
) {
  return (
    current !== null &&
    current.length === next.length &&
    current.every((id) => next.includes(id))
  );
}

// The editor redraws its highlights whenever this list changes, and the
// redraw renders the Page again, so a draft it can't map shares one empty
// list instead of making a new one every render.
export function previewDraftSuggestions(
  preview: ReturnType<typeof previewSuggestionDraft>,
) {
  return preview.status === "ready"
    ? preview.suggestions
    : NO_DRAFT_SUGGESTIONS;
}

export function documentEditorReservesInlineReviewSpace(args: {
  showInlineComments: boolean;
  preserveInlineReviewSpace: boolean;
  hasInlineCommentSpace: boolean;
  isDatabasePage: boolean;
}) {
  return (
    !args.isDatabasePage &&
    (args.showInlineComments ||
      (args.preserveInlineReviewSpace && args.hasInlineCommentSpace))
  );
}

export function documentEditorReviewReadsSettled(args: {
  isLocalFileDocument: boolean;
  hasThreads: boolean;
  hasSuggestions: boolean;
  commentsFetching: boolean;
  suggestionsFetching: boolean;
  commentsError: boolean;
  suggestionsError: boolean;
}) {
  return (
    args.isLocalFileDocument ||
    (args.hasThreads &&
      args.hasSuggestions &&
      !args.commentsFetching &&
      !args.suggestionsFetching &&
      !args.commentsError &&
      !args.suggestionsError)
  );
}

export function suggestionPresentation(
  suggestion: Pick<ResourceSuggestion, "id" | "status" | "operations">,
  currentMarkdown: string,
  transition?: SuggestionPresentationTransition,
  observedTransition?: SuggestionPresentationTransition,
  draftTransition?: SuggestionPresentationTransition,
): VisualEditorSuggestion | null {
  if (suggestion.status !== "pending") return null;
  const operation = suggestion.operations[0];
  if (!operation) return null;
  const before = operation.before as {
    markdown?: unknown;
    changedText?: unknown;
  } | null;
  const after = operation.after as {
    markdown?: unknown;
    changedText?: unknown;
  } | null;
  const operationAnchor = operation.anchor as {
    from?: unknown;
    to?: unknown;
  } | null;
  const supportedKinds = [
    "insert_text",
    "delete_text",
    "replace_text",
    "add_text_block",
    "set_inline_mark",
  ] as const;
  if (
    !supportedKinds.includes(
      operation.kind as (typeof supportedKinds)[number],
    ) ||
    typeof before?.changedText !== "string" ||
    typeof before.markdown !== "string" ||
    typeof after?.changedText !== "string" ||
    typeof after.markdown !== "string" ||
    typeof operationAnchor?.from !== "number" ||
    typeof operationAnchor.to !== "number"
  ) {
    return null;
  }
  const canonicalRange = resolveSuggestionPresentationRange(
    currentMarkdown,
    operation,
    transition,
    observedTransition,
  );
  const range =
    canonicalRange ??
    (draftTransition?.after === currentMarkdown
      ? resolveSuggestionPresentationRangeInDraft(
          draftTransition,
          operation,
          transition,
          observedTransition,
        )
      : null);
  if (!range) return null;
  const editorMarkdown = canonicalizeNfm(currentMarkdown);
  const currentText = currentMarkdown.slice(range.from, range.to);
  const editorRange = resolveMarkdownSuggestionRange(editorMarkdown, {
    before: { markdown: currentMarkdown, changedText: currentText },
    after: { markdown: currentMarkdown, changedText: currentText },
    anchor: {
      from: range.from,
      to: range.to,
      prefix: currentMarkdown.slice(Math.max(0, range.from - 32), range.from),
      suffix: currentMarkdown.slice(range.to, range.to + 32),
    },
  });
  if (!editorRange) return null;
  return {
    id: suggestion.id,
    kind: operation.kind as VisualEditorSuggestion["kind"],
    // The editor re-resolves a canonical operation on its own text, where only
    // the draft carries this one, so the anchor places it instead.
    canonicalOperation: canonicalRange ? operation : undefined,
    canonicalTransition: transition,
    observedTransition,
    beforeText: before.changedText,
    afterText: after.changedText,
    beforePresentation: {
      source: before.markdown,
      from: operationAnchor.from,
      to: operationAnchor.to,
    },
    afterPresentation: {
      source: after.markdown,
      from: operationAnchor.from,
      to: operationAnchor.from + after.changedText.length,
    },
    anchor: {
      from: editorRange.from,
      prefix: editorMarkdown.slice(
        Math.max(0, editorRange.from - 32),
        editorRange.from,
      ),
      suffix: editorMarkdown.slice(editorRange.to, editorRange.to + 32),
    },
    presentation: "canonical",
  };
}

export function suggestionPresentations(
  suggestion: Pick<ResourceSuggestion, "id" | "status" | "operations">,
  currentMarkdown: string,
  transition?: SuggestionPresentationTransition,
  observedTransition?: SuggestionPresentationTransition,
  draftTransition?: SuggestionPresentationTransition,
): VisualEditorSuggestion[] {
  // Decided edits have no presentation; skip their full-Page diff.
  if (suggestion.status !== "pending") return [];
  const original = suggestionPresentation(
    suggestion,
    currentMarkdown,
    transition,
    observedTransition,
    draftTransition,
  );
  if (suggestion.operations.length !== 1) return original ? [original] : [];
  const saved = suggestion.operations[0]!;
  if (saved.kind !== "replace_text") return original ? [original] : [];
  // A paragraph drawn whole can't place over an accepted edit to a word it
  // keeps, though its word pieces still can.
  const drawn = drawnSuggestionPresentationOperations(saved);
  const precise = preciseSuggestionPresentationOperations(saved);
  for (const operations of drawn === precise ? [drawn] : [drawn, precise]) {
    if (!operations) continue;
    const presentations = operations.map((operation) =>
      suggestionPresentation(
        { ...suggestion, operations: [operation] },
        currentMarkdown,
        transition,
        observedTransition,
        draftTransition,
      ),
    );
    if (presentations.every((presentation) => presentation !== null))
      return presentations as VisualEditorSuggestion[];
  }
  return original ? [original] : [];
}

export function documentEditorSuggestionPresentations(args: {
  savedSuggestions: SuggestionPresentationRecord[];
  drafts: DraftSuggestion[];
  currentMarkdown: string;
  editingSuggestionId: string | null;
  pendingSuggestionId: string | null;
  transitions: SuggestionPresentationTransitions;
  observedTransition?: SuggestionPresentationTransition;
}): VisualEditorSuggestion[] {
  const draftTransition =
    args.savedSuggestions.length > 0
      ? (createDraftSuggestionPresentationTransition(
          args.drafts,
          args.currentMarkdown,
        ) ?? undefined)
      : undefined;
  const savedPresentations: VisualEditorSuggestion[] = [];
  for (const suggestion of args.savedSuggestions) {
    if (suggestion.id === args.editingSuggestionId) continue;
    savedPresentations.push(
      ...suggestionPresentations(
        suggestion,
        args.currentMarkdown,
        args.transitions.get(suggestionPresentationTransitionKey(suggestion)),
        args.observedTransition,
        draftTransition,
      ),
    );
  }
  const draftPresentations: VisualEditorSuggestion[] = [];
  for (const suggestion of args.drafts) {
    if (suggestion.id === args.pendingSuggestionId) continue;
    const preciseDrafts = preciseDraftSuggestionPresentations(
      suggestion,
      args.currentMarkdown,
    );
    if (preciseDrafts) {
      draftPresentations.push(...preciseDrafts);
      continue;
    }
    const operation = suggestion.operations[0]!;
    const before = operation.before as { changedText: string };
    const after = operation.after as {
      markdown: string;
      changedText: string;
    };
    const beforeMarkdown = (operation.before as { markdown: string }).markdown;
    const operationAnchor = operation.anchor as { from: number; to: number };
    const shownText = args.currentMarkdown.slice(
      suggestion.anchor.from,
      suggestion.anchor.to,
    );
    const renumbered =
      shownText !== after.changedText &&
      listNumberDifferences(after.changedText, shownText) !== null;
    draftPresentations.push({
      id: suggestion.id,
      kind: operation.kind as VisualEditorSuggestion["kind"],
      beforeText: before.changedText,
      afterText: renumbered ? shownText : after.changedText,
      beforePresentation: {
        source: beforeMarkdown,
        from: operationAnchor.from,
        to: operationAnchor.to,
      },
      afterPresentation: renumbered
        ? {
            source: args.currentMarkdown,
            from: suggestion.anchor.from,
            to: suggestion.anchor.to,
          }
        : {
            source: after.markdown,
            from: operationAnchor.from,
            to: operationAnchor.from + after.changedText.length,
          },
      anchor: suggestion.anchor,
      presentation: "draft",
    });
  }
  return replaceSuggestionPresentations(savedPresentations, draftPresentations);
}

function replaceSuggestionPresentations(
  presentations: VisualEditorSuggestion[],
  replacements: VisualEditorSuggestion[],
): VisualEditorSuggestion[] {
  if (replacements.length === 0) return presentations;
  const replacedIds = new Set(
    replacements.map((presentation) => presentation.id),
  );
  return [
    ...presentations.filter(
      (presentation) => !replacedIds.has(presentation.id),
    ),
    ...replacements,
  ];
}

export function replaceAcceptedSuggestionPresentations(
  presentations: VisualEditorSuggestion[],
  accepted: VisualEditorSuggestion | VisualEditorSuggestion[] | null,
): VisualEditorSuggestion[] {
  return replaceSuggestionPresentations(
    presentations,
    accepted ? (Array.isArray(accepted) ? accepted : [accepted]) : [],
  );
}

export function replaceAcceptedProposalPresentations(
  presentations: VisualEditorSuggestion[],
  members: ResourceSuggestion[],
  beforeContent: string,
  readbackContent: string | null,
): VisualEditorSuggestion[] {
  const ids = new Set(members.map((member) => member.id));
  const settling = members.flatMap((member) =>
    suggestionPresentations(
      { ...member, status: "pending" },
      beforeContent,
    ).map((presentation) => ({
      ...presentation,
      presentation: canProjectAcceptedSuggestion(presentation)
        ? ("settling" as const)
        : ("canonical" as const),
      settlementReadbackContent: readbackContent,
    })),
  );
  return [
    ...presentations.filter((presentation) => !ids.has(presentation.id)),
    ...settling,
  ];
}

export function proposalDecisionPresentations(
  presentations: VisualEditorSuggestion[],
  decision: {
    accepted: boolean;
    continueSuggesting: boolean;
    members: ResourceSuggestion[];
    beforeContent: string;
    readbackContent: string | null;
  } | null,
): VisualEditorSuggestion[] {
  if (!decision?.accepted) return presentations;
  return replaceAcceptedProposalPresentations(
    presentations,
    decision.members,
    decision.beforeContent,
    decision.readbackContent,
  );
}

export function observedSuggestionDecisionTransition(
  single: {
    decision: SuggestionDecision;
    optimistic: boolean;
    continueSuggesting: boolean;
    suggestion: Pick<ResourceSuggestion, "operations">;
  } | null,
  proposal: {
    accepted: boolean;
    continueSuggesting: boolean;
    members: Array<Pick<ResourceSuggestion, "operations">>;
  } | null,
) {
  return single?.decision === "accepted" && single.optimistic
    ? (createObservedSuggestionPresentationTransition([single.suggestion]) ??
        undefined)
    : proposal?.accepted
      ? (createObservedSuggestionPresentationTransition(proposal.members) ??
        undefined)
      : undefined;
}

export function suggestionsWithQueuedDecisions(
  suggestions: ResourceSuggestion[],
  queued: readonly QueuedSuggestionDecision[],
): ResourceSuggestion[] {
  if (queued.length === 0) return suggestions;
  const decisions = new Map<string, SuggestionDecision>();
  for (const entry of queued)
    for (const member of entry.members)
      decisions.set(member.id, entry.decision);
  return suggestions.map((suggestion) => {
    const decision = decisions.get(suggestion.id);
    return decision && suggestion.status === "pending"
      ? { ...suggestion, status: decision }
      : suggestion;
  });
}

/** Accepted text shown over the original until the server's change arrives. */
export function queuedAcceptedPresentations(
  queued: readonly QueuedSuggestionDecision[],
): VisualEditorSuggestion[] {
  return queued.flatMap((entry) =>
    entry.decision !== "accepted"
      ? []
      : entry.members.flatMap((member) => {
          const before = member.operations[0]?.before as
            | { markdown?: unknown }
            | undefined;
          const source =
            entry.proposalId === null && typeof before?.markdown === "string"
              ? before.markdown
              : entry.beforeContent;
          return suggestionPresentations(
            { ...member, status: "pending" },
            source,
          ).map((presentation) => ({
            ...presentation,
            presentation: canProjectAcceptedSuggestion(presentation)
              ? ("settling" as const)
              : ("canonical" as const),
            frozen: true,
            settlementReadbackContent: null,
          }));
        }),
  );
}

export type ReopenedSuggestions = {
  ids: readonly string[];
  pageWhenUndoFinished: string | null;
};

export function reopenedSuggestionPresentations(
  presentations: VisualEditorSuggestion[],
  suggestions: readonly Pick<
    ResourceSuggestion,
    "id" | "status" | "operations"
  >[],
  reopened: ReopenedSuggestions | null,
  page: string,
): VisualEditorSuggestion[] {
  if (
    !reopened ||
    (reopened.pageWhenUndoFinished !== null &&
      reopened.pageWhenUndoFinished !== page)
  )
    return presentations;
  const placed = new Set(presentations.map((presentation) => presentation.id));
  const drawn = suggestions.flatMap((suggestion) => {
    if (!reopened.ids.includes(suggestion.id) || placed.has(suggestion.id))
      return [];
    const before = suggestion.operations[0]?.before as
      | { markdown?: unknown }
      | undefined;
    return typeof before?.markdown === "string"
      ? suggestionPresentations(suggestion, before.markdown)
      : [];
  });
  return drawn.length ? [...presentations, ...drawn] : presentations;
}

export function reopenedSuggestionsAtUndoStart(
  current: ReopenedSuggestions | null,
  page: string,
): ReopenedSuggestions {
  return {
    ids: current?.pageWhenUndoFinished === page ? current.ids : [],
    pageWhenUndoFinished: null,
  };
}

export function reopenedSuggestionsAwaitingHighlight(
  reopened: ReopenedSuggestions | null,
  anchoredIds: readonly string[] | null,
): ReadonlySet<string> {
  return new Set(
    reopened && reopened.pageWhenUndoFinished === null
      ? reopened.ids.filter((id) => !anchoredIds?.includes(id))
      : [],
  );
}

export function suggestionsAsAcceptedUntilDrawn(
  suggestions: ResourceSuggestion[],
  awaitingHighlight: ReadonlySet<string>,
): ResourceSuggestion[] {
  if (awaitingHighlight.size === 0) return suggestions;
  return suggestions.map(
    (suggestion): ResourceSuggestion =>
      awaitingHighlight.has(suggestion.id) && suggestion.status === "pending"
        ? { ...suggestion, status: "accepted" }
        : suggestion,
  );
}

export function suggestionsWithPieceReopening(
  suggestions: ResourceSuggestion[],
  reopeningId: string | null,
): ResourceSuggestion[] {
  if (reopeningId === null) return suggestions;
  return suggestions.map(
    (suggestion): ResourceSuggestion =>
      suggestion.id === reopeningId && suggestion.status === "accepted"
        ? { ...suggestion, status: "pending" }
        : suggestion,
  );
}

export function queuedDecisionTransition(
  queued: readonly QueuedSuggestionDecision[],
) {
  const accepted = queued.flatMap((entry) =>
    entry.decision === "accepted" ? entry.members : [],
  );
  return accepted.length > 0
    ? (createObservedSuggestionPresentationTransition(accepted) ?? undefined)
    : undefined;
}

export function createDocumentSuggestionDraftSession(
  input: Pick<
    Parameters<typeof createSuggestionDraftSession>[0],
    "id" | "baseContent" | "baseRevision" | "startedAt"
  >,
) {
  suggestionMarkedSourceRanges(input.baseContent);
  const content = canonicalizeNfm(input.baseContent);
  return {
    session: createSuggestionDraftSession({
      ...input,
      initialContent: content,
    }),
    content,
  };
}

export function suggestionDraftHasChanges(
  session: Pick<SuggestionDraftSession, "baseContent" | "initialContent">,
  content: string,
) {
  return (
    content !== (session.initialContent ?? canonicalizeNfm(session.baseContent))
  );
}

export function singleSuggestionDecisionLockAfterMismatch(
  current: { inFlight: boolean; activeSuggestionId: string | null },
  requestedDecision: SuggestionDecision,
  returnedStatus: ResourceSuggestion["status"],
) {
  return requestedDecision !== "accepted" && returnedStatus === "accepted"
    ? { inFlight: false, activeSuggestionId: null }
    : current;
}

export function preciseDraftSuggestionPresentations(
  suggestion: Pick<DraftSuggestion, "id" | "operations" | "anchor">,
  currentMarkdown: string,
): VisualEditorSuggestion[] | null {
  const operation = suggestion.operations[0];
  const before = operation?.before as { markdown?: unknown } | null;
  const after = operation?.after as {
    markdown?: unknown;
    changedText?: unknown;
  } | null;
  const operationAnchor = operation?.anchor as {
    from?: unknown;
    to?: unknown;
  } | null;
  if (
    operation?.kind !== "replace_text" ||
    typeof before?.markdown !== "string" ||
    typeof after?.markdown !== "string" ||
    typeof after.changedText !== "string" ||
    typeof operationAnchor?.from !== "number" ||
    typeof operationAnchor.to !== "number"
  )
    return null;

  const mappedStart = suggestion.anchor.from;
  const mappedEnd = suggestion.anchor.to;
  if (
    mappedStart < 0 ||
    mappedEnd > currentMarkdown.length ||
    currentMarkdown.slice(mappedStart, mappedEnd) !== after.changedText
  )
    return null;

  try {
    // Drawn as a saved suggestion is, so a draft keeps its shape on saving.
    const operations = joinRewrittenParagraphs(
      before.markdown,
      markdownSuggestionOperations(before.markdown, after.markdown),
    );
    if (operations.length === 0) return null;
    const presentations: VisualEditorSuggestion[] = [];
    let delta = 0;
    for (const preciseOperation of operations) {
      const from =
        mappedStart +
        preciseOperation.anchor.from -
        operationAnchor.from +
        delta;
      const to = from + preciseOperation.after.changedText.length;
      if (
        from < 0 ||
        to > currentMarkdown.length ||
        currentMarkdown.slice(from, to) !== preciseOperation.after.changedText
      )
        return null;
      const presentation = suggestionPresentation(
        {
          id: suggestion.id,
          status: "pending",
          operations: [preciseOperation],
        },
        before.markdown,
      );
      if (!presentation) return null;
      presentations.push({
        ...presentation,
        afterPresentation: { source: currentMarkdown, from, to },
        anchor: {
          from,
          prefix: currentMarkdown.slice(Math.max(0, from - 32), from),
          suffix: currentMarkdown.slice(to, to + 32),
        },
        presentation: "draft",
      });
      delta +=
        preciseOperation.after.changedText.length -
        preciseOperation.before.changedText.length;
    }
    return presentations;
  } catch (error) {
    if (!(error instanceof SuggestionFormattingMappingError)) throw error;
    return null;
  }
}

export function metadataUpdatesWithPendingTitle<
  T extends {
    title?: string;
    content?: string;
    description?: string;
    icon?: Document["icon"];
  },
>(
  updates: T,
  currentTitle: string,
  savedTitle: string,
): T & { title?: string } {
  if (updates.title !== undefined || currentTitle === savedTitle)
    return updates;
  return { ...updates, title: currentTitle };
}

// Typing writes each unsaved title into the cached page, and it stays there
// until a save carrying it answers. A cached title this editor wrote is no sign
// the server has it, however new the cached page is: a save of any other field
// moves its updatedAt too.
export function titleMatchConfirmsSave(args: {
  serverTitle: string;
  localTitle: string;
  lastSavedTitle: string;
  pendingTitle: string | null;
  unansweredTitle: string | null;
}) {
  if (args.serverTitle !== args.localTitle) return false;
  if (args.localTitle === args.lastSavedTitle) return true;
  return (
    args.pendingTitle !== args.localTitle &&
    args.unansweredTitle !== args.localTitle
  );
}

export function shouldAdoptServerTitle(args: {
  serverTitle: string;
  localTitle: string;
  lastSavedTitle: string;
  serverIsNewer: boolean;
  titleFocused: boolean;
  unansweredTitle: string | null;
}) {
  if (args.localTitle === args.lastSavedTitle) return true;
  return (
    args.serverIsNewer &&
    !args.titleFocused &&
    args.serverTitle !== args.unansweredTitle
  );
}

// Each typed title gets its own mark, so a save can tell the title it carried
// from the same text typed again after it was sent.
export type UnansweredTitle = { readonly title: string };

// A save settles the typed title it was sent with (`sent`) when the server
// accepts it or the request fails (`answer` is null). A conflict, superseded
// or preservation answer leaves it unanswered: the save behind it may send the
// title again, and that attempt writes it back into the cached page before its
// own answer.
export function unansweredTitleAfterSave(args: {
  unanswered: UnansweredTitle | null;
  sent: UnansweredTitle | null;
  answer: DocumentUpdateResult | null;
}) {
  if (args.sent === null || args.sent !== args.unanswered)
    return args.unanswered;
  if (
    args.answer &&
    (isDocumentUpdateConflict(args.answer) ||
      isDocumentUpdateSuperseded(args.answer) ||
      isDocumentUpdatePreservationRequired(args.answer))
  )
    return args.unanswered;
  return null;
}

// Saves are not queued behind each other, so an icon or other metadata save can
// carry the typed title while the title's own save is still out. A failed save
// answers for the title only when it is the last save carrying it; otherwise
// the one still out settles it.
export function createTitleMarkCarriers() {
  const carrying = new Map<UnansweredTitle, number>();
  return {
    send(mark: UnansweredTitle | null) {
      if (mark) carrying.set(mark, (carrying.get(mark) ?? 0) + 1);
    },
    /** Lets go of `mark` and returns the mark this save's answer settles. */
    settle(mark: UnansweredTitle | null, failed: boolean) {
      if (!mark) return null;
      const left = (carrying.get(mark) ?? 1) - 1;
      if (left > 0) carrying.set(mark, left);
      else carrying.delete(mark);
      return failed && left > 0 ? null : mark;
    },
  };
}

// A failed save puts the last saved title back into the cached page, unless a
// title typed after it was sent is waiting for its own save, whose answer
// settles it.
export function failedSaveRestoresSavedTitle(args: {
  sentTitle: string | undefined;
  unanswered: UnansweredTitle | null;
  sent: UnansweredTitle | null;
}) {
  return (
    args.sentTitle !== undefined &&
    (args.unanswered === null || args.unanswered === args.sent)
  );
}

export function refreshUnchangedTitleSaveWatermark(args: {
  serverTitle: string;
  serverUpdatedAt: string | null;
  lastSaved: FieldSaveWatermark;
}): FieldSaveWatermark {
  if (
    args.serverTitle !== args.lastSaved.title ||
    !args.serverUpdatedAt ||
    (args.lastSaved.updatedAt &&
      args.serverUpdatedAt <= args.lastSaved.updatedAt)
  ) {
    return args.lastSaved;
  }
  return { ...args.lastSaved, updatedAt: args.serverUpdatedAt };
}

export function shouldAttestUnchangedEditorSave(args: {
  hasUpdates: boolean;
  contentChanged: boolean;
  editorSessionId?: string;
  editGeneration?: number;
  confirmedEditGeneration: number;
  isLinkedLocalSource: boolean;
  isLocalFile: boolean;
}) {
  return (
    !args.hasUpdates &&
    !args.contentChanged &&
    !!args.editorSessionId &&
    // Only a generation the server has not confirmed has anything to settle.
    // Generation 0 is the page as loaded: attesting it would claim the stored
    // page as this editor's. A confirmed generation sent only its changed
    // fields, and the server refuses it again with a different field set.
    args.editGeneration !== undefined &&
    args.editGeneration > args.confirmedEditGeneration &&
    !args.isLinkedLocalSource &&
    !args.isLocalFile
  );
}

/**
 * Whether the page title moved away from this save's base because someone
 * else renamed it. The document can already hold this editor's own
 * optimistic title, which is not a conflict.
 */
export function titleRenamedByAnotherWriter({
  documentTitle,
  titleBase,
  title,
}: {
  documentTitle: string;
  titleBase: string | undefined;
  title: string;
}): boolean {
  return (
    titleBase !== undefined &&
    documentTitle !== titleBase &&
    documentTitle !== title
  );
}

export function refreshUnchangedContentSaveWatermark(args: {
  serverContent: string;
  serverUpdatedAt: string | null;
  lastSaved: ContentSaveWatermark;
}): ContentSaveWatermark {
  if (
    args.serverContent !== args.lastSaved.content ||
    !args.serverUpdatedAt ||
    (args.lastSaved.updatedAt &&
      args.serverUpdatedAt <= args.lastSaved.updatedAt)
  ) {
    return args.lastSaved;
  }

  return { ...args.lastSaved, updatedAt: args.serverUpdatedAt };
}

export type OwnContentSaveLineage = Map<
  string,
  { baseRevision: string; editGeneration: number }
>;

const OWN_CONTENT_SAVE_LINEAGE_LIMIT = 32;

// How long collaborators typing stays quiet before one editor saves it.
const REMOTE_SAVE_SETTLE_MS = 1500;

export function recordOwnContentSave(
  lineage: OwnContentSaveLineage,
  revision: string,
  link: { baseRevision: string; editGeneration: number },
) {
  lineage.delete(revision);
  lineage.set(revision, link);
  while (lineage.size > OWN_CONTENT_SAVE_LINEAGE_LIMIT) {
    lineage.delete(lineage.keys().next().value as string);
  }
}

// Edits made while an earlier save is in flight capture the pre-save base.
// The server's positional intent merge treats this editor's own committed
// blocks as a concurrent edit, so any inserted or removed block is preserved
// to History instead of saved. Advance the base only across revisions this
// editor session committed verbatim at an earlier generation.
export function ownConfirmedContentBase(args: {
  captured: DocumentContentBase;
  latest: ContentSaveWatermark;
  lineage: ReadonlyMap<
    string,
    { baseRevision: string; editGeneration: number }
  >;
  editGeneration: number;
}): ContentSaveWatermark | null {
  const target = args.captured.revision;
  let revision = args.latest.revision;
  if (!target || !revision || revision === target) return null;
  for (let step = 0; step < args.lineage.size; step++) {
    const link = args.lineage.get(revision);
    if (!link || link.editGeneration >= args.editGeneration) return null;
    if (link.baseRevision === target) return args.latest;
    revision = link.baseRevision;
  }
  return null;
}

// A browser save attempt ID names one exact payload. A hidden tab sends a
// keepalive copy of the pending save under its ID before the ordinary flush,
// so a flush moved onto this editor's newer base is a different payload and
// needs its own ID. The server then accepts both deliveries as the same edit
// generation instead of rejecting the second as a reused attempt. Page
// recovery keeps checking the earlier ID too, as long as that copy sent
// everything the new one does.
export type AcceptedAuthoredIntent = {
  baseRevision: string;
  editGeneration: number;
  candidateContent: string;
};

export function adoptOwnConfirmedBases(
  options: DocumentSaveOptions,
  content: string,
  ownBase: (captured: DocumentContentBase) => ContentSaveWatermark | null,
  priorAcceptedIntent: AcceptedAuthoredIntent | null = null,
): DocumentSaveOptions {
  const ownContentBase = options.contentBase && ownBase(options.contentBase);
  // The keepalive copy leaves out a body that matches its captured base, so
  // its receipt cannot confirm a body that the newer base turns into a change,
  // such as a revert of this editor's own earlier save.
  const earlierCopySentBody =
    !ownContentBase ||
    content !== options.contentBase?.content ||
    content === ownContentBase.content;
  const intent = options.authoredContentIntent;
  const ownIntentBase =
    intent &&
    ownBase({
      content: intent.baseContent,
      updatedAt: null,
      revision: intent.baseRevision,
    });
  const adoptedPriorIntent =
    !ownIntentBase &&
    intent &&
    intent.baseRevision &&
    priorAcceptedIntent &&
    priorAcceptedIntent.baseRevision === intent.baseRevision &&
    priorAcceptedIntent.editGeneration < intent.editGeneration &&
    priorAcceptedIntent.editGeneration > (intent.priorEditGeneration ?? -1)
      ? priorAcceptedIntent
      : null;
  if (!ownContentBase && !ownIntentBase && !adoptedPriorIntent) return options;
  return {
    ...options,
    ...(ownContentBase ? { contentBase: { ...ownContentBase } } : {}),
    ...(intent && ownIntentBase
      ? {
          authoredContentIntent: {
            editGeneration: intent.editGeneration,
            baseRevision: ownIntentBase.revision,
            baseContent: ownIntentBase.content,
            candidateContent: intent.candidateContent,
          },
        }
      : intent && adoptedPriorIntent
        ? {
            authoredContentIntent: {
              ...intent,
              priorCandidateContent: adoptedPriorIntent.candidateContent,
              priorEditGeneration: adoptedPriorIntent.editGeneration,
            },
          }
        : {}),
    ...(options.saveAttemptId
      ? {
          saveAttemptId: crypto.randomUUID(),
          equivalentSaveAttemptIds: earlierCopySentBody
            ? [
                options.saveAttemptId,
                ...(options.equivalentSaveAttemptIds ?? []),
              ]
            : undefined,
        }
      : {}),
  };
}

// The keepalive copy and the ordinary flush of one pending save share its
// attempt ID, so they must derive this field the same way, including for a
// title-only save.
export function loadedUpdatedAtForSave(
  contentBase: { updatedAt: string | null } | undefined,
  documentUpdatedAt: string | null,
): string | undefined {
  return contentBase?.updatedAt ?? documentUpdatedAt ?? undefined;
}

function readOnPageReturn(read: () => void) {
  const readIfShown = () => {
    if (window.document.visibilityState === "visible") read();
  };
  window.addEventListener("focus", read);
  window.document.addEventListener("visibilitychange", readIfShown);
  return () => {
    window.removeEventListener("focus", read);
    window.document.removeEventListener("visibilitychange", readIfShown);
  };
}

function compareBodyRevisionTokens(
  first: string | undefined,
  second: string | undefined,
): number | null {
  if (!first || !second) return null;
  const firstMatch = /^body:(0|[1-9]\d*):/.exec(first);
  const secondMatch = /^body:(0|[1-9]\d*):/.exec(second);
  if (!firstMatch || !secondMatch) return null;
  return Number(firstMatch[1]) - Number(secondMatch[1]);
}

function adoptConfirmedSaveWatermarks({
  saved,
  savedAt,
  title,
  content,
  updates,
  lastSavedTitleRef,
  lastSavedContentRef,
}: {
  saved: Document | undefined;
  savedAt: string;
  title: string;
  content: string;
  updates: {
    title?: string;
    content?: string;
    icon?: Document["icon"];
  };
  lastSavedTitleRef: MutableRefObject<FieldSaveWatermark>;
  lastSavedContentRef: MutableRefObject<ContentSaveWatermark>;
}) {
  if (updates.title !== undefined) {
    lastSavedTitleRef.current = { title, updatedAt: savedAt };
  } else if (
    (updates.content !== undefined || updates.icon !== undefined) &&
    saved?.title === lastSavedTitleRef.current.title
  ) {
    lastSavedTitleRef.current = {
      ...lastSavedTitleRef.current,
      updatedAt: savedAt,
    };
  }
  if (updates.content !== undefined) {
    const order = compareBodyRevisionTokens(
      saved?.revision,
      lastSavedContentRef.current.revision,
    );
    if (order === null || order >= 0) {
      lastSavedContentRef.current = {
        content,
        updatedAt: savedAt,
        ...(saved?.revision !== undefined ? { revision: saved.revision } : {}),
      };
    }
  } else if (
    (updates.title !== undefined || updates.icon !== undefined) &&
    saved?.content === lastSavedContentRef.current.content
  ) {
    lastSavedContentRef.current = {
      ...lastSavedContentRef.current,
      updatedAt: savedAt,
    };
  }
}

// What an embedded preview shows for a page it can't read. A full page shows
// DocumentAccessScreen instead.
function DocumentUnavailable() {
  const t = useT();
  const sidebarTrigger = useSidebarTrigger();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {sidebarTrigger ? (
        <div className="flex h-12 shrink-0 items-center px-4">
          {sidebarTrigger}
        </div>
      ) : null}
      <div className="flex min-h-0 flex-1 items-center justify-center bg-background px-6">
        <div className="flex max-w-sm flex-col items-center text-center">
          <div className="mb-5 flex size-12 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground">
            <IconLock size={22} />
          </div>
          <h1 className="text-2xl font-semibold tracking-normal">
            {t("empty.documentUnavailable")}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {t("empty.documentUnavailableDescription")}
          </p>
        </div>
      </div>
    </div>
  );
}

export function DocumentEditor({
  documentId,
  databaseId,
  databaseDocumentId,
  viewId,
  rowViewId,
  foreground = false,
}: DocumentEditorProps) {
  return (
    <PageEditorSurface
      // Each page open mounts its own surface, so a read started for the open
      // is adopted instead of refetched by a document switch.
      key={pageEditorSessionKey({ documentId, databaseId, databaseDocumentId })}
      documentId={documentId}
      databaseId={databaseId}
      databaseDocumentId={databaseDocumentId}
      viewId={viewId}
      rowViewId={rowViewId}
      foreground={foreground}
      host="page"
    />
  );
}

export function pageEditorSessionKey({
  documentId,
  databaseId,
  databaseDocumentId,
}: Pick<
  PageEditorSurfaceProps,
  "documentId" | "databaseId" | "databaseDocumentId"
>) {
  return `${documentId}:${databaseId ?? ""}:${databaseDocumentId ?? ""}`;
}

// A link to a named view opens on the collection's own page. Links the
// agent's view and setup actions return carry only `viewId`, so a missing
// `databaseId` means the page's own collection; one naming another collection
// is a stale link.
export function namedViewLinkMatchesPage({
  viewId,
  databaseId,
  pageDatabaseId,
}: {
  viewId: string | null | undefined;
  databaseId: string | null | undefined;
  pageDatabaseId: string | null | undefined;
}) {
  if (!viewId) return true;
  if (!pageDatabaseId) return false;
  return !databaseId || databaseId === pageDatabaseId;
}

export function suggestionModeCapability(args: {
  permission: boolean;
  bodyReady: boolean;
  primaryFieldAvailable: boolean;
}) {
  return {
    canStart: args.permission && args.bodyReady && args.primaryFieldAvailable,
    canContinue: args.permission,
  };
}

export function PageEditorSurface({
  documentId,
  databaseId,
  databaseDocumentId,
  viewId,
  rowViewId,
  rowView,
  previewRow,
  foreground = false,
  host,
  onSessionChange,
  onDelete,
  focusTitle = false,
  onTitleFocused,
  commentIntent,
}: PageEditorSurfaceProps) {
  const t = useT();
  const widgetBridgeActive = isEmbedMcpChatBridgeActive();
  const {
    query: documentQuery,
    fetchedForThisOpen,
    readsStartedEarly,
  } = usePageOpenDocument(documentId, { databaseId, databaseDocumentId });
  const {
    data: queriedDocument,
    dataUpdatedAt,
    error,
    errorUpdateCount,
    errorUpdatedAt,
    isError,
    isFetching,
  } = documentQuery;
  const queryClient = useQueryClient();
  const documentQueryKeyValue = documentQueryKey(documentId, {
    databaseId,
    databaseDocumentId,
  });
  useEffect(() => {
    if (readsStartedEarly) return;
    const cached = queryClient.getQueryData<Document>(
      documentQueryKey(documentId, { databaseId, databaseDocumentId }),
    );
    startPageOpenCompanionReads(
      queryClient,
      documentId,
      cached,
      readsStartedEarly,
    );
  }, [
    databaseDocumentId,
    databaseId,
    documentId,
    queryClient,
    readsStartedEarly,
  ]);
  const authoritativeSuccess = useAuthoritativeQuerySuccess(
    queryClient,
    documentQueryKeyValue,
  );
  const [manualRetry, setManualRetry] = useState<{
    documentId: string;
    fromAccessScreen: boolean;
    seq: number;
  } | null>(null);
  const manualRetrySeqRef = useRef(0);
  const isManualRetrying = manualRetry?.documentId === documentId;
  const admittedDocumentIdRef = useRef<string | null>(null);
  const loadFailureRef = useRef<DocumentLoadFailureState | null>(null);
  const document =
    queriedDocument?.id === documentId ? queriedDocument : undefined;
  const creationPending = document
    ? isDocumentCreationPending(queryClient, document)
    : false;
  const creationConfirmed = document
    ? isDocumentCreationConfirmed(queryClient, document)
    : false;
  const creationStartedRef = useRef(false);
  if (creationPending || creationConfirmed) creationStartedRef.current = true;
  useEffect(() => {
    if (!creationConfirmed) return;
    return () => {
      clearDocumentCreationConfirmed(queryClient, { id: documentId });
    };
  }, [creationConfirmed, documentId, queryClient]);
  const authoritativeReadRef = useRef<{
    queryIdentity: string;
    succeeded: boolean;
  }>({ queryIdentity: authoritativeSuccess.queryIdentity, succeeded: false });
  if (
    authoritativeReadRef.current.queryIdentity !==
    authoritativeSuccess.queryIdentity
  ) {
    authoritativeReadRef.current = {
      queryIdentity: authoritativeSuccess.queryIdentity,
      succeeded: false,
    };
  }
  if (
    document &&
    (authoritativeSuccess.generation > 0 ||
      (readsStartedEarly && !isFetching && !isError))
  ) {
    authoritativeReadRef.current.succeeded = true;
  }
  const creationAwaitingFirstRead =
    creationPending ||
    (creationConfirmed && !authoritativeReadRef.current.succeeded);
  const optimisticTitle = useOptimisticDocumentTitle(documentId, {
    seededTitle:
      queriedDocument?.id === documentId ? queriedDocument.title : null,
  });
  const loadFailure = updateDocumentLoadFailureState({
    previous: loadFailureRef.current,
    documentId,
    admitted: admittedDocumentIdRef.current === documentId,
    isDocumentCreationConfirmed: creationAwaitingFirstRead,
    dataUpdatedAt,
    errorUpdateCount,
    errorUpdatedAt,
    isError,
    authoritativeSuccess,
  });
  loadFailureRef.current = loadFailure;
  // A visited page is drawn from its cached read at once, and the read in
  // flight catches it up. Only pages whose body lives in the collab doc: their
  // editor takes edits once that doc, or this browser's saved copy of it, has
  // text, and seeds an empty doc only from a fresh read.
  const canOpenFromCache =
    !!document &&
    shouldUseLiveDocumentCollaboration({
      isLocalFileDocument: document.source?.mode === "local-files",
      isViewOnlyGitHubDocument: isViewOnlyGitHubPage(document.source),
      mcpDirectoryWidgetReadOnly: document.mcpDirectoryWidgetReadOnly === true,
    });
  const loadState = documentEditorLoadState({
    documentId,
    admittedDocumentId: admittedDocumentIdRef.current,
    hasDocument: Boolean(document),
    canOpenFromCache,
    isDocumentCreationConfirmed: creationAwaitingFirstRead,
    isDocumentCreationPending: creationPending,
    isFetchedAfterMount: fetchedForThisOpen,
    isFetching,
    isError,
    hasLoadFailure: loadFailure.failed,
    isManualRetrying,
    isAccessRetrying:
      isManualRetrying && manualRetry?.fromAccessScreen === true,
    error: documentReadFailure(queryClient, documentQueryKeyValue, {
      isError,
      error,
    }),
  });
  admittedDocumentIdRef.current = loadState.admittedDocumentId;

  useRecordContentVisit(
    { documentId },
    foreground &&
      host === "page" &&
      !viewId &&
      !!document &&
      document.mcpDirectoryWidgetReadOnly !== true &&
      !document.database &&
      !isError &&
      fetchedForThisOpen &&
      loadState.view === "editor",
  );

  async function retryDocumentQuery({ fromAccessScreen = false } = {}) {
    // A newer retry owns the flag; an older one finishing must not clear it.
    const seq = ++manualRetrySeqRef.current;
    setManualRetry({ documentId, fromAccessScreen, seq });
    try {
      await queryClient.cancelQueries({
        queryKey: documentQueryKey(documentId, {
          databaseId,
          databaseDocumentId,
        }),
        exact: true,
      });
      loadFailureRef.current = {
        documentId,
        queryIdentity: authoritativeSuccess.queryIdentity,
        baselineErrorUpdateCount: errorUpdateCount,
        baselineAuthoritativeSuccessGeneration: authoritativeSuccess.generation,
        failed: false,
      };
      await documentQuery.refetch();
    } finally {
      setManualRetry((current) => (current?.seq === seq ? null : current));
    }
  }

  if (loadState.view === "unavailable") {
    return host === "page" ? (
      <DocumentAccessScreen
        documentId={documentId}
        reloading={isManualRetrying}
        onReload={() => void retryDocumentQuery({ fromAccessScreen: true })}
      />
    ) : (
      <DocumentUnavailable />
    );
  }

  if (loadState.view === "error") {
    return (
      <QueryErrorState
        onRetry={() => void retryDocumentQuery()}
        retrying={isManualRetrying}
      />
    );
  }

  if (
    document &&
    !namedViewLinkMatchesPage({
      viewId,
      databaseId,
      pageDatabaseId: document.database?.id,
    })
  ) {
    return host === "page" ? (
      <Navigate to="/home" replace />
    ) : (
      <DocumentUnavailable />
    );
  }

  // An embedded widget keeps the page skeletons for the stall message they show.
  const previewPlaceholder =
    previewRow && !widgetBridgeActive ? (
      <DatabaseItemPreviewPlaceholder
        row={previewRow}
        documentId={documentId}
        databaseId={databaseId ?? null}
        databaseDocumentId={databaseDocumentId ?? null}
        rowView={rowView}
      />
    ) : null;

  if (previewPlaceholder && (!document || loadState.view === "skeleton")) {
    return previewPlaceholder;
  }

  if (!document || loadState.view === "skeleton") {
    return (
      <DocumentEditorSkeleton
        title={optimisticTitle}
        iconRow={readPageIconRowHint(documentId)}
        shape={
          document
            ? readDocumentShapeHint(document)
            : readPageShapeHint(documentId)
        }
        stalledLoad={
          widgetBridgeActive
            ? {
                stage: t("editor.widgetDocumentLoadStage"),
                action: "get-document",
              }
            : undefined
        }
      />
    );
  }

  const editor = (
    <DocumentCommentDraftProvider documentId={documentId}>
      <PageEditorSessionBody
        key={pageEditorSessionKey({
          documentId,
          databaseId,
          databaseDocumentId,
        })}
        documentId={documentId}
        document={document}
        foreground={
          foreground && host === "page" && !isError && fetchedForThisOpen
        }
        documentFresh={!isError && fetchedForThisOpen}
        creationStarted={creationStartedRef.current}
        creationAwaitingFirstRead={creationAwaitingFirstRead}
        databaseId={databaseId}
        databaseDocumentId={databaseDocumentId}
        viewId={viewId}
        rowViewId={rowViewId}
        rowView={rowView}
        schemaRowsExpected={previewRow?.collectionEditable}
        host={host}
        onSessionChange={onSessionChange}
        onDelete={onDelete}
        focusTitle={focusTitle}
        onTitleFocused={onTitleFocused}
        commentIntent={commentIntent}
      />
    </DocumentCommentDraftProvider>
  );
  return (
    <PageDraftRecovery
      key={pageEditorSessionKey({
        documentId,
        databaseId,
        databaseDocumentId,
      })}
      document={document}
      documentFresh={fetchedForThisOpen}
      loading={previewPlaceholder}
    >
      {editor}
    </PageDraftRecovery>
  );
}

function DocumentCommentDraftProvider({
  documentId,
  children,
}: {
  documentId: string;
  children: ReactNode;
}) {
  const { session } = useSession();
  return (
    <CommentDraftProvider
      documentId={documentId}
      currentUserEmail={session?.email}
      currentUserOrgId={session?.orgId}
    >
      {children}
    </CommentDraftProvider>
  );
}

/**
 * Whether a collab doc's body holds any text. Read from the doc itself, before
 * an editor projects it; markup and attributes are not text. Read on each
 * render until the doc is ready, so it stops at the first block with text.
 */
export function collabDocHasText(
  ydoc: {
    getXmlFragment(name: string): { toArray(): { toString(): string }[] };
  } | null,
): boolean {
  if (!ydoc) return false;
  return ydoc
    .getXmlFragment("default")
    .toArray()
    .some((block) => /\S/.test(block.toString().replace(/<[^>]*>/g, "")));
}

export function documentEditorLoadState({
  documentId,
  admittedDocumentId,
  hasDocument,
  canOpenFromCache = false,
  isDocumentCreationConfirmed = false,
  isDocumentCreationPending,
  isFetchedAfterMount,
  isFetching,
  isError,
  hasLoadFailure,
  isManualRetrying,
  isAccessRetrying = false,
  error,
}: {
  documentId: string;
  admittedDocumentId: string | null;
  hasDocument: boolean;
  /**
   * The cached document may be drawn before this open's read returns. Its
   * editor never seeds the collab doc from it (see `PageEditorSessionBody`),
   * and its body saves carry the cached revision, which the server checks.
   */
  canOpenFromCache?: boolean;
  isDocumentCreationConfirmed?: boolean;
  isDocumentCreationPending: boolean;
  isFetchedAfterMount: boolean;
  isFetching: boolean;
  isError: boolean;
  hasLoadFailure: boolean;
  isManualRetrying: boolean;
  /**
   * The retry started from the access screen, which stays mounted until the
   * read settles so it can't remount and retry again.
   */
  isAccessRetrying?: boolean;
  /**
   * The read's error, or while it is read again, the error it last failed
   * with: a refetch of a page with no data clears the query's own error.
   */
  error: unknown;
}) {
  const activeAdmittedDocumentId =
    admittedDocumentId === documentId ? admittedDocumentId : null;

  if (hasDocument && isDocumentCreationPending) {
    return {
      view: "editor" as const,
      admittedDocumentId: documentId,
    };
  }
  if (!isFetching && isError && isDocumentLoadUnavailableError(error)) {
    return {
      view: "unavailable" as const,
      admittedDocumentId: null,
    };
  }
  if (
    hasDocument &&
    isDocumentCreationConfirmed &&
    !isError &&
    !hasLoadFailure
  ) {
    return {
      view: "editor" as const,
      admittedDocumentId: documentId,
    };
  }
  if (
    hasDocument &&
    activeAdmittedDocumentId === documentId &&
    !hasLoadFailure
  ) {
    return {
      view: "editor" as const,
      admittedDocumentId: documentId,
    };
  }
  if (isManualRetrying || isError || hasLoadFailure) {
    return {
      view:
        isDocumentLoadUnavailableError(error) || (isAccessRetrying && !isError)
          ? ("unavailable" as const)
          : ("error" as const),
      admittedDocumentId: activeAdmittedDocumentId,
    };
  }
  if (
    hasDocument &&
    (canOpenFromCache || (isFetchedAfterMount && !isFetching))
  ) {
    return {
      view: "editor" as const,
      admittedDocumentId: documentId,
    };
  }
  return {
    view: "skeleton" as const,
    admittedDocumentId: activeAdmittedDocumentId,
  };
}

type DocumentLoadFailureState = {
  documentId: string;
  queryIdentity: string;
  baselineErrorUpdateCount: number;
  baselineAuthoritativeSuccessGeneration: number;
  failed: boolean;
};

export type AuthoritativeQuerySuccess = {
  queryIdentity: string;
  generation: number;
  errorUpdateCount: number;
};

export function subscribeToAuthoritativeQuerySuccess(
  queryClient: QueryClient,
  queryKey: readonly unknown[],
  onSuccess: (errorUpdateCount: number) => void,
) {
  const queryHash = hashKey(queryKey);
  return queryClient.getQueryCache().subscribe((event) => {
    if (
      event.type === "updated" &&
      event.query.queryHash === queryHash &&
      event.action.type === "success" &&
      event.action.manual !== true
    ) {
      onSuccess(event.query.state.errorUpdateCount);
    }
  });
}

function useAuthoritativeQuerySuccess(
  queryClient: QueryClient,
  queryKey: readonly unknown[],
): AuthoritativeQuerySuccess {
  const queryHash = hashKey(queryKey);
  const [success, setSuccess] = useState({
    queryHash,
    generation: 0,
    errorUpdateCount: 0,
  });

  useEffect(
    () =>
      subscribeToAuthoritativeQuerySuccess(
        queryClient,
        queryKey,
        (errorUpdateCount) => {
          setSuccess((current) => ({
            queryHash,
            generation:
              current.queryHash === queryHash ? current.generation + 1 : 1,
            errorUpdateCount,
          }));
        },
      ),
    [queryClient, queryHash],
  );

  return success.queryHash === queryHash
    ? { ...success, queryIdentity: queryHash }
    : { queryIdentity: queryHash, generation: 0, errorUpdateCount: 0 };
}

export function updateDocumentLoadFailureState({
  previous,
  documentId,
  admitted,
  isDocumentCreationConfirmed = false,
  dataUpdatedAt,
  errorUpdateCount,
  errorUpdatedAt,
  isError,
  authoritativeSuccess,
}: {
  previous: DocumentLoadFailureState | null;
  documentId: string;
  admitted: boolean;
  isDocumentCreationConfirmed?: boolean;
  dataUpdatedAt: number;
  errorUpdateCount: number;
  errorUpdatedAt: number;
  isError: boolean;
  authoritativeSuccess: AuthoritativeQuerySuccess;
}): DocumentLoadFailureState {
  const hasAuthoritativelyAdmittedDocument =
    admitted && !isDocumentCreationConfirmed;
  if (
    previous?.documentId !== documentId ||
    previous.queryIdentity !== authoritativeSuccess.queryIdentity
  ) {
    return {
      documentId,
      queryIdentity: authoritativeSuccess.queryIdentity,
      baselineErrorUpdateCount: errorUpdateCount,
      baselineAuthoritativeSuccessGeneration: authoritativeSuccess.generation,
      failed:
        isError || (errorUpdateCount > 0 && errorUpdatedAt > dataUpdatedAt),
    };
  }
  if (
    !isError &&
    authoritativeSuccess.generation >
      previous.baselineAuthoritativeSuccessGeneration &&
    authoritativeSuccess.errorUpdateCount >= errorUpdateCount
  ) {
    return {
      ...previous,
      baselineErrorUpdateCount: errorUpdateCount,
      baselineAuthoritativeSuccessGeneration: authoritativeSuccess.generation,
      failed: false,
    };
  }
  if (hasAuthoritativelyAdmittedDocument || previous.failed) return previous;
  return errorUpdateCount > previous.baselineErrorUpdateCount
    ? {
        ...previous,
        baselineAuthoritativeSuccessGeneration: authoritativeSuccess.generation,
        failed: true,
      }
    : previous;
}

export function isDocumentLoadUnavailableError(error: unknown) {
  const status =
    error && typeof error === "object"
      ? (error as { status?: unknown }).status
      : undefined;
  return status === 403 || status === 404;
}

// The server merges a concurrent edit (an agent's, another tab's) into what the
// browser sent. Only an unmodified echo is the editor's own snapshot; a merged
// result must reach the editor as an external one or it never shows the merge.
export function isSavedContentLocalEcho(
  sentContent: string | undefined,
  savedContent: string,
): boolean {
  return sentContent !== undefined && sentContent === savedContent;
}

export function newerMergedLocalSave<T extends { sequence: number }>(
  current: T | null,
  next: T,
): T {
  return current && current.sequence > next.sequence ? current : next;
}

export function resolveAcknowledgedDocumentSnapshot<
  T extends { id: string; updatedAt: string },
>(args: {
  currentDocumentId: string;
  incoming: T;
  acknowledged: T | null;
}): { document: T; acknowledged: T | null } {
  if (!args.acknowledged) {
    return { document: args.incoming, acknowledged: null };
  }
  if (args.acknowledged.id !== args.currentDocumentId) {
    return { document: args.incoming, acknowledged: null };
  }
  if (args.incoming.updatedAt >= args.acknowledged.updatedAt) {
    return { document: args.incoming, acknowledged: args.incoming };
  }
  return {
    document: args.acknowledged,
    acknowledged: args.acknowledged,
  };
}

export function updateAdditionalBlockContents(args: {
  current: Record<string, string>;
  activeDocumentId: string;
  sourceDocumentId: string;
  propertyId: string;
  content: string | null;
}): Record<string, string> {
  if (args.sourceDocumentId !== args.activeDocumentId) return args.current;
  if (args.content === null) {
    if (!(args.propertyId in args.current)) return args.current;
    const next = { ...args.current };
    delete next[args.propertyId];
    return next;
  }
  return args.current[args.propertyId] === args.content
    ? args.current
    : { ...args.current, [args.propertyId]: args.content };
}

// An editor binds to the live copy only when it mounts, so one mounted before
// the live copy loads is replaced once it does. Until then the stored body
// shows as static markup, and the visit mounts a single editor.
export function documentBodyAwaitsLiveCopy(args: {
  canEdit: boolean;
  suggesting: boolean;
  liveCopyDocumentId: string | null;
  liveCopyStatus: "loading" | "ready" | "error";
}): boolean {
  return (
    args.canEdit &&
    !args.suggesting &&
    args.liveCopyDocumentId !== null &&
    args.liveCopyStatus === "loading"
  );
}

// Only the editor that mounts as the stored body leaves takes its place; one
// that remounts later has no stored body to replace, and the stored body may
// lag the live copy it would be drawn over.
export function useReplacesStoredBody(
  documentId: string,
  awaitingLiveCopy: boolean,
): boolean {
  const [shownFor, setShownFor] = useState<string | null>(null);
  if (awaitingLiveCopy && shownFor !== documentId) setShownFor(documentId);
  useEffect(() => {
    if (!awaitingLiveCopy && shownFor !== null) setShownFor(null);
  }, [awaitingLiveCopy, shownFor]);
  return shownFor === documentId;
}

export function visualEditorInstanceKey(args: {
  documentId: string;
  documentUpdatedAt: string | null;
  isLocalFileDocument: boolean;
  canEdit: boolean;
  collabEditorEnabled: boolean;
  hasYDoc: boolean;
  localFileSyncRevision?: number;
}) {
  const mode = args.isLocalFileDocument
    ? `local-file:${args.localFileSyncRevision ?? 0}`
    : args.collabEditorEnabled && args.hasYDoc
      ? "live-ready"
      : args.canEdit
        ? "live-pending"
        : `snapshot:${args.documentUpdatedAt}`;
  return `${args.documentId}:${mode}`;
}

interface DocumentEditorBodyProps {
  documentId: string;
  document: Document;
  databaseId?: string | null;
  databaseDocumentId?: string | null;
  viewId?: string | null;
  rowViewId?: string | null;
  rowView?: DatabaseRowView | null;
  schemaRowsExpected?: boolean;
  host: "page" | "preview";
  onSessionChange?: (session: PageEditorSession | null) => void;
  onDelete?: () => Promise<void>;
  focusTitle: boolean;
  onTitleFocused?: () => void;
  commentIntent?: PageCommentIntent | null;
  foreground?: boolean;
  documentFresh?: boolean;
  creationStarted?: boolean;
  creationAwaitingFirstRead?: boolean;
}

type PendingDocumentSave = {
  historySessionId: string;
  editorSessionId: string;
  title: string;
  content: string;
  save: (
    title: string,
    content: string,
    options?: DocumentSaveOptions,
  ) => Promise<DocumentSaveResult>;
  canEditWhenQueued: boolean;
  contentEditVersion: number;
  editGeneration: number;
  contentAuthoredAfterRevision?: string;
  authoredContentIntent?: AuthoredContentIntent;
  authoredLocalOrigin?: string;
  contentBase: DocumentContentBase;
  titleBase: string;
  contentObservationEpoch: number;
  saveAttemptId: string;
  expectedLocalSourceRevision?: string | null;
  timeout: ReturnType<typeof setTimeout>;
};

type PendingLocalSourceVersion = {
  request: VisualEditorExternalContent;
  document: Document;
  revision: DesktopContentFileRevision | undefined;
};

type DocumentSaveOptions = {
  persistenceSequence?: number;
  telemetryOrigin?: "recovery";
  historySessionId?: string;
  editorSessionId?: string;
  allowQueuedSave?: boolean;
  requireActiveEditorSession?: boolean;
  expectedLocalSourceRevision?: string | null;
  writtenLocalSourceRevision?: DesktopContentFileRevision | undefined;
  contentBase?: DocumentContentBase;
  titleBase?: string;
  contentEditVersion?: number;
  editGeneration?: number;
  contentAuthoredAfterRevision?: string;
  authoredContentIntent?: AuthoredContentIntent;
  authoredLocalOrigin?: string;
  preRebaseAuthoredBase?: AuthoredContentBase;
  contentObservationEpoch?: number;
  saveAttemptId?: string;
  equivalentSaveAttemptIds?: string[];
  editorSnapshotTitle?: string;
  editorSnapshotTitleBase?: string;
  editorSnapshotContent?: string;
};

type AuthoredContentIntent = {
  editGeneration: number;
  baseRevision?: string;
  baseContent: string;
  candidateContent: string;
  priorCandidateContent?: string;
  priorEditGeneration?: number;
};

type DocumentUpdates = {
  title?: string;
  content?: string;
  description?: string;
  icon?: Document["icon"];
};

/**
 * What a save on a page whose body is written through its live copy reports.
 * The body reads as saved only once the server has acknowledged every
 * live-copy update; until then the collab client keeps resending them.
 */
export function liveCopyBodySaveResult(args: {
  titleSaved: boolean;
  writtenTitle?: string;
  bodyAcknowledged: boolean;
  writePathConfirmed: boolean;
  stillWritesThroughLiveCopy: boolean;
}): DocumentSaveResult {
  // The server stopped deriving the body, and leaving the live copy queued a
  // legacy save of it.
  if (!args.stillWritesThroughLiveCopy)
    return { contentPersisted: false, outcome: "superseded" };
  if (!args.bodyAcknowledged || !args.writePathConfirmed)
    return {
      contentPersisted: false,
      outcome: "pending_collaboration_flush",
      ...(args.writtenTitle !== undefined
        ? { writtenTitle: args.writtenTitle }
        : {}),
      ...(!args.titleSaved ? { titleRefused: true as const } : {}),
    };
  return { contentPersisted: args.titleSaved };
}

export function reconcileSaveOutcome(
  result: DocumentSaveResult,
): boolean | UnsentReconcileSave {
  if (result.outcome !== "pending_collaboration_flush" || result.titleRefused)
    return result.contentPersisted;
  return result.writtenTitle === undefined
    ? { unsent: true }
    : { unsent: true, writtenTitle: result.writtenTitle };
}

/**
 * What an editor writing a page's body through its live copy does with an
 * update's acknowledgment. An update the server already had, such as a resend
 * whose first answer was lost, changes nothing, so its answer cannot say
 * whether the server still writes the body from the live copy.
 */
export function liveCopyAcknowledgmentAction(
  ack: CollabUpdateAck,
): "keep" | "leave" | "confirm" {
  if (ack.liveCopy === "not_derived") return "leave";
  return ack.liveCopy === "unchanged" ? "confirm" : "keep";
}

/** Whether the server still writes the page's body from its live copy. */
export async function confirmLiveCopyWritePath(
  readDocument: () => Promise<Pick<Document, "writePath"> | null | undefined>,
): Promise<boolean> {
  const writePath = (await readDocument())?.writePath;
  if (!writePath)
    throw new Error("The page did not say how its body is written.");
  return writePath === "live_copy";
}

/**
 * Whether an editor writing a page's body through its live copy knows the
 * server still writes it from there. An acknowledgment that changed nothing
 * makes it unknown until a check, or a changed update's acknowledgment, says.
 */
export function liveCopyWritePathConfirmer(options: {
  readDocument: () => Promise<Pick<Document, "writePath"> | null | undefined>;
  leave: () => void;
}) {
  let known = true;
  let left = false;
  let acknowledgementVersion = 0;
  let running: Promise<void> | null = null;
  const leave = () => {
    left = true;
    options.leave();
  };
  const check = async () => {
    for (;;) {
      const readVersion = acknowledgementVersion;
      let live: boolean;
      try {
        live = await confirmLiveCopyWritePath(options.readDocument);
      } catch (error) {
        // It stays unknown, so a save asks again and reads as unsaved.
        console.warn(
          "Could not confirm that this page's body is still written from its live copy.",
          error,
        );
        return;
      }
      // An acknowledgment that came in while the page was read may be for an
      // update the server took after that read, so the answer may be stale.
      if (readVersion !== acknowledgementVersion) continue;
      if (!live) return leave();
      known = true;
      return;
    }
  };
  const start = () =>
    (running ??= check().finally(() => {
      running = null;
    }));
  return {
    acknowledge(action: ReturnType<typeof liveCopyAcknowledgmentAction>) {
      if (action === "leave") return leave();
      if (action === "keep") {
        known = true;
        if (running) acknowledgementVersion++;
        return;
      }
      known = false;
      acknowledgementVersion++;
      void start();
    },
    /** Settles any check, asking again once if it is still unknown. */
    async confirmed(): Promise<boolean> {
      while (running) await running;
      if (!known && !left) await start();
      return known && !left;
    },
  };
}

/**
 * Whether a save on a live-copy page sends its title, and against which base.
 * The page's body commits move its updatedAt without touching the title, so
 * only a title another writer changed makes this one stale.
 */
export function liveCopyTitleSave(args: {
  title: string;
  lastSavedTitle: string;
  documentTitle: string;
  titleBase: string | undefined;
}):
  | { send: false; renamedElsewhere: boolean }
  | { send: true; titleBase: string } {
  if (args.title === args.lastSavedTitle)
    return { send: false, renamedElsewhere: false };
  const titleBase = args.titleBase ?? args.lastSavedTitle;
  if (
    titleRenamedByAnotherWriter({
      documentTitle: args.documentTitle,
      titleBase,
      title: args.title,
    })
  )
    return { send: false, renamedElsewhere: true };
  return { send: true, titleBase };
}

export function enqueueDocumentSave<T>(
  queueRef: MutableRefObject<Promise<void>>,
  save: () => Promise<T>,
): Promise<T> {
  const queued = queueRef.current.then(save, save);
  queueRef.current = queued.then(
    () => undefined,
    () => undefined,
  );
  return queued;
}

export function enqueueRecoveryDraftTitleSync<
  T extends {
    title: string;
    supersedable?: boolean;
  },
>(
  queueRef: MutableRefObject<Promise<void>>,
  title: string,
  getCurrentDraft: () => T | null,
  sync: (draft: T) => Promise<void>,
): Promise<void> {
  return enqueueDocumentSave(queueRef, async () => {
    const draft = getCurrentDraft();
    if (!draft?.supersedable || draft.title === title) return;
    await sync(draft);
  });
}

export function shouldSubmitDocumentContent(input: {
  changed: boolean;
  stale: boolean;
  canRebase: boolean;
}) {
  return input.changed && (!input.stale || input.canRebase);
}

export function lifecycleKeepaliveDisposition(input: {
  titleChanged: boolean;
  contentChanged: boolean;
  sendsTitle: boolean;
  sendsContent: boolean;
}): "skip" | "send" | "fallback" {
  if (
    (input.titleChanged && !input.sendsTitle) ||
    (input.contentChanged && !input.sendsContent)
  )
    return "fallback";
  if (input.sendsTitle || input.sendsContent) return "send";
  return "skip";
}

export async function retainThenAdoptDisplacedWinner(input: {
  ownerVersion: number;
  currentVersion: () => number;
  ownerGeneration: number;
  currentGeneration: () => number;
  retain: () => Promise<void>;
  adopt: () => void;
}) {
  await input.retain();
  if (
    input.currentVersion() !== input.ownerVersion ||
    input.currentGeneration() !== input.ownerGeneration
  )
    return false;
  input.adopt();
  return true;
}

function commentSurfacesForEditorWidth(
  width: number,
  current: ContentCommentSurfaces,
) {
  const next = resolveCommentSurfaces({
    pageWidth: width,
    previous: current,
  });
  return sameContentCommentSurfaces(next, current) ? current : next;
}

function panelLayoutForEditorWidth(width: number, current: ContentPanelLayout) {
  const next = resolveContentPanel({
    rowWidth: width,
    viewportWidth: window.innerWidth,
  });
  return sameContentPanelLayout(next, current) ? current : next;
}

export function positionAnchoredCommentCard({
  anchorRect,
  containerRect,
  boundaryRect = containerRect,
  cardHeight,
  preferredWidth = 320,
  gap = 4,
  edge = 16,
}: {
  anchorRect: Pick<DOMRect, "top" | "bottom" | "left" | "right">;
  containerRect: Pick<DOMRect, "top" | "bottom" | "left" | "right" | "width">;
  boundaryRect?: Pick<DOMRect, "top" | "bottom">;
  cardHeight: number;
  preferredWidth?: number;
  gap?: number;
  edge?: number;
}) {
  const width = Math.min(preferredWidth, containerRect.width - edge * 2);
  const centeredLeft =
    (anchorRect.left + anchorRect.right) / 2 - containerRect.left - width / 2;
  const left = Math.min(
    containerRect.width - width - edge,
    Math.max(edge, centeredLeft),
  );
  const below = anchorRect.bottom - containerRect.top + gap;
  const above = anchorRect.top - containerRect.top - cardHeight - gap;
  const fitsBelow =
    anchorRect.bottom + gap + cardHeight <= boundaryRect.bottom - edge;
  return {
    left,
    top: fitsBelow
      ? below
      : Math.max(boundaryRect.top - containerRect.top + edge, above),
    width,
    maxHeight: commentCardMaxHeight(boundaryRect, edge),
    placement: fitsBelow ? ("below" as const) : ("above" as const),
  };
}

// The card scrolls with the page and is re-clamped on every scroll, so any
// part taller than the visible scroller can never be scrolled into view.
function commentCardMaxHeight(
  boundaryRect: Pick<DOMRect, "top" | "bottom">,
  edge: number,
) {
  return Math.max(0, boundaryRect.bottom - boundaryRect.top - edge * 2);
}

export type AnchoredCommentPosition = {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  placement: "above" | "below";
};

export function sameAnchoredCommentPosition(
  left: AnchoredCommentPosition | null,
  right: AnchoredCommentPosition | null,
) {
  if (left === right) return true;
  if (!left || !right) return false;
  return (
    left.left === right.left &&
    left.top === right.top &&
    left.width === right.width &&
    left.maxHeight === right.maxHeight &&
    left.placement === right.placement
  );
}

export function pendingCommentTargetMatches(
  marked: Iterable<Pick<Element, "textContent">>,
  quotedText: string,
) {
  const elements = [...marked];
  return (
    elements.length > 0 &&
    elements.map((element) => element.textContent ?? "").join("") === quotedText
  );
}

export function commentCardBoundaryRect(
  scrollerRect: Pick<DOMRect, "top" | "bottom">,
  floatingControlsRect?: Pick<DOMRect, "bottom"> | null,
) {
  return {
    top: Math.max(
      scrollerRect.top,
      floatingControlsRect?.bottom ?? scrollerRect.top,
    ),
    bottom: scrollerRect.bottom,
  };
}

export function positionUnanchoredCommentCard({
  containerRect,
  boundaryRect,
  preferredWidth = 320,
  edge = 16,
}: {
  containerRect: Pick<DOMRect, "top" | "width">;
  boundaryRect: Pick<DOMRect, "top" | "bottom">;
  preferredWidth?: number;
  edge?: number;
}) {
  return {
    left: edge,
    top: boundaryRect.top - containerRect.top + edge,
    width: Math.max(
      0,
      Math.min(preferredWidth, containerRect.width - edge * 2),
    ),
    maxHeight: commentCardMaxHeight(boundaryRect, edge),
    placement: "below" as const,
  };
}

export function documentEditorShowsInlineComments(args: {
  showIndicators: boolean;
  hasInlineCommentSpace: boolean;
  hasOpenCommentThreads: boolean;
  hasSelectedCommentThread: boolean;
  hasPendingComment: boolean;
}) {
  return (
    args.showIndicators &&
    args.hasInlineCommentSpace &&
    (args.hasOpenCommentThreads ||
      args.hasSelectedCommentThread ||
      args.hasPendingComment)
  );
}

/**
 * Whether the margin still shows a thread AI just resolved. Its Resolved by
 * AI mark holds the margin open until it fades, even when AI resolved the
 * page's last open thread. Only the open tab's threads count: another tab's
 * mark isn't on screen to fade, so it would hold an empty margin.
 */
export function documentEditorHasFreshAiResolution(
  threads: readonly CommentThread[] | null | undefined,
  openFieldId: string | null,
  freshResolutions: ReadonlyMap<string, unknown>,
) {
  if (!threads || freshResolutions.size === 0) return false;
  return commentRailThreads(threads, openFieldId).some(
    (thread) =>
      thread.resolved &&
      freshResolutions.has(thread.threadId) &&
      !isPageCommentThread(thread),
  );
}

/**
 * What the page panel shows. `utilityPanel === "comments"` alone only means a
 * comment is in focus, which the margin or a card on the text shows; the panel
 * takes it when Discussion was asked for, or for a suggestion with no margin to
 * open beside.
 */
export function documentPagePanelTab(args: {
  agentInPanel: boolean;
  commentsHistoryDrawerOpen: boolean;
  utilityPanel: DocumentUtilityPanel;
  selectedSuggestionId: string | null;
  hasInlineCommentSpace: boolean;
}): DocumentPagePanelTab | null {
  if (args.agentInPanel) return "agent";
  if (args.commentsHistoryDrawerOpen) return "comments";
  if (args.utilityPanel === "info") return "info";
  return args.utilityPanel === "comments" &&
    args.selectedSuggestionId &&
    !args.hasInlineCommentSpace
    ? "comments"
    : null;
}

/**
 * What Comment on a Property in Info does with the new Comment already
 * started. One is written at a time, and its words aren't dropped for another:
 * Comment goes back to them, under their Property in Info or beside the Page's
 * text. One started on this Property opens again as it was.
 */
export function infoPropertyCommentStart(
  pending: { propertyId?: string | undefined; written: boolean } | null,
  propertyId: string,
): "start" | "reopen" | "returnToProperty" | "returnToPage" {
  if (pending?.propertyId === propertyId) return "reopen";
  if (!pending?.written) return "start";
  return pending.propertyId ? "returnToProperty" : "returnToPage";
}

/**
 * Whether the new Comment being written keeps its place when another starts:
 * it has words in it, and its Property, if any, is still on the Page. Info
 * shows it under that Property even when it's hidden, and under its error when
 * the Properties can't be read, but one whose Property was deleted can't be
 * posted, so another Comment replaces it. Properties not yet read keep it.
 */
export function pendingCommentHeld(
  pending: { propertyId?: string | undefined; written: boolean },
  properties: readonly { definition: { id: string } }[] | undefined,
): boolean {
  if (!pending.written) return false;
  if (!pending.propertyId || !properties) return true;
  return properties.some(
    ({ definition }) => definition.id === pending.propertyId,
  );
}

/** The page editor an event belongs to, by its path or else by focus. */
function documentEditorEventOwner(event: KeyboardEvent) {
  const pathOwner = event
    .composedPath()
    .find(
      (node): node is HTMLElement =>
        node instanceof HTMLElement && !!node.dataset.pageEditorOwner,
    );
  const activeElement = window.document.activeElement;
  const owner =
    pathOwner ??
    (activeElement instanceof HTMLElement
      ? activeElement.closest<HTMLElement>("[data-page-editor-owner]")
      : null);
  return owner?.dataset.pageEditorOwner ?? null;
}

export function utilityPanelAfterCommentFocusDismissal(
  utilityPanel: DocumentUtilityPanel,
): DocumentUtilityPanel {
  return utilityPanel === "comments" ? null : utilityPanel;
}

type DocumentCommentSurfaceLayout = {
  commentsHistoryDrawerOpen: boolean;
  hasInlineCommentSpace: boolean;
};

function documentEditorHasCommentSurface(args: DocumentCommentSurfaceLayout) {
  return args.commentsHistoryDrawerOpen || args.hasInlineCommentSpace;
}

export function dismissDocumentCommentFocus(
  args: DocumentCommentSurfaceLayout & {
    closeReply: () => void;
    clearFocus: () => void;
    closePanel: () => void;
  },
) {
  args.closeReply();
  args.clearFocus();
  if (!documentEditorHasCommentSurface(args)) args.closePanel();
}

export {
  documentEditorDatabaseRegionClassName,
  documentEditorTitleRegionClassName,
};

export function resizeDocumentTitleTextarea(
  textarea: Pick<HTMLTextAreaElement, "scrollHeight" | "style">,
) {
  textarea.style.height = "auto";
  textarea.style.height = `${textarea.scrollHeight}px`;
}

export function documentTitleWidthChanged(
  previousWidth: number,
  nextWidth: number,
) {
  return Math.abs(nextWidth - previousWidth) >= 0.5;
}

export function documentEditorDefaultIconKind(
  document: Pick<Document, "database">,
) {
  return document.database ? "database" : null;
}

export function databaseMembershipDatabaseTitle(
  membership: Document["databaseMembership"],
) {
  return membership?.databaseTitle?.trim() || "Untitled collection";
}

export function documentEditorBreadcrumbItems(
  document: Pick<
    Document,
    "id" | "parentId" | "title" | "icon" | "databaseMembership"
  >, // i18n-ignore type expression
  documents: Pick<Document, "id" | "parentId" | "title" | "icon">[], // i18n-ignore type expression
) {
  const byId = new Map(documents.map((doc) => [doc.id, doc]));
  const parents: ToolbarBreadcrumbItem[] = [];
  const seen = new Set<string>([document.id]);
  const pathParentId = byId.get(document.id)?.parentId;
  let parentId =
    document.parentId ??
    (pathParentId && isLocalSourceDirectoryId(pathParentId)
      ? pathParentId
      : null);

  while (parentId) {
    if (seen.has(parentId)) break;
    seen.add(parentId);
    const parent = byId.get(parentId);
    if (!parent) break;
    parents.unshift(
      isLocalSourceDirectoryId(parent.id)
        ? { title: parent.title, icon: null, iconKind: "folder" }
        : {
            id: parent.id,
            title: parent.title,
            icon: parent.icon,
          },
    );
    parentId = parent.parentId;
  }

  const pageItems = [
    ...parents,
    {
      id: document.id,
      title: document.title,
      icon: document.icon,
    },
  ];
  const membership = document.databaseMembership;
  if (
    !membership ||
    !membership.databaseDocumentId ||
    pageItems.some((item) => item.id === membership.databaseDocumentId)
  ) {
    return pageItems;
  }

  return [
    {
      id: membership.databaseDocumentId,
      title: databaseMembershipDatabaseTitle(membership),
      icon: null,
    },
    ...pageItems,
  ];
}

export function documentEditorBreadcrumbNavigationItems(
  items: ToolbarBreadcrumbItem[],
  documents: Pick<
    Document,
    | "id"
    | "parentId"
    | "title"
    | "icon"
    | "position"
    | "database"
    | "databaseMembership"
    | "source"
  >[], // i18n-ignore type expression
  spaces: Pick<ContentSpaceSummary, "filesDocumentId" | "name">[], // i18n-ignore type expression
  context?: {
    currentDocumentId: string;
    currentParentId: string | null;
    currentDatabaseSystemRole: string | null;
    catalogDocumentId: string | null;
    workspacesTitle: string;
  },
  navigationPath: Pick<
    ContentNavigationPathEntry,
    "id" | "parentId" | "databaseId"
  >[] = [], // i18n-ignore type expression
): ToolbarBreadcrumbItem[] {
  const peerDocuments = documents.filter(
    (item) => !item.database?.systemRole && item.source?.kind !== "folder",
  );
  const documentById = new Map(documents.map((item) => [item.id, item]));
  const pathEntryById = new Map(
    navigationPath.map((entry) => [entry.id, entry]),
  );
  const workspaceDocumentIds = new Set(
    spaces.map((space) => space.filesDocumentId),
  );

  const navigationItems = items.map<ToolbarBreadcrumbItem>((item) => {
    if (item.id && workspaceDocumentIds.has(item.id)) {
      return {
        ...item,
        iconKind: "folder",
        menuItems: spaces.map((space) => ({
          id: space.filesDocumentId,
          title: space.name,
          icon: null,
          iconKind: "folder",
        })),
      };
    }

    const current = item.id ? documentById.get(item.id) : null;
    if (!current) {
      const entry = item.id ? pathEntryById.get(item.id) : undefined;
      // Peers of an item under an unreadable parent are not listable.
      if (
        !entry?.databaseId ||
        (entry.parentId !== null && !pathEntryById.has(entry.parentId))
      ) {
        return item;
      }
      return {
        ...item,
        filesDatabaseId: entry.databaseId,
        siblings: {
          filesDatabaseId: entry.databaseId,
          parentId: entry.parentId,
        },
      };
    }
    const membershipDocumentId =
      current.databaseMembership?.databaseDocumentId ?? null;
    const siblings = peerDocuments
      .filter((candidate) => {
        if (candidate.parentId !== current.parentId) return false;
        if (current.parentId) return true;
        return (
          candidate.databaseMembership?.databaseDocumentId ===
          membershipDocumentId
        );
      })
      .sort(
        (left, right) =>
          left.position - right.position ||
          left.title.localeCompare(right.title),
      );
    const filesDatabaseId = current.databaseMembership?.databaseId ?? null;
    if (siblings.length < 2) return { ...item, filesDatabaseId };
    return {
      ...item,
      filesDatabaseId,
      menuItems: siblings.map((sibling) => ({
        id: sibling.id,
        title: sibling.title,
        icon: sibling.icon,
        filesDatabaseId: sibling.databaseMembership?.databaseId ?? null,
      })),
    };
  });

  if (
    context?.catalogDocumentId &&
    context.currentParentId === null &&
    context.currentDatabaseSystemRole === "files" &&
    workspaceDocumentIds.has(context.currentDocumentId)
  ) {
    const workspacesItem: ToolbarBreadcrumbItem = {
      id: context.catalogDocumentId,
      title: context.workspacesTitle,
      iconKind: "folder",
    };
    return [workspacesItem, ...navigationItems];
  }

  return navigationItems;
}

function PageEditorSessionBody({
  documentId,
  document: incomingDocument,
  databaseId,
  databaseDocumentId,
  viewId,
  rowViewId,
  rowView: panelRowView,
  schemaRowsExpected,
  host,
  onSessionChange,
  onDelete,
  focusTitle,
  onTitleFocused,
  commentIntent,
  foreground = false,
  documentFresh = false,
  creationStarted = false,
  creationAwaitingFirstRead = false,
}: DocumentEditorBodyProps) {
  const acknowledgedDocumentRef = useRef<Document | null>(null);
  const resolvedDocument = resolveAcknowledgedDocumentSnapshot({
    currentDocumentId: documentId,
    incoming: incomingDocument,
    acknowledged: acknowledgedDocumentRef.current,
  });
  acknowledgedDocumentRef.current = resolvedDocument.acknowledged;
  const document = resolvedDocument.document;
  const currentDocumentRef = useRef(document);
  currentDocumentRef.current = document;
  const t = useT();
  const pageEditorOwner = pageEditorSessionKey({
    documentId,
    databaseId,
    databaseDocumentId,
  });
  const queryClient = useQueryClient();
  const { session } = useSession();
  const lastLocationScope = filesRootHintScope(session?.email, session?.orgId);
  useEffect(() => {
    if (host !== "page" || document.database?.systemRole) return;
    rememberLastLocationHint(lastLocationScope, documentId);
    const target = {
      documentId,
      ...(currentDocumentRef.current?.title?.trim()
        ? { title: currentDocumentRef.current.title }
        : {}),
      ...(databaseId ? { databaseId } : {}),
      ...(viewId ? { viewId } : {}),
    };
    rememberLandingTitleHint(queryClient, target);
    void rememberContentLandingDocument(
      target,
      document.spaceId ?? undefined,
    ).catch((error) => {
      toast.error(t("landing.saveFailed"), {
        description:
          error instanceof Error ? error.message : t("empty.genericError"),
      });
    });
  }, [
    databaseId,
    document.database?.systemRole,
    document.spaceId,
    documentId,
    host,
    lastLocationScope,
    queryClient,
    viewId,
    t,
  ]);
  const updateDocument = useUpdateDocument();
  const observeLiveBody = useLab(CONTENT_SAVE_CHECK);
  const backfillLiveCopy = useFeatureFlag(LIVE_BODY_BACKFILL_FLAG.key);
  const resolvePreviewDocumentDraft = useResolvePreviewDocumentDraft();
  const updatePreviewDocumentDraft = useUpdatePreviewDocumentDraft();
  const updatePreviewDocumentDraftRef = useRef(
    updatePreviewDocumentDraft.mutateAsync,
  );
  updatePreviewDocumentDraftRef.current =
    updatePreviewDocumentDraft.mutateAsync;
  const handleToggleFavorite = useCallback(
    (nextFavorite: boolean) => {
      updateDocument.mutate(
        { id: documentId, isFavorite: nextFavorite },
        {
          onError: (error) => {
            toast.error(t("sidebar.failedUpdateFavorite"), {
              description:
                error instanceof Error
                  ? error.message
                  : t("empty.genericError"),
            });
          },
        },
      );
    },
    [documentId, t, updateDocument],
  );
  const deleteContentDatabase = useDeleteContentDatabase();
  const deleteDocument = useDeleteDocument();
  const pendingTrash = usePendingTrash();
  const processBuilderBodies = useProcessBuilderBodyHydration(
    document.bodyHydration?.databaseDocumentId ?? documentId,
  );
  const navigate = useNavigate();
  const location = useLocation();
  const blockLink = useMemo(
    () => readBlockLink(location.search),
    [location.search],
  );
  const runInteractiveHtml = document.accessRole === "owner";
  const closeBlockLink = useCallback(() => {
    if (!blockLink.fullScreen) return;
    void navigate(
      { search: withoutBlockLink(location.search), hash: location.hash },
      { replace: true, preventScrollReset: true },
    );
  }, [blockLink.fullScreen, location.hash, location.search, navigate]);
  const mcpDirectoryWidgetReadOnly =
    document.mcpDirectoryWidgetReadOnly === true;
  const widgetEditability = directoryWidgetEditability(document);
  const widgetCanEditDatabaseRows = widgetEditability.canEditDatabaseRows;
  const canEdit = widgetEditability.canEditDocument;
  const canEditRef = useRef(canEdit);
  const contentSpacesQuery = useContentSpaces({
    enabled: !mcpDirectoryWidgetReadOnly,
  });
  const contentSpacesData = mcpDirectoryWidgetReadOnly
    ? undefined
    : contentSpacesQuery.data;
  const contentSpaces = contentSpacesData?.spaces ?? [];
  const localWorkspaceMode = contentSpacesData?.sourceMode === "local-files";
  const localDocumentsQuery = useDocuments({ enabled: localWorkspaceMode });
  const localDocuments = useMemo<Document[]>(
    () => (localWorkspaceMode ? (localDocumentsQuery.data ?? []) : []),
    [localDocumentsQuery.data, localWorkspaceMode],
  );
  const navigationContextQuery = useContentNavigationContext(
    host === "page" && !mcpDirectoryWidgetReadOnly ? documentId : null,
  );
  const navigationPath = useMemo(
    () =>
      navigationContextQuery.data?.document.id === documentId
        ? navigationContextQuery.data.path
        : [],
    [documentId, navigationContextQuery.data],
  );
  const workspaceSelectionQueueRef = useRef(createContentSpaceSelectionQueue());
  const [, setStoredSpaceId] = useLocalStorage<string | null>(
    SELECTED_CONTENT_SPACE_STORAGE_KEY,
    null,
  );
  const [autoSync] = useLocalStorage(`notion-auto-sync:${documentId}`, false);
  const isLocalFileDocument = document.source?.mode === "local-files";
  // Pages that follow a GitHub file are written by sync; edit the file instead.
  const isGitHubSourceDocument = isViewOnlyGitHubPage(document.source);
  // Local files write the body back out, so their images stay public. GitHub
  // pages can't be edited here; sync stores their images privately.
  const privateImageUploads = !isLocalFileDocument && !isGitHubSourceDocument;
  useConvertPageToLiveCopyOnOpen(
    documentId,
    backfillLiveCopy && canEdit && !isLocalFileDocument,
  );
  const canComment =
    !mcpDirectoryWidgetReadOnly &&
    !isLocalFileDocument &&
    (document.canComment ??
      (document.accessRole === "owner" ||
        document.accessRole === "admin" ||
        document.accessRole === "editor" ||
        document.accessRole === "commenter"));
  const createSuggestionProposal = useCreateResourceSuggestionProposal();
  const updateSuggestion = useUpdateResourceSuggestion();
  const decideSuggestion = useDecideResourceSuggestion();
  const decideSuggestionProposal = useDecideResourceSuggestionProposal();
  const reopenSuggestion = useReopenResourceSuggestion();
  const suggestionsQuery = useResourceSuggestions(
    { resourceType: "document", resourceId: documentId },
    { enabled: !isLocalFileDocument && !mcpDirectoryWidgetReadOnly },
  );
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [isStartingSuggestion, setIsStartingSuggestion] = useState(false);
  const startingSuggestionRef = useRef(false);
  const [pendingSuggestionDecision, setPendingSuggestionDecision] = useState<{
    // A suggestion typed in Suggesting mode shows its decision before it's
    // saved, so this starts as the draft and becomes its saved copy.
    suggestion: Pick<ResourceSuggestion, "id" | "status" | "operations">;
    draftKey?: string | undefined;
    decision: SuggestionDecision;
    continueSuggesting: boolean;
    optimistic: boolean;
    readbackContent: string | null;
  } | null>(null);
  const [pendingProposalDecision, setPendingProposalDecision] = useState<{
    generation: number;
    continueSuggesting: boolean;
    requestedDecision: SuggestionDecision;
    accepted: boolean;
    members: ResourceSuggestion[];
    beforeContent: string;
    readbackContent: string | null;
  } | null>(null);
  const [
    suggestionPresentationTransitions,
    setSuggestionPresentationTransitions,
  ] = useState<{
    documentId: string;
    entries: SuggestionPresentationTransitions;
  }>(() => ({ documentId, entries: new Map() }));
  const queuedDecisions = useQueuedSuggestionDecisions(documentId);
  const proposalDecisionInFlightRef = useRef(false);
  const proposalDecisionKeysRef = useRef(new Map<string, string>());
  const [decisionRefreshFailed, setDecisionRefreshFailed] = useState(false);
  const decisionRefreshInFlightRef = useRef<number | null>(null);
  const [decisionReadbackDivergence, setDecisionReadbackDivergence] = useState<{
    suggestionId: string;
    actualContent: string;
  } | null>(null);
  const [
    proposalDecisionReadbackDivergence,
    setProposalDecisionReadbackDivergence,
  ] = useState<{ generation: number; actualContent: string } | null>(null);
  const suggestionDecisionInFlightRef = useRef(false);
  const suggestionDecisionGenerationRef = useRef(0);
  const suggestionDecisionDocumentIdRef = useRef(documentId);
  suggestionDecisionDocumentIdRef.current = documentId;
  const activeSuggestionDecisionIdRef = useRef<string | null>(null);
  const [preserveInlineReviewSpace, setPreserveInlineReviewSpace] =
    useState(false);
  const blockRenderContext = useMemo(
    () =>
      createContentBlockRenderContext({
        documentId,
        canEdit: documentCanonicalMutationsEnabled(canEdit, isSuggesting),
        privateImageUploads,
      }),
    [documentId, canEdit, isSuggesting, privateImageUploads],
  );
  const [isSubmittingSuggestions, setIsSubmittingSuggestions] = useState(false);
  const [suggestionDraftSaveFailed, setSuggestionDraftSaveFailed] =
    useState(false);
  const [suggestionAmendmentConflict, setSuggestionAmendmentConflict] =
    useState(false);
  const [suggestionDraft, setSuggestionDraft] = useState(document.content);
  // The suggesting editor re-adopts the draft whenever its timestamp moves, so
  // it tracks the Page the session started from, not the live Page: a change
  // elsewhere would replace text the editor has not handed to the draft yet.
  const [suggestionDraftUpdatedAt, setSuggestionDraftUpdatedAt] = useState(
    document.updatedAt,
  );
  const [anchoredSuggestionIds, setAnchoredSuggestionIds] = useState<
    string[] | null
  >(null);
  const handleSuggestionAnchorsChange = useCallback((next: string[]) => {
    setAnchoredSuggestionIds((current) =>
      sameSuggestionAnchorIds(current, next) ? current : next,
    );
  }, []);
  const [selectedSuggestionId, setSelectedSuggestionId] = useState<
    string | null
  >(null);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [steppedSuggestion, setSteppedSuggestion] = useState<{
    threadId: string;
    suggestionId: string;
  } | null>(null);
  const [unplaceableSuggestionRevisions, setUnplaceableSuggestionRevisions] =
    useState<ReadonlyMap<string, number>>(() => new Map());
  const [hoveredSuggestionId, setHoveredSuggestionId] = useState<string | null>(
    null,
  );
  const [editingSuggestionId, setEditingSuggestionId] = useState<string | null>(
    null,
  );
  const [suggestionInitialSelection, setSuggestionInitialSelection] = useState<
    | { from: number; prefix: string; suffix: string }
    | VisualEditorSelectionSnapshot
    | null
  >(null);
  const [creationCollaborationSelection, setCreationCollaborationSelection] =
    useState<{
      documentId: string;
      selection: VisualEditorSelectionSnapshot;
    } | null>(null);
  const handleInitialSelectionApplied = useCallback(
    (selection: VisualEditorInitialSelection) => {
      setCreationCollaborationSelection((current) =>
        current?.selection === selection ? null : current,
      );
    },
    [],
  );
  const creationSelectionForDocument =
    creationCollaborationSelection?.documentId === documentId
      ? creationCollaborationSelection.selection
      : null;
  const visualEditorInitialSelection = isSuggesting
    ? suggestionInitialSelection
    : (creationSelectionForDocument ?? suggestionInitialSelection);
  const onVisualEditorInitialSelectionApplied =
    !isSuggesting && creationSelectionForDocument
      ? handleInitialSelectionApplied
      : undefined;
  const [, setCreationCollaborationReleaseVersion] = useState(0);
  const suggestionBaseRef = useRef<SuggestionDraftSession | null>(null);
  const createdSuggestionOperationsRef = useRef(
    new Map<string, SuggestionPersistenceEntry>(),
  );
  const suggestionDraftRef = useRef(suggestionDraft);
  suggestionDraftRef.current = suggestionDraft;
  const suggestionDraftChangedAtRef = useRef<number | null>(null);
  const suggestionDraftSaveFailedRef = useRef(suggestionDraftSaveFailed);
  suggestionDraftSaveFailedRef.current = suggestionDraftSaveFailed;
  const refusedForOlderPageRef = useRef<{
    page: Pick<Document, "content" | "revision" | "updatedAt">;
    sentRevision: string;
    refuse: () => void;
  } | null>(null);
  const suggestionFlushRef = useRef<Promise<Map<
    string,
    ResourceSuggestion
  > | null> | null>(null);
  const suggestionAutosaveRef = useRef(createSuggestionAutosave());
  const flushSuggestionDraftRef = useRef<
    (options?: {
      keepMode?: boolean;
      autosave?: boolean;
    }) => Promise<Map<string, ResourceSuggestion> | null>
  >(async () => null);
  const autosaveSuggestionDraft = useCallback(() => {
    void flushSuggestionDraftRef.current({ keepMode: true, autosave: true });
  }, []);
  const suggestionProposalsRef = useRef(
    new Map<string, { id: string; summary: string }>(),
  );
  const suggestionProposalCreationKeysRef = useRef(new Map<string, string>());
  const unresolvedProposalCreationRef = useRef<{
    baseId: string;
    request: Parameters<typeof createSuggestionProposal.mutateAsync>[0];
    pendingKeys: string[];
    operations: ReturnType<typeof suggestionDraftOperations>;
  } | null>(null);
  const suggestionAmendmentKeysRef = useRef(new Map<string, string>());
  const [suggestionPersistenceRevision, setSuggestionPersistenceRevision] =
    useState(0);
  const [locallyCreatedSuggestions, setLocallyCreatedSuggestions] = useState<
    ResourceSuggestion[]
  >([]);
  const [reopenedSuggestions, setReopenedSuggestions] =
    useState<ReopenedSuggestions | null>(null);
  const [reopeningPieceId, setReopeningPieceId] = useState<string | null>(null);
  const [utilityPanel, setUtilityPanel] = useState<DocumentUtilityPanel>(null);
  const [commentsBrowseOpen, setCommentsBrowseOpen] = useState(false);
  // The thread whose text Show uncovered by moving Discussion aside, on a
  // window where the panel covers the page. Whatever opens Discussion for
  // something else clears it; a suggested edit selected there would
  // otherwise sit in the hidden panel behind the bar.
  const [discussionPeekThreadId, setDiscussionPeekThreadId] = useState<
    string | null
  >(null);
  const [showCommentIndicators, setShowCommentIndicators] = useState(true);
  const [primaryFieldAvailability, setPrimaryFieldAvailability] = useState<{
    scope: string;
    available: boolean;
  } | null>(null);
  const handlePrimaryFieldAvailabilityChange = useCallback(
    (scope: string, available: boolean) => {
      setPrimaryFieldAvailability((current) =>
        current?.scope === scope && current.available === available
          ? current
          : { scope, available },
      );
    },
    [],
  );
  // A tab switch rewrites `?field=` in place; it isn't a new visit.
  const blockFieldVisitRef = useRef<BlockFieldVisit | null>(null);
  blockFieldVisitRef.current = blockFieldVisit(
    blockFieldVisitRef.current,
    location,
  );
  const visit = blockFieldVisitRef.current;
  const databaseFieldScope = document.databaseMembership
    ? pageEditorSessionKey({
        documentId,
        databaseId: databaseId ?? document.databaseMembership.databaseId,
        databaseDocumentId:
          databaseDocumentId ?? document.databaseMembership.databaseDocumentId,
      })
    : null;
  const suggestionCapability = suggestionModeCapability({
    permission: canComment && document.canSuggest === true,
    bodyReady:
      !documentBodyHydrationIsPending(document) &&
      document.bodyHydration?.hydration?.status !== "error",
    primaryFieldAvailable:
      databaseFieldScope === null ||
      (primaryFieldAvailability?.scope === databaseFieldScope &&
        primaryFieldAvailability.available),
  });
  const canSuggest = suggestionCapability.canStart;
  const canStartSuggestionRef = useRef(canSuggest);
  canStartSuggestionRef.current = canSuggest;
  const canDelete =
    !mcpDirectoryWidgetReadOnly &&
    !isLocalFileDocument &&
    !document.database?.systemRole &&
    (document.canManage === true ||
      document.accessRole === "owner" ||
      document.accessRole === "admin");
  const isLinkedLocalSourceDocument = canWriteLinkedLocalSource(
    documentId,
    document.source,
  );
  useDocumentSyncStatus(
    canEdit && !isLocalFileDocument && !mcpDirectoryWidgetReadOnly
      ? documentId
      : null,
  );
  const pushDocumentToNotion = usePushDocumentToNotion(documentId);
  const [localTitle, setLocalTitle] = useState("");
  const [localContent, setLocalContent] = useState("");
  const [additionalBlockContents, setAdditionalBlockContents] = useState<
    Record<string, string>
  >({});
  const activeDocumentIdRef = useRef(documentId);
  activeDocumentIdRef.current = documentId;
  const handleAdditionalBlockContentChange = useCallback(
    (sourceDocumentId: string, propertyId: string, content: string | null) => {
      setAdditionalBlockContents((current) =>
        updateAdditionalBlockContents({
          current,
          activeDocumentId: activeDocumentIdRef.current,
          sourceDocumentId,
          propertyId,
          content,
        }),
      );
    },
    [],
  );

  useEffect(() => {
    setAdditionalBlockContents({});
  }, [documentId]);

  usePageTabTitle(
    host === "page"
      ? `${normalizeDocumentTitle(localTitle, t("sidebar.untitled"))} — Content`
      : null,
    documentFresh,
  );

  const [databaseExportContext, setDatabaseExportContext] =
    useState<DatabaseExportContext | null>(null);
  const databaseExportContextFingerprintRef = useRef("null");
  const handleDatabaseExportContextChange = useCallback(
    (context: DatabaseExportContext | null) => {
      const fingerprint = JSON.stringify(context);
      if (databaseExportContextFingerprintRef.current === fingerprint) return;
      databaseExportContextFingerprintRef.current = fingerprint;
      setDatabaseExportContext(context);
    },
    [],
  );
  const [localContentUpdatedAt, setLocalContentUpdatedAt] = useState<
    string | null
  >(document.updatedAt ?? null);
  const localSourceRevisionRef = useRef<DesktopContentFileRevision | undefined>(
    undefined,
  );
  const pendingLocalSourceWriteRef = useRef<PendingLocalSourceWrite | null>(
    null,
  );
  const [localSourceConflict, setLocalSourceConflict] = useState<{
    diskDocument: Document;
    diskRevision?: DesktopContentFileRevision;
    unsavedText: string;
  } | null>(null);
  const localSourceConflictRef = useRef(localSourceConflict);
  localSourceConflictRef.current = localSourceConflict;
  const reconcileRecoveryStateRef =
    useRef<DocumentReconcileRecoveryState | null>(null);
  const reconcileSaveRef = useRef<
    (
      draft: ReconcileRecoveryDraft,
      base?: ReconcileSaveBase,
    ) => Promise<boolean | UnsentReconcileSave>
  >(async () => false);
  const reconcileRetainRef = useRef<
    (draft: ReconcileRecoveryDraft) => Promise<void>
  >(async () => undefined);
  const reportReconcileRef = useRef<
    (reason: "conflict" | "failed", localDraft: string) => void
  >(() => undefined);
  const [localSourceMissing, setLocalSourceMissing] = useState(false);
  const [localSourceAccess, setLocalSourceAccess] = useState<
    "checking" | "available" | "unavailable"
  >("checking");
  const [localFileSyncRevision, setLocalFileSyncRevision] = useState(0);
  const [localSourceText, setLocalSourceText] =
    useState<VisualEditorExternalContent | null>(null);
  const pendingLocalSourceRef = useRef<PendingLocalSourceVersion | null>(null);
  const localSourceRequestCountRef = useRef(0);
  const localSourceReadCountRef = useRef(0);
  const queueTitleSaveRef = useRef<(title: string) => void>(() => {});
  const editorHistoryControllerDocumentIdRef = useRef<string | null>(null);
  const [editorHistoryControllerReady, setEditorHistoryControllerReady] =
    useState(false);
  const editorHistoryControllerRef =
    useRef<VisualEditorHistoryController | null>(null);
  const undoableAcceptsRef = useRef<UndoableAccept[]>([]);
  const reopeningAcceptRef = useRef(false);
  const [reopeningAccept, setReopeningAccept] = useState(false);
  const focusAfterHoldRef = useRef<VisualEditorTextSelection | null>(null);
  const undoBeforeHistoryRef = useRef<() => boolean>(() => false);
  const handleUndoBeforeHistory = useCallback(
    () => undoBeforeHistoryRef.current(),
    [],
  );
  const redoableAcceptsRef = useRef<RedoableAccept[]>([]);
  const [, showRedoForgotten] = useReducer((count: number) => count + 1, 0);
  const redoBeforeHistoryRef = useRef<() => boolean>(() => false);
  const handleRedoBeforeHistory = useCallback(
    () => redoBeforeHistoryRef.current(),
    [],
  );
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const owner = documentEditorEventOwner(event);
      const direction = documentPropertyUndoKey(event);
      const propertyUndo = documentPropertyUndo(queryClient);
      if (
        event.defaultPrevented ||
        (owner ? owner !== pageEditorOwner : host !== "page") ||
        !direction ||
        (direction === "undo" ? propertyUndo.canUndo() : propertyUndo.canRedo())
      )
        return;
      const beforeHistory =
        direction === "undo" ? undoBeforeHistoryRef : redoBeforeHistoryRef;
      if (beforeHistory.current()) event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [host, pageEditorOwner, queryClient]);
  const editorSelectionControllerRef =
    useRef<VisualEditorSelectionController | null>(null);
  const editorHeldForAccept =
    reopeningAccept ||
    pendingSuggestionDecision !== null ||
    pendingProposalDecision !== null;
  useEffect(() => {
    const kept = focusAfterHoldRef.current;
    if (editorHeldForAccept || !kept) return;
    focusAfterHoldRef.current = null;
    const active = window.document.activeElement;
    if (!active || active === window.document.body)
      editorSelectionControllerRef.current?.focus(kept);
  }, [editorHeldForAccept]);
  const pageActionsSelectionRef = useRef<VisualEditorSelectionSnapshot | null>(
    null,
  );
  const editorEscapeTargetRef = useRef<HTMLButtonElement>(null);
  const editorPersistenceControllerRef =
    useRef<VisualEditorPersistenceController | null>(null);
  const [editorHistoryState, setEditorHistoryState] =
    useState<VisualEditorHistoryState>({ canUndo: false, canRedo: false });
  const editorHistoryStateRef = useRef(editorHistoryState);
  const handleHistoryStateChange = useCallback(
    (next: VisualEditorHistoryState) => {
      const current = editorHistoryStateRef.current;
      if (
        current.canUndo === next.canUndo &&
        current.canRedo === next.canRedo
      ) {
        return;
      }
      editorHistoryStateRef.current = next;
      if (isSuggesting) return;
      setEditorHistoryState(next);
    },
    [isSuggesting],
  );
  const handleHistoryControllerChange = useCallback(
    (controller: VisualEditorHistoryController | null) => {
      editorHistoryControllerRef.current = controller;
      editorHistoryControllerDocumentIdRef.current = controller
        ? documentId
        : null;
      undoableAcceptsRef.current = [];
      redoableAcceptsRef.current = [];
      setEditorHistoryControllerReady(controller !== null);
    },
    [documentId],
  );
  const handlePersistenceControllerChange = useCallback(
    (controller: VisualEditorPersistenceController | null) => {
      editorPersistenceControllerRef.current = controller;
    },
    [],
  );
  const handleDeleteDocument = useCallback(async () => {
    // An open page leaves for a remaining page with the click and comes back
    // if the move to Trash fails. Knowing none, it waits for the move and
    // opens Home.
    const remainingPageId =
      onDelete || host !== "page"
        ? null
        : remainingPageAfterDelete(documentId, {
            activePath: navigationPath,
            siblingDocumentIds: cachedFilesSiblingDocumentIds(
              queryClient,
              documentId,
              navigationPath,
            ),
            filesRootDocumentIds: cachedFilesRootDocumentIds(
              queryClient,
              documentId,
            ),
            pendingTrashIds: pendingTrash.documentIds,
          });
    const previousPath = `${location.pathname}${location.search}${location.hash}`;
    if (remainingPageId) {
      void navigate(`/page/${remainingPageId}`, {
        replace: true,
        flushSync: true,
      });
    }
    try {
      if (onDelete) {
        await onDelete();
        return;
      }
      if (document.database) {
        await deleteContentDatabase.mutateAsync({
          databaseId: document.database.id,
        });
      } else {
        await deleteDocument.mutateAsync({ id: documentId });
      }
      if (!remainingPageId) {
        void navigate("/home", { replace: true, flushSync: true });
      }
    } catch (error) {
      if (
        stillOnPageOpenedForDelete(window.location.pathname, remainingPageId)
      ) {
        void navigate(previousPath, { replace: true, flushSync: true });
      }
      toast.error(t("sidebar.failedDeletePage"), {
        description:
          workspaceReferenceErrorMessage(
            error,
            t("sidebar.workspaceReferenceProtected"),
          ) ??
          (error instanceof Error ? error.message : t("empty.genericError")),
      });
    }
  }, [
    deleteContentDatabase,
    deleteDocument,
    document.database,
    documentId,
    host,
    location.hash,
    location.pathname,
    location.search,
    navigate,
    navigationPath,
    onDelete,
    pendingTrash.documentIds,
    queryClient,
    t,
  ]);

  const flushRequestKey = `flush-request-${documentId}`;
  const [flushRequestWake, setFlushRequestWake] = useState(0);
  const handleFlushRequestEvent = useCallback(
    (event: { source?: string; key?: string }) => {
      if (
        event.source === "app-state" &&
        (event.key === flushRequestKey || event.key === "*")
      ) {
        setFlushRequestWake((wake) => wake + 1);
      }
    },
    [flushRequestKey],
  );
  // Content's root sync hook already runs the shared transport on editor
  // pages; this subscribes the flush mailbox to it. Without it a request
  // reaches an editor with unsaved edits only during a chat run in this tab.
  useDbSync({
    onEvent: handleFlushRequestEvent,
    realtime: isPrivateDocumentEditorPath(location.pathname)
      ? { reason: "an agent can ask this open editor to save before it reads" }
      : undefined,
  });
  const historySessionRef = useRef(createHistorySession());
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const promotedBuilderBodyRef = useRef<string | null>(null);
  const builderBodyRetryWakeRef = useRef<number | null>(null);
  const pendingDocumentSaveRef = useRef<PendingDocumentSave | null>(null);
  const tryReleaseCreationCollaborationRef = useRef<() => void>(() => {});
  const initialCreationSaveStartedRef = useRef(false);
  const documentSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const queuedDocumentSavesRef = useRef(0);
  const activeContentSavesRef = useRef(0);
  const publishEditorSaveStateRef = useRef<() => void>(() => undefined);
  const liveMarkdownRef = useRef<string | null>(null);
  const remoteSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const convergedSaveAttemptRef = useRef<string | null>(null);
  const collabAwarenessRef = useRef<Awareness | null>(null);
  const collabFromLocalCopyRef = useRef(false);
  const collabClientIdRef = useRef<number | null>(null);
  const bodyWritesThroughLiveCopyRef = useRef(false);
  const leaveLiveCopyRef = useRef<() => void>(() => {});
  const recoveryDraftRetentionQueueRef = useRef<Promise<void>>(
    Promise.resolve(),
  );
  const recoveryDraftRef = useRef<{
    version: number;
    title: string;
    content: string;
    deferredReason: "conflict" | null;
    editorSessionId: string | null;
    editGeneration: number | null;
    contentBase: DocumentContentBase;
    supersedable?: boolean;
  } | null>(null);
  const syncRecoveryDraftTitleRef = useRef<(title: string) => void>(() => {});
  const lastSavedTitleRef = useRef<{ title: string; updatedAt: string | null }>(
    { title: "", updatedAt: null },
  );
  // The newest title this editor typed into the cached page that no save
  // carrying it has settled yet.
  const unansweredTitleRef = useRef<UnansweredTitle | null>(null);
  const titleMarkCarriersRef = useRef(createTitleMarkCarriers());
  const lastSavedContentRef = useRef<ContentSaveWatermark>({
    content: "",
    updatedAt: null,
    revision: undefined,
  });
  const editorBlockIdsRef = useRef<{
    markdown: string;
    ids: EditorBlockIds;
  } | null>(null);
  const handleBlockIdentityIds = useCallback(
    (markdown: string, ids: EditorBlockIds) => {
      editorBlockIdsRef.current = { markdown, ids };
    },
    [],
  );
  const isInitializedRef = useRef(false);
  const prevDocIdRef = useRef<string | null>(null);
  const localSnapshotEpochRef = useRef(0);
  const localTitleRef = useRef(
    createFlushObservedRef(localTitle, () => {
      localSnapshotEpochRef.current += 1;
    }),
  ).current;
  localTitleRef.current = localTitle;
  const localContentRef = useRef(
    createFlushObservedRef(localContent, () => {
      localSnapshotEpochRef.current += 1;
    }),
  ).current;
  const contentEditVersionRef = useRef(0);
  const confirmedContentEditVersionRef = useRef(0);
  const contentObservationEpochRef = useRef(0);
  const editorEditGenerationRef = useRef(0);
  const confirmedEditGenerationRef = useRef(0);
  const authoredContentIntentRef = useRef<AuthoredContentIntent | null>(null);
  const lastAcceptedAuthoredIntentRef = useRef<AcceptedAuthoredIntent | null>(
    null,
  );
  const peerObservedBaseRef = useRef<string | null>(null);
  const localEditOriginRef = useRef<string | null>(null);
  const lastFollowUpConvergenceRef = useRef<{
    revision: string;
    live: string;
  } | null>(null);
  const authoredContentBaseRef = useRef(createAuthoredContentBase());
  const authoredContentBase = useCallback(
    () => authoredContentBaseRef.current.base(lastSavedContentRef.current),
    [],
  );
  // Whether a body is the saved one. Another writer's body can spell the same
  // page differently, as an agent's write keeps a blank line between blocks,
  // and the editor holds what it adopts one block per line.
  const savedBodySpellingRef = useRef<{ saved: string; held: string } | null>(
    null,
  );
  const bodyMatchesSaved = useCallback(
    (body: string) => {
      const saved = lastSavedContentRef.current.content;
      if (body === saved) return true;
      let spelling = savedBodySpellingRef.current;
      if (spelling?.saved !== saved) {
        spelling = { saved, held: canonicalizeNfm(saved) };
        savedBodySpellingRef.current = spelling;
      }
      return (
        body === spelling.held ||
        (isLinkedLocalSourceDocument && sameSourceMarkdown(body, saved))
      );
    },
    [isLinkedLocalSourceDocument],
  );
  // The body a save sends: the saved one when the editor holds it in its own
  // spelling, so saving an unedited page asks for no body change. The server
  // refuses a browser save that replaces another writer's body with an
  // unedited copy of it.
  const bodyToSave = useCallback(
    (body: string) =>
      bodyMatchesSaved(body) ? lastSavedContentRef.current.content : body,
    [bodyMatchesSaved],
  );
  const ownContentSaveLineageRef = useRef<OwnContentSaveLineage>(new Map());
  const editorSessionIdRef = useRef<string | null>(null);
  if (editorSessionIdRef.current === null) {
    editorSessionIdRef.current = `${TAB_ID}:${documentId}:${crypto.randomUUID()}`;
  }
  const editorSessionActiveRef = useRef(true);
  useRegisterLiveEditorSession(editorSessionIdRef.current);
  localContentRef.current = localContent;
  const reconcileRecovery = useDocumentReconcileRecovery({
    save: (draft, base) => reconcileSaveRef.current(draft, base),
    retain: (draft) => reconcileRetainRef.current(draft),
    getDraft: () => localContentRef.current,
    getTitle: () => localTitleRef.current,
    getSaveIdentity: () =>
      JSON.stringify([localTitleRef.current, localContentRef.current]),
    stateRef: reconcileRecoveryStateRef,
  });
  const documentReconcileConflict = reconcileRecovery.state;
  const {
    report: reportReconcile,
    resolve: resolveReconcile,
    resolveAutomatically: resolveReconcileAutomatically,
    resolveChoice: resolveReconcileChoice,
    updateDraft: updateReconcileDraft,
    reportRetentionFailure,
  } = reconcileRecovery;
  const retainActiveRecoveryDraft = useCallback(
    (draft: ReconcileRecoveryDraft) => {
      void reconcileRetainRef.current(draft).catch(reportRetentionFailure);
    },
    [reportRetentionFailure],
  );
  const [acknowledgedLocalSnapshot, setAcknowledgedLocalSnapshot] = useState<{
    value: string;
    revision: string;
    updatedAt: string;
    sequence: number;
  } | null>(null);
  const acknowledgedLocalSnapshotSequenceRef = useRef(0);
  const [mergedLocalSave, setMergedLocalSave] = useState<{
    sent: string;
    value: string;
    revision: string;
    sequence: number;
  } | null>(null);
  const getLinkedLocalEditorSnapshot = useCallback(
    () => ({
      title: localTitleRef.current,
      content: localContentRef.current,
    }),
    [],
  );
  const localSourceWriteErrorShownRef = useRef(false);
  const documentUpdatedAtRef = useRef<string | null>(
    document.updatedAt ?? null,
  );
  documentUpdatedAtRef.current = document.updatedAt ?? null;
  const documentContentRef = useRef(document.content);
  documentContentRef.current = document.content;
  const documentTitleRef = useRef(document.title);
  documentTitleRef.current = document.title;
  const documentRevisionRef = useRef(document.revision);
  documentRevisionRef.current = document.revision;
  const handleBackgroundSaveError = useCallback(
    (error: unknown) => {
      toast.error(t("empty.genericError"), {
        description:
          error instanceof Error ? error.message : t("empty.genericError"),
      });
    },
    [t],
  );

  useEffect(() => {
    const hydrationContext = document.bodyHydration;
    const hydration = hydrationContext?.hydration;
    // A cached read's hydration status can be one the server has moved past.
    if (
      !documentFresh ||
      !canEdit ||
      !hydrationContext?.sourceId ||
      !hydration ||
      (hydration.status !== "pending" && hydration.status !== "error")
    ) {
      return;
    }
    if (hydration.status === "error" && hydration.retryable === false) return;
    const promotionKey = `${hydrationContext.sourceId}:${documentId}:${hydration.status}:${hydration.version ?? ""}`;
    if (promotedBuilderBodyRef.current === promotionKey) return;
    promotedBuilderBodyRef.current = promotionKey;
    const request = {
      sourceId: hydrationContext.sourceId,
      documentId,
      limit: 1,
      retryFailed: hydration.status === "error",
    };
    const pump = () => {
      processBuilderBodies.mutate(request, {
        onSuccess: (result) => {
          if (!result.nextAttemptAt || result.remaining === 0) return;
          const delayMs = Math.max(
            0,
            Date.parse(result.nextAttemptAt) - Date.now(),
          );
          if (!Number.isFinite(delayMs)) return;
          if (builderBodyRetryWakeRef.current !== null) {
            window.clearTimeout(builderBodyRetryWakeRef.current);
          }
          builderBodyRetryWakeRef.current = window.setTimeout(() => {
            builderBodyRetryWakeRef.current = null;
            pump();
          }, delayMs);
        },
      });
    };
    pump();
  }, [
    canEdit,
    document.bodyHydration,
    documentFresh,
    documentId,
    processBuilderBodies.mutate,
  ]);
  useEffect(
    () => () => {
      if (builderBodyRetryWakeRef.current !== null) {
        window.clearTimeout(builderBodyRetryWakeRef.current);
      }
    },
    [],
  );
  const titleFocusedRef = useRef(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pendingPaddingScrollRestoreRef = useRef<number | null>(null);
  const cancelPaddingScrollRestore = () => {
    if (pendingPaddingScrollRestoreRef.current !== null) {
      window.clearTimeout(pendingPaddingScrollRestoreRef.current);
      pendingPaddingScrollRestoreRef.current = null;
    }
  };
  useEffect(
    () => () => {
      if (pendingPaddingScrollRestoreRef.current !== null) {
        window.clearTimeout(pendingPaddingScrollRestoreRef.current);
      }
    },
    [documentId],
  );
  const titleInputRef = useRef<HTMLTextAreaElement>(null);
  const shouldFocusTitleRef = useRef(false);
  const handleOpenNotionPageLink = useCallback(
    (linkedDocumentId: string) => {
      void navigate(`/page/${linkedDocumentId}`, { flushSync: true });
    },
    [navigate],
  );

  const titleExternalIsNewer =
    !lastSavedTitleRef.current.updatedAt ||
    (!!document.updatedAt &&
      document.updatedAt > lastSavedTitleRef.current.updatedAt);
  const contentExternalIsNewer =
    !lastSavedContentRef.current.updatedAt ||
    (!!document.updatedAt &&
      document.updatedAt > lastSavedContentRef.current.updatedAt);

  useLayoutEffect(() => {
    const textarea = titleInputRef.current;
    if (!textarea) return;
    resizeDocumentTitleTextarea(textarea);
  }, [localTitle]);

  useLayoutEffect(() => {
    const textarea = titleInputRef.current;
    if (!textarea) return;

    let previousWidth = textarea.getBoundingClientRect().width;
    const resizeIfWidthChanged = (nextWidth: number) => {
      if (!documentTitleWidthChanged(previousWidth, nextWidth)) return;
      previousWidth = nextWidth;
      resizeDocumentTitleTextarea(textarea);
    };
    const handleWindowResize = () =>
      resizeIfWidthChanged(textarea.getBoundingClientRect().width);
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver((entries) => {
            const entry = entries.find(
              (candidate) => candidate.target === textarea,
            );
            resizeIfWidthChanged(
              entry?.contentRect.width ??
                textarea.getBoundingClientRect().width,
            );
          });

    observer?.observe(textarea);
    if (!observer) window.addEventListener("resize", handleWindowResize);
    return () => {
      observer?.disconnect();
      if (!observer) window.removeEventListener("resize", handleWindowResize);
    };
  }, []);

  const recoveryWriteErrorShownRef = useRef(false);
  const journalScope = useCallback(
    () =>
      session?.email
        ? {
            accountId: session.email,
            orgId: session.orgId ?? null,
            documentId,
            writerId: editorSessionIdRef.current!,
          }
        : null,
    [documentId, session?.email, session?.orgId],
  );
  const journalCurrentDraft = useCallback(
    (
      title: string,
      content: string,
      editGeneration: number,
      prepared?: {
        saveAttemptId: string;
        equivalentSaveAttemptIds?: string[];
        contentBase: ContentSaveWatermark;
        titleBase: string;
        authoredContentIntent?: AuthoredContentIntent;
      },
    ) => {
      if (isLocalFileDocument || isLinkedLocalSourceDocument) return;
      // The collab client keeps a live-copy page's unsent body; a journal
      // entry would be replayed as a body save.
      if (bodyWritesThroughLiveCopyRef.current) return;
      const scope = journalScope();
      if (!scope) return;
      // Recovery compares a journaled body with the stored one exactly, so the
      // editor's spelling of an unedited body would come back as a body edit.
      content = bodyToSave(content);
      const authored =
        prepared?.authoredContentIntent ??
        (authoredContentIntentRef.current?.editGeneration === editGeneration
          ? authoredContentIntentRef.current
          : null);
      try {
        writePageDraftJournal({
          scope,
          currentTitle: localTitleRef.current,
          snapshot: {
            title,
            content,
            baseTitle: prepared?.titleBase ?? lastSavedTitleRef.current.title,
            baseContent:
              prepared?.contentBase.content ??
              lastSavedContentRef.current.content,
            baseUpdatedAt:
              prepared?.contentBase.updatedAt ??
              lastSavedContentRef.current.updatedAt ??
              null,
            baseRevision:
              prepared?.contentBase.revision ??
              lastSavedContentRef.current.revision,
            editGeneration,
            saveAttemptId: prepared?.saveAttemptId,
            ...(prepared?.equivalentSaveAttemptIds?.length
              ? { equivalentSaveAttemptIds: prepared.equivalentSaveAttemptIds }
              : {}),
            ...(authored?.baseRevision &&
            authoredCandidateMatchesContent(content, authored.candidateContent)
              ? {
                  authoredBaseRevision: authored.baseRevision,
                  authoredBaseContent: authored.baseContent,
                  authoredCandidateContent: authored.candidateContent,
                  ...(authored.priorCandidateContent !== undefined
                    ? {
                        priorAuthoredCandidateContent:
                          authored.priorCandidateContent,
                      }
                    : {}),
                  ...(authored.priorEditGeneration !== undefined
                    ? {
                        priorAuthoredEditGeneration:
                          authored.priorEditGeneration,
                      }
                    : {}),
                }
              : {}),
          },
        });
        recoveryWriteErrorShownRef.current = false;
      } catch {
        if (!recoveryWriteErrorShownRef.current) {
          toast.error(t("editor.pageSaveBeforeNavigationFailed"));
          recoveryWriteErrorShownRef.current = true;
        }
      }
    },
    [
      bodyToSave,
      isLinkedLocalSourceDocument,
      isLocalFileDocument,
      journalScope,
      t,
    ],
  );
  const clearConfirmedDraftJournal = useCallback(
    (editGeneration: number) => {
      const scope = journalScope();
      if (!scope) return;
      try {
        clearPageDraftJournalGeneration(scope, editGeneration);
      } catch {
        if (!recoveryWriteErrorShownRef.current) {
          toast.error(t("editor.pageSaveBeforeNavigationFailed"));
          recoveryWriteErrorShownRef.current = true;
        }
      }
    },
    [journalScope, t],
  );
  const currentUserAvatarUrl = useAvatarUrl(session?.email);
  const currentUser: CollabUser | undefined = session?.email
    ? {
        name: session.name?.trim() || emailToName(session.email),
        email: session.email,
        color: emailToColor(session.email),
        avatarUrl: currentUserAvatarUrl ?? undefined,
      }
    : undefined;

  const collabEnabled = shouldUseLiveDocumentCollaboration({
    isLocalFileDocument,
    isViewOnlyGitHubDocument: isGitHubSourceDocument,
    mcpDirectoryWidgetReadOnly,
  });
  const holdCollaborationForCreationSave = isDocumentCreationConfirmed(
    queryClient,
    document,
  );
  const showLocalCreationDraft =
    creationAwaitingFirstRead || holdCollaborationForCreationSave;
  const collabDocumentId =
    collabEnabled &&
    !creationAwaitingFirstRead &&
    !holdCollaborationForCreationSave &&
    !isDocumentCreationPending(queryClient, document)
      ? documentId
      : null;
  // Read once per visit: a page switched while its editor is open keeps the
  // path the editor opened on. Only the server reporting that it no longer
  // writes the body from the live copy moves an open editor back.
  const [liveCopyBody, setLiveCopyBody] = useState<boolean | null>(() =>
    document.writePath ? document.writePath === "live_copy" : null,
  );
  if (liveCopyBody === null && document.writePath) {
    setLiveCopyBody(document.writePath === "live_copy");
  }
  const bodyWritesThroughLiveCopy = liveCopyBody === true && collabEnabled;
  bodyWritesThroughLiveCopyRef.current = bodyWritesThroughLiveCopy;
  const liveCopyWritePath = useMemo(
    () =>
      liveCopyWritePathConfirmer({
        readDocument: () =>
          callAction("get-document", { id: documentId }, { method: "GET" }),
        leave: () => {
          if (!bodyWritesThroughLiveCopyRef.current) return;
          bodyWritesThroughLiveCopyRef.current = false;
          setLiveCopyBody(false);
          leaveLiveCopyRef.current();
        },
      }),
    [documentId],
  );
  const handleUpdateAcknowledged = useCallback(
    (ack: CollabUpdateAck) => {
      if (!bodyWritesThroughLiveCopyRef.current) return;
      liveCopyWritePath.acknowledge(liveCopyAcknowledgmentAction(ack));
    },
    [liveCopyWritePath],
  );
  // Defined once the recovery draft queue exists, below.
  const keepDisplacedTypingRef = useRef<(edits: DisplacedCollabEdits) => void>(
    () => {},
  );
  const collabLocalCopy = useMemo(
    () => ({
      onEditsDisplaced: (edits: DisplacedCollabEdits) =>
        keepDisplacedTypingRef.current(edits),
    }),
    [],
  );
  const {
    ydoc,
    awareness,
    isSynced: collabSynced,
    fromLocalCopy: collabFromLocalCopy,
    requestSync: requestCollabSync,
    flushUpdates: flushCollabUpdates,
    durableUpdatesFailed: collabDurableUpdatesFailed,
    updatesRefused: collabUpdatesRefused,
    initialization: collabInitialization,
    activeUsers,
    agentActive,
    agentPresent,
  } = useCollaborativeDoc({
    docId: collabDocumentId,
    activityResource: { resourceType: "document", resourceId: documentId },
    requestSource: TAB_ID,
    user: currentUser,
    localCopy: collabLocalCopy,
    durableUpdates: bodyWritesThroughLiveCopy,
    requireLiveCopyOutcome: bodyWritesThroughLiveCopy,
    ...(bodyWritesThroughLiveCopy
      ? { onUpdateAcknowledged: handleUpdateAcknowledged }
      : {}),
    onEvent: handleFlushRequestEvent,
  });
  const flushCollabUpdatesRef = useRef(flushCollabUpdates);
  flushCollabUpdatesRef.current = flushCollabUpdates;
  useEffect(() => {
    if (collabDurableUpdatesFailed) {
      toast.error(t("editor.pageSaveBeforeNavigationFailed"));
    }
  }, [collabDurableUpdatesFailed, t]);
  // Only the live copy carries a switched page's body, so its body can no
  // longer save; other pages still save theirs.
  const bodyUpdatesRefused = bodyWritesThroughLiveCopy && collabUpdatesRefused;
  useEffect(() => {
    if (bodyUpdatesRefused) {
      toast.error(t("editor.pageSaveBeforeNavigationFailed"));
    }
  }, [bodyUpdatesRefused, t]);
  collabAwarenessRef.current = awareness;
  collabFromLocalCopyRef.current = collabFromLocalCopy;
  collabClientIdRef.current = ydoc?.clientID ?? null;
  const bodyHydrationPending = documentBodyHydrationIsPending(document);
  const bodyHydrationError =
    document.bodyHydration?.hydration?.status === "error"
      ? document.bodyHydration.hydration
      : null;
  const collabInitializationFailed =
    collabEnabled && collabInitialization.status === "error";
  // The editor takes the collab doc once the server's state is in it and the
  // page's read is fresh, or earlier once the doc already has text: from the
  // server, or from this browser's saved copy before the server answers. An
  // empty doc waits for the fresh read, so a cached body never seeds it.
  // The text is read only until the doc is synced and the read fresh.
  const collabReady =
    (collabSynced || collabFromLocalCopy) &&
    ((collabSynced && (documentFresh || creationStarted)) ||
      collabDocHasText(ydoc));
  const canEditWithoutCollaboration =
    (creationAwaitingFirstRead || holdCollaborationForCreationSave) &&
    !collabSynced;
  const editorCanEdit =
    canEdit &&
    !isGitHubSourceDocument &&
    !bodyHydrationPending &&
    !localSourceMissing &&
    (!isLocalFileDocument || localSourceAccess === "available") &&
    (isLocalFileDocument ||
      mcpDirectoryWidgetReadOnly ||
      collabReady ||
      canEditWithoutCollaboration) &&
    (!collabInitializationFailed || canEditWithoutCollaboration);
  const canImportPages =
    canEdit &&
    !isLocalFileDocument &&
    !mcpDirectoryWidgetReadOnly &&
    !document.database;
  const [importRequest, setImportRequest] = useState<{
    files: File[];
  } | null>(null);
  const openImport = useCallback(() => setImportRequest({ files: [] }), []);
  const importDroppedFiles = useCallback(
    (files: File[]) => setImportRequest({ files }),
    [],
  );
  const closeImport = useCallback(() => setImportRequest(null), []);
  const collabEditorEnabled =
    collabEnabled &&
    canEdit &&
    !bodyHydrationPending &&
    collabReady &&
    collabInitialization.status === "ready" &&
    !collabInitializationFailed;
  const awaitingLiveCopy = documentBodyAwaitsLiveCopy({
    canEdit,
    suggesting: isSuggesting,
    liveCopyDocumentId: collabDocumentId,
    liveCopyStatus: collabInitialization.status,
  });
  const replacesStoredBody = useReplacesStoredBody(
    documentId,
    awaitingLiveCopy,
  );
  const suggestionEditorIsolation = suggestedEditorIsolation({
    suggesting: isSuggesting,
    canSuggest: suggestionCapability.canContinue,
    canEdit: editorCanEdit,
    collaborationReady: collabEditorEnabled,
    canonicalUpdatedAt: document.updatedAt,
    draftUpdatedAt: suggestionDraftUpdatedAt,
  });
  canEditRef.current = editorCanEdit;

  useEffect(() => {
    if (!awareness || !collabEnabled) return;
    awareness.setLocalStateField("canFlushDocument", editorCanEdit);
    awareness.setLocalStateField(
      "documentFlushProtocol",
      DOCUMENT_FLUSH_PROTOCOL,
    );
    awareness.setLocalStateField("editorSessionId", editorSessionIdRef.current);
    return () => {
      awareness.setLocalStateField("canFlushDocument", false);
    };
  }, [awareness, collabEnabled, editorCanEdit]);

  useEffect(() => {
    if (!document) return;
    if (prevDocIdRef.current !== documentId) {
      historySessionRef.current.reset();
      ownContentSaveLineageRef.current.clear();
      authoredContentBaseRef.current.reset();
      lastAcceptedAuthoredIntentRef.current = null;
      peerObservedBaseRef.current = null;
      localEditOriginRef.current = null;
      lastFollowUpConvergenceRef.current = null;
      unansweredTitleRef.current = null;
      prevDocIdRef.current = documentId;
      isInitializedRef.current = false;
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
        pendingDocumentSaveRef.current = null;
      }
      pendingLocalSourceWriteRef.current = null;
      setLocalSourceMissing(false);
      setLocalSourceAccess("checking");
      setLocalFileSyncRevision(0);
      pendingLocalSourceRef.current = null;
      setLocalSourceText(null);
    }
    if (!isInitializedRef.current) {
      setLocalTitle(document.title);
      setLocalContent(document.content);
      setLocalContentUpdatedAt(document.updatedAt ?? null);
      lastSavedTitleRef.current = {
        title: document.title,
        updatedAt: document.updatedAt ?? null,
      };
      lastSavedContentRef.current = {
        content: document.content,
        updatedAt: document.updatedAt ?? null,
        revision: document.revision,
      };
      isInitializedRef.current = true;
      if (!document.title) {
        shouldFocusTitleRef.current = true;
      }
    }
  }, [document, documentId]);

  useEffect(() => {
    if (!document || !isInitializedRef.current) return;
    if (isLinkedLocalSourceDocument) return;
    if (reconcileRecoveryStateRef.current) return;
    const serverTitle = document.title;
    const lastSaved = lastSavedTitleRef.current;
    if (serverTitle === lastSaved.title) {
      lastSavedTitleRef.current = refreshUnchangedTitleSaveWatermark({
        serverTitle,
        serverUpdatedAt: document.updatedAt ?? null,
        lastSaved,
      });
      return;
    }
    const adopt = shouldAdoptServerTitle({
      serverTitle,
      localTitle,
      lastSavedTitle: lastSaved.title,
      serverIsNewer: titleExternalIsNewer,
      titleFocused: titleFocusedRef.current,
      unansweredTitle: unansweredTitleRef.current?.title ?? null,
    });
    if (adopt) {
      localTitleRef.current = serverTitle;
      setLocalTitle(serverTitle);
      lastSavedTitleRef.current = {
        title: serverTitle,
        updatedAt: document.updatedAt ?? lastSaved.updatedAt,
      };
      syncRecoveryDraftTitleRef.current(serverTitle);
    }
  }, [document, isLinkedLocalSourceDocument, titleExternalIsNewer, localTitle]);

  useEffect(() => {
    if (!document || !isInitializedRef.current) return;
    if (isLinkedLocalSourceDocument) return;
    const serverContent = document.content;
    const lastSaved = lastSavedContentRef.current;
    if (serverContent === lastSaved.content) return;
    if (
      localContent !== serverContent &&
      (pendingDocumentSaveRef.current ||
        activeContentSavesRef.current > 0 ||
        documentReconcileConflict)
    )
      return;
    const staleEmptyLocalOverFreshServer =
      isEffectivelyEmptyDocumentContent(lastSaved.content) &&
      isEffectivelyEmptyDocumentContent(localContent) &&
      !isEffectivelyEmptyDocumentContent(serverContent);
    const adopt =
      localContent === lastSaved.content ||
      contentExternalIsNewer ||
      staleEmptyLocalOverFreshServer;
    if (adopt) {
      authoredContentBaseRef.current.adopted(
        { revision: document.revision, content: serverContent },
        lastSaved,
      );
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
        pendingDocumentSaveRef.current = null;
      }
      setLocalContent(serverContent);
      lastSavedContentRef.current = {
        content: serverContent,
        updatedAt: document.updatedAt ?? lastSaved.updatedAt,
        revision: document.revision,
      };
    }
  }, [
    authoredContentBase,
    document,
    isLinkedLocalSourceDocument,
    contentExternalIsNewer,
    localContent,
    documentReconcileConflict,
  ]);

  useEffect(() => {
    if (!document || !isInitializedRef.current) return;
    if (isLinkedLocalSourceDocument) return;
    const titleMatchesLocal = titleMatchConfirmsSave({
      serverTitle: document.title,
      localTitle,
      lastSavedTitle: lastSavedTitleRef.current.title,
      pendingTitle: pendingDocumentSaveRef.current?.title ?? null,
      unansweredTitle: unansweredTitleRef.current?.title ?? null,
    });
    const contentMatchesLocal = document.content === localContent;

    if (titleMatchesLocal) {
      lastSavedTitleRef.current = {
        title: document.title,
        updatedAt: document.updatedAt ?? lastSavedTitleRef.current.updatedAt,
      };
    }
    if (contentMatchesLocal) {
      lastSavedContentRef.current = {
        content: document.content,
        updatedAt: document.updatedAt ?? lastSavedContentRef.current.updatedAt,
        revision: document.revision,
      };
    }
  }, [document, isLinkedLocalSourceDocument, localTitle, localContent]);

  useEffect(() => {
    if (!isInitializedRef.current) return;
    if (!isLinkedLocalSourceDocument || localSourceAccess !== "unavailable")
      return;
    if (document.title !== lastSavedTitleRef.current.title) {
      localTitleRef.current = document.title;
      setLocalTitle(document.title);
      lastSavedTitleRef.current = {
        title: document.title,
        updatedAt: document.updatedAt,
      };
    }
    if (document.content === lastSavedContentRef.current.content) return;
    localContentRef.current = document.content;
    setLocalContent(document.content);
    setLocalContentUpdatedAt(document.updatedAt);
    lastSavedContentRef.current = {
      content: document.content,
      updatedAt: document.updatedAt,
      ...(document.revision !== undefined
        ? { revision: document.revision }
        : {}),
    };
    setLocalFileSyncRevision((revision) => revision + 1);
  }, [document, isLinkedLocalSourceDocument, localSourceAccess]);

  const pendingPersistenceRef = useRef(new Set<Promise<unknown>>());
  const persistenceSequenceRef = useRef(0);
  const persistenceErrorsRef = useRef(
    new Map<keyof DocumentUpdates, DocumentPersistenceFailure>(),
  );
  const persistDocumentUpdatesUntracked = useCallback(
    async (
      updates: DocumentUpdates,
      options: DocumentSaveOptions = {},
    ): Promise<Document | DocumentUpdateResult> => {
      if (!options.allowQueuedSave && !canEditRef.current) {
        throw new Error(t("editor.pageSaveBeforeNavigationFailed"));
      }
      const requireActiveEditorSession = () => {
        if (
          options.requireActiveEditorSession &&
          !editorSessionActiveRef.current
        )
          throw new AbandonedPageSaveError();
      };
      requireActiveEditorSession();

      const localSource = document.source;
      const isLinkedLocalSource = canWriteLinkedLocalSource(
        documentId,
        localSource,
      );
      const nextSavedAt = new Date().toISOString();
      const fileFirstDocument: Document = {
        ...document,
        title: updates.title ?? localTitleRef.current,
        content: updates.content ?? localContentRef.current,
        description: updates.description ?? document.description,
        icon: updates.icon !== undefined ? updates.icon : document.icon,
        updatedAt: nextSavedAt,
        source: localSource,
      };

      let writtenLocalSourceRevision: string | undefined;
      if (isLinkedLocalSource) {
        const conflictBeforeWrite = localSourceConflictRef.current;
        let expectedLocalSourceRevision = localSourceRevisionForSave(
          options.expectedLocalSourceRevision,
          localSourceRevisionRef.current,
        );
        if (!expectedLocalSourceRevision) {
          const baseline = await readDocumentFromLinkedLocalSource(
            document,
            localSource,
          );
          requireActiveEditorSession();
          if (!baseline.ok) throw new Error(baseline.error);
          if (
            baseline.revision &&
            (!sameSourceMarkdown(
              baseline.document.content,
              lastSavedContentRef.current.content,
            ) ||
              baseline.document.title !== lastSavedTitleRef.current.title)
          ) {
            setLocalSourceConflict({
              diskDocument: baseline.document,
              diskRevision: baseline.revision,
              unsavedText: localContentRef.current,
            });
            throw new Error(
              "The file changed on disk before this edit could be saved.",
            );
          }
          expectedLocalSourceRevision = baseline.revision;
          localSourceRevisionRef.current = baseline.revision;
        }
        const pendingLocalWrite = {
          title: fileFirstDocument.title,
          content: fileFirstDocument.content,
        };
        pendingLocalSourceWriteRef.current = pendingLocalWrite;
        let result;
        try {
          result = await writeDocumentToLinkedLocalSource(
            fileFirstDocument,
            localSource,
            {
              expectedRevision: expectedLocalSourceRevision,
              changed: updates,
            },
          );
        } catch (error) {
          if (pendingLocalSourceWriteRef.current === pendingLocalWrite) {
            pendingLocalSourceWriteRef.current = null;
          }
          throw error;
        }
        if (!result.ok) {
          if (pendingLocalSourceWriteRef.current === pendingLocalWrite) {
            pendingLocalSourceWriteRef.current = null;
          }
          if (result.conflict) {
            const latest = await readDocumentFromLinkedLocalSource(
              fileFirstDocument,
              localSource,
            );
            if (latest.ok) {
              setLocalSourceConflict({
                diskDocument: latest.document,
                diskRevision: latest.revision,
                unsavedText: localContentRef.current,
              });
            }
          }
          if (!localSourceWriteErrorShownRef.current) {
            toast.error(t("editor.couldNotSaveLocalFile"), {
              description: result.error,
            });
            localSourceWriteErrorShownRef.current = true;
          }
          throw new Error(result.error);
        }
        localSourceRevisionRef.current = result.revision;
        writtenLocalSourceRevision = result.revision;
        options.writtenLocalSourceRevision = result.revision;
        lastSavedTitleRef.current = {
          ...lastSavedTitleRef.current,
          title: fileFirstDocument.title,
        };
        lastSavedContentRef.current = {
          ...lastSavedContentRef.current,
          content: fileFirstDocument.content,
        };
        if (pendingLocalSourceWriteRef.current === pendingLocalWrite) {
          pendingLocalSourceWriteRef.current = null;
        }
        setLocalSourceConflict((current) =>
          current === conflictBeforeWrite ? null : current,
        );
        localSourceWriteErrorShownRef.current = false;
        setLocalContentUpdatedAt(nextSavedAt);
      }

      const sentTitleMark =
        updates.title !== undefined &&
        unansweredTitleRef.current?.title === updates.title
          ? unansweredTitleRef.current
          : null;
      titleMarkCarriersRef.current.send(sentTitleMark);
      let settledTitleMark: UnansweredTitle | null | undefined;
      let answer: DocumentUpdateResult | null = null;
      try {
        if (!isLinkedLocalSource) requireActiveEditorSession();
        const baseUpdatedAt =
          updates.content !== undefined
            ? ((options.contentBase ?? lastSavedContentRef.current).updatedAt ??
              undefined)
            : undefined;
        const baseRevision =
          updates.content !== undefined
            ? (options.contentBase ?? lastSavedContentRef.current).revision
            : undefined;
        answer = await updateDocument.mutateAsync(
          withContentSaveOrigin(
            {
              id: documentId,
              loadedUpdatedAt: loadedUpdatedAtForSave(
                options.contentBase,
                documentUpdatedAtRef.current,
              ),
              loadedContentWasEmpty:
                updates.content !== undefined
                  ? isEffectivelyEmptyDocumentContent(
                      (options.contentBase ?? lastSavedContentRef.current)
                        .content,
                    )
                  : undefined,
              ...updates,
              ...(updates.content !== undefined &&
              editorBlockIdsRef.current?.markdown === updates.content
                ? { editorBlockIds: editorBlockIdsRef.current.ids }
                : {}),
              historySessionId:
                options.historySessionId ??
                historySessionRef.current.activity(documentId),
              editorSessionId: options.editorSessionId,
              editorEditGeneration: options.editGeneration,
              browserSaveAttemptId: options.saveAttemptId,
              ...(updates.content !== undefined &&
              options.authoredContentIntent?.baseRevision &&
              authoredCandidateMatchesContent(
                updates.content,
                options.authoredContentIntent.candidateContent,
              )
                ? {
                    authoredBaseRevision:
                      options.authoredContentIntent.baseRevision,
                    authoredBaseContent:
                      options.authoredContentIntent.baseContent,
                    authoredCandidateContent:
                      options.authoredContentIntent.candidateContent,
                    ...(options.authoredContentIntent.priorCandidateContent !==
                    undefined
                      ? {
                          priorAuthoredCandidateContent:
                            options.authoredContentIntent.priorCandidateContent,
                        }
                      : {}),
                    ...(options.authoredContentIntent.priorEditGeneration !==
                    undefined
                      ? {
                          priorAuthoredEditGeneration:
                            options.authoredContentIntent.priorEditGeneration,
                        }
                      : {}),
                  }
                : {}),
              editorSnapshotTitle: options.editorSnapshotTitle,
              editorSnapshotTitleBase: options.editorSnapshotTitleBase,
              editorSnapshotContent: options.editorSnapshotContent,
              ...(writtenLocalSourceRevision
                ? { localSourceRevision: writtenLocalSourceRevision }
                : {}),
              ...(baseUpdatedAt !== undefined ? { baseUpdatedAt } : {}),
              ...(baseRevision !== undefined ? { baseRevision } : {}),
              ...(updates.title !== undefined
                ? {
                    baseTitle:
                      options.titleBase ?? lastSavedTitleRef.current.title,
                  }
                : {}),
            },
            options.telemetryOrigin,
          ),
        );
        return answer;
      } catch (error) {
        settledTitleMark = titleMarkCarriersRef.current.settle(
          sentTitleMark,
          true,
        );
        if (
          failedSaveRestoresSavedTitle({
            sentTitle: updates.title,
            unanswered: unansweredTitleRef.current,
            sent: settledTitleMark,
          })
        ) {
          patchDocumentCaches(queryClient, documentId, {
            title: lastSavedTitleRef.current.title,
          });
        }
        if (!isLinkedLocalSource) throw error;
        toast.warning(t("editor.localFileSavedHistoryNotUpdated"), {
          description:
            error instanceof Error ? error.message : t("empty.genericError"),
        });
        queryClient.setQueriesData(documentQueryFilter(documentId), (old) =>
          mergeDocumentIntoDocumentCache(old, fileFirstDocument),
        );
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-documents"],
        });
        return fileFirstDocument;
      } finally {
        if (settledTitleMark === undefined) {
          settledTitleMark = titleMarkCarriersRef.current.settle(
            sentTitleMark,
            answer === null,
          );
        }
        unansweredTitleRef.current = unansweredTitleAfterSave({
          unanswered: unansweredTitleRef.current,
          sent: settledTitleMark,
          answer,
        });
      }
    },
    [document, documentId, queryClient, updateDocument],
  );
  const persistDocumentUpdates = useCallback(
    (updates: DocumentUpdates, options: DocumentSaveOptions = {}) => {
      const persistenceSequence = ++persistenceSequenceRef.current;
      options.persistenceSequence = persistenceSequence;
      const persistenceIdentity = {
        editorSessionId: options.editorSessionId ?? editorSessionIdRef.current!,
        editGeneration:
          options.editGeneration ?? editorEditGenerationRef.current,
        saveAttemptId: options.saveAttemptId,
        persistenceSequence: options.persistenceSequence,
      };
      const fields = Object.keys(updates) as (keyof DocumentUpdates)[];
      const request = persistDocumentUpdatesUntracked(updates, options);
      const tracked = trackPendingDocumentPersistence(
        pendingPersistenceRef.current,
        request,
        (result) => {
          if (isDocumentUpdateSuperseded(result)) {
            return;
          } else if (
            isDocumentUpdateConflict(result) ||
            isDocumentUpdatePreservationRequired(result) ||
            isDocumentUpdateDisplacedPreserved(result)
          ) {
            const error = new Error(
              "The page changed before the latest edit could be saved.",
            );
            for (const field of fields) {
              persistenceErrorsRef.current.set(field, {
                error,
                ...persistenceIdentity,
              });
            }
          } else {
            if (
              isSavedContentLocalEcho(updates.content, result.content) &&
              result.revision &&
              result.updatedAt
            ) {
              const snapshot = {
                value: result.content,
                revision: result.revision,
                updatedAt: result.updatedAt,
                sequence: ++acknowledgedLocalSnapshotSequenceRef.current,
              };
              setAcknowledgedLocalSnapshot((current) =>
                !current || snapshot.sequence > current.sequence
                  ? snapshot
                  : current,
              );
            } else if (updates.content !== undefined && result.revision) {
              const merged = {
                sent: updates.content,
                value: result.content,
                revision: result.revision,
                sequence: persistenceSequence,
              };
              setMergedLocalSave((current) =>
                newerMergedLocalSave(current, merged),
              );
            }
            if (
              result.updatedAt &&
              (!documentUpdatedAtRef.current ||
                result.updatedAt >= documentUpdatedAtRef.current)
            ) {
              documentUpdatedAtRef.current = result.updatedAt;
              documentContentRef.current = result.content;
              if (result.title === lastSavedTitleRef.current.title) {
                lastSavedTitleRef.current.updatedAt = result.updatedAt;
              }
              if (result.content === lastSavedContentRef.current.content) {
                lastSavedContentRef.current.updatedAt = result.updatedAt;
                lastSavedContentRef.current.revision = result.revision;
              }
            }
            settleAcceptedDocumentPersistence(
              persistenceErrorsRef.current,
              fields,
              persistenceIdentity,
            );
          }
        },
        (error) => {
          if (!(error instanceof AbandonedPageSaveError)) {
            for (const field of fields) {
              persistenceErrorsRef.current.set(field, {
                error,
                ...persistenceIdentity,
              });
            }
          }
        },
      );
      publishEditorSaveStateRef.current();
      const publish = () => publishEditorSaveStateRef.current();
      void tracked.then(publish, publish);
      return request;
    },
    [persistDocumentUpdatesUntracked],
  );
  const persistDocumentUpdatesRef = useRef(persistDocumentUpdates);
  persistDocumentUpdatesRef.current = persistDocumentUpdates;

  const showLocalSourceVersion = useCallback(
    (
      diskDocument: Document,
      diskRevision: DesktopContentFileRevision | undefined,
      adopt: () => void,
    ) => {
      const base = localContentRef.current;
      localSourceRequestCountRef.current += 1;
      const request: VisualEditorExternalContent = {
        key: String(localSourceRequestCountRef.current),
        merge: (live, canHold) => {
          const pending = pendingLocalSourceRef.current;
          if (pending?.request !== request) return null;
          pendingLocalSourceRef.current = null;
          const held = live ?? localContentRef.current;
          const savedTitle = lastSavedTitleRef.current.title;
          const diskTitle = pending.document.title;
          const ownTitle =
            localTitleRef.current === savedTitle ? null : localTitleRef.current;
          if (
            !sameSourceMarkdown(held, base) ||
            !sameSourceMarkdown(localContentRef.current, base) ||
            (ownTitle !== null &&
              diskTitle !== savedTitle &&
              diskTitle !== ownTitle) ||
            !canHold(pending.document.content)
          ) {
            setLocalSourceConflict({
              diskDocument: pending.document,
              ...(pending.revision !== undefined
                ? { diskRevision: pending.revision }
                : {}),
              unsavedText: held,
            });
            return null;
          }
          localSourceRevisionRef.current = pending.revision;
          adopt();
          if (ownTitle !== null && ownTitle !== diskTitle) {
            localTitleRef.current = ownTitle;
            setLocalTitle(ownTitle);
            queueTitleSaveRef.current(ownTitle);
          }
          return pending.document.content;
        },
      };
      pendingLocalSourceRef.current = {
        request,
        document: diskDocument,
        revision: diskRevision,
      };
      setLocalSourceText(request);
    },
    [],
  );

  useEffect(() => {
    if (!isLinkedLocalSourceDocument) return;
    let active = true;

    const adoptDisk = async () => {
      const read = ++localSourceReadCountRef.current;
      const result = await readDocumentFromLinkedLocalSource(document);
      if (!active || read !== localSourceReadCountRef.current) return;
      if (!result.ok) {
        pendingLocalSourceRef.current = null;
        setLocalSourceAccess("unavailable");
        if (result.missing) {
          if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current);
            saveTimeoutRef.current = null;
            pendingDocumentSaveRef.current = null;
          }
          pendingLocalSourceWriteRef.current = null;
          setLocalSourceMissing(true);
        }
        return;
      }
      setLocalSourceAccess("available");
      setLocalSourceMissing(false);
      const diskContent = result.document.content;
      const pending = pendingLocalSourceRef.current;
      if (
        pending?.document.title === result.document.title &&
        sameSourceMarkdown(pending.document.content, diskContent)
      ) {
        pending.revision = result.revision;
        return;
      }
      pendingLocalSourceRef.current = null;
      const disposition = classifyLocalSourceRead({
        diskTitle: result.document.title,
        diskContent,
        localContent: localContentRef.current,
        lastSavedTitle: lastSavedTitleRef.current.title,
        lastSavedContent: lastSavedContentRef.current.content,
        pendingWrite: pendingLocalSourceWriteRef.current,
        hasPendingSave: pendingDocumentSaveRef.current !== null,
      });
      if (disposition === "pending-self-write") {
        localSourceRevisionRef.current = result.revision;
        return;
      }
      if (disposition === "conflict") {
        setLocalSourceConflict({
          diskDocument: result.document,
          diskRevision: result.revision,
          unsavedText: localContentRef.current,
        });
        return;
      }
      if (disposition === "unchanged") {
        localSourceRevisionRef.current = result.revision;
        return;
      }
      showLocalSourceVersion(result.document, result.revision, () => {
        if (saveTimeoutRef.current) {
          clearTimeout(saveTimeoutRef.current);
          saveTimeoutRef.current = null;
          pendingDocumentSaveRef.current = null;
        }
        localTitleRef.current = result.document.title;
        localContentRef.current = diskContent;
        setLocalTitle(result.document.title);
        setLocalContent(diskContent);
        setLocalContentUpdatedAt(result.updatedAt);
        lastSavedTitleRef.current = {
          title: result.document.title,
          updatedAt: result.updatedAt,
        };
        lastSavedContentRef.current = {
          content: diskContent,
          updatedAt: result.updatedAt,
        };
        setLocalSourceConflict(null);
      });
    };

    void adoptDisk();
    let stop: (() => void) | undefined;
    void watchLinkedLocalSource(document.source, () => void adoptDisk()).then(
      (result) => {
        if (!active) {
          if (result.ok) result.unsubscribe();
          return;
        }
        stop = result.ok
          ? () => result.unsubscribe()
          : readOnPageReturn(() => void adoptDisk());
      },
    );
    return () => {
      active = false;
      stop?.();
    };
  }, [
    document.id,
    document.source,
    isLinkedLocalSourceDocument,
    showLocalSourceVersion,
  ]);

  const handleLinkedLocalAgentPersistence = useCallback(
    (persisted: Document, revision?: DesktopContentFileRevision) => {
      localSourceReadCountRef.current += 1;
      showLocalSourceVersion(persisted, revision, () => {
        localTitleRef.current = persisted.title;
        localContentRef.current = persisted.content;
        setLocalTitle(persisted.title);
        setLocalContent(persisted.content);
        setLocalContentUpdatedAt(persisted.updatedAt);
        lastSavedTitleRef.current = {
          title: persisted.title,
          updatedAt: lastSavedTitleRef.current.updatedAt,
        };
        lastSavedContentRef.current = {
          ...lastSavedContentRef.current,
          content: persisted.content,
        };
        setLocalSourceConflict(null);
      });
      const sqlUpdatedAt = documentUpdatedAtRef.current;
      queryClient.setQueriesData(documentQueryFilter(documentId), (old) =>
        mergeDocumentIntoDocumentCache(old, {
          ...persisted,
          updatedAt: sqlUpdatedAt ?? persisted.updatedAt,
        }),
      );
    },
    [documentId, queryClient, showLocalSourceVersion],
  );

  useEffect(() => {
    if (
      !isLinkedLocalSourceDocument ||
      document.title !== localTitleRef.current ||
      !sameSourceMarkdown(document.content, localContentRef.current) ||
      !document.updatedAt
    ) {
      return;
    }
    lastSavedTitleRef.current = {
      title: document.title,
      updatedAt: document.updatedAt,
    };
    lastSavedContentRef.current = {
      content: document.content,
      updatedAt: document.updatedAt,
      revision: document.revision,
    };
  }, [
    document.content,
    document.title,
    document.updatedAt,
    isLinkedLocalSourceDocument,
  ]);

  // A page whose body is written through its live copy sends update-document
  // its title only: any body it carried would be a legacy write, and one
  // legacy write sends the page back to the legacy path. The body counts as
  // saved once the server has acknowledged every live-copy update.
  const saveWithLiveCopyBody = useCallback(
    async (
      title: string,
      options: DocumentSaveOptions,
    ): Promise<DocumentSaveResult> => {
      let titleSaved = true;
      let writtenTitle: string | undefined;
      const titleSave = liveCopyTitleSave({
        title,
        lastSavedTitle: lastSavedTitleRef.current.title,
        documentTitle: documentTitleRef.current,
        titleBase: options.titleBase,
      });
      if (!titleSave.send) {
        if (titleSave.renamedElsewhere) titleSaved = false;
      } else {
        const saved = await persistDocumentUpdates(
          { title },
          {
            ...(options.allowQueuedSave !== undefined
              ? { allowQueuedSave: options.allowQueuedSave }
              : {}),
            ...(options.requireActiveEditorSession !== undefined
              ? {
                  requireActiveEditorSession:
                    options.requireActiveEditorSession,
                }
              : {}),
            ...(options.historySessionId !== undefined
              ? { historySessionId: options.historySessionId }
              : {}),
            ...(options.telemetryOrigin !== undefined
              ? { telemetryOrigin: options.telemetryOrigin }
              : {}),
            titleBase: titleSave.titleBase,
          },
        );
        if (
          isDocumentUpdateConflict(saved) ||
          isDocumentUpdateSuperseded(saved) ||
          isDocumentUpdatePreservationRequired(saved)
        ) {
          titleSaved = false;
        } else {
          writtenTitle = title;
          adoptConfirmedSaveWatermarks({
            saved,
            savedAt: saved.updatedAt,
            title,
            content: lastSavedContentRef.current.content,
            updates: { title },
            lastSavedTitleRef,
            lastSavedContentRef,
          });
        }
      }
      const bodyAcknowledged = await flushBeforeSave(flushCollabUpdates);
      // An acknowledgment that could not say where the body went is checked
      // before the save reports.
      const writePathConfirmed = await liveCopyWritePath.confirmed();
      return liveCopyBodySaveResult({
        titleSaved,
        ...(writtenTitle !== undefined ? { writtenTitle } : {}),
        bodyAcknowledged,
        writePathConfirmed,
        stillWritesThroughLiveCopy: bodyWritesThroughLiveCopyRef.current,
      });
    },
    [flushCollabUpdates, liveCopyWritePath, persistDocumentUpdates],
  );
  const saveDocumentImmediately = useCallback(
    async (
      title: string,
      content: string,
      options: DocumentSaveOptions = {},
    ): Promise<DocumentSaveResult> => {
      if (options.requireActiveEditorSession && !editorSessionActiveRef.current)
        return { contentPersisted: false, outcome: "abandoned" };
      if (bodyWritesThroughLiveCopyRef.current)
        return saveWithLiveCopyBody(title, options);
      content = bodyToSave(content);
      options = {
        ...options,
        editorSnapshotTitle: title,
        editorSnapshotTitleBase:
          options.titleBase ?? lastSavedTitleRef.current.title,
        editorSnapshotContent: content,
      };
      const contentEditVersion =
        options.contentEditVersion ?? contentEditVersionRef.current;
      const editorEditGeneration =
        options.editGeneration ?? editorEditGenerationRef.current;
      const contentObservationEpoch =
        options.contentObservationEpoch ?? contentObservationEpochRef.current;
      // Text another writer added while this save was in flight is theirs to
      // save, so it holds back neither the confirmation nor the journal clear.
      // An entry kept for it outlives this tab's edits, and the next tab to
      // open the page replays it as a save of its own.
      const settleConfirmedEdit = () => {
        if (contentEditVersionRef.current !== contentEditVersion) return;
        confirmedContentEditVersionRef.current = contentEditVersion;
        confirmedEditGenerationRef.current = Math.max(
          confirmedEditGenerationRef.current,
          editorEditGeneration,
        );
        clearConfirmedDraftJournal(editorEditGeneration);
      };
      lastSavedContentRef.current = refreshUnchangedContentSaveWatermark({
        serverContent: documentContentRef.current,
        serverUpdatedAt: documentUpdatedAtRef.current,
        lastSaved: lastSavedContentRef.current,
      });
      const adopted = adoptOwnConfirmedBases(
        options,
        content,
        (captured) =>
          ownConfirmedContentBase({
            captured,
            latest: lastSavedContentRef.current,
            lineage: ownContentSaveLineageRef.current,
            editGeneration: editorEditGeneration,
          }),
        lastAcceptedAuthoredIntentRef.current,
      );
      // Page recovery looks up the journaled attempt ID, so record a minted
      // replacement before any branch below can send it.
      if (
        adopted.saveAttemptId &&
        adopted.saveAttemptId !== options.saveAttemptId &&
        contentEditVersionRef.current === contentEditVersion &&
        contentObservationEpochRef.current === contentObservationEpoch &&
        editorEditGenerationRef.current === editorEditGeneration
      ) {
        journalCurrentDraft(title, content, editorEditGeneration, {
          saveAttemptId: adopted.saveAttemptId,
          equivalentSaveAttemptIds: adopted.equivalentSaveAttemptIds,
          contentBase: adopted.contentBase ?? lastSavedContentRef.current,
          titleBase: adopted.titleBase ?? lastSavedTitleRef.current.title,
          authoredContentIntent: adopted.authoredContentIntent,
        });
      }
      options = adopted;
      const titleIsStale =
        !isLinkedLocalSourceDocument &&
        options.titleBase === undefined &&
        documentUpdatedAtRef.current &&
        lastSavedTitleRef.current.updatedAt &&
        documentUpdatedAtRef.current > lastSavedTitleRef.current.updatedAt;
      const contentBase = options.contentBase ?? lastSavedContentRef.current;
      if (
        titleRenamedByAnotherWriter({
          documentTitle: documentTitleRef.current,
          titleBase: options.titleBase,
          title,
        })
      ) {
        return { contentPersisted: false };
      }
      const contentIsStale =
        !isLinkedLocalSourceDocument &&
        !!documentRevisionRef.current &&
        !!contentBase.revision &&
        documentRevisionRef.current !== contentBase.revision;

      const updates: Record<string, string> = {};
      if (title !== lastSavedTitleRef.current.title && !titleIsStale)
        updates.title = title;
      const contentChanged =
        content !== contentBase.content ||
        (options.authoredLocalOrigin !== undefined &&
          options.authoredLocalOrigin !== contentBase.content);
      if (
        shouldSubmitDocumentContent({
          changed: contentChanged,
          stale: contentIsStale,
          canRebase: !isLinkedLocalSourceDocument && !isLocalFileDocument,
        })
      )
        updates.content = content;
      const hasUpdates = Object.keys(updates).length > 0;
      if (
        shouldAttestUnchangedEditorSave({
          hasUpdates,
          contentChanged,
          editorSessionId: options.editorSessionId,
          editGeneration: options.editGeneration,
          confirmedEditGeneration: confirmedEditGenerationRef.current,
          isLinkedLocalSource: isLinkedLocalSourceDocument,
          isLocalFile: isLocalFileDocument,
        })
      ) {
        const attested = await persistDocumentUpdates(
          { title, content },
          options,
        );
        const confirmed =
          !isDocumentUpdateConflict(attested) &&
          !isDocumentUpdateSuperseded(attested) &&
          !isDocumentUpdatePreservationRequired(attested) &&
          !isDocumentUpdateDisplacedPreserved(attested);
        // The page already held this edit, as when a peer's save carried it,
        // so the attestation settles it as a written save would.
        if (confirmed) settleConfirmedEdit();
        return { contentPersisted: confirmed };
      }
      if (!hasUpdates) {
        return { contentPersisted: !contentChanged };
      }

      let effectiveContent = content;
      let effectiveContentBase = contentBase;
      if (
        "content" in updates &&
        !isLinkedLocalSourceDocument &&
        !isLocalFileDocument &&
        options.authoredLocalOrigin !== undefined &&
        options.authoredLocalOrigin !== effectiveContentBase.content
      ) {
        const localOrigin = options.authoredLocalOrigin;
        let freshDoc: Document | undefined;
        try {
          const fetched = await callAction<Document | undefined>(
            "get-document",
            { id: documentId },
            { method: "GET" },
          );
          if (fetched && "content" in fetched) {
            freshDoc = fetched;
          }
        } catch {
          return { contentPersisted: false };
        }
        if (freshDoc?.revision) {
          const rebased = rebaseDivergedPeerEdit({
            knownBase: effectiveContentBase.content,
            knownBaseRevision: effectiveContentBase.revision,
            localOrigin,
            candidate: effectiveContent,
            freshContent: freshDoc.content,
            freshRevision: freshDoc.revision,
            writerId: `browser:local:${options.editorSessionId ?? "editor"}`,
            operationId: `local:${editorEditGeneration}`,
            generation: editorEditGeneration,
          });
          if (rebased.status !== "rebased") {
            return { contentPersisted: false };
          }
          const rebasedContent = rebased.content;
          const preRebaseContentBase = effectiveContentBase;
          effectiveContent = rebasedContent;
          updates.content = rebasedContent;
          effectiveContentBase = {
            content: freshDoc.content,
            updatedAt: freshDoc.updatedAt || effectiveContentBase.updatedAt,
            revision: freshDoc.revision,
          };
          const mintedAttemptId = crypto.randomUUID();
          const rebasedIntent: AuthoredContentIntent = {
            editGeneration: editorEditGeneration,
            baseRevision: freshDoc.revision,
            baseContent: freshDoc.content,
            candidateContent: rebasedContent,
          };
          const nextEquivalentAttemptIds = options.saveAttemptId
            ? [
                options.saveAttemptId,
                ...(options.equivalentSaveAttemptIds ?? []),
              ]
            : options.equivalentSaveAttemptIds;
          options = {
            ...options,
            contentBase: effectiveContentBase,
            authoredContentIntent: rebasedIntent,
            // Keep `editorSnapshotContent` as the text the editor actually
            // holds (`content`), never the rebased server merge, so an unseen
            // external/agent edit in `rebasedContent` stays protected until
            // the editor receives it.
            editorSnapshotContent: content,
            ...(rebasedContent !== content
              ? {
                  preRebaseAuthoredBase: {
                    ...(preRebaseContentBase.revision !== undefined
                      ? { revision: preRebaseContentBase.revision }
                      : {}),
                    content: preRebaseContentBase.content,
                  },
                }
              : {}),
            saveAttemptId: mintedAttemptId,
            ...(nextEquivalentAttemptIds !== undefined
              ? { equivalentSaveAttemptIds: nextEquivalentAttemptIds }
              : {}),
          };
          if (
            contentEditVersionRef.current === contentEditVersion &&
            contentObservationEpochRef.current === contentObservationEpoch &&
            editorEditGenerationRef.current === editorEditGeneration &&
            (rebasedContent === content ||
              bodyHoldsChanges(localOrigin, rebasedContent, content))
          ) {
            journalCurrentDraft(title, rebasedContent, editorEditGeneration, {
              saveAttemptId: mintedAttemptId,
              ...(nextEquivalentAttemptIds !== undefined
                ? { equivalentSaveAttemptIds: nextEquivalentAttemptIds }
                : {}),
              contentBase: effectiveContentBase,
              titleBase: options.titleBase ?? lastSavedTitleRef.current.title,
              authoredContentIntent: rebasedIntent,
            });
          }
        }
      }

      let saved: Document | DocumentUpdateResult;
      let adoptedDisplacedWinner = false;
      if (
        updates.content !== undefined &&
        !isLinkedLocalSourceDocument &&
        !isLocalFileDocument
      ) {
        const savedTitle = lastSavedTitleRef.current.title;
        let rebaseAttempt = 0;
        const sent = { discarded: false };
        activeContentSavesRef.current += 1;
        let result;
        try {
          // This save took its text already, so later typing doesn't hold it
          // back. On a slow connection steady typing never empties the queue,
          // and a merged agent edit would come back as a changed-elsewhere
          // notice instead of saving.
          const collaborationFlushed =
            canEditWithoutCollaboration ||
            (await flushBeforeSave(() =>
              flushCollabUpdates({ editsSoFar: true }),
            ));
          if (
            options.requireActiveEditorSession &&
            !editorSessionActiveRef.current
          )
            return { contentPersisted: false, outcome: "abandoned" };
          if (!collaborationFlushed) {
            return {
              contentPersisted: false,
              outcome: "pending_collaboration_flush",
              recoveryDraft: {
                title,
                content: effectiveContent,
                baseContent: effectiveContentBase.content,
                baseUpdatedAt: effectiveContentBase.updatedAt,
                baseRevision: effectiveContentBase.revision,
              },
            };
          }
          result = await saveDocumentWithRebase({
            base: { ...effectiveContentBase },
            content: effectiveContent,
            owner: {
              version: contentEditVersion,
              observationEpoch: contentObservationEpoch,
              current: () => ({
                version: contentEditVersionRef.current,
                content: localContentRef.current,
                observationEpoch: contentObservationEpochRef.current,
              }),
              canPreferLive: (winner) =>
                !!winner.revision &&
                options.contentAuthoredAfterRevision === winner.revision,
              confirm: (confirmedContent) => {
                localContentRef.current = confirmedContent;
                setLocalContent(confirmedContent);
              },
            },
            canRetry: (winner) =>
              updates.title === undefined ||
              winner.title === savedTitle ||
              winner.title === updates.title,
            confirmsWrite: (winner) =>
              updates.title === undefined || winner.title === updates.title,
            canContinue: () =>
              !options.requireActiveEditorSession ||
              editorSessionActiveRef.current,
            onMerge: (outcome) =>
              reportEditorMerge(documentId, "save_rebase", outcome),
            persist: async (nextContent, contentBase) => {
              const reusedAttemptId =
                rebaseAttempt++ === 0 ? options.saveAttemptId : undefined;
              const saveAttemptId = reusedAttemptId ?? crypto.randomUUID();
              if (
                contentEditVersionRef.current === contentEditVersion &&
                contentObservationEpochRef.current ===
                  contentObservationEpoch &&
                editorEditGenerationRef.current === editorEditGeneration
              ) {
                journalCurrentDraft(title, nextContent, editorEditGeneration, {
                  saveAttemptId,
                  ...(reusedAttemptId
                    ? {
                        equivalentSaveAttemptIds:
                          options.equivalentSaveAttemptIds,
                      }
                    : {}),
                  contentBase,
                  titleBase:
                    options.titleBase ?? lastSavedTitleRef.current.title,
                  authoredContentIntent: options.authoredContentIntent,
                });
              }
              const answer = await persistDocumentUpdates(
                { ...updates, content: nextContent },
                {
                  ...options,
                  contentBase,
                  saveAttemptId,
                  editorSnapshotContent: nextContent,
                },
              );
              sent.discarded = isDocumentUpdateSuperseded(answer);
              return answer;
            },
          });
        } finally {
          activeContentSavesRef.current -= 1;
        }
        if (result.status === "abandoned") {
          return { contentPersisted: false, outcome: "abandoned" };
        }
        if (result.status === "preservation") {
          lastAcceptedAuthoredIntentRef.current = null;
          toast.error(t("editor.pageSaveBeforeNavigationFailed"));
          return {
            contentPersisted: false,
            outcome: "pending_preservation",
            recoveryDraft: {
              title,
              content: result.localDraft,
              baseContent: result.base.content,
              baseUpdatedAt: result.base.updatedAt,
              baseRevision: result.base.revision,
            },
          };
        }
        if (result.status === "conflict") {
          return {
            contentPersisted: false,
            recoveryDraft: {
              title,
              content: result.localDraft,
              baseContent: result.base?.content,
              baseUpdatedAt: result.base?.updatedAt,
              baseRevision: result.base?.revision,
            },
          };
        }
        if (result.status === "superseded") {
          return {
            contentPersisted: false,
            outcome: "superseded",
            ...(sent.discarded ? { discarded: true } : {}),
          };
        }
        if (result.status === "displaced-preserved") {
          lastAcceptedAuthoredIntentRef.current = null;
          // The server kept another writer's version of a block this typing
          // changed too and filed the typing in History. The editor still
          // holds it: the page says so and lets the person choose what the
          // page keeps, and edits wait in the recovery draft until then.
          reportReconcileRef.current("conflict", localContentRef.current);
          return {
            contentPersisted: false,
            outcome: "displaced_preserved",
            recoveryDraft: {
              title,
              content: result.localDraft,
              baseContent: result.document.content,
              baseUpdatedAt: result.document.updatedAt,
              ...(result.document.revision !== undefined
                ? { baseRevision: result.document.revision }
                : {}),
            },
          };
        }
        if (result.status === "displaced") {
          lastAcceptedAuthoredIntentRef.current = null;
          const adopted = await retainThenAdoptDisplacedWinner({
            ownerVersion: contentEditVersion,
            currentVersion: () => contentEditVersionRef.current,
            ownerGeneration: editorEditGeneration,
            currentGeneration: () => editorEditGenerationRef.current,
            retain: () =>
              reconcileRetainRef.current({
                localTitle: title,
                localDraft: result.localDraft,
              }),
            adopt: () => {
              localContentRef.current = result.document.content;
              setLocalContent(result.document.content);
            },
          });
          if (!adopted) {
            return { contentPersisted: false, outcome: "superseded" };
          }
          adoptedDisplacedWinner = true;
          saved = result.document;
          content = result.document.content;
          updates.content = content;
        } else {
          saved = result.document;
          content = result.content;
          updates.content = content;
        }
      } else {
        saved = await persistDocumentUpdates(updates, options);
        if (
          isDocumentUpdateConflict(saved) &&
          (updates.title === undefined ||
            saved.document.title === updates.title) &&
          (updates.content === undefined ||
            saved.document.content === updates.content ||
            (isLinkedLocalSourceDocument &&
              sameSourceMarkdown(saved.document.content, updates.content)))
        )
          saved = saved.document;
      }
      if (
        isDocumentUpdateConflict(saved) ||
        isDocumentUpdateSuperseded(saved) ||
        isDocumentUpdatePreservationRequired(saved) ||
        isDocumentUpdateDisplacedPreserved(saved)
      ) {
        if (!isDocumentUpdateSuperseded(saved)) {
          lastAcceptedAuthoredIntentRef.current = null;
        }
        return { contentPersisted: false };
      }
      const savedAt = saved?.updatedAt ?? new Date().toISOString();
      settleAcceptedDocumentPersistence(
        persistenceErrorsRef.current,
        Object.keys(updates) as (keyof DocumentUpdates)[],
        options,
      );
      if (
        !isLinkedLocalSourceDocument ||
        options.writtenLocalSourceRevision === localSourceRevisionRef.current
      ) {
        adoptConfirmedSaveWatermarks({
          saved,
          savedAt,
          title,
          content,
          updates,
          lastSavedTitleRef,
          lastSavedContentRef,
        });
      }
      if (
        updates.content !== undefined &&
        saved.revision &&
        effectiveContentBase.revision &&
        saved.content === options.editorSnapshotContent
      ) {
        recordOwnContentSave(ownContentSaveLineageRef.current, saved.revision, {
          baseRevision: effectiveContentBase.revision,
          editGeneration: editorEditGeneration,
        });
      }
      const effectiveOrigin =
        options.authoredLocalOrigin ??
        options.authoredContentIntent?.baseContent;
      const typedWordsMissing =
        "content" in updates &&
        !adoptedDisplacedWinner &&
        effectiveOrigin !== undefined &&
        saved.content !== effectiveContent &&
        !bodyHoldsChanges(effectiveOrigin, saved.content, effectiveContent);
      const currentLive = liveMarkdownRef.current;
      const followUpConverge =
        "content" in updates && !adoptedDisplacedWinner && saved.revision
          ? buildFollowUpConvergedContent({
              sentContent: options.editorSnapshotContent,
              savedContent: saved.content,
              liveContent: currentLive,
            })
          : null;
      const canFollowUpConverge = followUpConverge !== null;
      if (updates.content !== undefined) {
        const order = compareBodyRevisionTokens(
          saved.revision,
          lastSavedContentRef.current.revision,
        );
        if (order === null || order >= 0) {
          const sentIntent = options.authoredContentIntent;
          const savedMeta = saved as Document & {
            bodyIntentOutcome?: { status?: string };
            browserSaveAttempt?: { bodySave?: { status?: string } };
          };
          if (
            !adoptedDisplacedWinner &&
            !typedWordsMissing &&
            sentIntent?.baseRevision &&
            savedMeta.browserSaveAttempt?.bodySave?.status !== "live_copy" &&
            (savedMeta.bodyIntentOutcome?.status === "applied" ||
              saved.content === sentIntent.candidateContent)
          ) {
            const previousAccepted = lastAcceptedAuthoredIntentRef.current;
            if (
              !previousAccepted ||
              previousAccepted.baseRevision !== sentIntent.baseRevision ||
              sentIntent.editGeneration >= previousAccepted.editGeneration
            ) {
              lastAcceptedAuthoredIntentRef.current = {
                baseRevision: sentIntent.baseRevision,
                editGeneration: sentIntent.editGeneration,
                candidateContent: sentIntent.candidateContent,
              };
            }
          }
          if (followUpConverge?.liveHoldsAllSavedChanges && saved.revision) {
            authoredContentBaseRef.current.merged(saved.revision);
          } else {
            authoredContentBaseRef.current.saved({
              saved,
              sentContent: options.editorSnapshotContent,
              authoredOn:
                options.preRebaseAuthoredBase ??
                (sentIntent
                  ? {
                      ...(sentIntent.baseRevision !== undefined
                        ? { revision: sentIntent.baseRevision }
                        : {}),
                      content: sentIntent.baseContent,
                    }
                  : null),
            });
          }
        }
      }
      if (
        canFollowUpConverge &&
        saved.revision &&
        currentLive !== null &&
        canEditRef.current &&
        !reconcileRecoveryStateRef.current &&
        !saveTimeoutRef.current &&
        activeContentSavesRef.current === 0 &&
        (lastFollowUpConvergenceRef.current?.revision !== saved.revision ||
          lastFollowUpConvergenceRef.current.live !== followUpConverge.content)
      ) {
        const targetRevision = saved.revision;
        const targetSavedContent = saved.content;
        const targetUpdatedAt = savedAt;
        const targetContent = followUpConverge.content;
        const targetLiveHoldsAll = followUpConverge.liveHoldsAllSavedChanges;
        const heldAuthoredBase = authoredContentBaseRef.current.base(
          lastSavedContentRef.current,
        );
        lastFollowUpConvergenceRef.current = {
          revision: targetRevision,
          live: targetContent,
        };
        localEditOriginRef.current = null;
        peerObservedBaseRef.current = null;
        queueMicrotask(() => {
          if (
            !editorSessionActiveRef.current ||
            bodyWritesThroughLiveCopyRef.current ||
            !canEditRef.current ||
            reconcileRecoveryStateRef.current ||
            saveTimeoutRef.current ||
            activeContentSavesRef.current > 0
          ) {
            return;
          }
          if (targetLiveHoldsAll) {
            const latestLive = liveMarkdownRef.current;
            if (
              latestLive === null ||
              canonicalizeNfm(latestLive) ===
                canonicalizeNfm(lastSavedContentRef.current.content)
            ) {
              return;
            }
            saveLiveContentRef.current(latestLive);
            return;
          }
          // Another block in `saved` held an unseen external/agent edit that
          // we preserved in `targetContent`. Send `targetContent` directly on
          // `targetRevision` while keeping `editorSnapshotContent` as the live
          // editor text and `preRebaseAuthoredBase` as the held base so the
          // agent's block stays protected until the editor receives it.
          if (lastSavedContentRef.current.revision !== targetRevision) {
            return;
          }
          editorEditGenerationRef.current += 1;
          const nextGen = editorEditGenerationRef.current;
          void queueDocumentSave(localTitleRef.current, targetContent, {
            historySessionId: historySessionRef.current.activity(documentId),
            ...(editorSessionIdRef.current
              ? { editorSessionId: editorSessionIdRef.current }
              : {}),
            contentEditVersion: contentEditVersionRef.current,
            editGeneration: nextGen,
            contentBase: {
              content: targetSavedContent,
              updatedAt: targetUpdatedAt,
              revision: targetRevision,
            },
            authoredContentIntent: {
              editGeneration: nextGen,
              baseRevision: targetRevision,
              baseContent: targetSavedContent,
              candidateContent: targetContent,
            },
            editorSnapshotContent: liveMarkdownRef.current ?? currentLive,
            preRebaseAuthoredBase: heldAuthoredBase,
            saveAttemptId: crypto.randomUUID(),
          });
        });
      }
      if (typedWordsMissing) {
        // The server's answer lacks words this tab typed and still shows. Keep
        // the journal entry unconfirmed and let retry re-save cleanly on top of
        // the confirmed server revision instead of reporting "saved".
        return { contentPersisted: false };
      }
      if (contentEditVersionRef.current === contentEditVersion) {
        localEditOriginRef.current = null;
        if (liveMarkdownRef.current === saved.content) {
          peerObservedBaseRef.current = null;
        }
      }
      settleConfirmedEdit();

      if (adoptedDisplacedWinner)
        return { contentPersisted: false, outcome: "displaced" };

      if (autoSync) {
        const status = queryClient.getQueryData<DocumentSyncStatus>(
          documentSyncStatusQueryKey(documentId),
        );
        if (status?.pageId && !status.hasConflict) {
          try {
            const next = await pushDocumentToNotion.mutateAsync({
              documentId,
              flushOpenEditor: false,
            });
            queryClient.setQueryData(
              documentSyncStatusQueryKey(documentId),
              next,
            );
          } catch {
            // Non-fatal — next polling refetch will surface any error.
          }
        }
      }
      return {
        contentPersisted: !contentChanged || updates.content !== undefined,
      };
    },
    [
      bodyToSave,
      documentId,
      autoSync,
      canEditWithoutCollaboration,
      clearConfirmedDraftJournal,
      flushCollabUpdates,
      isLinkedLocalSourceDocument,
      isLocalFileDocument,
      journalCurrentDraft,
      persistDocumentUpdates,
      pushDocumentToNotion,
      queryClient,
      saveWithLiveCopyBody,
      t,
    ],
  );
  const retainRecoveryDraft = useCallback(
    async (
      title: string,
      content: string,
      deferredReason: "conflict" | null,
      editorSessionId: string,
      editGeneration: number,
      contentBase: DocumentContentBase = lastSavedContentRef.current,
      supersedable = false,
    ) => {
      // The hash is awaited, so take the base as it was when this draft was
      // written; a save can move the watermark meanwhile.
      const base = { ...contentBase };
      const baseContentHash = await documentContentHash(base.content);
      const current = recoveryDraftRef.current;
      const result = await updatePreviewDocumentDraftRef.current({
        operation: "upsert",
        documentId,
        expectedVersion: current?.version ?? null,
        draft: {
          title,
          content,
          baseDocumentUpdatedAt: base.updatedAt,
          baseContentHash,
          loadedContentWasEmpty: isEffectivelyEmptyDocumentContent(
            base.content,
          ),
          deferredReason,
          editorSessionId,
          editGeneration,
        },
      });
      if (
        result.status === "saved" &&
        result.draft?.title === title &&
        result.draft.content === content
      ) {
        recoveryDraftRef.current = {
          version: result.draft.version,
          title,
          content,
          deferredReason,
          editorSessionId: result.draft.editorSessionId,
          editGeneration: result.draft.editGeneration,
          contentBase: { ...base },
          supersedable,
        };
        return;
      }
      if (
        result.status === "conflict" &&
        result.draft?.editorSessionId === editorSessionId &&
        result.draft?.title === title &&
        result.draft.content === content
      ) {
        recoveryDraftRef.current = {
          version: result.draft.version,
          title,
          content,
          deferredReason,
          editorSessionId: result.draft.editorSessionId,
          editGeneration: result.draft.editGeneration,
          contentBase: { ...base },
          supersedable,
        };
        return;
      }
      if (result.status === "superseded" && result.draft === null) return;
      throw new Error(t("editor.pageSaveBeforeNavigationFailed"));
    },
    [documentId, t],
  );
  const queueRecoveryDraftRetention = useCallback(
    (
      title: string,
      content: string,
      deferredReason: "conflict" | null,
      editorSessionId: string,
      editGeneration: number,
      contentBase?: DocumentContentBase,
      supersedable = false,
    ) => {
      const retain = () => {
        const retainedTitle =
          supersedable &&
          localTitleRef.current === lastSavedTitleRef.current.title
            ? localTitleRef.current
            : title;
        return retainRecoveryDraft(
          retainedTitle,
          content,
          deferredReason,
          editorSessionId,
          editGeneration,
          contentBase,
          supersedable,
        );
      };
      const queued = enqueueDocumentSave(
        recoveryDraftRetentionQueueRef,
        retain,
      );
      if (supersedable) {
        void queued
          .then(() => {
            const current = recoveryDraftRef.current;
            const adoptedTitle =
              localTitleRef.current === lastSavedTitleRef.current.title
                ? localTitleRef.current
                : null;
            if (
              adoptedTitle &&
              current?.supersedable &&
              current.title !== adoptedTitle
            ) {
              syncRecoveryDraftTitleRef.current(adoptedTitle);
            }
          })
          .catch(() => undefined);
      }
      return queued;
    },
    [retainRecoveryDraft],
  );
  // Typing on a page opened from its saved copy that the server's answer
  // left out: the copy was rebuilt on the server, or the block it went into
  // was deleted there. The server's doc stays as it is. The journal keeps the
  // typing at once, and it then goes to History as a draft found on open
  // would, waiting its turn for the page's draft slot; if that keeps
  // failing, the next open files the journal entry. The draft actions file
  // under whoever is signed in, so filing stops once this editor closes or
  // the tab's account or org changes, and the entry waits for that account.
  const sessionScopeRef = useRef<{
    email: string;
    orgId: string | null;
  } | null>(null);
  // Each session read vouches for the account and org again.
  useEffect(() => {
    sessionScopeRef.current = session?.email
      ? { email: session.email, orgId: session.orgId ?? null }
      : null;
  }, [session]);
  const displacedFilingsRef = useRef(new Set<AbortController>());
  useEffect(() => {
    const filings = displacedFilingsRef.current;
    // A session change in progress vouches for nothing until it is read.
    const stop = () => {
      sessionScopeRef.current = null;
      for (const filing of filings) filing.abort();
      filings.clear();
    };
    const unsubscribe = subscribeSessionInvalidation(stop);
    return () => {
      unsubscribe();
      stop();
    };
  }, [session?.email, session?.orgId]);
  keepDisplacedTypingRef.current = (edits) => {
    const content = displacedTypingMarkdown(edits.state);
    if (content === null) return;
    const title = localTitleRef.current;
    // No base timestamp, so recovery never restores the draft over the page.
    const base = { ...lastSavedContentRef.current, updatedAt: null };
    const scope = journalScope();
    const editorSessionId = editorSessionIdRef.current;
    if (!scope || !editorSessionId) {
      toast.error(t("editor.pageSaveBeforeNavigationFailed"));
      return;
    }
    const filing = new AbortController();
    displacedFilingsRef.current.add(filing);
    let filedAs: "keep_mine" | "use_saved" | "save_separately" | undefined;
    let savedPagePath: string | undefined;
    void keepDisplacedTyping({
      scope: {
        accountId: scope.accountId,
        orgId: scope.orgId,
        documentId: scope.documentId,
      },
      editorSessionId,
      title,
      content,
      onJournalError: (error) =>
        console.error(
          "Could not keep typing the server's copy left out",
          error,
        ),
      onFilingError: (error) =>
        console.error("Could not file displaced typing", error),
      filing: {
        // Drafts act for whoever is signed in, which is no longer the typist.
        owned: () =>
          edits.reason !== "session-changed" &&
          editorSessionActiveRef.current &&
          editorSessionIdRef.current === editorSessionId &&
          sessionScopeRef.current?.email === scope.accountId &&
          sessionScopeRef.current.orgId === scope.orgId,
        signal: filing.signal,
        // Held and resolved in one job, so the editor's own draft waits.
        exclusive: (job) =>
          enqueueDocumentSave(recoveryDraftRetentionQueueRef, job),
        slot: {
          // Read afresh after each await: the retention queue moves it.
          current: () => recoveryDraftRef.current,
          retain: () =>
            retainRecoveryDraft(
              title,
              content,
              "conflict",
              editorSessionId,
              editorEditGenerationRef.current,
              base,
            ),
          clear: (version) => {
            if (recoveryDraftRef.current?.version === version)
              recoveryDraftRef.current = null;
          },
        },
        resolve: async (draft, expectedDocumentUpdatedAt) => {
          const result = await resolvePreviewDocumentDraft.mutateAsync({
            choice: "automatic",
            documentId,
            expectedDraftVersion: draft.version,
            expectedDraftTitle: draft.title,
            expectedDraftContent: draft.content,
            expectedDocumentUpdatedAt,
          });
          if (result.status === "resolved") {
            filedAs = result.choice;
            savedPagePath = result.urlPath;
          }
          return result;
        },
        documentUpdatedAt: () => documentUpdatedAtRef.current,
      },
    }).then((outcome) => {
      displacedFilingsRef.current.delete(filing);
      if (outcome === "filed" && filedAs === "save_separately") {
        const openPath = savedPagePath;
        toast.success(t("editor.previewDraftSavedSeparately"), {
          action: openPath
            ? {
                label: t("editor.previewDraftOpenSavedPage"),
                onClick: () => void navigate(openPath),
              }
            : undefined,
        });
      } else if (outcome === "filed") {
        toast.success(t("editor.previewDraftSavedToHistory"));
      } else if (outcome === "lost") {
        toast.error(t("editor.pageSaveBeforeNavigationFailed"));
      }
    });
  };
  const syncRecoveryDraftTitle = useCallback(
    (title: string) => {
      const sync = async () => {
        const scope = journalScope();
        // Read the latest draft only after earlier retained writes settle. A
        // queued title-only update must never replay the content it captured
        // before a newer, non-supersedable recovery draft was retained.
        const latest = recoveryDraftRef.current;
        if (!latest?.supersedable || latest.title === title) return;
        const latestSessionId =
          latest.editorSessionId ?? editorSessionIdRef.current!;
        const latestEditGeneration =
          latest.editGeneration ?? editorEditGenerationRef.current;
        const persist = () =>
          retainRecoveryDraft(
            title,
            latest.content,
            latest.deferredReason,
            latestSessionId,
            latestEditGeneration,
            latest.contentBase,
            true,
          );
        if (scope) {
          await syncPageDraftJournalBeforePersistingRecoveryDraft({
            persist,
            scope,
            title,
            editGeneration: latestEditGeneration,
            content: latest.content,
          });
        } else {
          await persist();
        }
        recoveryWriteErrorShownRef.current = false;
        const retained = recoveryDraftRef.current;
        if (
          !retained ||
          retained.editorSessionId !== latestSessionId ||
          retained.editGeneration !== latestEditGeneration ||
          retained.content !== latest.content ||
          retained.title !== title
        ) {
          if (!recoveryWriteErrorShownRef.current) {
            toast.error(t("editor.pageSaveBeforeNavigationFailed"));
            recoveryWriteErrorShownRef.current = true;
          }
          return;
        }
      };

      const queued = enqueueRecoveryDraftTitleSync(
        recoveryDraftRetentionQueueRef,
        title,
        () => recoveryDraftRef.current,
        sync,
      );
      void queued.catch(() => {
        if (!recoveryWriteErrorShownRef.current) {
          toast.error(t("editor.pageSaveBeforeNavigationFailed"));
          recoveryWriteErrorShownRef.current = true;
        }
      });
    },
    [journalScope, retainRecoveryDraft, t],
  );
  syncRecoveryDraftTitleRef.current = syncRecoveryDraftTitle;
  const clearRecoveryDraft = useCallback(
    async (
      persistedTitle: string,
      persistedContent: string,
      persistedBy?: { editorSessionId: string; editGeneration: number },
    ) => {
      const clear = async () => {
        const current = recoveryDraftRef.current;
        if (
          !current ||
          !(
            mayClearRecoveryDraft(current, {
              title: persistedTitle,
              content: persistedContent,
            }) ||
            (persistedBy &&
              ownRecoveryDraftSupersededBySave(current, persistedBy))
          )
        ) {
          return;
        }
        const result = await updatePreviewDocumentDraftRef.current({
          operation: "delete",
          documentId,
          expectedVersion: current.version,
          expectedTitle: current.title,
          expectedContent: current.content,
          expectedEditorSessionId: current.editorSessionId ?? undefined,
          expectedEditGeneration: current.editGeneration ?? undefined,
        });
        if (result.status !== "deleted" && result.draft !== null) {
          throw new Error(t("editor.pageSaveBeforeNavigationFailed"));
        }
        recoveryDraftRef.current = null;
      };
      const queued = recoveryDraftRetentionQueueRef.current.then(clear, clear);
      recoveryDraftRetentionQueueRef.current = queued.catch(() => undefined);
      return queued;
    },
    [documentId, t],
  );
  const queueDocumentSave = useCallback(
    (title: string, content: string, options: DocumentSaveOptions = {}) => {
      const contentEditVersion =
        options.contentEditVersion ?? contentEditVersionRef.current;
      const editorSessionId =
        options.editorSessionId ?? editorSessionIdRef.current!;
      const editGeneration =
        options.editGeneration ?? editorEditGenerationRef.current;
      const contentObservationEpoch =
        options.contentObservationEpoch ?? contentObservationEpochRef.current;
      const contentBase = {
        ...(options.contentBase ?? lastSavedContentRef.current),
      };
      const saveAttemptId = options.saveAttemptId ?? crypto.randomUUID();
      const contentAuthoredAfterRevision =
        options.contentAuthoredAfterRevision ??
        lastSavedContentRef.current.revision;
      const authoredContentIntent =
        options.authoredContentIntent ??
        (authoredContentIntentRef.current?.editGeneration === editGeneration
          ? authoredContentIntentRef.current
          : undefined);
      queuedDocumentSavesRef.current += 1;
      publishEditorSaveStateRef.current();
      const queued = enqueueDocumentSave(documentSaveQueueRef, () =>
        runPageSaveIfSessionActive(
          () =>
            !options.requireActiveEditorSession ||
            editorSessionActiveRef.current,
          () =>
            savePageWithRecovery({
              save: () =>
                saveDocumentImmediately(title, content, {
                  ...options,
                  contentEditVersion,
                  historySessionId:
                    options.historySessionId ??
                    historySessionRef.current.activity(documentId),
                  editorSessionId,
                  editGeneration,
                  contentBase,
                  contentObservationEpoch,
                  saveAttemptId,
                  contentAuthoredAfterRevision,
                  authoredContentIntent: authoredCandidateMatchesContent(
                    content,
                    authoredContentIntent?.candidateContent,
                  )
                    ? authoredContentIntent
                    : undefined,
                }),
              retain: (reason, result) => {
                // The collab client keeps a live-copy page's unsent body; a
                // recovery draft would come back as a History entry.
                if (bodyWritesThroughLiveCopyRef.current)
                  return Promise.resolve();
                const snapshotChanged =
                  contentEditVersionRef.current !== contentEditVersion ||
                  contentObservationEpochRef.current !==
                    contentObservationEpoch ||
                  editorEditGenerationRef.current !== editGeneration;
                const recovery = result?.recoveryDraft;
                return queueRecoveryDraftRetention(
                  snapshotChanged
                    ? localTitleRef.current
                    : (recovery?.title ?? title),
                  snapshotChanged
                    ? localContentRef.current
                    : (recovery?.content ?? content),
                  reason,
                  editorSessionId,
                  snapshotChanged
                    ? editorEditGenerationRef.current
                    : editGeneration,
                  recovery &&
                    !snapshotChanged &&
                    recovery.baseContent !== undefined
                    ? {
                        content: recovery.baseContent,
                        updatedAt: recovery.baseUpdatedAt ?? null,
                        revision: recovery.baseRevision,
                      }
                    : contentBase,
                  // The editor keeps this text and a later save of it lands.
                  true,
                );
              },
              clear: () =>
                clearRecoveryDraft(
                  lastSavedTitleRef.current.title,
                  lastSavedContentRef.current.content,
                  { editorSessionId, editGeneration },
                ),
            }),
        ),
      );
      const settle = () => {
        queuedDocumentSavesRef.current -= 1;
        publishEditorSaveStateRef.current();
      };
      void queued.then(settle, settle);
      return queued;
    },
    [
      clearRecoveryDraft,
      documentId,
      queueRecoveryDraftRetention,
      saveDocumentImmediately,
    ],
  );
  const retryPendingSaveRef = useRef<
    (result: DocumentSaveResult, pending: PendingDocumentSave) => void
  >(() => undefined);
  const retryPendingSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const retryPendingSaveDelayRef = useRef(800);
  // Primary read receipts cover title/body; metadata errors still block navigation.
  const readPrimaryPersistenceError = useCallback(
    () =>
      persistenceErrorsRef.current.get("title") ??
      persistenceErrorsRef.current.get("content"),
    [],
  );
  const readEditorSaveState = useCallback(() => {
    const fieldsMatchingSaved: (keyof DocumentUpdates)[] = [];
    if (localTitleRef.current === lastSavedTitleRef.current.title)
      fieldsMatchingSaved.push("title");
    const bodySaved = bodyMatchesSaved(localContentRef.current);
    if (bodySaved) fieldsMatchingSaved.push("content");
    settleRevertedDocumentPersistence(
      persistenceErrorsRef.current,
      fieldsMatchingSaved,
      {
        editorSessionId: editorSessionIdRef.current!,
        editGeneration: editorEditGenerationRef.current,
        persistenceSequence: persistenceSequenceRef.current,
      },
    );
    return editorSaveState({
      saveQueued:
        saveTimeoutRef.current !== null ||
        pendingDocumentSaveRef.current !== null ||
        queuedDocumentSavesRef.current > 0 ||
        retryPendingSaveTimerRef.current !== null ||
        remoteSaveTimerRef.current !== null,
      saveInFlight:
        activeContentSavesRef.current > 0 ||
        pendingPersistenceRef.current.size > 0,
      recoveryPending:
        reconcileRecoveryStateRef.current !== null ||
        recoveryDraftRef.current !== null ||
        readPrimaryPersistenceError() !== undefined,
      localTitle: localTitleRef.current,
      localContent: bodySaved
        ? lastSavedContentRef.current.content
        : localContentRef.current,
      savedTitle: lastSavedTitleRef.current,
      savedContent: lastSavedContentRef.current,
    });
  }, [bodyMatchesSaved, readPrimaryPersistenceError]);
  publishEditorSaveStateRef.current = () => {
    const awareness = collabAwarenessRef.current;
    if (!awareness || isLocalFileDocument || isLinkedLocalSourceDocument)
      return;
    const local = awareness.getLocalState();
    if (!local) return;
    const state = readEditorSaveState();
    if (publishesEditorSaveState(local, state)) return;
    awareness.setLocalState({ ...local, ...state });
  };
  useEffect(() => {
    publishEditorSaveStateRef.current();
  }, [
    awareness,
    collabEnabled,
    document,
    documentReconcileConflict,
    editorCanEdit,
    localContent,
    localTitle,
  ]);
  const creationCollaborationReleaseRunningRef = useRef(false);
  const tryReleaseCreationCollaboration = useCallback(async () => {
    if (creationCollaborationReleaseRunningRef.current) return;
    const createdDocument = currentDocumentRef.current;
    if (
      !isDocumentCreationConfirmed(queryClient, createdDocument) ||
      isEffectivelyEmptyDocumentContent(createdDocument.content)
    )
      return;

    creationCollaborationReleaseRunningRef.current = true;
    try {
      while (
        editorSessionActiveRef.current &&
        currentDocumentRef.current.id === documentId &&
        isDocumentCreationConfirmed(queryClient, currentDocumentRef.current)
      ) {
        const latestBodyPersisted =
          (await editorPersistenceControllerRef.current?.flushLatest()) ?? true;
        if (!latestBodyPersisted) return;

        const editGeneration = editorEditGenerationRef.current;
        const saveQueue = documentSaveQueueRef.current;
        await saveQueue;
        while (pendingPersistenceRef.current.size > 0) {
          await Promise.allSettled([...pendingPersistenceRef.current]);
        }
        await Promise.resolve();

        if (
          saveQueue !== documentSaveQueueRef.current ||
          editGeneration !== editorEditGenerationRef.current
        ) {
          continue;
        }

        const currentDocument = currentDocumentRef.current;
        if (
          currentDocument.id !== documentId ||
          !isDocumentCreationConfirmed(queryClient, currentDocument)
        ) {
          return;
        }
        const settled = creationSaveBarrierIsSettled({
          saveQueueUnchanged: saveQueue === documentSaveQueueRef.current,
          editGenerationUnchanged:
            editGeneration === editorEditGenerationRef.current,
          hasPendingSave: pendingDocumentSaveRef.current !== null,
          hasDebounceTimer: saveTimeoutRef.current !== null,
          hasRetry: retryPendingSaveTimerRef.current !== null,
          hasCollaborationSeedBody: !isEffectivelyEmptyDocumentContent(
            currentDocument.content,
          ),
          activeContentSaveCount: activeContentSavesRef.current,
          pendingPersistenceCount: pendingPersistenceRef.current.size,
          localTitle: localTitleRef.current,
          savedTitle: lastSavedTitleRef.current.title,
          documentTitle: currentDocument.title,
          localContent: localContentRef.current,
          savedContent: lastSavedContentRef.current.content,
          documentContent: currentDocument.content,
        });
        if (!settled) return;

        const selection =
          editorSelectionControllerRef.current?.captureSelection();
        if (selection) {
          setCreationCollaborationSelection({ documentId, selection });
        }
        clearDocumentCreationConfirmed(queryClient, currentDocument);
        setCreationCollaborationReleaseVersion((version) => version + 1);
        return;
      }
    } finally {
      creationCollaborationReleaseRunningRef.current = false;
    }
  }, [documentId, queryClient]);
  tryReleaseCreationCollaborationRef.current = () => {
    void tryReleaseCreationCollaboration();
  };
  useEffect(() => {
    if (document) tryReleaseCreationCollaborationRef.current();
  }, [document]);
  const saveLiveContentRef = useRef<(live: string) => void>(() => undefined);
  retryPendingSaveRef.current = (result, pending) => {
    const currentRetryState = () => ({
      active: editorSessionActiveRef.current,
      canEdit: canEditRef.current,
      contentEditVersion: contentEditVersionRef.current,
      editGeneration: editorEditGenerationRef.current,
      contentObservationEpoch: contentObservationEpochRef.current,
      title: localTitleRef.current,
      content: localContentRef.current,
      contentBase: { ...lastSavedContentRef.current },
      titleBase: lastSavedTitleRef.current.title,
    });
    if (!pendingSaveRetrySnapshot(result, pending, currentRetryState())) return;
    if (retryPendingSaveTimerRef.current)
      clearTimeout(retryPendingSaveTimerRef.current);
    const delay = retryPendingSaveDelayRef.current;
    retryPendingSaveDelayRef.current = Math.min(delay * 2, 30_000);
    retryPendingSaveTimerRef.current = setTimeout(() => {
      retryPendingSaveTimerRef.current = null;
      publishEditorSaveStateRef.current();
      const snapshot = pendingSaveRetrySnapshot(
        result,
        pending,
        currentRetryState(),
      );
      if (!snapshot) return;
      // The editor's text now holds another writer's too, which the pending
      // edit's base says nothing about. It goes out as an edit of its own. A
      // discarded draft keeps its generation, which the server holds back.
      if (
        !result.discarded &&
        snapshot.contentObservationEpoch !== pending.contentObservationEpoch &&
        snapshot.content !== pending.content &&
        snapshot.content !== snapshot.contentBase.content
      ) {
        saveLiveContentRef.current(snapshot.content);
        return;
      }
      const retryPending = {
        ...pending,
        ...snapshot,
        saveAttemptId: crypto.randomUUID(),
      };
      void queueDocumentSave(snapshot.title, snapshot.content, {
        contentBase: snapshot.contentBase,
        titleBase: snapshot.titleBase,
        contentEditVersion: pending.contentEditVersion,
        contentObservationEpoch: snapshot.contentObservationEpoch,
        contentAuthoredAfterRevision: pending.contentAuthoredAfterRevision,
        authoredContentIntent: pending.authoredContentIntent,
        ...(pending.authoredLocalOrigin !== undefined
          ? { authoredLocalOrigin: pending.authoredLocalOrigin }
          : {}),
        editorSessionId: pending.editorSessionId,
        editGeneration: pending.editGeneration,
        requireActiveEditorSession: true,
        historySessionId: pending.historySessionId,
        saveAttemptId: retryPending.saveAttemptId,
      })
        .then((next) => {
          if (next.contentPersisted) {
            retryPendingSaveDelayRef.current = 800;
            tryReleaseCreationCollaborationRef.current();
          } else {
            retryPendingSaveRef.current(next, retryPending);
          }
        })
        .catch(handleBackgroundSaveError);
    }, delay);
    publishEditorSaveStateRef.current();
  };
  const flushPendingDocumentSave = useCallback(
    (pending: PendingDocumentSave) => {
      if (isDocumentCreationPending(queryClient, currentDocumentRef.current)) {
        return Promise.resolve();
      }
      if (!pending.canEditWhenQueued) return Promise.resolve();
      return Promise.resolve(
        pending.save(pending.title, pending.content, {
          allowQueuedSave: true,
          historySessionId: pending.historySessionId,
          editorSessionId: pending.editorSessionId,
          expectedLocalSourceRevision: pending.expectedLocalSourceRevision,
          contentEditVersion: pending.contentEditVersion,
          editGeneration: pending.editGeneration,
          contentAuthoredAfterRevision: pending.contentAuthoredAfterRevision,
          authoredContentIntent: pending.authoredContentIntent,
          ...(pending.authoredLocalOrigin !== undefined
            ? { authoredLocalOrigin: pending.authoredLocalOrigin }
            : {}),
          contentBase: pending.contentBase,
          titleBase: pending.titleBase,
          contentObservationEpoch: pending.contentObservationEpoch,
          saveAttemptId: pending.saveAttemptId,
        }),
      )
        .then((result) => {
          if (result.contentPersisted) {
            retryPendingSaveDelayRef.current = 800;
            tryReleaseCreationCollaborationRef.current();
          } else {
            retryPendingSaveRef.current(result, pending);
          }
        })
        .catch(handleBackgroundSaveError);
    },
    [handleBackgroundSaveError, queryClient],
  );
  useEffect(() => {
    if (
      !creationStarted ||
      !document?.revision ||
      !isDocumentCreationConfirmed(queryClient, document) ||
      initialCreationSaveStartedRef.current
    ) {
      return;
    }
    initialCreationSaveStartedRef.current = true;
    const pending = pendingDocumentSaveRef.current;
    if (!pending) {
      tryReleaseCreationCollaborationRef.current();
      return;
    }

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = null;
    pendingDocumentSaveRef.current = null;

    const preparedSave = prepareInitialCreationSave({
      pending,
      creationBaseline: getDocumentCreationBaseline(queryClient, document),
      observedDocument: document,
    });
    const createdDocumentSave = {
      ...pending,
      ...preparedSave,
    };
    journalCurrentDraft(
      createdDocumentSave.title,
      createdDocumentSave.content,
      createdDocumentSave.editGeneration,
      {
        saveAttemptId: createdDocumentSave.saveAttemptId,
        contentBase: preparedSave.contentBase,
        titleBase: preparedSave.titleBase,
        authoredContentIntent: preparedSave.authoredContentIntent,
      },
    );
    void flushPendingDocumentSave(createdDocumentSave).finally(() => {
      const savedContent = lastSavedContentRef.current;
      if (savedContent.content === createdDocumentSave.content) {
        patchDocumentCaches(queryClient, documentId, {
          content: savedContent.content,
          ...(savedContent.updatedAt
            ? { updatedAt: savedContent.updatedAt }
            : {}),
          ...(savedContent.revision ? { revision: savedContent.revision } : {}),
        });
      }
      tryReleaseCreationCollaborationRef.current();
    });
  }, [
    creationStarted,
    document,
    flushPendingDocumentSave,
    journalCurrentDraft,
    queryClient,
  ]);
  useEffect(() => {
    editorSessionActiveRef.current = true;
    return () => {
      editorSessionActiveRef.current = false;
      if (retryPendingSaveTimerRef.current)
        clearTimeout(retryPendingSaveTimerRef.current);
      retryPendingSaveTimerRef.current = null;
      publishEditorSaveStateRef.current();
    };
  }, []);
  const prepareHistoryRestore = useCallback(async (): Promise<string> => {
    if (
      suggestionBaseRef.current !== null ||
      !isHistoryRestoreReady(
        Boolean(currentDocumentRef.current.database),
        editorHistoryControllerRef.current,
        editorHistoryControllerDocumentIdRef.current,
        documentId,
      )
    ) {
      throw new Error(t("editor.historySaveBeforeRestoreFailed"));
    }
    const title = localTitleRef.current;
    const content = localContentRef.current;
    const pending = pendingDocumentSaveRef.current;
    if (pending) {
      clearTimeout(pending.timeout);
      pendingDocumentSaveRef.current = null;
      saveTimeoutRef.current = null;
    }
    const saved = await queueDocumentSave(title, content, {
      historySessionId: pending?.historySessionId,
    });
    if (
      !saved.contentPersisted ||
      localTitleRef.current !== title ||
      localContentRef.current !== content ||
      localTitleRef.current !== lastSavedTitleRef.current.title
    ) {
      throw new Error(t("editor.historySaveBeforeRestoreFailed"));
    }
    const current = await callAction(
      "get-document",
      { id: documentId },
      { method: "GET" },
    );
    if (
      !current?.updatedAt ||
      current.title !== lastSavedTitleRef.current.title ||
      (!bodyWritesThroughLiveCopyRef.current &&
        current.content !== lastSavedContentRef.current.content)
    ) {
      throw new Error(t("editor.historySaveBeforeRestoreFailed"));
    }
    return current.updatedAt;
  }, [documentId, queueDocumentSave, t]);
  const historyRestoreReady =
    !isSuggesting &&
    isHistoryRestoreReady(
      Boolean(document.database),
      editorHistoryControllerRef.current,
      editorHistoryControllerDocumentIdRef.current,
      documentId,
    );
  const handleHistoryRestored = useCallback((restored: Document) => {
    if (restored.id !== activeDocumentIdRef.current) {
      return { status: "committed-editor-refresh-required" } as const;
    }
    acknowledgedDocumentRef.current = {
      ...currentDocumentRef.current,
      ...restored,
    };
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    pendingDocumentSaveRef.current = null;
    const editorApplied = applyHistoryToDocumentBody(
      Boolean(currentDocumentRef.current.database),
      editorHistoryControllerRef.current,
      restored,
    );
    localTitleRef.current = restored.title;
    localContentRef.current = restored.content;
    documentUpdatedAtRef.current = restored.updatedAt ?? null;
    setLocalTitle(restored.title);
    setLocalContent(restored.content);
    setLocalContentUpdatedAt(restored.updatedAt ?? null);
    lastSavedTitleRef.current = {
      title: restored.title,
      updatedAt: restored.updatedAt ?? null,
    };
    lastSavedContentRef.current = {
      content: restored.content,
      updatedAt: restored.updatedAt ?? null,
      revision: restored.revision,
    };
    historySessionRef.current.reset();
    return editorApplied
      ? ({ status: "applied" } as const)
      : ({ status: "committed-editor-refresh-required" } as const);
  }, []);
  useEffect(() => {
    if (!historyRestoreReady) return;
    return registerDocumentHistoryRestoreController(documentId, {
      prepareRestore: prepareHistoryRestore,
      applyRestore: handleHistoryRestored,
    });
  }, [
    documentId,
    handleHistoryRestored,
    historyRestoreReady,
    prepareHistoryRestore,
  ]);

  const debouncedSave = useCallback(
    (title: string, content: string) => {
      if (!canEditRef.current) return;
      if (reconcileRecoveryStateRef.current) return;
      const expectedLocalSourceRevision = isLinkedLocalSourceDocument
        ? localSourceRevisionForQueuedEdit(
            pendingDocumentSaveRef.current?.expectedLocalSourceRevision,
            localSourceRevisionRef.current,
          )
        : undefined;
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      const pending: PendingDocumentSave = {
        historySessionId: historySessionRef.current.activity(documentId),
        editorSessionId: editorSessionIdRef.current!,
        title,
        content: bodyToSave(content),
        save: queueDocumentSave,
        canEditWhenQueued: canEditRef.current,
        contentEditVersion: contentEditVersionRef.current,
        editGeneration: editorEditGenerationRef.current,
        contentAuthoredAfterRevision: lastSavedContentRef.current.revision,
        authoredContentIntent:
          authoredContentIntentRef.current?.editGeneration ===
          editorEditGenerationRef.current
            ? authoredContentIntentRef.current
            : undefined,
        ...(localEditOriginRef.current !== null
          ? { authoredLocalOrigin: localEditOriginRef.current }
          : {}),
        contentBase: { ...lastSavedContentRef.current },
        titleBase: lastSavedTitleRef.current.title,
        contentObservationEpoch: contentObservationEpochRef.current,
        saveAttemptId: crypto.randomUUID(),
        expectedLocalSourceRevision,
        timeout: setTimeout(() => {
          if (
            isDocumentCreationPending(queryClient, currentDocumentRef.current)
          ) {
            saveTimeoutRef.current = null;
            return;
          }
          if (pendingDocumentSaveRef.current === pending) {
            pendingDocumentSaveRef.current = null;
          }
          saveTimeoutRef.current = null;
          flushPendingDocumentSave(pending);
        }, 500),
      };
      journalCurrentDraft(title, content, pending.editGeneration, {
        saveAttemptId: pending.saveAttemptId,
        contentBase: pending.contentBase,
        titleBase: pending.titleBase,
      });
      pendingDocumentSaveRef.current = pending;
      saveTimeoutRef.current = pending.timeout;
      publishEditorSaveStateRef.current();
    },
    [
      bodyToSave,
      flushPendingDocumentSave,
      isLinkedLocalSourceDocument,
      journalCurrentDraft,
      queryClient,
      queueDocumentSave,
    ],
  );
  queueTitleSaveRef.current = (title) => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    pendingDocumentSaveRef.current = null;
    debouncedSave(title, localContentRef.current);
  };

  useEffect(() => {
    return () => {
      const pending = pendingDocumentSaveRef.current;
      if (!pending) return;
      clearTimeout(pending.timeout);
      saveTimeoutRef.current = null;
      void flushPendingDocumentSave(pending).finally(() => {
        if (pendingDocumentSaveRef.current === pending) {
          pendingDocumentSaveRef.current = null;
        }
      });
    };
  }, [documentId, flushPendingDocumentSave]);

  useEffect(() => {
    if (canEdit) return;
    const pending = pendingDocumentSaveRef.current;
    if (!pending) return;
    clearTimeout(pending.timeout);
    saveTimeoutRef.current = null;
    pendingDocumentSaveRef.current = null;
    flushPendingDocumentSave(pending);
  }, [canEdit, documentId, flushPendingDocumentSave]);

  useEffect(() => {
    if (!canEdit) return;

    const sendKeepaliveSave = (pending: PendingDocumentSave) => {
      if (isDocumentCreationPending(queryClient, currentDocumentRef.current)) {
        return false;
      }
      if (!pending.canEditWhenQueued) return false;

      if (isLocalFileDocument || isLinkedLocalSourceDocument) {
        return false;
      }

      // The collab client's pagehide flush and kept updates carry a
      // live-copy page's body.
      const liveCopyBody = bodyWritesThroughLiveCopyRef.current;
      const serverUpdatedAt = documentUpdatedAtRef.current;
      const titleIsStale = liveCopyBody
        ? titleRenamedByAnotherWriter({
            documentTitle: documentTitleRef.current,
            titleBase: pending.titleBase,
            title: pending.title,
          })
        : !!serverUpdatedAt &&
          !!lastSavedTitleRef.current.updatedAt &&
          serverUpdatedAt > lastSavedTitleRef.current.updatedAt;
      const contentIsStale =
        !!documentRevisionRef.current &&
        !!pending.contentBase.revision &&
        documentRevisionRef.current !== pending.contentBase.revision;

      const titleChanged = pending.title !== pending.titleBase;
      const contentChanged =
        !liveCopyBody && pending.content !== pending.contentBase.content;
      const updates: Record<string, string> = {};
      if (titleChanged && !titleIsStale) {
        updates.title = pending.title;
      }
      if (contentChanged && !contentIsStale) {
        updates.content = pending.content;
      }
      const disposition = lifecycleKeepaliveDisposition({
        titleChanged,
        contentChanged,
        sendsTitle: updates.title !== undefined,
        sendsContent: updates.content !== undefined,
      });
      if (disposition !== "send") return disposition === "skip";

      try {
        const baseUpdatedAt =
          updates.content !== undefined
            ? (pending.contentBase.updatedAt ?? undefined)
            : undefined;
        const baseRevision =
          updates.content !== undefined
            ? pending.contentBase.revision
            : undefined;
        const loadedContentWasEmpty =
          updates.content !== undefined
            ? isEffectivelyEmptyDocumentContent(pending.contentBase.content)
            : undefined;
        const loadedUpdatedAt = loadedUpdatedAtForSave(
          pending.contentBase,
          documentUpdatedAtRef.current,
        );
        const includeAuthoredIntent =
          "content" in updates &&
          pending.authoredContentIntent &&
          authoredCandidateMatchesContent(
            updates.content,
            pending.authoredContentIntent.candidateContent,
          );
        const hasPriorAuthoredFields =
          Boolean(includeAuthoredIntent) &&
          (pending.authoredContentIntent?.priorCandidateContent !== undefined ||
            pending.authoredContentIntent?.priorEditGeneration !== undefined);
        const baseKeepalivePayload = {
          id: documentId,
          historySessionId: pending.historySessionId,
          ...(liveCopyBody
            ? {}
            : {
                editorSessionId: pending.editorSessionId,
                editorEditGeneration: pending.editGeneration,
                browserSaveAttemptId: pending.saveAttemptId,
                editorSnapshotTitle: pending.title,
                editorSnapshotTitleBase: pending.titleBase,
                editorSnapshotContent: pending.content,
              }),
          ...(includeAuthoredIntent && pending.authoredContentIntent
            ? {
                authoredBaseRevision:
                  pending.authoredContentIntent.baseRevision,
                authoredBaseContent: pending.authoredContentIntent.baseContent,
                authoredCandidateContent:
                  pending.authoredContentIntent.candidateContent,
              }
            : {}),
          ...updates,
          ...(loadedContentWasEmpty !== undefined
            ? { loadedContentWasEmpty }
            : {}),
          ...(loadedUpdatedAt !== undefined ? { loadedUpdatedAt } : {}),
          ...(baseUpdatedAt !== undefined ? { baseUpdatedAt } : {}),
          ...(baseRevision !== undefined ? { baseRevision } : {}),
          ...("title" in updates ? { baseTitle: pending.titleBase } : {}),
        };
        const fullKeepalivePayload = hasPriorAuthoredFields
          ? {
              ...baseKeepalivePayload,
              ...(pending.authoredContentIntent?.priorCandidateContent !==
              undefined
                ? {
                    priorAuthoredCandidateContent:
                      pending.authoredContentIntent.priorCandidateContent,
                  }
                : {}),
              ...(pending.authoredContentIntent?.priorEditGeneration !==
              undefined
                ? {
                    priorAuthoredEditGeneration:
                      pending.authoredContentIntent.priorEditGeneration,
                  }
                : {}),
            }
          : baseKeepalivePayload;
        const keepaliveHeaders = {
          headers: {
            "X-Agent-Native-Frontend": "1",
          },
        };
        let attempt = tryCallActionKeepalive(
          "update-document",
          fullKeepalivePayload,
          keepaliveHeaders,
        );
        // When adding the prior candidate pushes the keepalive body over the
        // 48 KB action keepalive budget, fall back to the payload without the
        // prior fields under a fresh attempt ID (so a later normal flush with
        // pending.saveAttemptId cannot hit 409 BROWSER_SAVE_ATTEMPT_REUSED).
        if (!attempt.accepted && hasPriorAuthoredFields) {
          attempt = tryCallActionKeepalive(
            "update-document",
            {
              ...baseKeepalivePayload,
              ...(liveCopyBody
                ? {}
                : { browserSaveAttemptId: crypto.randomUUID() }),
            },
            keepaliveHeaders,
          );
        }
        if (!attempt.accepted) return false;
        void attempt.completion.catch(() => {
          /* Page is going away; nothing more we can do. */
        });
        return true;
      } catch {
        // coercion-ok: false explicitly triggers the ordinary guarded fallback.
        return false;
      }
    };

    const flushForTeardown = () => {
      if (isDocumentCreationPending(queryClient, currentDocumentRef.current)) {
        return;
      }
      const pending = pendingDocumentSaveRef.current;
      if (!pending || !pending.canEditWhenQueued) return;
      clearTimeout(pending.timeout);
      saveTimeoutRef.current = null;
      pendingDocumentSaveRef.current = null;
      if (!sendKeepaliveSave(pending)) flushPendingDocumentSave(pending);
    };

    const onVisibilityChange = () => {
      if (window.document.visibilityState !== "hidden") return;
      if (isDocumentCreationPending(queryClient, currentDocumentRef.current)) {
        return;
      }
      const pending = pendingDocumentSaveRef.current;
      if (!pending) return;
      clearTimeout(pending.timeout);
      saveTimeoutRef.current = null;
      pendingDocumentSaveRef.current = null;
      sendKeepaliveSave(pending);
      void flushPendingDocumentSave(pending).finally(() => {
        if (pendingDocumentSaveRef.current === pending) {
          pendingDocumentSaveRef.current = null;
        }
      });
    };
    window.addEventListener("pagehide", flushForTeardown);
    window.document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", flushForTeardown);
      window.document.removeEventListener(
        "visibilitychange",
        onVisibilityChange,
      );
    };
  }, [
    canEdit,
    documentId,
    isLocalFileDocument,
    isLinkedLocalSourceDocument,
    flushPendingDocumentSave,
    queryClient,
  ]);

  const flushParticipantInputsRef = useRef<{
    snapshot: (propertyId?: string) => FlushLocalSnapshot;
    drain: (propertyId?: string) => Promise<void>;
  }>(null!);
  flushParticipantInputsRef.current = {
    snapshot: (propertyId) => {
      const identity =
        editorSessionActiveRef.current &&
        currentDocumentRef.current.id === documentId &&
        canEditRef.current
          ? editorSessionIdRef.current!
          : "inactive";
      if (propertyId) {
        const field = readBlockFieldEditorState(`${documentId}:${propertyId}`);
        const controller = field?.controller;
        return {
          identity,
          generation: controller?.version ?? -1,
          observation: 0,
          valueEpoch: controller?.version ?? -1,
          visualVersion: field?.visualVersion ?? null,
          title: "",
          content: controller?.pending ?? "",
          clean: identity !== "inactive" && field?.clean === true,
          claim: null,
        };
      }
      const save = readEditorSaveState();
      const controller = editorPersistenceControllerRef.current;
      return {
        identity,
        generation: editorEditGenerationRef.current,
        observation: contentObservationEpochRef.current,
        valueEpoch: localSnapshotEpochRef.current,
        visualVersion: controller?.version ?? null,
        title: localTitleRef.current,
        content: localContentRef.current,
        clean:
          identity !== "inactive" &&
          controller !== null &&
          save.unsavedEdits === false,
        claim:
          save.unsavedEdits === false
            ? { kind: "document", save: claimedEditorSave(save)! }
            : null,
      };
    },
    drain: async (propertyId) => {
      if (propertyId) {
        if (!peekBlockFieldSaveController(`${documentId}:${propertyId}`))
          throw new Error("The requested Blocks field editor is unavailable.");
        await flushBlockFieldSaveController(documentId, propertyId);
        return;
      }
      if (reconcileRecoveryStateRef.current || recoveryDraftRef.current)
        throw new Error("The document has unresolved recovery work.");
      while (pendingPersistenceRef.current.size > 0)
        await Promise.allSettled([...pendingPersistenceRef.current]);
      await documentSaveQueueRef.current;
      const controller = editorPersistenceControllerRef.current;
      if (!controller)
        throw new Error("The primary Blocks field editor is unavailable.");
      const persisted = await controller.flushLatest();
      if (!persisted)
        throw new Error("The live document could not be saved before syncing.");
      const pending = pendingDocumentSaveRef.current;
      if (pending) {
        clearTimeout(pending.timeout);
        saveTimeoutRef.current = null;
        pendingDocumentSaveRef.current = null;
        await flushPendingDocumentSave(pending);
      }
      await documentSaveQueueRef.current;
      while (pendingPersistenceRef.current.size > 0)
        await Promise.allSettled([...pendingPersistenceRef.current]);
      if (
        bodyWritesThroughLiveCopyRef.current &&
        !(await flushCollabUpdatesRef.current())
      )
        throw new Error(t("editor.liveDocumentSaveBeforeSyncFailed"));
      // No save result names the revision the server wrote from the live
      // copy, and its writes send no refresh event: only a read after
      // delivery lets the saved watermark reach this tab's body.
      if (
        bodyWritesThroughLiveCopyRef.current &&
        readEditorSaveState().unsavedEdits
      )
        await queryClient.refetchQueries(
          { ...documentQueryFilter(documentId), type: "active" },
          { throwOnError: true },
        );
      const error = readPrimaryPersistenceError();
      if (error !== undefined) throw error.error;
    },
  };
  const flushParticipantMountedRef = useRef(false);
  useEffect(() => {
    flushParticipantMountedRef.current = true;
    return () => {
      flushParticipantMountedRef.current = false;
    };
  }, []);
  const flushParticipantRef = useRef<ReturnType<
    typeof createDocumentFlushParticipant
  > | null>(null);
  if (!flushParticipantRef.current) {
    flushParticipantRef.current = createDocumentFlushParticipant({
      documentId: () => currentDocumentRef.current.id,
      identity: () =>
        !flushParticipantMountedRef.current ||
        collabClientIdRef.current === null
          ? null
          : {
              clientId: collabClientIdRef.current,
              editorSessionId: editorSessionIdRef.current!,
            },
      snapshot: (propertyId) =>
        flushParticipantInputsRef.current.snapshot(propertyId),
      drain: (propertyId) =>
        flushParticipantInputsRef.current.drain(propertyId),
    });
  }
  useEffect(() => {
    if (!editorCanEdit || isLocalFileDocument) return;
    let active = true;
    const readRequest = async () => {
      try {
        const request = await readClientAppState(flushRequestKey);
        if (active) await flushParticipantRef.current!(request);
      } catch (error) {
        console.error("Document flush mailbox read failed", {
          documentId,
          error,
        });
      }
    };
    void readRequest();
    window.addEventListener("focus", readRequest);
    return () => {
      active = false;
      window.removeEventListener("focus", readRequest);
    };
  }, [
    documentId,
    editorCanEdit,
    flushRequestKey,
    flushRequestWake,
    isLocalFileDocument,
  ]);

  const handleTitleChange = useCallback(
    (newTitle: string) => {
      if (!documentCanonicalMutationsEnabled(editorCanEdit, isSuggesting))
        return;
      localTitleRef.current = newTitle;
      publishEditorSaveStateRef.current();
      editorEditGenerationRef.current += 1;
      journalCurrentDraft(
        newTitle,
        localContentRef.current,
        editorEditGenerationRef.current,
      );
      setLocalTitle(newTitle);
      if (updateReconcileDraft(localContentRef.current, newTitle)) {
        retainActiveRecoveryDraft({
          localTitle: newTitle,
          localDraft: localContentRef.current,
        });
        return;
      }
      patchDocumentCaches(queryClient, documentId, { title: newTitle });
      unansweredTitleRef.current = { title: newTitle };
      if (host === "page") {
        refreshLandingTitleHintCache(queryClient, documentId, newTitle);
        void rememberContentLandingDocument({
          documentId,
          ...(newTitle.trim() ? { title: newTitle } : {}),
          ...(databaseId ? { databaseId } : {}),
          ...(viewId ? { viewId } : {}),
        }).catch(() => {});
      }
      debouncedSave(newTitle, localContentRef.current);
    },
    [
      databaseId,
      debouncedSave,
      documentId,
      editorCanEdit,
      host,
      isSuggesting,
      journalCurrentDraft,
      queryClient,
      retainActiveRecoveryDraft,
      updateReconcileDraft,
      viewId,
    ],
  );

  const allSavedSuggestions = useMemo(() => {
    // Its author took a withdrawn suggestion back before anyone reviewed it,
    // so it has no card, highlight, or history entry.
    return freshestSavedSuggestions(
      locallyCreatedSuggestions,
      suggestionsQuery.data?.suggestions ?? [],
    ).filter((suggestion) => suggestion.status !== "withdrawn");
  }, [locallyCreatedSuggestions, suggestionsQuery.data?.suggestions]);
  // The body's suggestions. Those on the page's other Blocks field tabs are
  // drafted, shown, and decided by their tabs (useBlocksFieldSuggestions).
  const savedSuggestions = useMemo(
    () =>
      allSavedSuggestions.filter(
        (suggestion) => suggestionBlocksFieldId(suggestion) === null,
      ),
    [allSavedSuggestions],
  );
  const savedSuggestionsRef = useRef(savedSuggestions);
  savedSuggestionsRef.current = savedSuggestions;
  const rememberFieldSuggestions = useCallback(
    (saved: ResourceSuggestion[]) => {
      setLocallyCreatedSuggestions((current) => {
        const byId = new Map(
          current.map((suggestion) => [suggestion.id, suggestion]),
        );
        for (const suggestion of saved) byId.set(suggestion.id, suggestion);
        return [...byId.values()];
      });
    },
    [],
  );
  // Declared further down; a tab's highlight opens its card the same way.
  const activateSuggestionOrThreadRef = useRef<(suggestionId: string) => void>(
    () => undefined,
  );
  const activateFieldSuggestion = useCallback(
    (suggestionId: string) =>
      activateSuggestionOrThreadRef.current(suggestionId),
    [],
  );
  const fieldSuggestions = useBlocksFieldSuggestions({
    documentId,
    suggesting: isSuggesting,
    saving: isSubmittingSuggestions,
    authorEmail: session?.email ?? null,
    saved: allSavedSuggestions,
    presentations: documentEditorSuggestionPresentations,
    onSaved: rememberFieldSuggestions,
    refetchSuggestions: suggestionsQuery.refetch,
    activeSuggestionId: hoveredSuggestionId ?? selectedSuggestionId,
    onActivateSuggestion: activateFieldSuggestion,
    onHoverSuggestion: setHoveredSuggestionId,
  });
  const flushFieldSuggestions = fieldSuggestions.flushAll;
  const renderedSuggestionTransitions = useMemo(
    () =>
      hydrateSuggestionPresentationTransitions(
        suggestionPresentationTransitions.documentId === documentId
          ? suggestionPresentationTransitions.entries
          : new Map(),
        savedSuggestions,
        pendingSuggestionDecision ||
          pendingProposalDecision ||
          queuedDecisions.length > 0
          ? []
          : savedSuggestions,
        document.content,
      ),
    [
      document.content,
      documentId,
      pendingProposalDecision,
      pendingSuggestionDecision,
      queuedDecisions.length,
      savedSuggestions,
      suggestionPresentationTransitions,
    ],
  );
  useEffect(() => {
    setSuggestionPresentationTransitions((current) => {
      if (current !== suggestionPresentationTransitions) return current;
      return current.documentId === documentId &&
        renderedSuggestionTransitions === current.entries
        ? current
        : { documentId, entries: renderedSuggestionTransitions };
    });
  }, [
    documentId,
    renderedSuggestionTransitions,
    suggestionPresentationTransitions,
  ]);
  const retainCommittedPresentationTransitions = useCallback(
    (committed: ResourceSuggestion[]) => {
      setSuggestionPresentationTransitions((current) => ({
        documentId,
        entries: retainCommittedSuggestionPresentationTransitions(
          current.documentId === documentId ? current.entries : new Map(),
          savedSuggestions,
          committed,
        ),
      }));
    },
    [documentId, savedSuggestions],
  );
  const activeSuggestionOnPage =
    hoveredSuggestionId ??
    editingSuggestionId ??
    selectedSuggestionId ??
    (steppedSuggestion &&
    (!selectedThreadId || selectedThreadId === steppedSuggestion.threadId)
      ? steppedSuggestion.suggestionId
      : null);
  // Whichever word of a unit is active, all of its words light up.
  const activeUnitIds = useMemo(
    () =>
      reviewUnits(savedSuggestions)
        .find((unit) =>
          unit.members.some((member) => member.id === activeSuggestionOnPage),
        )
        ?.members.map((member) => member.id),
    [activeSuggestionOnPage, savedSuggestions],
  );
  // The suggestion a Suggesting-mode decision is for: the draft that was
  // clicked, and once its save records it, the saved copy.
  const decidingSuggestionIds = useMemo(() => {
    const ids = new Set<string>();
    if (!pendingSuggestionDecision) return ids;
    ids.add(pendingSuggestionDecision.suggestion.id);
    const { draftKey } = pendingSuggestionDecision;
    const saved = draftKey
      ? createdSuggestionOperationsRef.current.get(draftKey)?.suggestion.id
      : undefined;
    if (saved) ids.add(saved);
    return ids;
  }, [pendingSuggestionDecision, suggestionPersistenceRevision]);
  const presentedSuggestions = useMemo(() => {
    // Accept or Reject remaining shows its outcome on every member at once,
    // in the same render that projects the Page, until the server answers.
    const queuedSuggestions = suggestionsWithQueuedDecisions(
      suggestionsWithPieceReopening(savedSuggestions, reopeningPieceId),
      queuedDecisions,
    );
    const proposalMembers = pendingProposalDecision
      ? new Set(pendingProposalDecision.members.map((member) => member.id))
      : null;
    if (!pendingSuggestionDecision?.continueSuggesting && !proposalMembers)
      return queuedSuggestions;
    return queuedSuggestions.map((suggestion) =>
      proposalMembers?.has(suggestion.id) && suggestion.status === "pending"
        ? { ...suggestion, status: pendingProposalDecision!.requestedDecision }
        : pendingSuggestionDecision?.continueSuggesting &&
            decidingSuggestionIds.has(suggestion.id)
          ? {
              ...suggestion,
              status: pendingSuggestionDecision.optimistic
                ? pendingSuggestionDecision.decision
                : pendingSuggestionDecision.suggestion.status,
            }
          : suggestion,
    );
  }, [
    decidingSuggestionIds,
    pendingProposalDecision,
    pendingSuggestionDecision,
    queuedDecisions,
    reopeningPieceId,
    savedSuggestions,
  ]);
  const pendingSuggestionDecisionContent =
    pendingSuggestionDecision?.continueSuggesting
      ? suggestionDecisionPreviewContent(
          pendingSuggestionDecision.suggestion,
          pendingSuggestionDecision.decision,
          document.content,
          pendingSuggestionDecision.optimistic,
        )
      : null;
  const amendmentTargetIsResolved = suggestionAmendmentTargetIsResolved(
    editingSuggestionId,
    savedSuggestions,
  );
  const amendmentDraftIsDirty = Boolean(
    suggestionBaseRef.current?.existingSuggestion &&
    suggestionDraftHasChanges(suggestionBaseRef.current, suggestionDraft),
  );
  const suggestionDraftConflicted =
    suggestionAmendmentConflict &&
    (amendmentDraftIsDirty || !suggestionBaseRef.current?.existingSuggestion);
  const amendmentResolutionConflicts = suggestionAmendmentResolutionConflicts(
    editingSuggestionId,
    savedSuggestions,
    pendingSuggestionDecision?.optimistic &&
      activeSuggestionDecisionIdRef.current ===
        pendingSuggestionDecision.suggestion.id
      ? [
          {
            id: pendingSuggestionDecision.suggestion.id,
            decision: pendingSuggestionDecision.decision,
          },
        ]
      : pendingProposalDecision?.generation ===
          suggestionDecisionGenerationRef.current
        ? pendingProposalDecision.members.map((member) => ({
            id: member.id,
            decision: pendingProposalDecision.requestedDecision,
          }))
        : [],
  );

  useEffect(() => {
    if (
      !isSuggesting ||
      !amendmentDraftIsDirty ||
      !amendmentResolutionConflicts
    )
      return;
    setSuggestionAmendmentConflict(true);
    void queryClient.invalidateQueries(documentQueryFilter(documentId));
  }, [
    amendmentDraftIsDirty,
    amendmentResolutionConflicts,
    documentId,
    isSuggesting,
    queryClient,
  ]);

  const adoptConfirmedSuggestions = useCallback(() => {
    const confirmed = [...createdSuggestionOperationsRef.current.values()]
      .map((entry) => entry.suggestion as ResourceSuggestion | undefined)
      .filter((suggestion): suggestion is ResourceSuggestion => !!suggestion);
    if (confirmed.length > 0) {
      setLocallyCreatedSuggestions((current) => {
        const byId = new Map(
          current.map((suggestion) => [suggestion.id, suggestion]),
        );
        for (const suggestion of confirmed) byId.set(suggestion.id, suggestion);
        return [...byId.values()];
      });
    }
    setSuggestionPersistenceRevision((revision) => revision + 1);
  }, []);

  const clearSuggestionAutosave = useCallback(() => {
    resetSuggestionAutosave(suggestionAutosaveRef.current);
  }, []);

  const refuseUnlessDraftFollowsPage = useCallback(
    async (base: SuggestionDraftSession, refuse: () => void) => {
      const editorClosed = () => suggestionAutosaveRef.current.disposed;
      if (editorClosed()) {
        refuse();
        return;
      }
      const readPage = () =>
        callAction(
          "get-document",
          {
            id: documentId,
            ...(databaseId ? { databaseId } : {}),
            ...(databaseDocumentId ? { databaseDocumentId } : {}),
          },
          { method: "GET" },
        );
      let refreshedDocument: Awaited<ReturnType<typeof readPage>>;
      try {
        const [readDocument, readSuggestions] = await Promise.all([
          readPage(),
          suggestionsQuery.refetch(),
        ]);
        if (readSuggestions.isError) throw readSuggestions.error;
        refreshedDocument = readDocument;
      } catch {
        refuse();
        return;
      }
      if (editorClosed() || suggestionBaseRef.current?.id !== base.id) {
        refuse();
        return;
      }
      const newestPage = [
        currentDocumentRef.current,
        ...queryClient
          .getQueriesData<Pick<Document, "content" | "revision" | "updatedAt">>(
            documentQueryFilter(documentId),
          )
          .flatMap(([, cached]) => (cached ? [cached] : [])),
      ].reduce<Pick<Document, "content" | "revision" | "updatedAt">>(
        (newest, held) => laterPage(held, newest),
        refreshedDocument,
      );
      if (newestPage === refreshedDocument)
        patchDocumentCaches(queryClient, documentId, {
          content: refreshedDocument.content,
          revision: refreshedDocument.revision,
          updatedAt: refreshedDocument.updatedAt,
          bodyRevision: refreshedDocument.bodyRevision,
          contentHash: refreshedDocument.contentHash,
        });
      refusedForOlderPageRef.current = {
        page: newestPage,
        sentRevision: base.baseRevision,
        refuse,
      };
      suggestionDraftSaveFailedRef.current = false;
      setSuggestionDraftSaveFailed(false);
      setSuggestionPersistenceRevision((revision) => revision + 1);
    },
    [databaseDocumentId, databaseId, documentId, queryClient, suggestionsQuery],
  );

  const persistSuggestionDraft = useCallback(
    async ({
      keepMode,
      autosave,
    }: {
      keepMode: boolean;
      autosave: boolean;
    }): Promise<Map<string, ResourceSuggestion> | null> => {
      const base = suggestionBaseRef.current;
      if (!base || (autosave && refusedForOlderPageRef.current)) return null;
      const draft = suggestionDraftRef.current;
      const endSession = () => {
        clearSuggestionAutosave();
        setIsSuggesting(false);
        suggestionBaseRef.current = null;
        refusedForOlderPageRef.current = null;
        setEditingSuggestionId(null);
        setSuggestionInitialSelection(null);
        setSuggestionAmendmentConflict(false);
        createdSuggestionOperationsRef.current.clear();
        suggestionAmendmentKeysRef.current.clear();
      };
      const saved = (persisted: Map<string, ResourceSuggestion>) => {
        markSuggestionAutosaveSaved(
          suggestionAutosaveRef.current,
          suggestionDraftRef.current === draft,
        );
        refusedForOlderPageRef.current = null;
        setSuggestionDraftSaveFailed(false);
        if (!keepMode) endSession();
        return persisted;
      };
      if (!autosave) setSuggestionDraftSaveFailed(false);
      if (base.existingSuggestion && draft === base.initialContent) {
        return saved(new Map<string, ResourceSuggestion>());
      }
      if (!base.existingSuggestion && suggestionAmendmentConflict) return null;
      if (!autosave) setIsSubmittingSuggestions(true);
      try {
        type CreatedProposal = Awaited<
          ReturnType<typeof createSuggestionProposal.mutateAsync>
        >;
        const recordCreated = (
          created: CreatedProposal,
          pendingKeys: string[],
          operations: ReturnType<typeof suggestionDraftOperations>,
          idempotencyKey: string,
          baseId: string,
        ) => {
          if (created.suggestions.length !== operations.length)
            throw new Error(
              "Proposal creation returned an incomplete edit set",
            );
          suggestionProposalsRef.current.set(baseId, {
            id: created.proposal.id,
            summary: created.proposal.summary,
          });
          operations.forEach((operation, index) => {
            const suggestion = created.suggestions[index]!;
            createdSuggestionOperationsRef.current.set(pendingKeys[index]!, {
              idempotencyKey,
              operation,
              suggestion,
            });
          });
        };
        const unresolved = unresolvedProposalCreationRef.current;
        if (unresolved) {
          const recovered = await createSuggestionProposal.mutateAsync(
            unresolved.request,
          );
          recordCreated(
            recovered,
            unresolved.pendingKeys,
            unresolved.operations,
            unresolved.request.idempotencyKey,
            unresolved.baseId,
          );
          forgetSuggestionProposalCreationIdempotencyKey(
            suggestionProposalCreationKeysRef.current,
            unresolved.request,
          );
          unresolvedProposalCreationRef.current = null;
        }
        const operations = suggestionDraftOperations(base, draft);
        const conflictCheck = {
          isConflict: isSuggestionConflictActionError,
          latest: async (id: string) => {
            const refreshed = await suggestionsQuery.refetch();
            if (refreshed.isError || !refreshed.data)
              throw (
                refreshed.error ?? new Error("Could not refresh suggestions")
              );
            return refreshed.data.suggestions.find(
              (suggestion) => suggestion.id === id,
            );
          },
        };
        if (base.existingSuggestion) {
          const existing = base.existingSuggestion;
          if (operations.length === 0) {
            // Edited back to the Page, the suggestion has nothing left to
            // suggest, so leaving Suggesting withdraws it. Before then the
            // author may still be retyping it.
            if (keepMode) {
              if (!autosave) toast.error(t("editor.suggestionAmendmentEmpty"));
              return null;
            }
            const withdrawn = await saveUnlessSuggestionChanged(
              existing,
              async () =>
                (
                  await decideSuggestion.mutateAsync({
                    id: existing.id,
                    decision: "withdrawn",
                    idempotencyKey: `withdraw:${existing.id}:${existing.revision}`,
                    observedBase: existing.baseRevision,
                    observedRevision: existing.revision,
                  })
                ).suggestion,
              conflictCheck,
            );
            if (withdrawn.status === "changed") {
              setSuggestionAmendmentConflict(true);
              return null;
            }
            if (withdrawn.status === "saved") {
              const settled = withdrawn.result;
              setLocallyCreatedSuggestions((current) => {
                const byId = new Map(
                  current.map((suggestion) => [suggestion.id, suggestion]),
                );
                byId.set(settled.id, settled);
                return [...byId.values()];
              });
            }
            return saved(new Map<string, ResourceSuggestion>());
          }
          // Only an amendment waits on what this tab knows of the suggestion;
          // the withdrawal above asks the server whether it is still pending.
          if (suggestionAmendmentConflict || amendmentTargetIsResolved) {
            setSuggestionAmendmentConflict(true);
            return null;
          }
          const amended = await updateSuggestion.mutateAsync({
            id: existing.id,
            observedRevision: existing.revision,
            idempotencyKey: suggestionAmendmentIdempotencyKey(
              suggestionAmendmentKeysRef.current,
              existing,
              JSON.stringify(operations),
            ),
            operations,
            summary: t("editor.toolbar.suggestEdits"),
          });
          if (suggestionBaseRef.current === base) {
            base.existingSuggestion = {
              ...base.existingSuggestion,
              revision: amended.revision,
              baseRevision: amended.baseRevision,
            };
            base.initialContent = draft;
          }
          setLocallyCreatedSuggestions((current) => {
            const byId = new Map(
              current.map((suggestion) => [suggestion.id, suggestion]),
            );
            byId.set(amended.id, amended);
            return [...byId.values()];
          });
          setSuggestionPersistenceRevision((revision) => revision + 1);
          return saved(
            new Map([[suggestionOperationKey(operations[0]!), amended]]),
          );
        }
        const entries = createdSuggestionOperationsRef.current;
        const plan = planSuggestionDraftPersistence(operations, entries);
        const persisted = new Map(plan.unchanged);
        const settled: ResourceSuggestion[] = [];
        // Set once a suggestion this save meant to change was accepted or
        // amended elsewhere: writing this draft over it would discard that
        // change, so the author resolves the draft from the conflict banner.
        let changedElsewhere = false;
        let amendmentRefused = false;
        for (const { key, suggestion } of plan.withdraw) {
          const withdrawn = await saveUnlessSuggestionChanged(
            suggestion,
            async () =>
              (
                await decideSuggestion.mutateAsync({
                  id: suggestion.id,
                  decision: "withdrawn",
                  idempotencyKey: `withdraw:${suggestion.id}:${suggestion.revision}`,
                  observedBase: suggestion.baseRevision,
                  observedRevision: suggestion.revision,
                })
              ).suggestion,
            conflictCheck,
          );
          if (withdrawn.status === "changed") {
            changedElsewhere = true;
            break;
          }
          if (withdrawn.status === "saved") settled.push(withdrawn.result);
          entries.delete(key);
        }
        if (settled.length > 0) {
          setLocallyCreatedSuggestions((current) => {
            const byId = new Map(
              current.map((suggestion) => [suggestion.id, suggestion]),
            );
            for (const suggestion of settled)
              byId.set(suggestion.id, suggestion);
            return [...byId.values()];
          });
        }
        const create = [...plan.create];
        for (const amendment of changedElsewhere ? [] : plan.amend) {
          const target = amendment.suggestion;
          const amended = await saveUnlessSuggestionChanged(
            target,
            async () => {
              const baseRevision =
                target.baseRevision === base.baseRevision
                  ? undefined
                  : base.baseRevision;
              const idempotencyKey = suggestionAmendmentIdempotencyKey(
                suggestionAmendmentKeysRef.current,
                target,
                baseRevision === undefined
                  ? amendment.key
                  : JSON.stringify([amendment.key, baseRevision]),
              );
              const suggestion = await updateSuggestion.mutateAsync({
                id: target.id,
                observedRevision: target.revision,
                idempotencyKey,
                operations: [amendment.operation],
                ...(baseRevision === undefined ? {} : { baseRevision }),
              });
              return { idempotencyKey, suggestion };
            },
            conflictCheck,
          );
          if (amended.status === "changed") {
            changedElsewhere = true;
            amendmentRefused = true;
            break;
          }
          entries.delete(amendment.previousKey);
          if (amended.status === "closed") {
            // A reviewer turned it down while the author kept typing; propose
            // the current text as a new suggestion instead of losing it.
            create.push({ key: amendment.key, operation: amendment.operation });
            continue;
          }
          entries.set(amendment.key, {
            ...amended.result,
            operation: amendment.operation,
          });
          persisted.set(amendment.key, amended.result.suggestion);
        }
        if (changedElsewhere) {
          adoptConfirmedSuggestions();
          const conflict = () => {
            if (suggestionAutosaveRef.current.disposed) {
              if (!suggestionDraftSaveFailedRef.current)
                toast.error(t("editor.suggestionAmendmentFailed"));
              suggestionDraftSaveFailedRef.current = true;
              return;
            }
            setSuggestionAmendmentConflict(true);
            void queryClient.invalidateQueries(documentQueryFilter(documentId));
          };
          if (amendmentRefused && autosave)
            await refuseUnlessDraftFollowsPage(base, conflict);
          else conflict();
          return null;
        }
        if (create.length > 0) {
          const pending = create.map(({ operation }) => operation);
          const pendingKeys = create.map(({ key }) => key);
          const existingProposal = suggestionProposalsRef.current.get(base.id);
          const proposalSummary =
            existingProposal?.summary ?? t("editor.toolbar.suggestEdits");
          const fields = {
            resourceType: "document",
            resourceId: documentId,
            adapterKind: "content.document-markdown",
            baseRevision: base.baseRevision,
            summary: proposalSummary,
            proposalId: existingProposal?.id,
            suggestions: pending.map((operation) => ({
              summary: proposalSummary,
              operations: [operation],
            })),
          };
          const idempotencyKey = suggestionProposalCreationIdempotencyKey(
            suggestionProposalCreationKeysRef.current,
            fields,
          );
          const request = {
            ...fields,
            idempotencyKey,
          } satisfies Parameters<
            typeof createSuggestionProposal.mutateAsync
          >[0];
          unresolvedProposalCreationRef.current = {
            baseId: base.id,
            request,
            pendingKeys,
            operations: pending,
          };
          const created = await createSuggestionProposal.mutateAsync(request);
          recordCreated(created, pendingKeys, pending, idempotencyKey, base.id);
          forgetSuggestionProposalCreationIdempotencyKey(
            suggestionProposalCreationKeysRef.current,
            request,
          );
          unresolvedProposalCreationRef.current = null;
          pendingKeys.forEach((operationKey, index) => {
            persisted.set(operationKey, created.suggestions[index]!);
          });
        }
        adoptConfirmedSuggestions();
        return saved(persisted);
      } catch (error) {
        const status = (error as { status?: unknown } | null)?.status;
        const clientError =
          typeof status === "number" &&
          status >= 400 &&
          status < 500 &&
          status !== 408 &&
          status !== 429;
        const refused = clientError && unresolvedProposalCreationRef.current;
        if (refused) {
          forgetSuggestionProposalCreationIdempotencyKey(
            suggestionProposalCreationKeysRef.current,
            refused.request,
          );
          unresolvedProposalCreationRef.current = null;
        }
        adoptConfirmedSuggestions();
        if (error instanceof SuggestionFormattingMappingError) {
          // The draft keeps its persistent unsupported-formatting alert.
          if (!autosave)
            toast.error(t("editor.suggestionFormattingUnsupported"));
          return null;
        }
        if (base.existingSuggestion && isSuggestionConflictActionError(error)) {
          setSuggestionAmendmentConflict(true);
          void suggestionsQuery.refetch();
          void queryClient.invalidateQueries(documentQueryFilter(documentId));
          return null;
        }
        const refuse = () => {
          const alreadyFailed = suggestionDraftSaveFailedRef.current;
          suggestionDraftSaveFailedRef.current = true;
          setSuggestionDraftSaveFailed(true);
          if (autosave && !clientError) {
            retrySuggestionAutosave(
              suggestionAutosaveRef.current,
              autosaveSuggestionDraft,
            );
          }
          if (autosave && alreadyFailed) return;
          toast.error(
            t(
              base.existingSuggestion
                ? "editor.suggestionAmendmentFailed"
                : "editor.suggestionCreateFailed",
            ),
            {
              description: actionErrorMessage(error) ?? t("empty.genericError"),
            },
          );
        };
        if (
          autosave &&
          !base.existingSuggestion &&
          isSuggestionConflictActionError(error)
        )
          await refuseUnlessDraftFollowsPage(base, refuse);
        else refuse();
        return null;
      } finally {
        if (!autosave) setIsSubmittingSuggestions(false);
      }
    },
    [
      createSuggestionProposal,
      updateSuggestion,
      decideSuggestion,
      adoptConfirmedSuggestions,
      autosaveSuggestionDraft,
      clearSuggestionAutosave,
      documentId,
      amendmentTargetIsResolved,
      queryClient,
      refuseUnlessDraftFollowsPage,
      suggestionAmendmentConflict,
      suggestionsQuery,
      t,
    ],
  );

  const flushSuggestionDraft = useCallback(
    async ({
      keepMode = false,
      autosave = false,
    }: { keepMode?: boolean; autosave?: boolean } = {}) => {
      if (!isSuggesting) return null;
      if (!autosave && isSubmittingSuggestions) return null;
      const inFlight = suggestionFlushRef.current;
      if (inFlight) {
        if (
          autosave &&
          queueSuggestionAutosave(
            suggestionAutosaveRef.current,
            autosaveSuggestionDraft,
            SUGGESTION_AUTOSAVE_IDLE_MS,
          )
        )
          return null;
        await inFlight;
      }
      const run = persistSuggestionDraft({ keepMode, autosave });
      suggestionFlushRef.current = run;
      try {
        return await run;
      } finally {
        if (suggestionFlushRef.current === run)
          suggestionFlushRef.current = null;
      }
    },
    [
      autosaveSuggestionDraft,
      isSuggesting,
      isSubmittingSuggestions,
      persistSuggestionDraft,
    ],
  );
  flushSuggestionDraftRef.current = flushSuggestionDraft;

  const scheduleSuggestionAutosave = useCallback(() => {
    queueSuggestionAutosave(
      suggestionAutosaveRef.current,
      autosaveSuggestionDraft,
    );
  }, [autosaveSuggestionDraft]);

  const handleSuggestionDraftChange = useCallback(
    (next: string) => {
      if (next === suggestionDraftRef.current) return;
      suggestionDraftRef.current = next;
      suggestionDraftChangedAtRef.current = Date.now();
      setSuggestionDraft(next);
      scheduleSuggestionAutosave();
    },
    [scheduleSuggestionAutosave],
  );

  useEffect(() => {
    if (!isSuggesting) return;
    const saveNow = () => {
      if (suggestionAutosaveRef.current.dirtySince === null) return;
      void flushSuggestionDraftRef.current({ keepMode: true, autosave: true });
    };
    const onVisibilityChange = () => {
      if (window.document.visibilityState === "hidden") saveNow();
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (
        suggestionAutosaveRef.current.dirtySince === null &&
        !suggestionFlushRef.current
      )
        return;
      saveNow();
      event.preventDefault();
    };
    window.addEventListener("blur", saveNow);
    window.addEventListener("pagehide", saveNow);
    window.addEventListener("beforeunload", onBeforeUnload);
    window.document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("blur", saveNow);
      window.removeEventListener("pagehide", saveNow);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.document.removeEventListener(
        "visibilitychange",
        onVisibilityChange,
      );
    };
  }, [isSuggesting]);

  useEffect(() => {
    const autosave = suggestionAutosaveRef.current;
    autosave.disposed = false;
    return () => {
      const unsaved = autosave.dirtySince !== null;
      const refused = refusedForOlderPageRef.current;
      refusedForOlderPageRef.current = null;
      clearSuggestionAutosave();
      autosave.disposed = true;
      if (refused) refused.refuse();
      else if (unsaved)
        void flushSuggestionDraftRef.current({
          keepMode: true,
          autosave: true,
        });
    };
  }, [clearSuggestionAutosave]);

  const startSuggestionDraft = useCallback(
    (
      nextDocument: Document,
      suggestion?: ResourceSuggestion,
      initialSelection?: VisualEditorSelectionSnapshot | null,
    ) => {
      if (!canStartSuggestionRef.current || isSuggesting) return false;
      try {
        suggestionMarkedSourceRanges(nextDocument.content);
      } catch (error) {
        if (!(error instanceof SuggestionFormattingMappingError)) throw error;
        toast.error(t("editor.suggestionFormattingBaselineUnsupported"));
        return false;
      }
      const existing = suggestion
        ? editableSuggestionDraft({
            suggestion,
            currentUserEmail: session?.email,
            canonicalContent: nextDocument.content,
            canonicalRevision: canonicalSuggestionRevision(
              nextDocument,
              suggestion,
            ),
          })
        : null;
      if (suggestion && !existing) return false;
      clearSuggestionAutosave();
      refusedForOlderPageRef.current = null;
      createdSuggestionOperationsRef.current.clear();
      suggestionAmendmentKeysRef.current.clear();
      setSuggestionAmendmentConflict(false);
      const initial =
        existing ??
        createDocumentSuggestionDraftSession({
          id: globalThis.crypto.randomUUID(),
          baseContent: nextDocument.content,
          baseRevision: canonicalSuggestionRevision(nextDocument),
          startedAt: new Date().toISOString(),
        });
      suggestionBaseRef.current = initial.session;
      setSuggestionDraft(initial.content);
      setSuggestionDraftUpdatedAt(nextDocument.updatedAt);
      setSuggestionInitialSelection(
        existing?.caret ?? initialSelection ?? null,
      );
      setEditingSuggestionId(existing?.session.existingSuggestion?.id ?? null);
      if (existing) setSelectedSuggestionId(null);
      setCreationCollaborationSelection(null);
      setIsSuggesting(true);
      return true;
    },
    [clearSuggestionAutosave, isSuggesting, session?.email, t],
  );

  const prepareSuggestionDraftDocument = useCallback(async () => {
    const content = localContentRef.current;
    const title = localTitleRef.current;
    const pending = pendingDocumentSaveRef.current;
    if (
      !pending &&
      content === document.content &&
      title === document.title &&
      title === lastSavedTitleRef.current.title
    )
      return document;
    if (pending) {
      clearTimeout(pending.timeout);
      pendingDocumentSaveRef.current = null;
      saveTimeoutRef.current = null;
    }
    try {
      const saved = await queueDocumentSave(title, content, {
        historySessionId: pending?.historySessionId,
        contentEditVersion: contentEditVersionRef.current,
      });
      if (
        !saved.contentPersisted ||
        localContentRef.current !== content ||
        localTitleRef.current !== title ||
        lastSavedTitleRef.current.title !== title
      ) {
        toast.error(t("editor.suggestionCreateFailed"));
        return null;
      }
      const refreshedDocument = await callAction(
        "get-document",
        {
          id: documentId,
          ...(databaseId ? { databaseId } : {}),
          ...(databaseDocumentId ? { databaseDocumentId } : {}),
        },
        { method: "GET" },
      );
      if (
        refreshedDocument.content !== content ||
        refreshedDocument.title !== title
      ) {
        toast.error(t("editor.toolbar.conflict"));
        return null;
      }
      patchDocumentCaches(queryClient, documentId, refreshedDocument);
      return refreshedDocument;
    } catch (error) {
      toast.error(t("editor.suggestionCreateFailed"), {
        description:
          error instanceof Error ? error.message : t("empty.genericError"),
      });
      return null;
    }
  }, [
    databaseDocumentId,
    databaseId,
    document,
    documentId,
    queryClient,
    queueDocumentSave,
    t,
  ]);

  const continueSuggestionModeFrom = useCallback(
    (
      nextDocument: Pick<Document, "content" | "revision" | "updatedAt">,
      options?: { keepOwnSuggestions?: boolean },
    ) => {
      const refused = refusedForOlderPageRef.current;
      refusedForOlderPageRef.current = null;
      const initial = createDocumentSuggestionDraftSession({
        id: globalThis.crypto.randomUUID(),
        baseContent: nextDocument.content,
        baseRevision: canonicalSuggestionRevision(nextDocument),
        startedAt: new Date().toISOString(),
      });
      const previous = suggestionBaseRef.current;
      const carried =
        options?.keepOwnSuggestions && previous
          ? carryOwnSuggestions({
              session: previous,
              draft: suggestionDraftRef.current,
              next: initial.session,
              entries: createdSuggestionOperationsRef.current,
              latest: (id) =>
                savedSuggestionsRef.current.find(
                  (suggestion) => suggestion.id === id,
                ),
              unsaved: refused !== null,
            })
          : null;
      if (refused && options?.keepOwnSuggestions && !carried) {
        refused.refuse();
        return;
      }
      clearSuggestionAutosave();
      createdSuggestionOperationsRef.current.clear();
      for (const [key, entry] of carried?.entries ?? [])
        createdSuggestionOperationsRef.current.set(key, entry);
      suggestionAmendmentKeysRef.current.clear();
      suggestionBaseRef.current = initial.session;
      setSuggestionDraft(carried?.content ?? initial.content);
      setSuggestionDraftUpdatedAt(nextDocument.updatedAt);
      setEditingSuggestionId(null);
      setSuggestionInitialSelection(null);
      setSuggestionAmendmentConflict(false);
      setCreationCollaborationSelection(null);
      setIsSuggesting(true);
      setSuggestionPersistenceRevision((revision) => revision + 1);
      if (refused && carried) scheduleSuggestionAutosave();
    },
    [clearSuggestionAutosave, scheduleSuggestionAutosave],
  );

  // Someone else's change moves the Page past the draft's start, and the
  // server refuses a suggestion against an older Page. The draft moves to the
  // new Page once everything typed here is saved and the typing has paused.
  // A failed save keeps its own alert, which offers to discard and move.
  useEffect(() => {
    if (
      !isSuggesting ||
      isSubmittingSuggestions ||
      suggestionDraftSaveFailed ||
      suggestionAmendmentConflict ||
      pendingSuggestionDecision ||
      pendingProposalDecision
    )
      return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const check = () => {
      timer = null;
      const session = suggestionBaseRef.current;
      const refused = refusedForOlderPageRef.current;
      const page = refused
        ? laterPage<Pick<Document, "content" | "revision" | "updatedAt">>(
            document,
            refused.page,
          )
        : document;
      const follow = suggestionPageFollow({
        session,
        page: {
          content: page.content,
          revision: canonicalSuggestionRevision(page),
          updatedAt: page.updatedAt,
        },
        draftUpdatedAt: suggestionDraftUpdatedAt,
        settled:
          (suggestionAutosaveRef.current.dirtySince === null ||
            refused !== null) &&
          !suggestionFlushRef.current &&
          !unresolvedProposalCreationRef.current &&
          !suggestionDecisionInFlightRef.current &&
          !proposalDecisionInFlightRef.current &&
          decisionRefreshInFlightRef.current === null,
        draftChangedAt: suggestionDraftChangedAtRef.current,
        now: Date.now(),
      });
      if (follow.kind === "wait") timer = setTimeout(check, follow.ms);
      else if (follow.kind === "stay" && refused) {
        refusedForOlderPageRef.current = null;
        const movedToSameText =
          session !== null && session.baseRevision !== refused.sentRevision;
        if (movedToSameText) scheduleSuggestionAutosave();
        else refused.refuse();
      } else if (follow.kind === "rebase" && session) {
        suggestionBaseRef.current = {
          ...session,
          baseRevision: follow.baseRevision,
        };
        if (refused) {
          refusedForOlderPageRef.current = null;
          scheduleSuggestionAutosave();
        }
      } else if (follow.kind === "restart") {
        // The editor reports typing to the draft on its next task, so a key
        // pressed just before this check hasn't arrived yet. Move only after
        // that report has had its turn and changed nothing.
        const changedAt = suggestionDraftChangedAtRef.current;
        timer = setTimeout(() => {
          timer = null;
          if (suggestionDraftChangedAtRef.current === changedAt)
            continueSuggestionModeFrom(page, { keepOwnSuggestions: true });
          else check();
        }, 0);
      }
    };
    check();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [
    continueSuggestionModeFrom,
    document,
    isSubmittingSuggestions,
    isSuggesting,
    pendingProposalDecision,
    pendingSuggestionDecision,
    scheduleSuggestionAutosave,
    suggestionAmendmentConflict,
    suggestionDraftSaveFailed,
    suggestionDraftUpdatedAt,
    suggestionPersistenceRevision,
  ]);

  // On a Page whose body is its live copy, someone else's typing reaches the
  // server through the live copy, whose writes send no refresh event, and the
  // suggesting editor isn't bound to it. The server saves the Page before it
  // passes the update on, so read the Page again when the live copy changes.
  useEffect(() => {
    if (!isSuggesting || !bodyWritesThroughLiveCopy || !ydoc) return;
    const filter = {
      ...documentQueryFilter(documentId),
      type: "active" as const,
    };
    return readPageOnLiveCopyChange({
      subscribe: (changed) => {
        ydoc.on("update", changed);
        return () => ydoc.off("update", changed);
      },
      read: () => queryClient.refetchQueries(filter, { cancelRefetch: false }),
      alreadyReading: () => queryClient.isFetching(filter) > 0,
    });
  }, [bodyWritesThroughLiveCopy, documentId, isSuggesting, queryClient, ydoc]);

  const refreshSuggestionDecisionDocument = useCallback(
    async (
      continueSuggesting: boolean,
      owner:
        | "single-accepted"
        | "single-other"
        | "proposal-accepted"
        | "proposal-other",
    ): Promise<
      | { status: "refreshed"; document: Document }
      | { status: "failed" | "superseded" | "in-flight" }
    > => {
      const decisionGeneration = suggestionDecisionGenerationRef.current;
      if (decisionRefreshInFlightRef.current === decisionGeneration)
        return { status: "in-flight" };
      decisionRefreshInFlightRef.current = decisionGeneration;
      setDecisionRefreshFailed(false);
      try {
        const refreshedDocument = await callAction(
          "get-document",
          {
            id: documentId,
            ...(databaseId ? { databaseId } : {}),
            ...(databaseDocumentId ? { databaseDocumentId } : {}),
          },
          { method: "GET" },
        );
        if (
          decisionGeneration !== suggestionDecisionGenerationRef.current ||
          documentId !== suggestionDecisionDocumentIdRef.current
        )
          return { status: "superseded" };
        patchDocumentCaches(queryClient, documentId, refreshedDocument);
        if (continueSuggesting) continueSuggestionModeFrom(refreshedDocument);
        if (
          (owner === "single-accepted" || owner === "proposal-accepted") &&
          continueSuggesting
        ) {
          const sync = await requestCollabSync();
          if (
            decisionGeneration !== suggestionDecisionGenerationRef.current ||
            documentId !== suggestionDecisionDocumentIdRef.current
          )
            return { status: "superseded" };
          if (sync.status === "failed") throw sync.error;
          if (sync.status === "unavailable")
            throw Object.assign(new Error(t("empty.genericError")), {
              cause: sync,
            });
        }
        if (owner === "single-accepted" || owner === "single-other") {
          setPendingSuggestionDecision((current) => {
            if (owner !== "single-accepted" || !current?.optimistic)
              return null;
            return { ...current, readbackContent: refreshedDocument.content };
          });
          if (owner === "single-other") {
            suggestionDecisionInFlightRef.current = false;
            activeSuggestionDecisionIdRef.current = null;
          }
        }
        return { status: "refreshed", document: refreshedDocument };
      } catch (error) {
        if (
          decisionGeneration !== suggestionDecisionGenerationRef.current ||
          documentId !== suggestionDecisionDocumentIdRef.current
        )
          return { status: "superseded" };
        setDecisionRefreshFailed(true);
        void queryClient.invalidateQueries(documentQueryFilter(documentId));
        toast.error(t("empty.genericError"), {
          description:
            error instanceof Error ? error.message : t("empty.genericError"),
        });
        return { status: "failed" };
      } finally {
        if (decisionRefreshInFlightRef.current === decisionGeneration)
          decisionRefreshInFlightRef.current = null;
      }
    },
    [
      continueSuggestionModeFrom,
      databaseDocumentId,
      databaseId,
      documentId,
      queryClient,
      requestCollabSync,
      t,
    ],
  );

  const handleAcceptedDecisionRendered = useCallback((suggestionId: string) => {
    if (activeSuggestionDecisionIdRef.current !== suggestionId) return;
    activeSuggestionDecisionIdRef.current = null;
    suggestionDecisionGenerationRef.current += 1;
    setDecisionReadbackDivergence((current) =>
      current?.suggestionId === suggestionId ? null : current,
    );
    setPendingSuggestionDecision((current) => {
      if (
        current?.suggestion.id !== suggestionId ||
        current.readbackContent === null
      )
        return current;
      suggestionDecisionInFlightRef.current = false;
      return null;
    });
  }, []);

  const handleProposalDecisionRendered = useCallback(
    (generation: number) => {
      if (
        generation !== suggestionDecisionGenerationRef.current ||
        pendingProposalDecision?.generation !== generation ||
        pendingProposalDecision.readbackContent === null
      )
        return;
      suggestionDecisionGenerationRef.current += 1;
      proposalDecisionInFlightRef.current = false;
      setProposalDecisionReadbackDivergence(null);
      setPendingProposalDecision(null);
    },
    [pendingProposalDecision],
  );

  const handleProposalDecisionReadbackOutdated = useCallback(
    (generation: number, actualContent: string) => {
      if (
        generation === suggestionDecisionGenerationRef.current &&
        pendingProposalDecision?.generation === generation
      )
        setProposalDecisionReadbackDivergence((previous) =>
          previous?.generation === generation &&
          previous.actualContent === actualContent
            ? previous
            : { generation, actualContent },
        );
    },
    [pendingProposalDecision],
  );

  const handleAcceptedDecisionReadbackOutdated = useCallback(
    (suggestionId: string, actualContent: string) => {
      const current = pendingSuggestionDecision;
      if (
        current?.suggestion.id !== suggestionId ||
        current.readbackContent === null
      )
        return;
      setDecisionReadbackDivergence((previous) =>
        previous?.suggestionId === suggestionId &&
        previous.actualContent === actualContent
          ? previous
          : { suggestionId, actualContent },
      );
    },
    [pendingSuggestionDecision],
  );

  useEffect(() => {
    const pending = pendingSuggestionDecision;
    if (
      !isSuggesting ||
      !collabEditorEnabled ||
      !ydoc ||
      pending?.decision !== "accepted" ||
      pending.readbackContent === null
    )
      return;
    const before = pending.suggestion.operations[0]?.before as
      | { markdown?: unknown }
      | undefined;
    if (typeof before?.markdown !== "string") {
      setDecisionRefreshFailed(true);
      return;
    }
    const suggestionId = pending.suggestion.id;
    return observeAcceptedCanonicalSettlement({
      ydoc,
      beforeContent: before.markdown,
      readbackContent: pending.readbackContent,
      onRendered: () => handleAcceptedDecisionRendered(suggestionId),
      onOutdated: (actual) =>
        handleAcceptedDecisionReadbackOutdated(suggestionId, actual),
      onError: () => setDecisionRefreshFailed(true),
    });
  }, [
    collabEditorEnabled,
    handleAcceptedDecisionReadbackOutdated,
    handleAcceptedDecisionRendered,
    isSuggesting,
    pendingSuggestionDecision,
    ydoc,
  ]);

  useEffect(() => {
    const pending = pendingProposalDecision;
    if (
      !isSuggesting ||
      !collabEditorEnabled ||
      !ydoc ||
      !pending?.accepted ||
      pending.readbackContent === null
    )
      return;
    return observeAcceptedCanonicalSettlement({
      ydoc,
      beforeContent: pending.beforeContent,
      readbackContent: pending.readbackContent,
      onRendered: () => handleProposalDecisionRendered(pending.generation),
      onOutdated: (actual) =>
        handleProposalDecisionReadbackOutdated(pending.generation, actual),
      onError: () => setDecisionRefreshFailed(true),
    });
  }, [
    collabEditorEnabled,
    handleProposalDecisionReadbackOutdated,
    handleProposalDecisionRendered,
    isSuggesting,
    pendingProposalDecision,
    ydoc,
  ]);

  useEffect(() => {
    if (
      !decisionReadbackDivergence ||
      pendingSuggestionDecision?.suggestion.id !==
        decisionReadbackDivergence.suggestionId ||
      pendingSuggestionDecision.readbackContent === null ||
      decisionRefreshFailed
    )
      return;
    const timer = window.setTimeout(() => {
      void refreshSuggestionDecisionDocument(
        pendingSuggestionDecision.continueSuggesting,
        "single-accepted",
      );
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [
    decisionReadbackDivergence,
    decisionRefreshFailed,
    pendingSuggestionDecision,
    refreshSuggestionDecisionDocument,
  ]);

  useEffect(() => {
    if (
      !proposalDecisionReadbackDivergence ||
      pendingProposalDecision?.generation !==
        proposalDecisionReadbackDivergence.generation ||
      pendingProposalDecision.readbackContent === null ||
      decisionRefreshFailed
    )
      return;
    const timer = window.setTimeout(() => {
      void refreshSuggestionDecisionDocument(
        pendingProposalDecision.continueSuggesting,
        pendingProposalDecision.accepted
          ? "proposal-accepted"
          : "proposal-other",
      ).then((recovered) => {
        if (
          recovered.status === "refreshed" &&
          pendingProposalDecision.generation ===
            suggestionDecisionGenerationRef.current &&
          documentId === suggestionDecisionDocumentIdRef.current
        )
          setPendingProposalDecision((current) =>
            current?.generation === pendingProposalDecision.generation
              ? { ...current, readbackContent: recovered.document.content }
              : current,
          );
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [
    decisionRefreshFailed,
    documentId,
    pendingProposalDecision,
    proposalDecisionReadbackDivergence,
    refreshSuggestionDecisionDocument,
  ]);

  const handleSuggestionModeChange = useCallback(
    async (next: boolean, { fromSelectionToolbar = false } = {}) => {
      if (next) {
        if (!canSuggest || startingSuggestionRef.current) return;
        const initialSelection = pageActionsSelectionRef.current;
        pageActionsSelectionRef.current = null;
        startingSuggestionRef.current = true;
        setIsStartingSuggestion(true);
        try {
          // A suggestion starts from the Page with every decision in it.
          await suggestionDecisionsSettled(documentId);
          if (document.databaseMembership) {
            try {
              await flushAllBlockFieldSaveControllersForDocument(documentId);
            } catch (error) {
              toast.error(t("editor.suggestionCreateFailed"), {
                description:
                  actionErrorMessage(error) ?? t("empty.genericError"),
              });
              restoreCapturedEditorSelection(
                editorSelectionControllerRef.current,
                initialSelection,
              );
              return;
            }
          }
          if (!canStartSuggestionRef.current) {
            restoreCapturedEditorSelection(
              editorSelectionControllerRef.current,
              initialSelection,
            );
            return;
          }
          const readyDocument = await prepareSuggestionDraftDocument();
          if (!readyDocument || !canStartSuggestionRef.current) {
            restoreCapturedEditorSelection(
              editorSelectionControllerRef.current,
              initialSelection,
            );
            return;
          }
          if (
            !shouldResumeSelectedSuggestionFromPageActions(
              initialSelection,
              fromSelectionToolbar,
            )
          ) {
            if (
              !startSuggestionDraft(readyDocument, undefined, initialSelection)
            ) {
              restoreCapturedEditorSelection(
                editorSelectionControllerRef.current,
                initialSelection,
              );
            }
            return;
          }
          const selected = savedSuggestions.find(
            (suggestion) => suggestion.id === selectedSuggestionId,
          );
          if (!selected || !startSuggestionDraft(readyDocument, selected)) {
            startSuggestionDraft(readyDocument);
          }
        } finally {
          setIsStartingSuggestion(false);
          startingSuggestionRef.current = false;
        }
        return;
      }
      // A tab's draft that couldn't be saved keeps the page suggesting.
      if (!(await flushFieldSuggestions())) return;
      await flushSuggestionDraft();
    },
    [
      canSuggest,
      document.databaseMembership,
      documentId,
      flushFieldSuggestions,
      flushSuggestionDraft,
      prepareSuggestionDraftDocument,
      savedSuggestions,
      selectedSuggestionId,
      startSuggestionDraft,
      t,
    ],
  );

  const resumeSuggestionMode = useCallback(
    () => handleSuggestionModeChange(true),
    [handleSuggestionModeChange],
  );
  useRememberedEditorMode({
    documentId,
    isSuggesting,
    // A fresh Page, and for editors a live body, so the resumed session never
    // bases on a stale copy.
    canResume: documentFresh && canSuggest && (!canEdit || editorCanEdit),
    resume: resumeSuggestionMode,
  });

  const handleSuggestEdit = useCallback(
    (selection: VisualEditorSelectionSnapshot | null) => {
      pageActionsSelectionRef.current = selection;
      void handleSuggestionModeChange(true, { fromSelectionToolbar: true });
    },
    [handleSuggestionModeChange],
  );

  const capturePageActionsSelection = useCallback(
    (includeRemembered = false) => {
      pageActionsSelectionRef.current =
        editorSelectionControllerRef.current?.captureSelection({
          includeRemembered,
        }) ?? null;
    },
    [],
  );

  const handleSelectionControllerChange = useCallback(
    (controller: VisualEditorSelectionController | null) => {
      editorSelectionControllerRef.current = controller;
    },
    [],
  );
  const suggestionPlacementsRef =
    useRef<VisualEditorSuggestionPlacements | null>(null);
  const handleSuggestionPlacementsChange = useCallback(
    (read: VisualEditorSuggestionPlacements | null) => {
      suggestionPlacementsRef.current = read;
    },
    [],
  );

  const preservePageActionsSelection = useCallback(() => {
    const snapshot = pageActionsSelectionRef.current;
    if (snapshot) {
      editorSelectionControllerRef.current?.preserveSelection(snapshot);
    }
  }, []);

  const restorePageActionsSelection = useCallback(() => {
    const snapshot = pageActionsSelectionRef.current;
    restoreCapturedEditorSelection(
      editorSelectionControllerRef.current,
      snapshot,
    );
  }, []);

  const handleSuggestionReplacementIntent = useCallback(
    (intent: {
      beforeText: string;
      startOffset: number;
      beforeMarkdown: string;
    }) => {
      const session = suggestionBaseRef.current;
      if (!session) return;
      if (
        previewSuggestionDraft(session, intent.beforeMarkdown, null).status !==
        "ready"
      )
        return;
      if (
        recordSuggestionReplacementIntent(
          session,
          intent,
          intent.beforeMarkdown,
        )
      ) {
        setSuggestionPersistenceRevision((revision) => revision + 1);
      }
    },
    [],
  );

  useEffect(() => {
    suggestionDecisionGenerationRef.current += 1;
    decisionRefreshInFlightRef.current = null;
    suggestionDecisionInFlightRef.current = false;
    proposalDecisionInFlightRef.current = false;
    activeSuggestionDecisionIdRef.current = null;
    setLocallyCreatedSuggestions([]);
    setEditingSuggestionId(null);
    setSuggestionInitialSelection(null);
    setSuggestionAmendmentConflict(false);
    unresolvedProposalCreationRef.current = null;
    setPendingSuggestionDecision(null);
    setPendingProposalDecision(null);
    setSuggestionPresentationTransitions({ documentId, entries: new Map() });
    setProposalDecisionReadbackDivergence(null);
    setDecisionRefreshFailed(false);
    setPreserveInlineReviewSpace(false);
  }, [documentId]);

  useEffect(() => {
    if (!isSuggesting) setPreserveInlineReviewSpace(false);
  }, [isSuggesting]);

  useEffect(() => {
    if (!isSuggesting) setSuggestionDraftSaveFailed(false);
  }, [isSuggesting]);

  const discardConflictedSuggestionDraft = useCallback(() => {
    if (canStartSuggestionRef.current) {
      continueSuggestionModeFrom(document);
      return;
    }
    clearSuggestionAutosave();
    setIsSuggesting(false);
    setSuggestionDraft(document.content);
    suggestionBaseRef.current = null;
    setEditingSuggestionId(null);
    setSuggestionInitialSelection(null);
    createdSuggestionOperationsRef.current.clear();
    suggestionAmendmentKeysRef.current.clear();
    setSuggestionAmendmentConflict(false);
  }, [clearSuggestionAutosave, continueSuggestionModeFrom, document]);

  const suggestionDraftPreview = useMemo(() => {
    const draftSession = suggestionBaseRef.current;
    return isSuggesting && draftSession
      ? previewSuggestionDraft(
          draftSession,
          suggestionDraft,
          session?.email ?? null,
        )
      : { status: "ready" as const, suggestions: [] as DraftSuggestion[] };
  }, [
    isSuggesting,
    session?.email,
    suggestionDraft,
    suggestionPersistenceRevision,
  ]);
  const sessionDraftSuggestions = previewDraftSuggestions(
    suggestionDraftPreview,
  );
  const draftSuggestions = useMemo(() => {
    if (suggestionBaseRef.current?.existingSuggestion) return [];
    return unpersistedDraftSuggestions(
      sessionDraftSuggestions,
      createdSuggestionOperationsRef.current,
    );
  }, [sessionDraftSuggestions, suggestionPersistenceRevision]);
  const sessionSuggestionVisuals = useMemo(
    () =>
      suggestionSessionVisuals(
        sessionDraftSuggestions,
        createdSuggestionOperationsRef.current,
      ),
    [sessionDraftSuggestions, suggestionPersistenceRevision],
  );

  const displaySavedSuggestions = useMemo(() => {
    const withdrawn = withdrawnSessionSuggestionIds(
      sessionDraftSuggestions,
      createdSuggestionOperationsRef.current,
    );
    return visibleSavedSuggestionsDuringDraftMaterialization(
      presentedSuggestions,
      draftSuggestions,
      isSubmittingSuggestions,
      new Set(
        [...createdSuggestionOperationsRef.current.values()].map(
          (entry) => entry.suggestion.id,
        ),
      ),
    ).filter((suggestion) => !withdrawn.has(suggestion.id));
  }, [
    presentedSuggestions,
    draftSuggestions,
    isSubmittingSuggestions,
    sessionDraftSuggestions,
    suggestionPersistenceRevision,
  ]);

  const suggestionMarkdown =
    pendingSuggestionDecisionContent ??
    (isSuggesting ? suggestionDraft : document.content);
  const suggestionMarkdownRef = useRef(suggestionMarkdown);
  useLayoutEffect(() => {
    suggestionMarkdownRef.current = suggestionMarkdown;
  }, [suggestionMarkdown]);
  const visualSuggestions = useMemo<VisualEditorSuggestion[]>(() => {
    const currentMarkdown = suggestionMarkdown;
    const observedTransition =
      observedSuggestionDecisionTransition(
        pendingSuggestionDecision,
        pendingProposalDecision,
      ) ?? queuedDecisionTransition(queuedDecisions);
    const showsDecidedPage = pendingSuggestionDecisionContent !== null;
    const ordinaryPresentations = documentEditorSuggestionPresentations({
      savedSuggestions: showsDecidedPage
        ? sessionEditsDrawnAsSaved(
            displaySavedSuggestions,
            sessionSuggestionVisuals,
            decidingSuggestionIds,
          )
        : displaySavedSuggestions,
      drafts: showsDecidedPage ? [] : sessionSuggestionVisuals,
      currentMarkdown,
      editingSuggestionId: showsDecidedPage ? null : editingSuggestionId,
      pendingSuggestionId: pendingSuggestionDecision?.suggestion.id ?? null,
      transitions: renderedSuggestionTransitions,
      observedTransition,
    });
    let acceptedPresentations: VisualEditorSuggestion[] = [];
    if (
      pendingSuggestionDecision?.decision === "accepted" &&
      pendingSuggestionDecision.optimistic
    ) {
      const operation = pendingSuggestionDecision.suggestion.operations[0];
      const before = operation?.before as { markdown?: unknown } | undefined;
      if (typeof before?.markdown === "string") {
        acceptedPresentations = suggestionPresentations(
          { ...pendingSuggestionDecision.suggestion, status: "pending" },
          before.markdown,
        ).map((presentation) => ({
          ...presentation,
          presentation: canProjectAcceptedSuggestion(presentation)
            ? "settling"
            : "canonical",
          settlementReadbackContent: pendingSuggestionDecision.readbackContent,
        }));
      }
    }
    const presentations = replaceAcceptedSuggestionPresentations(
      reopenedSuggestionPresentations(
        ordinaryPresentations,
        displaySavedSuggestions.filter(
          (suggestion) => suggestion.id !== editingSuggestionId,
        ),
        reopenedSuggestions,
        currentMarkdown,
      ),
      [
        ...acceptedPresentations,
        ...queuedAcceptedPresentations(queuedDecisions),
      ],
    );
    return withReviewUnits(
      proposalDecisionPresentations(presentations, pendingProposalDecision),
      displaySavedSuggestions,
    );
  }, [
    decidingSuggestionIds,
    editingSuggestionId,
    pendingSuggestionDecision,
    pendingProposalDecision,
    pendingSuggestionDecisionContent,
    displaySavedSuggestions,
    queuedDecisions,
    sessionSuggestionVisuals,
    documentId,
    renderedSuggestionTransitions,
    reopenedSuggestions,
    suggestionMarkdown,
  ]);
  const reopenedAwaitingHighlight = useMemo(
    () =>
      reopenedSuggestionsAwaitingHighlight(
        reopenedSuggestions,
        anchoredSuggestionIds,
      ),
    [anchoredSuggestionIds, reopenedSuggestions],
  );
  const sidebarSuggestions = useMemo(() => {
    const shown = suggestionsAsAcceptedUntilDrawn(
      displaySavedSuggestions,
      reopenedAwaitingHighlight,
    );
    if (sessionSuggestionVisuals.length === 0) return shown;
    const editing = new Map(
      sessionSuggestionVisuals.map((visual) => [visual.id, visual.operations]),
    );
    return shown.map((suggestion) => {
      const operations = editing.get(suggestion.id);
      return operations ? { ...suggestion, operations } : suggestion;
    });
  }, [
    displaySavedSuggestions,
    reopenedAwaitingHighlight,
    sessionSuggestionVisuals,
  ]);

  useEffect(() => {
    void setClientAppState(
      "content-suggestion-mode",
      {
        documentId,
        suggesting: isSuggesting,
        draftChanged:
          isSuggesting &&
          suggestionBaseRef.current !== null &&
          suggestionDraftHasChanges(suggestionBaseRef.current, suggestionDraft),
        pendingCount: presentedSuggestions.filter(
          (suggestion) => suggestion.status === "pending",
        ).length,
      },
      { requestSource: "content-editor" },
    ).catch(() => {
      // Suggesting remains usable when best-effort agent context sync fails.
    });
  }, [
    document.content,
    documentId,
    isSuggesting,
    suggestionDraft,
    presentedSuggestions,
  ]);

  const handleContentSaveNow = useCallback(
    async (
      recovery: ReconcileRecoveryDraft,
      reconcileBase?: ReconcileSaveBase,
      telemetryOrigin?: "recovery",
    ): Promise<DocumentSaveResult> => {
      if (!editorCanEdit) return { contentPersisted: false };
      contentEditVersionRef.current += 1;
      editorEditGenerationRef.current += 1;
      // A draft saved against a reviewed body was written over that body:
      // keeping it is the choice, so the server isn't asked to merge it with
      // what the draft replaces.
      const authoredBase = reconcileBase
        ? { revision: reconcileBase.revision, content: reconcileBase.content }
        : authoredContentBase();
      authoredContentIntentRef.current = {
        editGeneration: editorEditGenerationRef.current,
        baseRevision: authoredBase.revision,
        baseContent: authoredBase.content,
        candidateContent: recovery.localDraft,
      };
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
        pendingDocumentSaveRef.current = null;
      }
      localTitleRef.current = recovery.localTitle;
      localContentRef.current = recovery.localDraft;
      setLocalTitle(recovery.localTitle);
      setLocalContent(recovery.localDraft);
      const contentBase = reconcileBase
        ? {
            content: reconcileBase.content,
            updatedAt: reconcileBase.updatedAt,
            revision: reconcileBase.revision,
          }
        : { ...lastSavedContentRef.current };
      const saveAttemptId = crypto.randomUUID();
      journalCurrentDraft(
        recovery.localTitle,
        recovery.localDraft,
        editorEditGenerationRef.current,
        {
          saveAttemptId,
          contentBase,
          titleBase: reconcileBase?.title ?? lastSavedTitleRef.current.title,
        },
      );
      const result = await queueDocumentSave(
        recovery.localTitle,
        recovery.localDraft,
        {
          contentBase,
          titleBase: reconcileBase?.title,
          saveAttemptId,
          telemetryOrigin,
        },
      );
      return result;
    },
    [
      authoredContentBase,
      editorCanEdit,
      journalCurrentDraft,
      queueDocumentSave,
    ],
  );
  reconcileSaveRef.current = async (draft, base) =>
    reconcileSaveOutcome(await handleContentSaveNow(draft, base, "recovery"));
  reconcileRetainRef.current = ({ localTitle, localDraft }) =>
    queueRecoveryDraftRetention(
      localTitle,
      localDraft,
      reconcileRecoveryStateRef.current?.reason === "conflict"
        ? "conflict"
        : null,
      editorSessionIdRef.current!,
      editorEditGenerationRef.current,
    );
  reportReconcileRef.current = reportReconcile;

  const queueEditorContentSave = useCallback(
    (newContent: string) => {
      contentEditVersionRef.current += 1;
      editorEditGenerationRef.current += 1;
      const authoredBase = authoredContentBase();
      const priorAccepted = lastAcceptedAuthoredIntentRef.current;
      const matchingPrior =
        authoredBase.revision &&
        priorAccepted &&
        priorAccepted.baseRevision === authoredBase.revision &&
        priorAccepted.editGeneration < editorEditGenerationRef.current
          ? priorAccepted
          : null;
      authoredContentIntentRef.current = {
        editGeneration: editorEditGenerationRef.current,
        baseRevision: authoredBase.revision,
        baseContent: authoredBase.content,
        candidateContent: newContent,
        ...(matchingPrior
          ? {
              priorCandidateContent: matchingPrior.candidateContent,
              priorEditGeneration: matchingPrior.editGeneration,
            }
          : {}),
      };
      localContentRef.current = newContent;
      publishEditorSaveStateRef.current();
      if (bodyWritesThroughLiveCopyRef.current) {
        // The live copy carries this page's body to the server.
        setLocalContent(newContent);
        return;
      }
      journalCurrentDraft(
        localTitleRef.current,
        newContent,
        editorEditGenerationRef.current,
      );
      setLocalContent(newContent);
      if (updateReconcileDraft(newContent)) {
        retainActiveRecoveryDraft({
          localTitle: localTitleRef.current,
          localDraft: newContent,
        });
        return;
      }
      debouncedSave(localTitleRef.current, newContent);
    },
    [
      authoredContentBase,
      debouncedSave,
      journalCurrentDraft,
      retainActiveRecoveryDraft,
      updateReconcileDraft,
    ],
  );

  const handleContentChange = useCallback(
    (newContent: string) => {
      if (!editorCanEdit) return;
      const previousLive = liveMarkdownRef.current;
      liveMarkdownRef.current = newContent;
      authoredContentBaseRef.current.edited(newContent);
      if (
        newContent !== localContentRef.current &&
        localEditOriginRef.current === null &&
        peerObservedBaseRef.current !== null &&
        previousLive !== null &&
        peerObservedBaseRef.current !== lastSavedContentRef.current.content
      ) {
        localEditOriginRef.current = previousLive;
      }
      if (newContent === localContentRef.current) return;
      queueEditorContentSave(newContent);
    },
    [editorCanEdit, queueEditorContentSave],
  );

  const saveLiveContent = (live: string) => {
    authoredContentBaseRef.current.edited(live);
    queueEditorContentSave(live);
  };
  saveLiveContentRef.current = saveLiveContent;

  // Each collaborator saves the text it held when its own save fired, and the
  // server keeps only one of two overlapping saves. Once the editors have
  // converged, one of them saves what the document holds now so SQL, and
  // whoever reads it, matches what every open editor shows.
  const saveConvergedRemoteContent = () => {
    remoteSaveTimerRef.current = null;
    const live = liveMarkdownRef.current;
    if (
      bodyWritesThroughLiveCopyRef.current ||
      live === null ||
      !canEditRef.current ||
      reconcileRecoveryStateRef.current ||
      !isReconcileLeadClient(
        collabAwarenessRef.current,
        collabClientIdRef.current,
      )
    ) {
      return;
    }
    if (saveTimeoutRef.current || activeContentSavesRef.current > 0) {
      remoteSaveTimerRef.current = setTimeout(
        saveConvergedRemoteContent,
        REMOTE_SAVE_SETTLE_MS,
      );
      return;
    }
    if (
      !convergedContentNeedsSave({
        live,
        saved: lastSavedContentRef.current.content,
        attempted: convergedSaveAttemptRef.current,
      })
    ) {
      return;
    }
    void (async () => {
      try {
        const freshDoc = await callAction<Document | undefined>(
          "get-document",
          { id: documentId },
          { method: "GET" },
        );
        if (!editorSessionActiveRef.current) return;
        if (liveMarkdownRef.current !== live) return;
        if (saveTimeoutRef.current || activeContentSavesRef.current > 0) return;
        if (freshDoc && "content" in freshDoc) {
          if (freshDoc.content === live) {
            if (freshDoc.revision) {
              lastSavedContentRef.current = {
                content: freshDoc.content,
                updatedAt:
                  freshDoc.updatedAt || lastSavedContentRef.current.updatedAt,
                revision: freshDoc.revision,
              };
              authoredContentBaseRef.current.merged(freshDoc.revision);
            }
            peerObservedBaseRef.current = null;
            return;
          }
          if (
            freshDoc.revision &&
            freshDoc.revision !== lastSavedContentRef.current.revision
          ) {
            // A peer or agent just saved a newer revision to SQL. Adopt it
            // without calling merged() so an unseen agent edit stays protected
            // in the authored base while Yjs and SQL finish converging.
            const previousSaved = lastSavedContentRef.current;
            lastSavedContentRef.current = {
              content: freshDoc.content,
              updatedAt: freshDoc.updatedAt || previousSaved.updatedAt,
              revision: freshDoc.revision,
            };
            authoredContentBaseRef.current.adopted(freshDoc, previousSaved);
            remoteSaveTimerRef.current = setTimeout(
              () => saveConvergedRemoteContentRef.current(),
              REMOTE_SAVE_SETTLE_MS,
            );
            return;
          }
        }
        convergedSaveAttemptRef.current = live;
        saveLiveContent(live);
      } catch {
        // Network error — keep existing retry / next poll path.
      }
    })();
  };
  const saveConvergedRemoteContentRef = useRef(saveConvergedRemoteContent);
  saveConvergedRemoteContentRef.current = saveConvergedRemoteContent;
  // The server stopped writing this page's body from its live copy, so the
  // stored body lacks this tab's latest edits: save them the legacy way.
  leaveLiveCopyRef.current = () => {
    const live = liveMarkdownRef.current;
    if (live === null || !canEditRef.current) return;
    saveLiveContent(live);
  };
  useEffect(
    () => () => {
      if (remoteSaveTimerRef.current) clearTimeout(remoteSaveTimerRef.current);
    },
    [],
  );

  const isEditorClean = useCallback(
    (liveMarkdown: string) => {
      // No scope means the journal cannot be read, which is never clean.
      const scope = journalScope();
      let journalContents: string[] | null = null;
      if (scope) {
        try {
          const { writerId: _writerId, ...documentScope } = scope;
          journalContents = listPageDraftJournal(documentScope)
            .filter((entry) => entry.recoveryStatus !== "retained_in_history")
            .map((entry) => entry.snapshot.content);
        } catch {
          journalContents = null;
        }
      }
      return isEditorContentClean({
        liveMarkdown,
        normalize: canonicalizeNfm,
        saveQueued: saveTimeoutRef.current !== null,
        saveInFlight: activeContentSavesRef.current > 0,
        recoveryPending: reconcileRecoveryStateRef.current !== null,
        journalContents,
        suggesting: isSuggesting,
      });
    },
    [isSuggesting, journalScope],
  );

  const handleRemoteSnapshotChange = useCallback(
    (content: string) => {
      const previousLive = liveMarkdownRef.current;
      liveMarkdownRef.current = content;
      if (content !== lastSavedContentRef.current.content) {
        if (localEditOriginRef.current === null) {
          peerObservedBaseRef.current = content;
        } else if (previousLive !== null && previousLive !== content) {
          const shifted = mergeDocumentBodyIntents({
            authoredBaseContent: previousLive,
            authoredCandidateContent: content,
            currentContent: localEditOriginRef.current,
            currentRevision: 1,
            incoming: {
              writerId: "peer:yjs",
              operationId: "peer:yjs:1",
              authoredBaseRevision: 0,
              generation: 1,
            },
            priorIntents: [
              {
                writerId: "local:pending",
                operationId: "local:pending:1",
                authoredBaseRevision: 0,
                committedRevision: 1,
                affectedBlockIndexes: changedBlocksBetween(
                  previousLive,
                  localEditOriginRef.current,
                ),
                canonicalChanged: true,
              },
            ],
          });
          if (shifted.status === "resolved" && !shifted.displaced) {
            localEditOriginRef.current = shifted.content;
          }
        }
      } else if (localEditOriginRef.current === null) {
        peerObservedBaseRef.current = null;
      }
      // A page opened from this browser's saved copy catching up with the
      // server is no one's change; whoever typed what it brings saves it.
      if (!collabFromLocalCopyRef.current) {
        if (remoteSaveTimerRef.current)
          clearTimeout(remoteSaveTimerRef.current);
        remoteSaveTimerRef.current = setTimeout(
          () => saveConvergedRemoteContentRef.current(),
          REMOTE_SAVE_SETTLE_MS,
        );
      }
      authoredContentBaseRef.current.observed(
        content,
        lastSavedContentRef.current,
      );
      if (content === localContentRef.current) return;
      contentObservationEpochRef.current += 1;
      localContentRef.current = content;
      publishEditorSaveStateRef.current();
      setLocalContent(content);
      if (
        !isSuggesting &&
        contentEditVersionRef.current > confirmedContentEditVersionRef.current
      ) {
        journalCurrentDraft(
          localTitleRef.current,
          content,
          editorEditGenerationRef.current,
        );
        // The pending authored attempt owns persistence. A peer observation
        // must not submit its generation again with a different attempt ID.
      }
    },
    [isSuggesting, journalCurrentDraft],
  );

  const handleImmediateContentChange = useCallback(
    async (newContent: string): Promise<EditorDraftSaveResult> => {
      if (!editorCanEdit) return "failed";
      if (reconcileRecoveryStateRef.current) {
        handleContentChange(newContent);
        return "retained";
      }
      if (
        (newContent === localContentRef.current ||
          bodyMatchesSaved(newContent)) &&
        !readEditorSaveState().unsavedEdits
      )
        return "unchanged";
      authoredContentBaseRef.current.edited(newContent);
      return (
        await handleContentSaveNow({
          localTitle: localTitleRef.current,
          localDraft: newContent,
        })
      ).contentPersisted
        ? "persisted"
        : "failed";
    },
    [
      bodyMatchesSaved,
      editorCanEdit,
      handleContentChange,
      handleContentSaveNow,
      readEditorSaveState,
    ],
  );

  const handleBaseAwareReconcile = useCallback(
    (result: {
      status: "merged" | "conflict" | "failed";
      content: string;
      serverContent: string;
      serverRevision: string;
    }) => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
        pendingDocumentSaveRef.current = null;
      }
      localContentRef.current = result.content;
      setLocalContent(result.content);
      if (result.status === "merged") {
        const order = compareBodyRevisionTokens(
          result.serverRevision,
          lastSavedContentRef.current.revision,
        );
        if (order === null || order >= 0) {
          lastSavedContentRef.current = {
            content: result.serverContent,
            updatedAt:
              documentContentRef.current === result.serverContent
                ? (documentUpdatedAtRef.current ??
                  lastSavedContentRef.current.updatedAt)
                : lastSavedContentRef.current.updatedAt,
            revision: result.serverRevision,
          };
        }
        authoredContentBaseRef.current.merged(result.serverRevision);
        authoredContentBaseRef.current.observed(
          result.content,
          lastSavedContentRef.current,
        );
        peerObservedBaseRef.current = null;
        localEditOriginRef.current = null;
        if (documentContentRef.current === result.serverContent) {
          void resolveReconcileAutomatically(
            {
              localTitle: localTitleRef.current,
              localDraft: result.content,
            },
            {
              title: documentTitleRef.current,
              content: result.serverContent,
              updatedAt: documentUpdatedAtRef.current,
              revision: result.serverRevision,
            },
          );
        } else {
          reportReconcile("failed", result.content);
          retainActiveRecoveryDraft({
            localTitle: localTitleRef.current,
            localDraft: result.content,
          });
        }
        return;
      }
      reportReconcile(result.status, result.content);
      retainActiveRecoveryDraft({
        localTitle: localTitleRef.current,
        localDraft: result.content,
      });
    },
    [reportReconcile, resolveReconcileAutomatically, retainActiveRecoveryDraft],
  );

  const handleResolveReconcile = useCallback(
    async (base: ReconcileSaveBase) => {
      const saved = await resolveReconcile(base);
      if (saved)
        requestAnimationFrame(() => {
          visibleBlockFieldEditor(documentLayoutRef.current)?.focus({
            preventScroll: true,
          });
        });
      return saved;
    },
    [resolveReconcile],
  );

  const resolveLiveRecoveryDraft = useCallback(
    async (
      choice: "use_saved" | "save_separately",
      base: ReconcileSaveBase,
    ) => {
      let resolvedUrlPath: string | undefined;
      const resolved = await resolveReconcileChoice(
        base,
        async (recovery, reviewedBase) => {
          await queueRecoveryDraftRetention(
            recovery.localTitle,
            recovery.localDraft,
            documentReconcileConflict?.reason === "conflict"
              ? "conflict"
              : null,
            editorSessionIdRef.current!,
            editorEditGenerationRef.current,
          );
          const draft = recoveryDraftRef.current;
          if (!draft || !reviewedBase.updatedAt) return false;
          const result = await resolvePreviewDocumentDraft.mutateAsync({
            choice,
            documentId,
            expectedDraftVersion: draft.version,
            expectedDraftTitle: draft.title,
            expectedDraftContent: draft.content,
            expectedDocumentUpdatedAt: reviewedBase.updatedAt,
          });
          if (result.status === "document_conflict") {
            await queryClient.refetchQueries(documentQueryFilter(documentId));
            return false;
          }
          if (
            recoveryDraftRef.current?.version === draft.version &&
            recoveryDraftRef.current.title === draft.title &&
            recoveryDraftRef.current.content === draft.content
          ) {
            recoveryDraftRef.current = null;
          }
          resolvedUrlPath = result.urlPath;
          return true;
        },
      );
      if (!resolved) return false;
      if (choice === "save_separately" && resolvedUrlPath) {
        toast.success(t("editor.previewDraftSavedSeparately"));
        void navigate(resolvedUrlPath);
        return true;
      }
      if (choice === "use_saved") {
        localTitleRef.current = base.title ?? document.title;
        localContentRef.current = base.content;
        setLocalTitle(base.title ?? document.title);
        setLocalContent(base.content);
        await queryClient.refetchQueries(documentQueryFilter(documentId));
        toast.success(t("editor.previewDraftSavedToHistory"));
      }
      return true;
    },
    [
      documentId,
      documentReconcileConflict?.reason,
      navigate,
      queryClient,
      resolveReconcileChoice,
      resolvePreviewDocumentDraft,
      queueRecoveryDraftRetention,
      t,
    ],
  );

  const copyLiveRecoveryDraft = useCallback(async () => {
    const copied = await writeClipboardText(localContentRef.current);
    if (copied) toast.success(t("editor.unsavedTextCopied"));
    else toast.error(t("editor.toolbar.clipboardAccessUnavailable"));
  }, [t]);

  const focusEditorAfterRecoveryReview = useCallback(() => {
    requestAnimationFrame(() => {
      visibleBlockFieldEditor(documentLayoutRef.current)?.focus({
        preventScroll: true,
      });
    });
  }, []);

  const useDiskVersion = useCallback(() => {
    if (!localSourceConflict) return;
    const next = localSourceConflict.diskDocument;
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
      pendingDocumentSaveRef.current = null;
    }
    pendingLocalSourceRef.current = null;
    setLocalSourceText(null);
    localSourceRevisionRef.current = localSourceConflict.diskRevision;
    localTitleRef.current = next.title;
    localContentRef.current = next.content;
    setLocalTitle(next.title);
    setLocalContent(next.content);
    setLocalContentUpdatedAt(next.updatedAt ?? new Date().toISOString());
    lastSavedTitleRef.current = {
      title: next.title,
      updatedAt: next.updatedAt ?? null,
    };
    lastSavedContentRef.current = {
      content: next.content,
      updatedAt: next.updatedAt ?? null,
    };
    setLocalFileSyncRevision((revision) => revision + 1);
    setLocalSourceConflict(null);
  }, [localSourceConflict]);

  const {
    pendingComment,
    setPendingComment,
    changePendingComment,
    completePendingComment,
    prefillPendingComment,
  } = usePendingCommentDraft(documentId);
  // The page shows Properties only in a Collection's peek. Elsewhere a new
  // Comment on one is written, and waits, under its row in Info, so the
  // page's margin and Discussion leave it out.
  const propertiesOnPage =
    host === "preview" && !!document.databaseMembership && !isLocalFileDocument;
  const pagePendingComment =
    pendingComment?.property && !propertiesOnPage ? null : pendingComment;
  const hasPendingComment = !!pendingComment;
  const pendingPropertyId = pendingComment?.property?.propertyId;
  const pendingWritten =
    !!pendingComment &&
    (pendingComment.submitting ||
      !!pendingComment.text.trim() ||
      pendingComment.mentions.length > 0 ||
      !!pendingComment.aiDraft);
  const [hoveredThreadId, setHoveredThreadId] = useState<string | null>(null);
  // The Property whose threads, or new Comment, Info shows under its row.
  const [infoPropertyId, setInfoPropertyId] = useState<string | null>(null);
  // A new Comment with words in it, asked back: under its Property in Info,
  // where a folded line holding it opens, or beside the Page's text. It then
  // comes into view with the caret in it.
  const [pendingReveal, setPendingReveal] = useState<{
    propertyId: string | null;
    key: number;
  } | null>(null);
  const pagePanelRef = useRef<HTMLElement>(null);
  const pagePanelSpacerRef = useRef<HTMLDivElement>(null);
  const pagePanelHeadingRef = useRef<HTMLHeadingElement>(null);
  const agentSlotRef = useRef<HTMLDivElement>(null);
  const agentHeadSlotRef = useRef<HTMLDivElement>(null);
  // The panel head's tool slot; Discussion portals its controls there.
  const [pagePanelHeadTools, setPagePanelHeadTools] =
    useState<HTMLDivElement | null>(null);
  const pagePanelOpenRef = useRef(false);
  const pagePanelLastTabRef = useRef<DocumentPagePanelTab | null>(null);
  const pagePanelReturnFocusRef = useRef<HTMLElement | null>(null);
  const pagePanelFocusInsideRef = useRef<boolean | "heading">(false);
  // A row preview's panel sits in the same document as its collection's.
  const pagePanelId = host === "page" ? undefined : "document-row-panel";
  const pagePanelComposerRef = useRef<TiptapComposerHandle>(null);
  const pagePanelEscapeRef = useRef(false);
  const commentsHistoryTriggerRef = useRef<HTMLButtonElement>(null);
  const utilityPanelFocusFallbackRef = useRef<HTMLButtonElement>(null);
  const activeThreadId = hoveredThreadId ?? selectedThreadId;
  const replyDrafts = useCommentReplyDrafts(documentId, session?.email);
  const [pendingCommentTargetValid, setPendingCommentTargetValid] =
    useState(true);
  const pendingCommentTargetId = pendingComment?.id ?? null;
  // A comment on a Property, a whole block, or a Clip has no text to keep
  // selected.
  const pendingCommentQuotedText =
    pendingComment?.property || pendingComment?.block || pendingComment?.clip
      ? null
      : (pendingComment?.quotedText ?? null);
  useLayoutEffect(() => {
    if (!pendingCommentTargetId || pendingCommentQuotedText === null) {
      setPendingCommentTargetValid(true);
      return;
    }
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) {
      setPendingCommentTargetValid(false);
      return;
    }

    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const marked = scrollContainer.querySelectorAll(
          ".comment-highlight--pending",
        );
        setPendingCommentTargetValid(
          pendingCommentTargetMatches(marked, pendingCommentQuotedText),
        );
      });
    };
    setPendingCommentTargetValid(false);
    update();
    const observer = new MutationObserver(update);
    observer.observe(scrollContainer, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [pendingCommentTargetId, pendingCommentQuotedText]);
  const [focusSuggestionId, setFocusSuggestionId] = useState<string | null>(
    null,
  );
  const [focusPageComposer, setFocusPageComposer] = useState(false);
  const appliedSuggestionLinkRef = useRef<string | null>(null);
  const {
    data: threads,
    isLoading: commentsLoading,
    isFetching: commentsFetching,
    isError: commentsError,
    refetch: refetchComments,
  } = useComments(
    !isLocalFileDocument && !mcpDirectoryWidgetReadOnly ? documentId : null,
    session?.email,
  );
  // The Clips placed in the page show their own comments, saved in Clips,
  // in the margin beside the page's.
  const clipCommentSources = useClipCommentSources(documentId);
  const clipThreads = useMemo(
    () =>
      isLocalFileDocument || mcpDirectoryWidgetReadOnly
        ? []
        : clipCommentThreads(documentId, clipCommentSources, session?.email),
    [
      clipCommentSources,
      documentId,
      isLocalFileDocument,
      mcpDirectoryWidgetReadOnly,
      session?.email,
    ],
  );
  // Every open thread counts, whatever it points at, as on the Collection row.
  const openCommentCount = useMemo(
    () => (threads ?? []).filter((thread) => !thread.resolved).length,
    [threads],
  );
  const commentAi = useCommentAiRequests(documentId, {
    enabled: !isLocalFileDocument && canComment,
  });
  // A request finishes on its own poll, before the reply or receipt it wrote
  // is in this Page's comments, and the notice that would read them again
  // can come late or not at all. Read them again then. Both reads follow the
  // server's statuses, since a local error can show a run that went on to
  // finish as needing review.
  const missingRequestCommentIds = useMemo(
    () => missingCommentAiReplyIds(commentAi.serverRequests, threads),
    [commentAi.serverRequests, threads],
  );
  useEffect(() => {
    if (missingRequestCommentIds) void refetchComments();
  }, [missingRequestCommentIds, refetchComments]);
  // So can the notice for a change AI made to the page, so read the page
  // again when a run seen here finishes with one.
  const commentAiStatusesRef = useRef(
    new Map<string, CommentAiRequest["status"]>(),
  );
  useEffect(() => {
    if (
      noteCommentAiPageChanges(
        commentAiStatusesRef.current,
        commentAi.serverRequests,
      )
    )
      void queryClient.invalidateQueries(documentQueryFilter(documentId));
  }, [commentAi.serverRequests, documentId, queryClient]);
  // A request turns suggested on its own poll, often before the suggestion it
  // names is in this Page's list. Read the list again then; until that read
  // lands, its thread holds a placeholder rather than an empty status.
  const missingRequestSuggestionIds = useMemo(() => {
    const loaded = new Set(
      (suggestionsQuery.data?.suggestions ?? []).map((item) => item.id),
    );
    return commentAi.requests
      .flatMap((request) =>
        request.status === "suggested" && request.result?.suggestionId
          ? [request.result.suggestionId]
          : [],
      )
      .filter((id) => !loaded.has(id))
      .sort()
      .join(" ");
  }, [commentAi.requests, suggestionsQuery.data?.suggestions]);
  // A read that failed says nothing about whether the suggestion exists, so
  // its thread offers a retry instead of dropping the placeholder.
  const [suggestionReads, setSuggestionReads] = useState<
    ReadonlyMap<string, "read" | "failed">
  >(() => new Map());
  const [suggestionReadAttempt, setSuggestionReadAttempt] = useState(0);
  const refetchSuggestions = suggestionsQuery.refetch;
  useEffect(() => {
    if (!missingRequestSuggestionIds) return;
    let current = true;
    const settle = (outcome: "read" | "failed") => {
      if (!current) return;
      setSuggestionReads(
        (reads) =>
          new Map([
            ...reads,
            ...missingRequestSuggestionIds
              .split(" ")
              .map((id) => [id, outcome] as const),
          ]),
      );
    };
    refetchSuggestions().then(
      (result) => settle(result.isError ? "failed" : "read"),
      () => settle("failed"),
    );
    return () => {
      current = false;
    };
  }, [missingRequestSuggestionIds, refetchSuggestions, suggestionReadAttempt]);
  const awaitedSuggestionIds = useMemo(
    () =>
      new Set(
        missingRequestSuggestionIds
          .split(" ")
          .filter((id) => id && suggestionReads.get(id) !== "read"),
      ),
    [missingRequestSuggestionIds, suggestionReads],
  );
  const unreadableSuggestionIds = useMemo(
    () =>
      new Set(
        [...awaitedSuggestionIds].filter(
          (id) => suggestionReads.get(id) === "failed",
        ),
      ),
    [awaitedSuggestionIds, suggestionReads],
  );
  const retrySuggestionRead = useCallback(() => {
    setSuggestionReads(
      (reads) =>
        new Map([...reads].filter(([, outcome]) => outcome !== "failed")),
    );
    setSuggestionReadAttempt((attempt) => attempt + 1);
  }, []);
  // Accepting moves the source thread's quote, which a revision still in
  // flight would read as changed feedback and abandon.
  const commentAiWorkingOnSource = (suggestion: ResourceSuggestion) => {
    const threadId = suggestionSourceThreadId(suggestion);
    return threadId !== null && isCommentAiWorkingOn(commentAi, threadId);
  };
  // While AI's result is on screen, a thread it just resolved highlights the
  // text it wrote, so the card sits beside the change it describes.
  const bodyThreads = useMemo(() => bodyCommentThreads(threads), [threads]);
  const editorCommentThreads = useMemo(() => {
    const fresh = commentAi.freshResolutions;
    if (!bodyThreads || fresh.size === 0) return bodyThreads ?? [];
    return bodyThreads.map((thread) => {
      const change = fresh.get(thread.threadId)?.result?.changes?.[0];
      if (!thread.resolved || !change?.after || change.truncated) return thread;
      return {
        ...thread,
        resolved: false,
        quotedText: change.after,
        prefix: null,
        suffix: null,
        startOffset: null,
      };
    });
  }, [bodyThreads, commentAi.freshResolutions]);
  const pagePropertiesDatabaseId =
    databaseId ?? document.databaseMembership?.databaseId ?? null;
  // The same read the Page's Properties make, so it costs no request. A
  // read-only widget shows no comments and may not make this read.
  const pagePropertiesQuery = useDocumentProperties(
    document.databaseMembership && !isLocalFileDocument ? documentId : null,
    pagePropertiesDatabaseId,
    { enabled: !mcpDirectoryWidgetReadOnly },
  );
  const pagePropertiesInScope = documentPropertiesResponseMatchesScope(
    documentId,
    pagePropertiesDatabaseId,
    pagePropertiesQuery.data,
  )
    ? pagePropertiesQuery.data
    : undefined;
  const pageProperties = pagePropertiesInScope?.properties;
  const builderArticleRow = pageProperties?.find(
    (property) => property.definition.systemRole === "builder_status",
  );
  const pagePropertiesFailed = !pageProperties && pagePropertiesQuery.isError;
  const pendingHeld = pendingCommentHeld(
    { propertyId: pendingPropertyId, written: pendingWritten },
    pageProperties,
  );
  // A Property's new Comment with words in it, waiting in Info and out of
  // sight once Info closes.
  const heldPropertyCommentId =
    pendingHeld && !propertiesOnPage ? pendingPropertyId : undefined;
  const addressRowView = useContentDatabaseRowView(
    pagePropertiesDatabaseId,
    databaseDocumentId ??
      document.databaseMembership?.databaseDocumentId ??
      null,
    panelRowView ? null : (rowViewId ?? null),
  );
  const rowView = panelRowView ?? addressRowView.view;
  const discussionProperties = useMemo(
    () => pageProperties && databaseRowPropertyOrder(pageProperties, rowView),
    [pageProperties, rowView],
  );
  const documentLayoutRef = useRef<HTMLDivElement>(null);
  const commentLaneRef = useRef<HTMLElement>(null);
  const anchoredCommentRef = useRef<HTMLElement>(null);
  const previewControlsSlot = usePreviewControls()?.slot ?? null;
  const [anchoredCommentPosition, setAnchoredCommentPosition] =
    useState<AnchoredCommentPosition | null>(null);
  const [commentLaneOffset, setCommentLaneOffset] = useState(0);
  // On the app's page, comment surfaces come from the shell, which decides
  // them from where the page ends up rather than from the editor row while
  // the agent panel animates. Anywhere else, the row measures itself.
  const shellLayout = useContentLayout();
  const shellCommentSurfaces =
    host === "page" ? shellLayout?.comments : undefined;
  const measuredCommentSurfaces = useElementWidthValue(
    documentLayoutRef,
    commentSurfacesForEditorWidth,
    resolveCommentSurfaces({ pageWidth: 0 }),
    !shellCommentSurfaces,
  );
  const commentSurfaces = shellCommentSurfaces ?? measuredCommentSurfaces;
  const hasInlineCommentSpace = commentSurfaces.margin === "lane";
  const showCommentsHistoryDrawer =
    utilityPanel === "comments" && commentsBrowseOpen;
  const pagePanelLayout = useElementWidthValue(
    documentLayoutRef,
    panelLayoutForEditorWidth,
    resolveContentPanel({ rowWidth: 0, viewportWidth: window.innerWidth }),
  );
  // A row preview's sheet covers the page's panel, so the agent stays there
  // and the preview's own panel holds Discussion and Info.
  const agent = useAgentPanelState();
  const showAgentTab = useAgentPanelSlot(
    agentSlotRef,
    host === "page",
    agentHeadSlotRef,
  );
  const agentInPanel = showAgentTab && agent.inPanel;
  const utilityPanelTab = documentPagePanelTab({
    agentInPanel: false,
    commentsHistoryDrawerOpen: showCommentsHistoryDrawer,
    utilityPanel,
    selectedSuggestionId,
    hasInlineCommentSpace,
  });
  const requestedPanelTab = agentInPanel ? "agent" : utilityPanelTab;
  // A comment on the whole page lives in Discussion, not the margin, so it
  // must not hold open an otherwise empty margin either.
  const hasOpenCommentThreads =
    clipThreads.length > 0 ||
    (threads?.some(
      (thread) => !thread.resolved && !isPageCommentThread(thread),
    ) ??
      false);
  const hasOpenSuggestions =
    presentedSuggestions.some(
      (suggestion) => suggestion.status === "pending",
    ) ||
    draftSuggestions.length > 0 ||
    fieldSuggestions.hasOpen;
  const hasSelectedCommentThread =
    !!selectedThreadId &&
    (clipThreads.some((thread) => thread.threadId === selectedThreadId) ||
      (threads?.some(
        (thread) =>
          thread.threadId === selectedThreadId && !isPageCommentThread(thread),
      ) ??
        false));
  // A failed read says nothing about whether the page still has open review,
  // so the remembered margin holds until both reads answer.
  const reviewReadsSettled = documentEditorReviewReadsSettled({
    isLocalFileDocument,
    hasThreads: threads !== undefined,
    hasSuggestions: suggestionsQuery.data !== undefined,
    commentsFetching,
    suggestionsFetching: suggestionsQuery.isFetching,
    commentsError,
    suggestionsError: suggestionsQuery.isError,
  });
  const pageHadOpenReview = useMemo(
    () => host === "page" && readPageShapeHint(documentId) === "review",
    [documentId, host],
  );
  const hasOpenReview = hasOpenCommentThreads || hasOpenSuggestions;
  useEffect(() => {
    if (
      host !== "page" ||
      document.database ||
      isLocalFileDocument ||
      !reviewReadsSettled
    )
      return;
    rememberPageShape(documentId, hasOpenReview ? "review" : "page");
  }, [
    document.database,
    documentId,
    hasOpenReview,
    host,
    isLocalFileDocument,
    reviewReadsSettled,
    suggestionsQuery.data,
    suggestionsQuery.isError,
    suggestionsQuery.isFetching,
    threads,
    commentsFetching,
    commentsError,
  ]);
  const threadsRef = useRef(threads);
  threadsRef.current = threads;
  const activateCommentThread = useCallback(
    (threadId: string, preserveBrowseContext = false) => {
      // A comment on the whole page has no highlight to open beside, so the
      // Discussion panel shows it.
      const pageThread = threadsRef.current?.some(
        (thread) => thread.threadId === threadId && isPageCommentThread(thread),
      );
      setSelectedSuggestionId(null);
      setPendingComment(null, { keepWritten: true });
      setHoveredThreadId(null);
      setSelectedThreadId(threadId);
      setDiscussionPeekThreadId(null);
      // With the panel open there is no margin to open beside.
      setCommentsBrowseOpen(
        preserveBrowseContext || !!pageThread || pagePanelOpenRef.current,
      );
      setUtilityPanel("comments");
    },
    [],
  );

  // One new Comment at a time: starting one on the Page's text, a block or a
  // Clip brings back the words waiting under a Property in Info instead of
  // replacing them.
  const returnToHeldPropertyComment = useCallback(() => {
    if (!heldPropertyCommentId) return false;
    setSelectedSuggestionId(null);
    setSelectedThreadId(null);
    setHoveredThreadId(null);
    setCommentsBrowseOpen(false);
    setDiscussionPeekThreadId(null);
    setUtilityPanel("info");
    setPendingReveal((current) => ({
      propertyId: heldPropertyCommentId,
      key: (current?.key ?? 0) + 1,
    }));
    return true;
  }, [heldPropertyCommentId]);

  // Text in another Blocks field's tab is commented in that tab.
  const handleFieldComment = useCallback(
    (
      fieldId: string,
      quotedText: string,
      offsetTop: number,
      anchor?: CommentTextAnchor,
      range?: { from: number; to: number },
    ) => {
      if (returnToHeldPropertyComment()) return;
      setPendingComment({ quotedText, offsetTop, anchor, range, fieldId });
      setCommentsBrowseOpen(false);
      setDiscussionPeekThreadId(null);
      setUtilityPanel("comments");
      setSelectedThreadId(null);
      setHoveredThreadId(null);
    },
    [returnToHeldPropertyComment, setPendingComment],
  );
  // A comment on a whole block, such as a video, in the body or in the
  // Blocks field tab `fieldId`.
  const handleBlockComment = useCallback(
    (target: CommentBlockTarget, offsetTop: number, fieldId?: string) => {
      if (returnToHeldPropertyComment()) return;
      setPendingComment({
        quotedText: "",
        offsetTop,
        range: { from: target.from, to: target.to, blockId: target.blockId },
        block: { blockId: target.blockId, blockType: target.blockType },
        ...(fieldId ? { fieldId } : {}),
      });
      setCommentsBrowseOpen(false);
      setDiscussionPeekThreadId(null);
      setUtilityPanel("comments");
      setSelectedThreadId(null);
      setHoveredThreadId(null);
    },
    [returnToHeldPropertyComment, setPendingComment],
  );
  const clipCommentSourcesRef = useRef(clipCommentSources);
  clipCommentSourcesRef.current = clipCommentSources;
  // A Clip's Comment button starts a thread at the playhead's moment, saved
  // in Clips; its markers open their threads here.
  const clipCommentHost = useMemo<ClipCommentHost | null>(
    () =>
      isLocalFileDocument || mcpDirectoryWidgetReadOnly
        ? null
        : {
            canCompose: canComment,
            compose: (recordingId, ms) => {
              if (returnToHeldPropertyComment()) return;
              const fieldId =
                clipCommentSourcesRef.current.find(
                  (source) => source.recordingId === recordingId,
                )?.fieldId ?? null;
              setPendingComment({
                quotedText: "",
                offsetTop: 0,
                clip: { recordingId, videoTimestampMs: ms },
                ...(fieldId ? { fieldId } : {}),
              });
              setCommentsBrowseOpen(false);
              setDiscussionPeekThreadId(null);
              setUtilityPanel("comments");
              setSelectedThreadId(null);
              setHoveredThreadId(null);
            },
            openThread: (threadId) => activateCommentThread(threadId),
          },
    [
      activateCommentThread,
      canComment,
      isLocalFileDocument,
      mcpDirectoryWidgetReadOnly,
      returnToHeldPropertyComment,
      setPendingComment,
    ],
  );
  useClipCommentHost(documentId, clipCommentHost);
  useClipCommentFocus(
    documentId,
    pendingComment?.clip?.recordingId ?? null,
    activeThreadId,
  );
  const handleFieldBlockComment = useCallback(
    (fieldId: string, target: CommentBlockTarget, offsetTop: number) =>
      handleBlockComment(target, offsetTop, fieldId),
    [handleBlockComment],
  );
  const reviewSuggestions = useMemo(
    () =>
      fieldSuggestions.suggestions.length > 0
        ? [...sidebarSuggestions, ...fieldSuggestions.suggestions]
        : sidebarSuggestions,
    [fieldSuggestions.suggestions, sidebarSuggestions],
  );
  const reviewDraftSuggestions = useMemo(
    () =>
      fieldSuggestions.drafts.length > 0
        ? [...draftSuggestions, ...fieldSuggestions.drafts]
        : draftSuggestions,
    [draftSuggestions, fieldSuggestions.drafts],
  );
  // A tab's suggestion counts as placed until its tab's editor says it
  // isn't; the editor of a tab that isn't open can't say.
  const fieldSuggestionAnchors = fieldSuggestions.anchors;
  const reviewAnchoredSuggestionIds = useMemo(() => {
    if (!anchoredSuggestionIds || fieldSuggestions.suggestions.length === 0)
      return anchoredSuggestionIds;
    const ids = [...anchoredSuggestionIds];
    for (const suggestion of fieldSuggestions.suggestions) {
      const fieldId = suggestionBlocksFieldId(suggestion);
      const placed = fieldId ? fieldSuggestionAnchors.get(fieldId) : undefined;
      if (!placed || placed.includes(suggestion.id)) ids.push(suggestion.id);
    }
    return ids;
  }, [
    anchoredSuggestionIds,
    fieldSuggestionAnchors,
    fieldSuggestions.suggestions,
  ]);
  const blockFieldComments = useBlockFieldComments({
    expectsBlockFields: !!document.databaseMembership && !isLocalFileDocument,
    threads,
    suggestions: reviewSuggestions,
    draftSuggestions: reviewDraftSuggestions,
    selectedThreadId,
    selectedSuggestionId,
    focusSuggestionId,
    hoveredThreadId,
    pendingComment: pagePendingComment,
    showCommentIndicators,
    onComment: canComment ? handleFieldComment : undefined,
    onBlockComment: canComment ? handleFieldBlockComment : undefined,
    onActivateThread: !isLocalFileDocument ? activateCommentThread : undefined,
    scrollContainerRef,
  });
  const clipRailThreads = useMemo(
    () => commentRailThreads(clipThreads, blockFieldComments.openFieldId),
    [blockFieldComments.openFieldId, clipThreads],
  );
  const marginWanted = documentEditorShowsInlineComments({
    showIndicators: showCommentIndicators,
    hasInlineCommentSpace,
    hasOpenCommentThreads:
      hasOpenCommentThreads ||
      hasOpenSuggestions ||
      documentEditorHasFreshAiResolution(
        threads,
        blockFieldComments.openFieldId,
        commentAi.freshResolutions,
      ),
    hasSelectedCommentThread,
    hasPendingComment: !!pagePendingComment,
  });
  const pagePanel = usePagePanelMotion(requestedPanelTab, marginWanted);
  // The margin gives its space back with the panel's arrival and takes it again
  // as the panel leaves, so the page moves once; its comments wait until the
  // panel has gone.
  const marginReserved = marginWanted && !pagePanel.tab;
  const showInlineComments = marginReserved && !pagePanel.closing;
  if (pagePanel.tab) pagePanelLastTabRef.current = pagePanel.tab;
  const reserveInlineReviewSpace = documentEditorReservesInlineReviewSpace({
    showInlineComments: marginReserved,
    preserveInlineReviewSpace:
      preserveInlineReviewSpace || (pageHadOpenReview && !reviewReadsSettled),
    hasInlineCommentSpace: hasInlineCommentSpace && !pagePanel.tab,
    isDatabasePage: Boolean(document.database),
  });
  const scrollContentRef = useRef<HTMLDivElement>(null);
  const pageColumnRef = useRef<HTMLDivElement>(null);
  useReviewMarginSlide(
    {
      scroller: scrollContainerRef,
      content: scrollContentRef,
      column: pageColumnRef,
      panelSpacer: pagePanelSpacerRef,
    },
    reserveInlineReviewSpace,
    !!pagePanel.tab && pagePanelLayout.mode === "dock",
  );
  const showAnchoredCommentPopover =
    !showCommentsHistoryDrawer &&
    utilityPanel === "comments" &&
    (!hasInlineCommentSpace || !!pagePanel.tab) &&
    !blockFieldComments.tabSwitchPending &&
    ((!!pagePendingComment && blockFieldComments.pendingVisible) ||
      !!selectedThreadId);
  // Discussion steps aside only where it covers the page, and comes back once
  // the window has room for it beside the page, or once its thread resolves
  // or goes away.
  const peekThread = discussionPeekThread(
    threads,
    discussionPeekThreadId,
    pagePanel.tab === "comments" && pagePanelLayout.mode !== "dock",
  );
  const peeking = !!peekThread;
  useEffect(() => {
    if (!discussionPeekThreadId || peeking) return;
    const threadId = discussionPeekThreadId;
    setDiscussionPeekThreadId(null);
    // Ended on its own while Discussion stays open: focus that went with the
    // bar's button lands on the thread's Show, or on the tab once the thread
    // is gone. Focus somewhere else stays where it is.
    if (pagePanel.tab !== "comments") return;
    const active = globalThis.document.activeElement;
    if (active && active !== globalThis.document.body) return;
    requestAnimationFrame(() => {
      const target =
        pagePanelRef.current?.querySelector(
          `[data-thread-card="${CSS.escape(threadId)}"] button[data-discussion-subject]`,
        ) ??
        globalThis.document.querySelector(
          `[data-page-editor-owner="${CSS.escape(pageEditorOwner)}"] [data-document-panel-tab="comments"]`,
        );
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    });
  }, [discussionPeekThreadId, pageEditorOwner, pagePanel.tab, peeking]);

  // Escape closes what is innermost, so a reply box or a card goes first. A
  // reply left open in Discussion doesn't show behind another tab, or while
  // Discussion has stepped aside, so it doesn't hold Escape then.
  const { openReply } = replyDrafts;
  pagePanelEscapeRef.current = pagePanelEscapeCloses({
    tab: pagePanel.tab,
    replyOpen: !peeking && !!(openReply?.threadId || openReply?.suggestionId),
    commentCardOpen: showAnchoredCommentPopover,
  });

  // A phone's sheet covers the page under the header, so nothing behind it
  // takes focus; the header's tabs stay live above it to switch or close.
  const pageUnderSheet =
    !!pagePanel.tab && pagePanelLayout.mode === "sheet" && !peeking;

  const pagePanelModeRef = useRef(pagePanelLayout.mode);
  pagePanelModeRef.current = pagePanelLayout.mode;
  // Discussion's Show. A Property opens in Info, its row marked as the
  // thread's; text, which the sidebar has scrolled to, rings once and, where
  // the panel covers it, has Discussion step aside.
  const showThreadSubject = useCallback((thread: CommentThread) => {
    const propertyId = thread.property?.propertyId;
    if (propertyId) {
      setDiscussionPeekThreadId(null);
      setSelectedSuggestionId(null);
      setHoveredThreadId(null);
      // Info lists a resolved thread only while it's the selected one.
      setSelectedThreadId(thread.resolved ? thread.threadId : null);
      setInfoPropertyId(propertyId);
      setCommentsBrowseOpen(false);
      setUtilityPanel("info");
      // Info draws in the panel's next frame.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const row = pagePanelRef.current?.querySelector<HTMLElement>(
            `[data-property-row="${CSS.escape(propertyId)}"]`,
          );
          if (!row) return;
          row.scrollIntoView({
            block: "center",
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
              .matches
              ? "auto"
              : "smooth",
          });
          pulseShownSubject([row]);
          // The row's count, which closes its threads again, or with none
          // open, its way to start one.
          row
            .querySelector<HTMLElement>(
              "[data-property-comment-marker], [data-property-comment-start]",
            )
            ?.focus({ preventScroll: true });
        }),
      );
      return;
    }
    // The highlight redraws as the thread becomes the selected one, so the
    // ring waits for it.
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        pulseShownSubject(
          pageCommentMarks(scrollContainerRef.current, thread.threadId),
        ),
      ),
    );
    if (pagePanelModeRef.current !== "dock") {
      setDiscussionPeekThreadId(thread.threadId);
    }
  }, []);
  const leaveDiscussionPeek = useCallback(() => {
    const threadId = discussionPeekThreadId;
    setDiscussionPeekThreadId(null);
    if (!threadId) return;
    // Back where Show was pressed, on the thread's Show.
    requestAnimationFrame(() => {
      const show = pagePanelRef.current?.querySelector(
        `[data-thread-card="${CSS.escape(threadId)}"] [data-discussion-subject]`,
      );
      if (show instanceof HTMLElement) show.focus({ preventScroll: true });
    });
  }, [discussionPeekThreadId]);

  const pagePanelTab = pagePanel.tab;
  useEffect(() => {
    const wasOpen = pagePanelOpenRef.current;
    pagePanelOpenRef.current = !!pagePanelTab;
    const panel = pagePanelRef.current;
    if (pagePanelTab) {
      if (!pagePanelFocusInsideRef.current) return;
      const focusHeading = pagePanelFocusInsideRef.current === "heading";
      pagePanelFocusInsideRef.current = false;
      const composer =
        pagePanelTab === "comments" && !focusHeading
          ? pagePanelComposerRef.current
          : null;
      if (composer) {
        composer.focus();
        return;
      }
      // The agent's own open event moves on to its composer once the chat
      // loads, and the heading takes focus back if that box then switches off.
      if (pagePanelTab === "agent") {
        if (!panel?.contains(globalThis.document.activeElement)) {
          pagePanelHeadingRef.current?.focus({ preventScroll: true });
        }
        return keepFocusInPagePanel(() => pagePanelHeadingRef.current);
      }
      pagePanelHeadingRef.current?.focus({ preventScroll: true });
      return;
    }
    if (!wasOpen) return;
    const target = pagePanelReturnFocusRef.current;
    pagePanelReturnFocusRef.current = null;
    returnFocusFromPagePanel({
      panel,
      target,
      tab: globalThis.document.querySelector<HTMLElement>(
        `[data-page-editor-owner="${CSS.escape(pageEditorOwner)}"] [data-document-panel-tab="${pagePanelLastTabRef.current}"]`,
      ),
      fallback: utilityPanelFocusFallbackRef.current,
    });
  }, [pageEditorOwner, pagePanelTab]);

  useLayoutEffect(() => {
    if (!showInlineComments) {
      setCommentLaneOffset(0);
      return;
    }
    const lane = commentLaneRef.current;
    const container = scrollContainerRef.current;
    if (!lane || !container) return;
    return observeCommentLane(container, lane, setCommentLaneOffset);
  }, [documentId, showInlineComments]);

  const clearCommentFocus = useCallback(() => {
    setSelectedThreadId(null);
    setHoveredThreadId(null);
    setSelectedSuggestionId(null);
    setHoveredSuggestionId(null);
    setSteppedSuggestion(null);
  }, []);

  const dismissCommentFocus = useCallback(() => {
    dismissDocumentCommentFocus({
      commentsHistoryDrawerOpen: showCommentsHistoryDrawer,
      hasInlineCommentSpace,
      closeReply: () => replyDrafts.setOpenReply(null),
      clearFocus: clearCommentFocus,
      closePanel: () => {
        setCommentsBrowseOpen(false);
        setUtilityPanel(utilityPanelAfterCommentFocusDismissal);
      },
    });
  }, [
    clearCommentFocus,
    hasInlineCommentSpace,
    replyDrafts.setOpenReply,
    showCommentsHistoryDrawer,
  ]);

  const revealSuggestionOnPage = useCallback((suggestionId: string) => {
    requestAnimationFrame(() =>
      scrollSuggestionIntoPageView(suggestionId, scrollContainerRef.current),
    );
  }, []);

  const holdsPropertyComment = !!heldPropertyCommentId;
  const activateSuggestion = useCallback(
    (suggestionId: string) => {
      // Words waiting under a Property in Info stay there.
      setPendingComment(null, { keepWritten: holdsPropertyComment });
      setHoveredThreadId(null);
      setSelectedThreadId(null);
      setSelectedSuggestionId(suggestionId);
      setCommentsBrowseOpen(false);
      setDiscussionPeekThreadId(null);
      setUtilityPanel("comments");
      revealSuggestionOnPage(suggestionId);
    },
    [holdsPropertyComment, revealSuggestionOnPage, setPendingComment],
  );

  const stepThreadSuggestion = useCallback(
    (threadId: string, suggestionId: string) => {
      setSteppedSuggestion({ threadId, suggestionId });
      setSelectedSuggestionId((current) => (current ? suggestionId : current));
      revealSuggestionOnPage(suggestionId);
    },
    [revealSuggestionOnPage],
  );

  // An AI suggestion asked for from a comment is reviewed inside that thread.
  const suggestionThreadOnPage = useCallback(
    (suggestionId: string) => {
      const suggestion = savedSuggestions.find(
        (entry) => entry.id === suggestionId,
      );
      const thread =
        suggestion &&
        threads?.find((entry) => reviewedInThread(suggestion, entry));
      return thread ? thread.threadId : null;
    },
    [savedSuggestions, threads],
  );
  const activateSuggestionOrThread = useCallback(
    (suggestionId: string) => {
      const threadId = suggestionThreadOnPage(suggestionId);
      if (threadId) activateCommentThread(threadId);
      else activateSuggestion(suggestionId);
    },
    [activateCommentThread, activateSuggestion, suggestionThreadOnPage],
  );
  activateSuggestionOrThreadRef.current = activateSuggestionOrThread;

  const handleComment = useCallback(
    async (
      quotedText: string,
      offsetTop: number,
      anchor?: CommentTextAnchor,
      range?: { from: number; to: number },
      suggestionId?: string,
    ) => {
      const sourceThreadId =
        suggestionId && suggestionThreadOnPage(suggestionId);
      if (sourceThreadId) {
        activateCommentThread(sourceThreadId);
        return;
      }
      if (suggestionId) {
        let suggestion =
          sidebarSuggestions.find((entry) => entry.id === suggestionId) ?? null;
        const draft = suggestion
          ? null
          : draftSuggestions.find((entry) => entry.id === suggestionId);
        if (draft) {
          const persisted = await flushSuggestionDraft({ keepMode: true });
          // A failed save already shows its own error; a page comment on
          // unsaved text would be orphaned the same way.
          if (!persisted) return;
          suggestion = materializedSuggestionForDraft(persisted, draft);
        }
        if (suggestion) {
          replyDrafts.setOpenReply(suggestion.threadId, suggestion.id);
          activateSuggestion(suggestion.id);
          return;
        }
      }
      if (returnToHeldPropertyComment()) return;
      setPendingComment({ quotedText, offsetTop, anchor, range });
      setCommentsBrowseOpen(false);
      setDiscussionPeekThreadId(null);
      setUtilityPanel("comments");
      setSelectedThreadId(null);
      setHoveredThreadId(null);
    },
    [
      activateCommentThread,
      activateSuggestion,
      draftSuggestions,
      flushSuggestionDraft,
      replyDrafts.setOpenReply,
      returnToHeldPropertyComment,
      sidebarSuggestions,
      suggestionThreadOnPage,
    ],
  );

  const activateInlineSuggestion = useCallback(
    async (suggestionId: string) => {
      if (
        isSuggesting &&
        suggestionBaseRef.current?.existingSuggestion?.id === suggestionId
      ) {
        return;
      }
      const sourceThreadId = suggestionThreadOnPage(suggestionId);
      if (sourceThreadId) {
        activateCommentThread(sourceThreadId);
        return;
      }
      const suggestion = savedSuggestions.find(
        (candidate) => candidate.id === suggestionId,
      );
      if (
        suggestion &&
        editableSuggestionDraft({
          suggestion,
          currentUserEmail: session?.email,
          canonicalContent: document.content,
          canonicalRevision: canonicalSuggestionRevision(document, suggestion),
        }) &&
        !startingSuggestionRef.current &&
        !queuedSuggestionDecisions(documentId).some((entry) =>
          entry.members.some((member) => member.id === suggestionId),
        )
      ) {
        startingSuggestionRef.current = true;
        setIsStartingSuggestion(true);
        try {
          // A suggestion starts from the Page with every decision in it.
          await suggestionDecisionsSettled(documentId);
          const readyDocument = await prepareSuggestionDraftDocument();
          if (
            readyDocument &&
            startSuggestionDraft(readyDocument, suggestion)
          ) {
            setPendingComment(null, { keepWritten: holdsPropertyComment });
            setHoveredThreadId(null);
            setSelectedThreadId(null);
            setSelectedSuggestionId(null);
            setHoveredSuggestionId(null);
            return;
          }
          if (!readyDocument) return;
        } finally {
          startingSuggestionRef.current = false;
          setIsStartingSuggestion(false);
        }
      }
      activateSuggestion(suggestionId);
    },
    [
      activateCommentThread,
      activateSuggestion,
      documentId,
      holdsPropertyComment,
      isSuggesting,
      prepareSuggestionDraftDocument,
      savedSuggestions,
      session?.email,
      startSuggestionDraft,
      suggestionThreadOnPage,
    ],
  );
  const handledCommentDeepLinkRef = useRef<string | null>(null);
  const handledPropertyCommentLinkRef = useRef<string | null>(null);
  const handledPageCommentLinkRef = useRef<string | null>(null);

  const startPropertyComment = useCallback(
    (property: DocumentProperty) => {
      setPendingComment({
        quotedText: "",
        // Beside the Property, in a Collection's peek.
        offsetTop: 0,
        property: commentPropertyTarget(property),
        databaseId: pagePropertiesDatabaseId,
      });
      setSelectedSuggestionId(null);
      setCommentsBrowseOpen(false);
      setDiscussionPeekThreadId(null);
      setUtilityPanel("comments");
      setSelectedThreadId(null);
      setHoveredThreadId(null);
    },
    [pagePropertiesDatabaseId, setPendingComment],
  );
  const propertyComments = useMemo<PropertyCommentsValue>(
    () => ({
      canComment,
      openThreadsByProperty: openThreadsByProperty(threads),
      pendingPropertyId: pendingComment?.property?.propertyId ?? null,
      activeThreadId,
      selectedPropertyId: threadPropertyId(threads, selectedThreadId),
      startComment: startPropertyComment,
      openThread: activateCommentThread,
    }),
    [
      activateCommentThread,
      activeThreadId,
      canComment,
      pendingComment?.property?.propertyId,
      selectedThreadId,
      startPropertyComment,
      threads,
    ],
  );

  const handleUtilityPanelChange = useCallback(
    (nextPanel: DocumentUtilityPanel) => {
      if (!nextPanel) replyDrafts.setOpenReply(null);
      setDiscussionPeekThreadId(null);
      setUtilityPanel(nextPanel);
      if (nextPanel === "comments") {
        setCommentsBrowseOpen(true);
        clearCommentFocus();
      } else {
        setCommentsBrowseOpen(false);
        clearCommentFocus();
      }
    },
    [clearCommentFocus, replyDrafts.setOpenReply],
  );

  useEffect(() => {
    if (!pendingReveal) return;
    const { propertyId } = pendingReveal;
    let stopWaiting: (() => void) | undefined;
    // The line opens, or the panel changes, a render later.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        stopWaiting = revealPendingComment(
          propertyId === null ? globalThis.document : pagePanelRef.current,
          propertyId === null
            ? "[data-comment-pending]"
            : `[data-property-threads="${CSS.escape(propertyId)}"] [data-comment-pending]`,
          (composer) => {
            composer.scrollIntoView({ block: "nearest" });
            pulseShownSubject([composer]);
            composer
              .querySelector<HTMLElement>('[contenteditable="true"]')
              ?.focus({ preventScroll: true });
          },
        );
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      stopWaiting?.();
    };
  }, [pendingReveal]);
  // Info keeps a Property's Comments under its row, so starting one, opening
  // its threads, or replying leaves Info open.
  const startInfoPropertyComment = useCallback(
    (property: DocumentProperty) => {
      const propertyId = property.definition.id;
      const start = infoPropertyCommentStart(
        hasPendingComment
          ? { propertyId: pendingPropertyId, written: pendingHeld }
          : null,
        propertyId,
      );
      if (start === "returnToPage") {
        // Its words wait beside the Page's text, in their Blocks field's tab,
        // so Info gives way to them.
        blockFieldComments.showPendingField();
        setCommentsBrowseOpen(false);
        setDiscussionPeekThreadId(null);
        setUtilityPanel("comments");
        setSelectedSuggestionId(null);
        setSelectedThreadId(null);
        setHoveredThreadId(null);
      }
      if (start === "returnToPage" || start === "returnToProperty") {
        setPendingReveal((current) => ({
          propertyId: pendingPropertyId ?? null,
          key: (current?.key ?? 0) + 1,
        }));
        return;
      }
      if (start === "start") {
        setPendingComment({
          quotedText: "",
          offsetTop: 0,
          property: commentPropertyTarget(property),
          databaseId: pagePropertiesDatabaseId,
        });
      }
      setInfoPropertyId(propertyId);
      setSelectedSuggestionId(null);
      setSelectedThreadId(null);
      setHoveredThreadId(null);
    },
    [
      blockFieldComments.showPendingField,
      hasPendingComment,
      pagePropertiesDatabaseId,
      pendingHeld,
      pendingPropertyId,
      setPendingComment,
    ],
  );
  const toggleInfoProperty = useCallback(
    (propertyId: string) => {
      // A new Comment with nothing written closes; one with words in it stays
      // under its own row.
      setPendingComment(null, { keepWritten: true });
      replyDrafts.setOpenReply(null);
      setSelectedThreadId(null);
      setHoveredThreadId(null);
      setInfoPropertyId((current) =>
        current === propertyId ? null : propertyId,
      );
    },
    [replyDrafts.setOpenReply, setPendingComment],
  );
  const selectInfoThread = useCallback(
    (threadId: string) => {
      setSelectedSuggestionId(null);
      setPendingComment(null, { keepWritten: true });
      setHoveredThreadId(null);
      setSelectedThreadId(threadId);
    },
    [setPendingComment],
  );
  // Once a new Comment in Info is posted or dropped, focus goes back to its
  // row's Comment control.
  const focusInfoPropertyControl = useCallback((propertyId: string) => {
    requestAnimationFrame(() => {
      const control = pagePanelRef.current?.querySelector<HTMLElement>(
        `[data-property-row="${CSS.escape(propertyId)}"] :is([data-property-comment-marker], [data-property-comment-start])`,
      );
      control?.focus({ preventScroll: true });
    });
  }, []);
  // Leaving Info closes the open Property's threads, and a new Comment on any
  // Property with nothing written. One with words in it waits under its row
  // for Info. Info counts as shown from when it's asked for, while the agent
  // is still giving up the panel.
  const infoShown = utilityPanelTab === "info";
  const infoPendingComment = !!pendingComment?.property && !propertiesOnPage;
  useEffect(() => {
    if (infoShown) return;
    if (infoPropertyId) setInfoPropertyId(null);
    if (infoPendingComment) setPendingComment(null, { keepWritten: true });
  }, [infoShown, infoPendingComment, infoPropertyId, setPendingComment]);

  // A link or a row's command to comment on one Property starts it where the
  // Page shows its Properties: beside it in a peek, or under its row in Info.
  const startLinkedPropertyComment = useCallback(
    (property: DocumentProperty) => {
      if (propertiesOnPage) {
        startPropertyComment(property);
        return;
      }
      setDiscussionPeekThreadId(null);
      setCommentsBrowseOpen(false);
      setUtilityPanel("info");
      startInfoPropertyComment(property);
    },
    [propertiesOnPage, startInfoPropertyComment, startPropertyComment],
  );

  const handlePagePanelChange = useCallback(
    (next: DocumentPagePanelTab | null, focusInside = false) => {
      // Discussion's tab or key brings back the Discussion that stepped aside.
      if (next === "comments" && peeking) {
        leaveDiscussionPeek();
        return;
      }
      if (focusInside) {
        pagePanelFocusInsideRef.current = next === null ? false : "heading";
      }
      const activeElement = globalThis.document.activeElement;
      if (
        next &&
        activeElement instanceof HTMLElement &&
        activeElement !== globalThis.document.body &&
        !pagePanelRef.current?.contains(activeElement)
      ) {
        pagePanelReturnFocusRef.current = activeElement;
      }
      if (next) {
        trackEvent("document_utility_panel_opened", {
          app_name: "content",
          template_name: "content",
          panel: next,
        });
      }
      // One panel: the side that opens closes the other, in the effect below,
      // so the panel stays open across a switch between the agent and the rest.
      if (
        sendPagePanelAgentCommand(next, {
          ownsAgent: showAgentTab,
          focus: pagePanelFocusInsideRef.current !== false,
        })
      ) {
        return;
      }
      handleUtilityPanelChange(next);
    },
    [handleUtilityPanelChange, leaveDiscussionPeek, peeking, showAgentTab],
  );

  // The page's text takes Escape before the window does, so it closes an open
  // panel the same way and leaves focus in the text; with no panel to close,
  // Escape moves focus out of the text.
  const handleEditorEscape = useCallback(() => {
    const closePanel = pagePanelEscapeRef.current;
    dismissCommentFocus();
    if (closePanel) {
      handlePagePanelChange(null);
      return;
    }
    editorEscapeTargetRef.current?.focus({ preventScroll: true });
  }, [dismissCommentFocus, handlePagePanelChange]);

  const pagePanelClaims = useRef({
    agent: agentInPanel,
    utility: !!utilityPanelTab,
  });
  useEffect(() => {
    const claims = pagePanelClaims.current;
    pagePanelClaims.current = {
      agent: agentInPanel,
      utility: !!utilityPanelTab,
    };
    if (agentInPanel && !claims.agent && utilityPanelTab) {
      handleUtilityPanelChange(null);
    } else if (utilityPanelTab && !claims.utility && agentInPanel) {
      window.dispatchEvent(new CustomEvent("agent-panel:close"));
    }
  }, [agentInPanel, handleUtilityPanelChange, utilityPanelTab]);

  // Discussion stepped aside shows as closed, so its tab and key bring it back.
  const openPanelTab = peeking
    ? null
    : showAgentTab && agent.open
      ? "agent"
      : requestedPanelTab;
  const showCommentsTab = canComment && !isLocalFileDocument;
  const ownsPageEvent = (event: KeyboardEvent) => {
    const owner = documentEditorEventOwner(event);
    return owner ? owner === pageEditorOwner : host === "page";
  };
  usePagePanelShortcuts((shortcut, event) => {
    if (!ownsPageEvent(event)) return;
    const tab =
      shortcut === "last"
        ? (pagePanelLastTabRef.current ??
          (showAgentTab ? "agent" : showCommentsTab ? "comments" : "info"))
        : shortcut;
    if (
      (tab === "agent" && !showAgentTab) ||
      (tab === "comments" && !showCommentsTab)
    ) {
      return;
    }
    event.preventDefault();
    const closing = shortcut === "last" ? !!openPanelTab : openPanelTab === tab;
    pagePanelFocusInsideRef.current = !closing;
    handlePagePanelChange(closing ? null : tab);
  });

  useEffect(() => {
    setPendingComment(null);
    setCommentsBrowseOpen(false);
    setUtilityPanel(null);
    clearCommentFocus();
    setSelectedSuggestionId(null);
  }, [clearCommentFocus, documentId]);

  // A comment on the whole Page is written in Discussion's own composer.
  const startPageComment = useCallback(() => {
    handleUtilityPanelChange("comments");
    if (canComment) setFocusPageComposer(true);
  }, [canComment, handleUtilityPanelChange]);

  // A request the composer never took lapses when Discussion closes, so it
  // can't take focus the next time Discussion opens.
  useEffect(() => {
    if (utilityPanel !== "comments") setFocusPageComposer(false);
  }, [utilityPanel]);

  useEffect(() => {
    const suggestionId = new URLSearchParams(location.search).get("suggestion");
    const key = `${documentId}:${visit.key}:${visit.search}`;
    if (!suggestionId) {
      appliedSuggestionLinkRef.current = null;
      return;
    }
    // Comments that failed to load leave the suggestion's own card to open.
    if (
      !suggestionsQuery.data ||
      commentsLoading ||
      appliedSuggestionLinkRef.current === key
    )
      return;
    appliedSuggestionLinkRef.current = key;
    const suggestion = allSavedSuggestions.find(
      (entry) => entry.id === suggestionId,
    );
    if (!suggestion) {
      toast.error(t("comments.linkUnavailable"));
      return;
    }
    const sourceThreadId = suggestionThreadOnPage(suggestion.id);
    if (sourceThreadId) {
      replyDrafts.markLinkedThread(sourceThreadId);
      activateCommentThread(sourceThreadId);
      return;
    }
    clearCommentFocus();
    setPendingComment(null, { keepWritten: holdsPropertyComment });
    setSelectedSuggestionId(suggestion.id);
    setDiscussionPeekThreadId(null);
    setUtilityPanel("comments");
    setCommentsBrowseOpen(true);
    replyDrafts.setOpenReply(suggestion.threadId, suggestion.id, false);
    setFocusSuggestionId(suggestion.id);
  }, [
    documentId,
    location.search,
    visit,
    suggestionsQuery.data,
    allSavedSuggestions,
    clearCommentFocus,
    holdsPropertyComment,
    replyDrafts.setOpenReply,
    replyDrafts.markLinkedThread,
    activateCommentThread,
    suggestionThreadOnPage,
    commentsLoading,
    t,
  ]);

  useEffect(() => {
    const threadId = new URLSearchParams(location.search).get("comment");
    if (!threadId) {
      handledCommentDeepLinkRef.current = null;
      return;
    }
    const deepLinkKey = `${documentId}:${threadId}`;
    if (
      handledCommentDeepLinkRef.current === deepLinkKey ||
      !threads?.some((thread) => thread.threadId === threadId)
    ) {
      return;
    }
    handledCommentDeepLinkRef.current = deepLinkKey;
    replyDrafts.markLinkedThread(threadId);
    activateCommentThread(threadId, true);
  }, [
    activateCommentThread,
    documentId,
    location.search,
    replyDrafts.markLinkedThread,
    threads,
  ]);

  // A Collection that opens rows as full pages links here to start a comment
  // on one Property, as the row's peek does on a touch screen.
  useEffect(() => {
    const propertyId = new URLSearchParams(location.search).get(
      "commentProperty",
    );
    if (!propertyId) {
      handledPropertyCommentLinkRef.current = null;
      return;
    }
    const linkKey = `${documentId}:${propertyId}`;
    // Wait for the Properties; a failed read opens the list instead.
    if (
      handledPropertyCommentLinkRef.current === linkKey ||
      (!pageProperties && !pagePropertiesFailed)
    ) {
      return;
    }
    handledPropertyCommentLinkRef.current = linkKey;
    const property = pageProperties?.find(
      (candidate) => candidate.definition.id === propertyId,
    );
    if (property && canComment) startLinkedPropertyComment(property);
    else handleUtilityPanelChange("comments");
  }, [
    canComment,
    documentId,
    handleUtilityPanelChange,
    location.search,
    pageProperties,
    pagePropertiesFailed,
    startLinkedPropertyComment,
  ]);

  // ...and on the whole Page, as a row's Comment command does. The address is
  // the routed Page's, so a row previewed beside it leaves it alone.
  useEffect(() => {
    if (host === "preview") return;
    if (!new URLSearchParams(location.search).has("commentPage")) {
      handledPageCommentLinkRef.current = null;
      return;
    }
    if (handledPageCommentLinkRef.current === documentId) return;
    handledPageCommentLinkRef.current = documentId;
    startPageComment();
  }, [documentId, host, location.search, startPageComment]);

  const handledCommentIntentRef = useRef<number | null>(null);
  useEffect(() => {
    if (
      commentIntent?.documentId !== documentId ||
      handledCommentIntentRef.current === commentIntent.key
    )
      return;
    const { threadId, propertyId, pageComment } = commentIntent;
    if (pageComment) {
      handledCommentIntentRef.current = commentIntent.key;
      startPageComment();
      return;
    }
    if (threadId) {
      // Wait for the thread; a thread that is gone opens the list instead.
      if (!threads) return;
      handledCommentIntentRef.current = commentIntent.key;
      if (threads.some((thread) => thread.threadId === threadId)) {
        activateCommentThread(threadId);
        return;
      }
    } else if (propertyId) {
      // Wait for the Properties; one that is gone, or a failed read, opens
      // the list instead.
      if (!pageProperties && !pagePropertiesFailed) return;
      handledCommentIntentRef.current = commentIntent.key;
      const property = pageProperties?.find(
        (candidate) => candidate.definition.id === propertyId,
      );
      if (property && canComment) {
        startLinkedPropertyComment(property);
        return;
      }
    }
    handledCommentIntentRef.current = commentIntent.key;
    handleUtilityPanelChange("comments");
  }, [
    activateCommentThread,
    canComment,
    commentIntent,
    documentId,
    handleUtilityPanelChange,
    pageProperties,
    pagePropertiesFailed,
    startLinkedPropertyComment,
    startPageComment,
    threads,
  ]);

  usePagePanelEscape({
    belongs: ownsPageEvent,
    closes: () => pagePanelEscapeRef.current,
    keeps: preserveCommentComposerEscape,
    onDismiss: dismissCommentFocus,
    onClose: () => handlePagePanelChange(null),
  });

  useEffect(() => {
    if (!showAnchoredCommentPopover) {
      setAnchoredCommentPosition(null);
      return;
    }
    const scrollContainer = scrollContainerRef.current;
    const scrollContent = scrollContainer?.querySelector(
      "[data-document-scroll-content]",
    ) as HTMLElement | null;
    if (!scrollContainer || !scrollContent) return;
    const floatingControls = previewControlsSlot?.closest(
      "[data-database-preview-controls]",
    );
    let frame = 0;
    const commit = (next: AnchoredCommentPosition) =>
      setAnchoredCommentPosition((previous) =>
        sameAnchoredCommentPosition(previous, next) ? previous : next,
      );
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const escapedSuggestionId = selectedSuggestionId
          ? globalThis.CSS?.escape
            ? globalThis.CSS.escape(selectedSuggestionId)
            : selectedSuggestionId.replace(/["\\]/g, "\\$&")
          : null;
        const marked = scrollContainer.querySelector(
          selectedThreadId
            ? commentThreadMarkSelector(selectedThreadId)
            : escapedSuggestionId
              ? `[data-suggestion-id="${escapedSuggestionId}"]`
              : ".comment-highlight--pending",
        ) as HTMLElement | null;
        const boundaryRect = commentCardBoundaryRect(
          scrollContainer.getBoundingClientRect(),
          floatingControls?.getBoundingClientRect(),
        );
        if (!marked) {
          commit(
            positionUnanchoredCommentCard({
              containerRect: scrollContent.getBoundingClientRect(),
              boundaryRect,
            }),
          );
          return;
        }
        const paragraph = marked.closest(
          "p, li, blockquote, h1, h2, h3, h4, h5, h6",
        );
        const anchorRect = (paragraph ?? marked).getBoundingClientRect();
        const containerRect = scrollContent.getBoundingClientRect();
        const cardHeight =
          anchoredCommentRef.current?.getBoundingClientRect().height ?? 180;
        commit(
          positionAnchoredCommentCard({
            anchorRect,
            containerRect,
            boundaryRect,
            cardHeight,
          }),
        );
      });
    };
    update();
    window.addEventListener("resize", update);
    scrollContainer.addEventListener("scroll", update, { passive: true });
    const mutationObserver = new MutationObserver(update);
    mutationObserver.observe(scrollContent, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "data-comment-thread",
        "data-comment-threads",
        "data-comment-block-threads",
        "data-clip-comment-threads",
        "data-suggestion-id",
        "class",
      ],
    });
    const resizeObserver =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    resizeObserver?.observe(scrollContent);
    if (anchoredCommentRef.current) {
      resizeObserver?.observe(anchoredCommentRef.current);
    }
    return () => {
      cancelAnimationFrame(frame);
      mutationObserver.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", update);
      scrollContainer.removeEventListener("scroll", update);
    };
  }, [
    previewControlsSlot,
    selectedSuggestionId,
    selectedThreadId,
    showAnchoredCommentPopover,
    scrollContainerRef,
  ]);

  const focusTitleEnd = useCallback(() => {
    const textarea = titleInputRef.current;
    if (!textarea) return;
    textarea.focus();
    const end = textarea.value.length;
    textarea.setSelectionRange(end, end);
  }, []);

  const flushLatestPageEdits = useCallback(async (): Promise<void> => {
    if (documentReconcileConflict || localSourceConflict) {
      throw new Error(t("editor.pageSaveBeforeNavigationFailed"));
    }
    if (
      isSuggesting &&
      (!(await flushFieldSuggestions()) ||
        (await flushSuggestionDraft({ keepMode: true })) === null)
    ) {
      throw new Error(t("editor.pageSaveBeforeNavigationFailed"));
    }

    while (pendingPersistenceRef.current.size > 0) {
      await Promise.allSettled([...pendingPersistenceRef.current]);
    }

    const latestBodyPersisted =
      isSuggesting ||
      ((await editorPersistenceControllerRef.current?.flushLatest()) ?? true);
    if (!latestBodyPersisted) {
      throw new Error(t("editor.pageSaveBeforeNavigationFailed"));
    }

    const title = localTitleRef.current;
    const content = bodyToSave(localContentRef.current);
    const savesThroughLiveCopy = bodyWritesThroughLiveCopyRef.current;
    const contentUnsaved = () =>
      !bodyWritesThroughLiveCopyRef.current &&
      !bodyMatchesSaved(localContentRef.current);
    const hasUnsavedPrimaryEdit =
      title !== lastSavedTitleRef.current.title || contentUnsaved();
    if (!canEditRef.current && hasUnsavedPrimaryEdit) {
      throw new Error(t("editor.pageSaveBeforeNavigationFailed"));
    }

    const pending = pendingDocumentSaveRef.current;
    if (pending) {
      clearTimeout(pending.timeout);
      saveTimeoutRef.current = null;
      pendingDocumentSaveRef.current = null;
    }

    const primarySave = canEditRef.current
      ? queueDocumentSave(title, content, {
          allowQueuedSave: true,
          expectedLocalSourceRevision:
            pending?.expectedLocalSourceRevision ??
            (isLinkedLocalSourceDocument
              ? localSourceRevisionRef.current
              : undefined),
        })
      : Promise.resolve<DocumentSaveResult>({ contentPersisted: true });
    const [primaryResult, blockFieldsResult, propertiesResult] =
      await Promise.allSettled([
        primarySave,
        flushAllBlockFieldSaveControllersForDocument(documentId),
        flushDocumentPropertyWrites(documentId),
      ]);

    if (primaryResult.status === "rejected") throw primaryResult.reason;
    if (!primaryResult.value.contentPersisted) {
      // The page left its live copy during the save: save its body again,
      // now the legacy way.
      if (savesThroughLiveCopy && !bodyWritesThroughLiveCopyRef.current) {
        return flushLatestPageEditsRef.current();
      }
      throw new Error(t("editor.pageSaveBeforeNavigationFailed"));
    }
    if (blockFieldsResult.status === "rejected") {
      throw blockFieldsResult.reason;
    }
    if (propertiesResult.status === "rejected") {
      throw propertiesResult.reason;
    }

    while (pendingPersistenceRef.current.size > 0) {
      await Promise.allSettled([...pendingPersistenceRef.current]);
    }
    const persistenceError = persistenceErrorsRef.current.values().next().value;
    if (persistenceError !== undefined) throw persistenceError.error;

    if (
      localTitleRef.current !== lastSavedTitleRef.current.title ||
      contentUnsaved()
    ) {
      throw new Error(t("editor.pageSaveBeforeNavigationFailed"));
    }
  }, [
    bodyMatchesSaved,
    bodyToSave,
    documentId,
    documentReconcileConflict,
    flushSuggestionDraft,
    isSuggesting,
    isLinkedLocalSourceDocument,
    localSourceConflict,
    queueDocumentSave,
    t,
  ]);

  const flushLatestPageEditsRef = useRef(flushLatestPageEdits);
  flushLatestPageEditsRef.current = flushLatestPageEdits;
  const focusTitleEndRef = useRef(focusTitleEnd);
  focusTitleEndRef.current = focusTitleEnd;
  const pageEditorSessionRef = useRef<PageEditorSession | null>(null);
  if (!pageEditorSessionRef.current) {
    pageEditorSessionRef.current = {
      flush: async () => {
        try {
          await flushLatestPageEditsRef.current();
        } catch {
          throw new Error(t("editor.pageSaveBeforeNavigationFailed"));
        }
      },
      focusTitle: () => focusTitleEndRef.current(),
    };
  }
  const onSessionChangeRef = useRef(onSessionChange);
  onSessionChangeRef.current = onSessionChange;
  useEffect(() => {
    const notify = onSessionChangeRef.current;
    const session = pageEditorSessionRef.current;
    if (!notify || !session) return;
    notify(session);
    return () => notify(null);
  }, []);

  const focusTitleHandledRef = useRef(false);
  useEffect(() => {
    if (!focusTitle || !editorCanEdit || focusTitleHandledRef.current) return;
    focusTitleHandledRef.current = true;
    requestAnimationFrame(focusTitleEnd);
  }, [editorCanEdit, focusTitle, focusTitleEnd]);

  const joinFirstBodyBlockToTitle = useCallback(
    (text: string) => {
      const trimmed = text.replace(/\s+/g, " ").trim();
      if (trimmed) {
        const currentTitle = localTitleRef.current.trim();
        const nextTitle = currentTitle ? `${currentTitle} ${trimmed}` : trimmed;
        handleTitleChange(nextTitle);
      }
      requestAnimationFrame(focusTitleEnd);
    },
    [focusTitleEnd, handleTitleChange],
  );

  const handleTitlePaste = useCallback(
    (event: ClipboardEvent<HTMLTextAreaElement>) => {
      if (!documentCanonicalMutationsEnabled(editorCanEdit, isSuggesting))
        return;

      const pastedText = event.clipboardData.getData("text/plain");
      if (!pastedText) return;

      event.preventDefault();

      const textarea = event.currentTarget;
      const selectionStart = textarea.selectionStart;
      const selectionEnd = textarea.selectionEnd;
      const pastedTitle = normalizeTitleText(
        stripMarkdownHeadingPrefixFromTitlePaste(pastedText),
      );
      const nextTitle = `${localTitle.slice(0, selectionStart)}${pastedTitle}${localTitle.slice(selectionEnd)}`;
      const nextCaret = selectionStart + pastedTitle.length;

      handleTitleChange(nextTitle);
      requestAnimationFrame(() => {
        titleInputRef.current?.setSelectionRange(nextCaret, nextCaret);
      });
    },
    [editorCanEdit, handleTitleChange, isSuggesting, localTitle],
  );

  useEffect(() => {
    if (editorCanEdit && shouldFocusTitleRef.current) {
      shouldFocusTitleRef.current = false;
      requestAnimationFrame(() => titleInputRef.current?.focus());
    }
  });

  const toolbarBreadcrumbItems = useMemo(
    () =>
      documentEditorBreadcrumbNavigationItems(
        documentEditorBreadcrumbItems(
          document,
          localWorkspaceMode ? localDocuments : navigationPath,
        ),
        localDocuments,
        contentSpaces,
        {
          currentDocumentId: document.id,
          currentParentId: document.parentId,
          currentDatabaseSystemRole: document.database?.systemRole ?? null,
          catalogDocumentId: contentSpacesData?.catalogDocumentId ?? null,
          workspacesTitle: t("sidebar.workspaces"),
        },
        navigationPath,
      ),
    [
      contentSpaces,
      contentSpacesData?.catalogDocumentId,
      document,
      localDocuments,
      localWorkspaceMode,
      navigationPath,
      t,
    ],
  );

  const handleOpenToolbarBreadcrumb = useCallback<ToolbarBreadcrumbOpen>(
    (targetId, filesDatabaseId) => {
      const space = contentSpaces.find(
        (candidate) =>
          candidate.filesDocumentId === targetId ||
          (!!filesDatabaseId && candidate.filesDatabaseId === filesDatabaseId),
      );
      if (!space) {
        void navigate(`/page/${targetId}`, { flushSync: true });
        return;
      }
      void workspaceSelectionQueueRef
        .current(() =>
          selectContentSpace({
            space,
            syncApplicationState: (selected) =>
              setClientAppState(
                "content-space",
                {
                  spaceId: selected.id,
                  name: selected.name,
                  kind: selected.kind,
                  filesDatabaseId: selected.filesDatabaseId,
                },
                { requestSource: "content-breadcrumb" },
              ),
            persistSelection: setStoredSpaceId,
            openSpace: () => navigate(`/page/${targetId}`, { flushSync: true }),
          }),
        )
        .catch((error) => {
          toast.error(error instanceof Error ? error.message : String(error));
        });
    },
    [contentSpaces, navigate, setStoredSpaceId],
  );

  // While editing, Accept and Reject leave the Page editable: the server writes
  // each decision into the live copy, which merges it with what was typed.
  const decisionQueueActive =
    !isSuggesting &&
    collabEditorEnabled &&
    !!ydoc &&
    suggestionEditorIsolation.bindCanonicalYDoc;
  // Turns off Accept on an edit the server refused and shows why. A group's
  // refusal doesn't say which of its edits failed, so it marks nothing.
  const showUnplaceableEdit = (members: readonly ResourceSuggestion[]) => {
    const [first = null] = members;
    if (!first || !reviewedAsOne(members)) return;
    setUnplaceableSuggestionRevisions((current) => {
      const next = new Map(current);
      for (const { id, revision } of members) next.set(id, revision);
      return next;
    });
    setSelectedSuggestionId(first.id);
    setDiscussionPeekThreadId(null);
    setUtilityPanel("comments");
    setCommentsBrowseOpen(true);
  };
  const rememberAcceptInEditor = (
    key: string,
    saved?: readonly ResourceSuggestion[],
  ) => {
    const controller = editorHistoryControllerRef.current;
    if (
      !controller ||
      editorHistoryControllerDocumentIdRef.current !== documentId
    )
      return;
    const pieces = acceptedPieces(saved ?? []);
    if (saved && !pieces.length) return;
    undoableAcceptsRef.current = rememberAccept(undoableAcceptsRef.current, {
      key,
      documentId,
      pieces,
      marker: controller.undoMarker(),
      saving: !saved,
    });
  };
  const rememberRedoInEditor = (
    key: string,
    reopened: readonly ResourceSuggestion[],
    positionBeforeUndo: string | null,
  ) => {
    const controller = editorHistoryControllerRef.current;
    if (
      !controller ||
      editorHistoryControllerDocumentIdRef.current !== documentId
    )
      return;
    redoableAcceptsRef.current = rememberRedo(
      redoableAcceptsRef.current,
      {
        key,
        documentId,
        pieces: reopened
          .map(({ id, revision }) => ({ id, revision }))
          .reverse(),
        position: controller.historyPosition(),
      },
      positionBeforeUndo,
    );
  };
  const forgetPageAcceptRedos = () => {
    redoableAcceptsRef.current = forgetPageRedos(
      redoableAcceptsRef.current,
      documentId,
    );
  };
  useSuggestionDecisionView(documentId, {
    failed: (entry, error) => {
      undoableAcceptsRef.current = forgetAccept(
        undoableAcceptsRef.current,
        entry.key,
      );
      void suggestionsQuery.refetch();
      if (isSuggestionStaleActionError(error))
        showUnplaceableEdit(entry.members);
    },
    decided: (entry, decided) => {
      if (entry.decision === "accepted")
        undoableAcceptsRef.current = settleAccept(
          undoableAcceptsRef.current,
          entry.key,
          acceptedPieces(decided),
        );
      if (
        entry.decision === "accepted" &&
        decided.every((suggestion) => suggestion.status === "accepted")
      )
        retainCommittedPresentationTransitions(decided);
      setLocallyCreatedSuggestions((current) => {
        const byId = new Map(current.map((item) => [item.id, item]));
        for (const suggestion of decided) byId.set(suggestion.id, suggestion);
        return [...byId.values()];
      });
      void suggestionsQuery.refetch();
    },
    catchUp: async () => (await requestCollabSync()).status === "synced",
    placements: async (suggestionIds) => {
      const placements = suggestionPlacementsRef.current?.(suggestionIds) ?? {};
      await flushBeforeSave(flushCollabUpdates);
      return placements;
    },
  });
  // Each decision is sent even if the editor closes or opens another Page
  // first; what it shows goes to whichever editor has its Page open then.
  const runQueuedDecision =
    (pageId: string) => async (entry: QueuedSuggestionDecision) => {
      const leave = () =>
        updateQueuedSuggestionDecisions(pageId, (queued) =>
          queued.filter((candidate) => candidate.key !== entry.key),
        );
      const single = entry.proposalId === null;
      let decided: ResourceSuggestion[];
      try {
        // An accept lands where this tab shows the words, read as it's sent.
        const placements =
          entry.decision === "accepted"
            ? ((await suggestionDecisionView(pageId)?.placements(
                entry.members.map((member) => member.id),
              )) ?? {})
            : {};
        if (entry.proposalId === null) {
          const member = singleDecisionMember(entry);
          if (!member) throw new Error("A single decision names one edit");
          const result = await decideSuggestion.mutateAsync({
            id: member.id,
            decision: entry.decision,
            idempotencyKey: globalThis.crypto.randomUUID(),
            observedBase: member.baseRevision,
            observedRevision: member.revision,
            placement: placements[member.id],
          });
          decided = [result.suggestion];
        } else {
          const observed = entry.members.map((member) => ({
            id: member.id,
            observedRevision: member.revision,
            observedBase: member.baseRevision,
          }));
          const decisionKey = JSON.stringify([
            entry.proposalId,
            entry.decision,
            observed,
          ]);
          const idempotencyKey =
            proposalDecisionKeysRef.current.get(decisionKey) ??
            globalThis.crypto.randomUUID();
          proposalDecisionKeysRef.current.set(decisionKey, idempotencyKey);
          const result = await decideSuggestionProposal.mutateAsync({
            proposalId: entry.proposalId,
            decision: entry.decision,
            idempotencyKey,
            members: observed.map((member) => ({
              ...member,
              placement: placements[member.id],
            })),
          });
          decided = result.suggestions;
        }
      } catch (error) {
        leave();
        suggestionDecisionView(pageId)?.failed(entry, error);
        const unplaceable = isSuggestionStaleActionError(error);
        const accepting = entry.decision === "accepted";
        const asOne = single || reviewedAsOne(entry.members);
        toast.error(
          t(
            asOne
              ? accepting
                ? "editor.suggestionAcceptFailed"
                : "editor.suggestionRejectFailed"
              : accepting
                ? "editor.proposalAcceptFailed"
                : "editor.proposalRejectFailed",
          ),
          {
            description: t(
              unplaceable
                ? asOne
                  ? "editor.suggestionUnplaceable"
                  : "editor.proposalUnplaceable"
                : asOne
                  ? "editor.suggestionDecisionReverted"
                  : "editor.proposalDecisionReverted",
            ),
          },
        );
        return;
      }
      const accepted = decided.filter(
        (suggestion) => suggestion.status === "accepted",
      );
      suggestionDecisionView(pageId)?.decided(entry, decided);
      // Accepting moves each asking thread's quote onto the new text.
      if (accepted.some((suggestion) => suggestionSourceThreadId(suggestion)))
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-comments", { documentId: pageId }],
        });
      if (accepted.length === 0) {
        leave();
        return;
      }
      // Keep showing the accepted text until this tab has the server's change.
      updateQueuedSuggestionDecisions(pageId, (queued) =>
        queued.map((candidate) =>
          candidate.key === entry.key
            ? { ...candidate, decision: "accepted", members: accepted }
            : candidate,
        ),
      );
      const view = suggestionDecisionView(pageId);
      if (!view || !(await view.catchUp()))
        void queryClient.invalidateQueries(documentQueryFilter(pageId));
      leave();
    };
  const queueSuggestionDecision = (
    proposalId: string | null,
    decision: SuggestionDecision,
    members: ResourceSuggestion[],
  ) => {
    if (showInlineComments) setPreserveInlineReviewSpace(true);
    const key = globalThis.crypto.randomUUID();
    if (decision === "accepted") rememberAcceptInEditor(key);
    enqueueSuggestionDecision(
      documentId,
      {
        key,
        proposalId,
        decision,
        members,
        beforeContent: document.content,
      },
      runQueuedDecision(documentId),
    );
  };
  const reopenAcceptInEditor = async (accept: UndoableAccept) => {
    focusAfterHoldRef.current =
      editorSelectionControllerRef.current?.captureTextSelection() ?? null;
    const positionBeforeUndo =
      editorHistoryControllerRef.current?.currentHistoryPosition() ?? null;
    reopeningAcceptRef.current = true;
    setReopeningAccept(true);
    setReopenedSuggestions((current) =>
      reopenedSuggestionsAtUndoStart(current, suggestionMarkdownRef.current),
    );
    try {
      const left = [...accept.pieces];
      const reopened: ResourceSuggestion[] = [];
      let failure: { error: unknown } | null = null;
      for (let piece = left.pop(); piece; piece = left.pop()) {
        const pieceId = piece.id;
        setReopeningPieceId(pieceId);
        setReopenedSuggestions((current) => ({
          ids: [...new Set([...(current?.ids ?? []), pieceId])],
          pageWhenUndoFinished: null,
        }));
        try {
          const result = await reopenSuggestion.mutateAsync({
            id: pieceId,
            observedRevision: piece.revision,
            idempotencyKey: `${accept.key}:${pieceId}`,
          });
          reopened.push(result.suggestion);
        } catch (error) {
          left.push(piece);
          failure = { error };
          setReopeningPieceId(null);
          setReopenedSuggestions(
            (current) =>
              current && {
                ...current,
                ids: current.ids.filter((id) => id !== pieceId),
              },
          );
          break;
        }
        const reopenedSoFar = [...reopened];
        setLocallyCreatedSuggestions((current) => {
          const byId = new Map(current.map((item) => [item.id, item]));
          for (const suggestion of reopenedSoFar)
            byId.set(suggestion.id, suggestion);
          return [...byId.values()];
        });
      }
      undoableAcceptsRef.current = settleAccept(
        undoableAcceptsRef.current,
        accept.key,
        failure && reopenFailureIsFinal(failure.error) ? [] : left,
      );
      if (failure)
        toast.error(t("editor.suggestionUndoAcceptFailed"), {
          description: isSuggestionStaleActionError(failure.error)
            ? t("editor.suggestionUndoAcceptEdited")
            : (failure.error as { errorCode?: unknown } | null)?.errorCode ===
                "suggestion_not_accepted"
              ? t("editor.suggestionUndoAcceptDecidedAgain")
              : (actionErrorMessage(failure.error) ?? t("empty.genericError")),
        });
      void suggestionsQuery.refetch();
      void queryClient.invalidateQueries({
        queryKey: [
          "action",
          "list-comments",
          { documentId: accept.documentId },
        ],
      });
      if (!reopened.length || accept.documentId !== documentId) return;
      if (isSuggesting) {
        suggestionDecisionGenerationRef.current += 1;
        await refreshSuggestionDecisionDocument(true, "single-other");
      } else if ((await requestCollabSync()).status !== "synced")
        void queryClient.invalidateQueries(documentQueryFilter(documentId));
      rememberRedoInEditor(accept.key, reopened, positionBeforeUndo);
    } finally {
      reopeningAcceptRef.current = false;
      setReopeningAccept(false);
      setReopeningPieceId(null);
      const pageWhenUndoFinished = suggestionMarkdownRef.current;
      setReopenedSuggestions(
        (current) => current && { ...current, pageWhenUndoFinished },
      );
    }
  };
  const nextAcceptUndo = (): UndoAfterAccept => {
    const controller = editorHistoryControllerRef.current;
    if (
      !controller ||
      editorHistoryControllerDocumentIdRef.current !== documentId
    )
      return { kind: "history" };
    return undoAfterAccept(
      undoableAcceptsRef.current,
      documentId,
      controller.currentUndoMarker(),
    );
  };
  const canUndoAccept =
    reopeningAcceptRef.current || nextAcceptUndo().kind !== "history";
  undoBeforeHistoryRef.current = () => {
    if (reopeningAcceptRef.current) return true;
    const next = nextAcceptUndo();
    if (next.kind === "history") return false;
    if (
      next.kind === "reopen" &&
      !suggestionDecisionInFlightRef.current &&
      !proposalDecisionInFlightRef.current &&
      queuedSuggestionDecisions(documentId).length === 0
    )
      void reopenAcceptInEditor(next.accept);
    return true;
  };
  const suggestionDecisionQueued = (suggestionId: string) =>
    queuedSuggestionDecisions(documentId).some((entry) =>
      entry.members.some((member) => member.id === suggestionId),
    );

  const decideSingleSuggestion = async (
    target: ResourceSuggestion | DraftSuggestion,
    decision: SuggestionDecision,
  ) => {
    const draft = "durability" in target ? target : null;
    const saved = "durability" in target ? null : target;
    if (decisionQueueActive && saved) {
      if (
        suggestionDecisionQueued(saved.id) ||
        commentAiWorkingOnSource(saved) ||
        startingSuggestionRef.current ||
        pendingSuggestionDecision ||
        pendingProposalDecision ||
        isSubmittingSuggestions
      )
        return;
      queueSuggestionDecision(null, decision, [saved]);
      return;
    }
    if (
      queuedSuggestionDecisions(documentId).length > 0 ||
      suggestionDecisionInFlightRef.current ||
      proposalDecisionInFlightRef.current ||
      pendingSuggestionDecision ||
      pendingProposalDecision ||
      decideSuggestion.isPending ||
      decideSuggestionProposal.isPending ||
      isSubmittingSuggestions ||
      (saved && commentAiWorkingOnSource(saved)) ||
      (draft && !isSuggesting)
    )
      return;
    suggestionDecisionInFlightRef.current = true;
    suggestionDecisionGenerationRef.current += 1;
    const decisionGeneration = suggestionDecisionGenerationRef.current;
    const continueSuggesting = isSuggesting;
    // The decision shows at once. In Suggesting mode the draft saves first,
    // and the decision goes to the suggestion that save leaves.
    if (showInlineComments) setPreserveInlineReviewSpace(true);
    activeSuggestionDecisionIdRef.current = target.id;
    const draftOperation = draft?.operations[0];
    setPendingSuggestionDecision({
      suggestion: saved ?? {
        id: target.id,
        status: "pending",
        operations: target.operations,
      },
      draftKey: draftOperation
        ? suggestionOperationKey(draftOperation)
        : undefined,
      decision,
      continueSuggesting,
      optimistic: true,
      readbackContent: null,
    });
    setDecisionRefreshFailed(false);
    let observedSuggestion = saved;
    if (continueSuggesting) {
      const persisted = await flushSuggestionDraft({ keepMode: true });
      if (
        decisionGeneration !== suggestionDecisionGenerationRef.current ||
        documentId !== suggestionDecisionDocumentIdRef.current
      )
        return;
      observedSuggestion = persisted
        ? suggestionToDecideAfterSave(
            persisted,
            target,
            suggestionBaseRef.current?.existingSuggestion ?? null,
          )
        : null;
    }
    if (!observedSuggestion) {
      activeSuggestionDecisionIdRef.current = null;
      setPendingSuggestionDecision(null);
      suggestionDecisionInFlightRef.current = false;
      return;
    }
    const decided = observedSuggestion;
    activeSuggestionDecisionIdRef.current = decided.id;
    setPendingSuggestionDecision((current) =>
      current?.suggestion.id === target.id
        ? { ...current, suggestion: decided }
        : current,
    );
    // Saved, a draft joins the session's other edits in one group; selecting
    // it keeps that group open, so their cards stay on screen.
    if (draft) setSelectedSuggestionId(decided.id);
    let result: Awaited<ReturnType<typeof decideSuggestion.mutateAsync>>;
    try {
      result = await decideSuggestion.mutateAsync({
        id: decided.id,
        decision,
        idempotencyKey: globalThis.crypto.randomUUID(),
        observedBase: decided.baseRevision,
        observedRevision: decided.revision,
      });
    } catch (error) {
      if (
        decisionGeneration !== suggestionDecisionGenerationRef.current ||
        documentId !== suggestionDecisionDocumentIdRef.current
      )
        return;
      activeSuggestionDecisionIdRef.current = null;
      setPendingSuggestionDecision(null);
      setDecisionRefreshFailed(false);
      suggestionDecisionInFlightRef.current = false;
      const unplaceable = isSuggestionStaleActionError(error);
      if (unplaceable) showUnplaceableEdit([decided]);
      toast.error(
        t(unplaceable ? "editor.toolbar.conflict" : "empty.genericError"),
        {
          description: unplaceable
            ? t("editor.suggestionUnplaceable")
            : (actionErrorMessage(error) ?? t("empty.genericError")),
        },
      );
      return;
    }
    if (
      decisionGeneration !== suggestionDecisionGenerationRef.current ||
      documentId !== suggestionDecisionDocumentIdRef.current
    )
      return;
    if (decision === "accepted" && result.suggestion.status === "accepted")
      retainCommittedPresentationTransitions([result.suggestion]);
    if (result.suggestion.status !== decision) {
      const lock = singleSuggestionDecisionLockAfterMismatch(
        {
          inFlight: suggestionDecisionInFlightRef.current,
          activeSuggestionId: activeSuggestionDecisionIdRef.current,
        },
        decision,
        result.suggestion.status,
      );
      suggestionDecisionInFlightRef.current = lock.inFlight;
      activeSuggestionDecisionIdRef.current = lock.activeSuggestionId;
      setPendingSuggestionDecision((current) =>
        current?.suggestion.id === decided.id
          ? {
              ...current,
              suggestion: result.suggestion,
              optimistic: false,
            }
          : current,
      );
    }
    setLocallyCreatedSuggestions((current) => {
      const byId = new Map(
        current.map((candidate) => [candidate.id, candidate]),
      );
      byId.set(result.suggestion.id, result.suggestion);
      return [...byId.values()];
    });
    void suggestionsQuery.refetch();
    // Accepting moves the asking thread's quote onto the new text.
    if (
      result.suggestion.status === "accepted" &&
      suggestionSourceThreadId(result.suggestion)
    ) {
      void queryClient.invalidateQueries({
        queryKey: ["action", "list-comments", { documentId }],
      });
    }
    await refreshSuggestionDecisionDocument(
      continueSuggesting,
      result.suggestion.status === "accepted"
        ? "single-accepted"
        : "single-other",
    );
    if (decision === "accepted")
      rememberAcceptInEditor(globalThis.crypto.randomUUID(), [
        result.suggestion,
      ]);
  };

  const decideSuggestionProposalInEditor = async (
    proposalId: string,
    decision: SuggestionDecision,
    members: ResourceSuggestion[],
    exactMembers = false,
  ) => {
    if (members.some((member) => suggestionBlocksFieldId(member))) {
      await fieldSuggestions.decideProposal(proposalId, decision, members);
      return;
    }
    if (decisionQueueActive) {
      if (
        members.length === 0 ||
        members.some(commentAiWorkingOnSource) ||
        members.some((member) => suggestionDecisionQueued(member.id)) ||
        startingSuggestionRef.current ||
        pendingSuggestionDecision ||
        pendingProposalDecision ||
        isSubmittingSuggestions
      )
        return;
      queueSuggestionDecision(proposalId, decision, members);
      return;
    }
    if (
      queuedSuggestionDecisions(documentId).length > 0 ||
      proposalDecisionInFlightRef.current ||
      suggestionDecisionInFlightRef.current ||
      pendingSuggestionDecision ||
      pendingProposalDecision ||
      decideSuggestion.isPending ||
      decideSuggestionProposal.isPending ||
      isSubmittingSuggestions ||
      members.length === 0 ||
      members.some(commentAiWorkingOnSource)
    )
      return;
    proposalDecisionInFlightRef.current = true;
    suggestionDecisionGenerationRef.current += 1;
    const decisionGeneration = suggestionDecisionGenerationRef.current;
    const continueSuggesting = isSuggesting;
    setProposalDecisionReadbackDivergence(null);
    setPendingProposalDecision({
      generation: decisionGeneration,
      continueSuggesting,
      requestedDecision: decision,
      accepted: decision === "accepted",
      members,
      beforeContent: document.content,
      readbackContent: null,
    });
    let awaitingReadback = false;
    let currentMembers = members;
    try {
      if (continueSuggesting) {
        const persisted = await flushSuggestionDraft({ keepMode: true });
        if (!persisted) return;
        const refreshed = await suggestionsQuery.refetch();
        if (
          decisionGeneration !== suggestionDecisionGenerationRef.current ||
          documentId !== suggestionDecisionDocumentIdRef.current
        )
          return;
        if (refreshed.isError || !refreshed.data)
          throw (
            refreshed.error ?? new Error("Could not refresh proposal edits")
          );
        const refreshedMembers = refreshedProposalMembers(
          refreshed.data.suggestions,
          proposalId,
          members,
          exactMembers,
        );
        if (!refreshedMembers) {
          toast.error(t("editor.toolbar.conflict"), {
            description: t("editor.suggestionAmendmentResolved"),
          });
          return;
        }
        currentMembers = refreshedMembers;
        setPendingProposalDecision((current) =>
          current?.generation === decisionGeneration
            ? { ...current, members: currentMembers }
            : current,
        );
      }
      const observed = currentMembers.map((member) => ({
        id: member.id,
        observedRevision: member.revision,
        observedBase: member.baseRevision,
      }));
      const decisionKey = JSON.stringify([proposalId, decision, observed]);
      const idempotencyKey =
        proposalDecisionKeysRef.current.get(decisionKey) ??
        globalThis.crypto.randomUUID();
      proposalDecisionKeysRef.current.set(decisionKey, idempotencyKey);
      if (
        decisionGeneration !== suggestionDecisionGenerationRef.current ||
        documentId !== suggestionDecisionDocumentIdRef.current
      )
        return;
      if (showInlineComments) setPreserveInlineReviewSpace(true);
      const result = await decideSuggestionProposal.mutateAsync({
        proposalId,
        decision,
        idempotencyKey,
        members: observed,
      });
      if (
        decisionGeneration !== suggestionDecisionGenerationRef.current ||
        documentId !== suggestionDecisionDocumentIdRef.current
      )
        return;
      if (
        decision === "accepted" &&
        result.suggestions.every((member) => member.status === "accepted")
      )
        retainCommittedPresentationTransitions(result.suggestions);
      setLocallyCreatedSuggestions((current) => {
        const byId = new Map(current.map((item) => [item.id, item]));
        for (const suggestion of result.suggestions)
          byId.set(suggestion.id, suggestion);
        return [...byId.values()];
      });
      setPendingProposalDecision((current) =>
        current?.generation === decisionGeneration
          ? {
              ...current,
              accepted:
                decision === "accepted" &&
                result.suggestions.every(
                  (suggestion) => suggestion.status === "accepted",
                ),
            }
          : current,
      );
      void suggestionsQuery.refetch();
      if (
        result.suggestions.some(
          (suggestion) =>
            suggestion.status === "accepted" &&
            suggestionSourceThreadId(suggestion),
        )
      ) {
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-comments", { documentId }],
        });
      }
      awaitingReadback = true;
      const readback = await refreshSuggestionDecisionDocument(
        continueSuggesting,
        decision === "accepted" ? "proposal-accepted" : "proposal-other",
      );
      if (readback.status === "refreshed") {
        awaitingReadback = false;
        setPendingProposalDecision((current) =>
          current?.generation === decisionGeneration
            ? { ...current, readbackContent: readback.document.content }
            : current,
        );
      }
      if (decision === "accepted")
        rememberAcceptInEditor(
          globalThis.crypto.randomUUID(),
          result.suggestions,
        );
    } catch (error) {
      if (
        decisionGeneration !== suggestionDecisionGenerationRef.current ||
        documentId !== suggestionDecisionDocumentIdRef.current
      )
        return;
      void suggestionsQuery.refetch();
      const unplaceable = isSuggestionStaleActionError(error);
      if (unplaceable) showUnplaceableEdit(currentMembers);
      toast.error(
        t(unplaceable ? "editor.toolbar.conflict" : "empty.genericError"),
        {
          description: unplaceable
            ? reviewedAsOne(members)
              ? t("editor.suggestionUnplaceable")
              : t("editor.proposalUnplaceable")
            : (actionErrorMessage(error) ?? t("empty.genericError")),
        },
      );
    } finally {
      if (
        decisionGeneration === suggestionDecisionGenerationRef.current &&
        documentId === suggestionDecisionDocumentIdRef.current
      ) {
        if (
          !awaitingReadback &&
          decisionGeneration === suggestionDecisionGenerationRef.current
        )
          setPendingProposalDecision((current) =>
            current?.readbackContent === null ? null : current,
          );
        proposalDecisionInFlightRef.current = false;
      }
    }
  };
  const redoAcceptBlocked = (members: readonly ResourceSuggestion[]) =>
    suggestionDecisionInFlightRef.current ||
    proposalDecisionInFlightRef.current ||
    queuedSuggestionDecisions(documentId).length > 0 ||
    startingSuggestionRef.current ||
    !!pendingSuggestionDecision ||
    !!pendingProposalDecision ||
    isSubmittingSuggestions ||
    decideSuggestion.isPending ||
    decideSuggestionProposal.isPending ||
    members.some(commentAiWorkingOnSource);
  const redoAcceptInEditor = (
    redo: RedoableAccept,
    members: ResourceSuggestion[] | null,
  ) => {
    redoableAcceptsRef.current = forgetRedo(
      redoableAcceptsRef.current,
      redo.key,
    );
    const first = members?.[0];
    if (!members || !first) {
      toast.error(
        t(
          redo.pieces.length > 1
            ? "editor.proposalAcceptFailed"
            : "editor.suggestionAcceptFailed",
        ),
        { description: t("editor.suggestionRedoAcceptChanged") },
      );
      showRedoForgotten();
      return;
    }
    if (!decisionQueueActive)
      focusAfterHoldRef.current =
        editorSelectionControllerRef.current?.captureTextSelection() ?? null;
    if (members.length === 1 || !first.proposalId)
      void decideSingleSuggestion(first, "accepted");
    else
      void decideSuggestionProposalInEditor(
        first.proposalId,
        "accepted",
        members,
        true,
      );
  };
  const nextAcceptRedo = (): RedoAfterUndo => {
    const controller = editorHistoryControllerRef.current;
    if (
      !controller ||
      editorHistoryControllerDocumentIdRef.current !== documentId
    )
      return { kind: "history" };
    return redoAfterUndo(
      redoableAcceptsRef.current,
      documentId,
      controller.currentHistoryPosition(),
    );
  };
  const canRedoAccept =
    !reopeningAcceptRef.current && nextAcceptRedo().kind !== "history";
  redoBeforeHistoryRef.current = () => {
    if (reopeningAcceptRef.current) return true;
    const next = nextAcceptRedo();
    if (next.kind === "history") return false;
    const members = redoMembers(next.redo, savedSuggestionsRef.current);
    if (!redoAcceptBlocked(members ?? []))
      redoAcceptInEditor(next.redo, members);
    return true;
  };

  const renderCommentsSidebar = (
    visibleThreadId?: string | null,
    alignToAnchors = hasInlineCommentSpace,
    presentation: "inline" | "history" = "inline",
    surface?: "rail" | "popover" | "panel",
    /** Just this Property's threads and new Comment, under its row in Info. */
    infoProperty?: string,
  ) => (
    <CommentsSidebar
      compact={!hasInlineCommentSpace}
      replyDrafts={replyDrafts}
      pageComposerRef={pagePanelComposerRef}
      documentId={documentId}
      highlightsVisible={showCommentIndicators}
      onHighlightsVisibleChange={
        presentation === "history" ? setShowCommentIndicators : undefined
      }
      headToolsContainer={
        presentation === "history" ? pagePanelHeadTools : undefined
      }
      threads={
        infoProperty
          ? infoPropertyId === infoProperty
            ? (threads ?? []).filter(
                (thread) => thread.property?.propertyId === infoProperty,
              )
            : []
          : presentation === "history"
            ? documentEditorCommentThreads(threads)
            : clipRailThreads.length
              ? [...blockFieldComments.railThreads, ...clipRailThreads]
              : blockFieldComments.railThreads
      }
      documentProperties={discussionProperties}
      isLoading={commentsLoading}
      pendingComment={
        infoProperty
          ? pendingComment?.property?.propertyId === infoProperty
            ? pendingComment
            : null
          : presentation === "history" || blockFieldComments.pendingVisible
            ? pagePendingComment
            : null
      }
      pendingTargetValid={pendingCommentTargetValid}
      onPendingChange={changePendingComment}
      onPendingDone={(id, threadId) => {
        if (!completePendingComment(id)) return;
        if (infoProperty) {
          // Info stays, a posted thread joining the others under the row.
          if (threadId) setInfoPropertyId(infoProperty);
          focusInfoPropertyControl(infoProperty);
        } else if (threadId) {
          setSelectedThreadId(threadId);
        } else if (!hasInlineCommentSpace) {
          setUtilityPanel(null);
        }
      }}
      scrollContainerRef={scrollContainerRef}
      activeThreadId={activeThreadId}
      // A new Comment waiting under another Property leaves the open one's
      // selected thread, and the reply open on it, alone.
      selectedThreadId={
        infoProperty && infoPropertyId !== infoProperty
          ? null
          : selectedThreadId
      }
      onActivateThread={(threadId) =>
        infoProperty
          ? selectInfoThread(threadId)
          : activateCommentThread(threadId, presentation === "history")
      }
      activeSuggestionId={editingSuggestionId ?? selectedSuggestionId}
      unplaceableSuggestionRevisions={unplaceableSuggestionRevisions}
      focusSuggestionId={focusSuggestionId}
      onSuggestionFocused={() => setFocusSuggestionId(null)}
      focusPageComposer={presentation === "history" && focusPageComposer}
      onPageComposerFocused={() => setFocusPageComposer(false)}
      hoveredSuggestionId={hoveredSuggestionId ?? editingSuggestionId}
      anchoredSuggestionIds={reviewAnchoredSuggestionIds}
      onActivateSuggestion={activateSuggestionOrThread}
      onSelectedThreadChange={setSelectedThreadId}
      onShowThreadSubject={
        presentation === "history" ? showThreadSubject : undefined
      }
      onHoveredThreadChange={setHoveredThreadId}
      hoveredThreadId={hoveredThreadId}
      currentUserEmail={session?.email}
      currentUserName={session?.name}
      currentUserOrgId={session?.orgId}
      canComment={canComment}
      canResolve={canEdit}
      alignToAnchors={alignToAnchors}
      forceVisible
      suggestions={
        presentation === "history"
          ? reviewSuggestions
          : blockFieldComments.railSuggestions
      }
      awaitedSuggestionIds={awaitedSuggestionIds}
      unreadableSuggestionIds={unreadableSuggestionIds}
      onRetrySuggestionRead={retrySuggestionRead}
      draftSuggestions={
        presentation === "history"
          ? reviewDraftSuggestions
          : blockFieldComments.railDraftSuggestions
      }
      onMaterializeDraft={async (draft) => {
        if (suggestionBlocksFieldId(draft)) {
          const suggestion = await fieldSuggestions.materializeDraft(draft);
          if (suggestion) setSelectedSuggestionId(suggestion.id);
          return suggestion;
        }
        const persisted = await flushSuggestionDraft({ keepMode: true });
        if (!persisted) return null;
        const suggestion = materializedSuggestionForDraft(persisted, draft);
        if (suggestion) setSelectedSuggestionId(suggestion.id);
        return suggestion ?? null;
      }}
      canDecideSuggestions={canEdit}
      // Accepting a tab's suggestion writes the Collection's field.
      canDecideFieldSuggestions={pagePropertiesInScope?.canEditValues === true}
      decidingSuggestion={(suggestionId) =>
        fieldSuggestions.decidingSuggestion(suggestionId) ||
        isSubmittingSuggestions ||
        isStartingSuggestion ||
        !!pendingSuggestionDecision ||
        !!pendingProposalDecision ||
        (decisionQueueActive
          ? queuedDecisions.some((entry) =>
              entry.members.some((member) => member.id === suggestionId),
            )
          : decideSuggestion.isPending ||
            decideSuggestionProposal.isPending ||
            queuedDecisions.length > 0)
      }
      onStepThreadSuggestion={stepThreadSuggestion}
      onDecideSuggestionProposal={(
        proposalId,
        decision,
        members,
        exactMembers,
      ) => {
        forgetPageAcceptRedos();
        return decideSuggestionProposalInEditor(
          proposalId,
          decision,
          members,
          exactMembers,
        );
      }}
      onDecideSuggestion={(suggestion, decision) => {
        forgetPageAcceptRedos();
        if (suggestionBlocksFieldId(suggestion))
          void fieldSuggestions.decide(suggestion, decision);
        else void decideSingleSuggestion(suggestion, decision);
      }}
      onDecideDraftSuggestion={(suggestion, decision) => {
        forgetPageAcceptRedos();
        if (suggestionBlocksFieldId(suggestion))
          void fieldSuggestions.decide(suggestion, decision);
        else void decideSingleSuggestion(suggestion, decision);
      }}
      canSuggest={canSuggest}
      commentAi={commentAi}
      visibleThreadId={visibleThreadId}
      presentation={presentation}
      surface={surface}
      underSubject={!!infoProperty}
      onClose={surface === "popover" ? handleEditorEscape : undefined}
    />
  );
  const defaultIconKind = documentEditorDefaultIconKind(document);
  const isDatabasePage = Boolean(document.database);
  const pageFullWidth =
    host === "page" && !isDatabasePage && Boolean(document.fullWidth);
  const showNewPageStartingPoints =
    host === "page" &&
    !isDatabasePage &&
    editorCanEdit &&
    !isSuggesting &&
    !isStartingSuggestion &&
    !mcpDirectoryWidgetReadOnly &&
    !bodyHydrationError &&
    !awaitingLiveCopy &&
    isEffectivelyEmptyDocumentContent(localContent) &&
    isEffectivelyEmptyDocumentContent(document.content);
  const iconRow: DocumentEditorIconRow = document.icon
    ? "icon"
    : canEdit && !isSuggesting
      ? "add"
      : "none";
  useEffect(() => {
    if (host === "page" && !isDatabasePage) {
      rememberPageIconRow(documentId, iconRow);
    }
  }, [documentId, host, iconRow, isDatabasePage]);
  const defaultIcon =
    defaultIconKind === "database" ? (
      <IconDatabase className="size-12" aria-hidden="true" />
    ) : undefined;
  const exportTitle = isInitializedRef.current ? localTitle : document.title;
  const exportContent = isInitializedRef.current
    ? localContent
    : document.content;
  const openPanelTabRef = useRef(openPanelTab);
  openPanelTabRef.current = openPanelTab;
  const pageChecks = usePageChecks({
    documentId,
    enabled: canComment && host === "page",
    canEdit,
    markdown: exportContent,
    isSaved: () =>
      lastSavedContentRef.current.content === localContentRef.current,
    openInfo: () => {
      if (openPanelTabRef.current !== "info") handlePagePanelChange("info");
    },
    prefillComment: prefillPendingComment,
  });
  const showBacklinks = useCallback(() => {
    if (openPanelTabRef.current !== "info") handlePagePanelChange("info");
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const section = pagePanelRef.current?.querySelector<HTMLElement>(
          "[data-document-backlinks]",
        );
        if (!section) return;
        section.scrollIntoView({
          block: "start",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "auto"
            : "smooth",
        });
        section
          .querySelector<HTMLElement>("[data-document-backlink]")
          ?.focus({ preventScroll: true });
      }),
    );
  }, [handlePagePanelChange]);
  const pagePanelBody =
    pagePanel.rendered === "info" ? (
      <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
        <PropertyCommentsContext.Provider
          value={{
            ...propertyComments,
            startComment: startInfoPropertyComment,
            inline: {
              openPropertyId: infoPropertyId,
              revealKey: pendingReveal?.key,
              toggle: toggleInfoProperty,
              renderThreads: (propertyId) =>
                renderCommentsSidebar(
                  undefined,
                  false,
                  "inline",
                  "panel",
                  propertyId,
                ),
            },
          }}
        >
          <DocumentInfoPanel
            document={document}
            documentContent={exportContent}
            additionalBlockContents={additionalBlockContents}
            databaseId={databaseId}
            databaseDocumentId={databaseDocumentId}
            rowView={rowView}
            rowViewPending={addressRowView.pending}
            canEdit={editorCanEdit}
            onSaveDescription={(description) =>
              persistDocumentUpdates({ description })
            }
            checks={<PageChecksSection />}
          />
        </PropertyCommentsContext.Provider>
      </div>
    ) : pagePanel.rendered === "comments" ? (
      <CommentHistoryScrollContainer className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
        {renderCommentsSidebar(undefined, false, "history")}
      </CommentHistoryScrollContainer>
    ) : null;

  const page = (
    <BlockRegistryProvider
      registry={contentBlockRegistry}
      ctx={blockRenderContext}
    >
      {isLinkedLocalSourceDocument && editorCanEdit ? (
        <LinkedLocalDocumentAgentBridge
          document={document}
          getEditorSnapshot={getLinkedLocalEditorSnapshot}
          onPersisted={handleLinkedLocalAgentPersistence}
        />
      ) : null}
      <T3AgentRequestSync documentId={documentId} />
      <div
        ref={documentLayoutRef}
        className="relative grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)] overflow-hidden"
        data-document-print-root
        data-page-editor-owner={pageEditorOwner}
        onClickCapture={(event) => {
          const target = event.target as HTMLElement | null;
          // React bubbles portal clicks (the @ menu, emoji picker, model menu)
          // through this tree even though they render outside it. Those are
          // interactions with an open comment, not clicks on the page.
          if (target && !event.currentTarget.contains(target)) return;
          const threadId = commentThreadAt(
            target,
            hoveredThreadId ?? selectedThreadId,
          );
          if (threadId) {
            activateCommentThread(threadId);
            return;
          }
          if (
            target?.closest(
              "[data-comments-sidebar], [data-comments-history], [data-comment-menu], [data-document-utility-panel], [data-discussion-peek]",
            )
          ) {
            return;
          }
          dismissCommentFocus();
        }}
        {...commentThreadHoverHandlers(
          hoveredThreadId ?? selectedThreadId,
          setHoveredThreadId,
        )}
      >
        <div className="col-span-2 min-w-0">
          <DocumentToolbar
            compact={host === "preview"}
            pageEditorOwner={pageEditorOwner}
            documentId={documentId}
            documentTitle={exportTitle}
            documentContent={exportContent}
            databaseExportContext={databaseExportContext}
            breadcrumbItems={
              host === "page"
                ? toolbarBreadcrumbItems.map((item) =>
                    item.id === documentId
                      ? { ...item, title: exportTitle }
                      : item,
                  )
                : []
            }
            documentUpdatedAt={document.updatedAt}
            prepareHistoryRestore={prepareHistoryRestore}
            historyRestoreReady={
              historyRestoreReady &&
              (Boolean(document.database) || editorHistoryControllerReady)
            }
            onHistoryRestored={handleHistoryRestored}
            restoreUnavailableReason={
              isLinkedLocalSourceDocument
                ? t("editor.historyLinkedLocalRestoreUnavailable")
                : undefined
            }
            activeUsers={activeUsers}
            agentPresent={agentPresent}
            agentActive={agentActive}
            currentUserEmail={session?.email}
            canEdit={editorCanEdit}
            canShare={!mcpDirectoryWidgetReadOnly || canEdit}
            readOnly={mcpDirectoryWidgetReadOnly}
            hideFromSearch={document.hideFromSearch}
            agentLevel={
              document.agentLevel ??
              (document.agentTextLocked ? "comment" : "edit")
            }
            canManageAgentTextLock={Boolean(document.canManage)}
            source={document.source}
            canDelete={canDelete}
            deletePending={
              deleteDocument.isPending || deleteContentDatabase.isPending
            }
            onDelete={handleDeleteDocument}
            isFavorite={document.isFavorite}
            onToggleFavorite={handleToggleFavorite}
            fullWidth={
              host === "page" &&
              !isDatabasePage &&
              canEdit &&
              !mcpDirectoryWidgetReadOnly
                ? pageFullWidth
                : undefined
            }
            utilityPanel={openPanelTab}
            pageChecksCount={<PageChecksPill />}
            checksToLookAt={
              pageChecks.actions.enabled
                ? pageChecksToLookAt(
                    pageChecks.state.checks,
                    pageChecks.state.live,
                  )
                : 0
            }
            openCommentCount={openCommentCount}
            onUtilityPanelChange={handlePagePanelChange}
            showAgentTab={showAgentTab}
            panelId={pagePanelId}
            showCommentsControl={showCommentsTab}
            commentsTriggerRef={commentsHistoryTriggerRef}
            utilityPanelFocusFallbackRef={utilityPanelFocusFallbackRef}
            onOpenBreadcrumbItem={
              host === "page" ? handleOpenToolbarBreadcrumb : undefined
            }
            canUndo={
              canUndoAccept ||
              (isSuggesting
                ? editorHistoryStateRef.current.canUndo
                : editorHistoryState.canUndo)
            }
            canRedo={
              !reopeningAccept &&
              (canRedoAccept ||
                (isSuggesting
                  ? editorHistoryStateRef.current.canRedo
                  : editorHistoryState.canRedo))
            }
            onUndo={() => {
              if (!undoBeforeHistoryRef.current())
                editorHistoryControllerRef.current?.undo();
            }}
            onRedo={() => {
              if (!reopeningAcceptRef.current)
                editorHistoryControllerRef.current?.redo();
            }}
            canSuggest={canSuggest}
            suggesting={isSuggesting}
            editorEscapeTargetRef={editorEscapeTargetRef}
            onCaptureEditorSelection={capturePageActionsSelection}
            onPreserveEditorSelection={preservePageActionsSelection}
            onRestoreEditorSelection={restorePageActionsSelection}
            onSuggestingChange={(next) => {
              void handleSuggestionModeChange(next);
            }}
            onImport={canImportPages ? openImport : undefined}
          />
        </div>
        <div
          className={cn(
            "col-start-1 row-start-2 flex min-h-0 min-w-0 flex-col",
            host === "preview" &&
              "[&>:first-child:not([data-document-print-scroll])]:mt-16 sm:[&>:first-child:not([data-document-print-scroll])]:mt-14",
          )}
          inert={pageUnderSheet || undefined}
        >
          <ContentImportDialog
            request={importRequest}
            parentId={documentId}
            parentTitle={exportTitle}
            onClose={closeImport}
          />
          {!isLocalFileDocument && !mcpDirectoryWidgetReadOnly ? (
            <NotionConflictBanner documentId={documentId} canEdit={canEdit} />
          ) : null}

          {localSourceConflict ? (
            <div
              className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-4 py-2 text-sm"
              role="alert"
              data-local-source-conflict
            >
              <span className="me-auto">
                {t("editor.localFileChangedWithUnsavedEdits")}
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  void writeClipboardText(localSourceConflict.unsavedText).then(
                    (copied) => {
                      if (copied) {
                        toast.success(t("editor.unsavedTextCopied"));
                      } else {
                        toast.error(
                          t("editor.toolbar.clipboardAccessUnavailable"),
                        );
                      }
                    },
                  );
                }}
              >
                {t("editor.copyUnsavedText")}
              </Button>
              <Button type="button" size="sm" onClick={useDiskVersion}>
                {t("editor.useDiskVersion")}
              </Button>
            </div>
          ) : null}

          {documentReconcileConflict ? (
            <DocumentReconcileRecovery
              state={documentReconcileConflict}
              server={{
                title: document.title,
                content: document.content,
                updatedAt: document.updatedAt ?? null,
                revision: document.revision,
              }}
              canEdit={editorCanEdit}
              onKeepMine={handleResolveReconcile}
              onUseSaved={(base) => resolveLiveRecoveryDraft("use_saved", base)}
              onSaveSeparately={(base) =>
                resolveLiveRecoveryDraft("save_separately", base)
              }
              onCopy={copyLiveRecoveryDraft}
              onClose={focusEditorAfterRecoveryReview}
            />
          ) : null}

          {isSuggesting &&
          (!suggestionCapability.canStart ||
            suggestionDraftSaveFailed ||
            suggestionDraftConflicted) ? (
            <div
              className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-4 py-2 text-sm"
              role="alert"
              data-suggestion-amendment-conflict
            >
              <span className="me-auto">
                {t(
                  suggestionCapability.canStart && !suggestionDraftSaveFailed
                    ? "editor.suggestionAmendmentResolved"
                    : "editor.suggestionCreateFailed",
                )}
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  void writeClipboardText(suggestionDraft).then((copied) => {
                    if (copied) toast.success(t("editor.unsavedTextCopied"));
                    else
                      toast.error(
                        t("editor.toolbar.clipboardAccessUnavailable"),
                      );
                  });
                }}
              >
                {t("editor.copyUnsavedText")}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={discardConflictedSuggestionDraft}
              >
                {t("editor.discardSuggestionDraft")}
              </Button>
            </div>
          ) : null}

          {/* A tab's draft the server refused would keep the page suggesting,
              since leaving saves it first; discarding it lets the page go. */}
          {isSuggesting
            ? fieldSuggestions.refusedDrafts.map(({ fieldId, draft }) => (
                <div
                  key={fieldId}
                  className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-4 py-2 text-sm"
                  role="alert"
                  data-blocks-field-suggestion-refused={fieldId}
                >
                  <span className="me-auto">
                    <span className="font-medium">
                      {pageProperties?.find(
                        (property) => property.definition.id === fieldId,
                      )?.definition.name ?? ""}
                    </span>{" "}
                    {t("editor.suggestionCreateFailed")}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      void writeClipboardText(draft).then((copied) => {
                        if (copied)
                          toast.success(t("editor.unsavedTextCopied"));
                        else
                          toast.error(
                            t("editor.toolbar.clipboardAccessUnavailable"),
                          );
                      });
                    }}
                  >
                    {t("editor.copyUnsavedText")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void fieldSuggestions.discard(fieldId)}
                  >
                    {t("editor.discardSuggestionDraft")}
                  </Button>
                </div>
              ))
            : null}

          {localSourceMissing ? (
            <div
              className="border-b bg-muted/40 px-4 py-2 text-sm"
              role="alert"
              data-local-source-missing
            >
              {t("editor.localFileMissing")}
            </div>
          ) : null}

          {isLocalFileDocument && localSourceAccess === "unavailable" ? (
            <div
              className="border-b bg-muted/20 px-4 py-1.5 text-xs text-muted-foreground"
              role="status"
              data-local-source-read-only
            >
              {t("editor.localFileReadOnlySnapshot", {
                device: "Agent-Native Desktop",
                date: new Date(
                  document.source?.updatedAt ?? document.updatedAt,
                ).toLocaleString(),
              })}
            </div>
          ) : null}

          <SyncedPageBanner document={document} />

          {/* isolate makes the scroller its own stacking context. Safari
              misorders the layers inside a scroller that isn't one, so the
              Blocks field's sticky tab row could paint across the comment
              card even with the card on its own layer. */}
          <div
            ref={scrollContainerRef}
            className="isolate flex-1 min-h-0 min-w-0 overflow-auto flex flex-col"
            data-document-print-scroll
            onKeyDownCapture={cancelPaddingScrollRestore}
            onPointerDownCapture={cancelPaddingScrollRestore}
            onWheelCapture={cancelPaddingScrollRestore}
          >
            <div
              ref={scrollContentRef}
              className="relative flex min-h-full w-full min-w-0 flex-col"
              data-document-scroll-content
            >
              <div
                ref={pageColumnRef}
                className={cn(
                  "w-full min-w-0",
                  reserveInlineReviewSpace && "pr-80",
                  !isDatabasePage &&
                    DOCUMENT_EDITOR_COLUMN_CONTAINER_CLASS_NAME,
                )}
              >
                <div
                  className={documentEditorTitleRegionClassName(
                    Boolean(document.database),
                    host,
                    pageFullWidth,
                  )}
                >
                  <div
                    className={cn(
                      documentEditorIconRowClassName(host),
                      "flex items-end justify-between gap-2",
                      iconRow === "add" &&
                        !defaultIcon &&
                        DOCUMENT_EDITOR_ADD_ICON_ROW_CLASS_NAME,
                    )}
                  >
                    {documentCanonicalMutationsEnabled(
                      editorCanEdit,
                      isSuggesting,
                    ) ? (
                      <EmojiPicker
                        icon={document.icon}
                        assetScopeDocumentId={document.id}
                        defaultIcon={defaultIcon}
                        defaultIconLabel={
                          defaultIconKind === "database" ? "database" : "page"
                        }
                        onSelect={async (icon) => {
                          if (
                            !documentCanonicalMutationsEnabled(
                              editorCanEdit,
                              isSuggesting,
                            )
                          ) {
                            throw new Error(
                              t("editor.pageSaveBeforeNavigationFailed"),
                            );
                          }
                          const updates = metadataUpdatesWithPendingTitle(
                            { icon },
                            localTitleRef.current,
                            lastSavedTitleRef.current.title,
                          );
                          const saved = await persistDocumentUpdates(updates);
                          if (
                            isDocumentUpdateConflict(saved) ||
                            isDocumentUpdateSuperseded(saved) ||
                            isDocumentUpdatePreservationRequired(saved)
                          ) {
                            throw new Error(
                              t("editor.pageSaveBeforeNavigationFailed"),
                            );
                          }
                          adoptConfirmedSaveWatermarks({
                            saved,
                            savedAt:
                              saved?.updatedAt ?? new Date().toISOString(),
                            title: localTitleRef.current,
                            content: localContentRef.current,
                            updates,
                            lastSavedTitleRef,
                            lastSavedContentRef,
                          });
                        }}
                      />
                    ) : document.icon ? (
                      // Sized like the picker's button: a library icon draws
                      // only once its glyph loads.
                      <div className="flex size-14 items-center justify-center p-1 -ml-1">
                        <ContentIcon value={document.icon} size={48} />
                      </div>
                    ) : defaultIconKind === "database" ? (
                      <div className="-ml-1 flex size-14 items-center justify-center rounded-md text-muted-foreground">
                        <IconDatabase className="size-12" aria-hidden="true" />
                      </div>
                    ) : canEdit && !isSuggesting ? (
                      // An editor gets the "Add icon" button once the page
                      // syncs; its row is held so the title does not move.
                      <div className="h-7" aria-hidden="true" />
                    ) : null}
                    {host === "page" ? (
                      <BacklinkCount
                        documentId={documentId}
                        onOpen={showBacklinks}
                      />
                    ) : null}
                  </div>
                  <textarea
                    {...(host === "page" ? startupAnchor("title") : {})}
                    ref={titleInputRef}
                    rows={1}
                    wrap="soft"
                    value={localTitle}
                    onChange={(e) => {
                      if (!isSuggesting)
                        handleTitleChange(normalizeTitleText(e.target.value));
                    }}
                    onPaste={handleTitlePaste}
                    onFocus={() => {
                      titleFocusedRef.current = true;
                      onTitleFocused?.();
                    }}
                    onBlur={() => {
                      titleFocusedRef.current = false;
                    }}
                    onKeyDown={(e) => {
                      if (!editorCanEdit || isSuggesting) return;
                      if (e.key === "Enter") {
                        e.preventDefault();
                        visibleBlockFieldEditor(
                          documentLayoutRef.current,
                        )?.focus();
                      }
                    }}
                    aria-label={t("editor.documentTitle")}
                    placeholder={t("editor.title")}
                    readOnly={!editorCanEdit || isSuggesting}
                    style={{ fieldSizing: "content" } as any}
                    className={cn(
                      DOCUMENT_EDITOR_TITLE_CLASS_NAME,
                      "resize-none overflow-hidden border-none bg-transparent outline-none placeholder:text-muted-foreground/40",
                      host === "preview" || isDatabasePage
                        ? DOCUMENT_EDITOR_DATABASE_TITLE_SIZE_CLASS_NAME
                        : DOCUMENT_EDITOR_PAGE_TITLE_SIZE_CLASS_NAME,
                    )}
                  />
                </div>
                {builderArticleRow ? (
                  <BuilderArticleRowAutosaveRunner
                    documentId={documentId}
                    databaseId={builderArticleRow.definition.databaseId}
                    canEdit={editorCanEdit}
                  />
                ) : null}
                {host === "preview" &&
                document.databaseMembership &&
                !isLocalFileDocument ? (
                  <div className="mx-auto w-full max-w-3xl px-4 pb-3 sm:px-6">
                    <PropertyCommentsContext.Provider value={propertyComments}>
                      <DocumentProperties
                        documentId={documentId}
                        databaseId={
                          databaseId ??
                          document.databaseMembership.databaseId ??
                          null
                        }
                        databaseDocumentId={
                          databaseDocumentId ??
                          document.databaseMembership.databaseDocumentId ??
                          null
                        }
                        rowView={rowView}
                        rowViewPending={addressRowView.pending}
                        canEdit={editorCanEdit}
                        // Edit rights on the row's page wait on its live copy,
                        // which has no say over the collection's Properties.
                        schemaRowsExpected={
                          schemaRowsExpected &&
                          canEdit &&
                          !isGitHubSourceDocument &&
                          !collabInitializationFailed
                        }
                        // A syncing body, or a collection's own page, has no
                        // fields on screen to report it.
                        leaveReadFailureToPage={
                          !isDatabasePage &&
                          !mcpDirectoryWidgetReadOnly &&
                          !bodyHydrationPending &&
                          !bodyHydrationError
                        }
                        popoversPortalled={false}
                      />
                    </PropertyCommentsContext.Provider>
                  </div>
                ) : null}
                {document.database ? (
                  <div className={documentEditorDatabaseRegionClassName()}>
                    <DocumentDatabase
                      document={document}
                      foreground={foreground}
                      canEdit={canEdit}
                      canEditRowsOnly={widgetCanEditDatabaseRows}
                      viewId={viewId}
                      onExportContextChange={handleDatabaseExportContextChange}
                    />
                  </div>
                ) : null}

                {!isDatabasePage ? (
                  <div
                    {...(host === "page" ? startupAnchor("body") : {})}
                    data-content-page-body={host === "page" ? "" : undefined}
                    data-full-width={pageFullWidth ? "" : undefined}
                    data-review-margin={
                      host === "page" && reserveInlineReviewSpace
                        ? ""
                        : undefined
                    }
                    className={cn(
                      documentEditorBodyClassName(host, pageFullWidth),
                      showNewPageStartingPoints && "content-new-page-body",
                    )}
                    onClick={(e) => {
                      if (e.target === e.currentTarget) {
                        cancelPaddingScrollRestore();
                        const scrollContainer = scrollContainerRef.current;
                        const scrollTop = scrollContainer?.scrollTop;
                        const restoreScroll = () => {
                          if (scrollContainer && scrollTop !== undefined) {
                            scrollContainer.scrollTop = scrollTop;
                          }
                          pendingPaddingScrollRestoreRef.current = null;
                        };
                        visibleBlockFieldEditor(e.currentTarget)?.focus({
                          preventScroll: true,
                        });
                        restoreScroll();
                        if (scrollContainer && scrollTop !== undefined) {
                          pendingPaddingScrollRestoreRef.current =
                            window.setTimeout(restoreScroll, 50);
                        }
                      }
                    }}
                  >
                    {showNewPageStartingPoints ? (
                      <NewPageStartingPoints
                        documentId={documentId}
                        title={localTitle}
                        onImport={canImportPages ? openImport : undefined}
                      />
                    ) : null}
                    {(() => {
                      if (bodyHydrationPending) {
                        return (
                          <BuilderBodySyncingNotice
                            title={t(
                              document.bodyHydration?.provider === "builder"
                                ? "editor.builderBodySyncing"
                                : "editor.pageBodySyncing",
                            )}
                            description={t(
                              document.bodyHydration?.provider === "builder"
                                ? "editor.builderBodySyncingDescription"
                                : "editor.pageBodySyncingDescription",
                            )}
                          />
                        );
                      }

                      if (bodyHydrationError) {
                        return (
                          <BuilderBodySyncingNotice
                            title={t("database.builderBodySyncFailedNotice")}
                            description={
                              bodyHydrationError.error ??
                              t("database.builderBodySyncFailedDescription")
                            }
                          />
                        );
                      }

                      const visualEditorContent = isLocalFileDocument
                        ? localContent
                        : (pendingSuggestionDecisionContent ??
                          (isSuggesting
                            ? suggestionDraft
                            : showLocalCreationDraft
                              ? localContent
                              : document.content));
                      const primaryEditor = (
                        <>
                          {canEdit && collabInitializationFailed ? (
                            <div data-collab-initialization-error role="alert">
                              <QueryErrorState
                                compact
                                onRetry={() => globalThis.location.reload()}
                              />
                            </div>
                          ) : null}
                          {decisionRefreshFailed &&
                          (pendingSuggestionDecision ||
                            pendingProposalDecision) ? (
                            <div role="alert">
                              <QueryErrorState
                                compact
                                onRetry={() => {
                                  const continueSuggesting =
                                    pendingSuggestionDecision?.continueSuggesting ??
                                    pendingProposalDecision?.continueSuggesting ??
                                    false;
                                  const owner = pendingProposalDecision
                                    ? pendingProposalDecision.accepted
                                      ? "proposal-accepted"
                                      : "proposal-other"
                                    : pendingSuggestionDecision?.decision ===
                                          "accepted" &&
                                        pendingSuggestionDecision.optimistic
                                      ? "single-accepted"
                                      : "single-other";
                                  const decisionGeneration =
                                    suggestionDecisionGenerationRef.current;
                                  void refreshSuggestionDecisionDocument(
                                    continueSuggesting,
                                    owner,
                                  ).then((recovered) => {
                                    if (
                                      recovered.status === "refreshed" &&
                                      (owner === "proposal-accepted" ||
                                        owner === "proposal-other") &&
                                      decisionGeneration ===
                                        suggestionDecisionGenerationRef.current &&
                                      documentId ===
                                        suggestionDecisionDocumentIdRef.current
                                    )
                                      setPendingProposalDecision((current) =>
                                        current?.generation ===
                                        decisionGeneration
                                          ? {
                                              ...current,
                                              readbackContent:
                                                recovered.document.content,
                                            }
                                          : current,
                                      );
                                  });
                                }}
                              />
                            </div>
                          ) : null}
                          {suggestionDraftPreview.status ===
                          "unsupported-formatting" ? (
                            <div
                              role="alert"
                              className="mb-3 text-sm text-destructive"
                            >
                              {t("editor.suggestionFormattingUnsupported")}
                            </div>
                          ) : null}
                          {awaitingLiveCopy ? (
                            <div className="visual-editor-wrapper">
                              <StaticDocumentBody
                                schema={getContentEditorSchema()}
                                content={visualEditorContent}
                                documentId={documentId}
                                runInteractiveHtml={runInteractiveHtml}
                              />
                            </div>
                          ) : (
                            <WidgetVisualEditorBoundary
                              key={`${visualEditorInstanceKey({
                                documentId,
                                documentUpdatedAt:
                                  suggestionEditorIsolation.contentUpdatedAt,
                                isLocalFileDocument,
                                canEdit,
                                collabEditorEnabled,
                                hasYDoc: Boolean(ydoc),
                                localFileSyncRevision,
                              })}:${isSuggesting ? "suggesting" : "canonical"}`}
                              active={mcpDirectoryWidgetReadOnly}
                              stage={t("editor.widgetEditorInitStage")}
                              action="VisualEditor"
                            >
                              <VisualEditor
                                visitKey={visit.key}
                                editorMountMode={
                                  isSuggesting
                                    ? "suggesting"
                                    : canEdit
                                      ? "editing"
                                      : "readonly"
                                }
                                onEscape={handleEditorEscape}
                                onImportFiles={
                                  canImportPages
                                    ? importDroppedFiles
                                    : undefined
                                }
                                acceptedDecisionReadback={
                                  !isSuggesting &&
                                  pendingSuggestionDecision?.decision ===
                                    "accepted" &&
                                  pendingSuggestionDecision.readbackContent !==
                                    null
                                    ? {
                                        id: pendingSuggestionDecision.suggestion
                                          .id,
                                        content:
                                          pendingSuggestionDecision.readbackContent,
                                      }
                                    : null
                                }
                                onAcceptedDecisionRendered={
                                  handleAcceptedDecisionRendered
                                }
                                onAcceptedDecisionReadbackOutdated={
                                  handleAcceptedDecisionReadbackOutdated
                                }
                                contentResetKey={
                                  pendingSuggestionDecision
                                    ? `${pendingSuggestionDecision.suggestion.id}:${pendingSuggestionDecision.decision}:${pendingSuggestionDecision.optimistic ? "optimistic" : "canonical"}`
                                    : pendingProposalDecision
                                      ? `proposal:${pendingProposalDecision.generation}:${pendingProposalDecision.readbackContent === null ? "pending" : "readback"}`
                                      : null
                                }
                                proposalDecisionReadback={
                                  (!isSuggesting ||
                                    !pendingProposalDecision?.accepted) &&
                                  pendingProposalDecision?.readbackContent !==
                                    null &&
                                  pendingProposalDecision?.readbackContent !==
                                    undefined
                                    ? {
                                        generation:
                                          pendingProposalDecision.generation,
                                        content:
                                          pendingProposalDecision.readbackContent,
                                        beforeContent:
                                          pendingProposalDecision.beforeContent,
                                      }
                                    : null
                                }
                                onProposalDecisionRendered={
                                  handleProposalDecisionRendered
                                }
                                onProposalDecisionReadbackOutdated={
                                  handleProposalDecisionReadbackOutdated
                                }
                                documentId={documentId}
                                contentSpaceId={document.spaceId ?? undefined}
                                widgetLoadDiagnosticsActive={
                                  mcpDirectoryWidgetReadOnly
                                }
                                content={
                                  isLocalFileDocument
                                    ? localContent
                                    : (pendingSuggestionDecisionContent ??
                                      (isSuggesting
                                        ? suggestionDraft
                                        : showLocalCreationDraft
                                          ? localContent
                                          : document.content))
                                }
                                externalContent={
                                  isLocalFileDocument ? localSourceText : null
                                }
                                contentUpdatedAt={
                                  isLocalFileDocument || showLocalCreationDraft
                                    ? (localContentUpdatedAt ??
                                      document.updatedAt)
                                    : suggestionEditorIsolation.contentUpdatedAt
                                }
                                contentRevision={
                                  isLocalFileDocument ||
                                  showLocalCreationDraft ||
                                  !suggestionEditorIsolation.reconcileCanonical
                                    ? null
                                    : (document.revision ?? null)
                                }
                                acknowledgedLocalSnapshot={
                                  acknowledgedLocalSnapshot
                                }
                                mergedLocalSave={mergedLocalSave}
                                onBaseAwareReconcile={
                                  suggestionEditorIsolation.reconcileCanonical
                                    ? handleBaseAwareReconcile
                                    : undefined
                                }
                                onRemoteSnapshotChange={
                                  suggestionEditorIsolation.reconcileCanonical
                                    ? handleRemoteSnapshotChange
                                    : undefined
                                }
                                isEditorClean={isEditorClean}
                                collabContentRevision={
                                  isLocalFileDocument || isSuggesting
                                    ? null
                                    : document.collabContentRevision
                                }
                                requestCollabSync={requestCollabSync}
                                flushCollabUpdates={flushCollabUpdates}
                                onChange={
                                  isSuggesting
                                    ? handleSuggestionDraftChange
                                    : handleContentChange
                                }
                                onSaveContent={
                                  suggestionEditorIsolation.persistCanonical
                                    ? handleImmediateContentChange
                                    : undefined
                                }
                                ydoc={
                                  suggestionEditorIsolation.bindCanonicalYDoc
                                    ? ydoc
                                    : null
                                }
                                observeLiveBody={observeLiveBody}
                                bodyIsLiveCopy={bodyWritesThroughLiveCopy}
                                replacesStoredBody={replacesStoredBody}
                                collabSynced={
                                  collabEditorEnabled ? collabReady : true
                                }
                                collabFromLocalCopy={
                                  collabEditorEnabled && collabFromLocalCopy
                                }
                                awareness={
                                  collabEditorEnabled ? awareness : null
                                }
                                user={currentUser}
                                editable={
                                  suggestionEditorIsolation.editable &&
                                  !isStartingSuggestion &&
                                  !isSubmittingSuggestions &&
                                  !pendingSuggestionDecision &&
                                  !pendingProposalDecision &&
                                  !reopeningAccept
                                }
                                directoryWidgetEditing={
                                  mcpDirectoryWidgetReadOnly &&
                                  widgetEditability.canEditDocument
                                }
                                suggesting={isSuggesting}
                                localFileMode={isLocalFileDocument}
                                privateImageUploads={privateImageUploads}
                                localFilePath={
                                  isLocalFileDocument
                                    ? document.source?.path
                                    : null
                                }
                                onComment={
                                  canComment ? handleComment : undefined
                                }
                                onSuggestEdit={
                                  canSuggest && !mcpDirectoryWidgetReadOnly
                                    ? handleSuggestEdit
                                    : undefined
                                }
                                onBlockComment={
                                  canComment ? handleBlockComment : undefined
                                }
                                pageCheckMarks
                                commentThreads={editorCommentThreads}
                                activeThreadId={selectedThreadId}
                                hoveredThreadId={hoveredThreadId}
                                pendingHighlight={
                                  blockFieldComments.bodyPendingHighlight
                                }
                                onActivateThread={
                                  !isLocalFileDocument
                                    ? activateCommentThread
                                    : undefined
                                }
                                suggestions={visualSuggestions}
                                activeSuggestionId={activeSuggestionOnPage}
                                activeSuggestionUnitIds={activeUnitIds}
                                onActivateSuggestion={activateInlineSuggestion}
                                onHoverSuggestion={setHoveredSuggestionId}
                                onSuggestionReplacementIntent={
                                  isSuggesting
                                    ? handleSuggestionReplacementIntent
                                    : undefined
                                }
                                initialSelection={visualEditorInitialSelection}
                                onInitialSelectionApplied={
                                  onVisualEditorInitialSelectionApplied
                                }
                                onSuggestionAnchorsChange={
                                  handleSuggestionAnchorsChange
                                }
                                showCommentIndicators={showCommentIndicators}
                                emptyDocumentPlaceholder={
                                  showNewPageStartingPoints
                                    ? t("editor.newPagePlaceholder")
                                    : null
                                }
                                onJoinTitle={joinFirstBodyBlockToTitle}
                                onOpenNotionPageLink={handleOpenNotionPageLink}
                                notionPageId={document.notionPageId}
                                onHistoryControllerChange={
                                  handleHistoryControllerChange
                                }
                                onHistoryStateChange={handleHistoryStateChange}
                                onUndoBeforeHistory={handleUndoBeforeHistory}
                                onRedoBeforeHistory={handleRedoBeforeHistory}
                                onSelectionControllerChange={
                                  handleSelectionControllerChange
                                }
                                onPersistenceControllerChange={
                                  handlePersistenceControllerChange
                                }
                                onSuggestionPlacementsChange={
                                  handleSuggestionPlacementsChange
                                }
                                blockLinks={
                                  !isLocalFileDocument &&
                                  !mcpDirectoryWidgetReadOnly
                                }
                                linkedBlockId={blockLink.blockId}
                                linkedBlockFullScreen={blockLink.fullScreen}
                                onFullScreenClosed={closeBlockLink}
                                runInteractiveHtml={runInteractiveHtml}
                                onBlockIdentityIds={
                                  isSuggesting
                                    ? undefined
                                    : handleBlockIdentityIds
                                }
                              />
                            </WidgetVisualEditorBoundary>
                          )}
                        </>
                      );
                      if (document.databaseMembership && !isLocalFileDocument) {
                        return (
                          <BlockFieldCommentsProvider
                            value={blockFieldComments.provider}
                          >
                            <BlocksFieldSuggestionsProvider
                              value={fieldSuggestions.provider}
                            >
                              <DocumentBlockFields
                                documentId={documentId}
                                databaseId={
                                  databaseId ??
                                  document.databaseMembership.databaseId
                                }
                                databaseDocumentId={
                                  databaseDocumentId ??
                                  document.databaseMembership.databaseDocumentId
                                }
                                canEdit={
                                  editorCanEdit && !mcpDirectoryWidgetReadOnly
                                }
                                usePagePropertiesOnly={
                                  mcpDirectoryWidgetReadOnly
                                }
                                suggesting={
                                  isSuggesting || isStartingSuggestion
                                }
                                enteringSuggestion={isStartingSuggestion}
                                onPrimaryFieldAvailabilityChange={
                                  handlePrimaryFieldAvailabilityChange
                                }
                                primaryEditor={primaryEditor}
                                primaryContent={exportContent}
                                privateImageUploads={privateImageUploads}
                                runInteractiveHtml={runInteractiveHtml}
                                onFieldTabChange={
                                  blockFieldComments.onFieldTabChange
                                }
                                pageProperties={document.properties}
                                onAdditionalContentChange={
                                  handleAdditionalBlockContentChange
                                }
                              />
                            </BlocksFieldSuggestionsProvider>
                          </BlockFieldCommentsProvider>
                        );
                      }

                      return primaryEditor;
                    })()}
                    {!bodyHydrationPending &&
                    collabEnabled &&
                    canEdit &&
                    !canEditWithoutCollaboration &&
                    !collabReady ? (
                      <div
                        className="mt-4 inline-flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
                        role="status"
                      >
                        <IconLoader2 className="size-3.5 animate-spin" />
                        {t("editor.collabConnectingReadOnly")}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {showInlineComments && !blockFieldComments.tabSwitchPending ? (
                <aside
                  ref={commentLaneRef}
                  className={cn(
                    "absolute right-0 top-0 w-80 transition-opacity duration-[80ms] motion-reduce:transition-none",
                    pagePanel.marginFading && "opacity-0",
                  )}
                  aria-label={t("comments.title")}
                  data-comments-flow-lane
                >
                  <div
                    style={{
                      transform: `translateX(${commentLaneOffset}px)`,
                    }}
                  >
                    <div className="relative min-h-full translate-x-4">
                      {renderCommentsSidebar()}
                    </div>
                  </div>
                </aside>
              ) : null}

              {/* translateZ(0) gives the card its own layer, so Safari can't
                  leave it under the Blocks field's sticky tab row (z-10) when
                  it misses their overlap; the scroller's isolate orders the
                  two layers. compositing-ok: it mounts only while a thread is
                  open. Its menus portal to the body, so the new containing
                  block for fixed children moves nothing. */}
              {showAnchoredCommentPopover ? (
                <aside
                  ref={anchoredCommentRef}
                  className="pointer-events-none absolute z-30 [transform:translateZ(0)]"
                  aria-label={t("comments.title")}
                  data-comments-anchored-popover
                  data-placement={anchoredCommentPosition?.placement}
                  style={
                    anchoredCommentPosition
                      ? ({
                          left: anchoredCommentPosition.left,
                          top: anchoredCommentPosition.top,
                          width: anchoredCommentPosition.width,
                          "--comment-popover-max-height": `${anchoredCommentPosition.maxHeight}px`,
                        } as CSSProperties)
                      : { visibility: "hidden" }
                  }
                >
                  <div className="pointer-events-auto">
                    {renderCommentsSidebar(
                      // A thread opened while a new comment waits shows first.
                      !selectedThreadId &&
                        pagePendingComment &&
                        blockFieldComments.pendingVisible
                        ? "__pending-only__"
                        : selectedThreadId,
                      false,
                      "inline",
                      "popover",
                    )}
                  </div>
                </aside>
              ) : null}
            </div>
          </div>
        </div>

        <DocumentPagePanel
          open={!!pagePanel.tab && !peeking}
          tab={pagePanel.rendered}
          layout={pagePanelLayout}
          panelId={pagePanelId}
          pageEditorOwner={pageEditorOwner}
          panelRef={pagePanelRef}
          spacerRef={pagePanelSpacerRef}
          headingRef={pagePanelHeadingRef}
          agentSlotRef={host === "page" ? agentSlotRef : undefined}
          agentHeadSlotRef={host === "page" ? agentHeadSlotRef : undefined}
          headToolsRef={setPagePanelHeadTools}
          belowFloatingControls={host === "preview"}
          onClose={() => handlePagePanelChange(null)}
        >
          {pagePanelBody}
        </DocumentPagePanel>
        {peekThread ? (
          <DiscussionPeekBar
            key={peekThread.threadId}
            thread={peekThread}
            quote={commentThreadQuote(peekThread, t)}
            sheet={pagePanelLayout.mode === "sheet"}
            onBack={leaveDiscussionPeek}
          />
        ) : null}
      </div>
      <PageCheckDialog />
    </BlockRegistryProvider>
  );

  return (
    <PageChecksProvider value={pageChecks}>
      <FormPageProvider
        document={document}
        canEdit={
          editorCanEdit &&
          documentCanonicalMutationsEnabled(canEdit, isSuggesting)
        }
      >
        {page}
      </FormPageProvider>
    </PageChecksProvider>
  );
}
