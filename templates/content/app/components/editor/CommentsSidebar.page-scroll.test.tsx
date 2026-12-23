// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { EditorView } from "@tiptap/pm/view";
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import type { CommentThread } from "@/hooks/use-comments";

import { CommentDraftProvider } from "./comment-drafts";
import {
  CommentsSidebar,
  useCommentReplyDrafts,
  usePendingCommentDraft,
} from "./CommentsSidebar";

const actions = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/hooks/use-comments", () => ({
  useCreateComment: () => ({
    mutateAsync: actions.create,
    isPending: false,
    reconcileAmbiguous: vi.fn(),
  }),
  useEditComment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReactToComment: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteComment: () => ({ mutateAsync: vi.fn() }),
  useResolveComment: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/use-mention-members", () => ({
  useMentionMembers: () => ({ data: [] }),
}));
vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  useAvatarUrl: () => null,
}));
vi.mock("@agent-native/core/client/agent-chat", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/agent-chat")
  >()),
  chatModelSelectionStorageKey: (scope: string) => `model:${scope}`,
  useChatModels: () => ({
    configuredModels: [],
    selectionReady: false,
    selectedModel: "",
    selectedEngine: "",
    selectedEffort: undefined,
    unavailableSelection: null,
    onModelChange: vi.fn(),
  }),
  sendToAgentChat: vi.fn(),
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useFormatters: () => ({
    formatDate: (date: Date | string) => new Date(date).toISOString(),
  }),
  useT: () => (key: string) => key,
}));

function thread(id: string, replies: string[] = []): CommentThread {
  const comment = (commentId: string, parent: string | null) => ({
    id: commentId,
    document_id: "fixture",
    thread_id: id,
    parent_id: parent,
    content: `Comment ${commentId}`,
    quoted_text: `passage ${id}`,
    anchor_prefix: null,
    anchor_suffix: null,
    anchor_start_offset: 0,
    mentions: [],
    author_email: "reviewer@example.test",
    author_name: "Reviewer",
    resolved: 0,
    created_at: "2026-11-29T12:00:00Z",
    updated_at: "2026-11-29T12:00:00Z",
    notion_comment_id: null,
    submission_source: "frontend",
  });
  return {
    threadId: id,
    quotedText: `passage ${id}`,
    prefix: null,
    suffix: null,
    startOffset: 0,
    resolved: false,
    comments: [
      comment(`${id}-root`, null),
      ...replies.map((reply) => comment(reply, `${id}-root`)),
    ],
  };
}

