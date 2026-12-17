import { defineAction } from "@agent-native/core/action";
import { mutateUserSetting } from "@agent-native/core/settings";

import { requireUserEmail } from "../server/calendar-store.js";
import {
  CALENDAR_VIEW_SETTINGS_KEY,
  calendarViewSettingsPatchSchema,
  explicitCalendarWeekStartPatch,
  isWelcomeChecklistOutstanding,
  parseCalendarViewSettings,
} from "../shared/calendar-view-settings.js";

export default defineAction({
  description:
    "Update one or more Calendar view, navigation, time-format, world clock, upcoming-meeting, event invite notification, default new-event calendar, calendar account display-name, or per-account sidebar calendar-order preferences for the current user.",
  schema: calendarViewSettingsPatchSchema,
  http: { method: "POST" },
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async (patch, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    const requestSource =
      ctx?.requestHeaders?.get("x-request-source") ||
      ctx?.requestHeaders?.get("x-agent-native-browser-tab") ||
      undefined;
    const saved = await mutateUserSetting(
      userEmail,
      CALENDAR_VIEW_SETTINGS_KEY,
      (current) => {
        const settings = parseCalendarViewSettings(current);
        const { welcomeChecklistChange: change, ...stored } =
          explicitCalendarWeekStartPatch(patch);
        const completedIds = change
          ? [
              ...settings.completedWelcomeChecklistIds.filter(
                (id) => id !== change.id,
              ),
              ...(change.completed ? [change.id] : []),
            ]
          : undefined;
        const wasOutstanding = isWelcomeChecklistOutstanding(
          settings.completedWelcomeChecklistIds,
        );
        const finishesChecklist = completedIds
          ? Boolean(change?.completed) &&
            wasOutstanding &&
            !isWelcomeChecklistOutstanding(completedIds)
          : stored.completedWelcomeChecklistIds !== undefined &&
            stored.dismissedWelcomeChecklist === undefined &&
            wasOutstanding &&
            !isWelcomeChecklistOutstanding(stored.completedWelcomeChecklistIds);
        if (change) delete stored.dismissedWelcomeChecklist;
        return {
          ...settings,
          ...stored,
          ...(completedIds
            ? { completedWelcomeChecklistIds: completedIds }
            : {}),
          ...(finishesChecklist ? { dismissedWelcomeChecklist: true } : {}),
          ...(patch.schedulingConflictPreferences
            ? {
                schedulingConflictPreferences: {
                  ...settings.schedulingConflictPreferences,
                  ...patch.schedulingConflictPreferences,
                },
              }
            : {}),
        };
      },
      requestSource ? { requestSource } : undefined,
    );
    return parseCalendarViewSettings(saved);
  },
});
