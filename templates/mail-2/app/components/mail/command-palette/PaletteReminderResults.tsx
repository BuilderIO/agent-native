import {
  IconArrowRight,
  IconSettings,
  IconSquareRounded,
} from "@tabler/icons-react";

import { CommandItem as CommandItemPrimitive } from "../../ui/command";
import {
  getSamplePaletteReminderCommands,
  getVisiblePaletteReminderCommands,
  type PaletteReminderLabels,
  type PaletteReminderCommand,
} from "../command-palette-state";
import { CommandMenu } from "./palette-command-menu";
export type PaletteReminderResultsProps = {
  isCommandEnabled?: (command: PaletteReminderCommand) => boolean;
  labels: PaletteReminderLabels;
  onSelectCommand?: (command: PaletteReminderCommand) => void;
  query: string;
};

const reminderCommandIcons = {
  "arrow-right": IconArrowRight,
  settings: IconSettings,
} as const;

function PaletteReminderIcon({
  icon,
}: {
  icon: PaletteReminderCommand["icon"];
}) {
  if (icon === "clock") {
    return (
      <span className="mail-palette-clock-icon">
        <IconSquareRounded size={18} stroke={1.8} />
        <span className="mail-palette-clock-hands" />
      </span>
    );
  }

  const Icon = reminderCommandIcons[icon];
  return <Icon size={18} stroke={1.8} />;
}

export function PaletteReminderResults({
  isCommandEnabled,
  labels,
  onSelectCommand,
  query,
}: PaletteReminderResultsProps) {
  const allCommands = getSamplePaletteReminderCommands(labels);
  const commands = getVisiblePaletteReminderCommands(allCommands, query);
  if (commands.length === 0) return null;

  return (
    <CommandMenu.Group>
      {commands.map((command) => {
        const enabled = isCommandEnabled?.(command) ?? true;
        const className = [
          "mail-command-result-item",
          "mail-palette-result-row",
          "mail-palette-result-emphasized",
          "mail-palette-selected-thread-action",
          command.id === "reminder:remind-me" && "mail-palette-result-leading",
        ]
          .filter(Boolean)
          .join(" ");
        const content = (
          <>
            <span
              aria-hidden="true"
              className="mail-palette-selected-thread-action-icon"
            >
              <PaletteReminderIcon icon={command.icon} />
            </span>
            <span className="mail-palette-selected-thread-action-label">
              {command.label}
            </span>
            {command.searchAliases?.map((alias) => (
              <span className="sr-only" key={alias}>
                {` (${alias})`}
              </span>
            ))}
            {command.shortcuts?.length ? (
              <CommandMenu.Shortcut className="mail-palette-selected-thread-shortcuts text-inherit tracking-normal">
                {command.shortcuts.map((shortcut, index) => (
                  <span
                    className="inline-flex items-center gap-1"
                    key={shortcut}
                  >
                    {index > 0 ? <span>then</span> : null}
                    <kbd>
                      <span className="mail-palette-key-inner">{shortcut}</span>
                    </kbd>
                  </span>
                ))}
              </CommandMenu.Shortcut>
            ) : null}
          </>
        );

        return enabled && onSelectCommand ? (
          <CommandMenu.Item
            className={className}
            key={command.id}
            onSelect={() => onSelectCommand(command)}
            value={`${query.trim()} ${command.id} ${(command.searchAliases ?? []).join(" ")}`}
          >
            {content}
          </CommandMenu.Item>
        ) : (
          <CommandItemPrimitive
            className={className}
            disabled={!enabled}
            key={command.id}
            {...(enabled ? { onSelect: () => onSelectCommand?.(command) } : {})}
            value={`${query.trim()} ${command.id} ${(command.searchAliases ?? []).join(" ")}`}
          >
            {content}
          </CommandItemPrimitive>
        );
      })}
    </CommandMenu.Group>
  );
}
