import { defineAction } from "@agent-native/core/action";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";

import { getSchedulingContext } from "../server/context.js";
import { currentUserEmail, requireOwnedCredential } from "./_helpers.js";

export default defineAction({
  description: "Toggle whether a calendar is checked for conflicts",
  schema: z.object({
    credentialId: z.string(),
    externalId: z.string(),
    include: z.boolean(),
  }),
  run: async (args) => {
    const { getDb, schema } = getSchedulingContext();
    const credential = await requireOwnedCredential(args.credentialId);
    if (args.include) {
      await getDb().insert(schema.selectedCalendars).values({
        id: nanoid(),
        credentialId: args.credentialId,
        userEmail: currentUserEmail(),
        externalId: args.externalId,
        integration: credential.type,
        createdAt: new Date().toISOString(),
      });
    } else {
      await getDb()
        .delete(schema.selectedCalendars)
        .where(
          and(
            eq(schema.selectedCalendars.credentialId, args.credentialId),
            eq(schema.selectedCalendars.externalId, args.externalId),
          ),
        );
    }
    return { ok: true };
  },
});
