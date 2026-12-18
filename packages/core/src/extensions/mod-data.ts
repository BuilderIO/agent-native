import { randomUUID } from "node:crypto";

import { z } from "zod";

import { defineAction, fail, type ActionRunContext } from "../action.js";
import { getAppConfig } from "../app-config/index.js";
import { getDbExec } from "../db/client.js";
import { orgRoleAtLeast } from "../org/permissions.js";
import { readOrgMemberRole } from "../server/personal-provider-key-policy.js";
import { ensureExtensionsTables } from "./store.js";

const MAX_DATA_BYTES = 1024 * 1024;
const identifier = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,127}$/);
const keySchema = z.object({
  modId: identifier,
  collection: identifier,
  itemId: z
    .string()
    .min(1)
    .max(512)
    .refine((id) => !id.includes("\0")),
  scope: z.enum(["user", "org"]).optional(),
});

async function resolveDataScope(
  key: z.infer<typeof keySchema>,
  context: ActionRunContext | undefined,
  write: boolean,
) {
  const email = context?.userEmail?.trim().toLowerCase();
  if (!email) {
    fail("Sign in to access mod data.", { statusCode: 401 });
  }

  const app = getAppConfig().app;
  const appId = context?.appId?.trim() || app.id || app.packageName || app.slug;
  if (!appId) {
    fail("Configure an app ID to use mod data.", { statusCode: 503 });
  }

  const scope = key.scope ?? "user";
  const orgId = context?.orgId ?? null;
  if (scope === "org") {
    if (!orgId) {
      fail("Select an organization to access shared mod data.", {
        statusCode: 400,
      });
    }
    if (
      !orgRoleAtLeast(
        await readOrgMemberRole(orgId, email),
        write ? "admin" : "member",
      )
    ) {
      fail(
        write
          ? "Only organization owners and admins can write shared mod data."
          : "Only organization members can read shared mod data.",
        { statusCode: 403 },
      );
    }
  }

  return {
    toolId: `mod:${JSON.stringify([appId, key.modId])}`,
    email,
    scope,
    orgId,
    scopeKey: scope === "org" ? `org:${orgId}` : JSON.stringify([orgId, email]),
  };
}

export const getModData = defineAction({
  description:
    "Read a JSON value owned by a host app mod. Use collection 'options' for a preference or an app record type such as 'app.document' and the record ID for metadata.",
  schema: keySchema,
  outputSchema: z.discriminatedUnion("found", [
    z.object({ found: z.literal(false) }),
    z.object({ found: z.literal(true), data: z.json() }),
  ]),
  http: { method: "GET" },
  readOnly: true,
  requiresAuth: true,
  mcpTool: false,
  toolCallable: false,
  run: async (key, context) => {
    const { toolId, scopeKey } = await resolveDataScope(key, context, false);
    await ensureExtensionsTables();
    const { rows } = await getDbExec().execute({
      sql: `SELECT data FROM tool_data
        WHERE tool_id = ? AND collection = ? AND scope_key = ? AND item_id = ?
        LIMIT 1`,
      args: [toolId, key.collection, scopeKey, key.itemId],
    });
    const row = rows[0];
    return row
      ? { found: true as const, data: JSON.parse(String(row.data)) }
      : { found: false as const };
  },
});

export const setModData = defineAction({
  description:
    "Set a JSON value owned by a host app mod. Use collection 'options' for a preference or an app record type such as 'app.document' and the record ID for metadata. User scope is private. Only organization owners and admins can write shared values.",
  schema: keySchema.extend({ data: z.json() }),
  outputSchema: z.object({ ok: z.literal(true) }),
  requiresAuth: true,
  retrySafe: true,
  mcpTool: false,
  toolCallable: false,
  maxBodyBytes: MAX_DATA_BYTES + 8192,
  run: async ({ data, ...key }, context) => {
    const { toolId, email, scope, orgId, scopeKey } = await resolveDataScope(
      key,
      context,
      true,
    );
    const encoded = JSON.stringify(data);
    if (Buffer.byteLength(encoded, "utf8") > MAX_DATA_BYTES) {
      fail("Mod data exceeds the 1 MiB limit.", { statusCode: 413 });
    }
    await ensureExtensionsTables();
    await getDbExec().execute({
      sql: `INSERT INTO tool_data
        (id, tool_id, collection, item_id, data, owner_email, scope, org_id, scope_key)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (tool_id, collection, scope_key, item_id)
        DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
      args: [
        randomUUID(),
        toolId,
        key.collection,
        key.itemId,
        encoded,
        email,
        scope,
        scope === "org" ? orgId : null,
        scopeKey,
      ],
    });
    return { ok: true as const };
  },
});
