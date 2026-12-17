import { useDelayedLoading } from "@agent-native/core/client/hooks";
import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { openSettingsPage } from "@agent-native/core/client/use-settings-shortcut";
import { LazyChunkErrorBoundary } from "@agent-native/toolkit/app/shared/LazyChunkErrorBoundary";
import { LazyChunkRetryFallback } from "@agent-native/toolkit/app/shared/LazyChunkRetryFallback";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import {
  IconCalendar,
  IconCopy,
  IconMail,
  IconPencil,
  IconSettings,
} from "@tabler/icons-react";
import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import {
  contactProfileHasDetails,
  orderContactLinks,
  type ContactProfileResult,
} from "../../../shared/contact-profile";
import type { MailIdentityAlias } from "../../../shared/mail-identity";
import { useMailIdentityAliases } from "../../hooks/use-mail-identity-aliases";
import { useMailLab } from "../../hooks/use-mail-lab";
// The contact panel reads Gmail for the thread the reader just opened, so it
// must go through the wrapper: the core hooks send no interactive scope, and
// under foreground-only our own gate then refuses every call with 503
// gmail_paused (row 789 contact causes, Steve 16:07 / Audit 16:13).
import {
  actionErrorCode,
  isTerminalActionError,
  useActionQuery,
  useSession,
} from "../../lib/mail-action-hooks";
import {
  CONTACT_RECENT_LIMIT,
  recentFromServerNeeded,
} from "../../lib/mail-local-contact";
import { rateLimitRetryDelayMs } from "../../lib/mail-local-store";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { calendarAppHref } from "./calendar-app-href";
import type { CalendarSurfaceProps } from "./CalendarSurface";
import { formatContactRelativeDate } from "./contact-relative-date";
import {
  ContactAbout,
  ContactAvatar,
  ContactDetailsAccess,
  ContactLinks,
  ContactLocation,
  visibleContactDomain,
} from "./ContactProfileDetails";
import { focusMailSettingsPanel } from "./mail-settings-focus";
import { preloadMailSettingsPanel } from "./mail-settings-prefetch";
import type { MailSyncMessage } from "./mail-sync-status";
import { MailFooterActions } from "./MailFooterActions";
import { MailFooterKeycapRow, MailFooterTooltip } from "./MailFooterTooltip";
import { MailSignOutRow, type MailSignOutControl } from "./MailSignOutRow";
const MailSettingsRegion = lazy(() => {
  void preloadMailSettingsPanel();
  return import("./MailSettingsRegion").then((module) => ({
    default: module.MailSettingsRegion,
  }));
});

export function MailSettingsRegionFallback({
  connection,
  onReconnect,
  onAddAccountsOpenChange,
  signOut,
  t,
  reconnectLabel,
}: {
  connection?: InboxThreadsResult["connection"] | undefined;
  onReconnect: () => void;
  onAddAccountsOpenChange?: ((open: boolean) => void) | undefined;
  signOut?: MailSignOutControl | undefined;
  t: (key: string, options?: Record<string, unknown>) => string;
  reconnectLabel: string;
}) {
  return (
    <div
      aria-busy="true"
      className="min-h-0 flex-1 overflow-auto px-9 pb-5 pt-4"
    >
      {connection?.status === "needs_reauth" ? (
        <div className="mb-4 flex min-h-6 items-center justify-between border-b border-border/50 py-1.5 text-[11px] text-muted-foreground">
          <span className="truncate" title={connection.accountEmail}>
            {connection.accountEmail}
          </span>
          <Button
            variant="ghost"
            type="button"
            onClick={onReconnect}
            className="shrink-0 rounded-sm px-1.5 py-1 text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {reconnectLabel}
          </Button>
        </div>
      ) : null}
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} aria-hidden="true" className="mb-4 space-y-2">
          <span className="block h-3 w-24 rounded-[3px] bg-muted" />
          <span className="block h-2.5 w-36 rounded-[3px] bg-muted" />
          <span className="block h-2.5 w-32 rounded-[3px] bg-muted" />
        </div>
      ))}
      {onAddAccountsOpenChange ? (
        <section className="mb-5 mt-4">
          <h3 className="mb-1 text-[12px] font-bold text-foreground">
            {t("mail.settingsCopy.myAccount" /* i18n-key-ignore */, {
              defaultValue: "My Account",
            })}
          </h3>
          <Button
            className="flex w-full items-center justify-start pb-2 text-left text-xs leading-4 text-muted-foreground hover:text-foreground max-md:min-h-11"
            onClick={() => onAddAccountsOpenChange(true)}
            type="button"
            variant="ghost"
          >
            {t("mail.accounts.title", { defaultValue: "Add Accounts" })}
          </Button>
        </section>
      ) : null}
      {signOut ? <MailSignOutRow t={t} control={signOut} /> : null}
    </div>
  );
}
const CalendarSurface = lazy(() =>
  import("./CalendarSurface").then((module) => ({
    default: module.CalendarSurface,
  })),
);
import { MailHousePart, useMailHouseRoot } from "../../house/mail-house";
import {
  isSelectionRace,
  selectionRaceRetry,
  selectionRaceRetryDelay,
} from "./mail-thread-selection-sync";
import { MailSyncStatus } from "./MailSyncStatus";
import type {
  InboxConnectionAccount,
  InboxThreadItem,
  InboxThreadsResult,
  MailPanel,
} from "./types";

