import { defineAction } from "@agent-native/core/action";
import { getRequestOrgId } from "@agent-native/core/server";
import { z } from "zod";

import {
  requireAutoArchiveOwner,
  resolveAutoArchiveAccount,
  withAutoArchiveErrors,
} from "../server/lib/mail-auto-archive-actions.js";
import { reconcileAutoArchiveWrites } from "../server/lib/mail-auto-archive-engine.js";
import { listAutoArchiveLogPage } from "../server/lib/mail-auto-archive-store.js";
import {
  autoArchiveAccountInputSchema,
  autoArchiveLogEntrySchema,
} from "../shared/mail-auto-archive.js";

export default defineAction({
  description:
    "Read what Auto Archive rules archived and why, with the sender, subject, rule and log id for each entry. Use it to answer what a rule archived and to pass logIds to undo-auto-archive. Includes senders and subjects.",
  schema: autoArchiveAccountInputSchema.extend({
    cursor: z
      .string()
      .optional()
      .describe("nextCursor from the previous page; omit for the first page."),
  }),
  outputSchema: z.object({
    entries: z.array(autoArchiveLogEntrySchema),
    nextCursor: z.string().nullable(),
  }),
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: ({ accountEmail, cursor }) =>
    withAutoArchiveErrors(async () => {
      const ownerEmail = requireAutoArchiveOwner();
      const account = await resolveAutoArchiveAccount(ownerEmail, accountEmail);
      // Reading history only settles writes that already finished, so it
      // needs no write access.
      await reconcileAutoArchiveWrites(
        ownerEmail,
        account,
        getRequestOrgId() ?? null,
        { retry: false },
      );
      return listAutoArchiveLogPage(ownerEmail, account, cursor);
    }),
});
