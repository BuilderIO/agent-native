import { defineAction, fail } from "@agent-native/core/action";
import { getRequestRunContext } from "@agent-native/core/server/request-context";
import { z } from "zod";

import { requireSilentPrepBot } from "../server/silent-prep-bot.js";
import { saveSilentPrepBrief } from "../server/silent-prep-brief-store.js";
import {
  normalizeSilentPrepBullets,
  readySilentPrepBriefSchema,
  SILENT_PREP_ACTION_SCOPE,
  silentPrepTargetSchema,
} from "../shared/silent-prep-bot.js";

export default defineAction({
  description:
    "Save three short plain-text bullets as the current user's private prep brief. Use the eventId and requestId from request-silent-prep-brief. This action only stores the brief in Calendar.",
  schema: silentPrepTargetSchema.extend({
    bullets: z
      .array(z.string().max(1_000))
      .length(3)
      .describe(
        "Exactly three plain-text bullets, each 1 to 300 characters after normalization.",
      ),
  }),
  outputSchema: readySilentPrepBriefSchema,
  persistInChatHistory: false,
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  toolCallable: false,
  retrySafe: true,
  audit: { recordInputs: false },
  run: async ({ eventId, requestId, bullets }, ctx) => {
    const owner = await requireSilentPrepBot(ctx);
    const scope = getRequestRunContext()?.actionScope;
    if (
      scope?.kind === SILENT_PREP_ACTION_SCOPE &&
      (scope.eventId !== eventId || scope.requestId !== requestId)
    ) {
      fail("Use the Calendar event and request assigned to this prep run.", {
        errorCode: "silent_prep_scope_mismatch",
        statusCode: 403,
      });
    }
    const normalized = normalizeSilentPrepBullets(bullets);
    if (!normalized.success) {
      fail("Write three nonempty bullets of 300 characters or fewer.", {
        errorCode: "silent_prep_bullets_invalid",
        statusCode: 400,
      });
    }
    const brief = await saveSilentPrepBrief(
      { ...owner, eventId, requestId },
      normalized.data,
    );
    if (!brief) {
      fail("This prep request is no longer current. Start a new prep brief.", {
        errorCode: "silent_prep_request_not_current",
        statusCode: 409,
      });
    }
    if (scope?.kind === SILENT_PREP_ACTION_SCOPE) ctx?.settle?.();
    return brief;
  },
});