import "./thread-header.css";

const SETTINGS_NOTICE_STORAGE_KEY = "mail.settings-notice-seen";
const SETTINGS_NOTICE_VERSION = "1";
const SERVER_CONTACT_DEBOUNCE_MS = 200;

const CONTACT_SYNCING_RETRY_DELAYS_MS = [1_500, 2_500, 4_000];
const CONTACT_TRANSIENT_RETRY_DELAYS_MS = [1_000, 2_500, 5_000];

export function contactReadRetry(count: number, error: unknown): boolean {
  const code = actionErrorCode(error);
  if (code === "mailbox_syncing") {
    return count < CONTACT_SYNCING_RETRY_DELAYS_MS.length;
  }
  const raceRetry = selectionRaceRetry(count, code);
  if (raceRetry !== undefined) return raceRetry;
  return (
    !isTerminalActionError(error) &&
    count < CONTACT_TRANSIENT_RETRY_DELAYS_MS.length
  );
}

export function contactReadRetryDelay(count: number, error: unknown) {
  const code = actionErrorCode(error);
  if (code === "mailbox_syncing") {
    return CONTACT_SYNCING_RETRY_DELAYS_MS[count] ?? 0;
  }
  if (isSelectionRace(code)) return selectionRaceRetryDelay(count);
  return CONTACT_TRANSIENT_RETRY_DELAYS_MS[count] ?? 0;
}

const PHONE_CONTEXT_PANEL_QUERY = "(max-width: 767px)";

