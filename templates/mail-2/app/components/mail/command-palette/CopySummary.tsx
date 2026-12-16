import { IconClipboard } from "@tabler/icons-react";

import { CommandGroup, CommandItem } from "../../ui/command";

/**
 * Command-palette row for copying the active thread summary.
 *
 * The palette closes first, so no inline failure row is kept: the shared copy path reports the
 * outcome through the same feedback surface as the summary button.
 */
export function CopySummary({
  label,
  alias,
  copy,
  onClose,
}: {
  label: string;
  alias: string;
  copy: () => Promise<boolean>;
  onClose: () => void;
}) {
  return (
    <CommandGroup>
      <CommandItem
        className="mail-command-result-item rounded-none"
        value={label}
        keywords={[alias]}
        onSelect={() => {
          onClose();
          void copy();
        }}
      >
        <IconClipboard aria-hidden="true" size={16} strokeWidth={1.8} />
        {label}
      </CommandItem>
    </CommandGroup>
  );
}
