// @vitest-environment happy-dom

import { cleanup, render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  threadMessages: undefined as unknown,
  queryClient: { getQueriesData: vi.fn(() => []) },
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/core/client/write-failure", () => ({
  reportWriteFailure: vi.fn(),
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light" }),
}));

vi.mock("@tanstack/react-query", async () => {
  const actual = await vi.importActual<typeof import("@tanstack/react-query")>(
    "@tanstack/react-query",
  );
  return { ...actual, useQueryClient: () => mocks.queryClient };
});

vi.mock("@/components/email/ActionTooltip", () => ({
  ActionTooltip: ({ children }: { children: import("react").ReactNode }) =>
    children,
  MAIL_ACTION_KEYS: {
    archive: [],
    back: [],
    forward: [],
    markRead: [],
    previousConversation: [],
    nextConversation: [],
    reply: [],
    replyAll: [],
    trash: [],
  },
}));

vi.mock("@/components/email/AiFilterDialog", () => ({
  AiFilterDialog: () => null,
}));

vi.mock("@/components/email/ImportanceFeedbackMenu", () => ({
  ImportanceFeedbackMenu: () => null,
}));

vi.mock("@/components/email/LabelPicker", () => ({
  LabelPicker: () => null,
  useApplyLabel: () => vi.fn(),
}));

vi.mock("@/components/email/ThreadSummaryCard", () => ({
  SUMMARY_KEYS: [],
  ThreadSummaryCard: () => null,
}));

vi.mock("@/components/email/MobileActionBar", () => ({
  MobileActionBar: () => null,
  DEFAULT_MOBILE_ACTIONS: [],
}));

vi.mock("@/hooks/use-account-filter", () => ({
  useAccountFilter: () => ({ activeAccounts: new Set(), allAccounts: [] }),
}));

vi.mock("@/hooks/use-ai-priority-feedback", () => ({
  askAgentToDraftImportanceRules: vi.fn(),
  useAiPriorityFeedback: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("@/hooks/use-compose-state", () => ({
  applyDraftSaveResult: vi.fn(),
  useComposeState: () => ({
    drafts: [],
    close: vi.fn(),
    deleteSavedDraft: vi.fn(),
    discard: vi.fn(),
    flush: vi.fn(),
    open: vi.fn(),
    update: vi.fn(),
  }),
}));

vi.mock("@/hooks/use-copy-email-link", () => ({
  useCopyEmailLink: () => vi.fn(),
}));

vi.mock("@/hooks/use-emails", () => ({
  useThreadMessages: () => ({
    data: mocks.threadMessages,
    isFetching: mocks.threadMessages === undefined,
  }),
  useArchiveEmail: () => ({ mutate: vi.fn() }),
  useUnarchiveEmail: () => ({ mutate: vi.fn() }),
  useTrashEmail: () => ({ mutate: vi.fn() }),
  useUntrashEmail: () => ({ mutate: vi.fn() }),
  useToggleStar: () => ({ mutate: vi.fn() }),
  useMarkRead: () => ({ mutate: vi.fn() }),
  useMarkThreadRead: () => ({ mutate: vi.fn() }),
  useSettings: () => ({ data: { imagePolicy: "show", trustedSenders: [] } }),
  useUpdateSettings: () => ({ mutate: vi.fn() }),
  useEmailTracking: () => ({ data: null }),
  useLabels: () => ({ data: [] }),
  releaseOwnedInboxRemoval: vi.fn(),
  releaseSuppressionClaims: vi.fn(),
}));

vi.mock("@/hooks/use-keyboard-shortcuts", () => ({
  isMailSearchActive: () => false,
  useKeyboardShortcuts: vi.fn(),
}));

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

vi.mock("@/hooks/use-thread-summary", () => ({
  useThreadSummaryPanel: () => ({
    open: false,
    summary: null,
    pending: false,
    error: null,
    toggle: vi.fn(),
    retry: vi.fn(),
  }),
}));

vi.mock("@/hooks/use-undo", () => ({
  setUndoAction: vi.fn(),
  setUndoToastId: vi.fn(),
  UNDO_DURATION: 0,
}));

import { EmailThread } from "./EmailThread";

const preview = {
  id: "message-1",
  threadId: "thread-1",
  from: { name: "Sender", email: "sender@example.test" },
  to: [],
  subject: "Update",
  snippet: "Message text\nSent via sender.example.test",
  body: "",
  date: "2026-12-30T12:00:00.000Z",
  isRead: true,
  isStarred: false,
  isArchived: false,
  isTrashed: false,
  labelIds: [],
};

const threads = [
  {
    latestMessage: preview,
    participants: ["Sender"],
    messageCount: 1,
    hasUnread: false,
    hasStarred: false,
    labelIds: [],
  },
];

describe("EmailThread message body preview", () => {
  afterEach(() => {
    mocks.threadMessages = undefined;
    cleanup();
  });

  it("keeps the preview snippet hidden while an empty thread is loading", () => {
    mocks.threadMessages = [];
    const { container } = render(
      <MemoryRouter>
        <EmailThread activeThreadId="thread-1" threads={threads} />
      </MemoryRouter>,
    );

    expect(container.textContent).not.toContain("Message text");
    expect(container.textContent).not.toContain("Sent via sender.example.test");
  });

  it("shows the final signature link only when the full message appears", async () => {
    const renderThread = () => (
      <MemoryRouter>
        <EmailThread activeThreadId="thread-1" threads={threads} />
      </MemoryRouter>
    );
    const { container, rerender } = render(renderThread());

    expect(container.textContent).not.toContain("Message text");
    expect(container.textContent).not.toContain("Sent via sender.example.test");

    mocks.threadMessages = [
      {
        ...preview,
        body: "Message text\nSent via Sender",
        bodyHtml:
          '<p>Message text</p><p>Sent via <a href="https://sender.example.test">Sender</a></p>',
      },
    ];
    rerender(renderThread());

    await waitFor(() => {
      const link = container
        .querySelector("iframe")
        ?.contentDocument?.querySelector("a");
      expect(link?.textContent).toBe("Sender");
      expect(link?.href).toBe("https://sender.example.test/");
    });
  });
});
