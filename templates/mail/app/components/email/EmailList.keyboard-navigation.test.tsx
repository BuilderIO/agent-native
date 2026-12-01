// @vitest-environment happy-dom

import { AI_PRIORITY_MAX_EMAILS } from "@shared/ai-priority";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import {
  isValidElement,
  useCallback,
  useState,
  type ReactElement,
} from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  scrollToIndex: vi.fn(),
  trash: vi.fn(),
  searchQuery: "",
  urlSearch: "",
  virtualStart: 0,
  virtualWindowSize: Number.POSITIVE_INFINITY,
  freezeVirtualStart: false,
  scrollRect: null as { width: number; height: number } | null,
  view: "all",
  threadId: undefined as string | undefined,
  headerActions: null as unknown,
  priorityToast: vi.fn(),
  priorityRequest: vi.fn(),
  priorityFeedback: vi.fn(),
  priorityToastError: vi.fn(),
  confirmUncertainScheduled: vi.fn(),
  retryUncertainScheduled: vi.fn(),
  automations: [] as unknown[],
  queryClient: {
    getQueryData: vi.fn(),
    setQueryData: vi.fn(),
    invalidateQueries: vi.fn(),
  },
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useFormatters: () => ({
    formatDate: (date: number) => new Date(date).toISOString(),
  }),
  useT: () => (key: string, params?: { time?: string }) =>
    params?.time === undefined ? key : `${key} ${params.time}`,
}));

vi.mock("sonner", () => ({
  toast: Object.assign(mocks.priorityToast, {
    error: mocks.priorityToastError,
    info: vi.fn(),
  }),
}));

vi.mock("@agent-native/core/client/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => mocks.queryClient,
}));

vi.mock("@tanstack/react-virtual", () => ({
  useVirtualizer: vi.fn(({ count }: { count: number }) => ({
    getVirtualItems: () => {
      const start = Math.min(mocks.virtualStart, count);
      const end = Math.min(count, start + mocks.virtualWindowSize);
      return Array.from({ length: end - start }, (_, offset) => {
        const index = start + offset;
        return {
          index,
          key: `synthetic-row-${index}`,
          start: index * 48,
        };
      });
    },
    getTotalSize: () => count * 48,
    get scrollOffset() {
      return Math.min(mocks.virtualStart, count) * 48;
    },
    scrollRect: mocks.scrollRect,
    getVirtualItemForOffset: (offset: number) =>
      count === 0
        ? undefined
        : { index: Math.min(count - 1, Math.floor(offset / 48)) },
    measureElement: vi.fn(),
    scrollToIndex: (index: number, options?: { align: string }) => {
      mocks.scrollToIndex(index, options);
      if (
        Number.isFinite(mocks.virtualWindowSize) &&
        !mocks.freezeVirtualStart
      ) {
        mocks.virtualStart = Math.max(
          0,
          index - Math.floor(mocks.virtualWindowSize / 2),
        );
      }
    },
  })),
}));

vi.mock("react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
  useNavigate: () => mocks.navigate,
  useParams: () => ({ view: mocks.view, threadId: mocks.threadId }),
  useSearchParams: () => [
    new URLSearchParams(
      mocks.searchQuery ? { q: mocks.searchQuery } : mocks.urlSearch,
    ),
  ],
}));

vi.mock("@/components/layout/HeaderActions", () => ({
  useSetHeaderActions: (actions: unknown) => {
    mocks.headerActions = actions;
  },
}));

vi.mock("@/components/GoogleConnectBanner", () => ({
  GoogleConnectBanner: () => null,
}));

vi.mock("@/components/email/AiFilterDialog", () => ({
  AiFilterDialog: () => null,
}));

vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => children,
  TooltipContent: ({ children }: { children: React.ReactNode }) => children,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("@/components/ui/alert-dialog", async () => {
  const React = await import("react");
  const PassThrough = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children);
  return {
    AlertDialog: ({
      open,
      children,
    }: {
      open: boolean;
      children?: React.ReactNode;
    }) =>
      open ? React.createElement("div", { role: "dialog" }, children) : null,
    AlertDialogAction: ({
      children,
      onClick,
    }: {
      children?: React.ReactNode;
      onClick?: () => void;
    }) => React.createElement("button", { onClick }, children),
    AlertDialogCancel: PassThrough,
    AlertDialogContent: PassThrough,
    AlertDialogDescription: PassThrough,
    AlertDialogFooter: PassThrough,
    AlertDialogHeader: PassThrough,
    AlertDialogTitle: PassThrough,
  };
});

vi.mock("@/components/ui/dropdown-menu", async () => {
  const React = await import("react");
  const PassThrough = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children);
  return {
    DropdownMenu: PassThrough,
    DropdownMenuContent: PassThrough,
    DropdownMenuItem: ({
      children,
      onSelect,
    }: {
      children?: React.ReactNode;
      onSelect?: () => void;
    }) => React.createElement("button", { onClick: onSelect }, children),
    DropdownMenuLabel: PassThrough,
    DropdownMenuSeparator: () => null,
    DropdownMenuSub: PassThrough,
    DropdownMenuSubContent: PassThrough,
    DropdownMenuSubTrigger: PassThrough,
    DropdownMenuTrigger: PassThrough,
  };
});

vi.mock("@/hooks/use-account-filter", () => ({
  useAccountFilter: () => ({ activeAccounts: new Set(), allAccounts: [] }),
}));

vi.mock("@/hooks/use-ai-priority", () => ({
  useAiPriority: () => ({
    isPending: false,
    mutateAsync: mocks.priorityRequest,
  }),
}));

vi.mock("@/hooks/use-ai-priority-feedback", () => ({
  useAiPriorityFeedback: () => ({
    mutateAsync: mocks.priorityFeedback,
  }),
}));

vi.mock("@/hooks/use-automations", () => ({
  useAutomations: () => ({ data: mocks.automations, isFetching: false }),
}));

vi.mock("@/hooks/use-emails", () => {
  const mutation = () => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    createSuppressionToken: vi.fn(() => ({ ids: new Map() })),
    getSuppressionIds: vi.fn(() => []),
  });
  return {
    EMPTY_LABELS: [],
    MoveEmailPartialFailure: class MoveEmailPartialFailure extends Error {},
    LabelEmailPartialFailure: class LabelEmailPartialFailure extends Error {},
    releaseSuppressionClaims: vi.fn(),
    useEmails: () => ({ data: [] }),
    useLabels: () => ({ data: [] }),
    useSettings: () => ({ data: undefined }),
    useUpdateSettings: mutation,
    useMarkRead: mutation,
    useMarkThreadRead: mutation,
    useToggleStar: mutation,
    useUnstarThread: mutation,
    useArchiveEmail: mutation,
    useUnarchiveEmail: mutation,
    useTrashEmail: () => ({
      mutate: mocks.trash,
      mutateAsync: vi.fn(),
      createSuppressionToken: vi.fn(() => ({ ids: new Map() })),
      getSuppressionIds: vi.fn(() => []),
    }),
    useUntrashEmail: mutation,
    useBulkArchiveEmails: mutation,
    useBulkTrashEmails: mutation,
    useBulkToggleStar: mutation,
    useBulkMarkRead: mutation,
    useMoveEmail: mutation,
    useLabelEmail: mutation,
    useCreateLabel: mutation,
  };
});

vi.mock("@/hooks/use-scheduled-jobs", () => ({
  useDeleteScheduledJob: () => ({ mutate: vi.fn() }),
  useSendScheduledJobNow: () => ({ mutate: vi.fn() }),
  useConfirmUncertainScheduledEmail: () => ({ mutate: vi.fn() }),
  useRetryUncertainScheduledEmail: () => ({
    mutate: mocks.retryUncertainScheduled,
  }),
}));

vi.mock("@/hooks/use-undo", () => ({
  setUndoAction: vi.fn(() => vi.fn()),
  setUndoToastId: vi.fn(),
  UNDO_DURATION: 10_000,
}));

vi.mock("@/lib/thread-cache", () => ({
  ensureThread: vi.fn(() => Promise.resolve([])),
  THREAD_PREFETCH_INTENT_MS: 75,
  warmThreads: vi.fn(),
}));

import { ensureThread, warmThreads } from "@/lib/thread-cache";

import { EmailList, rememberPriorityScore } from "./EmailList";

const messages = ["first", "middle", "last"].map((id, index) => ({
  id,
  threadId: `thread-${id}`,
  from: { name: `Sender ${id}`, email: `${id}@example.test` },
  to: [{ name: "Synthetic User", email: "user@example.test" }],
  subject: `Subject ${id}`,
  snippet: `Snippet ${id}`,
  body: `Body ${id}`,
  date: new Date(Date.UTC(2026, 0, 3 - index)).toISOString(),
  isRead: true,
  isStarred: false,
  isArchived: false,
  isTrashed: false,
  labelIds: [],
  accountEmail: "synthetic@example.test",
}));

