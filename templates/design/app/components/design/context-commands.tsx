import type { useT } from "@agent-native/core/client/i18n";
import { ContextMenuSeparator } from "@agent-native/toolkit/ui/base-ui/context-menu";
import type { KeyboardEvent } from "react";

import { useApplePlatform } from "@/hooks/use-shortcut-label";

import { CanvasMenuItem } from "./context-menu-item";
import { formatShortcutLabel } from "./keyboard-shortcuts";

export interface ContextCommand {
  label: string;
  binding?: string;
  disabled?: boolean;
  destructive?: boolean;
  run: () => void;
}

export function runMenuShortcut(
  event: KeyboardEvent,
  groups: ContextCommand[][],
) {
  if (event.defaultPrevented || event.nativeEvent.isComposing || event.altKey)
    return;
  const key = event.key.toLowerCase();
  const binding =
    (event.metaKey || event.ctrlKey ? "$mod+" : "") +
    (event.shiftKey ? "shift+" : "") +
    (key === "backspace" ? "delete" : key);
  const command = groups.flat().find((item) => item.binding === binding);
  if (!command) return;
  event.preventDefault();
  event.stopPropagation();
  if (!command.disabled && (!event.repeat || key === "[" || key === "]"))
    command.run();
}

export function ContextCommands({ groups }: { groups: ContextCommand[][] }) {
  const apple = useApplePlatform();
  return (
    <>
      {groups
        .filter((group) => group.length)
        .flatMap((section, index) => [
          index > 0 && <ContextMenuSeparator key={index} />,
          ...section.map((command) => (
            <CanvasMenuItem
              key={command.label}
              label={command.label}
              shortcut={
                command.binding
                  ? formatShortcutLabel(
                      command.binding === "delete" && apple
                        ? "backspace"
                        : command.binding,
                      apple,
                    )
                  : ""
              }
              disabled={Boolean(command.disabled)}
              destructive={Boolean(command.destructive)}
              onSelect={command.run}
            />
          )),
        ])}
    </>
  );
}

export function moveCommands(
  t: ReturnType<typeof useT>,
  move: (index: number) => void,
  first: number,
  last: number,
  total: number,
  count = 1,
  enabled = true,
): ContextCommand[] {
  return [
    {
      label: t("designEditor.tokens.menu.moveUp"),
      binding: "$mod+[",
      disabled: !enabled || first <= 0,
      run: () => move(first - 1),
    },
    {
      label: t("designEditor.tokens.menu.moveDown"),
      binding: "$mod+]",
      disabled: !enabled || last >= total - 1,
      run: () => move(last - count + 2),
    },
    {
      label: t("designEditor.tokens.menu.moveFirst"),
      binding: "[",
      disabled: !enabled || first <= 0,
      run: () => move(0),
    },
    {
      label: t("designEditor.tokens.menu.moveLast"),
      binding: "]",
      disabled: !enabled || last >= total - 1,
      run: () => move(total),
    },
  ];
}
