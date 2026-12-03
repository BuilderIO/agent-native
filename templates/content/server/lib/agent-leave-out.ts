import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import { isContextLeftOut } from "@agent-native/core/server";

import { PAGES_ABOVE_LEAVE_OUT_ITEM } from "../../shared/agent-leave-out.js";
import type { ContentDatabaseMembership } from "../../shared/api.js";

type OnScreenDocuments = {
  documentId?: unknown;
  databasePreviewDocumentId?: unknown;
};

export function pagesAboveLeftOut(): boolean {
  return isContextLeftOut(PAGES_ABOVE_LEAVE_OUT_ITEM);
}

export async function pagesAboveLeftOutFor(
  documentId: string,
): Promise<boolean> {
  if (!pagesAboveLeftOut()) return false;
  const navigation = (await readAppStateForCurrentTab(
    "navigation",
  )) as OnScreenDocuments | null;
  return (
    navigation?.documentId === documentId ||
    navigation?.databasePreviewDocumentId === documentId
  );
}

export function agentDatabaseMembership(
  membership: ContentDatabaseMembership,
  reader: { pagesAboveLeftOut: boolean; collectionReadable: boolean },
): ContentDatabaseMembership {
  const nameHidden =
    !reader.collectionReadable ||
    (reader.pagesAboveLeftOut && !membership.systemRole);
  return nameHidden ? { ...membership, databaseTitle: null } : membership;
}
