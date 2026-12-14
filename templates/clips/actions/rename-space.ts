import { defineAction, defineActionErrors } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { requireOrganizationAccess } from "../server/lib/recordings.js";

const errors = defineActionErrors("space_name_taken");

export default defineAction({
  description:
    "Rename a space and/or change its color / emoji. Names are unique within an organization, ignoring case and surrounding whitespace.",
  schema: z.object({
    id: z.string().describe("Space id"),
    name: z
      .string()
      .min(1)
      .optional()
      .describe(
        "New name; must be unique within the organization, ignoring case and surrounding whitespace",
      ),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{3,8}$/)
      .optional()
      .describe("New hex color"),
    iconEmoji: z
      .string()
      .nullish()
      .describe("New emoji glyph — pass null to clear"),
  }),
  mcpTool: "search",
  errors,
  run: async (args) => {
    const db = getDb();
    const [existing] = await db
      .select()
      .from(schema.spaces)
      .where(eq(schema.spaces.id, args.id));
    if (!existing) throw new Error(`Space not found: ${args.id}`);
    await requireOrganizationAccess(existing.organizationId, ["admin"]);

    const patch: Record<string, unknown> = {};
    if (typeof args.name === "string") patch.name = args.name.trim();
    if (typeof args.color === "string") patch.color = args.color;
    if (args.iconEmoji !== undefined) patch.iconEmoji = args.iconEmoji ?? null;

    if (Object.keys(patch).length === 0) {
      return {
        id: args.id,
        name: existing.name,
        color: existing.color,
        iconEmoji: existing.iconEmoji,
        changed: false,
      };
    }

    await db.transaction(async (tx) => {
      if (typeof patch.name === "string") {
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${`clips:space-name:${existing.organizationId}`}, 0::bigint))`,
        );
        const duplicates = await tx
          .select({ id: schema.spaces.id })
          .from(schema.spaces)
          .where(
            and(
              eq(schema.spaces.organizationId, existing.organizationId),
              ne(schema.spaces.id, args.id),
              sql`lower(trim(${schema.spaces.name})) = lower(${patch.name})`,
            ),
          )
          .limit(1);
        if (duplicates.length > 0) {
          errors.noWrite(
            "A space with that name already exists in this organization.",
            "space_name_taken",
            { statusCode: 409 },
          );
        }
      }

      await tx
        .update(schema.spaces)
        .set(patch)
        .where(eq(schema.spaces.id, args.id));
    });
    await writeAppState("refresh-signal", { ts: Date.now() });

    const [updated] = await db
      .select()
      .from(schema.spaces)
      .where(eq(schema.spaces.id, args.id));

    console.log(`Renamed space ${args.id}`);
    return {
      id: args.id,
      name: updated?.name,
      color: updated?.color,
      iconEmoji: updated?.iconEmoji,
      changed: true,
    };
  },
});
