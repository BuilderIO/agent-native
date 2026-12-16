import { IconChevronDown } from "@tabler/icons-react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";

import type { MailIdentityAlias } from "../../../shared/mail-identity.js";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

export interface ComposeFromPickerProps {
  label: string;
  aliases: readonly MailIdentityAlias[];
  value: string;
  open: boolean;
  disabled?: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (email: string) => void;
}

/** Aliases the account may send as; a single identity needs no picker. */
export function sendableAliases(
  aliases: readonly MailIdentityAlias[] | undefined,
): readonly MailIdentityAlias[] {
  const active = (aliases ?? []).filter((alias) => alias.active);
  return active.length > 1 ? active : [];
}

export function ComposeFromPicker({
  label,
  aliases,
  value,
  open,
  disabled = false,
  onOpenChange,
  onChange,
}: ComposeFromPickerProps) {
  function openFromKey(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    onOpenChange(true);
  }

  return (
    <div className="mail-compose-recipient mail-compose-recipient--from">
      <span>{label}</span>
      <DropdownMenu open={open} onOpenChange={onOpenChange}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className="mail-compose-from-trigger"
            data-composer-field="from"
            disabled={disabled}
            onKeyDown={openFromKey}
          >
            <span className="mail-compose-from-value">{value}</span>
            <IconChevronDown aria-hidden="true" className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuRadioGroup
            value={value.toLowerCase()}
            onValueChange={(email) => {
              const alias = aliases.find(
                (candidate) => candidate.email.toLowerCase() === email,
              );
              if (alias) onChange(alias.email);
            }}
          >
            {aliases.map((alias) => (
              <DropdownMenuRadioItem
                key={alias.email}
                value={alias.email.toLowerCase()}
              >
                {alias.email}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
