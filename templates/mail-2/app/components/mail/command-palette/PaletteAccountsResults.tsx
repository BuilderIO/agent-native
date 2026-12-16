import { IconCheck, IconPlus } from "@tabler/icons-react";

import { accountColorFor, useAccountPreferences } from "../account-preferences";
import { MailAccountAvatar } from "../MailAccountAvatar";
import { ThreadActionKeycap } from "../ThreadActionKeycapTooltip";
import { PaletteCommandItem } from "./PaletteCommandItem";

export type PaletteAccount = {
  email: string;
  avatarUrl?: string | undefined;
};

export function PaletteAccountsResults({
  accounts,
  currentEmail,
  shortcutModifier,
  addAccountLabel,
  highlightedPaletteId,
  onSelectAccount,
  onAddAccount,
}: {
  accounts: readonly PaletteAccount[];
  currentEmail: string | null | undefined;
  shortcutModifier: string;
  addAccountLabel: string;
  highlightedPaletteId: string | null;
  onSelectAccount: (email: string) => void;
  onAddAccount: () => void;
}) {
  const { accountColors } = useAccountPreferences();
  const current = currentEmail?.trim().toLowerCase();
  return (
    <>
      {accounts.map((account, index) => (
        <PaletteCommandItem
          key={account.email}
          paletteId={`accounts:${account.email}`}
          highlightedPaletteId={highlightedPaletteId}
          className="mail-palette-result-row"
          value={account.email}
          onSelect={() => onSelectAccount(account.email)}
        >
          <span
            aria-hidden="true"
            className="mail-label-account-avatar mr-2"
            style={{
              backgroundColor: accountColorFor(account.email, accountColors),
            }}
          >
            <MailAccountAvatar
              email={account.email}
              imageUrl={account.avatarUrl}
            />
          </span>
          <span className="min-w-0 flex-1 truncate">{account.email}</span>
          <span className="mail-label-account-meta ml-2 flex items-center gap-1">
            {account.email.toLowerCase() === current ? (
              <IconCheck
                aria-hidden="true"
                className="mail-label-account-tick size-4"
              />
            ) : null}
            {index < 9
              ? [shortcutModifier, String(index + 1)].map((key) => (
                  <ThreadActionKeycap key={key}>{key}</ThreadActionKeycap>
                ))
              : null}
          </span>
        </PaletteCommandItem>
      ))}
      <PaletteCommandItem
        paletteId="accounts:add"
        highlightedPaletteId={highlightedPaletteId}
        className="mail-palette-result-row"
        value={addAccountLabel}
        onSelect={onAddAccount}
      >
        <IconPlus aria-hidden="true" className="mr-2 size-4" />
        {addAccountLabel}
      </PaletteCommandItem>
    </>
  );
}
