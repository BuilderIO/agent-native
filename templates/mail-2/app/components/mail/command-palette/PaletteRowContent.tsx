import type { Icon } from "@tabler/icons-react";

import { CommandShortcut } from "../../ui/command";
import { parseRegistryShortcutSteps } from "./PaletteRegistryResults";

export function PaletteRowContent({
  icon: RowIcon,
  label,
  shortcut = "",
}: {
  icon: Icon;
  label: string;
  shortcut?: string;
}) {
  const steps = parseRegistryShortcutSteps(shortcut);
  return (
    <>
      <span className="mail-palette-selected-thread-action-icon">
        <RowIcon aria-hidden="true" size={18} stroke={1.8} />
      </span>
      <span className="mail-palette-selected-thread-action-label">{label}</span>
      {steps.length > 0 ? (
        <CommandShortcut className="mail-palette-selected-thread-shortcuts mail-command-shortcut text-inherit tracking-normal">
          {steps.map((keys, index) => (
            <span
              className="mail-palette-shortcut-step inline-flex items-center gap-1"
              key={`${index}:${keys.join("+")}`}
            >
              {index > 0 ? <span>then</span> : null}
              {keys.map((key) => (
                <kbd key={key}>
                  <span className="mail-palette-key-inner">{key}</span>
                </kbd>
              ))}
            </span>
          ))}
        </CommandShortcut>
      ) : null}
    </>
  );
}
