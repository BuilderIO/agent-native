import { fail } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { eq } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import type { BuilderCmsModelFieldSummary } from "../shared/api.js";
import type { BuilderCmsSourceEntry } from "./_builder-cms-source-adapter.js";
import { getContentDatabaseResponse } from "./_database-utils.js";
import { localRowValues } from "./_federation-join.js";

const LOCAL_TABLE_SOURCE_READ_LIMIT = 500;

export async function resolveReadableLocalTableSource(
  targetDatabaseId: string,
) {
  const db = getDb();
  const [database] = await db
    .select()
    .from(schema.contentDatabases)
    .where(eq(schema.contentDatabases.id, targetDatabaseId));
  if (!database)
    throw new Error(`Source database "${targetDatabaseId}" not found.`);
  await assertAccess("document", database.documentId, "viewer");
  return database;
}

export async function readLocalTableEntries(
  targetDatabaseId: string,
  options: { limit?: number; offset?: number; all?: boolean } = {},
): Promise<{
  entries: BuilderCmsSourceEntry[];
  modelFields: BuilderCmsModelFieldSummary[];
}> {
  await resolveReadableLocalTableSource(targetDatabaseId);
  const read = (offset: number) =>
    getContentDatabaseResponse(targetDatabaseId, {
      limit: options.all
        ? LOCAL_TABLE_SOURCE_READ_LIMIT
        : (options.limit ?? LOCAL_TABLE_SOURCE_READ_LIMIT),
      offset,
    });
  const response = await read(options.all ? 0 : (options.offset ?? 0));
  const entries: BuilderCmsSourceEntry[] = [];
  const ids = new Set<string>();
  const analyticsPropertyIds = new Set<string>();
  let page = response;
  for (;;) {
    for (const source of page.sources ?? []) {
      if (source.sourceType !== "analytics-panel") continue;
      for (const field of source.fields) {
        if (field.propertyId) analyticsPropertyIds.add(field.propertyId);
      }
    }
    for (const item of page.items) {
      const id = item.document.id;
      if (ids.has(id))
        fail("The source changed during the read. Try refreshing again.", {
          errorCode: "local_source_changed",
          statusCode: 409,
        });
      ids.add(id);
      const sourceValues = localRowValues(item);
      for (const id of analyticsPropertyIds) delete sourceValues[id];
      entries.push({
        id,
        model: targetDatabaseId,
        title: item.document.title,
        urlPath: "",
        updatedAt: item.document.updatedAt,
        sourceValues,
      });
    }
    if (!options.all || !page.pagination?.hasMore) break;
    if (!page.items.length || entries.length >= 10000) {
      fail(
        "Could not read the entire source within 10,000 rows. Choose a smaller table.",
        { errorCode: "local_source_incomplete", statusCode: 422 },
      );
    }
    page = await read(entries.length);
  }

  const seen = new Set<string>(["title"]);
  const modelFields: BuilderCmsModelFieldSummary[] = [
    { name: "title", type: "text", required: false },
  ];
  for (const property of response.properties) {
    const name = property.definition.id;
    if (!name || seen.has(name) || analyticsPropertyIds.has(name)) continue;
    seen.add(name);
    modelFields.push({
      name,
      label: property.definition.name,
      type: property.definition.type,
      required: false,
    });
  }

  return { entries, modelFields };
}
