import {
  actionErrorCode,
  actionErrorMessage,
} from "@agent-native/core/client/hooks";
import { useLocale, useT } from "@agent-native/core/client/i18n";
import type { Dispatch, ReactNode, SetStateAction } from "react";

import type { LabelCatalogEntry } from "../../../shared/label-chips";
import type { MailConnectionState } from "../../../shared/mail-connection-state";
import type { DraftListState } from "../../hooks/use-local-compose-drafts";
import {
  useScheduledSends,
  useUnscheduleSend,
} from "../../hooks/use-scheduled-sends";
import {
  DraftsList,
  filterVisibleDrafts,
  filterVisibleLocalDrafts,
  highlightedDraft,
} from "./DraftsList";
import { MailDraftToolbar } from "./MailDraftToolbar";
import { MailLocalDraftRows } from "./MailLocalDraftRows";
import { formatReminderLabel } from "./reminder-label-format";
import type { useWorkspaceDraftQueries } from "./use-workspace-draft-queries";
import type { useWorkspaceInboxQueries } from "./use-workspace-inbox-queries";

type DraftQueries = ReturnType<typeof useWorkspaceDraftQueries>;

function filterDraftListState(
  state: DraftListState,
  queryText: string,
): DraftListState | null {
  switch (state.kind) {
    case "disabled":
      return null;
    case "waiting-for-store":
    case "failed":
      return state;
    case "reading": {
      if (state.previousDrafts === undefined) return state;
      const previousDrafts = filterVisibleLocalDrafts(
        state.previousDrafts,
        queryText,
      );
      return previousDrafts.length ? { ...state, previousDrafts } : null;
    }
    case "ready": {
      const drafts = filterVisibleLocalDrafts(state.drafts, queryText);
      return drafts.length ? { ...state, drafts } : null;
    }
  }
}

