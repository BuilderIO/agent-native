import { defineAction } from "@agent-native/core/action";

import {
  requireAutoArchiveOwner,
  resolveAutoArchiveAccount,
  withAutoArchiveErrors,
} from "../server/lib/mail-auto-archive-actions.js";
import { listAutoArchiveRules } from "../server/lib/mail-auto-archive-store.js";
import { autoArchiveAccountInputSchema } from "../shared/mail-auto-archive.js";

export default defineAction({
  description:
    "List the user's Auto Archive rules with their on/off state, preview status and last run. Returns no mail content.",
  schema: autoArchiveAccountInputSchema,
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: ({ accountEmail }) =>
    withAutoArchiveErrors(async () => {
      const ownerEmail = requireAutoArchiveOwner();
      const account = await resolveAutoArchiveAccount(ownerEmail, accountEmail);
      return {
        accountEmail: account,
        rules: await listAutoArchiveRules(ownerEmail, account),
      };
    }),
});
