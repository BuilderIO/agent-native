import { defineAction } from "@agent-native/core/action";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";

import { getSchedulingContext } from "../server/context.js";
import { currentUserEmail, requireOwnedCredential } from "./_helpers.js";

export default defineAction({
  description:
    "Set the destination calendar for new events (optionally scoped to an event type)",
  schema: z.object({
    credentialId: z.string(),
    externalId: z.string(),
    eventTypeId: z.string().optional(),
  }),
  run: async (args) => {
    const { getDb, schema } = getSchedulingContext();
    const credential = await requireOwnedCredential(args.credentialId);
    await getDb()
      .delete(schema.destinationCalendars)
      .where(eq(schema.destinationCalendars.credentialId, args.credentialId));
    await getDb()
      .insert(schema.destinationCalendars)
      .values({
        id: nanoid(),
        credentialId: args.credentialId,
        userEmail: currentUserEmail(),
        integration: credential.type,
        externalId: args.externalId,
        eventTypeId: args.eventTypeId ?? null,
        createdAt: new Date().toISOString(),
      });
    return { ok: true };
  },
});
