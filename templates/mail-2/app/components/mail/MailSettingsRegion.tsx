import { LazyChunkErrorBoundary } from "@agent-native/toolkit/app/shared/LazyChunkErrorBoundary";
import { LazyChunkRetryFallback } from "@agent-native/toolkit/app/shared/LazyChunkRetryFallback";
import { IconArrowLeft, IconMail } from "@tabler/icons-react";
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Button } from "../ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { MailAddAccountsOverlay } from "./MailAddAccountsOverlay";
import { MailConnectGmailProvider } from "./MailConnectGmailPrompt";
import { MailSignOutRow, type MailSignOutControl } from "./MailSignOutRow";
import type { InboxConnectionAccount, InboxThreadsResult } from "./types";

// The footer settings panel is only visible when the settings panel is open;
// lazy-load its settings module so it stays out of the first Mail chunk.
const MailFooterSettings = lazy(() =>
  import("../settings/MailSettingsPages").then((module) => ({
    default: module.MailFooterSettings,
  })),
);

function MailFooterSettingsSkeleton({
  t,
  onShowAddAccounts,
}: {
  t: (key: string, options?: Record<string, unknown>) => string;
  onShowAddAccounts: () => void;
}) {
  return (
    <div
      aria-busy="true"
      className="space-y-2 border-t border-border/50 px-1 py-2"
    >
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="flex min-h-6 items-center justify-between gap-2"
        >
          <span className="h-2.5 w-24 rounded-[3px] bg-muted" />
          <span className="h-4 w-9 rounded-[3px] bg-muted" />
        </div>
      ))}
      <section className="mb-5">
        <h3 className="mail-settings-section-heading mb-1 text-[12px] font-bold text-foreground">
          {t("mail.settingsCopy.myAccount" /* i18n-key-ignore */, {
            defaultValue: "My Account",
          })}
        </h3>
        <button
          className="flex w-full items-center pb-2 text-left text-xs leading-4 text-muted-foreground hover:text-foreground max-md:min-h-11"
          onClick={onShowAddAccounts}
          type="button"
        >
          {t("mail.accounts.title", { defaultValue: "Add Accounts" })}
        </button>
      </section>
    </div>
  );
}

function accountStateFromList(
  accounts: InboxConnectionAccount[] | undefined,
  load: { isPending: boolean; isError: boolean } | undefined,
  selectedAccount: string,
) {
  const selected = selectedAccount.trim().toLowerCase();
  const held =
    accounts?.find((item) => item.email.toLowerCase() === selected) ??
    accounts?.find((item) => item.status === "connected") ??
    accounts?.[0];
  if (held?.status === "needs_reauth")
    return { status: "needs_reauth" as const, accountEmail: held.email };
  if (held) return { status: "connected" as const };
  return load?.isPending || load?.isError
    ? { status: "unknown" as const }
    : undefined;
}

