import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { putUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { listGmailLabels } from "../server/lib/gmail-labels.js";
import { reminderLabelSettingKey } from "../shared/reminder-label.js";

export default defineAction({
  description:
    "Agent-only (the original detects the reminder label itself and has no control for choosing it). Set or clear the exact account label name used for reminder unread state.",
  schema: z
    .object({
      accountEmail: z.string().email(),
      labelName: z.string().min(1).max(1024).nullable(),
    })
    .strict(),
  agentTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async ({ accountEmail, labelName }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to configure the reminder label.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    const { labels } = await listGmailLabels({ ownerEmail, accountEmail });
    if (
      labelName !== null &&
      !labels.some((label) => label.name === labelName)
    ) {
      fail("The label does not exist in this account.", {
        errorCode: "invalid_label",
        statusCode: 400,
      });
    }
    await putUserSetting(ownerEmail, reminderLabelSettingKey(accountEmail), {
      labelName,
    });
    return { accountEmail, labelName };
  },
});
