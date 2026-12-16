import { useCallback, type Dispatch, type SetStateAction } from "react";

import {
  EMPTY_INBOX_ROW_SELECTION,
  type InboxRowSelection,
} from "./inbox-keyboard";
import { navigateToSplit } from "./navigate-to-split";
import type { useWorkspaceNavigation } from "./use-workspace-navigation";

type WorkspaceUpdateParams = ReturnType<
  typeof useWorkspaceNavigation
>["updateParams"];

export function useWorkspaceFolderNavigation({
  setQueryText,
  resetProviderSearch,
  setSearchSuggestionsOpen,
  setSearchSuggestionSelected,
  setSelectedFolderQuery,
  setSelectedDraftIds,
  setSelectedForAction,
  setListKeyboardFocused,
  setLabelPaneOpen,
  updateParams,
}: {
  setQueryText: Dispatch<SetStateAction<string>>;
  resetProviderSearch: () => void;
  setSearchSuggestionsOpen: Dispatch<SetStateAction<boolean>>;
  setSearchSuggestionSelected: Dispatch<SetStateAction<boolean>>;
  setSelectedFolderQuery: Dispatch<SetStateAction<string | null>>;
  setSelectedDraftIds: Dispatch<SetStateAction<Set<string>>>;
  setSelectedForAction: Dispatch<SetStateAction<InboxRowSelection>>;
  setListKeyboardFocused: Dispatch<SetStateAction<boolean>>;
  setLabelPaneOpen: Dispatch<SetStateAction<boolean>>;
  updateParams: WorkspaceUpdateParams;
}) {
  const goToDrafts = useCallback(() => {
    setQueryText("");
    resetProviderSearch();
    setSearchSuggestionsOpen(false);
    setSearchSuggestionSelected(false);
    setSelectedFolderQuery(null);
    setSelectedDraftIds(new Set());
    setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
    setListKeyboardFocused(false);
    setLabelPaneOpen(false);
    updateParams(
      {
        destination: "mail",
        humanSplit: null,
        folder: "drafts",
        draftId: null,
        selectedDraft: null,
        selected: null,
        thread: null,
        threadId: null,
        compose: null,
        search: null,
        filters: null,
      },
      false,
    );
  }, [updateParams]);

  const goToInbox = useCallback(() => {
    setQueryText("");
    resetProviderSearch();
    setSearchSuggestionsOpen(false);
    setSearchSuggestionSelected(false);
    setSelectedFolderQuery(null);
    setSelectedDraftIds(new Set());
    setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
    setListKeyboardFocused(false);
    setLabelPaneOpen(false);
    updateParams(
      {
        destination: "mail",
        humanSplit: null,
        folder: null,
        draftId: null,
        selectedDraft: null,
        selected: null,
        thread: null,
        threadId: null,
        compose: null,
        search: null,
        filters: null,
      },
      false,
    );
  }, [updateParams]);

  const goToSplit = useCallback(
    (splitId: string) => {
      setQueryText("");
      resetProviderSearch();
      setSearchSuggestionsOpen(false);
      setSearchSuggestionSelected(false);
      setSelectedFolderQuery(null);
      setSelectedDraftIds(new Set());
      setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
      setListKeyboardFocused(false);
      setLabelPaneOpen(false);
      navigateToSplit(updateParams, splitId, {
        destination: "mail",
        humanSplit: null,
        draftId: null,
        selectedDraft: null,
        threadId: null,
        compose: null,
        search: null,
      });
    },
    [updateParams],
  );

  const selectGmailFolder = useCallback(
    (
      folder: string,
      query: string,
      extraParams: Record<string, string | null> = {},
    ) => {
      if (folder === "inbox") {
        goToInbox();
        return;
      }
      setQueryText("");
      resetProviderSearch();
      setSearchSuggestionsOpen(false);
      setSearchSuggestionSelected(false);
      setSelectedFolderQuery(folder.startsWith("label:") ? query : null);
      setSelectedDraftIds(new Set());
      setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
      setListKeyboardFocused(false);
      setLabelPaneOpen(false);
      updateParams(
        {
          destination: "mail",
          humanSplit: null,
          folder,
          draftId: null,
          selectedDraft: null,
          selected: null,
          thread: null,
          threadId: null,
          compose: null,
          askAi: null,
          search: null,
          filters: null,
          ...extraParams,
        },
        false,
      );
    },
    [goToInbox, updateParams],
  );

  return { goToDrafts, goToInbox, goToSplit, selectGmailFolder };
}
