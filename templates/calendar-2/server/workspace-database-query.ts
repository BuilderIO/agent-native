import { isAgentConnectionRequiredError } from "@agent-native/core/action";
import { z } from "zod";

import { discoverWorkspaceDatabases } from "./workspace-database-catalog.js";
import { createWorkspaceDatabaseRuntime } from "./workspace-database-runtime.js";

class DatabaseQueryError extends Error {}

const referenceSchema = z
  .object({ object: z.literal("page"), id: z.string().min(1) })
  .passthrough();
const pageSchema = referenceSchema.extend({
  parent: z.object({
    type: z.literal("data_source_id"),
    data_source_id: z.string().min(1),
  }),
  properties: z.record(z.string(), z.unknown()),
});
const resultsSchema = z.object({
  results: z.array(referenceSchema),
  has_more: z.boolean(),
  next_cursor: z.string().nullable(),
  request_status: z.object({ type: z.string() }).optional(),
});
const querySchema = resultsSchema.extend({
  object: z.literal("view_query"),
  id: z.string().min(1),
  view_id: z.string().min(1),
  total_count: z.number().int().nonnegative(),
  expires_at: z.iso.datetime({ offset: true }),
});
const envelopeSchema = z.object({
  response: z.object({
    ok: z.boolean(),
    truncated: z.boolean().optional(),
    json: z.unknown(),
  }),
});

async function readView(input: {
  ownerEmail: string;
  connectionId: string;
  databaseId: string;
  viewId: string;
}) {
  const databases = await discoverWorkspaceDatabases({
    ownerEmail: input.ownerEmail,
    connectionId: input.connectionId,
  });
  const view = databases
    .find(({ id }) => id === input.databaseId)
    ?.views.find(({ id }) => id === input.viewId);
  if (!view)
    throw new DatabaseQueryError(
      "This workspace view is unavailable to Calendar.",
    );
  const runtime = createWorkspaceDatabaseRuntime(input.connectionId);
  const request = async (
    path: string,
    options:
      | { body: Record<string, unknown> }
      | { query?: Record<string, string | number> },
  ) => {
    const envelope = envelopeSchema.parse(
      await runtime.executeRequest({
        provider: "notion",
        connectionId: input.connectionId,
        path,
        method: "body" in options ? "POST" : "GET",
        ...options,
        maxBytes: 2 * 1024 * 1024,
      }),
    );
    if (!envelope.response.ok || envelope.response.truncated)
      throw new DatabaseQueryError(
        "Workspace database query failed. Check the connection and try again.",
      );
    return envelope.response.json;
  };
  const path = `/views/${encodeURIComponent(input.viewId)}/queries`;
  const query = querySchema.parse(
    await request(path, { body: { page_size: 100 } }),
  );
  if (query.view_id !== input.viewId)
    throw new DatabaseQueryError(
      "Workspace view identity changed. Refresh and try again.",
    );
  let batch: z.infer<typeof resultsSchema> = query;
  const references: z.infer<typeof referenceSchema>[] = [];
  const cursors = new Set<string>();
  do {
    if (batch.request_status && batch.request_status.type !== "complete")
      throw new DatabaseQueryError(
        "Workspace database query returned incomplete results.",
      );
    references.push(...batch.results);
    if (!batch.has_more) break;
    if (!batch.next_cursor || cursors.has(batch.next_cursor))
      throw new DatabaseQueryError(
        "Workspace database pagination did not advance.",
      );
    cursors.add(batch.next_cursor);
    if (Date.parse(query.expires_at) <= Date.now())
      throw new DatabaseQueryError(
        "Workspace database query expired. Refresh and try again.",
      );
    batch = resultsSchema.parse(
      await request(`${path}/${encodeURIComponent(query.id)}`, {
        query: { page_size: 100, start_cursor: batch.next_cursor },
      }),
    );
  } while (true);
  if (
    references.length !== query.total_count ||
    new Set(references.map(({ id }) => id)).size !== query.total_count
  )
    throw new DatabaseQueryError(
      "Workspace database query returned incomplete results.",
    );
  const pages: z.infer<typeof pageSchema>[] = [];
  for (const ref of references) {
    const page = pageSchema.parse(
      "properties" in ref
        ? ref
        : await request(`/pages/${encodeURIComponent(ref.id)}`, {}),
    );
    if (page.id !== ref.id || page.parent.data_source_id !== view.dataSourceId)
      throw new DatabaseQueryError(
        "Workspace page source changed. Refresh and try again.",
      );
    pages.push(page);
  }
  // These are read-only result caches, not pages. Let the provider TTL clear
  // them rather than issuing a deletion against a user's workspace.
  return pages;
}

export async function queryWorkspaceDatabaseView(input: {
  ownerEmail: string;
  connectionId: string;
  databaseId: string;
  viewId: string;
}) {
  try {
    return await readView(input);
  } catch (error) {
    if (
      error instanceof DatabaseQueryError ||
      isAgentConnectionRequiredError(error)
    )
      throw error;
    throw new DatabaseQueryError(
      "Workspace database query failed. Check the connection and try again.",
    );
  }
}
