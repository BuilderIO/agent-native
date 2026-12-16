import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { mutateUserSetting } from "@agent-native/core/settings";
import { readMods } from "@agent-native/toolkit/app/house/mods-server";
import { z } from "zod";

import { MAIL_UNANSWERED_QUESTIONS } from "../shared/mail-feature-flags.js";

const STARTER_SETUP_FLAGS_KEY = "starter-setup-flags";
const schema = z.object({ enabled: z.boolean() }).strict();

export default defineAction({
  description:
    "Enable or disable the Unanswered questions reply checklist for the signed-in Mail user.",
  schema,
  outputSchema: schema,
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async ({ enabled }) => {
    const ownerEmail = getRequestUserEmail()?.trim().toLowerCase();
    if (!ownerEmail) {
      fail("Sign in to change starter feature settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    if (enabled && !(await readMods("mail-2", ownerEmail))) {
      fail("Mods are off. Turn mods on before turning this one on.", {
        errorCode: "mods_off",
        statusCode: 409,
      });
    }
    await mutateUserSetting(ownerEmail, STARTER_SETUP_FLAGS_KEY, (current) => ({
      ...(current && typeof current === "object" && !Array.isArray(current)
        ? current
        : {}),
      [MAIL_UNANSWERED_QUESTIONS.key]: enabled,
    }));
    return { enabled };
  },
});
