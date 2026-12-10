import { defineAction, fail } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { iconValueSchema } from "@agent-native/core/icons";
import { buildDeepLink } from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import { syncPrivateViewIconReferences } from "../server/lib/private-icon-references.js";
import { CONTENT_DATABASE_FILTER_OPERATORS } from "../shared/api.js";
import { withSavedContentDatabaseItemLayout } from "../shared/database-item-layout.js";
import { withSavedTableColumnPresentation } from "../shared/database-table-columns.js";
import { lockContentDatabaseMutation } from "./_content-database-mutation-lock.js";
import {
  refreshAfterSetup,
  setupAuditSummary,
  setupGuardSchema,
} from "./_database-setup-mutation.js";
import {
  contentDatabaseResponseForCaller,
  getContentDatabaseResponse,
} from "./_database-utils.js";
import {
  contentDatabaseItemLayoutSchema,
  runReplaceContentDatabaseViews,
  runUpdateContentDatabaseView,
  updateContentDatabaseViewAgentSchema,
  viewConfigBlockingFilterError,
  viewConfigDateFilterError,
  withSavableItemLayout,
} from "./_database-view-setup.js";
import {
  parseDatabaseViewConfig,
  serializeDatabaseViewConfig,
} from "./_property-utils.js";

const sortSchema = z
  .object({
    key: z.string(),
    label: z.string(),
    direction: z.enum(["asc", "desc"]),
  })
  .strict();

const filterSchema = z
  .object({
    key: z.string(),
    label: z.string(),
    operator: z.enum(CONTENT_DATABASE_FILTER_OPERATORS),
    value: z.string(),
    filterGroupId: z.string().optional(),
    parentFilterGroupId: z.string().optional(),
    filterGroupMode: z.enum(["and", "or"]).optional(),
    parentFilterGroupMode: z.enum(["and", "or"]).optional(),
  })
  .strict();

const columnCalculationSchema = z.enum([
  "count_all",
  "count_values",
  "count_empty",
  "count_unique",
  "percent_filled",
  "percent_empty",
  "count_checked",
  "count_unchecked",
  "percent_checked",
  "percent_unchecked",
  "sum",
  "average",
  "median",
  "min",
  "max",
  "range",
  "date_range",
]);

const formQuestionSchema = z
  .object({
    key: z.string().min(1),
    enabled: z.boolean().default(true),
    required: z.boolean().default(false),
  })
  .strict();

const viewSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    icon: iconValueSchema.nullable().optional(),
    type: z
      .enum([
        "table",
        "board",
        "list",
        "gallery",
        "calendar",
        "timeline",
        "form",
        "sidebar",
      ])
      .transform((type) => (type === "sidebar" ? "table" : type))
      .default("table"),
    sorts: z.array(sortSchema).default([]),
    filters: z.array(filterSchema).default([]),
    filterMode: z.enum(["and", "or"]).default("and"),
    columnWidths: z.record(z.string(), z.number()).default({}),
    groupByPropertyId: z.string().nullable().optional(),
    datePropertyId: z.string().nullable().optional(),
    endDatePropertyId: z.string().nullable().optional(),
    hiddenPropertyIds: z.array(z.string()).default([]),
    propertyOrderIds: z.array(z.string()).default([]),
    tableColumnOrderIds: z.array(z.string()).optional(),
    collapsedGroupIds: z.array(z.string()).default([]),
    hideEmptyGroups: z.boolean().default(false),
    nestSubItems: z.boolean().optional(),
    collapsedSubItemIds: z.array(z.string()).optional(),
    calculations: z.record(z.string(), columnCalculationSchema).default({}),
    wrapCells: z.boolean().default(false),
    columnWrapOverrides: z.record(z.string().min(1), z.boolean()).optional(),
    frozenThroughColumnId: z.string().min(1).nullable().optional(),
    rowDensity: z
      .enum(["compact", "default", "comfortable"])
      .default("default"),
    openPagesIn: z.enum(["preview", "full_page"]).default("preview"),
    formQuestions: z.array(formQuestionSchema).default([]),
    itemLayout: contentDatabaseItemLayoutSchema.nullable().optional(),
  })
  .strict();

const legacyUpdateContentDatabaseViewSchema = z
  .object({
    databaseId: z.string().describe("Collection ID"),
    viewConfig: z
      .object({
        activeViewId: z.string().optional(),
        views: z.array(viewSchema).optional(),
        sorts: z.array(sortSchema).default([]),
        filters: z.array(filterSchema).default([]),
        columnWidths: z.record(z.string(), z.number()).default({}),
      })
      .strict()
      .describe("Saved collection table view settings"),
  })
  .strict();

const guardedViewReplacementSchema = setupGuardSchema
  .extend({
    operation: z.literal("replace"),
    expectedConfigurationRevision: z.string().min(1),
    viewConfig: legacyUpdateContentDatabaseViewSchema.shape.viewConfig,
  })
  .strict();

