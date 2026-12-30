import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { AI_PRIORITY_MAX_EMAILS, type MailSortMode } from "@shared/ai-priority";
import { mailLabelsInclude, mailLabelsIncludeAny } from "@shared/gmail-labels";
import {
  inboxFilterParamFor,
  inboxFilterParamForView,
  inboxFilterRequest,
  viewTakesInboxFilter,
} from "@shared/inbox-filters";
import { mailListPath } from "@shared/mail-routes";
import { mailSettingsRoute } from "@shared/settings-navigation";
import type { EmailMessage } from "@shared/types";
import { IconMail } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";

import {
  EmailList,
  InboxZero,
  type EmailListSection,
} from "@/components/email/EmailList";
import { EmailThread } from "@/components/email/EmailThread";
import { InboxFilterMenu } from "@/components/email/InboxFilterMenu";
import { IntegrationsSidebar } from "@/components/email/IntegrationsSidebar";
import { ReadingPaneDivider } from "@/components/email/ReadingPaneDivider";
import {
  DraftsHeaderActions,
  RequestedDrafts,
} from "@/components/email/RequestedDrafts";
import { GoogleConnectBanner } from "@/components/GoogleConnectBanner";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccountFilter } from "@/hooks/use-account-filter";
import {
  FOCUS_COMPOSE_DRAFT_EVENT,
  useComposeState,
} from "@/hooks/use-compose-state";
import { useQueuedDrafts } from "@/hooks/use-draft-queue";
import {
  EMPTY_LABELS,
  useEmails,
  useLabels,
  useMarkThreadRead,
  useSettings,
} from "@/hooks/use-emails";
import { useGoogleAuthStatus } from "@/hooks/use-google-auth";
import {
  INBOX_PAGE_SIZE,
  inboxFirstPageInput,
  moveDefaultInboxTabQuery,
  invalidateInboxThreads,
  inboxThreadsHasNextPage,
  mergeInboxThreadPages,
  resolveInboxTabId,
  useInboxOverview,
  useInboxThreads,
  useInboxThreadsPages,
  type InboxSyncResult,
} from "@/hooks/use-inbox-threads";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
import { useIsMobile } from "@/hooks/use-mobile";
import { useNavigationState } from "@/hooks/use-navigation-state";
import { useReadingPane } from "@/hooks/use-reading-pane";
import { useScopedPageCount } from "@/hooks/use-scoped-page-count";
import {
  OTHER_INBOX_TAB_PARAM,
  resolvePinnedLabels,
  resolveDefaultMailHref,
  pinnedTriageLabels,
  augmentSelfSentLabels,
  filterInboxTabEmails,
  inboxThreadKey,
  isInboxScopedLabel,
  resolveInboxEmailQueryScope,
  savedFilterThreadIds,
} from "@/lib/inbox-tabs";
import { mailThreadHref } from "@/lib/mail-routes";
import {
  buildForwardDraft,
  buildReplyDraft,
} from "@/lib/message-draft-builders";
import {
  savedEmailDraftAttachments,
  savedEmailDraftMetadata,
} from "@/lib/saved-draft";
import { ensureThread } from "@/lib/thread-cache";
import { groupIntoThreads, type ThreadSummary } from "@/lib/threads";
import { cn } from "@/lib/utils";

import { shouldShowInboxZero } from "./inbox-zero";

function ContactPanel({
  emailId,
  contactEmail,
  emails,
  allowEmailSearch,
}: {
  emailId: string | undefined;
  contactEmail?: string | undefined;
  emails: EmailMessage[];
  allowEmailSearch: boolean;
}) {
  const t = useT();
  const email = useMemo(
    () =>
      emails.find((e) => e.id === emailId || (e.threadId || e.id) === emailId),
    [emails, emailId],
  );
  const displayEmail = contactEmail || email?.from.email;
  const displayName = contactEmail
    ? contactEmail
    : email?.from.name || email?.from.email;
  const normalizedDisplayEmail = displayEmail?.trim().toLowerCase() ?? "";
  const {
    data: allEmails = [],
    isError: allEmailsError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = useEmails("all", normalizedDisplayEmail || undefined, undefined, {
    enabled: Boolean(normalizedDisplayEmail) && allowEmailSearch,
  });
  const contactPageFetchesRef = useRef(0);
  const contactGenerationRef = useRef(0);

  useEffect(() => {
    contactPageFetchesRef.current = 0;
    contactGenerationRef.current += 1;
  }, [normalizedDisplayEmail]);

  const recentFromContact = displayEmail
    ? allEmails
        .filter((e) => {
          if (e.id === emailId) return false;
          const participants = [
            e.from,
            ...e.to,
            ...(e.cc ?? []),
            ...(e.bcc ?? []),
          ];
          return participants.some(
            (participant) =>
              participant.email.trim().toLowerCase() === normalizedDisplayEmail,
          );
        })
        .slice(0, 4)
        .map((e) => ({
          id: e.id,
          threadId: e.threadId || e.id,
          subject: e.subject,
          date: e.date,
          accountEmail: e.accountEmail,
        }))
    : [];

  useEffect(() => {
    const maxContactPages = 4;
    if (
      !normalizedDisplayEmail ||
      recentFromContact.length >= 4 ||
      !hasNextPage ||
      isFetchingNextPage ||
      isFetchNextPageError ||
      contactPageFetchesRef.current >= maxContactPages
    ) {
      return;
    }
    const contactGeneration = contactGenerationRef.current;
    contactPageFetchesRef.current += 1;
    void fetchNextPage().catch(() => {
      if (contactGenerationRef.current === contactGeneration) {
        contactPageFetchesRef.current = maxContactPages;
      }
    });
  }, [
    fetchNextPage,
    hasNextPage,
    isFetchNextPageError,
    isFetchingNextPage,
    normalizedDisplayEmail,
    recentFromContact.length,
  ]);

  if (!displayEmail) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-xs text-muted-foreground/40">
          {t("mail.contacts.noContactSelected")}
        </p>
      </div>
    );
  }

  return (
    <IntegrationsSidebar
      email={displayEmail}
      displayName={displayName || displayEmail}
      recentEmails={recentFromContact}
      recentEmailsError={allEmailsError}
      threadId={email?.threadId}
      subject={email?.subject}
      focusedEmailId={email?.id ?? emailId}
    />
  );
}

