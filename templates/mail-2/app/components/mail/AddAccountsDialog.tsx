import {
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconUnlink,
} from "@tabler/icons-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";

import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Skeleton } from "../ui/skeleton";
import {
  clearAccountLinkError,
  useAccountLinkError,
} from "./account-link-error";
import {
  ACCOUNT_COLORS,
  accountColorFor,
  moveAccountOrder,
  orderAccounts,
  readAccountPreferences,
  useAccountPreferences,
  type AccountPreferences,
  writeAccountColor,
  writeAccountOrder,
} from "./account-preferences";
import {
  GMAIL_OAUTH_SETUP_CLOSE_EVENT,
  GMAIL_OAUTH_SETUP_EVENT,
} from "./gmail-oauth-setup";
import { MailCircularLoader } from "./mail-loading";
import { MailAccountAvatar } from "./MailAccountAvatar";
import { ThreadActionKeycap } from "./ThreadActionKeycapTooltip";
import type { InboxConnectionAccount } from "./types";
import {
  accountShortcutModifier,
  addAccountShortcutKeys,
} from "./workspace-account-shortcuts";

type Translator = (key: string, options?: Record<string, unknown>) => string;

export function AddAccountsDialog({
  open,
  onOpenChange,
  accounts,
  selectedAccount,
  onAccountChange,
  onConnect,
  onDisconnect,
  disconnecting = null,
  connecting = false,
  onPersistOrder,
  onPersistColor,
  persistError = false,
  accountsLoading = false,
  accountsLoadError = false,
  onRetryAccounts,
  t,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: readonly InboxConnectionAccount[];
  selectedAccount: string;
  onAccountChange: (email: string) => void;
  onConnect: () => void;
  onDisconnect?: ((email: string) => void) | undefined;
  disconnecting?: string | null | undefined;
  connecting?: boolean;
  onPersistOrder?:
    | ((order: string[], previous: AccountPreferences) => void)
    | undefined;
  onPersistColor?:
    | ((email: string, value: string, previous: AccountPreferences) => void)
    | undefined;
  persistError?: boolean;
  // This card has three states: loading, a failed read with a Try again that refetches, and
  // genuinely no accounts. The dialog must be told which one applies instead of assuming empty.
  accountsLoading?: boolean;
  accountsLoadError?: boolean;
  onRetryAccounts?: (() => void) | undefined;
  t: Translator;
}) {
  const preferences = useAccountPreferences();
  const linkError = useAccountLinkError();
  const [colorFor, setColorFor] = useState<string | null>(null);
  const [writeError, setWriteError] = useState(false);
  const [signInUnavailable, setSignInUnavailable] = useState(false);
  useEffect(() => {
    if (!open) {
      setColorFor(null);
      setWriteError(false);
      setSignInUnavailable(false);
      return;
    }
    const showUnavailable = () => setSignInUnavailable(true);
    const hideUnavailable = () => setSignInUnavailable(false);
    window.addEventListener(GMAIL_OAUTH_SETUP_EVENT, showUnavailable);
    window.addEventListener(GMAIL_OAUTH_SETUP_CLOSE_EVENT, hideUnavailable);
    return () => {
      window.removeEventListener(GMAIL_OAUTH_SETUP_EVENT, showUnavailable);
      window.removeEventListener(
        GMAIL_OAUTH_SETUP_CLOSE_EVENT,
        hideUnavailable,
      );
    };
  }, [open]);
  const order = preferences.accountOrder;
  const ordered = useMemo(
    () => orderAccounts(accounts, (account) => account.email, order),
    [accounts, order],
  );
  const listRef = useRef<HTMLUListElement>(null);
  const movedRef = useRef<{ email: string; direction: -1 | 1 } | null>(null);
  useLayoutEffect(() => {
    const moved = movedRef.current;
    if (!moved) return;
    movedRef.current = null;
    const enabled = Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>(
        "button[data-mail-account-move]",
      ) ?? [],
    ).filter(
      (button) =>
        !button.disabled && button.dataset.mailAccountEmail === moved.email,
    );
    (
      enabled.find(
        (button) => button.dataset.mailAccountMove === String(moved.direction),
      ) ?? enabled[0]
    )?.focus();
  }, [ordered]);
  const shortcutModifier = accountShortcutModifier();
  const [hintLead, hintTail] = t("mail.accounts.addShortcutHint", {
    defaultValue: "Press {{shortcut}} anywhere to add another account.",
    shortcut: "\u0000",
  }).split("\u0000");

  const commitOrder = (visible: string[]) => {
    let next = visible;
    const before = readAccountPreferences();
    const listed = new Set(next.map((email) => email.trim().toLowerCase()));
    const kept = before.accountOrder.filter((email) => {
      const key = email.trim().toLowerCase();
      if (listed.has(key)) return false;
      listed.add(key);
      return true;
    });
    next = [...next, ...kept];
    try {
      writeAccountOrder(next);
    } catch {
      setWriteError(true);
      return false;
    }
    setWriteError(false);
    onPersistOrder?.(next, before);
    return true;
  };

  const move = (email: string, direction: -1 | 1) => {
    const current = ordered.map((account) => account.email);
    const from = current.indexOf(email);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= current.length) return;
    if (commitOrder(moveAccountOrder(current, from, to)))
      movedRef.current = { email, direction };
  };

  const changeOpen = (next: boolean) => {
    if (!next) clearAccountLinkError();
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent
        data-mail-account-dialog
        closeLabel={t("mail.accounts.close", { defaultValue: "Close" })}
      >
        <DialogTitle>
          {t("mail.accounts.paletteTitle", { defaultValue: "Accounts" })}
        </DialogTitle>
        <p
          className="flex flex-wrap items-center gap-1 text-[12px] text-muted-foreground"
          data-mail-add-account-hint
        >
          {hintLead}
          {addAccountShortcutKeys().map((key) => (
            <ThreadActionKeycap key={key}>{key}</ThreadActionKeycap>
          ))}
          {hintTail}
        </p>
        {ordered.length ? (
          <ul
            className="mt-1 min-w-0 list-none"
            data-mail-add-accounts-list
            ref={listRef}
          >
            {ordered.map((account, index) => {
              const current =
                account.email.trim().toLowerCase() ===
                selectedAccount.trim().toLowerCase();
              const color = accountColorFor(
                account.email,
                preferences.accountColors,
              );
              return (
                <li key={account.email}>
                  <div className="flex items-center gap-1 border-b border-border/50">
                    <button
                      aria-current={current ? "true" : undefined}
                      aria-label={t("mail.accounts.switch", {
                        defaultValue: "Switch to {{account}}",
                        account: account.email,
                      })}
                      className="flex min-h-10 min-w-0 flex-1 items-center gap-2 text-left text-[12px] hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                      disabled={connecting}
                      onClick={() => {
                        if (connecting) return;
                        if (current) {
                          changeOpen(false);
                          return;
                        }
                        onAccountChange(account.email);
                        changeOpen(false);
                      }}
                      type="button"
                    >
                      <span
                        aria-hidden="true"
                        className="grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-semibold text-white"
                        style={{ backgroundColor: color }}
                      >
                        <MailAccountAvatar
                          email={account.email}
                          imageUrl={account.avatarUrl}
                        />
                      </span>
                      <span className="truncate">{account.email}</span>
                      {current ? (
                        <IconCheck
                          aria-hidden="true"
                          className="size-3.5 shrink-0 text-primary"
                          data-mail-add-account-current
                        />
                      ) : null}
                      {index < 9 && ordered.length > 1 ? (
                        <span
                          aria-hidden="true"
                          className="ml-auto flex shrink-0 items-center gap-1"
                        >
                          <ThreadActionKeycap>
                            {shortcutModifier}
                          </ThreadActionKeycap>
                          <ThreadActionKeycap>
                            {String(index + 1)}
                          </ThreadActionKeycap>
                        </span>
                      ) : null}
                    </button>
                    {ordered.length > 1 ? (
                      <>
                        <Button
                          aria-label={t("mail.accounts.moveUp", {
                            defaultValue: "Move {{account}} up",
                            account: account.email,
                          })}
                          data-mail-account-email={account.email}
                          data-mail-account-move="-1"
                          disabled={connecting || index === 0}
                          onClick={() => move(account.email, -1)}
                          size="icon"
                          type="button"
                          variant="ghost"
                        >
                          <IconChevronUp
                            aria-hidden="true"
                            className="size-3.5"
                          />
                        </Button>
                        <Button
                          aria-label={t("mail.accounts.moveDown", {
                            defaultValue: "Move {{account}} down",
                            account: account.email,
                          })}
                          data-mail-account-email={account.email}
                          data-mail-account-move="1"
                          disabled={connecting || index === ordered.length - 1}
                          onClick={() => move(account.email, 1)}
                          size="icon"
                          type="button"
                          variant="ghost"
                        >
                          <IconChevronDown
                            aria-hidden="true"
                            className="size-3.5"
                          />
                        </Button>
                      </>
                    ) : null}
                    <Button
                      aria-label={t("mail.accounts.colorFor", {
                        defaultValue: "Color for {{account}}",
                        account: account.email,
                      })}
                      aria-pressed={colorFor === account.email}
                      disabled={connecting}
                      onClick={() =>
                        setColorFor((current) =>
                          current === account.email ? null : account.email,
                        )
                      }
                      size="icon"
                      type="button"
                      variant="ghost"
                    >
                      <span
                        aria-hidden="true"
                        className="size-3.5 rounded-full border border-border"
                        style={{ backgroundColor: color }}
                      />
                    </Button>
                    {onDisconnect ? (
                      <Button
                        aria-busy={disconnecting === account.email}
                        aria-label={t("mail.accounts.disconnect", {
                          defaultValue: "Disconnect {{account}}",
                          account: account.email,
                        })}
                        data-mail-account-disconnect={account.email}
                        disabled={connecting || disconnecting !== null}
                        onClick={() => onDisconnect(account.email)}
                        size="icon"
                        type="button"
                        variant="ghost"
                      >
                        {disconnecting === account.email ? (
                          <MailCircularLoader inherit size="small" />
                        ) : (
                          <IconUnlink aria-hidden="true" className="size-3.5" />
                        )}
                      </Button>
                    ) : null}
                  </div>
                  {!connecting && colorFor === account.email ? (
                    <div
                      aria-label={t("mail.accounts.colorFor", {
                        defaultValue: "Color for {{account}}",
                        account: account.email,
                      })}
                      className="flex flex-wrap gap-1 py-2 pl-8"
                      role="group"
                    >
                      {ACCOUNT_COLORS.map((swatch) => {
                        const active = swatch.value === color;
                        return (
                          <button
                            aria-label={t("mail.accounts.setColor", {
                              defaultValue: "Set color {{color}}",
                              color: t(`mail.accounts.colors.${swatch.id}`, {
                                defaultValue: swatch.name,
                              }),
                            })}
                            aria-pressed={active}
                            className="size-5 rounded-full border border-border focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            key={swatch.value}
                            onClick={() => {
                              const before = readAccountPreferences();
                              try {
                                writeAccountColor(account.email, swatch.value);
                              } catch {
                                setWriteError(true);
                                return;
                              }
                              setWriteError(false);
                              onPersistColor?.(
                                account.email,
                                swatch.value,
                                before,
                              );
                            }}
                            style={{ backgroundColor: swatch.value }}
                            type="button"
                          />
                        );
                      })}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : accountsLoading ? (
          <div className="mt-1 space-y-2" role="status">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <span className="sr-only">
              {t("mail.accounts.loading", {
                defaultValue: "Loading accounts…",
              })}
            </span>
          </div>
        ) : accountsLoadError ? (
          <div className="mt-1 flex flex-col items-start gap-1">
            <p className="text-[12px] text-muted-foreground">
              {t("mail.accounts.loadFailed", {
                defaultValue: "Couldn't load your accounts.",
              })}
            </p>
            {onRetryAccounts ? (
              <Button
                className="h-7 px-0 text-[12px] underline-offset-4 hover:underline"
                data-mail-accounts-retry
                onClick={() => onRetryAccounts()}
                type="button"
                variant="ghost"
              >
                {t("mail.accounts.retry", { defaultValue: "Try again" })}
              </Button>
            ) : null}
          </div>
        ) : (
          <p className="mt-1 text-[12px] text-muted-foreground">
            {t("mail.accounts.empty", {
              defaultValue: "No accounts connected yet.",
            })}
          </p>
        )}
        {linkError ? (
          <p className="mt-3 text-[12px] text-destructive" role="alert">
            {linkError.kind === "failed"
              ? t("mail.accounts.connectFailed", {
                  defaultValue:
                    "Mail couldn’t connect the account. Try again in a moment.",
                })
              : linkError.kind === "consent-declined"
                ? t("mail.accounts.consentDeclined", {
                    defaultValue:
                      "Mail needs permission to read and send Gmail, organize your messages and labels, manage Gmail settings such as signatures, and read your Google Contacts. Allow these permissions to connect your account.",
                  })
                : linkError.account
                  ? t("mail.accounts.alreadyLinkedAccount", {
                      defaultValue:
                        "{{account}} is already connected to another account. It cannot also be connected here.",
                      account: linkError.account,
                    })
                  : t("mail.accounts.alreadyLinked", {
                      defaultValue:
                        "The account you signed in with is already connected to another account. It cannot also be connected here.",
                    })}
          </p>
        ) : null}
        {connecting ? (
          <p
            aria-live="polite"
            className="mt-3 text-[12px] text-muted-foreground"
            role="status"
          >
            {t("mail.accounts.connecting", {
              defaultValue: "Connecting your account…",
            })}
          </p>
        ) : null}
        {preferences.cacheError ? (
          <p className="mt-3 text-[12px] text-muted-foreground" role="status">
            {t("mail.accounts.cacheRecovered", {
              defaultValue:
                "Your saved account order on this device could not be read, so it was reset. Your accounts are still connected.",
            })}
          </p>
        ) : null}
        {writeError || persistError ? (
          <p className="mt-3 text-[12px] text-destructive" role="alert">
            {t("mail.accounts.saveFailed", {
              defaultValue:
                "Your account preferences could not be saved. Try again.",
            })}
          </p>
        ) : null}
        <p className="mt-4 text-[12px] text-foreground">
          <button
            className="text-primary underline-offset-4 hover:underline disabled:opacity-50"
            disabled={connecting}
            onClick={() => {
              clearAccountLinkError();
              setSignInUnavailable(false);
              onOpenChange(false);
              onConnect();
            }}
            type="button"
          >
            {t("mail.accounts.signInLead", {
              defaultValue: "Sign in with your email provider",
            })}
          </button>{" "}
          {t("mail.accounts.signInTail", {
            defaultValue: "to add an account.",
          })}
        </p>
        {signInUnavailable ? (
          <p
            className="mt-2 text-[12px] text-muted-foreground"
            data-mail-sign-in-unavailable
            role="status"
          >
            {t("mail.gmailOAuth.unavailable", {
              defaultValue: "Gmail sign-in isn’t set up for this deployment.",
            })}
          </p>
        ) : null}
        {ordered.length === 0 ? (
          <p className="mt-2 text-[12px]">
            <Link
              className="text-primary underline-offset-4 hover:underline"
              data-mail-connect-sample
              to="/home?sample=1"
            >
              {t("mail.gmailOAuth.setupDemo" /* i18n-key-ignore */, {
                defaultValue: "Explore the demo inbox instead",
              })}
            </Link>
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
