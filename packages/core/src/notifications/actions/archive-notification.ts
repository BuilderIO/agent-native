import { z } from "zod";

import { defineAction, fail } from "../../action.js";
import { setNotificationArchived } from "../store.js";

export default defineAction({
  description:
    "Archive one of the current user's notifications so it leaves their inbox, the same as dismissing it in the notifications menu. The notification is kept, not deleted. Get ids from manage-notifications action=list.",
  schema: z.object({
    id: z.string().min(1).describe("The notification id to archive."),
  }),
  outputSchema: z.object({
    id: z.string(),
    archivedAt: z.string(),
  }),
  http: { method: "POST" },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async ({ id }, ctx) => {
    const owner = ctx?.userEmail;
    if (!owner) fail("Not authenticated.", { statusCode: 401 });
    const archived = await setNotificationArchived(id, owner, true);
    if (!archived?.archivedAt) {
      fail(`No notification with id "${id}".`, { statusCode: 404 });
    }
    return { id: archived.id, archivedAt: archived.archivedAt };
  },
});
