import { IconChevronDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { Button } from "../ui/base-ui/button.js";
import {
  Menu,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "../ui/base-ui/menu.js";
import {
  Tooltip,
  TooltipPopup,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/base-ui/tooltip.js";
import { cn } from "../utils.js";

export interface ComposerModeOption {
  /** Stable host-defined mode identifier. */
  value: string;
  /** Localized visible label supplied by the host. */
  label: string;
  /** Optional localized explanation, shown as the option's tooltip. */
  description?: string;
  /** Optional host-provided icon. */
  icon?: ReactNode;
  disabled?: boolean;
}

export interface ComposerModePickerProps {
  /** Localized accessible name for this choice, such as "Ask mode". */
  ariaLabel: string;
  value: string;
  options: readonly ComposerModeOption[];
  onValueChange: (value: string) => void;
  className?: string;
}

/**
 * A shared, host-configurable mode picker for composer modes that are not part
 * of the framework's built-in Act/Plan execution setting.
 */
export function ComposerModePicker({
  ariaLabel,
  value,
  options,
  onValueChange,
  className,
}: ComposerModePickerProps) {
  const selectedOption = options.find((option) => option.value === value);
  const selectedLabel = selectedOption?.label ?? value;

  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            type="button"
            size="sm"
            variant="ghost"
            color="gray"
            aria-label={`${ariaLabel}: ${selectedLabel}`}
            data-agent-composer-slot="mode-picker"
            className={cn("agent-composer-mode-picker shrink-0", className)}
          >
            {selectedOption?.icon}
            <span className="min-w-0 truncate">{selectedLabel}</span>
            <IconChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 opacity-60"
            />
          </Button>
        }
      />
      <MenuPopup
        side="top"
        align="start"
        collisionPadding={8}
        className="agent-composer-mode-picker-menu"
      >
        {/* Hosts may render this picker outside a TooltipProvider. */}
        <TooltipProvider>
          <MenuRadioGroup value={value} onValueChange={onValueChange}>
            {options.map((option) => {
              const item = (
                <MenuRadioItem
                  key={option.value}
                  value={option.value}
                  indicator="check"
                  closeOnClick
                  {...(option.disabled === undefined
                    ? {}
                    : { disabled: option.disabled })}
                  className="agent-composer-mode-picker-option"
                >
                  {option.icon}
                  <span className="min-w-0 flex-1 truncate">
                    {option.label}
                  </span>
                </MenuRadioItem>
              );
              return option.description ? (
                <Tooltip key={option.value}>
                  <TooltipTrigger render={item} />
                  <TooltipPopup side="left" className="max-w-xs">
                    {option.description}
                  </TooltipPopup>
                </Tooltip>
              ) : (
                item
              );
            })}
          </MenuRadioGroup>
        </TooltipProvider>
      </MenuPopup>
    </Menu>
  );
}
