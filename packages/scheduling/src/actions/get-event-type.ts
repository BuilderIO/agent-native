import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import {
  getEventTypeById,
  getEventTypeBySlug,
} from "../server/event-types-repo.js";
import type { Location } from "../shared/index.js";

function publicLocation(location: Location): Location {
  const copy = { ...location };
  delete copy.credentialId;
  return copy;
}

export default defineAction({
  description: "Get a single event type by id or (owner+slug)",
  schema: z.object({
    id: z.string().optional(),
    slug: z.string().optional(),
    ownerEmail: z.string().optional(),
    teamId: z.string().optional(),
  }),
  run: async (args) => {
    if (args.id) {
      await assertAccess("event-type", args.id, "viewer");
      return { eventType: await getEventTypeById(args.id) };
    }
    if (args.slug) {
      const eventType = await getEventTypeBySlug({
        slug: args.slug,
        ...(args.ownerEmail !== undefined
          ? { ownerEmail: args.ownerEmail }
          : {}),
        ...(args.teamId !== undefined ? { teamId: args.teamId } : {}),
      });
      return {
        eventType: eventType
          ? {
              ...eventType,
              locations: eventType.locations.map(publicLocation),
            }
          : eventType,
      };
    }
    throw new Error("Provide id or slug");
  },
});
