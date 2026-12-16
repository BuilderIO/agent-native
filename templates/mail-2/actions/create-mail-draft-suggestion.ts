import { defineAction, fail } from "@agent-native/core/action";
import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import { z } from "zod";

import {
  MAIL_DRAFT_SUGGESTION_RENDERER,
  normalizeMailDraftSuggestion,
} from "../shared/mail-draft-suggestion.js";
import { MAIL_RECIPIENT_ALLOWLIST } from "../shared/mail-recipient-policy.js";

const schema = z.object({
  threadId: z.string().trim().min(1).max(200),
  to: z.enum(MAIL_RECIPIENT_ALLOWLIST),
  subject: z.string().max(998),
  bodyText: z.string().trim().min(1).max(50_000),
});

export default defineAction({
  description:
    "Return a structured, unsent local draft suggestion for the currently selected Mail conversation. Call only when the user asks for a draft, and use the selected thread ID from view-screen. The conversation body is not provided for connected Gmail; do not infer message content from identifiers. Only the synthetic recipients in the sample allowlist are accepted. This action never sends or writes email.",
  schema,
  http: false,
  readOnly: true,
  agentTool: true,
  mcpTool: false,
  chatUI: {
    renderer: MAIL_DRAFT_SUGGESTION_RENDERER,
    when: (_args, result) => normalizeMailDraftSuggestion(result) !== null,
    projectResult: (_args, result) => normalizeMailDraftSuggestion(result),
  },
  run: async (args) => {
    const [navigation, selection] = await Promise.all([
      readAppStateForCurrentTab("navigation"),
      readAppStateForCurrentTab("mail-selection"),
    ]);
    const destination = navigation?.destination ?? navigation?.view;
    if (
      destination !== "mail" ||
      selection?.selectedThreadId !== args.threadId
    ) {
      fail("Select the conversation before creating a draft suggestion.", {
        errorCode: "mail_thread_not_selected",
        statusCode: 409,
      });
    }

    return {
      threadId: args.threadId,
      to: args.to,
      subject: args.subject,
      bodyText: args.bodyText,
      sent: false,
    };
  },
});
