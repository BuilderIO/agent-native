import { defineAction, fail } from "@agent-native/core/action";
import {
  parseReviewCommentNotificationMode,
  REVIEW_COMMENT_NOTIFICATION_MODES,
  REVIEW_NOTIFICATION_PREFS_KEY,
} from "@agent-native/core/review";
import { getRequestUserEmail } from "@agent-native/core/server";
import { mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "Choose which comment emails the current user gets: all, only mentions and replies, or none. Other email preferences keep their values.",
  schema: z.object({ mode: z.enum(REVIEW_COMMENT_NOTIFICATION_MODES) }),
  outputSchema: z.object({ mode: z.enum(REVIEW_COMMENT_NOTIFICATION_MODES) }),
  http: { method: "PUT" },
  mcpTool: false,
  run: async ({ mode }) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to change your comment notifications.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const next = await mutateUserSetting(
      email,
      REVIEW_NOTIFICATION_PREFS_KEY,
      (current) => ({ ...current, commentNotifications: mode }),
    );
    return {
      mode: parseReviewCommentNotificationMode(next.commentNotifications),
    };
  },
});
