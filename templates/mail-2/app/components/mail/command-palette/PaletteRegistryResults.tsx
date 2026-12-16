import { useT } from "@agent-native/core/client/i18n";

import { localizeMailCommandLabel } from "./command-labels";
import {
  resolveMailCommands,
  type MailCommandEligibilityContext,
} from "./command-registry";
import { CommandMenu } from "./palette-command-menu";
import { PALETTE_HAND_BUILT_COMMAND_IDS } from "./palette-registry-actions";
import { paletteRegistryIcon } from "./palette-registry-icons";
import { PaletteCommandItem } from "./PaletteCommandItem";

export type PaletteRegistryResultsProps = {
  query: string;
  context: Partial<MailCommandEligibilityContext>;
  actions: Readonly<Record<string, () => void>>;
  highlightedPaletteId: string | null;
};

// only inside its Filter Conversations chooser, never beside the folders, so a
// bare "Starred" shows one row, the folder. The chooser opens this palette on
// "Filter ", which is when the filter rows appear.
const FILTER_ROW_IDS: ReadonlySet<string> = new Set([
  "mail.filter-unread",
  "mail.filter-starred",
  "mail.filter-important",
  "mail.filter-no-reply",
]);

const SAMPLE_REMINDER_OVERLAP_IDS: ReadonlySet<string> = new Set([
  "mail.go-to-reminders",
  "settings.reminders",
]);

const MODIFIER_GLYPH_PREFIX = /^([⌘⇧⌥⌃]+)(.+)$/;

function splitShortcutKeys(step: string): string[] {
  const tokens = step
    .trim()
    .split(/(?<=\S)\s*\+\s*(?=\S)|\s+/)
    .filter(Boolean);
  const keys: string[] = [];
  for (const token of tokens) {
    const match = MODIFIER_GLYPH_PREFIX.exec(token);
    if (match?.[1] && match[2]) {
      keys.push(...Array.from(match[1]), match[2]);
    } else {
      keys.push(token);
    }
  }
  return keys;
}

export function parseRegistryShortcutSteps(hint: string): string[][] {
  const trimmed = hint.trim();
  if (!trimmed) return [];
  const rawSteps = /\s+then\s+/i.test(trimmed)
    ? trimmed.split(/\s+then\s+/i)
    : /^[A-Z]\s*\+\s*\S+$/.test(trimmed)
      ? trimmed.split(/\s*\+\s*/)
      : [trimmed];
  return rawSteps.map(splitShortcutKeys).filter((step) => step.length > 0);
}

// Typed queries search the full command registry; only commands with a wired
// action get a row, so every row the user can see does something.
export function PaletteRegistryResults({
  query,
  context,
  actions,
  highlightedPaletteId,
}: PaletteRegistryResultsProps) {
  const t = useT();
  const needle = query.trim();
  if (!needle) return null;
  const inFilterChooser = /^filter\b/i.test(needle);
  const skipSampleReminderOverlap =
    context.syntheticData === true &&
    context.selectedThreadsExactSelection !== true;
  const rows = resolveMailCommands(needle, context, {
    localizeLabel: (label) => localizeMailCommandLabel(t, label),
  }).filter(
    ({ command }) =>
      Boolean(actions[command.id]) &&
      !PALETTE_HAND_BUILT_COMMAND_IDS.has(command.id) &&
      (inFilterChooser || !FILTER_ROW_IDS.has(command.id)) &&
      (!skipSampleReminderOverlap ||
        !SAMPLE_REMINDER_OVERLAP_IDS.has(command.id)),
  );
  if (rows.length === 0) return null;
  return (
    <CommandMenu.Group>
      {rows.map((row) => {
        const Icon = paletteRegistryIcon(row.command.id);
        const label = localizeMailCommandLabel(t, row.label);
        const shortcutSteps = row.command.shortcutHint
          ? parseRegistryShortcutSteps(row.command.shortcutHint)
          : [];
        return (
          <PaletteCommandItem
            key={row.command.id}
            paletteId={`registry:${row.command.id}`}
            className="mail-palette-result-row mail-palette-selected-thread-action"
            highlightedPaletteId={highlightedPaletteId}
            value={`${needle} ${label}`}
            onSelect={() => actions[row.command.id]?.()}
          >
            <span className="mail-palette-selected-thread-action-icon">
              <Icon aria-hidden="true" size={18} stroke={1.8} />
            </span>
            <span className="mail-palette-selected-thread-action-label">
              {label}
            </span>
            {shortcutSteps.length > 0 ? (
              <CommandMenu.Shortcut className="mail-palette-selected-thread-shortcuts mail-command-shortcut text-inherit tracking-normal">
                {shortcutSteps.map((keys, stepIndex) => (
                  <span
                    className="mail-palette-shortcut-step inline-flex items-center gap-1"
                    key={`${stepIndex}:${keys.join("+")}`}
                  >
                    {stepIndex > 0 ? <span>then</span> : null}
                    {keys.map((key, keyIndex) => (
                      <kbd key={`${stepIndex}:${keyIndex}:${key}`}>
                        <span className="mail-palette-key-inner">{key}</span>
                      </kbd>
                    ))}
                  </span>
                ))}
              </CommandMenu.Shortcut>
            ) : null}
          </PaletteCommandItem>
        );
      })}
    </CommandMenu.Group>
  );
}
