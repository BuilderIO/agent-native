import type { ComponentProps } from "react";

import {
  CommandGroup,
  CommandItem as CommandItemPrimitive,
  CommandShortcut,
} from "../../ui/command";

type CommandMenuItemProps = Omit<
  ComponentProps<typeof CommandItemPrimitive>,
  "disabled"
>;

function CommandMenuItem(props: CommandMenuItemProps) {
  return <CommandItemPrimitive {...props} />;
}

export const CommandMenu = {
  Group: CommandGroup,
  Item: CommandMenuItem,
  Shortcut: CommandShortcut,
};
