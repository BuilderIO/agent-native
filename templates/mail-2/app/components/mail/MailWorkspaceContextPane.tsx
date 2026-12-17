import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { openSettingsPage } from "@agent-native/core/client/use-settings-shortcut";
import { LazyChunkErrorBoundary } from "@agent-native/toolkit/app/shared/LazyChunkErrorBoundary";
import { LazyChunkRetryFallback } from "@agent-native/toolkit/app/shared/LazyChunkRetryFallback";
import { IconX } from "@tabler/icons-react";
import { lazy, Suspense, useEffect, useRef } from "react";
import type {
  ComponentProps,
  Dispatch,
  ReactNode,
  SetStateAction,
} from "react";

import type { InboxThreadsResult } from "../../../shared/inbox-threads";
import { useKeyContext } from "../../lib/key-dispatcher";
import { localizeSearchExamples, searchCopyFor } from "../../lib/search-copy";
import type { SearchContact } from "../search/search-suggestions";
import {
  DEFAULT_SEARCH_EXAMPLES,
  SearchExamplesPanel,
} from "../search/SearchExamplesPanel";
import { Skeleton } from "../ui/skeleton";
import { CALENDAR_CREATE_EVENT_FROM_DRAFT_AVAILABILITY } from "./command-palette/command-availability";
import { composeRecipientContactItem } from "./compose-recipient-contact";
import { ComposeContextPane } from "./ComposeContextPane";
import { GoMenuPanel } from "./go-menu/GoMenuPanel";
import {
  EMPTY_INBOX_ROW_SELECTION,
  type InboxRowSelection,
} from "./inbox-keyboard";
import type { KeyboardHelpAvailability } from "./keyboard-help/keyboard-help-state";
import { RightContextPanel } from "./RightContextPanel";
import {
  isRightContextPanelVisible,
  shouldShowSearchTips,
} from "./search-state";
import type { InboxThreadItem, MailPanel } from "./types";

const KeyboardHelpPanel = lazy(() =>
  import("./keyboard-help/KeyboardHelpPanel").then((module) => ({
    default: module.KeyboardHelpPanel,
  })),
);

