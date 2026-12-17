import { defineAction } from "@agent-native/core/action";
import {
  GOOGLE_CALENDAR_PAUSE_SETTING_KEY,
  isDeploymentGoogleCalendarPaused,
  isGoogleCalendarPausedNow,
} from "@agent-native/core/provider-api/google-calendar-call-gate";
import { assertProviderPauseOperator } from "@agent-native/core/server";
import {
  deleteSetting,
  getSettingEntry,
  putSetting,
} from "@agent-native/core/settings";
import { z } from "zod";

const runtimePauseSchema = z.union([
  z.boolean(),
  z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.enum(["false", "foreground-only"]))
    .transform((value) => (value === "false" ? false : value)),
]);

export default defineAction({
  description:
    "Read or set the deployment Google Calendar pause. Setting paused=true stops every Google Calendar call within seconds, without a rebuild; paused=false stores an explicit runtime override of false; paused=default removes the runtime override. The deploy-time switch (app config or GOOGLE_CALENDAR_PAUSED) is reported separately and cannot be cleared here.",
  // A deployment-wide switch with no operator check: any signed-in user's chat could pause
  // Google Calendar for every user. Reached over HTTP only, never offered to the agent as a tool.
  // operator-switch: a deployment-wide pause reachable over HTTP only, by the operator this deployment declares.
  agentTool: false,
  mcpTool: false, // deployment operator switch reachable over HTTP only
  annotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  schema: z.object({
    paused: z.union([z.boolean(), z.literal("default")]).optional(),
  }),
  outputSchema: z.object({
    paused: z.boolean(),
    deploymentPaused: z.boolean(),
    runtimeOverride: z
      .union([z.boolean(), z.literal("foreground-only")])
      .nullable(),
    runtimePaused: z.boolean(),
    settingKey: z.string(),
  }),
  http: { method: "POST" },
  run: async (args, ctx) => {
    // A deployment-wide switch: only the operator this deployment declares may read or set it.
    await assertProviderPauseOperator(ctx);
    if (args.paused === "default") {
      await deleteSetting(GOOGLE_CALENDAR_PAUSE_SETTING_KEY);
    } else if (typeof args.paused === "boolean") {
      await putSetting(GOOGLE_CALENDAR_PAUSE_SETTING_KEY, {
        paused: args.paused,
      });
    }
    const entry = await getSettingEntry(GOOGLE_CALENDAR_PAUSE_SETTING_KEY, {
      bypassCache: true,
    });
    const parsed = entry.found
      ? z.object({ paused: runtimePauseSchema }).safeParse(entry.value)
      : null;
    if (parsed && !parsed.success)
      throw new TypeError("Invalid Google Calendar pause setting");
    const runtimeOverride = parsed?.data?.paused ?? null;
    const deploymentPaused = isDeploymentGoogleCalendarPaused();
    const paused = await isGoogleCalendarPausedNow(Date.now(), { fresh: true });
    return {
      paused,
      deploymentPaused,
      runtimeOverride,
      runtimePaused: runtimeOverride === true,
      settingKey: GOOGLE_CALENDAR_PAUSE_SETTING_KEY,
    };
  },
});
