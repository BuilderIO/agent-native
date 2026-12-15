import { defineAction } from "@agent-native/core/action";
import { readOrgMemberRole } from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { accessFilter } from "@agent-native/core/sharing";
import { and, desc, eq, getTableColumns, inArray, ne } from "drizzle-orm";
import { createError } from "h3";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  MAX_TEAM_VOCABULARY,
  mergeVocabulary,
  vocabularyKey,
} from "../server/lib/vocabulary.js";

export default defineAction({
  description:
    'List the vocabulary dictation uses: the current user\'s personal entries (auto-learned from post-paste dictation edits or added by hand) plus the team entries of their organization. Each entry has scope "personal" or "team"; a personal entry with the same term hides the team entry in `vocabulary`. `team` lists every team entry, and `canManageTeam` says whether the user may add or remove them.',
  schema: z.object({
    limit: z.coerce.number().int().min(1).max(1000).default(500),
  }),
  http: { method: "GET" },
  mcpTool: "search",
  run: async (args) => {
    const db = getDb();
    const email = getRequestUserEmail();
    const orgId = getRequestOrgId();
    const role = email && orgId ? await readOrgMemberRole(orgId, email) : null;
    const table = schema.vocabulary;
    const key = vocabularyKey(table.term);
    const fields = { ...getTableColumns(table), key };
    const visible = accessFilter(table, schema.vocabularyShares);
    const mine = and(visible, ne(table.visibility, "org"));
    const [personal, teamRows] = await Promise.all([
      db
        .select(fields)
        .from(table)
        .where(mine)
        .orderBy(desc(table.usesCount), table.id)
        .limit(args.limit),
      orgId && role
        ? db
            .select(fields)
            .from(table)
            .where(
              and(visible, eq(table.visibility, "org"), eq(table.orgId, orgId)),
            )
            .orderBy(desc(table.usesCount))
            .limit(MAX_TEAM_VOCABULARY + 1)
        : [],
    ]);
    if (teamRows.length > MAX_TEAM_VOCABULARY) {
      throw createError({
        statusCode: 409,
        statusMessage: "Team dictionary exceeds the organization limit",
      });
    }
    if (personal.length === args.limit && teamRows.length) {
      const overrides = await db
        .selectDistinctOn([key], fields)
        .from(table)
        .where(
          and(
            mine,
            inArray(
              key,
              teamRows.map((row) => row.key),
            ),
          ),
        )
        .orderBy(key, desc(table.usesCount), table.id)
        .limit(MAX_TEAM_VOCABULARY);
      const listed = new Set(personal.map((row) => row.id));
      personal.push(...overrides.filter((row) => !listed.has(row.id)));
    }
    return {
      vocabulary: mergeVocabulary([...personal, ...teamRows]),
      team: teamRows
        .map(({ key: _key, ...row }) => ({ ...row, scope: "team" as const }))
        .sort((a, b) => a.term.localeCompare(b.term)),
      canManageTeam: role === "owner" || role === "admin",
    };
  },
});
