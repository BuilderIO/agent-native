import { z } from "zod";

import { defineAction } from "../../action.js";
import { getDbExec } from "../../db/client.js";

export interface AutomationAccountSearchResult {
  email: string;
  name: string | null;
  avatar: string | null;
  outsideOrganization: boolean;
}

const emailAddress = z.string().email();

export default defineAction({
  description:
    "Search existing accounts for the automation sharing picker. This action never creates or invites accounts.",
  agentTool: false,
  schema: z.object({
    query: z
      .string()
      .trim()
      .min(2)
      .max(320)
      .refine(
        (value) => value.length <= 100 || emailAddress.safeParse(value).success,
        "For searches over 100 characters, enter a complete email address.",
      ),
    limit: z.number().int().min(1).max(20).default(10),
  }),
  http: { method: "GET" },
  readOnly: true,
  parallelSafe: true,
  run: async (
    { query, limit },
    ctx,
  ): Promise<AutomationAccountSearchResult[]> => {
    if (!ctx?.userEmail) {
      throw Object.assign(new Error("Not authenticated."), { statusCode: 401 });
    }

    const emailQuery = query.trim().toLowerCase();
    const exact = emailAddress.safeParse(emailQuery).success;
    if (!ctx.orgId && !exact) return [];
    const term = "%" + emailQuery.replace(/[!%_]/g, "!$&") + "%";
    const accounts = await getDbExec().execute({
      sql: `SELECT u.email, m.email AS member_email,
                   CASE WHEN m.email IS NOT NULL THEN u.name END AS name,
                   CASE WHEN m.email IS NOT NULL THEN u.image END AS image
            FROM "user" u
            LEFT JOIN org_members m ON m.org_id = ? AND LOWER(m.email) = LOWER(u.email)
              AND m.federation_removal_pending_at IS NULL
            WHERE (m.email IS NOT NULL AND
              (LOWER(u.email) LIKE ? ESCAPE '!' OR LOWER(u.name) LIKE ? ESCAPE '!'))
              OR LOWER(u.email) = ?
            ORDER BY CASE WHEN LOWER(u.email) = ? THEN 0 ELSE 1 END, LOWER(u.email)
            LIMIT ?`,
      args: [
        ctx.orgId || null,
        term,
        term,
        exact ? emailQuery : null,
        emailQuery,
        limit,
      ],
    });

    return accounts.rows.map((row) => {
      const email = String(row.email ?? "")
        .trim()
        .toLowerCase();
      const name = String(row.name ?? "").trim();
      const avatar = String(row.image ?? "").trim();
      return {
        email,
        name: name || null,
        avatar: avatar || null,
        outsideOrganization: !row.member_email,
      };
    });
  },
});
