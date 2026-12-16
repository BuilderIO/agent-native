import { fail } from "@agent-native/core/action";
import type { AgentActionSurfaceDetails } from "@agent-native/core/server";

import { botWhisperScopeSchema } from "../../shared/bot-whisper.js";
import { mailSummaryActionScopeSchema } from "../../shared/mail-summary-scope.js";

export const READ_MAIL_SUMMARY_INPUT_ACTION = "read-mail-summary-input";

const WHISPER_ACTIONS = ["read-bot-whisper-input", "reply-to-bot-whisper"];

type MailSummarySurfaceDetails = Pick<
  AgentActionSurfaceDetails,
  "availableActionNames" | "actionScope"
>;

/**
 * Keeps the private body-reading tool out of ordinary turns. Only a strict,
 * server-minted action scope may expose it, and then it is the only tool the
 * model can call. An unscoped turn is otherwise unchanged: every other
 * available tool stays visible.
 */
export function resolveMailSummaryActionSurface(
  details: MailSummarySurfaceDetails,
) {
  if (details.actionScope === undefined) {
    return {
      allowedActionNames: details.availableActionNames.filter(
        (name) =>
          name !== READ_MAIL_SUMMARY_INPUT_ACTION &&
          !WHISPER_ACTIONS.includes(name),
      ),
    };
  }

  const whisper = botWhisperScopeSchema.safeParse(details.actionScope);
  if (whisper.success) {
    if (
      !WHISPER_ACTIONS.every((name) =>
        details.availableActionNames.includes(name),
      )
    )
      fail("Private whisper tools unavailable.", {
        statusCode: 503,
        errorCode: "whisper_tools_unavailable",
      });
    return { allowedActionNames: WHISPER_ACTIONS, actionScope: whisper.data };
  }
  const parsed = mailSummaryActionScopeSchema.safeParse(details.actionScope);
  if (!parsed.success)
    fail("Invalid mail summary scope", {
      statusCode: 400,
      errorCode: "invalid_mail_summary_scope",
    });

  if (!details.availableActionNames.includes(READ_MAIL_SUMMARY_INPUT_ACTION))
    fail("Mail summary scope is unavailable", {
      statusCode: 503,
      errorCode: "mail_summary_scope_unavailable",
    });

  return {
    allowedActionNames: [READ_MAIL_SUMMARY_INPUT_ACTION],
    actionScope: parsed.data,
  };
}
