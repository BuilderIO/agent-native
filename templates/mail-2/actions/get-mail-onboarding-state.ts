import { defineAction, fail } from "@agent-native/core/action";
import { readAppState } from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { z } from "zod";

import { readMailPreferences } from "../server/lib/mail-preferences.js";
import {
  MAIL_ONBOARDING_STATE_KEY,
  MAIL_REMINDER_SETTING_KEYS,
  MailOnboardingStateSchema,
} from "../shared/mail-onboarding-state.js";

export default defineAction({
  description:
    "Read the signed-in user's Mail first-run progress and Getting Started checklist state.",
  schema: z.object({}).strict(),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false, // an in-app setting read by the open screen
  run: async () => {
    const stored = await readAppState(MAIL_ONBOARDING_STATE_KEY);
    if (stored === null) return { state: null };

    const parsed = MailOnboardingStateSchema.safeParse(stored);
    if (!parsed.success) {
      fail("Saved Mail onboarding state is invalid and could not be read.", {
        errorCode: "mail_onboarding_state_invalid",
        statusCode: 503,
      });
    }

    const email = getRequestUserEmail();
    if (!parsed.data.reminderDefaults || !email) return { state: parsed.data };
    const preferences = await readMailPreferences(email);
    const savedReminderSettings = MAIL_REMINDER_SETTING_KEYS.filter(
      (key) => key in preferences,
    );
    return savedReminderSettings.length
      ? { state: parsed.data, savedReminderSettings }
      : { state: parsed.data };
  },
});
