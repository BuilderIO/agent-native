import {
  IconArrowRight,
  IconGitBranch,
  IconSettings,
} from "@tabler/icons-react";

import { CommandItem as CommandItemPrimitive } from "../../ui/command";
import {
  getSamplePaletteSplitInboxCommands,
  getVisiblePaletteSplitInboxCommands,
  type PaletteSplitInboxLabels,
  type PaletteSplitInboxCommand,
} from "../command-palette-state";
import { CommandMenu } from "./palette-command-menu";

export type { PaletteSplitInboxLabels } from "../command-palette-state";

export type PaletteSplitInboxResultsProps = {
  isCommandEnabled?: (command: PaletteSplitInboxCommand) => boolean;
  labels: PaletteSplitInboxLabels;
  onSelectCommand?: (command: PaletteSplitInboxCommand) => void;
  query: string;
};

const splitInboxCommandIcons = {
  "arrow-right": IconArrowRight,
  branch: IconGitBranch,
  settings: IconSettings,
} as const;

export function PaletteSplitInboxResults({
  isCommandEnabled,
  labels,
  onSelectCommand,
  query,
}: PaletteSplitInboxResultsProps) {
  const commands = getSamplePaletteSplitInboxCommands(labels);
  const visibleCommands = getVisiblePaletteSplitInboxCommands(commands, query);

  if (visibleCommands.length === 0) return null;

  // The command list hoists selectable rows to the end of their group, so rows
  // of equal availability stay together to keep the filtered order.
  const runs: Array<{
    enabled: boolean;
    commands: PaletteSplitInboxCommand[];
  }> = [];
  for (const command of visibleCommands) {
    const enabled = isCommandEnabled?.(command) ?? true;
    const run = runs[runs.length - 1];
    if (run && run.enabled === enabled) run.commands.push(command);
    else runs.push({ enabled, commands: [command] });
  }

  return (
    <>
      {runs.map((run) => (
        <CommandMenu.Group key={run.commands[0]?.id}>
          {run.commands.map((command) => {
            const Icon = splitInboxCommandIcons[command.icon];
            const className =
              "mail-command-result-item mail-palette-result-row mail-palette-selected-thread-action";
            const content = (
              <>
                <span
                  aria-hidden="true"
                  className="mail-palette-selected-thread-action-icon"
                >
                  <Icon size={18} stroke={1.8} />
                </span>
                <span className="mail-palette-selected-thread-action-label">
                  {command.label}
                </span>
              </>
            );

            return run.enabled && onSelectCommand ? (
              <CommandMenu.Item
                className={className}
                key={command.id}
                onSelect={() => onSelectCommand(command)}
                value={`${query} ${command.label}`}
              >
                {content}
              </CommandMenu.Item>
            ) : (
              <CommandItemPrimitive
                className={className}
                disabled={!run.enabled}
                key={command.id}
                {...(run.enabled
                  ? { onSelect: () => onSelectCommand?.(command) }
                  : {})}
                value={`${query} ${command.label}`}
              >
                {content}
              </CommandItemPrimitive>
            );
          })}
        </CommandMenu.Group>
      ))}
    </>
  );
}
