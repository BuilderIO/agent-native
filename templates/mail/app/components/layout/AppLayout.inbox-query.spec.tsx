// @vitest-environment happy-dom

import type { ListInboxThreadsResult } from "@shared/inbox-threads";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";

const mocks = vi.hoisted(() => ({
  callActionWithRetry: vi.fn(),
  callAction: vi.fn(),
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  callAction: mocks.callAction,
  callActionWithRetry: mocks.callActionWithRetry,
  currentActionQueryCacheBinding: () => undefined,
  getBrowserTabId: () => "tab-1",
  recordActionQueryBrowserPersist: () => {},
  useActionMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn() }),
  useActionQuery: () => ({
    data: undefined,
    isLoading: false,
    isSuccess: false,
    isError: false,
  }),
  useActionQueryCanFetch: () => true,
}));

vi.mock("@agent-native/core/client/host", () => ({
  agentNativeApiDisabledReason: () => undefined,
}));

vi.mock("@agent-native/core/client/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("@agent-native/core/client/api-path", () => ({
  agentNativePath: (p: string) => p,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
  useFormatters: () => ({
    formatDate: (v: string) => v,
    formatNumber: (v: number) => String(v),
  }),
}));

vi.mock("@agent-native/core/client/integrations", () => ({
  startWorkspaceProviderOAuth: vi.fn(),
}));

vi.mock("@agent-native/core/client/use-after-paint", () => ({
  scheduleAfterStartup: () => () => {},
}));

vi.mock("@agent-native/core/client/use-session", () => ({
  useSession: () => ({
    session: { authUserId: "user-1", email: "qa@example.com" },
  }),
}));

vi.mock("@agent-native/toolkit/app/chat", () => ({
  AgentSidebar: ({ children }: { children?: ReactNode }) => <>{children}</>,
  AgentToggleButton: () => null,
  focusAgentChat: vi.fn(),
}));

vi.mock("@agent-native/toolkit/app/notifications", () => ({
  NotificationsBell: () => null,
}));

vi.mock("@agent-native/toolkit/app/org", () => ({
  InvitationBanner: () => null,
}));

vi.mock("@agent-native/toolkit/app/shared", () => ({
  CommandMenu: () => null,
  RouterSidebarLink: ({ children }: { children?: ReactNode }) => (
    <>{children}</>
  ),
}));

vi.mock("@/components/email/EmailList", () => ({
  EmailList: () => <div data-testid="email-list" />,
  InboxZero: () => null,
}));

vi.mock("@/components/email/EmailThread", () => ({
  EmailThread: () => null,
}));

vi.mock("@/components/email/InboxFilterMenu", () => ({
  InboxFilterMenu: () => null,
}));

vi.mock("@/components/email/IntegrationsSidebar", () => ({
  IntegrationsSidebar: () => null,
}));

vi.mock("@/components/email/ReadingPaneDivider", () => ({
  ReadingPaneDivider: () => null,
}));

vi.mock("@/components/email/RequestedDrafts", () => ({
  DraftsHeaderActions: () => null,
  RequestedDrafts: () => null,
}));

vi.mock("@/components/email/DraftConflictPrompt", () => ({
  DraftConflictPrompt: () => null,
}));

vi.mock("@/components/email/LabelPicker", () => ({
  LabelPicker: () => null,
  useApplyLabel: () => ({ mutate: vi.fn() }),
}));

vi.mock("@/components/email/SnoozeModal", () => ({
  SnoozeModal: () => null,
}));

vi.mock("@/components/GoogleConnectBanner", () => ({
  GoogleConnectBanner: () => null,
}));

vi.mock("@/components/onboarding/AiInboxSetup", () => ({
  AiInboxSetup: () => null,
}));

vi.mock("@/components/layout/MailSidebar", () => ({
  MailSidebar: () => null,
}));

vi.mock("@/components/layout/SearchBar", () => ({
  SearchBar: () => null,
}));

vi.mock("@/components/layout/HeaderActions", () => ({
  HeaderActions: () => null,
  useHeaderActions: () => null,
}));

vi.mock("@/hooks/use-automations", () => ({
  useAutomations: () => ({ data: [] }),
}));

