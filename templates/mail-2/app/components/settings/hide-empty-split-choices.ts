import type { MailSplitConfiguration } from "../../../shared/mail-local-types";
import type { MailSplitSettings } from "../../../shared/mail-local-types";

/**
 * What "Hide empty splits" can offer.
 *
 * The control listed the two built-in inbox splits only, so a reader's own
 * enabled splits never appeared and could be hidden when empty only from the
 * split editor (CEN-mail-2-035). Built-ins stay first, then every enabled split
 * from the account's saved configuration, deduped by id.
 */
export type HideEmptySplitChoice = { id: string; name: string };

export function hideEmptySplitChoices(
  builtInSplits: readonly HideEmptySplitChoice[],
  configuration: MailSplitConfiguration | null | undefined,
): readonly HideEmptySplitChoice[] {
  // "Inbox" is a configuration entry, not a split, so it is never offered.
  const choices: HideEmptySplitChoice[] = [...builtInSplits];
  const seen = new Set(choices.map((choice) => choice.id));
  for (const split of configuration?.settings.splits ?? []) {
    if (split.isDisabled || split.type === "inbox") continue;
    const id = split.externalId || split.id;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    choices.push({ id, name: split.name });
  }
  return choices;
}

export function splitSettingsWithHiddenWhenEmpty(
  settings: MailSplitSettings,
  hiddenSplitIds: readonly string[],
): MailSplitSettings {
  const hidden = new Set(hiddenSplitIds);
  return {
    ...settings,
    splits: settings.splits.map((split) => ({
      ...split,
      hideWhenEmpty: hidden.has(split.externalId),
    })),
  };
}
