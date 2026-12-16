import type { MailSplitSettings } from "../../../shared/mail-local-types";

export type MailOnboardingSplitSetupRow = {
  externalId: string;
  name: string;
  kind: "default" | "toggleable";
  descriptionKey: string | null;
  tagKey: string | null;
};

export type MailOnboardingSplitSetupInput = {
  externalId: string;
  name: string;
  type: MailSplitSettings["splits"][number]["type"];
};

const DEFAULT_SPLIT_TAG_KEY = "mail.onboarding.defaultTag";

function isDefaultSplit(type: MailOnboardingSplitSetupInput["type"]): boolean {
  return type === "important" || type === "other";
}

/**
 * Description copy for the split types this mailbox can persist. A type without
 * an entry renders no description, the same way an unclassified split does.
 */
const splitDescriptionKeys: Partial<
  Record<MailSplitSettings["splits"][number]["type"], string>
> = {
  important: "mail.onboarding.splitImportantDescription",
  other: "mail.onboarding.splitOtherDescription",
  reminders: "mail.onboarding.splitRemindersDescription",
};

/**
 * Shapes the mailbox's enabled splits into the Split Inbox setup review.
 *
 * This list mirrors the persisted configuration: every enabled split appears
 * once, in configured order, with the two default rows (Important and Other)
 * kept at the ends when they are enabled. No row is added that the mailbox has
 * not enabled, so Unified Inbox's single Inbox tab stays the only row, and no
 * enabled split is dropped. Only the default rows carry the "Default" tag and
 * a description.
 */
export function buildMailOnboardingSplitSetupRows(
  splits: readonly MailOnboardingSplitSetupInput[],
): MailOnboardingSplitSetupRow[] {
  const toRow = (
    split: MailOnboardingSplitSetupInput,
  ): MailOnboardingSplitSetupRow => {
    const isDefault = isDefaultSplit(split.type);
    return {
      externalId: split.externalId,
      name: split.name,
      kind: isDefault ? "default" : "toggleable",
      descriptionKey: splitDescriptionKeys[split.type] ?? null,
      tagKey: isDefault ? DEFAULT_SPLIT_TAG_KEY : null,
    };
  };
  const leading = splits.filter((split) => split.type === "important");
  const middle = splits.filter(
    (split) => split.type !== "important" && split.type !== "other",
  );
  const trailing = splits.filter((split) => split.type === "other");
  return [...leading, ...middle, ...trailing].map(toRow);
}
