import { createContext, useContext, type ComponentProps } from "react";

import {
  CommandGroup,
  CommandItem as CommandItemPrimitive,
  CommandShortcut,
} from "../../ui/command";

const PaletteCloseContext = createContext<(() => void) | null>(null);

export const PaletteCloseProvider = PaletteCloseContext.Provider;

type PaletteItemProps = Omit<
  ComponentProps<typeof CommandItemPrimitive>,
  "onSelect"
> & { onSelect: () => void };

function PaletteItem({
  className,
  disabled,
  onSelect,
  ...props
}: PaletteItemProps) {
  const close = useContext(PaletteCloseContext);
  if (!close) {
    throw new Error("Palette rows must render inside <PaletteCloseProvider>");
  }

  return (
    <CommandItemPrimitive
      {...props}
      className={
        className ? `cursor-pointer gap-2 ${className}` : "cursor-pointer gap-2"
      }
      {...(disabled !== undefined ? { disabled } : {})}
      onSelect={() => {
        if (disabled) return;
        close();
        window.setTimeout(onSelect, 50);
      }}
    />
  );
}

export const CommandMenu = {
  Group: CommandGroup,
  Item: PaletteItem,
  Shortcut: CommandShortcut,
};
