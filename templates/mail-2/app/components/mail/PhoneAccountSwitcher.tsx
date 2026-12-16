import { useT } from "@agent-native/core/client/i18n";
import { triggerHapticImpact } from "@agent-native/toolkit/hooks/haptics";
import { IconCheck, IconPlus } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { MailAccountAvatar } from "./MailAccountAvatar";

const LONG_PRESS_MS = 450;

export interface PhoneAccountChoice {
  email: string;
  avatarUrl?: string | undefined;
}

export function nextPhoneAccount(
  accounts: readonly PhoneAccountChoice[],
  currentEmail: string | null | undefined,
) {
  if (accounts.length !== 2) return null;
  const current = currentEmail?.trim().toLowerCase();
  return (
    accounts.find((account) => account.email.toLowerCase() !== current) ?? null
  );
}

export function PhoneAccountSwitcher({
  accounts,
  currentEmail,
  onSelectAccount,
  onAddAccount,
}: {
  accounts: readonly PhoneAccountChoice[];
  currentEmail: string | null | undefined;
  onSelectAccount: (email: string) => void;
  onAddAccount: () => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  const current =
    accounts.find(
      (account) =>
        account.email.toLowerCase() === currentEmail?.trim().toLowerCase(),
    ) ?? null;
  const toggleTarget = nextPhoneAccount(accounts, currentEmail);
  const clearPress = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };
  useEffect(() => clearPress, []);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="mail-phone-account-switcher"
          data-phone-account-switcher
          aria-label={
            currentEmail
              ? `${t("mail.workspace.switchAccount")}: ${currentEmail}`
              : t("mail.workspace.switchAccount")
          }
          title={currentEmail ?? undefined}
          onPointerDown={(event) => {
            event.preventDefault();
            longPressed.current = false;
            clearPress();
            pressTimer.current = setTimeout(() => {
              longPressed.current = true;
              triggerHapticImpact("medium");
              setOpen(true);
            }, LONG_PRESS_MS);
          }}
          onPointerUp={clearPress}
          onPointerCancel={clearPress}
          onPointerLeave={clearPress}
          onContextMenu={(event) => event.preventDefault()}
          onClick={(event) => {
            event.preventDefault();
            clearPress();
            if (longPressed.current) {
              longPressed.current = false;
              return;
            }
            if (toggleTarget) {
              triggerHapticImpact("light");
              onSelectAccount(toggleTarget.email);
              return;
            }
            setOpen((value) => !value);
          }}
          onKeyDown={(event) => {
            if (event.key !== "ArrowDown") return;
            event.preventDefault();
            setOpen(true);
          }}
        >
          <span className="mail-phone-account-switcher-face">
            <MailAccountAvatar
              email={current?.email ?? currentEmail}
              imageUrl={current?.avatarUrl}
            />
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        side="top"
        sideOffset={8}
        className="min-w-60"
      >
        {accounts.map((account) => {
          const active =
            account.email.toLowerCase() === currentEmail?.trim().toLowerCase();
          return (
            <DropdownMenuItem
              key={account.email}
              className="min-h-11 gap-3"
              onSelect={() => onSelectAccount(account.email)}
            >
              <span className="mail-phone-account-switcher-menu-face">
                <MailAccountAvatar
                  email={account.email}
                  imageUrl={account.avatarUrl}
                />
              </span>
              <span className="min-w-0 flex-1 truncate">{account.email}</span>
              {active ? (
                <IconCheck aria-hidden="true" className="size-4" />
              ) : null}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-11 gap-3" onSelect={onAddAccount}>
          <IconPlus aria-hidden="true" className="size-4" />
          {t("mail.inbox.addAccount")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
