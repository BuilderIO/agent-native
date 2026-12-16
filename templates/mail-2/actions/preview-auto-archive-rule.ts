import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  requireAutoArchiveOwner,
  requireAutoArchiveRule,
  withAutoArchiveErrors,
} from "../server/lib/mail-auto-archive-actions.js";
import {
  previewAutoArchiveRule,
  requireAutoArchiveSupport,
} from "../server/lib/mail-auto-archive-engine.js";
import { recordAutoArchivePreview } from "../server/lib/mail-auto-archive-store.js";

export default defineAction({
  description:
    "Show the user what a rule would catch in their newest inbox threads, without changing any mail. Seeing this preview is what unlocks turning the rule on.",
  schema: z.object({ id: z.string().min(1) }),
  uiOnly: true,
  agentTool: false,
  audit: { recordInputs: false },
  persistInBrowser: false,
  run: ({ id }) =>
    withAutoArchiveErrors(async () => {
      const ownerEmail = requireAutoArchiveOwner();
      const rule = await requireAutoArchiveRule(ownerEmail, id);
      await requireAutoArchiveSupport(rule);
      const preview = await previewAutoArchiveRule(rule);
      await recordAutoArchivePreview(ownerEmail, rule, preview.counts);
      return preview;
    }),
});
