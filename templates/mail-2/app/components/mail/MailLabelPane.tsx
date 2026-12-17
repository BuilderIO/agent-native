import { useT } from "@agent-native/core/client/i18n";
import {
  IconBellOff,
  IconCalendar,
  IconCalendarDue,
  IconCheck,
  IconChevronRight,
  IconChevronUp,
  IconClockHour3,
  IconFolder,
  IconFolderOpen,
  IconHelpSquareRounded,
  IconInbox,
  IconMail,
  IconMailFilled,
  IconMailX,
  IconNavigation,
  IconNotes,
  IconPlus,
  IconSearch,
  IconSettings,
  IconSquareRoundedCheck,
  IconStar,
  IconTag,
  IconTrash,
  IconUserSquareRounded,
  IconX,
} from "@tabler/icons-react";
import {
  type CSSProperties,
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { isAutoLabelName } from "../../../shared/label-chips.js";
import { AUTO_ARCHIVED_LABEL_NAME } from "../../../shared/mail-auto-archive";
import {
  resolveAutoLabelProviderLabel,
  type MailAutoLabelSettings,
} from "../../../shared/mail-auto-label-settings.js";
import type { MailConnectionState } from "../../../shared/mail-connection-state";
import {
  actionErrorMessage,
  useActionQuery,
} from "../../lib/mail-action-hooks";
import { useSyncHasUsedMuteFromServer } from "../../lib/mail-muted-state";
import { MailAutoLabelSettingsEditor } from "../settings/MailAutoLabelSettings";
import { Command, CommandItem, CommandList } from "../ui/command";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  useFocusReturn,
} from "../ui/dialog";
import { Sheet, SheetContent, SheetTitle } from "../ui/sheet";
import { accountColorFor, useAccountPreferences } from "./account-preferences";
import { PaletteResultList } from "./command-palette/PaletteResultList";
import { PaletteCommandHeader } from "./command-palette/PaletteSelectedThread";
import {
  DOCKED_FOLDER_PANE_QUERY,
  drawerClosesOnWiden,
  rememberFolderRowFocus,
  rememberedFolderRowIndex,
  useFolderPaneDockable,
} from "./folder-pane-layout";
import {
  inboxCategoryForFolder,
  MAIL_INBOX_CATEGORIES,
} from "./mail-inbox-categories";
import { gmailLabelQuery } from "./mail-workspace-route";
import { MailAccountAvatar } from "./MailAccountAvatar";
import { MailLabelDeleteDialog } from "./MailLabelDeleteDialog";
import { ThreadActionKeycap } from "./ThreadActionKeycapTooltip";

import "./mail-label-pane.css";

type GmailLabel = {
  id: string;
  name: string;
  type?: "system" | "user" | undefined;
};
import { accountShortcutModifier } from "./workspace-account-shortcuts";
export { accountShortcutModifier };

type Account = MailConnectionState["accounts"][number];

interface MailLabelPaneProps {
  open: boolean;
  swipePreviewRef?: React.Ref<HTMLDivElement> | undefined;
  openedBySwipe?: boolean;
  openedByShortcut?: boolean;
  embedded?: boolean;
  overlay?: boolean;
  focusOnOpen?: boolean;
  accountOpenRequest?: number;
  onOpenFolders?: () => void;
  onOpenAccountSettings?: () => void;
  destination?: "mail" | "calendar";
  calendarEnabled?: boolean;
  onNavigateMail?: () => void;
  onNavigateCalendar?: () => void;
  onOpenSearch?: () => void;
  onOpenSettings?: () => void;
  onOpenLabelSettings?: ((create: boolean) => void) | undefined;
  canCreateLabels?: boolean;
  railHidden?: boolean;
  portalHost?: HTMLDivElement | null;
  onOpenChange: (open: boolean) => void;
  onDismissDocked?: (() => void) | undefined;
  accounts: Account[];
  accountEmail: string | null;
  accountsLoading?: boolean;
  accountsError?: boolean;
  onRetryAccounts?: () => void;
  isDemoAccount?: boolean;
  pinnedFolderNavEnabled?: boolean;
  isActivePanel?: boolean;
  labels: GmailLabel[];
  labelsLoading: boolean;
  labelsError: boolean;
  // A label read that failed because the Gmail connection is gone needs a
  // Reconnect action, not a retry that can never succeed.
  labelsNeedsReconnect?: boolean;
  onReconnect?: () => void;
  activeFolder: string | null;
  // The drawer's Inbox row carries the inbox total and, while the splits are
  // separate, the "Important • Other" sublabel (live original, 11-04).
  inboxTotal?: string | null;
  otherTotal?: string | null;
  onSelectOtherSplit?: () => void;
  // Reference-skin touch drawer: brand header, folder icons, sub-rows and a
  // pinned Invite/Settings/Help footer instead of the account switcher.
  referenceDrawer?: boolean;
  splitInboxSeparated?: boolean;
  onAccountChange: (email: string) => void;
  onConnect: () => void;
  onAddAccount?: () => void;
  onSelectFolder: (folder: string, query: string) => void;
  onSelectDrafts: () => void;
  onRetryLabels: () => void;
}