export default defineAction({
  description:
    "Create a table view, sparsely update a saved view, or use operation copy-settings to make a target table view match sourceViewId with explicit replacement filters and filterMode while keeping the target's name and icon. Prefer copy-settings for matching views: it copies the saved settings on the server without repeating optional patch fields. List views support name, icon, row layout (itemLayout, itemLayoutPreset) and nestSubItems. Use stable IDs, fresh schema and configuration revisions, and an idempotency key.",
  mcpTool: true,
  mcpApp: { structuredContent: true },
  agentInputSchema: updateContentDatabaseViewAgentSchema,
  schema: z.union([
    updateContentDatabaseViewAgentSchema,
    guardedViewReplacementSchema,
    legacyUpdateContentDatabaseViewSchema,
  ]),
  audit: {
    recordInputs: false,
    target: (args) => ({
      type: "content-database",
      id: "operation" in args ? args.target.databaseId : args.databaseId,
      visibility: "private",
    }),
    summary: (_args, result) =>
      setupAuditSummary(result, "Updated Content database views"),
  },
  // The app's own calls name the collection by databaseId alone.
  changeResource: (input) =>
    "operation" in input
      ? documentChangeResource(input.target.databaseDocumentId)
      : null,
  run: async (args, context) => {
    if (context?.caller === "mcp") {
      updateContentDatabaseViewAgentSchema.parse(args);
    }
    if ("operation" in args) {
      const result =
        args.operation === "replace"
          ? await runReplaceContentDatabaseViews(args)
          : await runUpdateContentDatabaseView(args);
      await refreshAfterSetup(result.receipt);
      return result;
    }
    const { databaseId, viewConfig } = args;
    const db = getDb();
    const [database] = await db
      .select({
        documentId: schema.contentDatabases.documentId,
        ownerEmail: schema.contentDatabases.ownerEmail,
        orgId: schema.contentDatabases.orgId,
      })
      .from(schema.contentDatabases)
      .where(
        and(
          eq(schema.contentDatabases.id, databaseId),
          isNull(schema.contentDatabases.deletedAt),
        ),
      );
    if (!database) throw new Error(`Database "${databaseId}" not found`);

    await assertAccess("document", database.documentId, "editor");

    await db.transaction(async (tx) => {
      await lockContentDatabaseMutation(
        tx as unknown as ReturnType<typeof getDb>,
        databaseId,
      );
      const [lockedDatabase] = await tx
        .select({ viewConfigJson: schema.contentDatabases.viewConfigJson })
        .from(schema.contentDatabases)
        .where(
          and(
            eq(schema.contentDatabases.id, databaseId),
            isNull(schema.contentDatabases.deletedAt),
          ),
        );
      if (!lockedDatabase)
        throw new Error(`Database "${databaseId}" not found`);

      const currentViewConfig = parseDatabaseViewConfig(
        lockedDatabase.viewConfigJson,
      );
      const definitions = await tx
        .select()
        .from(schema.documentPropertyDefinitions)
        .where(eq(schema.documentPropertyDefinitions.databaseId, databaseId));
      const nextViewConfig = {
        ...viewConfig,
        views: viewConfig.views?.map((view) =>
          withSavableItemLayout(
            withSavedContentDatabaseItemLayout(
              withSavedTableColumnPresentation(view, currentViewConfig.views),
              currentViewConfig.views,
            ),
            currentViewConfig.views.find((saved) => saved.id === view.id)
              ?.itemLayout,
            definitions,
          ),
        ),
      };
      const nextViewConfigJson = serializeDatabaseViewConfig(nextViewConfig);
      const dateError = viewConfigDateFilterError(
        parseDatabaseViewConfig(nextViewConfigJson),
        currentViewConfig,
        definitions,
      );
      if (dateError) {
        fail(dateError, { statusCode: 400, errorCode: "invalid_filter" });
      }
      const blockingError = viewConfigBlockingFilterError(
        parseDatabaseViewConfig(nextViewConfigJson),
        definitions,
      );
      if (blockingError) {
        fail(blockingError, { statusCode: 400, errorCode: "invalid_filter" });
      }

      const userEmail = getRequestUserEmail();
      if (!userEmail) throw new Error("Authentication is required.");
      await syncPrivateViewIconReferences(
        tx as unknown as ReturnType<typeof getDb>,
        {
          databaseId,
          documentId: database.documentId,
          views: parseDatabaseViewConfig(nextViewConfigJson).views,
          previousViews: currentViewConfig.views,
          ownerEmail: database.ownerEmail,
          orgId: database.orgId,
          userEmail,
        },
      );

      await tx
        .update(schema.contentDatabases)
        .set({
          viewConfigJson: nextViewConfigJson,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(schema.contentDatabases.id, databaseId));
    });

    await writeAppState("refresh-signal", { ts: Date.now() });

    return contentDatabaseResponseForCaller(
      await getContentDatabaseResponse(databaseId, { limit: 100, offset: 0 }),
      context,
    );
  },
  link: ({ result }) => {
    const receipt = (
      result as {
        receipt?: {
          viewId?: string;
          target?: { databaseDocumentId?: string };
        };
      } | null
    )?.receipt;
    const documentId = receipt?.target?.databaseDocumentId;
    if (!documentId || !receipt?.viewId) return null;
    return {
      url: buildDeepLink({
        app: "content",
        view: "editor",
        to: `/page/${encodeURIComponent(documentId)}?viewId=${encodeURIComponent(receipt.viewId)}`,
        params: { documentId, viewId: receipt.viewId },
      }),
      label: "Open in Content",
      view: "editor",
    };
  },
});
