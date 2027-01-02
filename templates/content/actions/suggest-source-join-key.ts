import { defineAction, fail } from "@agent-native/core/action";
import { resolveAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import type {
  DocumentPropertyValue,
  SuggestSourceJoinKeyResponse,
} from "../shared/api.js";
import {
  ANALYTICS_SOURCE_BATCH_ROWS,
  analyticsPanelSourceTableFromInput,
  readAnalyticsPanelSource,
} from "./_analytics-panel-source-adapter.js";
import {
  readBuilderCmsContentEntries,
  readBuilderCmsModelFields,
} from "./_builder-cms-read-client.js";
import { getContentDatabaseSourceAdapter } from "./_content-database-source-adapters.js";
import {
  getContentDatabaseSourceSnapshot,
  resolveDatabaseForSourceMutation,
} from "./_database-source-utils.js";
import { getContentDatabaseResponse } from "./_database-utils.js";
import { isLocalCollectionSource, localRowValues } from "./_federation-join.js";
import { suggestJoinKey } from "./_join-suggestion.js";
import { readLocalTableEntries } from "./_local-table-source.js";

export default defineAction({
  description:
    "Suggest a canonical-key join (key field + normalization formula) between a collection's existing source and a candidate second source, using a deterministic Jaccard-overlap heuristic. Read-only; no model call.",
  schema: z.object({
    databaseId: z.string().optional().describe("Collection ID"),
    documentId: z.string().optional().describe("Collection document/page ID"),
    candidateSourceType: z.enum([
      "mock-local",
      "builder-cms",
      "local-table",
      "notion-database",
      "analytics-panel",
    ]),
    candidateSourceTable: z
      .string()
      .describe("Model/table name of the source being added."),
    sampleLimit: z.coerce.number().int().min(1).max(200).default(50),
  }),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: "search",
  run: async (args): Promise<SuggestSourceJoinKeyResponse> => {
    const database = await resolveDatabaseForSourceMutation(args);
    if (!database) throw new Error("Database not found.");
    const access = await resolveAccess("document", database.documentId);
    if (!access) throw new Error(`Database "${database.id}" not found`);

    const primary = await getContentDatabaseSourceSnapshot(database);
    const primaryValues =
      primary && !isLocalCollectionSource(primary)
        ? primary.rows
            .map((row) => row.sourceValues)
            .filter((values): values is Record<string, DocumentPropertyValue> =>
              Boolean(values),
            )
            .slice(0, args.sampleLimit)
        : (
            await getContentDatabaseResponse(database.id, {
              limit: args.sampleLimit,
              offset: 0,
              includeSources: false,
            })
          ).items.map(localRowValues);

    let secondaryValues: Record<string, DocumentPropertyValue>[];
    if (args.candidateSourceType === "notion-database") {
      const adapter = getContentDatabaseSourceAdapter(args.candidateSourceType);
      const read = await adapter!.read({
        sourceTable: args.candidateSourceTable,
        limit: args.sampleLimit,
        offset: 0,
      });
      secondaryValues = read.entries
        .map((entry) => entry.sourceValues)
        .slice(0, args.sampleLimit);
    } else if (args.candidateSourceType === "analytics-panel") {
      const sourceTable = analyticsPanelSourceTableFromInput(
        args.candidateSourceTable,
      );
      if (!sourceTable) {
        fail(
          "That isn't a panel link from this workspace's Analytics. Use Copy link on the dashboard panel.",
          {
            errorCode: "analytics_source_link_invalid",
            statusCode: 400,
          },
        );
      }
      const read = await readAnalyticsPanelSource({
        sourceTable,
        limit: ANALYTICS_SOURCE_BATCH_ROWS,
        offset: 0,
        documentId: database.documentId,
      });
      secondaryValues = read.entries.map((entry) => entry.sourceValues);
    } else if (args.candidateSourceType === "builder-cms") {
      const modelFields = await readBuilderCmsModelFields({
        model: args.candidateSourceTable,
      }).catch(() => []);
      const read = await readBuilderCmsContentEntries({
        model: args.candidateSourceTable,
        fieldPaths: modelFields.map((field) => `data.${field.name}`),
      });
      secondaryValues = (read.state === "live" ? read.entries : [])
        .map((entry) => entry.sourceValues)
        .slice(0, args.sampleLimit);
    } else if (args.candidateSourceType === "local-table") {
      const { entries } = await readLocalTableEntries(
        args.candidateSourceTable,
        { limit: args.sampleLimit },
      );
      secondaryValues = entries
        .map((entry) => entry.sourceValues)
        .slice(0, args.sampleLimit);
    } else {
      secondaryValues = [];
    }

    const saved =
      primary && isLocalCollectionSource(primary)
        ? primary.metadata.federation
        : null;
    const suggestion = suggestJoinKey({
      ...(saved?.role === "primary"
        ? {
            fixedPrimary: {
              keyField: saved.keyField,
              normalizationFormula: saved.join.normalizationFormula,
            },
          }
        : {}),
      primaryValues,
      secondaryValues,
      requireUnique: !primary || isLocalCollectionSource(primary),
    });
    if (!suggestion) {
      return {
        state: "no-overlap",
        suggestion: null,
        message:
          "No overlapping key field found automatically — pick the join field and formula manually.",
      };
    }

    return { state: "ok", suggestion, message: null };
  },
});