function Harness({
  emails = messages,
  onCompose,
  accountErrors,
  read,
  emailsError,
  isLoading,
  isFetching,
  isPlaceholderData,
  refetchEmails,
  hasNextPage,
  reachedCap,
  isFetchingNextPage,
  showPrioritySort,
  initialFocusedId = "first",
  jevConfigured = showPrioritySort,
  jevAvailabilityError,
  priorityProviderIdentity,
  onJevConnected,
  onJevRetry,
  sortMode,
  readingPane,
  keyboardEnabled,
  onThreadOrderChange,
  fetchNextPage,
}: {
  emails?: React.ComponentProps<typeof EmailList>["emails"];
  onCompose?: React.ComponentProps<typeof EmailList>["onCompose"];
  accountErrors?: React.ComponentProps<typeof EmailList>["accountErrors"];
  read?: React.ComponentProps<typeof EmailList>["read"];
  emailsError?: React.ComponentProps<typeof EmailList>["emailsError"];
  isLoading?: boolean;
  isFetching?: boolean;
  isPlaceholderData?: boolean;
  refetchEmails?: React.ComponentProps<typeof EmailList>["refetchEmails"];
  hasNextPage?: boolean;
  reachedCap?: boolean;
  isFetchingNextPage?: boolean;
  showPrioritySort?: boolean;
  initialFocusedId?: string | null;
  jevConfigured?: boolean;
  jevAvailabilityError?: boolean;
  priorityProviderIdentity?: string;
  onJevConnected?: React.ComponentProps<typeof EmailList>["onJevConnected"];
  onJevRetry?: React.ComponentProps<typeof EmailList>["onJevRetry"];
  sortMode?: "newest" | "priority";
  readingPane?: boolean;
  keyboardEnabled?: boolean;
  onThreadOrderChange?: (threadIds: string[]) => void;
  fetchNextPage?: () => Promise<unknown>;
}) {
  const [focusedId, setFocusedId] = useState<string | null>(initialFocusedId);
  const [selectedIds, setSelectedIds] = useState(new Set<string>());
  return (
    <>
      <input aria-label="Synthetic input" />
      <output aria-label="Focused id">{focusedId}</output>
      <EmailList
        emails={emails}
        isLoading={isLoading ?? false}
        isFetching={isFetching}
        isPlaceholderData={isPlaceholderData}
        emailsError={emailsError}
        focusedId={focusedId}
        setFocusedId={setFocusedId}
        selectedIds={selectedIds}
        setSelectedIds={setSelectedIds}
        onCompose={onCompose}
        refetchEmails={refetchEmails}
        accountErrors={accountErrors}
        read={read}
        hasNextPage={hasNextPage}
        reachedCap={reachedCap}
        isFetchingNextPage={isFetchingNextPage}
        showPrioritySort={showPrioritySort}
        jevConfigured={jevConfigured}
        jevAvailabilityError={jevAvailabilityError}
        priorityProviderIdentity={priorityProviderIdentity}
        onJevConnected={onJevConnected}
        onJevRetry={onJevRetry}
        sortMode={sortMode}
        readingPane={readingPane}
        keyboardEnabled={keyboardEnabled}
        onThreadOrderChange={onThreadOrderChange}
        fetchNextPage={fetchNextPage}
      />
    </>
  );
}

function rows() {
  return screen.queryAllByRole("row");
}

function press(key: string, shiftKey = false) {
  fireEvent.keyDown(window, { key, shiftKey });
}

function hasPrioritySortOption(node: unknown): boolean {
  if (Array.isArray(node)) return node.some(hasPrioritySortOption);
  if (!isValidElement(node)) return false;
  const props = node.props as {
    children?: unknown;
    onSelect?: unknown;
    value?: unknown;
  };
  const isPriorityAction =
    props.value === "priority" ||
    (props.onSelect !== undefined &&
      hasText(props.children, "mail.sort.priority"));
  return isPriorityAction || hasPrioritySortOption(props.children);
}

function hasText(node: unknown, text: string): boolean {
  if (node === text) return true;
  if (Array.isArray(node)) return node.some((child) => hasText(child, text));
  if (!isValidElement(node)) return false;
  return hasText((node.props as { children?: unknown }).children, text);
}

interface HeaderElementProps {
  children?: unknown;
  open?: boolean;
  onSelect?: () => void;
  onConnected?: () => void;
}

function findElement(
  node: unknown,
  typeName: string,
): ReactElement<HeaderElementProps> | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, typeName);
      if (found) return found;
    }
    return undefined;
  }
  if (!isValidElement<HeaderElementProps>(node)) return undefined;
  if (typeof node.type === "function" && node.type.name === typeName) {
    return node;
  }
  return findElement(node.props.children, typeName);
}