function subscribePhoneContextPanel(onChange: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function")
    return () => {};
  const query = window.matchMedia(PHONE_CONTEXT_PANEL_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function isPhoneContextPanelViewport(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function")
    return false;
  return window.matchMedia(PHONE_CONTEXT_PANEL_QUERY).matches;
}

function useContactPanelVisible(
  asideRef: { current: HTMLElement | null },
  activePanel: MailPanel,
  backgroundOnly: boolean,
): boolean {
  const phone = useSyncExternalStore(
    subscribePhoneContextPanel,
    isPhoneContextPanelViewport,
    () => false,
  );
  const [phoneContactOpen, setPhoneContactOpen] = useState(false);

  useEffect(() => {
    if (!phone || backgroundOnly || activePanel !== "contact") {
      setPhoneContactOpen(false);
      return;
    }
    const workspace = asideRef.current?.closest(".mail-workspace");
    if (!workspace) {
      setPhoneContactOpen(true);
      return;
    }
    const sync = () => {
      setPhoneContactOpen(
        workspace.getAttribute("data-phone-contact") === "open",
      );
    };
    sync();
    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(sync);
    observer.observe(workspace, {
      attributes: true,
      attributeFilter: ["data-phone-contact"],
    });
    return () => observer.disconnect();
  }, [activePanel, asideRef, backgroundOnly, phone]);

  return !phone || phoneContactOpen;
}

function hasPausedCode(error: unknown) {
  return (
    (error as { errorCode?: unknown } | null)?.errorCode === "gmail_paused"
  );
}

export function RightPaneBackdrop() {
  const houseRoot = useMailHouseRoot("inspector");
  return (
    <MailHousePart name="MailInspector">
      <aside
        {...houseRoot}
        aria-hidden="true"
        className="mail-context-panel mail-context-panel-background-only RightPane layout-RightPane"
      />
    </MailHousePart>
  );
}

export function RightContextPanel({
  activePanel,
  addAccountsOpen,
  onAddAccountsOpenChange,
  accountRevealRequest,
  onAccountChange,
  onReconnect,
  onConnect,
  accountChoices,
  selectedAccount,
  connection,
  accountsLoad,
  returnPanel,
  item: selectedItem,
  ownAliases,
  contactFolder,
  contactDraftId,
  contactMessageId,
  backgroundOnly = false,
  onPanelChange,
  onCalendarClick,
  calendarCreateEventAvailable = false,
  composeFocused = false,
  syncStatus,
  calendarPanel,
  onToggleSettings,
  onSearchForSender,
  onNavigate,
  onComposeForSender,
  selectedThreadId,
  composeContact = false,
  openThreadId,
  localRelated,
  selectionReady = false,
  onOpenRelatedMessage,
  splitSettingsContent,
  splitSettingsDirty,
  splitSettingsSaving,
  onShowShortcuts,
  signOut,
}: {
  onShowShortcuts?: (() => void) | undefined;
  splitSettingsContent?: ReactNode | undefined;
  splitSettingsDirty?: boolean | undefined;
  splitSettingsSaving?: boolean | undefined;
  signOut?: MailSignOutControl | undefined;
  activePanel: MailPanel;
  addAccountsOpen?: boolean | undefined;
  onAddAccountsOpenChange?: ((open: boolean) => void) | undefined;
  accountRevealRequest?: number | undefined;
  returnPanel: MailPanel;
  item: InboxThreadItem | null;
  ownAliases?: readonly MailIdentityAlias[] | undefined;
  contactFolder?: "spam" | "trash" | undefined;
  contactDraftId?: string | null | undefined;
  contactMessageId?: string | null | undefined;
  backgroundOnly?: boolean | undefined;
  connection?: InboxThreadsResult["connection"] | undefined;
  accountsLoad?: {
    isPending: boolean;
    isError: boolean;
    onRetry: () => void;
  };
  selectedAccount: string;
  accountChoices?: InboxConnectionAccount[] | undefined;
  onPanelChange: (panel: MailPanel) => void;
  onCalendarClick?: (() => void) | undefined;
  /** Whether the calendar create-event command is actually available. An
   * unavailable command must not advertise its shortcut in the legend. */
  calendarCreateEventAvailable?: boolean | undefined;
  /**
   * True while keyboard focus is inside the composer, where the command-palette form of the
   * calendar shortcuts is shown.
   */
  composeFocused?: boolean | undefined;
  syncStatus?:
    | { message: MailSyncMessage | null; leaving: boolean }
    | undefined;
  calendarPanel?: CalendarSurfaceProps | undefined;
  onToggleSettings: () => void;
  onConnect: () => void;
  onReconnect: () => void;
  onAccountChange: (email: string) => void;
  onSearchForSender: (query: string) => void;
  onComposeForSender: (email: string) => void;
  onOpenRelatedMessage?:
    | ((threadId: string, item?: InboxThreadItem) => void)
    | undefined;
  selectedThreadId: string | null;
  /** The card is a new message's To recipient: it has no thread to read. */
  composeContact?: boolean | undefined;
  openThreadId?: string | null | undefined;
  localRelated?:
    | {
        selectedThreadId: string;
        contact: { email: string; name: string };
        items: InboxThreadItem[];
      }
    | null
    | undefined;
  selectionReady?: boolean | undefined;
  onNavigate: (destination: "mail" | "calendar") => void;
  showBackArea?: boolean | undefined;
  onBack?: (() => void) | undefined;
}) {
  const calendarLab = useMailLab("calendar");
  const t = useT();
  const settingsLabelId = useId();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const [showSettingsNotice, setShowSettingsNotice] = useState(false);
  const [copyFailedThreadId, setCopyFailedThreadId] = useState<string | null>(
    null,
  );
  const copyContactText = (text: string, threadId: string) => {
    void writeClipboardText(text).then((copied) =>
      setCopyFailedThreadId((failedThreadId) =>
        copied
          ? failedThreadId === threadId
            ? null
            : failedThreadId
          : threadId,
      ),
    );
  };
  const [settingsScrollRemaining, setSettingsScrollRemaining] = useState(false);
  useEffect(() => {
    if (backgroundOnly) return;
    try {
      const storage = window.localStorage;
      const seen =
        storage.getItem(SETTINGS_NOTICE_STORAGE_KEY) ===
        SETTINGS_NOTICE_VERSION;
      setShowSettingsNotice(!seen && activePanel !== "settings");
      if (!seen && activePanel === "settings") {
        storage.setItem(SETTINGS_NOTICE_STORAGE_KEY, SETTINGS_NOTICE_VERSION);
      }
    } catch {
      setShowSettingsNotice(false);
    }
  }, [activePanel, backgroundOnly]);
  const asideRef = useRef<HTMLElement | null>(null);
  const contactPanelVisible = useContactPanelVisible(
    asideRef,
    activePanel,
    backgroundOnly,
  );
  useEffect(() => {
    if (activePanel !== "settings" || backgroundOnly) return;
    focusMailSettingsPanel(asideRef.current);
  }, [activePanel, backgroundOnly]);
  const { session } = useSession();
  const isSampleContact = selectedItem?.labels.includes("SAMPLE_ONLY") ?? false;
  const local =
    selectionReady &&
    !isSampleContact &&
    localRelated?.selectedThreadId === selectedThreadId
      ? localRelated
      : null;
  const contactReadEnabled = Boolean(
    contactPanelVisible &&
    selectedThreadId &&
    selectionReady &&
    !isSampleContact &&
    !backgroundOnly,
  );
  const storedAliases = ownAliases?.length ? ownAliases : undefined;
  const aliasQuery = useMailIdentityAliases({
    accountEmail: selectedAccount,
    immediate: true,
    enabled:
      activePanel === "contact" &&
      contactReadEnabled &&
      selectionReady &&
      !isSampleContact &&
      !storedAliases &&
      Boolean(selectedAccount && session?.email && selectedItem?.fromEmail),
  });
  const effectiveAliases =
    storedAliases ?? aliasQuery.data?.aliases ?? undefined;
  const aliasErrorStatus = (aliasQuery.error as { status?: number } | null)
    ?.status;
  const aliasAccessDenied =
    !storedAliases &&
    aliasQuery.isError &&
    (aliasErrorStatus === 401 || aliasErrorStatus === 403);
  const aliasesReady = Boolean(
    storedAliases || aliasQuery.isSuccess || aliasQuery.isError,
  );
  const threadRecentQuery = useActionQuery<{
    items: InboxThreadItem[];
    contact?: { email: string; name: string };
  }>(
    "get-contact-recent-threads",
    {
      accountEmail: selectedAccount,
      threadId: selectedThreadId ?? "",
      contactEmail: selectedItem?.fromEmail ?? "",
      ownAliases: effectiveAliases,
      folder: contactFolder,
      messageId: contactMessageId ?? undefined,
    },
    {
      method: "POST",
      enabled:
        activePanel === "contact" &&
        contactReadEnabled &&
        recentFromServerNeeded(local) &&
        aliasesReady &&
        Boolean(selectedAccount && session?.email && selectedItem?.fromEmail),
      staleTime: 60_000,
      retry: contactReadRetry,
      retryDelay: contactReadRetryDelay,
      queryKeyScope: [session?.email ?? ""],
    },
  );
  const contact = aliasAccessDenied
    ? undefined
    : (local?.contact ?? threadRecentQuery.data?.contact);
  const item =
    selectedItem && contact && !isSampleContact
      ? { ...selectedItem, from: contact.name, fromEmail: contact.email }
      : selectedItem;
  const composeEmail = composeContact ? (item?.fromEmail ?? "") : "";
  const [settledComposeEmail, setSettledComposeEmail] = useState("");
  useEffect(() => {
    setSettledComposeEmail("");
    if (!composeEmail || backgroundOnly) return;
    const timer = window.setTimeout(
      () => setSettledComposeEmail(composeEmail),
      SERVER_CONTACT_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [composeEmail, backgroundOnly]);
  const composeReadEnabled =
    composeContact &&
    Boolean(composeEmail) &&
    settledComposeEmail === composeEmail;
  const draftRecentQuery = useActionQuery<{ items: InboxThreadItem[] }>(
    "get-draft-contact-recent-threads",
    {
      accountEmail: selectedAccount,
      draftId: contactDraftId ?? "",
      contactEmail: composeEmail,
    },
    {
      uiOnly: true,
      method: "POST",
      enabled:
        activePanel === "contact" &&
        contactPanelVisible &&
        !backgroundOnly &&
        !isSampleContact &&
        Boolean(
          contactDraftId && composeEmail && selectedAccount && session?.email,
        ),
      staleTime: 60_000,
      retry: contactReadRetry,
      retryDelay: contactReadRetryDelay,
      queryKeyScope: [session?.email ?? ""],
    },
  );
  const recentQuery = contactDraftId ? draftRecentQuery : threadRecentQuery;
  const profileWanted =
    contactPanelVisible &&
    activePanel === "contact" &&
    !isSampleContact &&
    Boolean(selectedAccount && session?.email && item?.fromEmail) &&
    (composeContact ? Boolean(composeEmail) : contactReadEnabled);
  const profileQuery = useActionQuery<ContactProfileResult>(
    "get-contact-profile",
    {
      accountEmail: selectedAccount,
      ...(composeContact ? {} : { threadId: selectedThreadId ?? "" }),
      contactEmail: item?.fromEmail ?? "",
    },
    {
      method: "POST",
      enabled:
        profileWanted &&
        (composeReadEnabled || (!composeContact && aliasesReady)),
      staleTime: 5 * 60_000,
      retry: contactReadRetry,
      retryDelay: contactReadRetryDelay,
      queryKeyScope: [session?.email ?? ""],
    },
  );
  // A sync event refetches these reads as background work, and a paused mailbox
  // answers a background read with 503. The person is looking at this panel, so
  // retry once as their own foreground read (refetch is claimed foreground).
  const pausedRetryKeys = useRef(new Set<string>());
  const refetchRecent = recentQuery.refetch;
  const refetchProfileOnPause = profileQuery.refetch;
  const recentPaused = hasPausedCode(recentQuery.error);
  const profilePaused = hasPausedCode(profileQuery.error);
  const pausedRetryScope = `${selectedAccount}|${selectedThreadId ?? contactDraftId ?? ""}|${item?.fromEmail ?? ""}`;
  useEffect(() => {
    if (!contactReadEnabled && !composeReadEnabled) return;
    if (recentPaused && !pausedRetryKeys.current.has(`r|${pausedRetryScope}`)) {
      pausedRetryKeys.current.add(`r|${pausedRetryScope}`);
      void refetchRecent();
    }
    if (
      profilePaused &&
      !pausedRetryKeys.current.has(`p|${pausedRetryScope}`)
    ) {
      pausedRetryKeys.current.add(`p|${pausedRetryScope}`);
      void refetchProfileOnPause();
    }
  }, [
    contactReadEnabled,
    composeReadEnabled,
    recentPaused,
    profilePaused,
    pausedRetryScope,
    refetchRecent,
    refetchProfileOnPause,
  ]);
  const recentRetryMs = rateLimitRetryDelayMs(recentQuery.error);
  const profileRetryMs = rateLimitRetryDelayMs(profileQuery.error);
  const recentSelectionRace = isSelectionRace(
    actionErrorCode(recentQuery.error),
  );
  const profileSelectionRace = isSelectionRace(
    actionErrorCode(profileQuery.error),
  );
  useEffect(() => {
    if (recentRetryMs === null) return;
    const timer = window.setTimeout(() => void refetchRecent(), recentRetryMs);
    return () => window.clearTimeout(timer);
  }, [recentQuery.error, recentRetryMs, refetchRecent]);
  useEffect(() => {
    if (profileRetryMs === null) return;
    const timer = window.setTimeout(
      () => void refetchProfileOnPause(),
      profileRetryMs,
    );
    return () => window.clearTimeout(timer);
  }, [profileQuery.error, profileRetryMs, refetchProfileOnPause]);
  const profileResult = !aliasAccessDenied ? profileQuery.data : undefined;
  const profileScopeRequired = profileResult?.status === "scope_required";
  const refetchProfile = profileQuery.refetch;
  // The desktop app runs the Google grant in a popup that closes without
  // reloading this window, so nothing else would clear scope_required.
  useEffect(() => {
    if (!(contactReadEnabled || composeReadEnabled) || !profileScopeRequired)
      return;
    const onReturn = () => void refetchProfile();
    window.addEventListener("focus", onReturn);
    return () => window.removeEventListener("focus", onReturn);
  }, [
    contactReadEnabled,
    composeReadEnabled,
    profileScopeRequired,
    refetchProfile,
  ]);
  const profile =
    profileResult?.status === "found" ? profileResult.profile : undefined;
  const hasProfileDetails = !!profile && contactProfileHasDetails(profile);
  const canEditProfile = Boolean(
    item?.fromEmail &&
    session?.email &&
    item.fromEmail.trim().toLowerCase() === session.email.trim().toLowerCase(),
  );
  const contactDomain = visibleContactDomain(item?.fromEmail);
  const showAvatar = isSampleContact || canEditProfile || hasProfileDetails;
  // The identity block and About text mount when the profile resolves; the
  // recent list waits so it never sits above content that arrives later.
  const profileHolding =
    profileWanted && !aliasAccessDenied && profileQuery.isLoading;
  const showProfileSkeleton = useDelayedLoading(profileHolding, {
    scopeKey: pausedRetryScope,
  });
  const recentItems = (recentQuery.data?.items ?? local?.items ?? [])
    .filter(
      (recent) =>
        recent.threadId !== selectedThreadId &&
        recent.threadId !== openThreadId,
    )
    .slice(0, CONTACT_RECENT_LIMIT);

  const houseRoot = useMailHouseRoot("inspector");
  if (backgroundOnly) return <RightPaneBackdrop />;

  const panel = (
    <aside
      {...houseRoot}
      ref={asideRef}
      data-mail-context-panel={activePanel}
      tabIndex={-1}
      className={`mail-context-panel RightPane layout-RightPane flex shrink-0 flex-col border-l border-border/70 bg-background ${
        activePanel === "contact"
          ? "w-[25.845vw] min-w-[260px] max-w-[403.039px] lg:flex"
          : activePanel === "calendar"
            ? "w-[352px] max-w-[34vw] lg:flex"
            : "w-[403px] max-w-[34vw] lg:flex"
      }`}
    >
      {activePanel !== "calendar" ? (
        <div
          className={`mail-context-header flex ${
            activePanel === "contact" ? "h-[80px]" : "h-[78px]"
          } shrink-0 items-center justify-between ${activePanel === "contact" ? "px-[30px] max-[1200px]:px-5" : "border-b border-border/60 px-9"}`}
        >
          <div className="group relative flex min-w-0 items-center">
            {activePanel === "contact" && item ? (
              <Button
                variant="ghost"
                type="button"
                onClick={() => onSearchForSender(item.from)}
                className="h-auto min-w-0 max-w-full truncate !rounded-none !border-none !p-0 text-left text-[17px] font-normal leading-6 text-[color:var(--mail-contact-name-foreground)] hover:bg-transparent hover:text-[color:var(--mail-contact-name-foreground)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {item.from}
              </Button>
            ) : activePanel !== "contact" ? (
              <h2
                data-mail-settings-focus={
                  activePanel === "settings" ? "" : undefined
                }
                tabIndex={activePanel === "settings" ? -1 : undefined}
                className="w-[330px] max-w-full min-w-0 truncate text-[13px] font-medium text-[color:var(--mail-settings-heading-foreground)]"
              >
                {t("mail.context.settings")}
              </h2>
            ) : null}
            {activePanel === "contact" && item?.from ? (
              <Button
                variant="ghost"
                type="button"
                aria-label={t("common.copy")}
                title={t("common.copy")}
                onClick={() => copyContactText(item.from, item.threadId)}
                className="mail-context-copy absolute left-full z-10 ml-1 inline-flex size-7 items-center justify-center rounded-sm bg-background text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <IconCopy aria-hidden="true" className="size-3.5" />
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {activePanel === "calendar" && calendarPanel ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <Suspense fallback={null}>
            <CalendarSurface {...calendarPanel} />
          </Suspense>
        </div>
      ) : null}

      {activePanel === "contact" ? (
        <div className="min-h-0 min-w-0 flex-1 overflow-auto">
          {item ? (
            <div className="mail-context-body px-[30px] pt-0 max-[1200px]:px-5">
              <div
                data-testid={
                  showAvatar ? "contact-profile-identity" : undefined
                }
                className={showAvatar ? "flex gap-[13px] pb-4" : undefined}
              >
                {showAvatar ? (
                  <ContactAvatar
                    name={item.from}
                    ownProfile={canEditProfile}
                    {...(profile?.photoUrl
                      ? { photoUrl: profile.photoUrl }
                      : {})}
                  />
                ) : null}
                <div className="flex min-w-0 w-full flex-col">
                  <div className="flex h-6 w-full min-w-0 items-start pt-1">
                    {item.fromEmail ? (
                      <div className="group flex min-w-0 w-full items-center pt-0.5">
                        <Button
                          variant="ghost"
                          type="button"
                          aria-label={t("mail.context.sendEmail")}
                          data-mail-contact-email={item.fromEmail}
                          data-mail-contact-profile={
                            showAvatar || profileHolding ? "true" : undefined
                          }
                          title={t("mail.context.sendEmail")}
                          onClick={() => onComposeForSender(item.fromEmail)}
                          className="h-[19px] min-w-0 shrink truncate break-all !rounded-none !border-none !p-0 text-left text-[13px] font-bold leading-4 tracking-[0.065px] text-[color:var(--mail-contact-name-foreground)] hover:bg-transparent hover:text-[color:var(--mail-contact-name-foreground)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        >
                          {item.fromEmail}
                        </Button>
                        <Button
                          variant="ghost"
                          type="button"
                          aria-label={t("common.copy")}
                          title={t("common.copy")}
                          onClick={() =>
                            copyContactText(item.fromEmail, item.threadId)
                          }
                          className="ml-0.5 inline-flex h-[19px] w-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        >
                          <IconCopy aria-hidden="true" className="size-3.5" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  {profile?.location ? (
                    <ContactLocation location={profile.location} />
                  ) : null}
                </div>
              </div>
              {copyFailedThreadId === item.threadId ? (
                <p
                  role="alert"
                  className="mb-4 text-[12px] leading-4 text-destructive"
                >
                  {t("mail.workspace.copyFailed")}
                </p>
              ) : null}
              {(profileQuery.isError &&
                profileRetryMs === null &&
                !profileSelectionRace &&
                !profileQuery.isFetching &&
                profileQuery.data === undefined) ||
              (recentQuery.isError &&
                recentRetryMs === null &&
                !recentSelectionRace &&
                !aliasAccessDenied &&
                !recentItems.length) ? (
                <div
                  role="alert"
                  className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1"
                >
                  <p className="text-[12px] leading-4 text-destructive">
                    {t("mail.context.contactDetailsError")}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    data-testid="contact-details-retry"
                    className="h-auto px-0 text-[12px] leading-4"
                    onClick={() => {
                      if (profileQuery.isError) void refetchProfileOnPause();
                      if (recentQuery.isError) void refetchRecent();
                    }}
                  >
                    {t("mail.inbox.tryAgain")}
                  </Button>
                </div>
              ) : null}
              {profile ? (
                <ContactAbout
                  {...(profile.title !== undefined
                    ? { title: profile.title }
                    : {})}
                  {...(profile.organization !== undefined
                    ? { organization: profile.organization }
                    : {})}
                  {...(profile.bio !== undefined ? { bio: profile.bio } : {})}
                />
              ) : null}
              {profileHolding ? (
                <div
                  data-testid="contact-profile-skeleton"
                  aria-hidden="true"
                  className="mb-4 flex h-[139px] flex-col gap-2"
                >
                  {showProfileSkeleton && (
                    <>
                      <Skeleton className="h-14 w-full" />
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                    </>
                  )}
                </div>
              ) : null}
              {!isSampleContact && !profileHolding && recentItems.length ? (
                <RecentContactMessages
                  items={recentItems.map((recent) => ({
                    key: recent.threadId,
                    threadId: recent.threadId,
                    subject: recent.subject,
                    dateLabel: formatContactRelativeDate(
                      recent.date,
                      new Date(),
                      locale,
                    ),
                    item: recent,
                  }))}
                  email={item.fromEmail}
                  {...(onOpenRelatedMessage ? { onOpenRelatedMessage } : {})}
                  onSearchForSender={onSearchForSender}
                />
              ) : null}
              {canEditProfile ? (
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => openSettingsPage("profile")}
                  className="mail-contact-edit-profile inline-flex h-8 items-center gap-1.5 rounded-sm px-2 text-[12px] text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <IconPencil aria-hidden="true" className="size-3.5" />
                  {t("mail.context.editProfile")}
                </Button>
              ) : null}
              <ContactLinks
                className={
                  !isSampleContact && recentItems.length ? "mt-0" : "mt-[21px]"
                }
                rows={orderContactLinks({
                  links: profile?.links ?? [],
                  phones: profile?.phones ?? [],
                  ...(contactDomain ? { domain: contactDomain } : {}),
                })}
              />
              {profileResult?.status === "scope_required" ||
              (profileResult?.status === "not_found" &&
                profileResult.partial) ? (
                <ContactDetailsAccess
                  accountEmail={selectedAccount}
                  {...(profileResult.partial !== undefined
                    ? { partial: profileResult.partial }
                    : {})}
                />
              ) : null}
              {isSampleContact ? (
                <>
                  <SampleContactDetails
                    item={item}
                    {...(onOpenRelatedMessage ? { onOpenRelatedMessage } : {})}
                    onSearchForSender={onSearchForSender}
                    {...(openThreadId !== undefined ? { openThreadId } : {})}
                  />
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {activePanel === "settings" ? (
        <LazyChunkErrorBoundary
          fallback={
            <div className="min-h-0 flex-1 overflow-auto px-9 py-4">
              <LazyChunkRetryFallback />
            </div>
          }
        >
          <Suspense
            fallback={
              <MailSettingsRegionFallback
                connection={connection}
                onReconnect={onReconnect}
                onAddAccountsOpenChange={onAddAccountsOpenChange}
                {...(signOut !== undefined ? { signOut } : {})}
                reconnectLabel={t("mail.inbox.reconnectGmail")}
                t={t}
              />
            }
          >
            <MailSettingsRegion
              onClose={onToggleSettings}
              onScrollRemainingChange={setSettingsScrollRemaining}
              onShowShortcuts={onShowShortcuts}
              splitSettingsContent={splitSettingsContent}
              splitSettingsDirty={splitSettingsDirty}
              splitSettingsSaving={splitSettingsSaving}
              t={t}
              connection={connection}
              onConnect={onConnect}
              onReconnect={onReconnect}
              accountChoices={accountChoices}
              {...(accountsLoad !== undefined ? { accountsLoad } : {})}
              selectedAccount={selectedAccount}
              onAccountChange={onAccountChange}
              {...(addAccountsOpen !== undefined ? { addAccountsOpen } : {})}
              {...(onAddAccountsOpenChange !== undefined
                ? { onAddAccountsOpenChange }
                : {})}
              {...(accountRevealRequest !== undefined
                ? { accountRevealRequest }
                : {})}
              {...(signOut !== undefined ? { signOut } : {})}
            />
          </Suspense>
        </LazyChunkErrorBoundary>
      ) : null}

      {syncStatus ? (
        <MailSyncStatus
          message={syncStatus.message}
          leaving={syncStatus.leaving}
        />
      ) : null}

      <footer
        className={`flex ${activePanel === "settings" && settingsScrollRemaining ? "shadow-[0_-4px_10px_-4px_hsl(var(--border))]" : ""} ${
          activePanel === "contact" ? "h-[62px]" : "h-[66px]"
        } shrink-0 items-center justify-end ${activePanel === "contact" ? "gap-0 pl-[18px] pr-6 pt-2 max-[1200px]:pl-2 max-[1200px]:pr-[14px]" : "gap-3 border-t border-border/60 px-9 max-[1200px]:gap-1.5 max-[900px]:gap-1"}`}
      >
        <div className="mr-auto min-w-0 flex-1 [&>div]:mt-0 [&>div]:w-full [&>div]:flex-row [&>div]:justify-end">
          <MailFooterActions destination="mail" />
        </div>
        {activePanel !== "contact" ? (
          <Button
            variant="ghost"
            type="button"
            aria-label={t("mail.context.mail")}
            onClick={() => onPanelChange("contact")}
            className="flex size-7 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring max-[1200px]:size-6 max-[1200px]:!p-0 max-[900px]:size-5"
          >
            <IconMail aria-hidden="true" className="size-4" />
          </Button>
        ) : null}
        {calendarLab ? (
          <MailFooterTooltip
            content={
              <span className="flex flex-col gap-1">
                <MailFooterKeycapRow
                  label={t("mail.footer.calendarOpenDay")}
                  keys={composeFocused ? ["\u2318\u21e70"] : ["0"]}
                />
                <MailFooterKeycapRow
                  label={t("mail.footer.calendarOpenWeek")}
                  keys={
                    composeFocused
                      ? [
                          "\u2318",
                          "K",
                          "\u2192",
                          t("mail.footer.calendarOpenWeek"),
                        ]
                      : ["2"]
                  }
                />
                {calendarCreateEventAvailable ? (
                  <MailFooterKeycapRow
                    label={t("mail.footer.calendarCreateEvent")}
                    keys={
                      composeFocused
                        ? [
                            "\u2318",
                            "K",
                            "\u2192",
                            t("mail.footer.calendarCreateEvent"),
                          ]
                        : ["B"]
                    }
                  />
                ) : null}
              </span>
            }
          >
            <Button
              variant="ghost"
              type="button"
              aria-label={t("mail.context.calendar")}
              onClick={() =>
                onCalendarClick ? onCalendarClick() : onNavigate("calendar")
              }
              className={`flex items-center justify-center rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${activePanel === "contact" ? "size-[26px] !p-0" : "size-7 max-[1200px]:size-6 max-[1200px]:!p-0 max-[900px]:size-5"} ${
                activePanel === "calendar"
                  ? "text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              <IconCalendar
                aria-hidden="true"
                data-mail-footer-icon="calendar"
                className="size-4"
              />
            </Button>
          </MailFooterTooltip>
        ) : activePanel === "contact" ? (
          <MailFooterTooltip content={t("mail.context.calendar")}>
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="mail-contact-calendar-link hidden size-[26px] !p-0 text-muted-foreground"
            >
              <a
                href={calendarAppHref()}
                aria-label={t("mail.context.calendar")}
              >
                <IconCalendar
                  aria-hidden="true"
                  data-mail-footer-icon="calendar"
                  className="size-4"
                />
              </a>
            </Button>
          </MailFooterTooltip>
        ) : null}
        <MailFooterTooltip
          content={t("mail.context.settings")}
          disabled={activePanel === "settings"}
        >
          <Button
            variant="ghost"
            type="button"
            aria-labelledby={settingsLabelId}
            title={t("mail.context.settings")}
            data-mail-settings-trigger
            onClick={() => {
              void preloadMailSettingsPanel();
              onToggleSettings();
            }}
            className={`relative flex items-center justify-center !rounded-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${activePanel === "contact" ? "size-[26px] !p-0" : "size-7 max-[1200px]:size-6 max-[1200px]:!p-0 max-[900px]:size-5"} ${
              activePanel === "settings"
                ? "text-primary"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            <span hidden id={settingsLabelId}>
              {t("mail.context.settings")}
            </span>
            <IconSettings
              aria-hidden="true"
              data-mail-footer-icon="settings"
              className="size-4"
            />
            {showSettingsNotice ? (
              <span
                aria-hidden="true"
                className="mail-footer-settings-notice absolute right-1 top-1 size-1.5 rounded-full bg-destructive"
              />
            ) : null}
          </Button>
        </MailFooterTooltip>
      </footer>
    </aside>
  );
  return <MailHousePart name="MailInspector">{panel}</MailHousePart>;
}

type RelatedMessage = {
  key: string;
  threadId: string;
  subject: string;
  dateLabel: string;
  item?: InboxThreadItem;
  testId?: string;
};

function RecentContactMessages({
  items,
  email,
  onOpenRelatedMessage,
  onSearchForSender,
}: {
  items: RelatedMessage[];
  email: string;
  onOpenRelatedMessage?: (threadId: string, item?: InboxThreadItem) => void;
  onSearchForSender: (query: string) => void;
}) {
  const t = useT();
  return (
    <section
      aria-label={t("mail.context.relatedMessages")}
      data-mail-contact-related=""
      className="mt-5 w-full max-w-[330.039px] pb-5"
    >
      <h3 className="mb-[5px] flex items-center gap-2 text-[13px] font-bold leading-4 text-foreground">
        <IconMail
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />
        <button
          type="button"
          className="inline-flex items-center hover:underline"
          onClick={() => onSearchForSender(email)}
        >
          {t("mail.context.mail")}
        </button>
      </h3>
      <ul className="mb-[7px] flex flex-col gap-2">
        {items.map((recent) => (
          <li key={recent.key} className="group min-w-0">
            <div
              tabIndex={onOpenRelatedMessage ? 0 : undefined}
              data-testid={recent.testId}
              data-related-thread-id={recent.threadId}
              onClick={() =>
                onOpenRelatedMessage?.(recent.threadId, recent.item)
              }
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                onOpenRelatedMessage?.(recent.threadId, recent.item);
              }}
              className="mail-contact-data flex h-4 min-w-0 cursor-pointer items-center text-[13px] leading-4 tracking-[0.065px] text-[color:var(--mail-contact-muted)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <div className="mail-contact-data-title min-w-0 flex-1 truncate text-left text-[13px] font-normal leading-4 tracking-[0.065px] text-[color:var(--mail-contact-muted)] group-hover:text-foreground">
                {recent.subject || t("mail.inbox.noSubject")}
              </div>
              <time className="mail-contact-data-timestamp ml-auto hidden shrink-0 pl-2 text-muted-foreground group-hover:block group-focus-within:block">
                {recent.dateLabel}
              </time>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SampleContactDetails({
  item,
  onOpenRelatedMessage,
  onSearchForSender,
  openThreadId,
}: {
  item: InboxThreadItem;
  onOpenRelatedMessage?: (threadId: string) => void;
  onSearchForSender: (query: string) => void;
  openThreadId?: string | null;
}) {
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const details: Record<
    string,
    {
      relatedMessages: {
        messageId: string;
        threadId: string;
        subject: string;
        daysAgo: number;
      }[];
    }
  > = {
    "ada@northstar.test": {
      relatedMessages: [],
    },
    "mina@fieldnotes.test": {
      relatedMessages: [],
    },
    "rowan@papertrail.test": {
      relatedMessages: [],
    },
    "nora@cedar.test": {
      relatedMessages: [
        {
          messageId: "sample-other-001-2",
          threadId: "sample-other-001",
          subject: "Notes from the studio visit",
          daysAgo: 0,
        },
        {
          messageId: "sample-other-001-3",
          threadId: "sample-other-001",
          subject: "Notes from the studio visit",
          daysAgo: 1,
        },
        {
          messageId: "sample-other-006-2",
          threadId: "sample-other-006",
          subject: "Notes from the studio visit · Update 2",
          daysAgo: 3,
        },
        {
          messageId: "sample-other-006-3",
          threadId: "sample-other-006",
          subject: "Notes from the studio visit · Update 2",
          daysAgo: 4,
        },
      ],
    },
  };
  const contact = details[item.fromEmail];
  const messages = contact?.relatedMessages.filter(
    (message) => message.threadId !== openThreadId,
  );
  if (!messages?.length) return null;

  return (
    <RecentContactMessages
      email={item.fromEmail}
      items={messages.map((message) => ({
        key: message.messageId,
        threadId: message.threadId,
        subject: message.subject,
        dateLabel: formatSampleDate(item.date, message.daysAgo, locale),
        testId: `contact-related-message-${message.messageId}`,
      }))}
      {...(onOpenRelatedMessage ? { onOpenRelatedMessage } : {})}
      onSearchForSender={onSearchForSender}
    />
  );
}

function formatSampleDate(value: string, daysAgo: number, locale: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  date.setDate(date.getDate() - daysAgo * 3);
  return formatContactRelativeDate(date.toISOString(), new Date(), locale);
}
