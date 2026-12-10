import { fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { resolveAccess } from "@agent-native/core/sharing";
import { and, eq, sql } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";

export async function assertPreviewInvite(designId: string): Promise<void> {
  const email = getRequestUserEmail()?.trim().toLowerCase();
  if (!email) {
    fail("Sign in to open this preview", {
      errorCode: "sign_in_required",
      statusCode: 401,
    });
  }
  const access = await resolveAccess("design", designId);
  if (!access) {
    fail("Preview not found", { errorCode: "not_found", statusCode: 404 });
  }
  if (access.role === "owner") return;

  const invites = await getDb()
    .select({ id: schema.designShares.resourceId })
    .from(schema.designShares)
    .where(
      and(
        eq(schema.designShares.resourceId, designId),
        eq(schema.designShares.principalType, "user"),
        sql`lower(${schema.designShares.principalId}) = ${email}`,
      ),
    )
    .limit(1);
  if (invites.length === 0) {
    fail("You need an invite to open this preview", {
      errorCode: "invite_required",
      statusCode: 403,
    });
  }
}
