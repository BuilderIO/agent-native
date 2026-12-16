import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import {
  requireAutoArchiveOwner,
  requireAutoArchiveRule,
  withAutoArchiveErrors,
} from "../server/lib/mail-auto-archive-actions.js";
import {
  AUTO_ARCHIVE_FAILURE_RETRY_MS,
  AUTO_ARCHIVE_INTERVAL_MS,
  runAutoArchiveRule,
} from "../server/lib/mail-auto-archive-engine.js";
import {
  claimAutoArchiveRule,
  getAutoArchiveRule,
  releaseAutoArchiveRule,
  viewAutoArchiveRule,
} from "../server/lib/mail-auto-archive-store.js";
import { authorizeMailConnectorWrite } from "../server/lib/mail-connector-write.js";

export default defineAction({
  description:
    "Run an Auto Archive rule that is already on, right now, instead of waiting for its next scheduled run. Refuses a rule that is off; only the user can turn one on, in Settings > Auto Archive.",
  schema: z.object({ id: z.string().min(1) }),
  http: { method: "POST" },
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: true,
  },
  authorize: authorizeMailConnectorWrite,
  persistInBrowser: false,
  run: ({ id }) =>
    withAutoArchiveErrors(async () => {
      const ownerEmail = requireAutoArchiveOwner();
      const rule = await requireAutoArchiveRule(ownerEmail, id);
      if (!rule.enabled) {
        fail("Turn this rule on before running it.", {
          errorCode: "rule_off",
          statusCode: 409,
        });
      }
      const claimId = await claimAutoArchiveRule(rule);
      if (!claimId) {
        fail("This rule is already running.", {
          errorCode: "rule_busy",
          statusCode: 409,
        });
      }
      let nextRunAt = Date.now() + AUTO_ARCHIVE_FAILURE_RETRY_MS;
      try {
        const { ok } = await runAutoArchiveRule(rule, "manual");
        if (ok) nextRunAt = Date.now() + AUTO_ARCHIVE_INTERVAL_MS;
      } finally {
        await releaseAutoArchiveRule(rule, claimId, nextRunAt);
      }
      const current = await getAutoArchiveRule(ownerEmail, id);
      return {
        rule: current ? await viewAutoArchiveRule(ownerEmail, current) : null,
      };
    }),
});
