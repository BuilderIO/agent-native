import { isAgentConnectionRequiredError } from "@agent-native/core/action";
import { listWorkspaceConnectionsForApp } from "@agent-native/core/workspace-connections";
import { z } from "zod";

import { createWorkspaceDatabaseRuntime } from "./workspace-database-runtime.js";

class DatabaseCatalogError extends Error {}
const textSchema = z.array(
  z.object({
    plain_text: z.string().optional(),
    text: z.object({ content: z.string() }).optional(),
  }),
);
const sourceSchema = z.object({
  id: z.string().min(1),
  parent: z.object({ database_id: z.string().min(1) }),
  title: textSchema,
  properties: z.record(
    z.string(),
    z.object({ id: z.string(), type: z.string() }),
  ),
});
const viewSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  type: z.string(),
  data_source_id: z.string().nullable(),
  parent: z.object({ database_id: z.string() }),
  configuration: z
    .object({ date_property_id: z.string().optional() })
    .passthrough()
    .nullable()
    .optional(),
});
const databaseSchema = z.object({ id: z.string(), title: textSchema });
const pageSchema = z.object({
  results: z.array(z.unknown()),
  has_more: z.boolean(),
  next_cursor: z.string().nullable(),
  request_status: z.object({ type: z.string() }).optional(),
});
const envelopeSchema = z.object({
  response: z.object({
    ok: z.boolean(),
    status: z.number().optional(),
    truncated: z.boolean().optional(),
    json: z.unknown(),
  }),
});

export interface WorkspaceDatabaseView {
  id: string;
  title: string;
  type: string;
  dataSourceId: string;
  datePropertyId: string | null;
}
export interface WorkspaceDatabase {
  id: string;
  title: string;
  views: WorkspaceDatabaseView[];
}

export async function listDatabaseWorkspaces(ownerEmail: string) {
  if (!ownerEmail.trim())
    throw new Error("Calendar requires an authenticated user.");
  const connections = await listWorkspaceConnectionsForApp({
    appId: "calendar-2",
    provider: "notion",
  });
  return connections
    .filter(
      (connection) =>
        connection.ownerEmail?.toLowerCase() ===
          ownerEmail.trim().toLowerCase() &&
        connection.status === "connected" &&
        connection.appAccess.available,
    )
    .map(({ id, label, accountLabel }) => ({ id, label, accountLabel }));
}

async function request(
  connectionId: string,
  path: string,
  input: {
    body?: Record<string, unknown>;
    query?: Record<string, string | number>;
  } = {},
) {
  const raw = await createWorkspaceDatabaseRuntime(connectionId).executeRequest(
    {
      provider: "notion",
      connectionId,
      path,
      method: input.body ? "POST" : "GET",
      ...input,
      maxBytes: 2 * 1024 * 1024,
    },
  );
  const parsed = envelopeSchema.safeParse(raw);
  if (
    !parsed.success ||
    !parsed.data.response.ok ||
    parsed.data.response.truncated
  ) {
    // Provider payloads can contain account data. Keep them out of errors and logs.
    throw new DatabaseCatalogError(
      "Workspace database discovery failed. Check the connection and try again.",
    );
  }
  return parsed.data.response.json;
}

async function pages(
  connectionId: string,
  path: string,
  body?: Record<string, unknown>,
  query?: Record<string, string | number>,
) {
  const results: unknown[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    const continuation = cursor ? { start_cursor: cursor } : {};
    const page = pageSchema.parse(
      await request(
        connectionId,
        path,
        body
          ? { body: { ...body, page_size: 100, ...continuation } }
          : { query: { ...query, page_size: 100, ...continuation } },
      ),
    );
    if (page.request_status && page.request_status.type !== "complete")
      throw new DatabaseCatalogError(
        "Workspace database discovery returned incomplete results.",
      );
    results.push(...page.results);
    if (!page.has_more) break;
    if (!page.next_cursor || seen.has(page.next_cursor))
      throw new DatabaseCatalogError(
        "Workspace database pagination did not advance.",
      );
    cursor = page.next_cursor;
    seen.add(cursor);
  } while (cursor);
  return results;
}

/** Read saved presets through the exact app grant; no provider writes or invented views. */
async function discoverDatabases(input: {
  ownerEmail: string;
  connectionId: string;
  query?: string;
}): Promise<WorkspaceDatabase[]> {
  const connections = await listDatabaseWorkspaces(input.ownerEmail);
  if (!connections.some(({ id }) => id === input.connectionId))
    throw new DatabaseCatalogError(
      "This workspace is unavailable to Calendar.",
    );
  const sources = await pages(input.connectionId, "/search", {
    filter: { value: "data_source", property: "object" },
    ...(input.query?.trim() ? { query: input.query.trim() } : {}),
  });
  const databases = new Map<string, WorkspaceDatabase>();
  const seenSources = new Set<string>();
  for (const raw of sources) {
    const source = sourceSchema.parse(raw);
    if (seenSources.has(source.id)) continue;
    seenSources.add(source.id);
    const dateProperties = Object.values(source.properties)
      .filter(({ type }) => type === "date")
      .map(({ id }) => id)
      .sort();
    const refs = await pages(input.connectionId, "/views", undefined, {
      data_source_id: source.id,
    });
    const seenViews = new Set<string>();
    for (const rawRef of refs) {
      const ref = z.object({ id: z.string().min(1) }).parse(rawRef);
      if (seenViews.has(ref.id)) continue;
      seenViews.add(ref.id);
      const view = viewSchema.parse(
        await request(
          input.connectionId,
          `/views/${encodeURIComponent(ref.id)}`,
        ),
      );
      if (view.id !== ref.id || view.data_source_id !== source.id)
        throw new DatabaseCatalogError(
          "Workspace view source changed. Refresh and try again.",
        );
      const configured = view.configuration?.date_property_id;
      const configuredProperty = Object.values(source.properties).find(
        ({ id }) => id === configured,
      );
      const datePropertyId =
        configuredProperty &&
        ["date", "formula"].includes(configuredProperty.type)
          ? configuredProperty.id
          : (dateProperties[0] ?? null);
      const databaseId = view.parent.database_id;
      let database = databases.get(databaseId);
      if (!database) {
        const metadata = databaseSchema.parse(
          await request(
            input.connectionId,
            `/databases/${encodeURIComponent(databaseId)}`,
          ),
        );
        if (metadata.id !== databaseId)
          throw new DatabaseCatalogError(
            "Workspace database identity changed. Refresh and try again.",
          );
        database = {
          id: databaseId,
          title: metadata.title
            .map((part) => part.plain_text ?? part.text?.content ?? "")
            .join(""),
          views: [],
        };
        databases.set(databaseId, database);
      }
      database.views.push({
        id: view.id,
        title: view.name,
        type: view.type,
        dataSourceId: source.id,
        datePropertyId,
      });
    }
  }
  return [...databases.values()];
}

export async function discoverWorkspaceDatabases(input: {
  ownerEmail: string;
  connectionId: string;
  query?: string;
}): Promise<WorkspaceDatabase[]> {
  try {
    return await discoverDatabases(input);
  } catch (error) {
    if (
      error instanceof DatabaseCatalogError ||
      isAgentConnectionRequiredError(error)
    )
      throw error;
    throw new DatabaseCatalogError(
      "Workspace database discovery failed. Check the connection and try again.",
    );
  }
}
