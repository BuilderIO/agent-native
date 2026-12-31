import { defineAction, fail } from "@agent-native/core/action";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getSchedulingContext } from "../server/context.js";
import { getCalendarProvider } from "../server/providers/registry.js";
import { requireOwnedCredential } from "./_helpers.js";

export default defineAction({
  description:
    "List all calendars a credential has access to, with selected flag",
  schema: z.object({ credentialId: z.string() }),
  run: async (args) => {
    const { getDb, schema } = getSchedulingContext();
    const credential = await requireOwnedCredential(args.credentialId);
    const provider = getCalendarProvider(credential.type);
    if (!provider) {
      fail(`No provider for ${credential.type}`, {
        errorCode: "provider_not_configured",
        statusCode: 412,
      });
    }
    const all = await provider.listCalendars({
      credentialId: args.credentialId,
    });
    const selected = await getDb()
      .select({ externalId: schema.selectedCalendars.externalId })
      .from(schema.selectedCalendars)
      .where(eq(schema.selectedCalendars.credentialId, args.credentialId));
    const selectedSet = new Set(selected.map((r: any) => r.externalId));
    const destination = await getDb()
      .select({ externalId: schema.destinationCalendars.externalId })
      .from(schema.destinationCalendars)
      .where(eq(schema.destinationCalendars.credentialId, args.credentialId));
    const destinationId = destination[0]?.externalId;
    return {
      calendars: all.map((c) => ({
        ...c,
        isSelected: selectedSet.has(c.externalId),
        isDestination: c.externalId === destinationId,
      })),
    };
  },
});