export function MailWorkspaceDraftList({
  compactOriginal,
  labelCatalog,
  searchOpen,
  searchLabel,
  searchInput,
  openCompose,
  toggleSearch,
  draftAccount,
  sampleMode,
  connectionQuery,
  gmailAccountEmail,
  gmailDraftsQuery,
  draftPagination,
  gmailDraftQuery,
  selectedDraftId,
  selectedDraftIds,
  queryText,
  openedDraftId,
  setLabelPaneOpen,
  onToggleFolderPane,
  connectGmail,
  reconnectGmail,
  setListKeyboardFocused,
  updateParams,
  openGmailDraft,
  toggleDraftSelection,
  onSelectAllDrafts,
  onClearDraftSelection,
  localDraftsState,
  onOpenLocalDraft,
  onRetryLocalDrafts,
  onNotice,
}: {
  compactOriginal?: boolean;
  labelCatalog?: readonly LabelCatalogEntry[] | undefined;
  searchOpen: boolean;
  searchLabel: string;
  searchInput: ReactNode;
  openCompose: (
    to?: string,
    keepThread?: boolean,
    autoFocusRecipient?: boolean,
  ) => void;
  toggleSearch: () => void;
  draftAccount: MailConnectionState["accounts"][number] | undefined;
  sampleMode: boolean;
  connectionQuery: ReturnType<
    typeof useWorkspaceInboxQueries
  >["connectionQuery"];
  gmailAccountEmail: string | undefined;
  gmailDraftsQuery: DraftQueries["gmailDraftsQuery"];
  draftPagination: DraftQueries["draftPagination"];
  gmailDraftQuery: DraftQueries["gmailDraftQuery"];
  selectedDraftId: string | null;
  selectedDraftIds: Set<string>;
  queryText: string;
  openedDraftId: string | null;
  setLabelPaneOpen: Dispatch<SetStateAction<boolean>>;
  onToggleFolderPane?: () => void;
  connectGmail: () => void;
  reconnectGmail: () => void;
  setListKeyboardFocused: Dispatch<SetStateAction<boolean>>;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
  ) => void;
  openGmailDraft: DraftQueries["openGmailDraft"];
  toggleDraftSelection: DraftQueries["toggleDraftSelection"];
  onSelectAllDrafts?: (() => void) | undefined;
  onClearDraftSelection?: (() => void) | undefined;
  localDraftsState: DraftListState;
  onOpenLocalDraft: (draftId: string) => void;
  onRetryLocalDrafts: () => void;
  onNotice?: (message: string) => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { items: scheduledItems, query: scheduledQuery } = useScheduledSends(
    gmailAccountEmail,
    !sampleMode,
    {
      immediate: true,
      onFlushFailure: (error) =>
        onNotice?.(
          actionErrorMessage(error) ?? t("mail.compose.scheduledSendFailed"),
        ),
    },
  );
  const { unschedule } = useUnscheduleSend();
  const activeScheduledItems = scheduledItems.filter(
    (item) => item.status !== "failed",
  );
  const scheduledFailureCount =
    scheduledItems.length - activeScheduledItems.length;
  const scheduledByDraftId = new Map(
    activeScheduledItems.map((item) => [
      item.draftId,
      {
        id: item.id,
        label: t("mail.compose.sendScheduled", {
          date: formatReminderLabel(new Date(item.sendAt), locale),
        }),
      },
    ]),
  );
  const draftToolbar = (
    <MailDraftToolbar
      searchOpen={searchOpen}
      searchLabel={searchLabel}
      searchInput={searchInput}
      onCompose={() => openCompose()}
      onToggleSearch={toggleSearch}
    />
  );

  const draftsNeedsReauth = draftAccount?.status === "needs_reauth";
  const visibleDrafts = filterVisibleDrafts(draftPagination.drafts, queryText);
  // The local rows answer the same query as the provider rows: one search box
  // over one list, so a local draft that does not match must not stay visible
  // and must not keep the no-matches state away.
  const visibleLocalDraftsState = filterDraftListState(
    localDraftsState,
    queryText,
  );
  const draftsNotConnected =
    !sampleMode &&
    !connectionQuery.isPending &&
    !gmailAccountEmail &&
    !draftsNeedsReauth;
  // Carry the action's typed error code so the list can name a deployment Gmail
  // pause as a paused state instead of a generic load failure.
  // An opened draft that Gmail no longer has (404) is that one row gone, not a
  // failed list: "Try again" can never bring it back, so it must not replace
  // the loaded list with a load error.
  const openedDraftGone =
    actionErrorCode(gmailDraftQuery.error) === "gmail_resource_not_found";
  const errorDetail =
    actionErrorCode(gmailDraftsQuery.error) ??
    (openedDraftGone ? undefined : actionErrorCode(gmailDraftQuery.error)) ??
    null;
  return (
    <DraftsList
      compactOriginal={compactOriginal ?? false}
      labelCatalog={labelCatalog}
      accountEmail={gmailAccountEmail}
      drafts={draftPagination.drafts}
      scheduledSends={scheduledByDraftId}
      scheduledFailureCount={scheduledFailureCount}
      scheduledLoadFailed={scheduledQuery.readState.status === "failed"}
      onRetryScheduled={() => void scheduledQuery.refetch()}
      onUnschedule={(id) =>
        unschedule(id).catch((error) => {
          onNotice?.(
            actionErrorMessage(error) ?? t("mail.compose.gmailActionError"),
          );
        })
      }
      hasMore={draftPagination.hasMore}
      isLoadingMore={draftPagination.isLoadingMore}
      loadMoreError={draftPagination.loadMoreError}
      onLoadMore={draftPagination.loadMore}
      onRetryLoadMore={draftPagination.retryLoadMore}
      selectedDraftId={
        highlightedDraft(visibleDrafts, selectedDraftId)?.draftId ?? null
      }
      selectedDraftIds={selectedDraftIds}
      searchQuery={queryText}
      toolbar={draftToolbar}
      localDrafts={
        visibleLocalDraftsState && (
          <MailLocalDraftRows
            state={visibleLocalDraftsState}
            onOpen={onOpenLocalDraft}
            onRetry={onRetryLocalDrafts}
          />
        )
      }
      isLoading={
        connectionQuery.isPending ||
        (Boolean(gmailAccountEmail) && gmailDraftsQuery.isPending)
      }
      error={
        gmailDraftsQuery.isError ||
        Boolean(openedDraftId && gmailDraftQuery.isError && !openedDraftGone)
      }
      errorDetail={errorDetail}
      keepLoadedRows
      notConnected={draftsNotConnected}
      needsReauth={draftsNeedsReauth}
      navigationLabel={t("mail.navigation.switchFolders")}
      onOpenNavigation={
        onToggleFolderPane ?? (() => setLabelPaneOpen((open) => !open))
      }
      onConnect={connectGmail}
      onReconnect={reconnectGmail}
      onRowFocus={(draftId) => {
        setListKeyboardFocused(true);
        updateParams({ selectedDraft: draftId }, true);
      }}
      onSelect={openGmailDraft}
      onToggleSelection={toggleDraftSelection}
      onSelectAll={onSelectAllDrafts}
      onClearSelection={onClearDraftSelection}
      onRetry={() =>
        void (openedDraftId && gmailDraftQuery.isError && !openedDraftGone
          ? gmailDraftQuery.refetch()
          : gmailDraftsQuery.refetch())
      }
    />
  );
}
