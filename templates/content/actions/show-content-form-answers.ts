import { ActionContractError } from "@agent-native/core";
import { defineAction } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import {
  accessFilter,
  currentAccess,
  ForbiddenError,
} from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { firstRow } from "../server/lib/first-row.js";
import type { ContentDatabaseFilter } from "../shared/api.js";
import { selectedFilterValues } from "../shared/database-query.js";
import { lockContentDatabaseMutation } from "./_content-database-mutation-lock.js";
import {
  contentFormCollectionNotFound,
  contentFormViewOf,
  ensureContentFormResponseColumnLocked,
  loadEditableContentForm,
} from "./_content-forms.js";
import { defaultTableView } from "./_database-view-setup.js";
import { nanoid, parseDatabaseViewConfig } from "./_property-utils.js";

type ContentDb = ReturnType<typeof getDb>;

function onlyThisForm(
  filters: readonly ContentDatabaseFilter[],
  columnId: string,
  formViewId: string,
) {
  const filter = firstRow(filters);
  if (!filter || filters.length !== 1) return false;
  const selected = selectedFilterValues(filter.value);
  return (
    filter.key === columnId &&
    filter.operator === "contains" &&
    selected.length === 1 &&
    selected[0] === formViewId
  );
}

export default defineAction({
  description:
    "Show only the records that came through one form: makes sure the collection has its built-in Form column, then returns a table view filtered to that form's answers, reusing one that already shows exactly them and otherwise adding one named name. Needs edit access to the collection. Open the returned view in the collection to see the answers.",
  schema: z.object({
    databaseId: z.string().min(1).describe("Content collection ID"),
    viewId: z.string().min(1).describe("The collection's Form view ID"),
    name: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .optional()
      .describe(
        'Name for a new filtered view; defaults to the form\'s name followed by " answers"',
      ),
  }),
  outputSchema: z.object({
    databaseId: z.string(),
    databaseDocumentId: z.string(),
    formColumnId: z.string(),
    answersViewId: z.string(),
    created: z.boolean(),
  }),
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  run: async ({ databaseId, viewId, name }) => {
    const { database } = await loadEditableContentForm({
      databaseId,
      viewId,
    });
    const accessContext = currentAccess();
    const shown = await getDb().transaction(async (transaction) => {
      const tx = transaction as unknown as ContentDb;
      await lockContentDatabaseMutation(tx, database.id);
      const locked = firstRow(
        await tx
          .select({
            viewConfigJson: schema.contentDatabases.viewConfigJson,
            deletedAt: schema.contentDatabases.deletedAt,
            spaceId: schema.contentDatabases.spaceId,
            orgId: schema.contentDatabases.orgId,
            ownerEmail: schema.contentDatabases.ownerEmail,
          })
          .from(schema.contentDatabases)
          .where(eq(schema.contentDatabases.id, database.id))
          .limit(1),
      );
      if (!locked || locked.deletedAt !== null) {
        contentFormCollectionNotFound(database.id);
      }
      if (
        locked.spaceId !== database.spaceId ||
        locked.orgId !== database.orgId ||
        locked.ownerEmail !== database.ownerEmail
      ) {
        throw new ActionContractError(
          "This collection moved to another workspace. Open it there and try again.",
          { errorCode: "DATABASE_MOVED", statusCode: 409 },
        );
      }
      const editable = firstRow(
        await tx
          .select({ id: schema.documents.id })
          .from(schema.documents)
          .where(
            and(
              eq(schema.documents.id, database.documentId),
              accessFilter(
                schema.documents,
                schema.documentShares,
                accessContext,
                "editor",
              ),
            ),
          )
          .limit(1),
      );
      if (!editable) {
        throw new ForbiddenError(
          `Requires editor role on document ${database.documentId}`,
        );
      }
      const view = contentFormViewOf(locked, viewId);
      const column = await ensureContentFormResponseColumnLocked(tx, database);
      const config = parseDatabaseViewConfig(locked.viewConfigJson);
      const existing = config.views.find(
        (candidate) =>
          candidate.type === "table" &&
          onlyThisForm(candidate.filters, column.id, view.id),
      );
      if (existing) {
        return {
          formColumnId: column.id,
          columnAdded: column.added,
          answersViewId: existing.id,
          created: false,
        };
      }
      const answersViewId = nanoid();
      const answers = defaultTableView(
        answersViewId,
        name ?? `${view.name} answers`,
        {
          filters: [
            {
              key: column.id,
              label: column.name,
              operator: "contains",
              value: view.id,
            },
          ],
        },
      );
      const raw: unknown = JSON.parse(locked.viewConfigJson || "{}");
      const rawConfig =
        raw && typeof raw === "object" && !Array.isArray(raw)
          ? (raw as Record<string, unknown>)
          : {};
      const rawViews = Array.isArray(rawConfig.views)
        ? rawConfig.views
        : config.views;
      await tx
        .update(schema.contentDatabases)
        .set({
          viewConfigJson: JSON.stringify({
            ...rawConfig,
            views: [...rawViews, answers],
          }),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(schema.contentDatabases.id, database.id));
      return {
        formColumnId: column.id,
        columnAdded: column.added,
        answersViewId,
        created: true,
      };
    });
    if (shown.created || shown.columnAdded) {
      await writeAppState("refresh-signal", { ts: Date.now() });
    }
    return {
      databaseId: database.id,
      databaseDocumentId: database.documentId,
      formColumnId: shown.formColumnId,
      answersViewId: shown.answersViewId,
      created: shown.created,
    };
  },
});