describe("the page stays put while the margin moves", () => {
  let page: HTMLDivElement;
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;
  let postedThread: (threadId: string | undefined) => void;
  const dispatch = vi.spyOn(EditorView.prototype, "dispatch");
  const scrollRequests = () =>
    dispatch.mock.calls.filter(([transaction]) => transaction.scrolledIntoView)
      .length;

  function Owner({
    selected,
    threads,
    pending = false,
  }: {
    selected: string | null;
    threads: CommentThread[];
    pending?: boolean;
  }) {
    const replies = useCommentReplyDrafts("fixture", "reviewer@example.test");
    const draft = usePendingCommentDraft("fixture");
    useEffect(() => {
      draft.setPendingComment(
        pending ? { quotedText: "passage new", offsetTop: 0 } : null,
      );
    }, [pending, draft.setPendingComment]);
    return (
      <CommentsSidebar
        replyDrafts={replies}
        pendingComment={draft.pendingComment}
        onPendingChange={draft.changePendingComment}
        onPendingDone={(id, threadId) => {
          if (draft.completePendingComment(id)) postedThread(threadId);
        }}
        documentId="fixture"
        threads={threads}
        selectedThreadId={selected}
        currentUserEmail="reviewer@example.test"
        currentUserName="Rae Viewer"
        canComment
        canResolve
        alignToAnchors
        scrollContainerRef={{ current: page }}
        forceVisible
        presentation="inline"
      />
    );
  }

  function render(props: Parameters<typeof Owner>[0]) {
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <CommentDraftProvider
              documentId="fixture"
              currentUserEmail="reviewer@example.test"
            >
              <Owner {...props} />
            </CommentDraftProvider>
          </TooltipProvider>
        </QueryClientProvider>,
      );
    });
  }

  const until = (check: () => void) =>
    act(async () => {
      await vi.waitFor(check);
    });
  const nextFrames = () =>
    act(async () => {
      for (let frame = 0; frame < 2; frame += 1)
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
    });
  const required = <T,>(value: T | null | undefined, what: string): T => {
    if (value == null) throw new Error(`No ${what}`);
    return value;
  };
  const composerIn = (threadId: string) =>
    container.querySelector<HTMLElement>(
      `[data-thread-card="${threadId}"] [contenteditable="true"]`,
    );
  const focusLands = async (target: () => Element | null) => {
    await until(() =>
      expect(document.activeElement).toBe(required(target(), "focus target")),
    );
    await nextFrames();
  };
  const sendButton = (scope: Element) =>
    required(
      scope.querySelector<HTMLButtonElement>("[data-comment-send]"),
      "Send",
    );
  const type = async (scope: Element, value: string) => {
    const editor = required(
      scope.querySelector<HTMLElement>('[contenteditable="true"]'),
      "composer",
    );
    await act(async () => {
      editor.focus();
      const paragraph = document.createElement("p");
      paragraph.textContent = value;
      editor.replaceChildren(paragraph);
      editor.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          inputType: "insertText",
          data: value,
        }),
      );
    });
    await until(() => expect(sendButton(scope).disabled).toBe(false));
  };
  const send = async (scope: Element) => {
    await act(async () => sendButton(scope).click());
    await until(() => expect(actions.create).toHaveBeenCalled());
  };

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    queryClient = new QueryClient();
    postedThread = () => {};
    page = document.createElement("div");
    container = document.createElement("div");
    page.append(container);
    document.body.append(page);
    root = createRoot(container);
    dispatch.mockClear();
  });
  afterEach(() => {
    act(() => root.unmount());
    page.remove();
    queryClient.clear();
    actions.create.mockReset();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });
  afterAll(() => dispatch.mockRestore());

  it("opens the Reply box of a thread clicked in the text without scrolling to it", async () => {
    render({ selected: null, threads: [thread("one"), thread("two")] });
    await nextFrames();
    dispatch.mockClear();

    render({ selected: "two", threads: [thread("one"), thread("two")] });
    await focusLands(() => composerIn("two"));

    expect(scrollRequests()).toBe(0);
  });

  it("posts a reply without scrolling to its box", async () => {
    actions.create.mockResolvedValue({ id: "reply", threadId: "one" });
    render({ selected: "one", threads: [thread("one")] });
    await focusLands(() => composerIn("one"));
    const card = required(
      container.querySelector('[data-thread-card="one"]'),
      "card",
    );
    await type(card, "A reply to keep");
    dispatch.mockClear();

    await send(card);
    await until(() => expect(composerIn("one")?.textContent).toBe(""));
    await nextFrames();
    render({ selected: "one", threads: [thread("one", ["reply"])] });
    await nextFrames();

    expect(actions.create).toHaveBeenCalledWith(
      expect.objectContaining({ threadId: "one", content: "A reply to keep" }),
    );
    expect(document.activeElement).toBe(composerIn("one"));
    expect(scrollRequests()).toBe(0);
  });

  it("posts a new comment and opens its thread without scrolling to it", async () => {
    actions.create.mockResolvedValue({ id: "fresh-root", threadId: "fresh" });
    let posted: string | undefined;
    postedThread = (threadId) => {
      posted = threadId;
    };
    render({ selected: null, threads: [thread("one")], pending: true });
    await until(() =>
      expect(
        container.querySelector(
          '[data-comment-pending] [contenteditable="true"]',
        ),
      ).not.toBeNull(),
    );
    const pending = required(
      container.querySelector("[data-comment-pending]"),
      "new comment",
    );
    await type(pending, "A new comment");
    dispatch.mockClear();

    await send(pending);
    await until(() => expect(posted).toBe("fresh"));
    await nextFrames();
    render({
      selected: "fresh",
      threads: [thread("one"), thread("fresh")],
      pending: false,
    });
    await focusLands(() => composerIn("fresh"));

    expect(scrollRequests()).toBe(0);
  });

  it("hands focus back to the card on Escape without scrolling to it", async () => {
    render({ selected: "one", threads: [thread("one")] });
    await focusLands(() => composerIn("one"));
    const focus = vi.spyOn(HTMLElement.prototype, "focus");

    await act(async () => {
      required(composerIn("one"), "Reply box").dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          code: "Escape",
          keyCode: 27,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    const card = required(
      container.querySelector<HTMLElement>('[data-thread-card="one"]'),
      "card",
    );
    await until(() => expect(document.activeElement).toBe(card));

    const options = focus.mock.calls[focus.mock.contexts.indexOf(card)]?.[0];
    focus.mockRestore();
    expect(options).toEqual({ preventScroll: true });
  });
});