function ContactPanelSkeleton() {
  return (
    <div aria-hidden="true" className="flex h-full flex-col">
      <div className="space-y-1.5 px-4 pt-4 pb-3">
        <Skeleton className="h-4 w-8" />
        <Skeleton className="h-3 w-40 max-w-full" />
        <Skeleton className="h-3 w-28" />
      </div>
      <div className="flex items-center gap-2 px-4 py-2">
        <Skeleton className="size-5 rounded-md" />
        <Skeleton className="h-3 w-14" />
      </div>
      <div className="mx-4 h-px bg-border/30" />
      <div className="px-4 py-2">
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
  );
}

function formatSidebarSender(thread: ThreadSummary): string {
  if (thread.messageCount <= 1) {
    return thread.latestMessage.from.name || thread.latestMessage.from.email;
  }

  if (thread.participants.length <= 1) return thread.participants[0] || "";
  const firstNames = thread.participants.map(
    (participant) => participant.split(" ")[0],
  );
  if (firstNames.length <= 2) return firstNames.join(", ");
  return `${firstNames[0]} .. ${firstNames[firstNames.length - 1]}`;
}

function ThreadListSidebar({
  emails,
  activeThreadId,
  view,
  searchParams,
  selectedIds,
  setSelectedIds,
  onNavigateThread,
}: {
  emails: EmailMessage[];
  activeThreadId: string;
  view: string;
  searchParams: URLSearchParams;
  selectedIds: Set<string>;
  setSelectedIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  onNavigateThread: (threadId: string, accountEmail?: string) => void;
}) {
  const navigate = useNavigate();
  const markThreadRead = useMarkThreadRead();
  const threads = useMemo(() => groupIntoThreads(emails), [emails]);
  const selectAllThreads = useCallback(() => {
    if (threads.length === 0) return;
    setSelectedIds(
      new Set(
        threads.map(
          (thread) => thread.latestMessage.threadId || thread.latestMessage.id,
        ),
      ),
    );
  }, [threads, setSelectedIds]);

  useKeyboardShortcuts([{ key: "a", meta: true, handler: selectAllThreads }]);

  return (
    <div className="flex h-full w-[220px] min-w-0 shrink-0 flex-col overflow-hidden border-e border-border/30 bg-muted/50 dark:bg-[var(--mail-sidebar-surface)]">
      <div className="flex-1 overflow-y-auto">
        {threads.map((thread) => {
          const email = thread.latestMessage;
          const threadKey = email.threadId || email.id;
          const isActive = threadKey === activeThreadId;
          const isMultiSelected = selectedIds.has(threadKey);
          const senderName = formatSidebarSender(thread);
          return (
            <button
              key={email.id}
              onClick={() => {
                setSelectedIds(new Set());
                if (thread.hasUnread)
                  markThreadRead.mutate({
                    threadId: threadKey,
                    accountEmail: email.accountEmail,
                  });
                onNavigateThread(threadKey, email.accountEmail);
                void navigate(
                  mailThreadHref(
                    view,
                    threadKey,
                    searchParams,
                    email.accountEmail,
                  ),
                );
              }}
              className={cn(
                "w-full text-start px-3 h-[38px] flex items-center border-b border-border/10 transition-colors",
                isMultiSelected
                  ? "bg-primary/20 ring-1 ring-inset ring-primary/40"
                  : isActive
                    ? "bg-primary/10"
                    : "hover:bg-accent dark:hover:bg-[var(--mail-sidebar-hover-surface)]",
              )}
            >
              <div
                data-an-mask
                className="flex items-center gap-1.5 min-w-0 w-full"
              >
                {thread.hasUnread && (
                  <div className="h-[7px] w-[7px] rounded-full bg-primary shrink-0" />
                )}
                <span
                  className={cn(
                    "max-w-[46%] shrink-0 truncate text-[13px]",
                    thread.hasUnread
                      ? "font-semibold text-foreground"
                      : "text-foreground/90",
                  )}
                >
                  {senderName}
                </span>
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate text-[13px]",
                    thread.hasUnread
                      ? "font-medium text-foreground"
                      : "text-muted-foreground/90",
                  )}
                >
                  {email.subject}
                </span>
                {thread.messageCount > 1 && (
                  <span className="text-[10px] text-muted-foreground/70 shrink-0">
                    {thread.messageCount}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ReadingPaneEmpty({
  marked,
  reopening,
  onOpen,
}: {
  marked: EmailMessage | null;
  reopening: boolean;
  onOpen: (email: EmailMessage) => void;
}) {
  const t = useT();
  if (!marked) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-muted-foreground/60">
        <IconMail aria-hidden="true" className="size-8" stroke={1.25} />
        <p className="text-sm">{t("mail.readingPane.empty")}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6">
      <IconMail
        aria-hidden="true"
        className="size-8 text-muted-foreground/60"
        stroke={1.25}
      />
      <button
        type="button"
        onClick={() => onOpen(marked)}
        className="flex max-w-sm min-w-0 flex-col items-center gap-0.5 rounded-md px-3 py-2 text-center hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="max-w-full truncate text-sm font-medium text-foreground">
          {marked.from.name || marked.from.email}
        </span>
        <span className="line-clamp-2 text-sm text-muted-foreground">
          {marked.subject || t("mail.readingPane.noSubject")}
        </span>
      </button>
      <p className="text-xs text-muted-foreground/70">
        {t(
          reopening
            ? "mail.readingPane.reopenHint"
            : "mail.readingPane.openHint",
        )}
      </p>
    </div>
  );
}

const EMPTY_ACCOUNTS: { email: string; displayName?: string }[] = [];
const EMPTY_EMAILS: EmailMessage[] = [];
const INBOX_FILTER_EMPTY_HINTS = new Map([
  [inboxFilterParamFor({ unread: true }), "mail.empty.unread"],
  [inboxFilterParamFor({ starred: true }), "mail.empty.starred"],
]);

export function InboxPage() {
  const t = useT();
  const { view = "inbox", threadId: routeThreadId } = useParams<{
    view: string;
    threadId: string;
  }>();
  const [searchParams] = useSearchParams();
  const routeAccountEmail = searchParams.get("accountEmail") ?? undefined;
  const navigate = useNavigate();
  const [optimisticThread, setOptimisticThread] = useState<
    { id: string; accountEmail: string | null } | null | undefined
  >(undefined);
  const threadId =
    optimisticThread === undefined
      ? routeThreadId
      : (optimisticThread?.id ?? undefined);
  const handleOptimisticThreadNavigation = useCallback(
    (nextThreadId: string | undefined, accountEmail?: string) => {
      setOptimisticThread(
        nextThreadId
          ? { id: nextThreadId, accountEmail: accountEmail ?? null }
          : null,
      );
    },
    [],
  );
  useEffect(() => {
    if (optimisticThread === undefined) return;
    if (
      optimisticThread === null
        ? !routeThreadId
        : routeThreadId === optimisticThread.id &&
          routeAccountEmail === (optimisticThread.accountEmail ?? undefined)
    ) {
      setOptimisticThread(undefined);
    }
  }, [routeThreadId, routeAccountEmail, optimisticThread]);

  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<MailSortMode>(() => {
    try {
      return localStorage.getItem("mail-sort-mode") === "priority"
        ? "priority"
        : "newest";
    } catch {
      return "newest";
    }
  });
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const selectedThreadIds = useMemo(
    () => Array.from(selectedIds),
    [selectedIds],
  );
  const [isMaximized, setIsMaximized] = useState(false);
  const [listThreadIds, setListThreadIds] = useState<string[] | null>(null);
  const compose = useComposeState();
  const navState = useNavigationState();
  const [, setLastArchivedId] = useState<string | null>(null);
  const {
    data: settings,
    isLoading: settingsLoading,
    isError: settingsError,
  } = useSettings();
  const readingPane = useReadingPane(
    settings ? settings.previewPane !== "off" : undefined,
  );
  const paneLayout =
    readingPane.layout?.mode === "pane" ? readingPane.layout : null;
  const paneListRef = useRef<HTMLDivElement>(null);
  const jevAvailability = useActionQuery(
    "get-jev-availability",
    {},
    {
      enabled: view === "inbox" || navState.command.data?.sort === "priority",
      staleTime: 0,
      // request-storm-allow: the shared status query revalidates API-key setup when its settings tab returns.
      refetchOnWindowFocus: true,
      retry: 2,
    },
  );
  const { refetch: refetchJevAvailability } = jevAvailability;
  const jevConfigured =
    !jevAvailability.isError && jevAvailability.data?.configured === true;
  const onJevAvailabilityChange = useCallback(() => {
    void refetchJevAvailability();
  }, [refetchJevAvailability]);
  const showPrioritySort =
    jevConfigured || (jevAvailability.isError && sortMode === "priority");
  const changeSortMode = useCallback((mode: MailSortMode) => {
    setSortMode(mode);
    try {
      localStorage.setItem("mail-sort-mode", mode);
      // coercion-ok: server preference remains available when browser storage is restricted.
    } catch {
      // The server preference remains available when browser storage is restricted.
    }
  }, []);
  const toggleSortMode = useCallback(() => {
    if (showPrioritySort) {
      changeSortMode(sortMode === "priority" ? "newest" : "priority");
    }
  }, [changeSortMode, showPrioritySort, sortMode]);
  useKeyboardShortcuts([{ key: "i", meta: true, handler: toggleSortMode }]);
  const isOnboardingPreview = searchParams.get("onboarding") === "preview";
  const activeLabel = searchParams.get("label");
  const activeInboxTab = searchParams.get("tab");
  const activeFilterId = searchParams.get("filter");
  const listFilter = inboxFilterParamForView(view, searchParams);
  const requestFilter = inboxFilterRequest(listFilter);
  const inboxFilter = view === "inbox" ? requestFilter : "";
  const inboxFilterControl = useMemo(
    () => (viewTakesInboxFilter(view) ? <InboxFilterMenu /> : undefined),
    [view],
  );
  const googleStatus = useGoogleAuthStatus();
  const { activeAccounts, allAccounts } = useAccountFilter();
  const myEmails = useMemo(() => {
    const emails = new Set(
      allAccounts.map((account) => account.email.toLowerCase()),
    );
    if (settings?.email) emails.add(settings.email.toLowerCase());
    return emails;
  }, [allAccounts, settings?.email]);
  const { data: labelsData, accountErrors: labelAccountErrors } = useLabels(
    activeAccounts.size > 0 ? [...activeAccounts] : undefined,
  );
  const labels = labelsData ?? EMPTY_LABELS;
  const connectedAccounts = useMemo(
    () => googleStatus.data?.accounts ?? EMPTY_ACCOUNTS,
    [googleStatus.data?.accounts],
  );
  const isGoogleConnected = connectedAccounts.length > 0;
  const connectedEmails = useMemo(
    () => new Set(connectedAccounts.map((a) => a.email.toLowerCase())),
    [connectedAccounts],
  );
  const userPinnedLabels = settings?.pinnedLabels;
  const combineInbox = settings?.combineInbox === true;
  const pinnedLabels = useMemo(
    () => resolvePinnedLabels(userPinnedLabels, isGoogleConnected),
    [isGoogleConnected, userPinnedLabels],
  );
  const triageLabels = useMemo(
    () => pinnedTriageLabels(pinnedLabels),
    [pinnedLabels],
  );
  const hasNoteToSelf = pinnedLabels.includes("note-to-self");
  const activeLabelIsInboxScoped = isInboxScopedLabel(activeLabel, labels);

  const activeSavedFilter = settings?.savedFilters?.find(
    (filter) => filter.id === activeFilterId,
  );
  const savedFilterQueries = useMemo(
    () => (settings?.savedFilters ?? []).map((filter) => filter.query),
    [settings?.savedFilters],
  );
  const searchQuery =
    activeSavedFilter?.query ?? searchParams.get("q") ?? undefined;
  const {
    shouldNormalizeCombinedInboxRoute,
    clientSliceTab,
    effectiveLabel,
    emailView,
  } = resolveInboxEmailQueryScope({
    view,
    activeLabel,
    activeInboxTab,
    activeLabelIsInboxScoped,
    activeSavedFilter: !!activeSavedFilter,
    combineInbox,
    triageLabels,
    searchQuery,
  });

  const isInboxView = view === "inbox" && !searchParams.get("q");
  useEffect(() => {
    try {
      if (
        localStorage.getItem("mail-sort-mode") === null &&
        settings?.sortMode
      ) {
        setSortMode(settings.sortMode);
      }
    } catch {
      if (settings?.sortMode) setSortMode(settings.sortMode);
    }
  }, [settings?.sortMode]);
  useEffect(() => {
    if (
      jevAvailability.isSuccess &&
      !jevConfigured &&
      sortMode === "priority"
    ) {
      changeSortMode("newest");
    }
  }, [changeSortMode, jevAvailability.isSuccess, jevConfigured, sortMode]);
  useEffect(() => {
    if (jevAvailability.isError && sortMode === "priority") {
      toast.error(t("mail.sort.priorityFailed"));
    }
  }, [jevAvailability.isError, sortMode, t]);
  const resolvedInboxTab = resolveInboxTabId(searchParams);
  const inboxAccountEmails =
    activeAccounts.size > 0 ? [...activeAccounts] : undefined;
  const inboxThreads = useInboxThreads(
    inboxFirstPageInput({
      tab: resolvedInboxTab,
      accountEmails: inboxAccountEmails,
      inboxFilter,
    }),
    { enabled: view === "inbox" },
  );
  const inboxOverview = useInboxOverview(inboxAccountEmails);
  const queryClient = useQueryClient();
  const loadOlderMutation = useActionMutation<
    InboxSyncResult,
    { accountEmails?: string[]; loadOlder: boolean },
    "sync-inbox"
  >("sync-inbox", {
    method: "POST",
    skipActionQueryInvalidation: true,
    errorNotification: "caller",
  });
  const [loadingOlder, setLoadingOlder] = useState(false);
  const loadingOlderRef = useRef(false);
  const inboxMetadata =
    inboxOverview.data ??
    (inboxThreads.isPlaceholderData ? undefined : inboxThreads.data);
  const hasOlderInbox =
    isInboxView &&
    (inboxMetadata?.accounts.some((account) => account.backfillPending) ===
      true ||
      inboxThreads.data?.hasLegacyClassification === true);
  const loadOlderInbox = useCallback(async () => {
    if (loadingOlderRef.current) return;
    loadingOlderRef.current = true;
    setLoadingOlder(true);
    try {
      const result = await loadOlderMutation.mutateAsync({
        ...(inboxAccountEmails ? { accountEmails: inboxAccountEmails } : {}),
        loadOlder: true,
      });
      if (
        result.accounts.some(
          (account) =>
            account.state === "error" || account.state === "needs_reauth",
        )
      ) {
        toast.error(t("mail.toasts.failedToRefreshInbox"));
      }
      await invalidateInboxThreads(queryClient);
    } catch {
      toast.error(t("mail.toasts.failedToRefreshInbox"));
    } finally {
      loadingOlderRef.current = false;
      setLoadingOlder(false);
    }
  }, [inboxAccountEmails, loadOlderMutation, queryClient, t]);
  const prioritySortsInbox =
    showPrioritySort && isInboxView && sortMode === "priority";
  const [inboxExtraPageCount, addInboxExtraPage] = useScopedPageCount(
    JSON.stringify([
      inboxAccountEmails ?? null,
      inboxFilter,
      isInboxView,
      resolvedInboxTab,
      prioritySortsInbox,
    ]),
    prioritySortsInbox
      ? Math.max(0, Math.ceil(AI_PRIORITY_MAX_EMAILS / INBOX_PAGE_SIZE) - 1)
      : 0,
  );
  const inboxExtraOffsets = useMemo(
    () =>
      Array.from(
        { length: inboxExtraPageCount },
        (_, i) => (i + 1) * INBOX_PAGE_SIZE,
      ),
    [inboxExtraPageCount],
  );
  const inboxExtraPages = useInboxThreadsPages(
    {
      tab: resolvedInboxTab,
      accountEmails: inboxAccountEmails,
      limit: INBOX_PAGE_SIZE,
      includePreviews: false,
      ...(inboxFilter ? { inboxFilter } : {}),
    },
    inboxExtraOffsets,
    { enabled: isInboxView && inboxExtraOffsets.length > 0 },
  );
  const inboxItems = useMemo(
    () =>
      mergeInboxThreadPages([
        inboxThreads.data,
        ...inboxExtraPages.map((page) => page.data),
      ]),
    [inboxThreads.data?.items, inboxExtraPages],
  );
  const inboxReachedCap =
    inboxExtraPages[inboxExtraPages.length - 1]?.data?.reachedCap ??
    inboxThreads.data?.reachedCap ??
    false;
  const inboxHasNextPage =
    isInboxView && inboxThreads.data !== undefined
      ? inboxThreadsHasNextPage(inboxItems.length, inboxThreads.data.total, {
          complete:
            inboxExtraPages[inboxExtraPages.length - 1]?.data?.complete ??
            inboxThreads.data.complete,
          hasMore: inboxFilter
            ? (
                inboxExtraPages[inboxExtraPages.length - 1]?.data ??
                inboxThreads.data
              ).hasMore
            : undefined,
          lastPageLength:
            inboxExtraPages[inboxExtraPages.length - 1]?.data?.items.length ??
            inboxThreads.data.items.length,
          pageSize: INBOX_PAGE_SIZE,
          reachedCap: inboxReachedCap,
          totalIsLowerBound: inboxThreads.data.tabs.find(
            (tab) => tab.id === inboxThreads.data.activeTabId,
          )?.totalIsLowerBound,
        })
      : false;
  const inboxIsFetchingNextPage = inboxExtraPages.some(
    (page) => page.isFetching,
  );
  const inboxIsFetchNextPageError = inboxExtraPages.some(
    (page) => page.isError,
  );
  const fetchInboxNextPage = useCallback(() => {
    if (!inboxHasNextPage || inboxIsFetchingNextPage) return Promise.resolve();
    const lastPage = inboxExtraPages[inboxExtraPages.length - 1];
    if (lastPage?.isError) {
      return lastPage.refetch().then(() => undefined);
    }
    addInboxExtraPage();
    return Promise.resolve();
  }, [
    addInboxExtraPage,
    inboxHasNextPage,
    inboxIsFetchingNextPage,
    inboxExtraPages,
  ]);
  const inboxAccountErrors = useMemo(() => {
    if (inboxThreads.isPlaceholderData) return undefined;
    const errored = inboxMetadata?.accounts.filter(
      (account) =>
        account.state === "error" || account.state === "needs_reauth",
    );
    const inboxErrors = errored?.length
      ? errored.map((account) => ({
          email: account.accountEmail,
          error: account.error ?? "",
        }))
      : [];
    const reportedEmails = new Set(inboxErrors.map((e) => e.email));
    const labelErrors = (labelAccountErrors ?? []).filter(
      (e) => !reportedEmails.has(e.email),
    );
    const combined = [...inboxErrors, ...labelErrors];
    return combined.length ? combined : undefined;
  }, [
    inboxMetadata?.accounts,
    inboxThreads.isPlaceholderData,
    labelAccountErrors,
  ]);

  useEffect(() => {
    if (
      isOnboardingPreview ||
      settingsLoading ||
      settingsError ||
      !settings ||
      view !== "inbox" ||
      routeThreadId ||
      activeLabel ||
      activeInboxTab ||
      activeFilterId ||
      listFilter ||
      searchQuery ||
      combineInbox ||
      (inboxThreads.isFetching && !inboxThreads.data)
    )
      return;
    const defaultHref = resolveDefaultMailHref({
      combineInbox,
      showAllTab: settings?.showAllTab,
      pinnedLabels: userPinnedLabels,
      savedFilters: settings?.savedFilters,
      isGoogleConnected,
    });
    if (defaultHref !== "/inbox") {
      const targetTab = resolveInboxTabId(
        new URL(defaultHref, "http://local").searchParams,
      );
      if (targetTab) {
        moveDefaultInboxTabQuery(
          queryClient,
          inboxFirstPageInput({
            tab: undefined,
            accountEmails: inboxAccountEmails,
            inboxFilter,
          }),
          targetTab,
        );
      }
      void navigate(defaultHref, { replace: true });
    }
  }, [
    activeFilterId,
    activeInboxTab,
    activeLabel,
    combineInbox,
    inboxAccountEmails,
    inboxFilter,
    inboxThreads.data,
    inboxThreads.isFetching,
    listFilter,
    queryClient,
    isOnboardingPreview,
    isGoogleConnected,
    navigate,
    routeThreadId,
    searchQuery,
    settings,
    settingsError,
    settingsLoading,
    userPinnedLabels,
    view,
  ]);

  useEffect(() => {
    if (isOnboardingPreview || !shouldNormalizeCombinedInboxRoute) return;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("label");
    nextParams.delete("tab");
    const search = nextParams.toString();
    void navigate(
      {
        pathname: "/inbox",
        search: search ? `?${search}` : "",
      },
      { replace: true },
    );
  }, [
    isOnboardingPreview,
    navigate,
    searchParams,
    shouldNormalizeCombinedInboxRoute,
  ]);

  const isOtherTab =
    view === "inbox" &&
    !combineInbox &&
    activeInboxTab === OTHER_INBOX_TAB_PARAM &&
    !searchQuery;
  const {
    data: fetchedEmails,
    isLoading: emailsIsLoading,
    isFetching: emailsIsFetching,
    isPlaceholderData: emailsIsPlaceholderData,
    isError: emailsIsError,
    error: emailsFetchError,
    refetch: refetchFetchedEmails,
    hasNextPage: emailsHasNextPage,
    fetchNextPage: emailsFetchNextPage,
    isFetchingNextPage: emailsIsFetchingNextPage,
    isFetchNextPageError: emailsIsFetchNextPageError,
    accountErrors: emailsAccountErrors,
    read: emailsRead,
  } = useEmails(emailView, searchQuery, effectiveLabel, {
    enabled: !isInboxView,
    inboxFilter: requestFilter,
  });
  const listRead = isInboxView
    ? inboxThreads.isPlaceholderData
      ? undefined
      : inboxThreads.data?.read
    : emailsRead;

  const rawEmails = isInboxView ? inboxItems : fetchedEmails;
  const hasEmailData = isInboxView
    ? inboxThreads.data !== undefined
    : fetchedEmails !== undefined;
  const inboxStillSyncingEmpty =
    isInboxView && inboxMetadata?.syncing === true && inboxItems.length === 0;
  const isLoading = isInboxView
    ? inboxThreads.isLoading ||
      inboxThreads.isPlaceholderData ||
      inboxStillSyncingEmpty
    : emailsIsLoading;
  const isFetching = isInboxView ? inboxThreads.isFetching : emailsIsFetching;
  const isError = isInboxView ? inboxThreads.isError : emailsIsError;
  const emailsError = isInboxView
    ? (inboxThreads.error ?? null)
    : emailsFetchError;
  const refetchEmails = isInboxView
    ? inboxThreads.refetch
    : refetchFetchedEmails;
  const hasNextPage = isInboxView ? inboxHasNextPage : emailsHasNextPage;
  const fetchNextPage = isInboxView ? fetchInboxNextPage : emailsFetchNextPage;
  const isFetchingNextPage = isInboxView
    ? inboxIsFetchingNextPage
    : emailsIsFetchingNextPage;
  const isFetchNextPageError = isInboxView
    ? inboxIsFetchNextPageError
    : emailsIsFetchNextPageError;
  const accountErrors = isInboxView ? inboxAccountErrors : emailsAccountErrors;
  const emailListLoading =
    isLoading ||
    !hasEmailData ||
    (!isInboxView && !googleStatus.data && googleStatus.isLoading);

  const emails = useMemo(() => {
    if (isInboxView) return rawEmails ?? EMPTY_EMAILS;

    let filtered = augmentSelfSentLabels(rawEmails ?? EMPTY_EMAILS, {
      isGoogleConnected,
      connectedEmails,
      hasNoteToSelf,
    });

    if (activeAccounts.size > 0) {
      filtered = filtered.filter(
        (e) => e.accountEmail && activeAccounts.has(e.accountEmail),
      );
    }

    if (shouldNormalizeCombinedInboxRoute) return filtered;

    if (clientSliceTab && activeLabel) {
      return filterInboxTabEmails(
        filtered,
        activeLabel,
        pinnedLabels,
        savedFilterQueries,
      );
    }
    if (isOtherTab) {
      return filterInboxTabEmails(
        filtered,
        null,
        pinnedLabels,
        savedFilterQueries,
      );
    }

    if (activeLabel) {
      const isInboxScopedLabel = activeLabelIsInboxScoped;
      const hasLabel = (e: (typeof filtered)[0]) =>
        mailLabelsInclude(e.labelIds, activeLabel);
      const latestByThread = new Map<string, (typeof filtered)[0]>();
      const labelThreadIds = new Set<string>();
      for (const e of filtered) {
        const key = inboxThreadKey(e);
        if (hasLabel(e)) labelThreadIds.add(key);
        const existing = latestByThread.get(key);
        if (!existing || new Date(e.date) > new Date(existing.date)) {
          latestByThread.set(key, e);
        }
      }
      const otherPinnedLabels =
        activeLabel === "important"
          ? triageLabels.filter((l) => l !== "important")
          : [];
      const qualifiedThreadIds = new Set(
        [...latestByThread.entries()]
          .filter(([threadKey, latest]) => {
            if (
              isInboxScopedLabel
                ? !hasLabel(latest)
                : !labelThreadIds.has(threadKey)
            )
              return false;
            if (
              otherPinnedLabels.length > 0 &&
              mailLabelsIncludeAny(latest.labelIds, otherPinnedLabels)
            )
              return false;
            return true;
          })
          .map(([threadId]) => threadId),
      );
      return filtered.filter((e) => qualifiedThreadIds.has(inboxThreadKey(e)));
    }
    if (view === "inbox" && !searchQuery && savedFilterQueries.length > 0) {
      const savedFilterThreads = savedFilterThreadIds(
        filtered,
        savedFilterQueries,
      );
      return filtered.filter((e) => !savedFilterThreads.has(inboxThreadKey(e)));
    }
    return filtered;
  }, [
    rawEmails,
    isInboxView,
    view,
    searchQuery,
    activeLabel,
    isOtherTab,
    clientSliceTab,
    pinnedLabels,
    triageLabels,
    activeAccounts,
    isGoogleConnected,
    connectedEmails,
    hasNoteToSelf,
    activeLabelIsInboxScoped,
    shouldNormalizeCombinedInboxRoute,
    savedFilterQueries,
  ]);

  const isDraftsView = view === "drafts";
  const { data: scheduledEmails } = useEmails(
    "scheduled",
    searchQuery,
    undefined,
    { enabled: isDraftsView },
  );
  const requestedDrafts = useQueuedDrafts(
    {
      scope: "review",
      status: "active",
      limit: 100,
    },
    { enabled: isDraftsView },
  );
  const draftSections = useMemo<EmailListSection[] | undefined>(() => {
    if (!isDraftsView) return undefined;
    const scheduled = (scheduledEmails ?? EMPTY_EMAILS).filter(
      (e) =>
        activeAccounts.size === 0 ||
        (e.accountEmail && activeAccounts.has(e.accountEmail)),
    );
    return [
      {
        id: "scheduled",
        title: t("mail.views.scheduled"),
        emails: scheduled,
        soonestFirst: true,
      },
      { id: "drafts", title: t("mail.views.drafts"), emails },
    ];
  }, [isDraftsView, scheduledEmails, activeAccounts, emails, t]);
  const listEmails = useMemo(
    () => draftSections?.flatMap((section) => section.emails) ?? emails,
    [draftSections, emails],
  );
  const draftsHeaderActions = useMemo(
    () => (isDraftsView ? <DraftsHeaderActions /> : undefined),
    [isDraftsView],
  );
  const requestedSection =
    isDraftsView && !searchQuery && requestedDrafts.drafts.length > 0 ? (
      <RequestedDrafts drafts={requestedDrafts.drafts} />
    ) : undefined;

  useEffect(
    () => setSelectedIds(new Set()),
    [view, activeLabel, activeInboxTab, activeFilterId, listFilter],
  );

  const searchQ = searchQuery;
  useEffect(() => {
    navState.sync({
      view,
      threadId,
      focusedEmailId: focusedId ?? undefined,
      search: searchQ,
      label: activeLabel ?? undefined,
      filter: activeFilterId ?? undefined,
      inboxFilter: requestFilter || undefined,
      activeInboxTab:
        view === "inbox"
          ? (inboxThreads.data?.activeTabId ?? resolvedInboxTab)
          : (activeInboxTab ?? undefined),
      activeAccounts:
        activeAccounts.size > 0 ? Array.from(activeAccounts) : undefined,
      selectedThreadIds:
        selectedThreadIds.length > 0 ? selectedThreadIds : undefined,
      sort: sortMode === "priority" && showPrioritySort ? sortMode : undefined,
      readingPane: paneLayout ? true : undefined,
    });
  }, [
    view,
    threadId,
    focusedId,
    searchQ,
    activeLabel,
    activeFilterId,
    requestFilter,
    isInboxView,
    inboxThreads.data?.activeTabId,
    resolvedInboxTab,
    activeInboxTab,
    activeAccounts,
    selectedThreadIds,
    showPrioritySort,
    jevAvailability.isError,
    sortMode,
    paneLayout !== null,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  // One-shot agent navigation: agent writes navigate.json, UI reads it, navigates, deletes it
  const { data: navCommand } = navState.command;
  const lastCommandRef = useRef<string>("");
  useEffect(() => {
    if (!navCommand) return;
    if (navCommand.sort === "priority" && jevAvailability.isLoading) {
      return;
    }
    const key = JSON.stringify(navCommand);
    if (key === lastCommandRef.current) return;
    lastCommandRef.current = key;

    const targetView = navCommand.view || view;
    const targetFilter = navCommand.filter;
    const targetThread = navCommand.threadId;
    const flagOf = (value: string | undefined) =>
      value === "true" ? true : value === "false" ? false : undefined;
    const targetInboxFilter = inboxFilterParamFor({
      unread: flagOf(navCommand.unread),
      starred: flagOf(navCommand.starred),
    });

    if (navCommand.sort === "newest") {
      changeSortMode("newest");
    } else if (navCommand.sort === "priority") {
      changeSortMode(
        jevAvailability.isError || jevConfigured ? "priority" : "newest",
      );
    }

    if (navCommand.composeDraftId && !targetThread) {
      compose.setActiveId(navCommand.composeDraftId);
      window.dispatchEvent(
        new CustomEvent(FOCUS_COMPOSE_DRAFT_EVENT, {
          detail: { id: navCommand.composeDraftId },
        }),
      );
      if (view !== "inbox") void navigate("/inbox");
    } else if (targetView === "draft-queue") {
      const target = navCommand.queuedDraftId
        ? `/draft-queue?id=${encodeURIComponent(navCommand.queuedDraftId)}`
        : "/drafts";
      void navigate(target);
    } else if (targetView === "settings") {
      void navigate(mailSettingsRoute(navCommand.settingsSection ?? "general"));
    } else if (navCommand.tab) {
      void navigate(
        mailListPath({
          tab: navCommand.tab,
          threadId: targetThread,
          inboxFilter: targetInboxFilter,
        }),
      );
    } else if (targetFilter) {
      void navigate(`/inbox?filter=${encodeURIComponent(targetFilter)}`);
    } else if (targetInboxFilter || targetThread) {
      void navigate(
        mailListPath({
          view: targetView,
          threadId: targetThread,
          inboxFilter: targetInboxFilter,
        }),
      );
    } else if (targetView !== view || (listFilter && !navCommand.sort)) {
      void navigate(`/${targetView === "scheduled" ? "drafts" : targetView}`);
    }

    void navState.clearCommand();
  }, [navCommand, view, navigate, jevAvailability.isLoading, jevConfigured]); // eslint-disable-line react-hooks/exhaustive-deps
  // Stable-identity pattern: keep the previous array reference when the
  // content hasn't meaningfully changed. Without this, markThreadRead's
  // optimistic update (which rebuilds the emails array for a single isRead
  // flip) produces a new `threads` reference on every unread-open, which
  // cascades through EmailThread's props and re-renders the whole detail
  // view. With this, the props only change when the list of threads (or
  // their latest-message identities) actually changes.
  const rawThreads = useMemo(() => groupIntoThreads(listEmails), [listEmails]);
  const prevThreadsRef = useRef<ThreadSummary[]>([]);
  const threads = useMemo(() => {
    const prev = prevThreadsRef.current;
    if (
      prev.length === rawThreads.length &&
      prev.every(
        (t, i) =>
          t.latestMessage.id === rawThreads[i].latestMessage.id &&
          t.latestMessage.threadId === rawThreads[i].latestMessage.threadId &&
          t.hasUnread === rawThreads[i].hasUnread,
      )
    ) {
      return prev;
    }
    prevThreadsRef.current = rawThreads;
    return rawThreads;
  }, [rawThreads]);
  const threadIds = useMemo(
    () => threads.map((t) => t.latestMessage.threadId || t.latestMessage.id),
    [threads],
  );

  const paneOpen = paneLayout !== null;
  useEffect(() => {
    if (!paneOpen || !threadId) return;
    const open = threads.find(
      (thread) =>
        (thread.latestMessage.threadId || thread.latestMessage.id) === threadId,
    );
    if (open) setFocusedId(open.latestMessage.id);
  }, [paneOpen, threadId, threads]);

  const lastOpenThreadIdRef = useRef(threadId);
  const [closedThreadId, setClosedThreadId] = useState<string | null>(null);
  useEffect(() => {
    if (threadId) {
      lastOpenThreadIdRef.current = threadId;
      setClosedThreadId(null);
    } else if (lastOpenThreadIdRef.current) {
      setClosedThreadId(lastOpenThreadIdRef.current);
      lastOpenThreadIdRef.current = undefined;
    }
  }, [threadId]);
  const markedEmail = useMemo(() => {
    const email = threads.find(
      (thread) => thread.latestMessage.id === focusedId,
    )?.latestMessage;
    return email && !email.isDraft ? email : null;
  }, [threads, focusedId]);
  const openMarkedEmail = useCallback(
    (email: EmailMessage) => {
      const target = email.threadId || email.id;
      setSelectedIds(new Set());
      void ensureThread(target, email.accountEmail).catch(() => {});
      handleOptimisticThreadNavigation(target, email.accountEmail);
      void navigate(
        mailThreadHref(view, target, searchParams, email.accountEmail),
      );
    },
    [handleOptimisticThreadNavigation, navigate, searchParams, view],
  );

  useEffect(() => {
    if (
      optimisticThread &&
      threads.length > 0 &&
      !threads.some(
        (thread) =>
          (thread.latestMessage.threadId || thread.latestMessage.id) ===
            optimisticThread.id &&
          (optimisticThread.accountEmail === null ||
            thread.latestMessage.accountEmail?.toLowerCase() ===
              optimisticThread.accountEmail.toLowerCase()),
      )
    ) {
      setOptimisticThread(undefined);
    }
  }, [optimisticThread, threads]);

  const handleCompose = useCallback(
    (email: EmailMessage, mode: "reply" | "replyAll" | "forward") => {
      if (mode === "forward") {
        compose.open(buildForwardDraft(email, myEmails));
        return;
      }
      compose.open(
        buildReplyDraft(email, myEmails, { replyAll: mode === "replyAll" }),
      );
    },
    [compose, myEmails],
  );

  const handleDraftOpen = useCallback(
    (email: EmailMessage) => {
      compose.open({
        to: email.to.map((r) => r.email).join(", "),
        cc: email.cc?.map((r) => r.email).join(", ") ?? "",
        bcc: email.bcc?.map((r) => r.email).join(", ") ?? "",
        subject: email.subject === "(no subject)" ? "" : email.subject,
        body: email.body,
        attachments: savedEmailDraftAttachments(email),
        mode: "compose",
        replyToId: (email as any).replyToId,
        replyToThreadId: (email as any).replyToThreadId,
        ...savedEmailDraftMetadata(email),
      });
    },
    [compose],
  );

  const isMobile = useIsMobile();
  const hasThread = !!threadId;
  const isInboxZero = shouldShowInboxZero({
    view,
    activeLabel,
    hasEmailData,
    isLoading: emailListLoading,
    isError,
    hasThread,
    searchQuery,
    isSavedFilter: Boolean(activeSavedFilter),
    isFiltered: Boolean(view === "inbox" && listFilter),
    threadCount: threads.length,
    hasNextPage: Boolean(hasNextPage || hasOlderInbox),
    hasAccountErrors: Boolean(accountErrors?.length),
  });
  const [sidebarContactEmail, setSidebarContactEmail] = useState<
    string | undefined
  >();

  useEffect(() => {
    setSidebarContactEmail(undefined);
  }, [threadId]);

  const contactEmailId = threadId ?? focusedId ?? undefined;

  if (isError && !hasThread && threads.length === 0) {
    const message = emailsError?.message ?? "";
    const needsGoogleConnection =
      /No Google account connected|GOOGLE_CLIENT_ID|GOOGLE_CLIENT_SECRET/i.test(
        message,
      );
    if (
      needsGoogleConnection ||
      (!googleStatus.isLoading && googleStatus.data?.connected === false)
    ) {
      return <GoogleConnectBanner variant="hero" />;
    }
  }

  if (isInboxZero) {
    return <InboxZero />;
  }

  const emailList = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1">
        <EmailList
          emails={listEmails}
          sections={draftSections}
          topSection={requestedSection}
          headerActions={draftsHeaderActions}
          focusedId={focusedId}
          setFocusedId={setFocusedId}
          selectedIds={selectedIds}
          setSelectedIds={setSelectedIds}
          onCompose={handleCompose}
          onArchived={setLastArchivedId}
          onDraftOpen={handleDraftOpen}
          onNavigateThread={handleOptimisticThreadNavigation}
          isLoading={emailListLoading}
          isFetching={isFetching}
          isPlaceholderData={
            isInboxView
              ? inboxThreads.isPlaceholderData
              : emailsIsPlaceholderData
          }
          emailsError={emailsError}
          accountErrors={accountErrors}
          read={listRead}
          labels={
            isInboxView ? (inboxMetadata?.labels ?? EMPTY_LABELS) : undefined
          }
          refetchEmails={refetchEmails}
          hasNextPage={hasNextPage}
          reachedCap={isInboxView && inboxReachedCap}
          fetchNextPage={fetchNextPage}
          isFetchingNextPage={isFetchingNextPage}
          isFetchNextPageError={isFetchNextPageError}
          sortMode={sortMode}
          showPrioritySort={showPrioritySort}
          jevConfigured={jevConfigured}
          priorityProviderIdentity={
            jevAvailability.data?.providerIdentity ?? "unavailable"
          }
          jevAvailabilityLoading={
            jevAvailability.isLoading || jevAvailability.isFetching
          }
          jevAvailabilityError={jevAvailability.isError}
          onJevConnected={onJevAvailabilityChange}
          onJevRetry={onJevAvailabilityChange}
          onSortModeChange={changeSortMode}
          filterControl={inboxFilterControl}
          emptyHintKey={
            listFilter
              ? (INBOX_FILTER_EMPTY_HINTS.get(listFilter) ??
                "mail.empty.default")
              : undefined
          }
          readingPane={paneLayout !== null}
          keyboardEnabled={!(paneLayout && hasThread)}
          onThreadOrderChange={setListThreadIds}
        />
      </div>
      {hasOlderInbox && (
        <button
          type="button"
          disabled={loadingOlder}
          onClick={() => void loadOlderInbox()}
          className="shrink-0 border-t border-border/30 px-4 py-2 text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
        >
          {t(loadingOlder ? "mail.empty.loadingMore" : "mail.empty.loadOlder")}
        </button>
      )}
    </div>
  );
  const showPaneList = paneLayout !== null && !(hasThread && isMaximized);
  const contactPanelDisplay = paneLayout
    ? paneLayout.showSidePanel
      ? "flex"
      : null
    : "mail-contact-side-panel hidden";

  return (
    <div ref={readingPane.containerRef} className="flex flex-1 overflow-hidden">
      {readingPane.layout && (
        <>
          {paneLayout && showPaneList && (
            <div
              ref={paneListRef}
              style={{ width: paneLayout.listWidth }}
              className="flex shrink-0 flex-col overflow-hidden"
            >
              {emailList}
            </div>
          )}
          {paneLayout && showPaneList && (
            <ReadingPaneDivider
              listRef={paneListRef}
              width={paneLayout.listWidth}
              minWidth={paneLayout.listMinWidth}
              maxWidth={paneLayout.listMaxWidth}
              onCommit={readingPane.commitListWidth}
            />
          )}
          {!paneLayout && hasThread && !isMobile && !isMaximized && (
            <ThreadListSidebar
              emails={listEmails}
              activeThreadId={threadId}
              view={view}
              searchParams={searchParams}
              selectedIds={selectedIds}
              setSelectedIds={setSelectedIds}
              onNavigateThread={handleOptimisticThreadNavigation}
            />
          )}
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            {hasThread ? (
              <EmailThread
                activeThreadId={threadId}
                activeThreadAccountEmail={
                  optimisticThread === undefined
                    ? undefined
                    : (optimisticThread?.accountEmail ?? null)
                }
                onArchived={setLastArchivedId}
                emailIds={
                  showPaneList && listThreadIds ? listThreadIds : threadIds
                }
                threads={threads}
                selectedIds={selectedIds}
                setSelectedIds={setSelectedIds}
                onContactSelect={setSidebarContactEmail}
                onNavigateThread={handleOptimisticThreadNavigation}
                isMaximized={isMaximized}
                onToggleMaximize={() => setIsMaximized((v) => !v)}
                variant={showPaneList ? "pane" : "full"}
              />
            ) : paneLayout ? (
              <ReadingPaneEmpty
                marked={markedEmail}
                reopening={
                  !!markedEmail &&
                  (markedEmail.threadId || markedEmail.id) === closedThreadId
                }
                onOpen={openMarkedEmail}
              />
            ) : (
              emailList
            )}
          </div>

          {contactPanelDisplay && !(hasThread && isMaximized) && (
            <div
              className={cn(
                contactPanelDisplay,
                "w-[260px] shrink-0 flex-col border-s border-border/30 bg-muted/50 dark:bg-[var(--mail-sidebar-surface)]",
              )}
            >
              {emailListLoading ? (
                <ContactPanelSkeleton />
              ) : (
                <ContactPanel
                  emailId={contactEmailId}
                  contactEmail={sidebarContactEmail}
                  emails={emails}
                  allowEmailSearch={
                    !isInboxView ||
                    (googleStatus.isSuccess && !isGoogleConnected)
                  }
                />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