function KeyboardHelpFallback({
  onClose,
  returnFocusRef,
  failed = false,
}: {
  onClose: () => void;
  returnFocusRef?: { current: HTMLElement | null };
  failed?: boolean;
}) {
  const t = useT();
  const panelRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const localPreviousFocusRef = useRef<HTMLElement | null>(null);
  const previousFocusRef = returnFocusRef ?? localPreviousFocusRef;

  const restorePreviousFocus = () => {
    const previous = previousFocusRef.current;
    const panel = panelRef.current;
    const active = document.activeElement;
    if (
      previous &&
      previous !== document.body &&
      previous.isConnected &&
      !panel?.contains(previous) &&
      (!active || active === document.body || panel?.contains(active))
    ) {
      previousFocusRef.current = null;
      previous.focus();
    }
  };

  useEffect(() => {
    if (!returnFocusRef && !previousFocusRef.current) {
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        active !== document.body &&
        !panelRef.current?.contains(active)
      ) {
        previousFocusRef.current = active;
      }
    }
    closeButtonRef.current?.focus();
  }, [previousFocusRef]);

  const handleClose = () => {
    restorePreviousFocus();
    onClose();
  };

  useKeyContext(
    "overlay",
    true,
    (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusables = [
        ...(panelRef.current?.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ) ?? []),
      ];
      const first = focusables[0];
      const last = focusables.at(-1);
      if (!first || !last) return;
      const active = document.activeElement;
      if (
        event.shiftKey &&
        (active === first || !panelRef.current?.contains(active))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (active === last || !panelRef.current?.contains(active))
      ) {
        event.preventDefault();
        first.focus();
      }
    },
    { editable: true },
  );
  return (
    <aside
      ref={panelRef}
      className="mail-keyboard-help flex max-w-[calc(100vw-40px)] shrink-0 flex-col"
      aria-busy={!failed}
      aria-label={t("mail.keyboardHelp.title")}
      aria-modal="true"
      role="dialog"
    >
      <header className="mail-keyboard-help-header">
        <div className="mail-keyboard-help-search" />
        <button
          ref={closeButtonRef}
          type="button"
          className="mail-keyboard-help-close"
          aria-label={t("mail.keyboardHelp.close")}
          onClick={handleClose}
        >
          <IconX aria-hidden="true" />
        </button>
      </header>
      {failed ? (
        <LazyChunkRetryFallback />
      ) : (
        <div
          aria-label={t("mail.keyboardHelp.listLabel")}
          className="mail-keyboard-help-scroll mail-shortcuts-help-column"
          data-mail-keyboard-help-loading
          role="progressbar"
        >
          <div
            aria-hidden="true"
            className="mail-keyboard-help-content flex flex-col gap-4 px-9"
          >
            {[0, 1, 2, 3, 4, 5].map((row) => (
              <div
                className="mail-keyboard-help-loading-row flex items-center justify-between gap-4"
                key={row}
              >
                <Skeleton className="h-3 w-40" />
                <Skeleton className="h-3 w-12" />
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}

export function MailWorkspaceContextPane({
  accountChoices,
  accountsLoad,
  goMenuOpen,
  keyboardHelpOpen,
  keyboardHelpAvailability,
  setKeyboardHelpOpen,
  searchOpen,
  searchHistoryContact = null,
  queryText,
  threadId,
  panelRequested,
  selectedItem,
  sampleMode,
  composeOpen,
  composeRecipient = null,
  composeFocused,
  activePanel,
  hideEmptyContactPanel = false,
  suppressPassiveContactPanel = false,
  addAccountsOpen,
  setAddAccountsOpen,
  accountRevealRequest,
  returnPanel,
  destination,
  connection,
  selectedAccountEmail,
  gmailAccountEmail,
  ownAliases,
  contactFolder,
  contactDraftId,
  contactMessageId,
  selectionReady,
  readLocalRelated,
  setRelatedSelection,
  setPanel,
  unifiedInbox,
  cycleFooterCalendar,
  syncStatus,
  toggleSettingsPanel,
  signOut,
  connectGmail,
  reconnectGmail,
  changeGmailAccount,
  setQueryText,
  updateParams,
  setListKeyboardFocused,
  setSelectedForAction,
  openCompose,
  setDestination,
  splitSettingsContent,
  splitSettingsDirty,
  splitSettingsSaving,
  calendarPanel,
}: {
  accountChoices?: ComponentProps<typeof RightContextPanel>["accountChoices"];
  goMenuOpen: boolean;
  keyboardHelpOpen: boolean;
  keyboardHelpAvailability: KeyboardHelpAvailability;
  setKeyboardHelpOpen: Dispatch<SetStateAction<boolean>>;
  searchOpen: boolean;
  searchHistoryContact?: SearchContact | null | undefined;
  queryText: string;
  hasResults: boolean;
  threadId: string | null;
  panelRequested: boolean;
  selectedItem: InboxThreadItem | null;
  sampleMode: boolean;
  composeOpen: boolean;
  /** The To field's text while composing; the first address becomes the contact card. */
  composeRecipient?: string | null | undefined;
  composeFocused: boolean;
  activePanel: MailPanel;
  addAccountsOpen: boolean;
  setAddAccountsOpen: Dispatch<SetStateAction<boolean>>;
  accountRevealRequest?: number | undefined;
  returnPanel: MailPanel;
  destination: "mail" | "calendar";
  connection: InboxThreadsResult["connection"] | undefined;
  selectedAccountEmail: string;
  gmailAccountEmail: string;
  ownAliases: ComponentProps<typeof RightContextPanel>["ownAliases"];
  contactFolder: ComponentProps<typeof RightContextPanel>["contactFolder"];
  contactDraftId?: string | null | undefined;
  contactMessageId: ComponentProps<
    typeof RightContextPanel
  >["contactMessageId"];
  selectionReady: boolean;
  readLocalRelated?: () => ComponentProps<
    typeof RightContextPanel
  >["localRelated"];
  setRelatedSelection: Dispatch<
    SetStateAction<{ accountEmail: string; item: InboxThreadItem } | null>
  >;
  setPanel: (panel: MailPanel) => void;
  cycleFooterCalendar: () => void;
  syncStatus: ComponentProps<typeof RightContextPanel>["syncStatus"];
  toggleSettingsPanel: () => void;
  signOut?: ComponentProps<typeof RightContextPanel>["signOut"];
  connectGmail: () => void;
  reconnectGmail: () => void;
  changeGmailAccount: (email: string) => void;
  setQueryText: Dispatch<SetStateAction<string>>;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
  ) => void;
  setListKeyboardFocused: Dispatch<SetStateAction<boolean>>;
  setSelectedForAction: Dispatch<SetStateAction<InboxRowSelection>>;
  openCompose: (
    to?: string,
    keepThread?: boolean,
    autoFocusRecipient?: boolean,
  ) => void;
  setDestination: (next: "mail" | "calendar") => void;
  unifiedInbox: boolean;
  /** Destinations whose source screen has no contact column (Snippets). */
  hideEmptyContactPanel?: boolean;
  suppressPassiveContactPanel?: boolean;
  accountsLoad: {
    isPending: boolean;
    isError: boolean;
    onRetry: () => void;
  };
  splitSettingsContent: ReactNode;
  splitSettingsDirty: boolean;
  splitSettingsSaving: boolean;
  calendarPanel: ComponentProps<typeof RightContextPanel>["calendarPanel"];
}) {
  // column, so the reserved 310px would push our list and detail narrower than
  // help, search tips) still render; only an empty contact column is dropped.
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const searchCopy = searchCopyFor(locale);
  const searchExamples = localizeSearchExamples(
    locale,
    DEFAULT_SEARCH_EXAMPLES,
  );
  const keyboardHelpReturnFocusRef = useRef<HTMLElement | null>(null);
  const wasKeyboardHelpOpenRef = useRef(false);
  const keyboardHelpRestoreArmedRef = useRef(false);
  if (keyboardHelpOpen && !wasKeyboardHelpOpenRef.current) {
    const active =
      typeof document !== "undefined" ? document.activeElement : null;
    keyboardHelpReturnFocusRef.current =
      active instanceof HTMLElement &&
      active !== document.body &&
      !active.closest('[role="dialog"]')
        ? active
        : null;
    keyboardHelpRestoreArmedRef.current = true;
  }
  wasKeyboardHelpOpenRef.current = keyboardHelpOpen;
  useEffect(() => {
    if (keyboardHelpOpen || !keyboardHelpRestoreArmedRef.current) return;
    keyboardHelpRestoreArmedRef.current = false;
    const previous = keyboardHelpReturnFocusRef.current;
    keyboardHelpReturnFocusRef.current = null;
    const active = document.activeElement;
    if (
      previous &&
      previous !== document.body &&
      previous.isConnected &&
      (!active || active === document.body)
    ) {
      previous.focus();
      return;
    }
    if (active && active !== document.body) return;
    const listPane = document.querySelector<HTMLElement>(
      "[data-mail-list-pane]",
    );
    const fallbackFocusTarget =
      listPane?.querySelector<HTMLElement>(
        ".mail-row-hit, [data-mail-row-index]",
      ) ?? listPane;
    fallbackFocusTarget?.focus();
  }, [keyboardHelpOpen]);
  const hideEmptyContactColumn =
    hideEmptyContactPanel &&
    activePanel === "contact" &&
    !selectedItem &&
    !threadId &&
    !composeOpen &&
    !goMenuOpen &&
    !keyboardHelpOpen &&
    !searchOpen &&
    !panelRequested;
  const hidePassiveOnCompact =
    suppressPassiveContactPanel &&
    activePanel === "contact" &&
    !goMenuOpen &&
    !keyboardHelpOpen &&
    !searchOpen;
  if (hideEmptyContactColumn || hidePassiveOnCompact) return null;
  // A new message has no thread: its card is the first To recipient, and
  // nothing about the previously selected conversation may leak into it.
  const composingNew = composeOpen && !threadId;
  const searchContactItem: InboxThreadItem | null = searchHistoryContact
    ? {
        id: `search-contact:${searchHistoryContact.email.toLowerCase()}`,
        threadId: "",
        from: searchHistoryContact.name || searchHistoryContact.email,
        fromEmail: searchHistoryContact.email,
        participantCount: 1,
        messageCount: 0,
        subject: "",
        snippet: "",
        date: "",
        isUnread: false,
        isStarred: false,
        labels: [],
      }
    : null;
  const searchKeepsPanel = panelRequested && activePanel !== "contact";
  const hideContextPane =
    goMenuOpen || (keyboardHelpOpen && activePanel !== "settings");
  const contactItem =
    destination !== "mail"
      ? null
      : (searchContactItem ??
        (composingNew
          ? composeRecipientContactItem(composeRecipient)
          : selectedItem));
  const addressOnly = composingNew || contactItem?.threadId === "";
  const showOwnProfilePane =
    destination === "mail" &&
    activePanel === "contact" &&
    !contactItem &&
    !composeOpen &&
    !goMenuOpen &&
    !keyboardHelpOpen &&
    !searchOpen &&
    !panelRequested;
  return (
    <>
      {goMenuOpen ? (
        <GoMenuPanel
          unifiedInbox={unifiedInbox}
          onClearSelection={() =>
            setSelectedForAction(EMPTY_INBOX_ROW_SELECTION)
          }
        />
      ) : null}
      {!goMenuOpen && keyboardHelpOpen ? (
        <LazyChunkErrorBoundary
          fallback={
            <KeyboardHelpFallback
              failed
              returnFocusRef={keyboardHelpReturnFocusRef}
              onClose={() => setKeyboardHelpOpen(false)}
            />
          }
        >
          <Suspense
            fallback={
              <KeyboardHelpFallback
                returnFocusRef={keyboardHelpReturnFocusRef}
                onClose={() => setKeyboardHelpOpen(false)}
              />
            }
          >
            <KeyboardHelpPanel
              availability={keyboardHelpAvailability}
              returnFocusRef={keyboardHelpReturnFocusRef}
              onClose={() => setKeyboardHelpOpen(false)}
            />
          </Suspense>
        </LazyChunkErrorBoundary>
      ) : null}
      {hideContextPane ? null : shouldShowSearchTips({
          searchOpen,
          panelRequested: searchKeepsPanel,
          queryText,
          hasContact: Boolean(selectedItem || searchHistoryContact),
          threadId,
        }) ? (
        <div className="mail-search-tips-pane RightPane layout-RightPane">
          <SearchExamplesPanel
            title={searchCopy.title}
            examples={searchExamples}
            footerLabel={t("mail.footer.myTeam")}
            footerActions={{
              team: {
                ariaLabel: t("mail.footer.myTeam"),
                onActivate: () => openSettingsPage("team"),
              },
              help: {
                ariaLabel: t("mail.footer.help"),
                onActivate: () => setKeyboardHelpOpen(true),
              },
              calendar: {
                ariaLabel: t("mail.context.calendar"),
                onActivate: cycleFooterCalendar,
              },
              settings: {
                ariaLabel: t("mail.context.settings"),
                onActivate: toggleSettingsPanel,
              },
            }}
          />
        </div>
      ) : showOwnProfilePane ? (
        <ComposeContextPane onOpenSettings={toggleSettingsPanel} />
      ) : isRightContextPanelVisible(
          searchOpen,
          searchKeepsPanel,
          Boolean(selectedItem || searchHistoryContact) ||
            (sampleMode && (Boolean(threadId) || composeOpen)),
        ) ? (
        <RightContextPanel
          onShowShortcuts={() => setKeyboardHelpOpen(true)}
          splitSettingsContent={splitSettingsContent}
          splitSettingsDirty={splitSettingsDirty}
          splitSettingsSaving={splitSettingsSaving}
          calendarPanel={calendarPanel}
          activePanel={activePanel}
          addAccountsOpen={addAccountsOpen}
          onAddAccountsOpenChange={setAddAccountsOpen}
          {...(accountRevealRequest !== undefined
            ? { accountRevealRequest }
            : {})}
          returnPanel={returnPanel}
          item={contactItem}
          composeContact={addressOnly}
          ownAliases={ownAliases}
          contactFolder={contactFolder}
          contactDraftId={
            addressOnly && !composingNew && !searchContactItem
              ? contactDraftId
              : null
          }
          contactMessageId={contactMessageId}
          selectionReady={selectionReady}
          localRelated={addressOnly ? null : readLocalRelated?.()}
          openThreadId={threadId}
          backgroundOnly={
            sampleMode &&
            !selectedItem &&
            (Boolean(threadId) || composeOpen) &&
            activePanel !== "settings"
          }
          connection={connection}
          accountsLoad={accountsLoad}
          selectedAccount={gmailAccountEmail}
          accountChoices={
            accountChoices ??
            (connection && connection.status !== "not_connected"
              ? connection.accounts
              : undefined)
          }
          onPanelChange={setPanel}
          onCalendarClick={cycleFooterCalendar}
          calendarCreateEventAvailable={
            CALENDAR_CREATE_EVENT_FROM_DRAFT_AVAILABILITY === "enabled"
          }
          composeFocused={composeFocused}
          syncStatus={syncStatus}
          onToggleSettings={toggleSettingsPanel}
          signOut={signOut}
          onConnect={connectGmail}
          onReconnect={reconnectGmail}
          onAccountChange={changeGmailAccount}
          onSearchForSender={(email) => {
            setQueryText(email);
            updateParams(
              {
                destination: "mail",
                search: "1",
                selected: selectedItem?.threadId || null,
                thread: null,
              },
              false,
            );
          }}
          onOpenRelatedMessage={(relatedThreadId, relatedItem) => {
            setRelatedSelection(
              relatedItem
                ? {
                    accountEmail: selectedAccountEmail ?? "",
                    item: relatedItem,
                  }
                : null,
            );
            setListKeyboardFocused(false);
            setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
            updateParams({
              destination: "mail",
              panel: "contact",
              selected: relatedThreadId,
              thread: relatedThreadId,
            });
          }}
          onComposeForSender={(email) => openCompose(email)}
          selectedThreadId={
            addressOnly ? null : (selectedItem?.threadId ?? null)
          }
          onNavigate={setDestination}
        />
      ) : null}
    </>
  );
}
