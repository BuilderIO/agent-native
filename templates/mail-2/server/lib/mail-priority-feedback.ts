import * as settingsStore from "@agent-native/core/settings";

import { priorityFeedbackSchema } from "../../shared/priority-instructions.js";
import {
  readMailPreferences,
  saveMailPreferences,
} from "./mail-preferences.js";

export async function recordMailPriorityFeedback(
  ownerEmail: string,
  threadId: string,
  signal: "higher" | "lower" | "archive_without_open" | "replied" | "opened",
  note?: string,
) {
  if (!Object.keys(settingsStore).includes("mutateUserSetting")) return;
  const preferences = await readMailPreferences(ownerEmail);
  const feedback = priorityFeedbackSchema.parse(
    preferences.priorityFeedback ?? [],
  );
  const wasOpened = feedback.some(
    (entry) => entry.threadId === threadId && entry.signal === "opened",
  );
  if (
    (signal === "archive_without_open" && wasOpened) ||
    (signal === "opened" && wasOpened)
  )
    return;
  const next = [
    ...feedback,
    {
      threadId,
      signal,
      ...(note ? { note } : {}),
      recordedAt: new Date().toISOString(),
    },
  ].slice(-100);
  await saveMailPreferences(ownerEmail, { priorityFeedback: next });
}
