import { useEffect, useState } from "react";

import { saveMailAccountPreferences } from "../../hooks/use-mail-account-preferences";
import type { AccountPreferences } from "./account-preferences";
import { AddAccountsDialog } from "./AddAccountsDialog";
import type { InboxConnectionAccount } from "./types";
import { useDisconnectMailAccount } from "./use-disconnect-mail-account";

type Translator = (key: string, options?: Record<string, unknown>) => string;

type MailAddAccountsOverlayProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: readonly InboxConnectionAccount[];
  selectedAccount: string;
  onAccountChange: (email: string) => void;
  onConnect: () => void;
  accountsLoading?: boolean;
  accountsLoadError?: boolean;
  onRetryAccounts?: (() => void) | undefined;
  t: Translator;
};

// Owns the Add Accounts dialog and its preference writes so both the settings
// region and the workspace can mount the same control. Keeping it out of the
// lazily loaded settings chunk lets the palette's Add Account command open the
// dialog without waiting on the settings surface.
export function MailAddAccountsOverlay(props: MailAddAccountsOverlayProps) {
  const [mounted, setMounted] = useState(props.open);
  useEffect(() => {
    if (props.open) setMounted(true);
  }, [props.open]);
  if (!mounted) return null;
  return <OpenAddAccountsOverlay {...props} />;
}

function OpenAddAccountsOverlay({
  open,
  onOpenChange,
  accounts,
  selectedAccount,
  onAccountChange,
  onConnect,
  accountsLoading = false,
  accountsLoadError = false,
  onRetryAccounts,
  t,
}: MailAddAccountsOverlayProps) {
  const [persistError, setPersistError] = useState(false);
  const { disconnectAccount, disconnecting } = useDisconnectMailAccount(t);
  useEffect(() => {
    if (!open) setPersistError(false);
  }, [open]);
  const persist = (
    patch: Partial<{
      accountOrder: string[];
      accountColors: Record<string, string>;
    }>,
    previous: AccountPreferences,
  ) => {
    setPersistError(false);
    void saveMailAccountPreferences(patch, { previous }).catch(() =>
      setPersistError(true),
    );
  };
  return (
    <AddAccountsDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setPersistError(false);
        onOpenChange(next);
      }}
      accounts={accounts}
      accountsLoading={accountsLoading}
      accountsLoadError={accountsLoadError}
      {...(onRetryAccounts !== undefined ? { onRetryAccounts } : {})}
      onAccountChange={onAccountChange}
      onConnect={onConnect}
      onDisconnect={disconnectAccount}
      disconnecting={disconnecting}
      onPersistColor={(email, value, previous) =>
        persist({ accountColors: { [email]: value } }, previous)
      }
      onPersistOrder={(accountOrder, previous) =>
        persist({ accountOrder }, previous)
      }
      persistError={persistError}
      selectedAccount={selectedAccount}
      t={t}
    />
  );
}
