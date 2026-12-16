import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  readArchiveReviewStatus,
  readMailChanges,
} from "../server/lib/mail-pending-change.js";
import { archiveReviewStatusSchema } from "../shared/mail-pending-change.js";

export default defineAction({
  description: "List Mail changes awaiting review in this tab.",
  schema: z.object({ archiveId: z.string().uuid().optional() }),
  outputSchema: z.object({
    archiveStatus: archiveReviewStatusSchema.optional(),
    changes: z.array(
      z.object({
        id: z.string().uuid(),
        payload: z.discriminatedUnion("kind", [
          z.object({
            kind: z.literal("archive"),
            accountEmail: z.string(),
            threadIds: z.array(z.string()),
          }),
          z.object({
            kind: z.literal("rule"),
            accountEmail: z.string(),
            id: z.string(),
            version: z.string(),
            threadIds: z.array(z.string()),
          }),
        ]),
      }),
    ),
  }),
  http: { method: "GET" },
  uiOnly: true,
  readOnly: true,
  persistInBrowser: false,
  run: async ({ archiveId }) =>
    archiveId
      ? { changes: [], archiveStatus: await readArchiveReviewStatus(archiveId) }
      : {
          changes: (await readMailChanges()).flatMap(({ id, payload }) =>
            payload.kind === "send" ? [] : [{ id, payload }],
          ),
        },
});
