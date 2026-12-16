import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import {
  requireAutoArchiveOwner,
  requireAutoArchiveRule,
  withAutoArchiveErrors,
} from "../server/lib/mail-auto-archive-actions.js";
import { requireAutoArchiveSupport } from "../server/lib/mail-auto-archive-engine.js";
import {
  setAutoArchiveRuleEnabled,
  viewAutoArchiveRule,
} from "../server/lib/mail-auto-archive-store.js";

export default defineAction({
  description:
    "Turn an Auto Archive rule on or off from Settings. Turning on requires a preview of the rule as it stands now.",
  schema: z.object({ id: z.string().min(1), enabled: z.boolean() }),
  uiOnly: true,
  agentTool: false,
  persistInBrowser: false,
  run: ({ id, enabled }) =>
    withAutoArchiveErrors(async () => {
      const ownerEmail = requireAutoArchiveOwner();
      const rule = await requireAutoArchiveRule(ownerEmail, id);
      if (enabled) await requireAutoArchiveSupport(rule);
      const updated = await setAutoArchiveRuleEnabled(
        ownerEmail,
        rule,
        enabled,
      );
      if (!updated) {
        fail("Preview this rule before turning it on.", {
          errorCode: "preview_required",
          statusCode: 409,
        });
      }
      return { rule: await viewAutoArchiveRule(ownerEmail, updated) };
    }),
});