describe("EmailList keyboard navigation interactions", () => {
  beforeEach(() => {
    mocks.navigate.mockReset();
    mocks.scrollToIndex.mockReset();
    mocks.trash.mockReset();
    mocks.searchQuery = "";
    mocks.urlSearch = "";
    mocks.virtualStart = 0;
    mocks.virtualWindowSize = Number.POSITIVE_INFINITY;
    mocks.freezeVirtualStart = false;
    mocks.scrollRect = null;
    mocks.view = "all";
    mocks.threadId = undefined;
    mocks.headerActions = null;
    mocks.automations = [];
    mocks.priorityToast.mockReset();
    mocks.queryClient = {
      getQueryData: vi.fn(),
      setQueryData: vi.fn(),
      invalidateQueries: vi.fn(),
    };
    mocks.priorityRequest
      .mockReset()
      .mockResolvedValue({ scores: [], failures: [] });
    mocks.priorityFeedback
      .mockReset()
      .mockResolvedValue({ totalVotes: 1, recentVotes: [] });
    mocks.priorityToastError.mockReset();
    mocks.confirmUncertainScheduled.mockReset();
    mocks.retryUncertainScheduled.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("waits for an explicit retry after a quota cooldown", async () => {
    vi.useFakeTimers();
    mocks.view = "inbox";
    const refetchEmails = vi.fn();
    const error = Object.assign(new Error("Gmail quota"), {
      status: 429,
      retryAfterMs: 15_000,
    });

    render(<Harness emailsError={error} refetchEmails={refetchEmails} />);
    const retryButton = screen.getByRole("button", {
      name: "mail.error.tryAgainIn",
    }) as HTMLButtonElement;
    expect(retryButton.disabled).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });

    expect(refetchEmails).not.toHaveBeenCalled();
    expect(retryButton.disabled).toBe(false);
    fireEvent.click(retryButton);
    expect(refetchEmails).toHaveBeenCalledOnce();
  });

  it("keeps the rows and shows a non-blocking notice while Gmail cools down", async () => {
    vi.useFakeTimers();
    mocks.view = "inbox";
    const refetchEmails = vi.fn();
    const cooldownUntil = Date.now() + 20_000;
    const staleSince = Date.now() - 60_000;

    render(
      <Harness
        read={{
          freshness: "cached",
          staleSince,
          cooldownUntil,
          retryAfterMs: 20_000,
        }}
        refetchEmails={refetchEmails}
      />,
    );

    expect(rows().length).toBeGreaterThan(0);
    const notice = screen
      .getByText(
        `mail.error.limitedListFrom ${new Date(staleSince).toISOString()}`,
      )
      .closest('[role="status"]');
    expect(notice?.textContent).toContain("mail.error.tryAgainIn");
    expect(
      screen.queryByRole("button", { name: "mail.error.tryAgainIn" }),
    ).toBeNull();

    // Nothing is requested while Gmail is cooling down...
    await act(async () => {
      await vi.advanceTimersByTimeAsync(19_000);
    });
    expect(refetchEmails).not.toHaveBeenCalled();
    // ...and one live read is requested once the named cooldown ends.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });
    expect(refetchEmails).toHaveBeenCalledOnce();
  });

  it("says mail may be missing when no update time is known", () => {
    mocks.view = "inbox";

    render(
      <Harness
        read={{
          freshness: "stale",
          cooldownUntil: Date.now() + 20_000,
          retryAfterMs: 20_000,
        }}
      />,
    );

    expect(screen.getByText("mail.error.limitedList")).toBeTruthy();
  });

  it("shows no notice for live rows", () => {
    mocks.view = "inbox";

    render(<Harness read={{ freshness: "live" }} />);

    expect(screen.queryByText(/mail\.error\.limitedList/)).toBeNull();
    expect(rows().length).toBeGreaterThan(0);
  });

  it("requires duplicate-risk confirmation before retrying an uncertain scheduled email", () => {
    mocks.view = "scheduled";
    const uncertainEmail = {
      ...messages[0],
      id: "scheduled-job-1",
      threadId: "scheduled-job-1",
      scheduledJobStatus: "uncertain" as const,
    };
    render(<Harness emails={[uncertainEmail]} />);

    const row = screen.getByRole("row");
    fireEvent.click(
      within(row).getByRole("button", {
        name: "mail.sendLater.sendNewCopy",
      }),
    );

    const confirmation = screen.getByRole("dialog");
    expect(confirmation.textContent).toContain(
      "mail.sendLater.confirmSendNewCopyDescription",
    );
    expect(mocks.retryUncertainScheduled).not.toHaveBeenCalled();

    fireEvent.click(
      within(confirmation).getByRole("button", {
        name: "mail.sendLater.sendNewCopy",
      }),
    );
    expect(mocks.retryUncertainScheduled).toHaveBeenCalledWith(
      { id: "job-1" },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it("shows a retry state for a gateway timeout even while the list is loading", () => {
    mocks.view = "inbox";
    const refetchEmails = vi.fn();
    const error = Object.assign(new Error("Gateway timeout"), { status: 504 });

    render(
      <Harness
        emails={[]}
        isLoading
        emailsError={error}
        refetchEmails={refetchEmails}
      />,
    );

    expect(screen.getByText("mail.error.loadTitle")).toBeTruthy();
    expect(screen.getByText("Gateway timeout")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "mail.error.tryAgain" }),
    ).toBeTruthy();
    expect(document.querySelector(".animate-pulse")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "mail.error.tryAgain" }),
    );
    expect(refetchEmails).toHaveBeenCalledOnce();
  });

  it("keeps Priority visible with a Jev connect action when unavailable", () => {
    mocks.view = "inbox";
    render(<Harness showPrioritySort={false} />);

    expect(hasPrioritySortOption(mocks.headerActions)).toBe(false);
    expect(
      findElement(mocks.headerActions, "JevConnectionMenuItem"),
    ).toBeTruthy();
    expect(
      findElement(mocks.headerActions, "JevConnectionDialog"),
    ).toBeUndefined();
  });

  it("keeps the AI provider dialog mounted when the sort menu goes away", () => {
    mocks.view = "inbox";
    const { rerender } = render(<Harness showPrioritySort={false} />);

    act(() =>
      findElement(
        mocks.headerActions,
        "JevConnectionMenuItem",
      )?.props.onSelect?.(),
    );
    const sortMenu = findElement(mocks.headerActions, "PassThrough");
    expect(findElement(sortMenu, "JevConnectionMenuItem")).toBeTruthy();
    expect(findElement(sortMenu, "JevConnectionDialog")).toBeUndefined();
    expect(
      findElement(mocks.headerActions, "JevConnectionDialog")?.props.open,
    ).toBe(true);

    rerender(<Harness showPrioritySort={false} emails={[]} isLoading />);
    expect(findElement(mocks.headerActions, "PassThrough")).toBeUndefined();
    expect(
      findElement(mocks.headerActions, "JevConnectionDialog")?.props.open,
    ).toBe(true);
  });

  it("keeps the AI provider dialog open until Priority can run", () => {
    mocks.view = "inbox";
    const onJevConnected = vi.fn();
    const { rerender } = render(
      <Harness showPrioritySort={false} onJevConnected={onJevConnected} />,
    );
    act(() =>
      findElement(
        mocks.headerActions,
        "JevConnectionMenuItem",
      )?.props.onSelect?.(),
    );

    act(() =>
      findElement(
        mocks.headerActions,
        "JevConnectionDialog",
      )?.props.onConnected?.(),
    );
    expect(onJevConnected).toHaveBeenCalledOnce();
    expect(
      findElement(mocks.headerActions, "JevConnectionDialog")?.props.open,
    ).toBe(true);

    rerender(<Harness showPrioritySort onJevConnected={onJevConnected} />);
    expect(
      findElement(mocks.headerActions, "JevConnectionDialog"),
    ).toBeUndefined();

    rerender(
      <Harness showPrioritySort={false} onJevConnected={onJevConnected} />,
    );
    expect(
      findElement(mocks.headerActions, "JevConnectionDialog"),
    ).toBeUndefined();
  });

  it("shows a retry menu item when Jev availability lookup fails", () => {
    mocks.view = "inbox";
    render(
      <Harness
        showPrioritySort={false}
        jevConfigured={false}
        jevAvailabilityError
      />,
    );

    expect(hasText(mocks.headerActions, "mail.error.tryAgain")).toBe(true);
    expect(
      findElement(mocks.headerActions, "JevConnectionMenuItem"),
    ).toBeUndefined();
  });

  it("keeps the active Priority option visible when availability lookup fails", () => {
    mocks.view = "inbox";
    render(
      <Harness
        showPrioritySort
        jevConfigured={false}
        jevAvailabilityError
        sortMode="priority"
      />,
    );

    expect(hasPrioritySortOption(mocks.headerActions)).toBe(true);
    expect(hasText(mocks.headerActions, "mail.error.tryAgain")).toBe(false);
    expect(
      findElement(mocks.headerActions, "JevConnectionMenuItem"),
    ).toBeUndefined();
  });

  it("shows Priority sort when Jev is configured", () => {
    mocks.view = "inbox";
    render(<Harness showPrioritySort />);

    expect(hasPrioritySortOption(mocks.headerActions)).toBe(true);
    expect(
      findElement(mocks.headerActions, "JevConnectionMenuItem"),
    ).toBeUndefined();
  });

  it("shows the localized provider setup message when Priority cannot run", async () => {
    mocks.view = "inbox";
    mocks.priorityRequest.mockRejectedValue(
      Object.assign(new Error("Connect an AI provider to use Priority sort."), {
        errorCode: "jev_not_enabled",
      }),
    );

    render(
      <Harness
        emails={messages.map((email) => ({ ...email, labelIds: ["inbox"] }))}
        showPrioritySort
        sortMode="priority"
      />,
    );

    await waitFor(() =>
      expect(mocks.priorityToastError).toHaveBeenCalledWith(
        "mail.sort.priorityProviderRequired",
      ),
    );
  });

  it("surfaces newly visible inbox emails while reusing their cached scores", async () => {
    mocks.view = "inbox";
    mocks.priorityRequest.mockImplementation(
      async ({
        emails,
      }: {
        emails: Array<{ id: string; accountEmail: string }>;
      }) => ({
        scores: emails.map(({ id, accountEmail }) => ({
          emailId: id,
          accountEmail,
          score: id === "middle" ? 0.9 : id === "last" ? 0.05 : 0.1,
        })),
        failures: [],
      }),
    );
    const firstTabEmails = [messages[0], messages[1]].map((email) => ({
      ...email,
      labelIds: ["inbox"],
    }));
    const secondTabEmails = [messages[0], messages[1], messages[2]].map(
      (email) => ({
        ...email,
        labelIds: ["inbox"],
      }),
    );
    const { rerender } = render(
      <Harness emails={firstTabEmails} showPrioritySort sortMode="priority" />,
    );

    await waitFor(() =>
      expect(rows()[0].textContent).toContain("Subject middle"),
    );
    rerender(
      <Harness emails={secondTabEmails} showPrioritySort sortMode="priority" />,
    );

    await waitFor(() =>
      expect(rows()[0].textContent).toContain("Subject middle"),
    );
    expect(rows()[1].textContent).toContain("Subject first");
    expect(rows()[2].textContent).toContain("Subject last");
    expect(
      screen.getByRole("button", { name: "mail.sort.priority 0.90" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "mail.sort.priority 0.10" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "mail.sort.priority 0.05" }),
    ).toBeTruthy();
    expect(mocks.priorityRequest).toHaveBeenLastCalledWith({
      emails: [expect.objectContaining({ id: "last" })],
    });
    rerender(
      <Harness emails={secondTabEmails} showPrioritySort sortMode="newest" />,
    );
    expect(
      screen.queryByRole("button", { name: "mail.sort.priority 0.90" }),
    ).toBeNull();
  });

  it("reports threads in the ranked order it shows them", async () => {
    mocks.view = "inbox";
    const onThreadOrderChange = vi.fn();
    mocks.priorityRequest.mockImplementationOnce(
      async ({
        emails,
      }: {
        emails: Array<{ id: string; accountEmail: string }>;
      }) => ({
        scores: emails.map(({ id, accountEmail }) => ({
          emailId: id,
          accountEmail,
          score: id === "last" ? 0.9 : 0.4,
        })),
        failures: [],
      }),
    );

    render(
      <Harness
        emails={messages.map((email) => ({ ...email, labelIds: ["inbox"] }))}
        showPrioritySort
        sortMode="priority"
        onThreadOrderChange={onThreadOrderChange}
      />,
    );

    await waitFor(() =>
      expect(onThreadOrderChange).toHaveBeenLastCalledWith([
        "thread-last",
        "thread-first",
        "thread-middle",
      ]),
    );
  });

  it("reports an unchanged order once while the page re-renders the list with fresh rows", () => {
    const reports: string[][] = [];
    function Page() {
      const [, setOrder] = useState<string[] | null>(null);
      const report = useCallback((threadIds: string[]) => {
        reports.push(threadIds);
        if (reports.length <= 5) setOrder(threadIds);
      }, []);
      return (
        <Harness
          emails={messages.map((email) => ({ ...email }))}
          onThreadOrderChange={report}
        />
      );
    }

    render(<Page />);

    expect(reports).toHaveLength(1);
  });

  it("ranks a newly scored message that enters the priority window", async () => {
    mocks.view = "inbox";
    mocks.virtualWindowSize = 3;
    const baseEmails = Array.from(
      { length: AI_PRIORITY_MAX_EMAILS + 1 },
      (_, index) => ({
        ...messages[index % messages.length],
        id: `email-${index}`,
        threadId: `thread-email-${index}`,
        subject: `Subject email-${index}`,
        date: new Date(Date.UTC(2026, 0, 20 - index)).toISOString(),
        labelIds: ["inbox"],
      }),
    );
    const newlyEligibleEmail = {
      ...baseEmails[baseEmails.length - 1]!,
      subject: "Subject newly-eligible",
    };
    mocks.priorityRequest
      .mockImplementationOnce(
        async ({
          emails,
        }: {
          emails: Array<{ id: string; accountEmail: string }>;
        }) => ({
          scores: emails.map(({ id, accountEmail }) => ({
            emailId: id,
            accountEmail,
            score: id === "email-0" ? 0.9 : 0.5,
          })),
          failures: [],
        }),
      )
      .mockImplementationOnce(
        async ({
          emails,
        }: {
          emails: Array<{ id: string; accountEmail: string }>;
        }) => ({
          scores: emails.map(({ id, accountEmail }) => ({
            emailId: id,
            accountEmail,
            score: id === `email-${AI_PRIORITY_MAX_EMAILS}` ? 0.99 : 0.4,
          })),
          failures: [],
        }),
      );

    const { rerender } = render(
      <Harness emails={baseEmails} showPrioritySort sortMode="priority" />,
    );
    await waitFor(() =>
      expect(rows()[0].textContent).toContain("Subject email-0"),
    );

    rerender(
      <Harness
        emails={[
          ...baseEmails.slice(0, AI_PRIORITY_MAX_EMAILS - 1),
          newlyEligibleEmail,
        ]}
        showPrioritySort
        sortMode="priority"
      />,
    );

    await waitFor(() =>
      expect(rows()[0].textContent).toContain("Subject newly-eligible"),
    );
    expect(mocks.priorityRequest).toHaveBeenLastCalledWith({
      emails: [
        expect.objectContaining({ id: `email-${AI_PRIORITY_MAX_EMAILS}` }),
      ],
    });
  });

  it("returns messages evicted from the priority window to chronological order", async () => {
    mocks.view = "inbox";
    mocks.virtualWindowSize = 4;
    const baseEmails = Array.from(
      { length: AI_PRIORITY_MAX_EMAILS + 1 },
      (_, index) => ({
        ...messages[index % messages.length],
        id: `email-${index}`,
        threadId: `thread-email-${index}`,
        subject: `Subject email-${index}`,
        date: new Date(Date.UTC(2026, 0, 20 - index)).toISOString(),
        labelIds: ["inbox"],
      }),
    );
    const newestEmail = {
      ...baseEmails[0]!,
      id: "newest-email",
      threadId: "thread-newest-email",
      subject: "Subject newest-email",
      date: new Date(Date.UTC(2026, 0, 21)).toISOString(),
    };
    mocks.priorityRequest
      .mockImplementationOnce(
        async ({
          emails,
        }: {
          emails: Array<{ id: string; accountEmail: string }>;
        }) => ({
          scores: emails.map(({ id, accountEmail }) => ({
            emailId: id,
            accountEmail,
            score: id === `email-${AI_PRIORITY_MAX_EMAILS - 1}` ? 0.99 : 0.2,
          })),
          failures: [],
        }),
      )
      .mockImplementationOnce(
        async ({
          emails,
        }: {
          emails: Array<{ id: string; accountEmail: string }>;
        }) => ({
          scores: emails.map(({ id, accountEmail }) => ({
            emailId: id,
            accountEmail,
            score: 0.8,
          })),
          failures: [],
        }),
      );

    const { rerender } = render(
      <Harness emails={baseEmails} showPrioritySort sortMode="priority" />,
    );
    await waitFor(() =>
      expect(rows()[0].textContent).toContain(
        `Subject email-${AI_PRIORITY_MAX_EMAILS - 1}`,
      ),
    );

    mocks.virtualStart = AI_PRIORITY_MAX_EMAILS - 2;
    mocks.freezeVirtualStart = true;
    rerender(
      <Harness
        emails={[newestEmail, ...baseEmails]}
        showPrioritySort
        sortMode="priority"
      />,
    );

    await waitFor(() => expect(mocks.priorityRequest).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(
        rows()
          .slice(-2)
          .map((row) => row.textContent),
      ).toEqual([
        expect.stringContaining(`Subject email-${AI_PRIORITY_MAX_EMAILS - 1}`),
        expect.stringContaining(`Subject email-${AI_PRIORITY_MAX_EMAILS}`),
      ]),
    );
  });

  it("ignores a frozen priority order while updated rules are rescored", async () => {
    mocks.view = "inbox";
    const inboxEmails = messages.map((email) => ({
      ...email,
      labelIds: ["inbox"],
    }));
    const importantRule = (condition: string, updatedAt: string) => ({
      id: "important-rule",
      domain: "mail",
      kind: "ai-filter",
      name: "AI important",
      condition,
      actions: [{ type: "label", labelName: "agent-native-important" }],
      enabled: true,
      updatedAt,
    });
    let resolveUpdatedScores!: (result: {
      failures: [];
      scores: Array<{
        emailId: string;
        accountEmail: string;
        score: number;
      }>;
    }) => void;
    mocks.automations = [importantRule("Prioritize the team", "1")];
    mocks.priorityRequest
      .mockResolvedValueOnce({
        failures: [],
        scores: inboxEmails.map((email) => ({
          emailId: email.id,
          accountEmail: email.accountEmail,
          score: email.id === "middle" ? 0.9 : 0.3,
        })),
      })
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveUpdatedScores = resolve;
        }),
      );

    const { rerender } = render(
      <Harness emails={inboxEmails} showPrioritySort sortMode="priority" />,
    );
    await waitFor(() =>
      expect(rows()[0].textContent).toContain("Subject middle"),
    );

    mocks.automations = [importantRule("Prioritize the team and clients", "2")];
    rerender(
      <Harness emails={inboxEmails} showPrioritySort sortMode="priority" />,
    );
    await waitFor(() => expect(mocks.priorityRequest).toHaveBeenCalledTimes(2));
    expect(rows()).toHaveLength(0);

    await act(async () => {
      resolveUpdatedScores({
        failures: [],
        scores: [
          {
            emailId: "first",
            accountEmail: "synthetic@example.test",
            score: 0.7,
          },
          {
            emailId: "middle",
            accountEmail: "synthetic@example.test",
            score: 0.4,
          },
          {
            emailId: "last",
            accountEmail: "synthetic@example.test",
            score: 0.1,
          },
        ],
      });
    });
    await waitFor(() =>
      expect(rows()[0].textContent).toContain("Subject first"),
    );
    expect(rows()[1].textContent).toContain("Subject middle");
    expect(rows()[2].textContent).toContain("Subject last");
  });

  it("keeps the ranked order while refreshed scores change", async () => {
    mocks.view = "inbox";
    const inboxEmails = messages.map((email) => ({
      ...email,
      labelIds: ["inbox"],
    }));
    mocks.priorityRequest
      .mockResolvedValueOnce({
        failures: [],
        scores: inboxEmails.map((email) => ({
          emailId: email.id,
          accountEmail: email.accountEmail,
          score: email.id === "first" ? 0.9 : email.id === "middle" ? 0.6 : 0.1,
        })),
      })
      .mockResolvedValueOnce({
        failures: [],
        scores: [
          {
            emailId: "first",
            accountEmail: "synthetic@example.test",
            score: 0.1,
          },
        ],
      })
      .mockResolvedValueOnce({
        failures: [],
        scores: [
          {
            emailId: "new",
            accountEmail: "synthetic@example.test",
            score: 0.99,
          },
        ],
      });

    const { rerender } = render(
      <Harness emails={inboxEmails} showPrioritySort sortMode="priority" />,
    );
    await waitFor(() =>
      expect(rows()[0].textContent).toContain("Subject first"),
    );

    rerender(
      <Harness
        emails={inboxEmails.map((email) =>
          email.id === "first" ? { ...email, subject: "Updated first" } : email,
        )}
        showPrioritySort
        sortMode="priority"
      />,
    );
    await waitFor(() => expect(mocks.priorityRequest).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(rows()[0].textContent).toContain("Updated first"),
    );

    expect(rows()[0].textContent).toContain("Updated first");
    expect(rows()[1].textContent).toContain("Subject middle");
    expect(rows()[2].textContent).toContain("Subject last");

    rerender(
      <Harness
        emails={[
          ...inboxEmails.map((email) =>
            email.id === "first"
              ? { ...email, subject: "Updated first" }
              : email,
          ),
          {
            ...inboxEmails[0],
            id: "new",
            threadId: "thread-new",
            subject: "Newest mail",
            date: new Date(Date.UTC(2026, 0, 4)).toISOString(),
          },
        ]}
        showPrioritySort
        sortMode="priority"
      />,
    );
    await waitFor(() => expect(mocks.priorityRequest).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(rows()[0].textContent).toContain("Newest mail"));
    expect(rows()[1].textContent).toContain("Updated first");
    expect(rows()[2].textContent).toContain("Subject middle");
    expect(rows()[3].textContent).toContain("Subject last");
  });

  it("does not roll back a newer priority vote when an older vote fails", async () => {
    mocks.view = "inbox";
    const inboxEmails = messages.map((email) => ({
      ...email,
      labelIds: ["inbox"],
    }));
    let rejectOlderVote!: (error: Error) => void;
    mocks.priorityRequest.mockResolvedValue({
      failures: [],
      scores: inboxEmails.map((email) => ({
        emailId: email.id,
        accountEmail: email.accountEmail,
        score: email.id === "first" ? 0.9 : email.id === "middle" ? 0.6 : 0.2,
      })),
    });
    mocks.priorityFeedback
      .mockReturnValueOnce(
        new Promise((_, reject) => {
          rejectOlderVote = reject;
        }),
      )
      .mockResolvedValueOnce({ totalVotes: 2, recentVotes: [] });

    render(
      <Harness emails={inboxEmails} showPrioritySort sortMode="priority" />,
    );
    await waitFor(() => expect(mocks.priorityRequest).toHaveBeenCalledTimes(1));
    expect(rows()[0].textContent).toContain("Subject first");

    fireEvent.click(within(rows()[0]).getByText("mail.aiFilter.importantMode"));
    fireEvent.click(
      within(rows()[0]).getByText("mail.aiFilter.notImportantMode"),
    );
    await waitFor(() =>
      expect(mocks.priorityFeedback).toHaveBeenCalledTimes(2),
    );
    await waitFor(() =>
      expect(rows()[0].textContent).toContain("Subject middle"),
    );

    await act(async () => rejectOlderVote(new Error("vote failed")));

    expect(rows()[0].textContent).toContain("Subject middle");
  });

  it("keeps cached priority scores when volatile labels change", async () => {
    mocks.view = "inbox";
    mocks.priorityRequest.mockResolvedValue({
      failures: [],
      scores: messages.map((email) => ({
        emailId: email.id,
        accountEmail: email.accountEmail,
        score: email.id === "middle" ? 0.9 : 0.1,
      })),
    });
    const inboxEmails = messages.map((email) => ({
      ...email,
      labelIds: ["inbox"],
    }));
    const { rerender } = render(
      <Harness emails={inboxEmails} showPrioritySort sortMode="priority" />,
    );

    await waitFor(() => expect(mocks.priorityRequest).toHaveBeenCalledTimes(1));
    rerender(
      <Harness
        emails={inboxEmails.map((email) => ({
          ...email,
          labelIds: [
            "inbox",
            "UNREAD",
            "STARRED",
            "agent-native-important",
            "[superhuman]/ai/automated",
          ],
        }))}
        showPrioritySort
        sortMode="priority"
      />,
    );

    expect(mocks.priorityRequest).toHaveBeenCalledTimes(1);
    expect(rows()[0].textContent).toContain("Subject middle");
  });

  it("reuses priority scores on the first render after the list remounts", async () => {
    mocks.view = "inbox";
    const inboxEmails = messages.slice(0, 3).map((email) => ({
      ...email,
      labelIds: ["inbox"],
    }));
    let resolvePriority!: (result: {
      failures: [];
      scores: Array<{
        emailId: string;
        accountEmail: string;
        score: number;
      }>;
    }) => void;
    mocks.priorityRequest.mockReturnValue(
      new Promise((resolve) => {
        resolvePriority = resolve;
      }),
    );

    const firstMount = render(
      <Harness emails={inboxEmails} showPrioritySort sortMode="priority" />,
    );
    expect(mocks.priorityRequest).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolvePriority({
        failures: [],
        scores: [
          {
            emailId: "first",
            accountEmail: "synthetic@example.test",
            score: 0.1,
          },
          {
            emailId: "middle",
            accountEmail: "synthetic@example.test",
            score: 0.9,
          },
          {
            emailId: "last",
            accountEmail: "synthetic@example.test",
            score: 0.8,
          },
        ],
      });
    });
    expect(rows()[0].textContent).toContain("Subject middle");
    firstMount.unmount();

    render(
      <Harness emails={inboxEmails} showPrioritySort sortMode="priority" />,
    );

    expect(rows()[0].textContent).toContain("Subject middle");
    expect(mocks.priorityRequest).toHaveBeenCalledTimes(1);
  });

  it("recomputes cached priority scores when the decision provider changes", async () => {
    mocks.view = "inbox";
    const inboxEmails = messages.slice(0, 3).map((email) => ({
      ...email,
      labelIds: ["inbox"],
    }));
    mocks.priorityRequest.mockImplementation(async () => {
      const isJev = mocks.priorityRequest.mock.calls.length === 1;
      return {
        failures: [],
        model: isJev
          ? { provider: "jev", model: "jev-latest" }
          : { provider: "openai", model: "gpt-6-luna" },
        scores: inboxEmails.map((email) => ({
          emailId: email.id,
          accountEmail: email.accountEmail,
          score: isJev
            ? email.id === "middle"
              ? 0.9
              : 0.1
            : email.id === "last"
              ? 0.95
              : 0.1,
        })),
      };
    });

    const { rerender } = render(
      <Harness
        emails={inboxEmails}
        priorityProviderIdentity="jev-ready"
        showPrioritySort
        sortMode="priority"
      />,
    );
    await waitFor(() =>
      expect(rows()[0]?.textContent).toContain("Subject middle"),
    );

    rerender(
      <Harness
        emails={inboxEmails}
        priorityProviderIdentity="openai-ready"
        showPrioritySort
        sortMode="priority"
      />,
    );

    await waitFor(() =>
      expect(rows()[0]?.textContent).toContain("Subject last"),
    );
    expect(mocks.priorityRequest).toHaveBeenCalledTimes(2);
  });

  it("keeps duplicate message IDs separate across accounts", async () => {
    mocks.view = "inbox";
    const inboxEmails = [
      {
        ...messages[0],
        id: "shared-message-id",
        threadId: "first-account-thread",
        accountEmail: "first@example.test",
        subject: "First account",
        labelIds: ["inbox"],
      },
      {
        ...messages[1],
        id: "shared-message-id",
        threadId: "second-account-thread",
        accountEmail: "second@example.test",
        subject: "Second account",
        labelIds: ["inbox"],
      },
    ];
    mocks.priorityRequest.mockResolvedValue({
      failures: [],
      scores: [
        {
          emailId: "shared-message-id",
          accountEmail: "first@example.test",
          score: 0.1,
        },
        {
          emailId: "shared-message-id",
          accountEmail: "second@example.test",
          score: 0.9,
        },
      ],
    });

    const firstMount = render(
      <Harness emails={inboxEmails} showPrioritySort sortMode="priority" />,
    );
    await waitFor(() =>
      expect(rows()[0].textContent).toContain("Second account"),
    );
    firstMount.unmount();

    render(
      <Harness emails={inboxEmails} showPrioritySort sortMode="priority" />,
    );

    expect(rows()[0].textContent).toContain("Second account");
    expect(mocks.priorityRequest).toHaveBeenCalledTimes(1);
  });

  it("bounds cached priority scores to the supported priority window", () => {
    const cache = new Map<string, { inputKey: string; score: number }>();
    for (let index = 0; index <= AI_PRIORITY_MAX_EMAILS; index += 1) {
      rememberPriorityScore(cache, String(index), {
        inputKey: String(index),
        score: index,
      });
    }

    expect(cache.size).toBe(AI_PRIORITY_MAX_EMAILS);
    expect(cache.has("0")).toBe(false);
    expect(cache.has(String(AI_PRIORITY_MAX_EMAILS))).toBe(true);
  });

  it("keeps partial refresh warnings out of a populated cached list", () => {
    render(
      <Harness
        accountErrors={[
          { email: "steve@builder.io", error: "temporary refresh failure" },
        ]}
      />,
    );

    expect(rows()).toHaveLength(3);
    expect(screen.queryByText("mail.error.someAccountsFailed")).toBeNull();
  });

  it("keeps refresh warnings on empty search results", () => {
    mocks.searchQuery = "invoice";
    render(
      <Harness
        emails={[]}
        accountErrors={[{ email: "steve@builder.io", error: "temporary" }]}
      />,
    );

    expect(screen.getByText("mail.error.someAccountsFailed")).toBeTruthy();
    expect(screen.getByText("mail.empty.noSearchResults")).toBeTruthy();
  });

  it("keeps refresh warnings while an empty page is fetching more rows", () => {
    render(
      <Harness
        emails={[]}
        accountErrors={[{ email: "steve@builder.io", error: "temporary" }]}
        hasNextPage
        isFetchingNextPage
      />,
    );

    expect(screen.getByText("mail.error.someAccountsFailed")).toBeTruthy();
    expect(screen.getByText("mail.empty.loadingMore")).toBeTruthy();
  });

  it("moves visible focus with j/k and arrows and clamps at both ends", () => {
    render(<Harness />);
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      "true",
      null,
      null,
    ]);

    press("j");
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      null,
      "true",
      null,
    ]);
    press("ArrowDown");
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      null,
      null,
      "true",
    ]);
    press("j");
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      null,
      null,
      "true",
    ]);

    press("k");
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      null,
      "true",
      null,
    ]);
    press("ArrowUp");
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      "true",
      null,
      null,
    ]);
    press("k");
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      "true",
      null,
      null,
    ]);
  });

  it("keeps the current row where it is when the pointer passes over others", () => {
    render(<Harness />);
    const lastRow = rows()[2] as HTMLElement | undefined;
    if (!lastRow) throw new Error("missing row");
    fireEvent.mouseEnter(lastRow);
    fireEvent.mouseMove(lastRow);

    expect(screen.getByLabelText("Focused id").textContent).toBe("first");
    press("j");
    expect(screen.getByLabelText("Focused id").textContent).toBe("middle");
  });

  it("quiets hover while j and k drive the list, until the pointer moves", () => {
    render(<Harness />);
    const keyboardDriven = () => document.querySelector("[data-keyboard-nav]");
    fireEvent.mouseMove(document, { clientX: 10, clientY: 10 });
    press("j");
    expect(keyboardDriven()).not.toBeNull();

    fireEvent.mouseMove(document, { clientX: 10, clientY: 10 });
    expect(keyboardDriven()).not.toBeNull();
    fireEvent.mouseMove(document, { clientX: 14, clientY: 10 });
    expect(keyboardDriven()).toBeNull();
  });

  it("makes a row the current row when it takes keyboard focus", () => {
    render(<Harness />);
    const lastRow = rows()[2] as HTMLElement | undefined;
    if (!lastRow) throw new Error("missing row");
    fireEvent.focus(lastRow);

    expect(screen.getByLabelText("Focused id").textContent).toBe("last");
    expect(lastRow.getAttribute("aria-current")).toBe("true");
  });

  it("brings keyboard focus along to the current row only when a row holds it", () => {
    render(<Harness />);
    press("j");
    expect(document.activeElement).toBe(document.body);

    rows()[1]?.focus();
    press("j");
    expect(document.activeElement).toBe(rows()[2]);
    press("k");
    expect(document.activeElement).toBe(rows()[1]);
  });

  it("extends selected rows with Shift+j and Shift+ArrowDown; plain j clears selection", () => {
    render(<Harness />);

    press("j", true);
    expect(rows().map((row) => row.getAttribute("aria-selected"))).toEqual([
      "true",
      "true",
      "false",
    ]);
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      null,
      "true",
      null,
    ]);
    press("ArrowDown", true);
    expect(rows().map((row) => row.getAttribute("aria-selected"))).toEqual([
      "true",
      "true",
      "true",
    ]);
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      null,
      null,
      "true",
    ]);

    press("k");
    expect(rows().map((row) => row.getAttribute("aria-selected"))).toEqual([
      "false",
      "false",
      "false",
    ]);
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      null,
      "true",
      null,
    ]);
  });

  it("extends a multi-selection upward with Shift+k and Shift+ArrowUp", () => {
    render(<Harness />);
    press("j");
    press("j");

    press("k", true);
    expect(rows().map((row) => row.getAttribute("aria-selected"))).toEqual([
      "false",
      "true",
      "true",
    ]);
    press("ArrowUp", true);
    expect(rows().map((row) => row.getAttribute("aria-selected"))).toEqual([
      "true",
      "true",
      "true",
    ]);
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      "true",
      null,
      null,
    ]);
  });

  it("Escape clears the selection without moving focus", () => {
    render(<Harness />);
    press("j", true);
    press("Escape");

    expect(rows().map((row) => row.getAttribute("aria-selected"))).toEqual([
      "false",
      "false",
      "false",
    ]);
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      null,
      "true",
      null,
    ]);
  });

  it("selects and deselects the focused conversation with x", () => {
    render(<Harness />);
    press("j");
    press("x");
    expect(rows().map((row) => row.getAttribute("aria-selected"))).toEqual([
      "false",
      "true",
      "false",
    ]);

    press("x");
    expect(rows().map((row) => row.getAttribute("aria-selected"))).toEqual([
      "false",
      "false",
      "false",
    ]);
  });

  it("pages focus down with Space and back up with Shift+Space", () => {
    render(<Harness />);
    const scroller = rows()[0]?.closest(".overflow-y-auto") as HTMLElement;
    Object.defineProperty(scroller, "clientHeight", {
      configurable: true,
      value: 3 * 38,
    });

    press(" ");
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      null,
      null,
      "true",
    ]);
    press(" ", true);
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      "true",
      null,
      null,
    ]);
  });

  it("leaves Shift+I and Shift+U to the app shell instead of marking mail", () => {
    render(<Harness />);
    const before = rows().map((row) => row.getAttribute("aria-selected"));
    for (const key of ["I", "U"]) {
      const event = new KeyboardEvent("keydown", {
        key,
        shiftKey: true,
        cancelable: true,
      });
      window.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
    expect(rows().map((row) => row.getAttribute("aria-selected"))).toEqual(
      before,
    );
  });

  it.each(["Enter", "o"])("opens the focused thread with %s", (key) => {
    render(<Harness />);
    press("ArrowDown");
    press(key);

    expect(mocks.navigate).toHaveBeenCalledWith(
      "/all/thread-middle?accountEmail=synthetic%40example.test",
      { replace: false },
    );
  });

  it("opens the top row on the first j beside an empty reading pane, then steps", () => {
    const { rerender } = render(<Harness readingPane />);
    press("j");

    expect(mocks.navigate).toHaveBeenLastCalledWith(
      "/all/thread-first?accountEmail=synthetic%40example.test",
      { replace: false },
    );

    mocks.threadId = "thread-first";
    rerender(<Harness readingPane />);
    press("j");

    expect(mocks.navigate).toHaveBeenLastCalledWith(
      "/all/thread-middle?accountEmail=synthetic%40example.test",
      { replace: true },
    );
  });

  it("steps on from an email you close instead of reopening it", () => {
    mocks.threadId = "thread-middle";
    const { rerender } = render(<Harness readingPane />);
    mocks.threadId = undefined;
    rerender(<Harness readingPane />);
    expect(screen.getByLabelText("Focused id").textContent).toBe("middle");
    press("j");

    expect(mocks.navigate).toHaveBeenLastCalledWith(
      "/all/thread-last?accountEmail=synthetic%40example.test",
      { replace: false },
    );
  });

  it("continues from the email the reading pane shows, replacing history", () => {
    mocks.threadId = "thread-middle";
    render(<Harness readingPane />);
    expect(screen.getByLabelText("Focused id").textContent).toBe("middle");
    press("j");

    expect(mocks.navigate).toHaveBeenLastCalledWith(
      "/all/thread-last?accountEmail=synthetic%40example.test",
      { replace: true },
    );
  });

  it("makes a thread opened from outside the list the current row, once", () => {
    const { rerender } = render(<Harness />);
    mocks.threadId = "thread-last";
    rerender(<Harness />);
    expect(screen.getByLabelText("Focused id").textContent).toBe("last");

    press("k");
    rerender(<Harness emails={[...messages]} />);
    expect(screen.getByLabelText("Focused id").textContent).toBe("middle");
  });

  it("keeps the open email's row current when a new message arrives in it", () => {
    const { rerender } = render(<Harness />);
    mocks.threadId = "thread-middle";
    rerender(<Harness />);
    expect(screen.getByLabelText("Focused id").textContent).toBe("middle");

    const reply = {
      id: "middle-reply",
      threadId: "thread-middle",
      from: { name: "Sender reply", email: "reply@example.test" },
      to: [{ name: "Synthetic User", email: "user@example.test" }],
      subject: "Subject middle",
      snippet: "Snippet reply",
      body: "Body reply",
      date: new Date(Date.UTC(2026, 0, 2, 12)).toISOString(),
      isRead: true,
      isStarred: false,
      isArchived: false,
      isTrashed: false,
      labelIds: [],
      accountEmail: "synthetic@example.test",
    };
    rerender(<Harness emails={[...messages, reply]} />);
    expect(screen.getByLabelText("Focused id").textContent).toBe(
      "middle-reply",
    );
  });

  it("replaces history for clicks and Enter once the route shows an email", () => {
    const { rerender } = render(<Harness readingPane />);
    mocks.threadId = "thread-first";
    rerender(<Harness readingPane />);

    press("Enter");
    expect(mocks.navigate).toHaveBeenLastCalledWith(
      "/all/thread-first?accountEmail=synthetic%40example.test",
      { replace: true },
    );

    fireEvent.click(screen.getByText("Subject middle"));
    expect(mocks.navigate).toHaveBeenLastCalledWith(
      "/all/thread-middle?accountEmail=synthetic%40example.test",
      { replace: true },
    );
  });

  describe("new mail above the rows in view", () => {
    const arrival = {
      id: "new",
      threadId: "thread-new",
      from: { name: "Sender new", email: "new@example.test" },
      to: [{ name: "Synthetic User", email: "user@example.test" }],
      subject: "Subject new",
      snippet: "Snippet new",
      body: "Body new",
      date: new Date(Date.UTC(2026, 0, 4)).toISOString(),
      isRead: false,
      isStarred: false,
      isArchived: false,
      isTrashed: false,
      labelIds: [],
      accountEmail: "synthetic@example.test",
    };
    const newMailButton = () =>
      screen.queryByRole("button", { name: "mail.list.newMailAbove" });
    const clickNewMailButton = () =>
      fireEvent.click(
        screen.getByRole("button", { name: "mail.list.newMailAbove" }),
      );

    it("offers a button that jumps to the newest email and marks it", () => {
      mocks.virtualStart = 2;
      const { rerender } = render(<Harness />);
      expect(newMailButton()).toBeNull();

      rerender(<Harness emails={[arrival, ...messages]} />);
      clickNewMailButton();

      expect(screen.getByLabelText("Focused id").textContent).toBe("new");
      expect(mocks.scrollToIndex).toHaveBeenCalledWith(0, { align: "start" });
      expect(newMailButton()).toBeNull();
      expect(mocks.navigate).not.toHaveBeenCalled();
    });

    it("jumps to the newest email on Home and clears the button", () => {
      mocks.virtualStart = 2;
      const { rerender } = render(<Harness />);
      rerender(<Harness emails={[arrival, ...messages]} />);
      expect(newMailButton()).not.toBeNull();

      press("Home");

      expect(screen.getByLabelText("Focused id").textContent).toBe("new");
      expect(mocks.scrollToIndex).toHaveBeenCalledWith(0, { align: "start" });
      expect(newMailButton()).toBeNull();
    });

    it("leaves out mail that arrives in view or already read", () => {
      const { rerender } = render(<Harness />);
      rerender(<Harness emails={[arrival, ...messages]} />);
      expect(newMailButton()).toBeNull();
      cleanup();

      mocks.virtualStart = 2;
      const scrolled = render(<Harness />);
      scrolled.rerender(
        <Harness emails={[{ ...arrival, isRead: true }, ...messages]} />,
      );
      expect(newMailButton()).toBeNull();
    });

    it("leaves out mail that fits in view on a list too short to scroll", () => {
      mocks.virtualStart = 2;
      mocks.scrollRect = { width: 320, height: (messages.length + 1) * 48 };
      const { rerender } = render(<Harness />);
      rerender(<Harness emails={[arrival, ...messages]} />);
      expect(newMailButton()).toBeNull();
    });

    it("opens the newest email when one is already open beside the list", () => {
      mocks.threadId = "thread-middle";
      mocks.virtualStart = 2;
      const { rerender } = render(<Harness readingPane />);
      rerender(<Harness readingPane emails={[arrival, ...messages]} />);
      clickNewMailButton();

      expect(mocks.navigate).toHaveBeenLastCalledWith(
        "/all/thread-new?accountEmail=synthetic%40example.test",
        { replace: true },
      );
    });

    it("holds the rows in view in place only while scrolled down", () => {
      const anchorTo = () =>
        vi.mocked(useVirtualizer).mock.lastCall?.[0].anchorTo;
      const { rerender } = render(<Harness />);
      rerender(<Harness emails={[arrival, ...messages]} />);
      expect(anchorTo()).toBe("start");

      mocks.virtualStart = 2;
      rerender(
        <Harness
          emails={[
            {
              ...arrival,
              id: "newer",
              threadId: "thread-newer",
              date: new Date(Date.UTC(2026, 0, 5)).toISOString(),
            },
            arrival,
            ...messages,
          ]}
        />,
      );
      expect(anchorTo()).toBe("end");
    });

    it("does not scroll to the marked email when new mail pushes it down", () => {
      mocks.virtualStart = 2;
      const { rerender } = render(<Harness />);
      mocks.scrollToIndex.mockClear();

      rerender(<Harness emails={[arrival, ...messages]} />);

      expect(screen.getByLabelText("Focused id").textContent).toBe("first");
      expect(mocks.scrollToIndex).not.toHaveBeenCalled();
    });

    it("starts counting again after a search", () => {
      mocks.virtualStart = 2;
      const { rerender } = render(<Harness />);
      mocks.searchQuery = "synthetic";
      rerender(<Harness emails={[arrival, ...messages]} />);
      expect(newMailButton()).toBeNull();
    });

    it("waits for a list's own results before counting", () => {
      mocks.virtualStart = 2;
      const { rerender } = render(<Harness isPlaceholderData />);
      rerender(<Harness emails={[arrival, ...messages]} />);
      expect(newMailButton()).toBeNull();
    });

    describe("on a cold Priority load", () => {
      const inboxEmails = messages.map((email) => ({
        ...email,
        labelIds: ["inbox"],
      }));
      beforeEach(() => {
        mocks.view = "inbox";
        mocks.priorityRequest.mockImplementation(
          async ({
            emails,
          }: {
            emails: Array<{ id: string; accountEmail: string }>;
          }) => ({
            scores: emails.map(({ id, accountEmail }) => ({
              emailId: id,
              accountEmail,
              score: id === "last" ? 0.9 : 0.1,
            })),
            failures: [],
          }),
        );
      });

      it("marks the top row once the list is ranked", async () => {
        render(
          <Harness
            emails={inboxEmails}
            showPrioritySort
            sortMode="priority"
            initialFocusedId={null}
          />,
        );
        await waitFor(() =>
          expect(rows()[0]?.textContent).toContain("Subject last"),
        );
        expect(screen.getByLabelText("Focused id").textContent).toBe("last");
      });

      it("scrolls to a mark the ranking moved", async () => {
        render(
          <Harness emails={inboxEmails} showPrioritySort sortMode="priority" />,
        );
        await waitFor(() =>
          expect(rows()[0]?.textContent).toContain("Subject last"),
        );
        expect(mocks.scrollToIndex).toHaveBeenLastCalledWith(1, {
          align: "auto",
        });
      });
    });

    it("does not scroll to the mark while a list still shows the last one's results", () => {
      const { rerender } = render(<Harness />);
      press("j");
      mocks.scrollToIndex.mockClear();

      rerender(<Harness isPlaceholderData />);
      expect(mocks.scrollToIndex).not.toHaveBeenCalled();

      mocks.searchQuery = "synthetic";
      rerender(<Harness />);
      expect(mocks.scrollToIndex).toHaveBeenCalledTimes(1);
      expect(mocks.scrollToIndex).toHaveBeenCalledWith(1, { align: "auto" });
    });

    it("goes to the first new email from the button and the top row on Home", () => {
      const between = {
        ...arrival,
        id: "between",
        threadId: "thread-between",
        date: new Date(Date.UTC(2026, 0, 2, 12)).toISOString(),
      };
      mocks.virtualStart = 2;
      const { rerender } = render(<Harness />);
      rerender(<Harness emails={[between, ...messages]} />);

      clickNewMailButton();
      expect(screen.getByLabelText("Focused id").textContent).toBe("between");
      expect(mocks.scrollToIndex).toHaveBeenLastCalledWith(1, {
        align: "start",
      });

      press("Home");
      expect(screen.getByLabelText("Focused id").textContent).toBe("first");
      expect(mocks.scrollToIndex).toHaveBeenLastCalledWith(0, {
        align: "start",
      });
    });

    it("keeps the mark on its thread when a reply arrives, without scrolling", () => {
      const { rerender } = render(<Harness />);
      press("j");
      mocks.scrollToIndex.mockClear();

      rerender(
        <Harness
          emails={[
            ...messages,
            {
              ...arrival,
              id: "middle-reply",
              threadId: "thread-middle",
              date: new Date(Date.UTC(2026, 0, 2, 12)).toISOString(),
              isRead: true,
            },
          ]}
        />,
      );

      expect(screen.getByLabelText("Focused id").textContent).toBe(
        "middle-reply",
      );
      expect(mocks.scrollToIndex).not.toHaveBeenCalled();
    });

    it("does not count a reply you sent to a thread that is still unread", () => {
      mocks.virtualStart = 2;
      const unread = messages.map((message) =>
        message.id === "last" ? { ...message, isRead: false } : message,
      );
      const { rerender } = render(<Harness emails={unread} />);
      rerender(
        <Harness
          emails={[
            {
              ...arrival,
              id: "last-reply",
              threadId: "thread-last",
              isRead: true,
            },
            ...unread,
          ]}
        />,
      );
      expect(newMailButton()).toBeNull();
    });
  });

  it("leaves j and k to the open email when it owns the keyboard", () => {
    render(<Harness readingPane keyboardEnabled={false} />);
    press("j");

    expect(screen.getByLabelText("Focused id").textContent).toBe("first");
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("leaves rows from the previous filter alone until the new filter's rows arrive", () => {
    const { rerender } = render(<Harness isPlaceholderData />);
    press("d");
    press("j");
    press("x");

    expect(mocks.trash).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Focused id").textContent).toBe("first");
    expect(rows()[0]?.closest("[inert]")).not.toBeNull();

    rerender(<Harness isPlaceholderData={false} />);
    expect(rows()[0]?.closest("[inert]")).toBeNull();
    press("d");
    expect(mocks.trash).toHaveBeenCalledTimes(1);
  });

  it("keeps reading pages while a filtered page comes back empty", async () => {
    const observers: Array<
      (entries: Array<{ isIntersecting: boolean }>) => void
    > = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(
          callback: (entries: Array<{ isIntersecting: boolean }>) => void,
        ) {
          observers.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    );
    const fetchNextPage = vi.fn(() => Promise.resolve());
    const { rerender } = render(
      <Harness emails={[]} hasNextPage fetchNextPage={fetchNextPage} />,
    );
    await act(async () =>
      observers[observers.length - 1]?.([{ isIntersecting: true }]),
    );
    expect(fetchNextPage).toHaveBeenCalledTimes(1);

    rerender(
      <Harness
        emails={[]}
        hasNextPage
        isFetchingNextPage
        fetchNextPage={fetchNextPage}
      />,
    );
    rerender(<Harness emails={[]} hasNextPage fetchNextPage={fetchNextPage} />);
    await act(async () =>
      observers[observers.length - 1]?.([{ isIntersecting: true }]),
    );
    expect(fetchNextPage).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });

  it.each([
    { key: "d", shiftKey: false },
    { key: "#", shiftKey: true },
    { key: "#", shiftKey: false },
  ])("trashes the focused thread with $key", ({ key, shiftKey }) => {
    render(<Harness />);
    press(key, shiftKey);

    expect(mocks.trash).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "first",
        accountEmail: "synthetic@example.test",
        threadId: "thread-first",
        suppressionToken: expect.any(Object),
      }),
    );
  });

  it("does not wrap a one-row list and keeps an empty list free of focused rows", () => {
    const { rerender } = render(<Harness emails={[messages[0]]} />);
    press("k");
    expect(rows()).toHaveLength(1);
    expect(rows()[0].getAttribute("aria-current")).toBe("true");
    press("j");
    expect(rows()).toHaveLength(1);
    expect(rows()[0].getAttribute("aria-current")).toBe("true");

    rerender(<Harness emails={[]} />);
    expect(rows()).toHaveLength(0);
    expect(screen.getByLabelText("Focused id").textContent).toBe("first");
    press("j");
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("moves into rows appended by a later fetch", () => {
    const fetchedMessage = {
      ...messages[2],
      id: "newly-fetched",
      threadId: "thread-newly-fetched",
      date: new Date(Date.UTC(2025, 11, 31)).toISOString(),
      subject: "Subject newly fetched",
    };
    const { rerender } = render(<Harness emails={messages} />);
    press("j");
    press("j");

    rerender(<Harness emails={[...messages, fetchedMessage]} />);
    press("j");

    expect(screen.getByLabelText("Focused id").textContent).toBe(
      "newly-fetched",
    );
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      null,
      null,
      null,
      "true",
    ]);
  });

  it("scrolls virtualized focus into the rendered window", () => {
    const manyMessages = Array.from({ length: 10 }, (_, index) => ({
      ...messages[index % messages.length],
      id: `row-${index}`,
      threadId: `thread-row-${index}`,
      date: new Date(Date.UTC(2026, 0, 20 - index)).toISOString(),
      subject: `Subject row-${index}`,
    }));
    mocks.virtualWindowSize = 3;
    const view = render(<Harness emails={manyMessages} />);
    expect(rows()).toHaveLength(3);

    for (let index = 0; index < 7; index += 1) press("j");
    view.rerender(<Harness emails={manyMessages} />);

    expect(mocks.scrollToIndex).toHaveBeenCalledWith(7, { align: "auto" });
    const focusedRows = rows().filter(
      (row) => row.getAttribute("aria-current") === "true",
    );
    expect(focusedRows).toHaveLength(1);
    expect(focusedRows[0].textContent).toContain("Subject row-7");
  });

  it("keeps an email and a half in view past the mark at either edge", () => {
    const view = render(<Harness />);
    expect(vi.mocked(useVirtualizer).mock.lastCall?.[0]).toMatchObject({
      scrollPaddingStart: 57,
      scrollPaddingEnd: 57,
    });

    view.rerender(<Harness readingPane />);
    expect(vi.mocked(useVirtualizer).mock.lastCall?.[0]).toMatchObject({
      scrollPaddingStart: 144,
      scrollPaddingEnd: 144,
    });
  });

  it("warms only the resting row and its neighbours after fast j presses", () => {
    vi.useFakeTimers();
    const manyMessages = Array.from({ length: 10 }, (_, index) => ({
      ...messages[index % messages.length],
      id: `row-${index}`,
      threadId: `thread-row-${index}`,
      date: new Date(Date.UTC(2026, 0, 20 - index)).toISOString(),
      subject: `Subject row-${index}`,
    }));
    render(<Harness emails={manyMessages} />);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    vi.mocked(warmThreads).mockClear();

    for (let index = 0; index < 5; index += 1) press("j");
    expect(warmThreads).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(75);
    });
    expect(warmThreads).toHaveBeenCalledTimes(1);
    expect(
      vi
        .mocked(warmThreads)
        .mock.calls[0][0].map((target) =>
          typeof target === "string" ? target : target.id,
        ),
    ).toEqual(["thread-row-4", "thread-row-5", "thread-row-6"]);
  });

  it("does not prefetch from a pointer-down on an inline control, only from the row body", () => {
    render(<Harness />);
    vi.mocked(warmThreads).mockClear();

    const row = rows()[1];
    fireEvent.pointerDown(
      within(row).getByRole("button", { name: "mail.actions.star" }),
    );
    expect(warmThreads).not.toHaveBeenCalled();

    fireEvent.pointerDown(row);
    expect(warmThreads).toHaveBeenCalledTimes(1);
  });

  it("does not prefetch from a touch pointer-down, since a swipe starts the same way", () => {
    render(<Harness />);
    vi.mocked(warmThreads).mockClear();

    fireEvent.pointerDown(rows()[1], { pointerType: "touch" });
    expect(warmThreads).not.toHaveBeenCalled();

    fireEvent.pointerDown(rows()[1], { pointerType: "mouse" });
    expect(warmThreads).toHaveBeenCalledTimes(1);
  });

  it("prefetches on hover through the cooldown-gated path and opens on click directly", () => {
    vi.useFakeTimers();
    render(<Harness />);
    vi.mocked(warmThreads).mockClear();
    vi.mocked(ensureThread).mockClear();

    const row = rows()[1];
    const hoveredKey = row.getAttribute("data-thread-key");
    fireEvent.mouseEnter(row);
    act(() => {
      vi.advanceTimersByTime(80);
    });
    const warmedIds = vi
      .mocked(warmThreads)
      .mock.calls.flatMap(([targets]) =>
        targets.map((target) =>
          typeof target === "string" ? target : target.id,
        ),
      );
    expect(warmedIds).toContain(hoveredKey);
    expect(ensureThread).not.toHaveBeenCalled();

    fireEvent.click(row);
    expect(ensureThread).toHaveBeenCalledTimes(1);
  });

  it("offers All Mail at the offset cap and nothing while pages remain", () => {
    const atCap = render(<Harness reachedCap hasNextPage={false} />);
    const affordance = screen.getByRole("button", {
      name: "mail.empty.openAllMailForOlder",
    });
    fireEvent.click(affordance);
    expect(mocks.navigate).toHaveBeenCalledWith("/all");
    atCap.unmount();

    render(<Harness hasNextPage reachedCap={false} />);
    expect(
      screen.queryByRole("button", { name: "mail.empty.openAllMailForOlder" }),
    ).toBeNull();
  });

  it("keeps the inbox filter on the All Mail link past the cap", () => {
    mocks.urlSearch = "tab=important&r=unread:is_checked";
    render(<Harness reachedCap hasNextPage={false} />);
    fireEvent.click(
      screen.getByRole("button", { name: "mail.empty.openAllMailForOlder" }),
    );
    expect(mocks.navigate).toHaveBeenCalledWith("/all?r=unread:is_checked");
  });

  it("offers the All Mail link when a capped, filtered inbox has no rows to show", () => {
    mocks.urlSearch = "r=unread:is_checked";
    render(<Harness emails={[]} reachedCap hasNextPage={false} />);
    expect(screen.getByText("mail.empty.nothingHere")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "mail.empty.openAllMailForOlder" }),
    );
    expect(mocks.navigate).toHaveBeenCalledWith("/all?r=unread:is_checked");
  });

  it("does not consume navigation shortcuts while an input is focused", () => {
    render(<Harness />);
    const input = screen.getByRole("textbox", { name: "Synthetic input" });
    input.focus();
    fireEvent.keyDown(input, { key: "j" });

    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      "true",
      null,
      null,
    ]);
    expect(screen.getByLabelText("Focused id").textContent).toBe("first");
  });

  it("maps r and a to reply and Reply All for the focused conversation", () => {
    const onCompose = vi.fn();
    render(<Harness onCompose={onCompose} />);

    press("r");
    press("a");

    expect(onCompose).toHaveBeenNthCalledWith(1, messages[0], "reply");
    expect(onCompose).toHaveBeenNthCalledWith(2, messages[0], "replyAll");
  });
});