vi.mock("@/hooks/use-compose-state", () => ({
  FOCUS_COMPOSE_DRAFT_EVENT: "focus-compose",
  DRAFT_DELETE_FAILED_EVENT: "draft-delete-failed",
  DRAFT_SAVE_FAILED_EVENT: "draft-save-failed",
  applyDraftSaveResult: vi.fn(),
  useComposeState: () => ({
    drafts: [],
    openCompose: vi.fn(),
    closeCompose: vi.fn(),
    updateDraft: vi.fn(),
    activeDraftId: null,
    setActiveDraftId: vi.fn(),
  }),
}));

vi.mock("@/hooks/use-copy-email-link", () => ({
  useCopyEmailLink: () => vi.fn(),
}));

vi.mock("@/hooks/use-draft-queue", () => ({
  useQueuedDraftCount: () => ({ count: 0, isLoading: false, isError: false }),
  useQueuedDrafts: () => ({
    drafts: [],
    count: 0,
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/hooks/use-google-auth", () => ({
  useGoogleAuthStatus: () => ({
    data: { connected: true, accounts: [{ email: "qa@example.com" }] },
    isSuccess: true,
    isLoading: false,
  }),
  useGoogleAuthUrl: () => ({ mutateAsync: vi.fn() }),
  useDisconnectGoogle: () => ({ mutate: vi.fn() }),
}));

vi.mock("@/hooks/use-emails", () => ({
  EMPTY_LABELS: [],
  LABELS_QUERY_KEY: ["action", "list-labels"],
  useLabels: () => ({ data: [], accountErrors: undefined }),
  useSettings: () => ({
    data: {
      email: "qa@example.com",
      combineInbox: false,
      showAllTab: true,
      pinnedLabels: [],
      savedFilters: [],
      labelAliases: {},
    },
    isLoading: false,
    isError: false,
  }),
  useUpdateSettings: () => ({ mutate: vi.fn() }),
  useEmails: () => ({
    data: [],
    isLoading: false,
    isFetching: false,
    isError: false,
    hasNextPage: false,
    fetchNextPage: vi.fn(),
    isFetchingNextPage: false,
  }),
  useMarkThreadRead: () => ({ mutate: vi.fn() }),
  useReportSpam: () => ({ mutate: vi.fn() }),
  useBlockSender: () => ({ mutate: vi.fn() }),
  useMuteThread: () => ({ mutate: vi.fn() }),
  markExternalEmailRefresh: vi.fn(),
}));

vi.mock("@/hooks/use-navigation-state", () => ({
  useNavigationState: () => ({
    sync: vi.fn(),
    command: { data: undefined },
    clearCommand: vi.fn(),
  }),
}));

vi.mock("@/hooks/use-reading-pane", () => ({
  useReadingPane: () => ({
    readingPane: false,
    setReadingPane: vi.fn(),
    listWidth: 400,
    setListWidth: vi.fn(),
  }),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("@/hooks/use-keyboard-shortcuts", () => ({
  shouldCycleMailTab: () => false,
  useKeyboardShortcuts: vi.fn(),
  useSequenceShortcuts: vi.fn(),
}));

vi.mock("@/hooks/use-undo", () => ({
  runUndo: vi.fn(),
}));

vi.mock("@/hooks/use-inbox-threads", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/hooks/use-inbox-threads")>();
  return {
    ...actual,
    useInboxSyncPoller: () => ({ data: undefined }),
  };
});

import { AppLayout } from "@/components/layout/AppLayout";
import {
  applyInboxMutationOverlay,
  INBOX_THREADS_QUERY_KEY,
  inboxFirstPageInput,
  inboxThreadsQueryKey,
  removeInboxThreadsOptimistic,
  settleInboxMutationIfObserved,
} from "@/hooks/use-inbox-threads";
import { InboxPage } from "@/pages/InboxPage";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  mocks.callActionWithRetry.mockReset();
  mocks.callAction.mockReset();
});

describe("AppLayout and InboxPage inbox query deduplication", () => {
  it("shares one list-inbox-threads query with includePreviews:false across AppLayout and InboxPage", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          new Response("{}", {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
        ),
      ),
    );
    const payload: ListInboxThreadsResult = {
      tabs: [
        {
          id: "__inbox_all__",
          kind: "all",
          name: "All",
          total: 1,
          unread: 1,
        },
      ],
      activeTabId: "__inbox_all__",
      items: [],
      tabPreviews: {},
      total: 1,
      complete: true,
      syncing: false,
      accounts: [],
      labels: [],
    };
    mocks.callActionWithRetry.mockResolvedValue(payload);

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <MemoryRouter initialEntries={["/inbox?tab=__inbox_all__"]}>
            <AppLayout>
              <InboxPage />
            </AppLayout>
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(mocks.callActionWithRetry).toHaveBeenCalled());
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    const listCalls = mocks.callActionWithRetry.mock.calls.filter(
      ([name]) => name === "list-inbox-threads",
    );
    expect(listCalls).toHaveLength(1);
    expect(listCalls[0]?.[1]).toMatchObject({
      tab: "__inbox_all__",
      limit: 50,
      offset: 0,
      includePreviews: false,
    });

    queryClient.clear();
  });
  it("keeps one cache key across /inbox redirect so archiving settles and a new reply reappears", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          new Response("{}", {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
        ),
      ),
    );
    const threadItem = {
      id: "msg-1",
      threadId: "thread-1",
      from: { name: "Ada", email: "ada@example.com" },
      to: [{ name: "QA", email: "qa@example.com" }],
      subject: "Reappear test",
      snippet: "first message",
      body: "",
      date: "2026-12-27T10:00:00.000Z",
      isRead: false,
      isStarred: false,
      isArchived: false,
      isTrashed: false,
      labelIds: ["inbox"],
      accountEmail: "qa@example.com",
      messageCount: 1,
      unreadCount: 1,
      messageIds: ["msg-1"],
      isAutomated: false,
    };
    const makePayload = (
      items: (typeof threadItem)[],
    ): ListInboxThreadsResult => ({
      tabs: [
        {
          id: "__inbox_all__",
          kind: "all",
          name: "All",
          total: items.length,
          unread: items.filter((i) => !i.isRead).length,
        },
      ],
      activeTabId: "__inbox_all__",
      items,
      tabPreviews: {},
      total: items.length,
      complete: true,
      syncing: false,
      accounts: [],
      labels: [],
    });

    mocks.callActionWithRetry
      .mockResolvedValueOnce(makePayload([threadItem]))
      .mockResolvedValueOnce(makePayload([]))
      .mockResolvedValueOnce(
        makePayload([
          {
            ...threadItem,
            id: "msg-2",
            messageCount: 2,
            snippet: "new reply",
          },
        ]),
      );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <MemoryRouter initialEntries={["/inbox"]}>
            <AppLayout>
              <InboxPage />
            </AppLayout>
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    );

    const resolvedKey = inboxThreadsQueryKey(
      inboxFirstPageInput({ tab: "__inbox_all__", accountEmails: undefined }),
    );
    await waitFor(() =>
      expect(
        queryClient.getQueryData<ListInboxThreadsResult>(resolvedKey)?.items,
      ).toHaveLength(1),
    );
    await waitFor(() =>
      expect(
        queryClient.getQueriesData({ queryKey: INBOX_THREADS_QUERY_KEY }),
      ).toHaveLength(1),
    );

    const mutationId = removeInboxThreadsOptimistic(
      queryClient,
      new Set(["thread-1"]),
    );
    await queryClient.invalidateQueries({
      queryKey: INBOX_THREADS_QUERY_KEY,
      refetchType: "active",
    });
    await waitFor(() =>
      expect(mocks.callActionWithRetry).toHaveBeenCalledTimes(2),
    );
    settleInboxMutationIfObserved(queryClient, mutationId);

    await queryClient.invalidateQueries({
      queryKey: INBOX_THREADS_QUERY_KEY,
      refetchType: "active",
    });
    await waitFor(() =>
      expect(mocks.callActionWithRetry).toHaveBeenCalledTimes(3),
    );

    const raw = queryClient.getQueryData<ListInboxThreadsResult>(resolvedKey);
    if (!raw) throw new Error("expected resolved inbox data");
    const overlaid = applyInboxMutationOverlay(queryClient, raw);
    expect(overlaid.items.map((i) => i.threadId)).toEqual(["thread-1"]);

    queryClient.clear();
  });
});
