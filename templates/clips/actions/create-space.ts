import { defineAction, defineActionErrors } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { nanoid, requireOrganizationAccess } from "../server/lib/recordings.js";

const errors = defineActionErrors("space_name_taken");

export default defineAction({
  description:
    "Create a new space inside the active organization. Spaces are topic-scoped sub-containers — recordings can live in zero or more spaces. Names are unique within an organization, ignoring case and surrounding whitespace.",
  schema: z.object({
    organizationId: z
      .string()
      .optional()
      .describe("Organization id (defaults to the caller's active org)"),
    name: z
      .string()
      .min(1)
      .describe(
        "Space name; must be unique within the organization, ignoring case and surrounding whitespace",
      ),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{3,8}$/)
      .nullish()
      .describe("Hex color for the space chip"),
    iconEmoji: z
      .string()
      .nullish()
      .describe("Emoji glyph rendered next to the space name"),
  }),
  mcpTool: "search",
  errors,
  run: async (args) => {
    const db = getDb();
    const { organizationId } = await requireOrganizationAccess(
      args.organizationId,
      ["admin"],
    );

    const name = args.name.trim();
    // guard:allow-raw-color — persisted space default matches the database column default.
    const color = args.color ?? "#18181B";
    const id = nanoid();
    const now = new Date().toISOString();
    await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtextextended(${`clips:space-name:${organizationId}`}, 0::bigint))`,
      );
      const duplicates = await tx
        .select({ id: schema.spaces.id })
        .from(schema.spaces)
        .where(
          and(
            eq(schema.spaces.organizationId, organizationId),
            sql`lower(trim(${schema.spaces.name})) = lower(${name})`,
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

      await tx.insert(schema.spaces).values({
        id,
        organizationId,
        name,
        color,
        iconEmoji: args.iconEmoji ?? null,
        createdAt: now,
      });
    });

    await writeAppState("refresh-signal", { ts: Date.now() });
    console.log(`Created space "${args.name}" (${id})`);
    return {
      id,
      organizationId,
      name,
      color,
      iconEmoji: args.iconEmoji ?? null,
      createdAt: now,
    };
  },
});