export function MailSettingsRegion({
  t,
  connection,
  accountsLoad,
  onConnect,
  onReconnect,
  accountChoices,
  selectedAccount,
  onAccountChange,
  splitSettingsContent,
  splitSettingsDirty,
  splitSettingsSaving,
  onClose,
  onScrollRemainingChange,
  onShowShortcuts,
  addAccountsOpen: controlledAddAccountsOpen,
  onAddAccountsOpenChange,
  accountRevealRequest,
  signOut,
}: {
  onClose?: (() => void) | undefined;
  onScrollRemainingChange: (remaining: boolean) => void;
  onShowShortcuts?: (() => void) | undefined;
  addAccountsOpen?: boolean | undefined;
  onAddAccountsOpenChange?: ((open: boolean) => void) | undefined;
  accountRevealRequest?: number | undefined;
  signOut?: MailSignOutControl | undefined;
  splitSettingsContent?: ReactNode | undefined;
  splitSettingsDirty?: boolean | undefined;
  splitSettingsSaving?: boolean | undefined;
  t: (key: string, options?: Record<string, unknown>) => string;
  connection?: InboxThreadsResult["connection"] | undefined;
  onConnect: () => void;
  onReconnect: () => void;
  accountChoices?: InboxConnectionAccount[] | undefined;
  accountsLoad?: {
    isPending: boolean;
    isError: boolean;
    onRetry: () => void;
  };
  selectedAccount: string;
  onAccountChange: (email: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollFrameRef = useRef<number | null>(null);
  const [internalAddAccountsOpen, setInternalAddAccountsOpen] = useState(false);
  const addAccountsOpen = controlledAddAccountsOpen ?? internalAddAccountsOpen;
  const setAddAccountsOpen =
    onAddAccountsOpenChange ?? setInternalAddAccountsOpen;
  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const update = () =>
      onScrollRemainingChange(
        node.scrollTop + node.clientHeight < node.scrollHeight - 1,
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    for (const child of node.children) observer.observe(child);
    return () => {
      observer.disconnect();
      if (scrollFrameRef.current !== null) {
        cancelAnimationFrame(scrollFrameRef.current);
        scrollFrameRef.current = null;
      }
      onScrollRemainingChange(false);
    };
  }, [onScrollRemainingChange]);
  const account =
    connection ??
    accountStateFromList(accountChoices, accountsLoad, selectedAccount);
  return (
    <div
      ref={scrollRef}
      onScroll={() => {
        if (scrollFrameRef.current !== null) return;
        scrollFrameRef.current = requestAnimationFrame(() => {
          scrollFrameRef.current = null;
          const node = scrollRef.current;
          if (!node) return;
          onScrollRemainingChange(
            node.scrollTop + node.clientHeight < node.scrollHeight - 1,
          );
        });
      }}
      className="min-h-0 flex-1 overflow-auto"
    >
      {onClose ? (
        <Button
          variant="ghost"
          type="button"
          data-mail-settings-close
          aria-label={t("mail.context.back")}
          onClick={onClose}
          className="ml-2 mt-2 flex size-9 items-center justify-center !p-0 text-muted-foreground min-[1200px]:hidden"
        >
          <IconArrowLeft aria-hidden="true" className="size-5" />
        </Button>
      ) : null}
      <div className="px-9 pb-5 pt-4 empty:hidden">
        {account?.status === "connected" ||
        account?.status === "unknown" ? null : (
          <section className="mt-5">
            <h3 className="mb-1 text-[11px] font-semibold text-foreground">
              {t("mail.inbox.account")}
            </h3>
            {account?.status === "needs_reauth" ? (
              <div className="flex min-h-6 items-center justify-between border-b border-border/50 py-1.5 text-[11px] text-muted-foreground">
                <span className="truncate" title={account.accountEmail}>
                  {account.accountEmail}
                </span>
                <Button
                  variant="ghost"
                  type="button"
                  onClick={onReconnect}
                  className="shrink-0 rounded-sm px-1.5 py-1 text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {t("mail.inbox.reconnectGmail")}
                </Button>
              </div>
            ) : account?.status === "selection_required" &&
              accountChoices?.length ? (
              <label className="flex min-h-6 items-center justify-between gap-3 border-b border-border/50 py-1.5 text-[11px] text-muted-foreground">
                <span>{t("mail.inbox.chooseGmailAccount")}</span>
                <Select
                  {...(selectedAccount ? { value: selectedAccount } : {})}
                  onValueChange={onAccountChange}
                >
                  <SelectTrigger
                    aria-label={t("mail.inbox.chooseGmailAccount")}
                    className="min-w-0 max-w-[190px] bg-transparent text-right text-[11px] text-foreground"
                  >
                    <SelectValue placeholder={t("mail.inbox.selectAccount")} />
                  </SelectTrigger>
                  <SelectContent>
                    {accountChoices.map((account) => (
                      <SelectItem key={account.email} value={account.email}>
                        {account.status === "needs_reauth"
                          ? `${account.email} (${t("mail.inbox.needsReconnect")})`
                          : account.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            ) : (
              <Button
                variant="ghost"
                type="button"
                onClick={onConnect}
                className="mail-state-action flex min-h-6 w-full items-center justify-between border-b border-border/50 py-1.5 text-left text-[11px] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <span>{t("mail.workspace.connectGmail")}</span>
                <IconMail aria-hidden="true" className="size-3.5" />
              </Button>
            )}
          </section>
        )}
      </div>
      <div>
        <LazyChunkErrorBoundary
          fallback={
            <div className="border-t border-border/50 px-1 py-2">
              <LazyChunkRetryFallback />
            </div>
          }
        >
          <MailConnectGmailProvider value={onConnect}>
            <Suspense
              fallback={
                <MailFooterSettingsSkeleton
                  t={t}
                  onShowAddAccounts={() => setAddAccountsOpen(true)}
                />
              }
            >
              <MailFooterSettings
                t={t}
                accountEmail={selectedAccount}
                onShowShortcuts={onShowShortcuts}
                onShowAddAccounts={() => setAddAccountsOpen(true)}
                {...(accountRevealRequest !== undefined
                  ? { accountRevealRequest }
                  : {})}
                {...(splitSettingsContent !== undefined
                  ? { splitSettingsContent }
                  : {})}
                {...(splitSettingsDirty !== undefined
                  ? { splitSettingsDirty }
                  : {})}
                {...(splitSettingsSaving !== undefined
                  ? { splitSettingsSaving }
                  : {})}
              />
            </Suspense>
          </MailConnectGmailProvider>
        </LazyChunkErrorBoundary>
      </div>
      {signOut ? (
        <div className="px-8 pb-5">
          <MailSignOutRow t={t} control={signOut} />
        </div>
      ) : null}
      <MailAddAccountsOverlay
        accounts={accountChoices ?? []}
        accountsLoading={accountsLoad?.isPending ?? false}
        accountsLoadError={accountsLoad?.isError ?? false}
        {...(accountsLoad !== undefined
          ? { onRetryAccounts: accountsLoad.onRetry }
          : {})}
        onAccountChange={onAccountChange}
        onConnect={onConnect}
        onOpenChange={setAddAccountsOpen}
        open={addAccountsOpen}
        selectedAccount={selectedAccount}
        t={t}
      />
    </div>
  );
}
