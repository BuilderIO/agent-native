import { defineAction, fail } from "@agent-native/core/action";
import { resolveAccess } from "@agent-native/core/sharing";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { fieldsRevision } from "../server/lib/merge-fields.js";
import {
  toPublicFormSettings,
  type FormField,
  type FormSettings,
} from "../shared/types.js";

function canReadPrivateFormData(role: string): boolean {
  return role === "owner" || role === "editor" || role === "admin";
}

export default defineAction({
  access: { scope: "public" },
  description: "Get a single form by ID with all fields and settings.",
  schema: z.object({
    id: z.string().describe("Form ID"),
  }),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: "search",
  run: async (args) => {
    const access = await resolveAccess("form", args.id);
    if (!access) {
      fail(`Form ${args.id} not found`, {
        errorCode: "form_not_found",
        statusCode: 404,
      });
    }

    const row = access.resource as typeof schema.forms.$inferSelect;

    const db = getDb();
    const [count] = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.responses)
      .where(eq(schema.responses.formId, args.id));

    const settings = JSON.parse(row.settings) as FormSettings;

    return {
      id: row.id,
      title: row.title,
      description: row.description ?? undefined,
      slug: row.slug,
      fields: JSON.parse(row.fields) as FormField[],
      revision: fieldsRevision(row.fields),
      settings: (canReadPrivateFormData(access.role)
        ? settings
        : toPublicFormSettings(settings)) as FormSettings,
      status: row.status,
      visibility: row.visibility,
      ownerEmail: row.ownerEmail,
      role: access.role,
      responseCount: count?.count ?? 0,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt ?? null,
    };
  },
});
