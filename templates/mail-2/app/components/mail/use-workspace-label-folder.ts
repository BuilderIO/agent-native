import { useEffect, type Dispatch, type SetStateAction } from "react";

import { gmailLabelQuery } from "./mail-workspace-route";

export function useWorkspaceLabelFolder({
  folderLabelId,
  folderId,
  sampleMode,
  labelsData,
  setSelectedFolderQuery,
  updateParams,
}: {
  folderLabelId: string | null;
  folderId: string | null;
  sampleMode: boolean;
  labelsData:
    | { labels: Array<{ id: string; name: string }> }
    | null
    | undefined;
  setSelectedFolderQuery: Dispatch<SetStateAction<string | null>>;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
  ) => void;
}) {
  useEffect(() => {
    if (!folderLabelId) return;
    // `folder=label:<id>` is the folder switcher's own form; a direct
    // `/label/<name>` URL carries the label's name, so accept that too.
    const wanted = folderLabelId.trim();
    const label =
      labelsData?.labels.find((candidate) => candidate.id === wanted) ??
      labelsData?.labels.find((candidate) => candidate.name === wanted) ??
      labelsData?.labels.find(
        (candidate) => candidate.name.toLowerCase() === wanted.toLowerCase(),
      );
    if (sampleMode) {
      setSelectedFolderQuery(gmailLabelQuery(label?.name ?? wanted));
      return;
    }
    if (!labelsData) return;
    if (!label) {
      // A direct `/label/<name>` URL can name a label this account no longer
      // lists. Keep asking for it (an empty result) instead of silently
      // dropping the reader back into the inbox with the parameter gone.
      setSelectedFolderQuery(gmailLabelQuery(wanted));
      return;
    }
    // List actions use provider IDs, even when a deep link used the display name.
    if (label.id !== folderLabelId)
      updateParams({ folder: "label:" + label.id }, true);
    setSelectedFolderQuery(gmailLabelQuery(label.name));
  }, [folderLabelId, labelsData, sampleMode, updateParams]);
  useEffect(() => {
    if (!folderLabelId) setSelectedFolderQuery(null);
  }, [folderId, folderLabelId]);
}
