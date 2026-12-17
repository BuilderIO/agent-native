import { defineAction } from "@agent-native/core/action";
import { getDecisionsStatus } from "@agent-native/core/decisions";
import baseFlags from "@agent-native/core/feature-flags/actions/get-feature-flags";
import { getUserSetting } from "@agent-native/core/settings";
import { applyMods } from "@agent-native/toolkit/app/house/experience-mods";
import { z } from "zod";

import { readBotWhisperSettings } from "../server/lib/bot-whisper-settings.js";
import { experienceMods } from "../shared/experience-deviations.js";
import { MAIL_BOT_WHISPER } from "../shared/feature-flags.js";
import {
  MAIL_COMPOSE_DOCK,
  MAIL_IMPORTANCE_INBOX,
  MAIL_SPLIT_READING_PANE,
  MAIL_UNANSWERED_QUESTIONS,
} from "../shared/mail-feature-flags.js";
import profile from "./get-experience-profile.js";

const SCORER_CHECK_TIMEOUT_MS = 2_000;

async function hasPriorityScorer(userEmail: string): Promise<boolean> {
  try {
    const { providers } = await getDecisionsStatus(userEmail, {
      signal: AbortSignal.timeout(SCORER_CHECK_TIMEOUT_MS),
    });
    return providers.some(({ status }) => status === "ready");
  } catch (error) {
    console.warn("[mail2-priority] Scorer availability check failed", error);
    return false;
  }
}

export default defineAction({
  description:
    "Read evaluated feature flags, including the current user's experience preset over presentation deviations.",
  schema: z.object({}),
  outputSchema: z.record(z.string(), z.boolean()),
  http: { method: "GET" },
  mcpTool: false, // an in-app setting read by the open screen
  run: async (args, ctx) => {
    const [values, experience, preferences, whisper] = await Promise.all([
      baseFlags.run(args, ctx),
      profile.run(args, ctx),
      ctx?.userEmail
        ? getUserSetting(ctx.userEmail, "starter-setup-flags")
        : null,
      ctx?.userEmail ? readBotWhisperSettings(ctx.userEmail) : null,
    ]);
    const overrides: Record<string, boolean> = {
      [MAIL_BOT_WHISPER.key]: whisper?.enabled === true,
    };
    for (const { key } of [
      MAIL_COMPOSE_DOCK,
      MAIL_IMPORTANCE_INBOX,
      MAIL_SPLIT_READING_PANE,
      MAIL_UNANSWERED_QUESTIONS,
    ]) {
      const value = preferences?.[key];
      if (typeof value === "boolean") overrides[key] = value;
    }
    const flags = applyMods(
      { ...values, ...experience.values },
      experienceMods,
      experience.mods,
      overrides,
    );
    const { key } = MAIL_IMPORTANCE_INBOX;
    if (
      ctx?.userEmail &&
      flags[key] &&
      overrides[key] === undefined &&
      values[key] !== true
    ) {
      flags[key] = await hasPriorityScorer(ctx.userEmail);
    }
    return flags;
  },
});
