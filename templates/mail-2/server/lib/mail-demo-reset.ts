import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import type { MailSplitSettings } from "../../shared/mail-local-types.js";
import {
  mailSplitSettingsKey,
  MailSplitSettingsConflictError,
} from "./mail-split-settings.js";

export const mailDemoChangeSchema = z.object({
  kind: z.enum(["draft", "split"]),
  id: z.string(),
  title: z.string(),
  outcome: z.enum(["would-delete", "deleted", "already-gone", "refused"]),
  detail: z.string().optional(),
});
export type MailDemoChange = z.infer<typeof mailDemoChangeSchema>;

export function planDemoSplitRemoval(
  settings: MailSplitSettings,
  splitIds: readonly string[],
) {
  const ids = new Set(splitIds);
  return settings.splits.filter(
    (split) => split.type === "custom" && ids.has(split.externalId),
  );
}

function splitFingerprint(split: object): string {
  const value = { ...split } as Record<string, unknown>;
  if (value.type === "custom" && value.leaveThreadsChosen !== true) {
    value.leaveThreadsInImportantOther = false;
  }
  return JSON.stringify(
    Object.entries(value).sort(([a], [b]) => a.localeCompare(b)),
  );
}

export async function removeIdentifiedDemoSplits(input: {
  ownerEmail: string;
  accountEmail: string;
  settings: MailSplitSettings;
  splitIds: readonly string[];
}): Promise<void> {
  const key = mailSplitSettingsKey(input.accountEmail);
  const snapshot = await getUserSetting(input.ownerEmail, key);
  if (
    !snapshot ||
    typeof snapshot !== "object" ||
    !("revision" in snapshot) ||
    snapshot.revision !== input.settings.revision ||
    !("splits" in snapshot) ||
    !Array.isArray(snapshot.splits) ||
    !("order" in snapshot) ||
    !Array.isArray(snapshot.order)
  ) {
    throw new MailSplitSettingsConflictError();
  }
  const snapshotSplits = snapshot.splits;
  const snapshotOrder = snapshot.order;
  const ids = new Set(input.splitIds);
  const expected = planDemoSplitRemoval(input.settings, input.splitIds);
  const matchingSnapshot = snapshotSplits.filter(
    (item: unknown) =>
      !!item &&
      typeof item === "object" &&
      "externalId" in item &&
      typeof item.externalId === "string" &&
      ids.has(item.externalId),
  );
  if (
    expected.length !== ids.size ||
    matchingSnapshot.length !== expected.length ||
    !expected.every((split) =>
      snapshotSplits.some(
        (item: unknown) =>
          !!item &&
          typeof item === "object" &&
          "externalId" in item &&
          item.externalId === split.externalId &&
          "id" in item &&
          item.id === split.id &&
          "type" in item &&
          item.type === "custom" &&
          splitFingerprint(item) === splitFingerprint(split),
      ),
    )
  ) {
    throw new MailSplitSettingsConflictError();
  }
  const snapshotJson = JSON.stringify(snapshot);
  await mutateUserSetting(input.ownerEmail, key, (current) => {
    if (JSON.stringify(current) !== snapshotJson) {
      throw new MailSplitSettingsConflictError();
    }
    return {
      ...snapshot,
      revision: input.settings.revision + 1,
      splits: snapshotSplits.filter(
        (item: { externalId: string }) => !ids.has(item.externalId),
      ),
      order: snapshotOrder.filter((id: string) => !ids.has(id)),
    };
  });
}