function compareLabelNames(left: GmailLabel, right: GmailLabel) {
  const leftName = left.name.replace(/^\[/, "");
  const rightName = right.name.replace(/^\[/, "");
  return leftName.localeCompare(rightName, undefined, { numeric: true });
}

function useDockedLayout() {
  const [docked, setDocked] = useState(
    () =>
      typeof window !== "undefined" &&
      (window.matchMedia?.(DOCKED_FOLDER_PANE_QUERY).matches ?? false),
  );
  useEffect(() => {
    const query = window.matchMedia?.(DOCKED_FOLDER_PANE_QUERY);
    if (!query) return;
    const update = () => setDocked(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return docked;
}

export function MailLabelPane({
  open,
  swipePreviewRef,
  openedBySwipe = false,
  openedByShortcut = false,
  embedded = false,
  overlay = false,
  focusOnOpen = true,
  accountOpenRequest = 0,
  onOpenFolders,
  onOpenAccountSettings,
  destination = "mail",
  calendarEnabled = false,
  onNavigateMail,
  onNavigateCalendar,
  onOpenSearch,
  onOpenSettings,
  onOpenLabelSettings,
  canCreateLabels = false,
  railHidden = false,
  portalHost = null,
  onOpenChange,
  onDismissDocked,
  accounts,
  accountEmail,
  accountsLoading: accountSummaryLoading = false,
  accountsError = false,
  onRetryAccounts,
  isDemoAccount = false,
  pinnedFolderNavEnabled = false,
  isActivePanel = true,
  labels,
  labelsLoading,
  labelsError,
  labelsNeedsReconnect = false,
  onReconnect,
  activeFolder,
  inboxTotal = null,
  otherTotal = null,
  onSelectOtherSplit,
  referenceDrawer = false,
  splitInboxSeparated = false,
  onAccountChange,
  onConnect,
  onAddAccount,
  onSelectFolder,
  onSelectDrafts,
  onRetryLabels,
}: MailLabelPaneProps) {
  const t = useT();
  const [labelToDelete, setLabelToDelete] = useState<GmailLabel | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const accountsLoading =
    !accountsError &&
    (accountSummaryLoading ||
      (!accountEmail &&
        accounts.some((account) => account.status === "checking")));
  const { accountColors } = useAccountPreferences();
  const canSwitchAccount =
    Boolean(
      accountEmail ||
      accounts.some(
        (account) =>
          account.status === "connected" || account.status === "needs_reauth",
      ),
    ) &&
    !isDemoAccount &&
    (!pinnedFolderNavEnabled || (open && isActivePanel));
  const contentRef = useRef<HTMLDivElement>(null);
  const navScrollRef = useRef<HTMLElement | null>(null);
  const folderScrollTopRef = useRef(0);
  const focusReturn = useFocusReturn<HTMLDivElement>(contentRef);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    restoreFocusRef.current =
      active instanceof HTMLElement && active !== document.body ? active : null;
  }, [open]);
  const docked = useDockedLayout() && !embedded && !overlay;
  const dockable = useFolderPaneDockable();
  useLayoutEffect(() => {
    // New scroll containers already start at zero, and a hidden phone
    // preview must not be laid out before the inbox can paint.
    if ((!open && !embedded) || folderScrollTopRef.current === 0) return;
    const nav = navScrollRef.current;
    if (nav && nav.scrollTop !== folderScrollTopRef.current)
      nav.scrollTop = folderScrollTopRef.current;
  }, [open, docked, embedded, portalHost]);
  const openedDockableRef = useRef(dockable);
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (open && !wasOpenRef.current) openedDockableRef.current = dockable;
    wasOpenRef.current = open;
    if (
      !embedded &&
      drawerClosesOnWiden({
        open,
        dockable,
        openedDockable: openedDockableRef.current,
      })
    )
      onOpenChange(false);
  }, [open, dockable, embedded, onOpenChange]);
  useEffect(() => {
    if (!open || docked || embedded) return;
    const dismiss = ({ data, source }: MessageEvent<unknown>) => {
      if (
        (source === null || source === window || source === window.parent) &&
        typeof data === "object" &&
        data !== null &&
        "type" in data &&
        data.type === "an:dismiss-overlay"
      )
        onOpenChange(false);
    };
    window.addEventListener("message", dismiss);
    return () => window.removeEventListener("message", dismiss);
  }, [open, docked, embedded, onOpenChange]);
  const hasUsedMute = useSyncHasUsedMuteFromServer(accountEmail);
  const [railRight, setRailRight] = useState(0);
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!open) {
      root.style.removeProperty("--mail-label-pane-left");
      return;
    }
    // The sheet is portalled outside the rail, whose width can change in place.
    const rail = document.querySelector<HTMLElement>(
      ".mail-native-rail, .mail-left-rail",
    );
    if (!rail) {
      setRailRight(0);
      root.style.setProperty("--mail-label-pane-left", "0px");
      return () => {
        root.style.removeProperty("--mail-label-pane-left");
      };
    }
    const measure = () => {
      const next = rail.getBoundingClientRect().right;
      setRailRight(next);
      root.style.setProperty("--mail-label-pane-left", `${next}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      root.style.removeProperty("--mail-label-pane-left");
    };
  }, [open]);
  const [accountsPaletteOpen, setAccountsPaletteOpen] = useState(false);
  const accountOpener = useRef<HTMLElement | null>(null);
  const handledAccountRequest = useRef(0);
  const openAccountsPalette = useCallback(() => {
    const focused = document.activeElement;
    accountOpener.current = focused instanceof HTMLElement ? focused : null;
    setAccountsPaletteOpen(true);
  }, []);
  useEffect(() => {
    setAccountsPaletteOpen(false);
    setLabelToDelete(null);
    setDeleteError("");
  }, [accountEmail]);
  useEffect(() => {
    if (
      !canSwitchAccount ||
      accountOpenRequest <= handledAccountRequest.current
    )
      return;
    handledAccountRequest.current = accountOpenRequest;
    openAccountsPalette();
  }, [accountOpenRequest, canSwitchAccount, openAccountsPalette]);
  const [showAllUserLabels, setShowAllUserLabels] = useState(false);
  const [showAllAutoLabels, setShowAllAutoLabels] = useState(false);
  const [autoLabelSettingsOpen, setAutoLabelSettingsOpen] = useState(false);
  const [autoLabelError, setAutoLabelError] = useState("");
  const selectedAccount = accounts.find(
    (account) =>
      account.accountEmail.toLocaleLowerCase() ===
      (accountEmail ?? "").toLocaleLowerCase(),
  );
  const needsReconnect = selectedAccount?.status === "needs_reauth";
  const autoLabelSettingsQuery = useActionQuery(
    "get-mail-auto-label-settings",
    { accountEmail: accountEmail ?? "" },
    {
      enabled:
        open &&
        Boolean(accountEmail) &&
        selectedAccount?.status === "connected",
      queryKeyScope: ["mail-auto-label-settings", accountEmail ?? ""],
    },
  );
  const autoLabelSettings = autoLabelSettingsQuery.data as
    | MailAutoLabelSettings
    | undefined;
  const userLabels = useMemo(
    () =>
      labels
        .filter(
          (label) =>
            label.type === "user" &&
            label.id !== "important" &&
            label.id !== "other" &&
            label.name.trim(),
        )
        .sort(compareLabelNames),
    [labels],
  );
  const nestedPrefixes = useMemo(() => {
    const prefixes = new Set<string>();
    for (const label of userLabels) {
      const separator = label.name.indexOf("/");
      if (separator > 0) prefixes.add(label.name.slice(0, separator));
    }
    return prefixes;
  }, [userLabels]);
  // Each folder row whose id is in this map gets a "G then X" chip. Rows outside the map, such as
  // Scheduled and user labels, get no chip.
  const FOLDER_SHORTCUT_KEYS: Record<string, string> = {
    // Inbox uses a lowercase i. The other folder chips use upper case.
    inbox: "i",
    important: "I",
    other: "O",
    starred: "S",
    drafts: "D",
    sent: "T",
    done: "E",
    reminders: "H",
    snoozed: "B",
    snippets: ";",
    muted: "M",
    spam: "!",
    trash: "#",
    all: "A",
  };
  const folderRows: Array<{
    id: string;
    title: string;
    query: string;
  }> = [
    {
      id: "inbox",
      title: t("mail.workspace.folderInbox"),
      query: "",
    },
    {
      id: "starred",
      title: t("mail.workspace.folderStarred"),
      query: "is:starred",
    },
    {
      id: "drafts",
      title: t("mail.workspace.draftsTitle"),
      query: "",
    },
    {
      id: "sent",
      title: t("mail.workspace.folderSent"),
      query: "in:sent",
    },
    {
      id: "done",
      title: t("mail.workspace.folderDone"),
      query: "-in:inbox",
    },
    {
      id: "auto-archived",
      title: t("mail.workspace.folderAutoArchived"),
      query: gmailLabelQuery(AUTO_ARCHIVED_LABEL_NAME),
    },
    {
      id: "scheduled",
      title: t("mail.workspace.folderScheduled"),
      query: "in:scheduled",
    },
    {
      id: "reminders",
      title: t("mail.workspace.folderReminders"),
      query: "label:REMINDERS",
    },
    ...(referenceDrawer
      ? []
      : [
          {
            id: "snoozed",
            title: t("mail.workspace.folderSnoozed"),
            query: "",
          },
          {
            id: "snippets",
            title: t("mail.workspace.folderSnippets"),
            query: "label:SNIPPETS",
          },
        ]),
    // only once a conversation has been muted in this browser.
    ...(referenceDrawer || hasUsedMute
      ? [
          {
            id: "muted",
            title: t("mail.workspace.folderMuted"),
            query: "is:muted",
          },
        ]
      : []),
    {
      id: "spam",
      title: t("mail.workspace.folderSpam"),
      query: "in:spam",
    },
    {
      id: "trash",
      title: t("mail.workspace.folderTrash"),
      query: "in:trash",
    },
    {
      id: MAIL_INBOX_CATEGORIES[0].folderId,
      title: t("mail.categories.title"),
      query: MAIL_INBOX_CATEGORIES[0].query,
    },
  ];
  const folderRowIcons: Record<string, typeof IconInbox> = {
    inbox: IconInbox,
    [MAIL_INBOX_CATEGORIES[0].folderId]: IconFolder,
    starred: IconStar,
    drafts: IconNotes,
    sent: IconNavigation,
    done: IconSquareRoundedCheck,
    "auto-archived": IconFolderOpen,
    scheduled: IconCalendarDue,
    reminders: IconClockHour3,
    muted: IconBellOff,
    spam: IconMailX,
    trash: IconTrash,
  };
  const showCalendarSubRow = Boolean(
    referenceDrawer && calendarEnabled && onNavigateCalendar,
  );
  const subRowCount = referenceDrawer ? 1 + Number(showCalendarSubRow) : 0;
  const currentAutoLabelSettings =
    autoLabelSettings?.accountEmail.toLowerCase() ===
    (accountEmail ?? "").toLowerCase()
      ? autoLabelSettings
      : undefined;
  const visibleAutoLabels = currentAutoLabelSettings?.canDisplayAutoLabels
    ? currentAutoLabelSettings.labels
    : [];
  const hasMoreUserLabels = !showAllUserLabels && userLabels.length >= 110;
  const hasMoreAutoLabels =
    !showAllAutoLabels && visibleAutoLabels.length >= 110;
  const displayedUserLabels = hasMoreUserLabels
    ? userLabels.slice(0, 100)
    : userLabels;
  const displayedAutoLabels = hasMoreAutoLabels
    ? visibleAutoLabels.slice(0, 100)
    : visibleAutoLabels;
  const autoRowCount = visibleAutoLabels.length
    ? 1 + displayedAutoLabels.length + Number(hasMoreAutoLabels)
    : 0;
  const userRowCount = displayedUserLabels.length + Number(hasMoreUserLabels);
  const folderRowCount = folderRows.length + subRowCount + autoRowCount;
  const labelSettingsStart =
    Number(!referenceDrawer) +
    folderRowCount +
    (labelsError || needsReconnect || labelsLoading ? 0 : userRowCount);
  const canCreateLabel = Boolean(onOpenLabelSettings && canCreateLabels);
  const rowCount = onOpenLabelSettings
    ? labelSettingsStart + 1 + Number(canCreateLabel)
    : 1 + folderRowCount + userRowCount;

  const focusRow = (index: number) => {
    const rows = Array.from(
      contentRef.current?.querySelectorAll<HTMLElement>(
        "[data-mail-label-row]",
      ) ?? [],
    );
    if (!rows.length) return;
    const nextIndex = Math.max(0, Math.min(index, rows.length - 1));
    rows[nextIndex]?.focus({ preventScroll: true });
    rows[nextIndex]?.scrollIntoView({ block: "nearest" });
  };

  useEffect(() => {
    if (!docked || embedded || !open || !focusOnOpen) return;
    const frame = requestAnimationFrame(() =>
      focusRow(rememberedFolderRowIndex()),
    );
    return () => cancelAnimationFrame(frame);
  }, [docked, embedded, open, focusOnOpen]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (event.key === "Tab") {
      if (!embedded || event.defaultPrevented) return;

      const rows = Array.from(
        event.currentTarget.querySelectorAll<HTMLElement>(
          "[data-mail-label-row]:not(:disabled)",
        ),
      );
      const index = target ? rows.indexOf(target) : -1;
      const nextRow = rows[index + (event.shiftKey ? -1 : 1)];
      if (index < 0 || !nextRow) return;
      event.preventDefault();
      nextRow.focus();
      return;
    }
    const currentIndex = Number(
      target?.closest<HTMLElement>("[data-mail-label-row]")?.dataset.rowIndex ??
        0,
    );
    const pageStep = () => {
      const rowHeight =
        target
          ?.closest<HTMLElement>("[data-mail-label-row]")
          ?.getBoundingClientRect().height || 36;
      const viewportHeight =
        navScrollRef.current?.clientHeight || window.innerHeight;
      return Math.max(1, Math.floor(viewportHeight / rowHeight) - 1);
    };
    const key = event.key.toLowerCase();
    const primaryHeld = navigator.platform.includes("Mac")
      ? event.metaKey && !event.ctrlKey
      : event.ctrlKey && !event.metaKey;

    if (event.key === "Escape") {
      event.preventDefault();
      if (docked && onDismissDocked) onDismissDocked();
      else onOpenChange(false);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      const primary = navigator.platform.includes("Mac")
        ? event.metaKey && !event.ctrlKey
        : event.ctrlKey && !event.metaKey;
      if (primary && !event.altKey && !event.shiftKey) {
        onOpenChange(false);
      } else if (currentIndex === 0 && canSwitchAccount) {
        openAccountsPalette();
      } else {
        onOpenChange(false);
      }
      return;
    }
    if (
      event.key === "Home" ||
      (primaryHeld && event.key === "ArrowUp") ||
      (event.shiftKey && key === "k")
    ) {
      event.preventDefault();
      focusRow(0);
      return;
    }
    if (
      event.key === "End" ||
      (primaryHeld && event.key === "ArrowDown") ||
      (event.shiftKey && key === "j")
    ) {
      event.preventDefault();
      focusRow(rowCount - 1);
      return;
    }
    if (
      event.key === "ArrowUp" ||
      key === "k" ||
      key === "p" ||
      (event.ctrlKey && event.altKey && key === "k") ||
      (event.ctrlKey && event.altKey && key === "p")
    ) {
      event.preventDefault();
      focusRow(currentIndex - 1);
      return;
    }
    if (
      event.key === "ArrowDown" ||
      key === "j" ||
      key === "n" ||
      (event.ctrlKey && event.altKey && key === "j") ||
      (event.ctrlKey && event.altKey && key === "n")
    ) {
      event.preventDefault();
      focusRow(currentIndex + 1);
      return;
    }
    if (event.key === "PageUp" || (event.key === " " && event.shiftKey)) {
      event.preventDefault();
      focusRow(currentIndex - pageStep());
      return;
    }
    if (event.key === "PageDown" || event.key === " ") {
      event.preventDefault();
      focusRow(currentIndex + pageStep());
      return;
    }
    if (event.key === "Enter" && currentIndex === 0 && canSwitchAccount) {
      event.preventDefault();
      openAccountsPalette();
    }
  };

  const currentAccountEmail = selectedAccount?.accountEmail ?? accountEmail;
  const connectionCheckFailed =
    accountsError && !accountEmail && !isDemoAccount && !canSwitchAccount;
  const noSelectionLabel = isDemoAccount
    ? t("mail.workspace.sampleInbox")
    : connectionCheckFailed
      ? t("mail.workspace.gmailConnectionCheckFailed")
      : accountsLoading
        ? t("mail.workspace.checkingGmailConnection")
        : canSwitchAccount
          ? t("mail.inbox.chooseGmailAccount")
          : t("mail.workspace.gmailNotConnected");
  const accountButtonContent = (
    <>
      <span
        aria-hidden="true"
        className="mail-label-account-avatar"
        style={
          currentAccountEmail
            ? {
                backgroundColor: accountColorFor(
                  currentAccountEmail,
                  accountColors,
                ),
              }
            : undefined
        }
      >
        <MailAccountAvatar
          email={currentAccountEmail}
          imageUrl={
            accounts.find(
              (account) =>
                account.accountEmail.toLowerCase() ===
                currentAccountEmail?.toLowerCase(),
            )?.avatarUrl
          }
        />
      </span>
      <span
        className="mail-label-account-email"
        title={currentAccountEmail ?? undefined}
      >
        {currentAccountEmail ?? noSelectionLabel}
      </span>
      {currentAccountEmail && !isDemoAccount ? (
        <IconChevronRight aria-hidden="true" className="size-3.5 shrink-0" />
      ) : null}
    </>
  );
  const shortcutPosition = new Map<string, number>();
  for (const account of accounts) {
    if (account.status !== "connected" && account.status !== "needs_reauth")
      continue;
    shortcutPosition.set(
      account.accountEmail.toLowerCase(),
      shortcutPosition.size,
    );
  }
  const accountButton = (
    <button
      aria-label={
        currentAccountEmail
          ? `${t("mail.workspace.switchAccount")}: ${currentAccountEmail}`
          : canSwitchAccount
            ? t("mail.inbox.chooseGmailAccount")
            : noSelectionLabel
      }
      aria-haspopup={canSwitchAccount ? "dialog" : undefined}
      aria-expanded={canSwitchAccount ? accountsPaletteOpen : undefined}
      className="mail-label-account"
      data-mail-label-row
      data-row-index="0"
      disabled={isDemoAccount}
      onClick={
        accountsLoading || isDemoAccount
          ? undefined
          : canSwitchAccount
            ? openAccountsPalette
            : currentAccountEmail
              ? undefined
              : connectionCheckFailed
                ? onRetryAccounts
                : onConnect
      }
      type="button"
    >
      {accountButtonContent}
    </button>
  );

  const accountsDialog = (
    <Dialog open={accountsPaletteOpen} onOpenChange={setAccountsPaletteOpen}>
      {/*
       * This header opens an Accounts palette rather than a dropdown: a command list titled
       * Accounts with the account rows and an Add Account action.
       */}
      <DialogContent
        aria-label={t("mail.accounts.paletteTitle")}
        className="mail-label-account-popover w-[min(420px,calc(100vw-16px))] gap-0 border-0 p-0"
        hideClose
        onCloseAutoFocus={(event) => {
          const target = accountOpener.current;
          accountOpener.current = null;
          if (!target?.isConnected) return;
          event.preventDefault();
          target.focus({ preventScroll: true });
        }}
      >
        <Command
          loop
          className="mail-command-root"
          tabIndex={0}
          ref={(node) => node?.focus()}
        >
          <div className="mail-command-content">
            <PaletteCommandHeader
              icon={IconUserSquareRounded}
              title={t("mail.accounts.paletteTitle")}
            />
            <PaletteResultList>
              <CommandList className="mail-command-list">
                {accounts.map((account) => (
                  <CommandItem
                    className="mail-command-result-item mail-palette-result-row"
                    key={account.accountEmail}
                    disabled={
                      account.status !== "connected" &&
                      account.status !== "needs_reauth"
                    }
                    onSelect={() => {
                      onAccountChange(account.accountEmail);
                      setAccountsPaletteOpen(false);
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="mail-label-account-avatar mr-2"
                      style={{
                        backgroundColor: accountColorFor(
                          account.accountEmail,
                          accountColors,
                        ),
                      }}
                    >
                      <MailAccountAvatar
                        email={account.accountEmail}
                        imageUrl={account.avatarUrl}
                      />
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {account.accountEmail}
                    </span>
                    <span className="mail-label-account-meta ml-2 flex items-center gap-1">
                      {account.accountEmail.toLowerCase() ===
                      currentAccountEmail?.toLowerCase() ? (
                        <IconCheck
                          aria-hidden="true"
                          className="mail-label-account-tick size-4"
                        />
                      ) : null}
                      {(shortcutPosition.get(
                        account.accountEmail.toLowerCase(),
                      ) ?? 9) < 9
                        ? [
                            accountShortcutModifier(),
                            String(
                              (shortcutPosition.get(
                                account.accountEmail.toLowerCase(),
                              ) ?? 9) + 1,
                            ),
                          ].map((key) => (
                            <ThreadActionKeycap key={key}>
                              {key}
                            </ThreadActionKeycap>
                          ))
                        : null}
                    </span>
                  </CommandItem>
                ))}
                {onAddAccount ? (
                  <CommandItem
                    className="mail-command-result-item mail-palette-result-row"
                    onSelect={() => {
                      setAccountsPaletteOpen(false);
                      onAddAccount();
                    }}
                  >
                    <IconPlus aria-hidden="true" className="mr-2 size-4" />
                    {t("mail.inbox.addAccount")}
                  </CommandItem>
                ) : null}
                {!open && onOpenFolders ? (
                  <CommandItem
                    className="mail-command-result-item mail-palette-result-row"
                    onSelect={() => {
                      accountOpener.current = null;
                      setAccountsPaletteOpen(false);
                      onOpenFolders();
                    }}
                  >
                    <IconFolder aria-hidden="true" className="mr-2 size-4" />
                    {t("mail.navigation.switchFolders")}
                  </CommandItem>
                ) : null}
                {!open && onOpenAccountSettings ? (
                  <CommandItem
                    className="mail-command-result-item mail-palette-result-row"
                    onSelect={() => {
                      accountOpener.current = null;
                      setAccountsPaletteOpen(false);
                      onOpenAccountSettings();
                    }}
                  >
                    <IconUserSquareRounded
                      aria-hidden="true"
                      className="mr-2 size-4"
                    />
                    {t("mail.commandLabels.accountSettings")}
                  </CommandItem>
                ) : null}
                {!open && onOpenSettings ? (
                  <CommandItem
                    className="mail-command-result-item mail-palette-result-row"
                    onSelect={() => {
                      accountOpener.current = null;
                      setAccountsPaletteOpen(false);
                      onOpenSettings();
                    }}
                  >
                    <IconSettings aria-hidden="true" className="mr-2 size-4" />
                    {t("mail.context.settings")}
                  </CommandItem>
                ) : null}
              </CommandList>
            </PaletteResultList>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );

  const navigation = (
    <>
      {referenceDrawer ? (
        <div className="mail-label-ref-header">
          <button
            type="button"
            className="mail-label-ref-close"
            aria-label={t("mail.navigation.close")}
            onClick={() => onOpenChange(false)}
          >
            <IconX aria-hidden="true" />
          </button>
          <span className="mail-label-ref-brand">
            <span className="mail-label-ref-brand-icon" aria-hidden="true">
              <IconMailFilled />
            </span>
            <span>{t("mail.navigation.appMail")}</span>
          </span>
        </div>
      ) : (
        <div className="mail-label-account-wrap">{accountButton}</div>
      )}

      <nav
        aria-label={t("mail.navigation.main")}
        className="mail-label-scroll"
        onScroll={(event) => {
          folderScrollTopRef.current = event.currentTarget.scrollTop;
        }}
        ref={navScrollRef}
      >
        {!referenceDrawer &&
        (onOpenSearch ||
          onNavigateMail ||
          (calendarEnabled && onNavigateCalendar)) ? (
          <div className="mail-phone-drawer-nav" data-phone-drawer-nav-group="">
            <div className="mail-label-group">
              {onNavigateMail ? (
                <button
                  type="button"
                  className="mail-label-row"
                  aria-current={
                    destination === "mail" && !activeFolder ? "page" : undefined
                  }
                  onClick={() => {
                    onOpenChange(false);
                    onNavigateMail();
                  }}
                >
                  <span className="mail-label-icon">
                    <IconMail aria-hidden="true" />
                  </span>
                  <span className="mail-label-name">
                    {t("mail.navigation.mail")}
                  </span>
                </button>
              ) : null}
              {calendarEnabled && onNavigateCalendar ? (
                <button
                  type="button"
                  className="mail-label-row"
                  aria-current={destination === "calendar" ? "page" : undefined}
                  onClick={() => {
                    onOpenChange(false);
                    onNavigateCalendar();
                  }}
                >
                  <span className="mail-label-icon">
                    <IconCalendar aria-hidden="true" />
                  </span>
                  <span className="mail-label-name">
                    {t("mail.navigation.calendar")}
                  </span>
                </button>
              ) : null}
              {onOpenSearch ? (
                <button
                  type="button"
                  className="mail-label-row"
                  onClick={() => {
                    onOpenChange(false);
                    onOpenSearch();
                  }}
                >
                  <span className="mail-label-icon">
                    <IconSearch aria-hidden="true" />
                  </span>
                  <span className="mail-label-name">
                    {t("mail.navigation.search")}
                  </span>
                </button>
              ) : null}
            </div>
            <div aria-hidden="true" className="mail-label-divider" />
          </div>
        ) : null}
        <div className="mail-label-group">
          {folderRows.map((row, index) => {
            const shortcutKey = FOLDER_SHORTCUT_KEYS[row.id];
            const selectRow = () => {
              if (row.id === "drafts") {
                onSelectDrafts();
                return;
              }
              onSelectFolder(row.id, row.query);
            };
            const FolderIcon = folderRowIcons[row.id];
            const rowIndex =
              index + 1 + (referenceDrawer && index > 0 ? subRowCount : 0);
            const content = (
              <>
                {referenceDrawer && FolderIcon ? (
                  <span className="mail-label-icon">
                    <FolderIcon aria-hidden="true" />
                  </span>
                ) : null}
                <span className="mail-label-name">
                  {row.title}
                  {row.id === "inbox" && splitInboxSeparated ? (
                    <span className="mail-label-sublabel" data-inbox-sublabel>
                      {`${t("mail.inbox.splitImportant")} • ${t("mail.inbox.splitOther")}`}
                    </span>
                  ) : null}
                </span>
                {row.id === "inbox" && inboxTotal ? (
                  <span className="mail-label-count" data-inbox-count>
                    {inboxTotal}
                  </span>
                ) : null}
                {shortcutKey ? (
                  <span className="mail-label-shortcut" aria-hidden="true">
                    <span
                      className="mail-label-shortcut-key"
                      data-folder-keycap
                    >
                      G
                    </span>{" "}
                    <span
                      className="mail-label-shortcut-key mail-label-shortcut-key-divider"
                      data-folder-keycap
                    >
                      {t("mail.keyboardHelp.goMenuThen")}
                    </span>{" "}
                    <span
                      className="mail-label-shortcut-key"
                      data-folder-keycap
                    >
                      {shortcutKey}
                    </span>
                  </span>
                ) : null}
              </>
            );
            const categoryEntry = row.id === MAIL_INBOX_CATEGORIES[0].folderId;
            const isCurrent =
              activeFolder === row.id ||
              (categoryEntry && Boolean(inboxCategoryForFolder(activeFolder)));
            const rowElement =
              !shortcutKey && !categoryEntry ? (
                <div
                  aria-current={isCurrent ? "page" : undefined}
                  className="mail-label-row"
                  data-mail-label-row
                  data-row-index={rowIndex}
                  onClick={selectRow}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      selectRow();
                    }
                  }}
                  tabIndex={0}
                >
                  {content}
                </div>
              ) : (
                <button
                  aria-current={isCurrent ? "page" : undefined}
                  className="mail-label-row"
                  data-mail-label-row
                  data-row-index={rowIndex}
                  onClick={selectRow}
                  type="button"
                >
                  {content}
                </button>
              );
            if (row.id !== "inbox" || !referenceDrawer) {
              return <Fragment key={row.id}>{rowElement}</Fragment>;
            }
            return (
              <Fragment key={row.id}>
                {rowElement}
                <div className="mail-label-subrows">
                  <button
                    type="button"
                    className="mail-label-row mail-label-subrow"
                    data-mail-label-row
                    data-row-index={index + 2}
                    onClick={() => {
                      onOpenChange(false);
                      onSelectOtherSplit?.();
                    }}
                  >
                    <span className="mail-label-name">
                      {t("mail.inbox.splitOther")}
                    </span>
                    {otherTotal ? (
                      <span className="mail-label-count">{otherTotal}</span>
                    ) : null}
                  </button>
                  {showCalendarSubRow ? (
                    <button
                      type="button"
                      className="mail-label-row mail-label-subrow"
                      aria-current={
                        destination === "calendar" ? "page" : undefined
                      }
                      data-mail-label-row
                      data-row-index={index + 3}
                      onClick={() => {
                        onOpenChange(false);
                        onNavigateCalendar?.();
                      }}
                    >
                      <span className="mail-label-name">
                        {t("mail.navigation.calendar")}
                      </span>
                    </button>
                  ) : null}
                </div>
                <div aria-hidden="true" className="mail-label-divider" />
              </Fragment>
            );
          })}
        </div>

        <div aria-hidden="true" className="mail-label-divider" />

        {autoLabelSettingsQuery.isError && !autoLabelSettings ? (
          <p className="mail-label-state text-destructive" role="alert">
            {actionErrorMessage(autoLabelSettingsQuery.error) ??
              t("mail.workspace.splitEditor.autoLabelsLoadFailed")}
          </p>
        ) : null}
        {visibleAutoLabels.length ? (
          <div className="mail-label-group">
            <button
              aria-label={t("mail.workspace.splitEditor.autoLabels")}
              disabled={
                !accountEmail || !currentAutoLabelSettings?.canUseAutoLabels
              }
              className={`mail-label-row${
                referenceDrawer ? " mail-label-auto-title" : ""
              }`}
              data-mail-label-row
              data-row-index={1 + folderRows.length + subRowCount}
              onClick={() => {
                if (
                  !accountEmail ||
                  !currentAutoLabelSettings?.canUseAutoLabels
                ) {
                  return;
                }
                setAutoLabelError("");
                onOpenChange(false);
                setAutoLabelSettingsOpen(true);
              }}
              type="button"
            >
              <span className="mail-label-icon">
                <IconTag aria-hidden="true" />
              </span>
              <span className="mail-label-name">
                {t("mail.workspace.splitEditor.autoLabels")}
              </span>
            </button>
            {displayedAutoLabels.map((entry, index) => (
              <div
                aria-current={
                  entry.providerId &&
                  activeFolder === `label:${entry.providerId}`
                    ? "page"
                    : undefined
                }
                className="mail-label-row mail-label-user"
                data-mail-label-row
                data-row-index={2 + folderRows.length + subRowCount + index}
                key={`${entry.name}-${index}`}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.click();
                  }
                }}
                tabIndex={0}
                onClick={() => {
                  if (labelsLoading) {
                    setAutoLabelError(
                      "Gmail labels are still loading. Try this Auto Label again in a moment.",
                    );
                    return;
                  }
                  if (labelsError) {
                    setAutoLabelError(
                      "Gmail labels could not be loaded. Retry the label list before using this Auto Label.",
                    );
                    return;
                  }
                  const providerLabel = resolveAutoLabelProviderLabel(
                    entry,
                    labels,
                  );
                  if (!providerLabel) {
                    setAutoLabelError(
                      `Auto Label “${entry.name}” is not linked to an available Gmail label. Open Auto Labels settings to link it.`,
                    );
                    return;
                  }
                  setAutoLabelError("");
                  onSelectFolder(
                    `label:${providerLabel.id}`,
                    gmailLabelQuery(providerLabel.name),
                  );
                }}
                title={entry.name}
              >
                <span className="mail-label-icon">
                  <IconTag aria-hidden="true" />
                </span>
                <div className="mail-label-name">{entry.name}</div>
              </div>
            ))}
            {hasMoreAutoLabels ? (
              <button
                className="mail-label-row"
                data-mail-label-row
                data-row-index={
                  2 +
                  folderRows.length +
                  subRowCount +
                  displayedAutoLabels.length
                }
                onClick={() => setShowAllAutoLabels(true)}
                type="button"
              >
                {t("common.loadMore")}
              </button>
            ) : null}
            {autoLabelError ? (
              <p className="mail-label-state text-destructive" role="alert">
                {autoLabelError}
              </p>
            ) : null}
          </div>
        ) : null}
        {labelsError || needsReconnect ? (
          (labelsNeedsReconnect || needsReconnect) && onReconnect ? (
            <button
              className="mail-label-state"
              onClick={onReconnect}
              type="button"
            >
              {t("mail.inbox.reconnectGmail")}
            </button>
          ) : (
            <button
              className="mail-label-state"
              onClick={onRetryLabels}
              type="button"
            >
              {t("mail.compose.gmailActionError")}
            </button>
          )
        ) : labelsLoading ? (
          <div aria-hidden="true" className="mail-label-loading">
            {Array.from({ length: 3 }, (_, index) => (
              <span className="h-2.5 w-24 rounded bg-muted" key={index} />
            ))}
          </div>
        ) : userLabels.length ? (
          <div className="mail-label-group">
            {displayedUserLabels.map((label, index) => {
              const nested = label.name.includes("/");
              const [prefix, ...rest] = label.name.split("/");
              const showPrefix =
                nested && prefix !== undefined && nestedPrefixes.has(prefix);
              const isAutoLabelPrefix =
                showPrefix &&
                /^\[[^\]]+\]$/.test(prefix) &&
                userLabels
                  .filter((item) => item.name.startsWith(`${prefix}/`))
                  .every((item) => isAutoLabelName(item.name));
              return (
                <div key={label.id}>
                  {showPrefix &&
                  index ===
                    userLabels.findIndex((item) =>
                      item.name.startsWith(`${prefix}/`),
                    ) ? (
                    isAutoLabelPrefix ? (
                      <h1 className="mail-label-nested-header">
                        {t("mail.workspace.splitEditor.autoLabels")}
                      </h1>
                    ) : (
                      <div className="mail-label-nested-header">{prefix}</div>
                    )
                  ) : null}
                  <div className="mail-label-user-wrap">
                    <div
                      aria-current={
                        activeFolder === `label:${label.id}`
                          ? "page"
                          : undefined
                      }
                      className={`mail-label-row mail-label-user ${nested ? "is-nested" : ""}`}
                      data-mail-label-row
                      data-row-index={
                        1 +
                        folderRows.length +
                        subRowCount +
                        autoRowCount +
                        index
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          event.currentTarget.click();
                        }
                      }}
                      tabIndex={0}
                      onClick={() =>
                        onSelectFolder(
                          `label:${label.id}`,
                          gmailLabelQuery(label.name),
                        )
                      }
                      title={label.name}
                    >
                      <span className="mail-label-icon">
                        <IconTag aria-hidden="true" />
                      </span>
                      <div className="mail-label-name">
                        {nested ? rest.join("/") : label.name}
                      </div>
                    </div>
                    <button
                      aria-label={t("mail.thread.deleteLabelAria", {
                        name: label.name,
                      })}
                      className="mail-label-delete"
                      onClick={() => {
                        setDeleteError("");
                        setLabelToDelete(label);
                      }}
                      type="button"
                    >
                      <IconTrash aria-hidden="true" size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
            {deleteError ? (
              <p className="mail-label-state" role="alert">
                {deleteError}
              </p>
            ) : null}
            {hasMoreUserLabels ? (
              <button
                className="mail-label-row"
                data-mail-label-row
                data-row-index={
                  1 +
                  folderRows.length +
                  subRowCount +
                  autoRowCount +
                  displayedUserLabels.length
                }
                onClick={() => setShowAllUserLabels(true)}
                type="button"
              >
                {t("common.loadMore")}
              </button>
            ) : null}
          </div>
        ) : null}
        {onOpenLabelSettings ? (
          <div className="mail-label-group">
            <button
              className="mail-label-row"
              data-mail-label-row
              data-row-index={labelSettingsStart}
              type="button"
              onClick={() => onOpenLabelSettings(false)}
            >
              <span className="mail-label-icon">
                <IconTag aria-hidden="true" />
              </span>
              <span className="mail-label-name">
                {t("mail.keyboardHelp.groupLabels")}
              </span>
            </button>
            {canCreateLabel ? (
              <button
                className="mail-label-row"
                data-mail-label-row
                data-row-index={labelSettingsStart + 1}
                type="button"
                onClick={() => onOpenLabelSettings(true)}
              >
                <span className="mail-label-icon">
                  <IconPlus aria-hidden="true" />
                </span>
                <span className="mail-label-name">
                  {t("mail.thread.createLabelTitle")}
                </span>
              </button>
            ) : null}
          </div>
        ) : null}
        {!referenceDrawer && onOpenSettings ? (
          <div
            className="mail-phone-drawer-footer"
            data-rail-hidden={railHidden || undefined}
          >
            <button
              type="button"
              className="mail-label-row mail-phone-drawer-settings"
              onClick={onOpenSettings}
            >
              <span className="mail-label-icon">
                <IconSettings aria-hidden="true" />
              </span>
              <span className="mail-label-name">
                {t("mail.context.settings")}
              </span>
            </button>
          </div>
        ) : null}
      </nav>
      {referenceDrawer ? (
        <div className="mail-label-ref-footer">
          <button type="button" className="mail-label-row">
            <span className="mail-label-icon">
              <IconUserSquareRounded aria-hidden="true" />
            </span>
            <span className="mail-label-name">
              {t("mail.navigation.inviteToMail")}
            </span>
            <span className="mail-label-ref-chevron" aria-hidden="true">
              <IconChevronUp />
            </span>
          </button>
          {onOpenSettings ? (
            <button
              type="button"
              className="mail-label-row"
              onClick={onOpenSettings}
            >
              <span className="mail-label-icon">
                <IconSettings aria-hidden="true" />
              </span>
              <span className="mail-label-name">
                {t("mail.context.settings")}
              </span>
            </button>
          ) : null}
          <button type="button" className="mail-label-row">
            <span className="mail-label-icon">
              <IconHelpSquareRounded aria-hidden="true" />
            </span>
            <span className="mail-label-name">{t("mail.footer.help")}</span>
            <span className="mail-label-ref-chevron" aria-hidden="true">
              <IconChevronUp />
            </span>
          </button>
        </div>
      ) : null}
    </>
  );
  const autoLabelsDialog = (
    <>
      <Dialog
        onOpenChange={setAutoLabelSettingsOpen}
        open={autoLabelSettingsOpen}
      >
        <DialogContent
          aria-describedby={undefined}
          className="max-h-[85dvh] max-w-2xl overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle>
              {t("mail.workspace.splitEditor.autoLabels")}
            </DialogTitle>
          </DialogHeader>
          <MailAutoLabelSettingsEditor
            accountEmail={accountEmail}
            key={accountEmail ?? ""}
            {...(!labelsLoading && !labelsError && labels !== undefined
              ? {
                  providerLabels: labels.map((label) => ({
                    id: label.id,
                    name: label.name,
                    ...(label.type !== undefined ? { type: label.type } : {}),
                  })),
                }
              : {})}
          />
        </DialogContent>
      </Dialog>
      {labelToDelete ? (
        <MailLabelDeleteDialog
          accountEmail={accountEmail}
          label={labelToDelete}
          onClose={() => setLabelToDelete(null)}
          onDeleted={() => {
            if (activeFolder === `label:${labelToDelete.id}`)
              onSelectFolder("inbox", "");
          }}
          onError={setDeleteError}
        />
      ) : null}
    </>
  );
  if (embedded) {
    return (
      <>
        {portalHost
          ? createPortal(
              <div
                ref={contentRef}
                className="mail-native-folder-content"
                onKeyDown={handleKeyDown}
              >
                {navigation}
              </div>,
              portalHost,
            )
          : null}
        {accountsDialog}
        {autoLabelsDialog}
      </>
    );
  }
  if (docked) {
    return (
      <>
        {open ? (
          <aside
            ref={contentRef}
            className="mail-label-pane-docked LeftPane LeftPane-open"
            aria-label={t("mail.navigation.main")}
            onFocusCapture={(event) => rememberFolderRowFocus(event.target)}
            onKeyDown={handleKeyDown}
          >
            {navigation}
          </aside>
        ) : null}
        {accountsDialog}
        {autoLabelsDialog}
      </>
    );
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {swipePreviewRef && !open ? (
        <div
          ref={swipePreviewRef}
          className="mail-label-pane-swipe-preview"
          aria-hidden="true"
          inert
        >
          {navigation}
        </div>
      ) : null}
      <SheetContent
        aria-modal="true"
        className={`mail-label-pane-content${
          referenceDrawer ? " mail-label-pane-reference" : ""
        }`}
        data-reference-drawer={referenceDrawer || undefined}
        data-opened-by-swipe={openedBySwipe || undefined}
        data-opened-by-shortcut={openedByShortcut || undefined}
        style={{ "--mail-label-pane-left": `${railRight}px` } as CSSProperties}
        onCloseAutoFocus={(event) => {
          focusReturn.close(event);
          if (event.defaultPrevented) return;
          const target = restoreFocusRef.current;
          restoreFocusRef.current = null;
          const focusTarget =
            target?.isConnected === true
              ? target
              : document.querySelector<HTMLElement>(
                  '[data-mail-list-pane] .mail-row-shell[data-highlighted="true"] .mail-row-hit',
                );
          if (focusTarget) {
            event.preventDefault();
            focusTarget.focus({ preventScroll: true });
          }
        }}
        onKeyDown={handleKeyDown}
        onOpenAutoFocus={(event) => {
          const content = event.target instanceof Element ? event.target : null;
          const dialogAbove = Array.from(
            document.querySelectorAll<HTMLElement>(
              '[role="dialog"][data-state="open"]',
            ),
          ).some((layer) => layer !== content);
          event.preventDefault();
          if (dialogAbove) return;
          requestAnimationFrame(() => focusRow(rememberedFolderRowIndex()));
        }}
        onFocusCapture={(event) => rememberFolderRowFocus(event.target)}
        ref={focusReturn.ref}
        side="left"
        showClose={false}
        showOverlay
        overlayClassName="mail-label-pane-overlay"
      >
        <SheetTitle className="sr-only">{t("mail.navigation.main")}</SheetTitle>
        {navigation}
      </SheetContent>
      {autoLabelsDialog}
      {accountsDialog}
    </Sheet>
  );
}
