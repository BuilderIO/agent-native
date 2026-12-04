import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import { isContextLeftOut } from "@agent-native/core/server";
import { inArray } from "drizzle-orm";

import { PAGES_ABOVE_LEAVE_OUT_ITEM } from "../../shared/agent-leave-out.js";
import type { ContentDatabaseMembership } from "../../shared/api.js";
import { getDb, schema } from "../db/index.js";
import { readDocumentContextPath } from "./document-context.js";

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

export async function pagesAboveDocumentIds(
  document: Pick<typeof schema.documents.$inferSelect, "id" | "parentId">,
  databaseId?: unknown,
): Promise<string[]> {
  const { path } = await readDocumentContextPath(
    document,
    typeof databaseId === "string" && databaseId ? { databaseId } : {},
  );
  const databaseIds = path
    .filter((entry) => entry.kind === "database")
    .map((entry) => entry.id);
  const databases =
    databaseIds.length > 0
      ? await getDb()
          .select({
            id: schema.contentDatabases.id,
            documentId: schema.contentDatabases.documentId,
            systemRole: schema.contentDatabases.systemRole,
          })
          .from(schema.contentDatabases)
          .where(inArray(schema.contentDatabases.id, databaseIds))
      : [];
  const databaseById = new Map(
    databases.map((database) => [database.id, database]),
  );
  return path.flatMap((entry) => {
    if (entry.kind === "page") return [entry.id];
    const database = databaseById.get(entry.id);
    if (!database) return [];
    if (database.systemRole && !entry.description.trim()) return [];
    return [database.documentId];
  });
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
