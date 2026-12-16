import { useT } from "@agent-native/core/client/i18n";
import { CommandMenu } from "@agent-native/toolkit/app/shared";

import { CommandItem } from "../../ui/command";
import { localizeMailCommandLabel } from "./command-labels";
import type { ResolvedMailCommand } from "./command-registry";

export function ResolvedMailCommandRows({
  commands,
  disabledIds,
  onActivate,
}: {
  commands: ResolvedMailCommand[];
  disabledIds: ReadonlySet<string>;
  onActivate: (command: ResolvedMailCommand) => void;
}) {
  const t = useT();
  const groups: { name: string | null; rows: ResolvedMailCommand[] }[] = [];
  for (const command of commands) {
    let group = groups.at(-1);
    if (!group || group.name !== command.command.group) {
      group = { name: command.command.group, rows: [] };
      groups.push(group);
    }
    group.rows.push(command);
  }
  return (
    <>
      {groups.map(({ name, rows }, index) => (
        <CommandMenu.Group
          key={index}
          {...(name != null ? { heading: name } : {})}
        >
          {rows.map((row) =>
            disabledIds.has(row.command.id) ? (
              <CommandItem key={row.command.id} disabled value={row.command.id}>
                {localizeMailCommandLabel(t, row.label)}
              </CommandItem>
            ) : (
              <CommandMenu.Item
                key={row.command.id}
                value={row.command.id}
                onSelect={() => onActivate(row)}
              >
                <span>{localizeMailCommandLabel(t, row.label)}</span>
                {row.command.shortcutHint && (
                  <CommandMenu.Shortcut>
                    {row.command.shortcutHint}
                  </CommandMenu.Shortcut>
                )}
              </CommandMenu.Item>
            ),
          )}
        </CommandMenu.Group>
      ))}
    </>
  );
}
