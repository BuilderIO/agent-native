import { defineAction } from "@agent-native/core/action";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { accessFilter } from "@agent-native/core/sharing";
import { and, eq, ne } from "drizzle-orm";
import { createError } from "h3";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { ownerEmailMatches } from "../server/lib/recordings.js";
import {
  requireTeamEditor,
  withTeamVocabulary,
} from "../server/lib/vocabulary.js";

export default defineAction({
  description:
    "Remove a vocabulary entry by id. A personal entry can only be removed by its owner; a team entry only by an admin or owner of the organization it belongs to.",
  schema: z.object({
    id: z.string().describe("Vocabulary entry id"),
  }),
  http: { method: "DELETE" },
  mcpTool: "search",
  run: async (args) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      throw createError({
        statusCode: 401,
        statusMessage: "Authentication required",
      });
    }

    const db = getDb();
    const table = schema.vocabulary;
    const id = eq(table.id, args.id);
    const personal = await db
      .delete(table)
      .where(
        and(
          id,
          ownerEmailMatches(table.ownerEmail, ownerEmail),
          ne(table.visibility, "org"),
        ),
      )
      .returning({ id: table.id });
    if (personal.length) return { id: args.id };

    const orgId = getRequestOrgId();
    if (orgId) {
      const team = and(
        id,
        eq(table.orgId, orgId),
        eq(table.visibility, "org"),
        accessFilter(table, schema.vocabularyShares),
      );
      const found = await db
        .select({ id: table.id })
        .from(table)
        .where(team)
        .limit(1);
      if (found.length) {
        await requireTeamEditor(ownerEmail);
        const removed = await withTeamVocabulary(orgId, async (tx) =>
          tx.delete(table).where(team).returning({ id: table.id }),
        );
        if (removed.length) return { id: args.id };
      }
    }
    throw createError({
      statusCode: 404,
      statusMessage: "Vocabulary entry not found",
    });
  },
});
