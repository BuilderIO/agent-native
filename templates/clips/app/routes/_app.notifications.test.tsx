// @vitest-environment happy-dom

import {
  WRITE_FAILURE_EVENT,
  type WriteFailureDetail,
} from "@agent-native/core/client/write-failure";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(async () => ({})),
  isPending: false,
  composer: {} as {
    onChange?: (value: string) => void;
    onMentionsChange?: (
      mentions: { label: string; email?: string | null }[],
    ) => void;
    onSubmit?: () => void;
  },
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: () => ({
    data: {
      items: [
        {
          id: "c:thread-1",
          kind: "comment",
          recordingId: "rec-1",
          recordingTitle: "Demo",
          authorEmail: "sam@example.com",
          createdAt: new Date().toISOString(),
        },
      ],
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useActionMutation: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: mocks.isPending,
  }),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/hooks/use-mention-members", () => ({
  useMentionMembers: () => ({ data: [] }),
}));

vi.mock("@/components/library/page-header", () => ({
  PageHeader: ({ children }: { children: React.ReactNode }) => (
    <header>{children}</header>
  ),
}));

vi.mock("@/components/workspace/notifications-list", () => ({
  NotificationsList: ({
    items,
    onReply,
  }: {
    items: unknown[];
    onReply: (item: unknown) => void;
  }) => (
    <button type="button" data-reply onClick={() => onReply(items[0])}>
      reply
    </button>
  ),
}));

vi.mock("@/components/player/clip-comment-box", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/components/player/clip-comment-box")
  >()),
  ClipCommentBox: (props: typeof mocks.composer) => {
    mocks.composer = props;
    return <div role="textbox" />;
  },
}));

import NotificationsRoute from "./_app.notifications";

describe("NotificationsRoute reply", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.mutateAsync.mockClear();
    mocks.isPending = false;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  async function openReply(text: string) {
    act(() => root.render(<NotificationsRoute />));
    act(() => {
      container.querySelector<HTMLButtonElement>("[data-reply]")?.click();
    });
    act(() => mocks.composer.onChange?.(text));
  }

  it("sends a reply when Enter submits it", async () => {
    await openReply("On it");
    await act(async () => mocks.composer.onSubmit?.());

    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
    expect(mocks.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        recordingId: "rec-1",
        content: "On it",
        threadId: "thread-1",
      }),
    );
  });

  it("sends the person a reply mentions with Clips' mention args", async () => {
    await openReply("@Sam Rivera can you check?");
    act(() =>
      mocks.composer.onMentionsChange?.([
        { label: "Sam Rivera", email: "sam@example.com" },
      ]),
    );
    await act(async () => mocks.composer.onSubmit?.());

    expect(mocks.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        content: "@Sam Rivera can you check?",
        mentions: [{ email: "sam@example.com", name: "Sam Rivera" }],
      }),
    );
  });

  it("announces a failed reply through the shared write-failure toast", async () => {
    const failure = new Error("Action add-comment failed: boom");
    mocks.mutateAsync.mockRejectedValueOnce(failure);
    const reported: WriteFailureDetail[] = [];
    const listener = (event: Event) => {
      reported.push((event as CustomEvent<WriteFailureDetail>).detail);
    };
    window.addEventListener(WRITE_FAILURE_EVENT, listener);

    try {
      await openReply("On it");
      await act(async () => mocks.composer.onSubmit?.());
    } finally {
      window.removeEventListener(WRITE_FAILURE_EVENT, listener);
    }

    expect(reported).toEqual([
      { error: failure, label: "notificationsRoute.sendFailed" },
    ]);
  });

  it("doesn't send again while the first reply is on its way", async () => {
    mocks.isPending = true;
    await openReply("On it");
    await act(async () => mocks.composer.onSubmit?.());

    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });
});
