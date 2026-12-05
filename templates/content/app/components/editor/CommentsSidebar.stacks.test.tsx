// @vitest-environment happy-dom

import type { ResourceSuggestion } from "@agent-native/core/review";
import type { CommentAiRequest } from "@shared/comment-ai";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import type { CommentThread } from "@/hooks/use-comments";

import type { CommentAiController } from "./comment-ai";
import { commentThreadAt } from "./comment-block-anchors";
import { richEditor, setRichEditorValue } from "./comment-composer-test-utils";
import { CommentDraftProvider } from "./comment-drafts";
import {
  CommentsSidebar,
  useCommentReplyDrafts,
  usePendingCommentDraft,
  type PendingCommentSelection,
} from "./CommentsSidebar";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const actions = vi.hoisted(() => ({
  create: vi.fn(),
  resolve: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("@/hooks/use-comments", () => ({
  useCreateComment: () => ({
    mutateAsync: actions.create,
    isPending: false,
    reconcileAmbiguous: vi.fn(),
  }),
  useEditComment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReactToComment: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteComment: () => ({ mutateAsync: actions.remove, isPending: false }),
  useResolveComment: () => ({ mutateAsync: actions.resolve, isPending: false }),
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
  useT: () => (key: string, params?: { count?: number }) =>
    params?.count === undefined ? key : `${key}:${params.count}`,
}));
vi.mock("@agent-native/toolkit/app/review", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/toolkit/app/review")
  >()),
  CommentBody: ({ body }: { body: string }) => body,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const AUTHORS: Record<string, string> = {
  a: "ada@example.test",
  b: "jo@example.test",
  c: "sam@example.test",
  d: "lee@example.test",
};

/** A queried element the test can't go on without. */
function found<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("Expected the element to be on the page");
  return value;
}

function thread(
  id: string,
  times: string[],
  { resolved = false }: { resolved?: boolean } = {},
): CommentThread {
  const author = AUTHORS[id] ?? "reviewer@example.test";
  return {
    threadId: id,
    quotedText: `quote ${id}`,
    prefix: null,
    suffix: null,
    startOffset: 0,
    field: null,
    resolved,
    comments: times.map((created_at, index) => ({
      id: `${id}-${index}`,
      document_id: "fixture",
      thread_id: id,
      parent_id: index === 0 ? null : `${id}-0`,
      content: index === 0 ? `Comment ${id}` : `Reply ${id} ${index}`,
      quoted_text: `quote ${id}`,
      anchor_prefix: null,
      anchor_suffix: null,
      anchor_start_offset: 0,
      mentions: [],
      author_email: author,
      author_name: author.split("@")[0],
      resolved: resolved ? 1 : 0,
      created_at,
      updated_at: created_at,
      notion_comment_id: null,
      submission_source: "frontend",
    })),
  };
}

// A paragraph with four open threads and one resolved, a paragraph with one
// thread, and a list whose first item has two.
const THREADS = [
  thread("a", ["2026-10-20T09:00:00Z"]),
  thread("b", ["2026-10-20T10:00:00Z", "2026-10-20T10:30:00Z"]),
  thread("c", ["2026-10-20T11:00:00Z"]),
  thread("d", ["2026-10-20T12:00:00Z"]),
  thread("r", ["2026-10-20T13:00:00Z"], { resolved: true }),
  thread("solo", ["2026-10-20T08:00:00Z"]),
  thread("l1", ["2026-10-20T07:00:00Z"]),
  thread("l2", ["2026-10-20T07:30:00Z"]),
  thread("l3", ["2026-10-20T07:45:00Z"]),
];

const DOC = `
  <div data-document-scroll-content>
    <div class="ProseMirror">
      <p>Review: <span data-comment-thread="a">alpha</span>, <span data-comment-thread="b">beta</span>,
        <span data-comment-thread="r">resolved</span>, <span data-comment-thread="c">gamma</span>,
        <span data-comment-thread="d">delta</span>, <span data-slot="intro">and more</span>.</p>
      <p><span data-comment-thread="solo">solo</span> <span data-slot="solo">beside it</span></p>
      <ul>
        <li><p><span data-comment-thread="l1">one</span> <span data-comment-thread="l2">two</span></p></li>
        <li><p><span data-comment-thread="l3">three</span></p></li>
      </ul>
    </div>
  </div>`;

type Harness = {
  selected: string | null;
  select: (id: string | null) => void;
  hover: (id: string | null) => void;
  comment: (selection: PendingCommentSelection) => void;
  activated: string[];
};
const harness = { activated: [] } as unknown as Harness;
let commentAi: CommentAiController | undefined;
let suggestions: ResourceSuggestion[] = [];

function aiRequest(
  threadId: string,
  status: CommentAiRequest["status"],
  overrides: Partial<CommentAiRequest> = {},
): CommentAiRequest {
  return {
    operationId: `request-${threadId}`,
    requestId: `request-${threadId}`,
    documentId: "fixture",
    threadId,
    rootCommentId: `${threadId}-0`,
    submittedMode: "suggest",
    instructions: "Tighten this",
    submittedProvider: null,
    submittedModel: null,
    submittedEngine: null,
    intent: "suggest",
    status,
    attemptId: null,
    attemptCount: 1,
    runId: null,
    agentThreadId: null,
    agentTurnId: null,
    model: "claude-haiku-5-5",
    engine: "anthropic",
    result: null,
    errorCode: null,
    error: null,
    createdAt: "2026-10-20T12:00:00Z",
    updatedAt: "2026-10-20T12:01:00Z",
    ...overrides,
  };
}

function aiWith(requests: CommentAiRequest[]): CommentAiController {
  return {
    requests,
    serverRequests: requests,
    startingThreadIds: new Set<string>(),
    stoppingRequestIds: new Set<string>(),
    continuations: new Map(),
    transcriptRevision: 0,
    start: vi.fn(),
    continue: vi.fn(),
    retry: vi.fn().mockResolvedValue(undefined),
    resume: vi.fn(),
    stop: vi.fn().mockResolvedValue(undefined),
    open: vi.fn(),
    undo: vi.fn(),
    freshResolutions: new Map(),
    dismissResolution: vi.fn(),
  };
}

function askedSuggestion(id: string, threadId: string): ResourceSuggestion {
  return {
    id,
    proposalId: `proposal-${id}`,
    proposalSummary: "Suggest edits",
    revision: 1,
    resourceType: "document",
    resourceId: "fixture",
    adapterKind: "markdown",
    adapterVersion: 1,
    threadId: `suggestion-${id}`,
    authorEmail: "reviewer@example.test",
    actorKind: "agent",
    baseRevision: "base",
    status: "pending",
    summary: `Edit ${id}`,
    ownerEmail: "reviewer@example.test",
    orgId: null,
    visibility: "private",
    createdAt: "2026-10-20T12:01:00Z",
    updatedAt: "2026-10-20T12:01:00Z",
    metadata: {
      sourceThreadId: threadId,
      commentAiRequestId: `request-${threadId}`,
    },
    operations: [],
  };
}

function Owner({
  threads,
  scroll,
  presentation,
  canComment,
  surface,
}: {
  threads: CommentThread[];
  scroll: HTMLDivElement;
  presentation: "inline" | "history";
  canComment: boolean;
  surface?: "rail" | "popover";
}) {
  const replies = useCommentReplyDrafts("fixture", "reviewer@example.test");
  const pending = usePendingCommentDraft("fixture");
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  harness.selected = selected;
  harness.select = setSelected;
  harness.hover = setHovered;
  // As the editor does: a new comment clears the selection.
  harness.comment = (selection) => {
    pending.setPendingComment(selection);
    setSelected(null);
    setHovered(null);
  };
  return (
    <CommentsSidebar
      replyDrafts={replies}
      pendingComment={pending.pendingComment}
      onPendingChange={pending.changePendingComment}
      onPendingDone={(id, threadId) => {
        if (!pending.completePendingComment(id)) return;
        if (threadId) setSelected(threadId);
      }}
      documentId="fixture"
      threads={threads}
      scrollContainerRef={{ current: scroll }}
      activeThreadId={hovered ?? selected}
      selectedThreadId={selected}
      hoveredThreadId={hovered}
      onActivateThread={(id) => {
        harness.activated.push(id);
        pending.setPendingComment(null);
        setHovered(null);
        setSelected(id);
      }}
      onSelectedThreadChange={setSelected}
      onHoveredThreadChange={setHovered}
      currentUserEmail="reviewer@example.test"
      canComment={canComment}
      canResolve
      alignToAnchors
      forceVisible
      presentation={presentation}
      surface={surface}
      suggestions={suggestions}
      {...(commentAi ? { commentAi } : {})}
    />
  );
}

describe("comment stacks in the margin", () => {
  let root: Root;
  let container: HTMLDivElement;
  let scroll: HTMLDivElement;
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient();
    actions.create.mockReset();
    actions.resolve.mockReset();
    actions.remove.mockReset();
    harness.activated = [];
    commentAi = undefined;
    suggestions = [];
    scroll = document.createElement("div");
    scroll.innerHTML = DOC;
    document.body.append(scroll);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    scroll.remove();
    queryClient.clear();
    window.localStorage.clear();
  });

  function render(
    threads: CommentThread[] = THREADS,
    presentation: "inline" | "history" = "inline",
    canComment = true,
    surface?: "rail" | "popover",
  ) {
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <CommentDraftProvider
              documentId="fixture"
              currentUserEmail="reviewer@example.test"
            >
              <Owner
                threads={threads}
                scroll={scroll}
                presentation={presentation}
                canComment={canComment}
                surface={surface}
              />
            </CommentDraftProvider>
          </TooltipProvider>
        </QueryClientProvider>,
      );
    });
  }

  async function wait(ms: number) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  }

  /** The margin's cards in order: a thread id, or `stack:<front>`. */
  function margin() {
    return [
      ...container.querySelectorAll<HTMLElement>(
        "[data-comment-layout-thread]",
      ),
    ].map((item) => {
      const stack = item.querySelector<HTMLElement>(
        '[data-comment-stack-state="folded"]',
      );
      return stack
        ? `stack:${stack.dataset.commentStackFront}`
        : item.dataset.commentLayoutThread;
    });
  }

  function foldedStacks() {
    return [
      ...container.querySelectorAll<HTMLElement>(
        '[data-comment-stack-state="folded"]',
      ),
    ];
  }

  function openButton(front: string) {
    return container.querySelector<HTMLButtonElement>(
      `[data-comment-stack-front="${front}"] [data-comment-stack-open]`,
    )!;
  }

  function collapseButton() {
    return container.querySelector<HTMLButtonElement>(
      "[data-comment-stack-collapse]",
    );
  }

  function markPending(slot: string) {
    scroll
      .querySelector(`[data-slot="${slot}"]`)!
      .classList.add("comment-highlight", "comment-highlight--pending");
  }

  function spreadBlocks() {
    const tops: Record<string, number> = {
      solo: 1000,
      l1: 2000,
      l2: 2000,
      l3: 3000,
    };
    const layout = vi
      .spyOn(Element.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: Element) {
        const top = tops[this.getAttribute("data-comment-thread") ?? ""] ?? 0;
        return DOMRect.fromRect({ x: 0, y: top, width: 0, height: 0 });
      });
    onTestFinished(() => layout.mockRestore());
  }

  it("folds every block with two or more open threads into one card", () => {
    render();
    expect(margin()).toEqual(["stack:d", "solo", "stack:l2", "l3"]);
    const front = found(
      found(foldedStacks()[0]).querySelector("[data-comment-stack-front-card]"),
    );
    // The newest thread is in front: its quote, its first comment, and
    // how many replies it has.
    expect(front.textContent).toContain("quote d");
    expect(front.textContent).toContain("Comment d");
    expect(front.textContent).not.toContain("Comment a");
    // Resolved threads are dropped, so the count is of open threads.
    expect(front.textContent).toContain("comments.stackMore:3");
    expect(
      front.querySelectorAll("[data-comment-stack-footer] [title]"),
    ).toHaveLength(3);
    const open = openButton("d");
    expect(open.getAttribute("aria-expanded")).toBe("false");
    expect(open.getAttribute("aria-label")).toBe("comments.stackShowAll:4");
  });

  it("keeps the other threads' cards unseen behind the front, so it keeps its size when the front changes", () => {
    render();
    const behind = [
      ...found(foldedStacks()[0]).querySelectorAll<HTMLElement>(
        "[data-comment-stack-behind]",
      ),
    ];
    expect(behind.map((card) => card.dataset.commentStackBehind)).toEqual([
      "a",
      "b",
      "c",
    ]);
    for (const card of behind) {
      expect(card.classList.contains("invisible")).toBe(true);
      expect(card.getAttribute("aria-hidden")).toBe("true");
      expect(card.hasAttribute("inert")).toBe(true);
    }
  });

  it("stacks a quote across blocks under its first block, spaced as the page reads it, in front or behind", async () => {
    scroll.innerHTML = `
      <div data-document-scroll-content>
        <div class="ProseMirror">
          <p><span data-comment-thread="near">near</span> and the
            <span data-comment-thread="across">end of one</span></p>
          <p><span data-comment-thread="across">start of two</span></p>
        </div>
      </div>`;
    const across = {
      ...thread("across", ["2026-10-20T09:00:00Z"]),
      quotedText: "end of onestart of two",
    };
    render([across, thread("near", ["2026-10-20T10:00:00Z"])]);
    expect(margin()).toEqual(["stack:near"]);
    const stack = found(foldedStacks()[0]);
    expect(
      found(stack.querySelector('[data-comment-stack-behind="across"]'))
        .textContent,
    ).toContain("end of one start of two");

    act(() => harness.hover("across"));
    await wait(220);
    expect(margin()).toEqual(["stack:across"]);
    const front = found(
      found(foldedStacks()[0]).querySelector("[data-comment-stack-front-card]"),
    );
    expect(front.textContent).toContain("end of one start of two");
    expect(
      found(
        found(foldedStacks()[0]).querySelector(
          "[data-comment-stack-description]",
        ),
      ).textContent,
    ).toContain("end of one start of two");
  });

  it("describes a folded stack to screen readers, though its preview is inert", () => {
    render();
    const description = document.getElementById(
      openButton("d").getAttribute("aria-describedby")!,
    )!;
    // An inert node describes nothing, so the description lives outside the
    // preview, hidden from sight rather than from assistive technology.
    expect(description.closest("[inert]")).toBeNull();
    expect(description.hidden).toBe(true);
    expect([...description.children].map((line) => line.textContent)).toEqual([
      "quote d",
      "lee",
      "Comment d",
      "ada",
      "jo",
      "sam",
      "comments.stackMore:3",
    ]);

    act(() => harness.select("b"));
    act(() => collapseButton()!.click());
    expect(
      document.getElementById(openButton("b").getAttribute("aria-describedby")!)
        ?.textContent,
    ).toContain("comments.replyCount:1");
  });

  it("shows a front thread's reply count", () => {
    render();
    act(() => harness.select("b"));
    act(() => collapseButton()!.click());
    expect(foldedStacks()[0].textContent).toContain("comments.replyCount:1");
  });

  it("leaves single-thread blocks and the comments panel as they were", () => {
    render([THREADS[5], THREADS[8]]);
    expect(margin()).toEqual(["solo", "l3"]);
    expect(container.querySelector("[data-comment-stack]")).toBeNull();
    expect(
      container.querySelector('[data-thread-card="solo"] [data-comment-quote]'),
    ).toBeNull();

    render(THREADS, "history");
    expect(container.querySelector("[data-comment-stack]")).toBeNull();
    expect(
      [...container.querySelectorAll("[data-thread-card]")]
        .map((card) => card.getAttribute("data-thread-card"))
        .sort(),
    ).toEqual(["a", "b", "c", "d", "l1", "l2", "l3", "solo"]);
  });

  it("leaves a comment on the whole page out of the margin and its stacks", () => {
    // Newer than every thread, so it would be a stack's front if it joined one.
    const page = thread("page", ["2026-10-21T09:00:00Z"]);
    page.quotedText = null;
    page.comments[0].quoted_text = null;

    render([...THREADS, page]);
    expect(margin()).toEqual(["stack:d", "solo", "stack:l2", "l3"]);
    expect(container.querySelector('[data-thread-card="page"]')).toBeNull();

    render([...THREADS, page], "history");
    expect(container.querySelector("[data-comment-stack]")).toBeNull();
    expect(container.querySelector('[data-thread-card="page"]')).not.toBeNull();
  });

  it("puts a thread on a video beside the video, named by the video", () => {
    const clip = thread("clip", ["2026-10-20T06:00:00Z"]);
    clip.quotedText = null;
    found(clip.comments[0]).quoted_text = null;
    clip.block = { blockId: "video-1", blockType: "video" };
    found(scroll.querySelector(".ProseMirror")).insertAdjacentHTML(
      "beforeend",
      '<div data-comment-block-threads="clip"><video></video></div>',
    );

    render([found(THREADS[5]), clip]);
    expect(margin()).toEqual(["solo", "clip"]);
    expect(container.textContent).not.toContain("comments.unanchored");

    render([found(THREADS[5]), clip], "history");
    expect(
      container.querySelector('[data-thread-card="clip"] [data-comment-quote]')
        ?.textContent,
    ).toBe("editor.media.video");
  });

  it("lists a thread on a video with no mark as unanchored, and puts it beside the video once it has one", async () => {
    const clip = thread("clip", ["2026-10-20T06:00:00Z"]);
    clip.quotedText = null;
    found(clip.comments[0]).quoted_text = null;
    clip.block = { blockId: "video-1", blockType: "video" };

    const unanchored = () =>
      container.querySelector(
        '[data-comment-layout-thread="clip"] [data-unanchored-comments]',
      );

    render([found(THREADS[5]), clip]);
    await wait(50);
    expect(unanchored()).not.toBeNull();

    found(scroll.querySelector(".ProseMirror")).insertAdjacentHTML(
      "beforeend",
      '<div data-comment-block-threads="clip"><video></video></div>',
    );
    await wait(50);
    expect(unanchored()).toBeNull();
    expect(margin()).toEqual(["solo", "clip"]);
    expect(container.textContent).not.toContain("comments.unanchored");
  });

  it("stacks a thread on a video with the highlights in its block", () => {
    const clip = thread("clip", ["2026-10-21T06:00:00Z"]);
    clip.quotedText = null;
    found(clip.comments[0]).quoted_text = null;
    clip.block = { blockId: "video-1", blockType: "video" };
    found(scroll.querySelector("li")).insertAdjacentHTML(
      "beforeend",
      '<div data-comment-block-threads="clip"><video></video></div>',
    );

    render([...THREADS, clip]);
    expect(margin()).toEqual(["stack:d", "solo", "stack:clip", "l3"]);
    expect(found(foldedStacks()[1]).textContent).toContain(
      "editor.media.video",
    );
  });

  it("opens a video's stack with its new thread, and the video keeps it open", async () => {
    const onVideo = (threadId: string, at: string) => {
      const item = thread(threadId, [at]);
      item.quotedText = null;
      found(item.comments[0]).quoted_text = null;
      item.block = { blockId: "video-1", blockType: "video" };
      return item;
    };
    const clip = onVideo("clip", "2026-10-21T06:00:00Z");
    found(scroll.querySelector(".ProseMirror")).insertAdjacentHTML(
      "beforeend",
      '<div data-comment-block-threads="clip"><video></video></div>',
    );
    render([found(THREADS[5]), clip]);
    const ring = found(scroll.querySelector("[data-comment-block-threads]"));
    ring.classList.add("comment-highlight", "comment-highlight--pending");
    act(() =>
      harness.comment({
        quotedText: "",
        offsetTop: 0,
        range: { from: 0, to: 1, blockId: "video-1" },
        block: { blockId: "video-1", blockType: "video" },
      }),
    );
    await wait(60);
    actions.create.mockImplementation(async () => {
      ring.className = "";
      ring.setAttribute("data-comment-block-threads", "clip new");
      render([
        found(THREADS[5]),
        clip,
        onVideo("new", new Date().toISOString()),
      ]);
      return { id: "new-0", threadId: "new" };
    });
    await setRichEditorValue(
      found(
        richEditor(found(container.querySelector("[data-comment-pending]"))),
      ),
      "Louder",
    );
    await act(async () =>
      found(
        container.querySelector<HTMLButtonElement>(
          '[aria-label="comments.submit"]',
        ),
      ).click(),
    );
    expect(harness.selected).toBe("new");
    expect(margin()).toEqual(expect.arrayContaining(["clip", "new"]));
    expect(collapseButton()).not.toBeNull();

    act(() => found(scroll.querySelector("video")).click());
    expect(margin()).toEqual(expect.arrayContaining(["clip", "new"]));
    expect(collapseButton()).not.toBeNull();
  });

  it("brings a highlight's thread to the front once the pointer rests on it", async () => {
    render();
    act(() => harness.hover("b"));
    await wait(60);
    // Passing over a highlight on the way to the margin changes nothing.
    act(() => harness.hover(null));
    await wait(200);
    expect(margin()[0]).toBe("stack:d");

    act(() => harness.hover("b"));
    await wait(220);
    expect(margin()[0]).toBe("stack:b");
    // It stays in front after the pointer leaves, so the card can be reached.
    act(() => harness.hover(null));
    await wait(220);
    expect(margin()[0]).toBe("stack:b");
  });

  it("keeps the default front in front once the pointer has rested on it", async () => {
    render();
    act(() => harness.hover("d"));
    await wait(220);
    act(() => harness.hover(null));
    // A reply elsewhere would otherwise make another thread the newest.
    const replied = thread("a", [
      "2026-10-20T09:00:00Z",
      "2026-10-20T14:00:00Z",
    ]);
    render(THREADS.map((item) => (item.threadId === "a" ? replied : item)));
    expect(margin()[0]).toBe("stack:d");
  });

  it("stacks a thread whose highlight gains its id after the thread arrives", async () => {
    // A posted comment's highlight can reuse the draft's span.
    render([...THREADS, thread("late", ["2026-10-20T15:00:00Z"])]);
    expect(margin()).not.toContain("stack:late");
    act(() =>
      scroll
        .querySelector('[data-slot="solo"]')!
        .setAttribute("data-comment-thread", "late"),
    );
    await wait(60);
    expect(margin()).toEqual(["stack:d", "stack:late", "stack:l2", "l3"]);
  });

  it("opens from its card, laying the block's threads out in document order", () => {
    render();
    act(() => openButton("d").click());
    expect(harness.activated).toEqual(["d"]);
    expect(harness.selected).toBe("d");
    expect(margin()).toEqual(["a", "b", "c", "d", "solo", "stack:l2", "l3"]);
    expect(collapseButton()?.getAttribute("aria-expanded")).toBe("true");
    expect(
      container.querySelector("[data-comment-stack-guide]"),
    ).not.toBeNull();
    // Cards in an open stack repeat their quote, since they no longer sit
    // level with their own highlight.
    expect(
      container.querySelector('[data-thread-card="a"] [data-comment-quote]')
        ?.textContent,
    ).toBe("quote a");
  });

  it("shows an open stack's quotes as text to a viewer who can't comment", () => {
    render(THREADS, "inline", false);
    act(() => harness.select("b"));
    const quote = () =>
      container.querySelector<HTMLElement>(
        '[data-thread-card="a"] [data-comment-quote]',
      )!;
    expect(quote().textContent).toBe("quote a");
    // A button here would do nothing for them.
    expect(quote().closest("button")).toBeNull();

    render();
    act(() => quote().click());
    expect(harness.selected).toBe("a");
  });

  it("moves focus and scroll to the opened card, and focus back on Collapse", async () => {
    const scrolled: Element[] = [];
    const scrollIntoView = vi
      .spyOn(Element.prototype, "scrollIntoView")
      .mockImplementation(function (this: Element) {
        scrolled.push(this);
      });
    try {
      render();
      openButton("d").focus();
      act(() => openButton("d").click());
      const card = container.querySelector('[data-thread-card="d"]');
      expect(document.activeElement).toBe(card);
      expect(scrollIntoView).not.toHaveBeenCalled();
      await wait(320);
      expect(scrolled).toEqual([card]);
      expect(scrollIntoView).toHaveBeenCalledWith({
        block: "nearest",
        behavior: "smooth",
      });

      act(() => collapseButton()!.click());
      expect(document.activeElement).toBe(openButton("d"));
    } finally {
      scrollIntoView.mockRestore();
    }
  });

  it("starts an open stack at the top of the margin, not above it", () => {
    render();
    // Every highlight here sits at the margin's top, so keeping the last
    // thread level with its own would push the Collapse row above it.
    act(() => harness.select("d"));
    const header = container.querySelector<HTMLElement>(
      '[data-comment-stack-state="open"]',
    )!;
    expect(header.style.top).toBe("0px");
  });

  it("opens from any highlight in the block, on that thread", () => {
    render();
    act(() => harness.select("b"));
    expect(margin()).toEqual(["a", "b", "c", "d", "solo", "stack:l2", "l3"]);
    expect(
      container.querySelector(
        '[data-thread-card="b"] [data-comment-reply-composer]',
      ),
    ).not.toBeNull();
  });

  it("opens a selected thread's stack once its highlight is measured", async () => {
    spreadBlocks();
    const highlight = scroll.querySelector('[data-comment-thread="b"]')!;
    highlight.removeAttribute("data-comment-thread");
    render();
    // Selected before the margin knows its block, as from a link.
    act(() => harness.select("b"));
    act(() => highlight.setAttribute("data-comment-thread", "b"));
    await wait(60);
    expect(margin()).toEqual(["a", "b", "c", "d", "solo", "stack:l2", "l3"]);
    expect(collapseButton()).not.toBeNull();
  });

  it("keeps a stack open when its selected thread is resolved", async () => {
    spreadBlocks();
    const three = THREADS.filter((item) => item.threadId !== "d");
    render(three);
    act(() => harness.select("b"));
    const resolve = (item: CommentThread) =>
      item.threadId === "b" ? { ...item, resolved: true } : item;
    // The margin measures again only after the editor drops the highlight.
    render(three.map(resolve));
    expect(collapseButton()).not.toBeNull();
    act(() =>
      scroll
        .querySelector('[data-comment-thread="b"]')!
        .removeAttribute("data-comment-thread"),
    );
    await wait(60);
    expect(margin()).toEqual(
      expect.arrayContaining(["a", "c", "solo", "stack:l2", "l3"]),
    );
    expect(foldedStacks()).toHaveLength(1);
    expect(collapseButton()).not.toBeNull();
  });

  it("keeps a stack opened before measurement open when that thread is resolved", async () => {
    const highlight = scroll.querySelector('[data-comment-thread="b"]')!;
    highlight.removeAttribute("data-comment-thread");
    render();
    act(() => harness.select("b"));
    act(() => highlight.setAttribute("data-comment-thread", "b"));
    await wait(60);
    render(
      THREADS.map((item) =>
        item.threadId === "b" ? { ...item, resolved: true } : item,
      ),
    );
    act(() => highlight.removeAttribute("data-comment-thread"));
    await wait(60);
    expect(collapseButton()).not.toBeNull();
    expect(margin()).toEqual(expect.arrayContaining(["a", "c", "d"]));
  });

  function clickResolve(threadId: string) {
    const button = container.querySelector<HTMLButtonElement>(
      `[data-thread-card="${threadId}"] [data-comment-resolve]`,
    );
    if (!button) throw new Error(`No Resolve button on ${threadId}'s card`);
    act(() => button.click());
  }

  /** Clicks Resolve on a card, then plays back the saved resolution. */
  async function resolveFromCard(threadId: string, threads = THREADS) {
    clickResolve(threadId);
    const resolved = threads.map((item) =>
      item.threadId === threadId ? { ...item, resolved: true } : item,
    );
    render(resolved);
    const highlight = scroll.querySelector(
      `[data-comment-thread="${threadId}"]`,
    );
    if (!highlight) throw new Error(`No highlight for ${threadId}`);
    act(() => highlight.removeAttribute("data-comment-thread"));
    await wait(60);
  }

  it("closes a card resolved from it", async () => {
    render();
    act(() => harness.select("solo"));
    expect(margin()).toContain("solo");
    await resolveFromCard("solo");
    expect(harness.selected).toBeNull();
    expect(margin()).not.toContain("solo");
  });

  it("opens the next thread of an open stack resolved from its card", async () => {
    render();
    act(() => harness.select("b"));
    await resolveFromCard("b");
    expect(harness.selected).toBe("c");
    expect(collapseButton()).not.toBeNull();
    expect(margin()).toEqual(expect.arrayContaining(["a", "c", "d"]));
    expect(margin()).not.toContain("b");
  });

  it("opens the other thread of a stack resolved from its card down to one thread", async () => {
    render();
    act(() => harness.select("l1"));
    await resolveFromCard("l1");
    expect(harness.selected).toBe("l2");
    expect(collapseButton()).toBeNull();
    expect(margin()).not.toContain("l1");
    expect(
      container.querySelector(
        '[data-thread-card="l2"] [data-comment-reply-composer]',
      ),
    ).not.toBeNull();
  });

  it("closes the popover when its thread is resolved from it", async () => {
    render(THREADS, "inline", true, "popover");
    act(() => harness.select("solo"));
    expect(container.querySelector('[data-thread-card="solo"]')).not.toBeNull();
    clickResolve("solo");
    await wait(0);
    expect(harness.selected).toBeNull();
  });

  it("opens a card again when its resolve fails", async () => {
    actions.resolve.mockRejectedValueOnce(new Error("offline"));
    render();
    act(() => harness.select("solo"));
    clickResolve("solo");
    await wait(0);
    expect(harness.selected).toBe("solo");
    expect(margin()).toContain("solo");
  });

  /** Holds the next resolve request open; the returned function fails it. */
  function holdResolve() {
    let reject: (error: Error) => void = () => {};
    actions.resolve.mockImplementationOnce(
      () =>
        new Promise((_resolve, fail) => {
          reject = fail;
        }),
    );
    return async () => {
      await act(async () => reject(new Error("offline")));
    };
  }

  it("keeps a newer selection when a resolve fails", async () => {
    const failResolve = holdResolve();
    render();
    act(() => harness.select("solo"));
    clickResolve("solo");
    expect(harness.selected).toBeNull();
    act(() => harness.select("a"));
    await failResolve();
    expect(harness.selected).toBe("a");
  });

  it("keeps a new comment started while a resolve fails", async () => {
    const failResolve = holdResolve();
    render();
    act(() => harness.select("solo"));
    clickResolve("solo");
    act(() => harness.comment({ quotedText: "beside it", offsetTop: 0 }));
    await failResolve();
    expect(harness.selected).toBeNull();
  });

  it("keeps the next thread chosen again after another when a resolve fails", async () => {
    const failResolve = holdResolve();
    render();
    act(() => harness.select("b"));
    clickResolve("b");
    expect(harness.selected).toBe("c");
    act(() => harness.select("a"));
    act(() => harness.select("c"));
    await failResolve();
    expect(harness.selected).toBe("c");
  });

  it("forgets a stack resolved down to one thread", async () => {
    render();
    act(() => harness.select("l1"));
    const resolved = THREADS.map((item) =>
      item.threadId === "l1" ? { ...item, resolved: true } : item,
    );
    render(resolved);
    const highlight = scroll.querySelector('[data-comment-thread="l1"]')!;
    act(() => highlight.removeAttribute("data-comment-thread"));
    await wait(60);
    expect(collapseButton()).toBeNull();
    // A thread arriving later makes a new stack, which nobody has opened.
    act(() => highlight.setAttribute("data-comment-thread", "l4"));
    render([...resolved, thread("l4", ["2026-10-20T16:00:00Z"])]);
    await wait(60);
    expect(margin()).toContain("stack:l4");
    expect(collapseButton()).toBeNull();
  });

  it("ignores hovering while its stack is open", async () => {
    render();
    act(() => harness.select("b"));
    act(() => harness.hover("c"));
    await wait(220);
    act(() => harness.hover(null));
    act(() => collapseButton()!.click());
    expect(margin()[0]).toBe("stack:b");
  });

  it("folds on Collapse, keeping the thread you were on in front", () => {
    render();
    act(() => harness.select("a"));
    act(() => harness.select("c"));
    act(() => collapseButton()!.click());
    expect(harness.selected).toBeNull();
    expect(margin()).toEqual(["stack:c", "solo", "stack:l2", "l3"]);
  });

  it("folds when the selection is dismissed or the margin's empty space is clicked", () => {
    render();
    act(() => harness.select("a"));
    act(() => harness.select(null));
    expect(margin()[0]).toBe("stack:a");

    act(() => harness.select("b"));
    void act(() =>
      container
        .querySelector<HTMLElement>("[data-comments-sidebar]")!
        .dispatchEvent(new MouseEvent("click", { bubbles: true })),
    );
    expect(harness.selected).toBeNull();
    expect(margin()[0]).toBe("stack:b");
  });

  describe("AI work in a folded stack", () => {
    const aiStatus = () =>
      found(
        found(foldedStacks()[0]).querySelector<HTMLElement>(
          "[data-comment-stack-ai]",
        ),
      );
    const button = (within: HTMLElement, label: string) =>
      found(
        [...within.querySelectorAll<HTMLButtonElement>("button")].find(
          (candidate) => candidate.textContent === label,
        ),
      );

    it("puts the thread AI is working on in front, with Stop", () => {
      const ai = aiWith([aiRequest("b", "running")]);
      commentAi = ai;
      render();
      expect(margin()).toEqual(["stack:b", "solo", "stack:l2", "l3"]);
      expect(
        found(aiStatus().querySelector<HTMLElement>("[data-comment-ai-status]"))
          .dataset.commentAiStatus,
      ).toBe("running");
      act(() => button(aiStatus(), "comments.aiStop").click());
      expect(ai.stop).toHaveBeenCalledWith(
        expect.objectContaining({ threadId: "b" }),
      );
      act(() => openButton("b").click());
      expect(collapseButton()).not.toBeNull();
    });

    it("says only that AI is working or queued on the folded card, and the model and step in the opened thread", () => {
      const label = (within: Element | null) =>
        found(found(within).querySelector('[role="status"]')?.lastElementChild)
          .textContent;
      for (const [status, folded, opened] of [
        ["queued", "comments.aiQueued", "comments.aiQueuedNamed"],
        ["running", "comments.aiWorking", "comments.aiWorkingNamed"],
        ["refreshing", "comments.aiWorking", "comments.aiRefreshing"],
      ] as const) {
        commentAi = aiWith([aiRequest("b", status)]);
        render();
        expect(label(aiStatus())).toBe(folded);
        act(() => openButton("b").click());
        expect(label(container.querySelector('[data-thread-card="b"]'))).toBe(
          opened,
        );
        act(() => found(collapseButton()).click());
      }
    });

    it("says why AI failed on the folded card, with Retry", () => {
      const ai = aiWith([
        aiRequest("c", "failed", { error: "The model timed out" }),
      ]);
      commentAi = ai;
      render();
      expect(margin()[0]).toBe("stack:c");
      expect(aiStatus().textContent).toContain("comments.aiFailed");
      expect(
        aiStatus().querySelector("[data-comment-ai-reason]")?.textContent,
      ).toBe("The model timed out");
      act(() => button(aiStatus(), "comments.retry").click());
      expect(ai.retry).toHaveBeenCalledWith(
        expect.objectContaining({ threadId: "c" }),
      );
    });

    it("keeps a long failure on one line on the folded card, with Retry, and shows all of it once opened", () => {
      const error = `The model provider refused the request. ${"Details follow. ".repeat(56)}`;
      const ai = aiWith([aiRequest("c", "failed", { error })]);
      commentAi = ai;
      render();
      const reason = found(
        aiStatus().querySelector<HTMLElement>("[data-comment-ai-reason]"),
      );
      expect(reason.textContent).toBe(error.trim());
      expect(reason.className).toContain("truncate");
      expect(found(reason.parentElement).className).not.toContain(
        "break-words",
      );
      act(() => button(aiStatus(), "comments.retry").click());
      expect(ai.retry).toHaveBeenCalledWith(
        expect.objectContaining({ threadId: "c" }),
      );

      act(() => openButton("c").click());
      const opened = found(
        container.querySelector<HTMLElement>(
          '[data-thread-card="c"] [data-comment-ai-reason]',
        ),
      );
      expect(opened.textContent).toBe(error.trim());
      expect(opened.className).not.toContain("truncate");
      expect(found(opened.parentElement).className).toContain("break-words");
    });

    it("says a suggestion is ready, and drops it once decided", () => {
      commentAi = aiWith([
        aiRequest("a", "suggested", { result: { suggestionId: "s1" } }),
      ]);
      suggestions = [askedSuggestion("s1", "a")];
      render();
      expect(margin()[0]).toBe("stack:a");
      expect(
        aiStatus().querySelector('[data-comment-ai-status="suggested"]')
          ?.textContent,
      ).toContain("comments.aiSuggestionReady");

      suggestions = [{ ...askedSuggestion("s1", "a"), status: "accepted" }];
      render();
      expect(margin()[0]).toBe("stack:d");
      expect(
        found(foldedStacks()[0]).querySelector("[data-comment-stack-ai]"),
      ).toBeNull();
    });

    it("prefers working over failed over a ready suggestion", () => {
      commentAi = aiWith([
        aiRequest("a", "suggested", { result: { suggestionId: "s1" } }),
        aiRequest("b", "failed"),
        aiRequest("c", "queued"),
      ]);
      suggestions = [askedSuggestion("s1", "a")];
      render();
      expect(margin()[0]).toBe("stack:c");
    });

    it("keeps a waiting suggestion on the card after a later reply", () => {
      commentAi = aiWith([
        aiRequest("a", "suggested", { result: { suggestionId: "s1" } }),
        aiRequest("a", "replied", {
          operationId: "request-a-reply",
          requestId: "request-a-reply",
          updatedAt: "2026-10-20T12:05:00Z",
        }),
      ]);
      suggestions = [askedSuggestion("s1", "a")];
      render();
      expect(margin()[0]).toBe("stack:a");
      expect(
        aiStatus().querySelector('[data-comment-ai-status="suggested"]'),
      ).not.toBeNull();
    });

    it("shows no earlier failure while AI starts again", () => {
      commentAi = {
        ...aiWith([aiRequest("c", "failed", { error: "The model timed out" })]),
        startingThreadIds: new Set(["c"]),
      };
      render();
      expect(margin()[0]).toBe("stack:d");
      expect(
        found(foldedStacks()[0]).querySelector("[data-comment-stack-ai]"),
      ).toBeNull();
    });

    it("keeps the thread AI works on in front after another is read", () => {
      commentAi = aiWith([aiRequest("b", "running")]);
      render();
      act(() => harness.select("d"));
      act(() => found(collapseButton()).click());
      expect(margin()[0]).toBe("stack:b");
    });
  });

  it("keeps only one stack open at a time", () => {
    render();
    act(() => harness.select("a"));
    act(() => harness.select("l1"));
    expect(margin()).toEqual(["stack:a", "solo", "l1", "l2", "l3"]);
    expect(
      container.querySelectorAll("[data-comment-stack-collapse]"),
    ).toHaveLength(1);
  });

  it("opens a new comment on top of a folded stack without opening it", async () => {
    render();
    markPending("intro");
    act(() => harness.comment({ quotedText: "and more", offsetTop: 0 }));
    const pending = container.querySelector<HTMLElement>(
      "[data-comment-pending]",
    )!;
    expect(pending.dataset.commentStackState).toBe("composing");
    expect(pending.querySelectorAll("[data-comment-stack-sheet]")).toHaveLength(
      2,
    );
    expect(richEditor(pending)).not.toBeNull();
    const showAll = pending.querySelector<HTMLButtonElement>(
      "[data-comment-stack-show-all]",
    )!;
    expect(showAll.textContent).toContain("comments.stackMore:4");
    expect(showAll.getAttribute("aria-expanded")).toBe("false");
    // The stack's own card makes way for the composer.
    expect(margin()).toEqual(["solo", "stack:l2", "l3"]);

    showAll.focus();
    act(() => showAll.click());
    expect(margin()).toEqual(["a", "b", "c", "d", "solo", "stack:l2", "l3"]);
    expect(
      container.querySelector<HTMLElement>("[data-comment-pending]")?.dataset
        .commentStackState,
    ).toBeUndefined();
    // The draft keeps focus, though the button that had it is gone.
    expect(document.activeElement).toBe(
      richEditor(container.querySelector("[data-comment-pending]")!),
    );
  });

  it("opens the stack a posted comment joins, with it in front once folded", async () => {
    spreadBlocks();
    render();
    markPending("intro");
    act(() => harness.comment({ quotedText: "and more", offsetTop: 0 }));
    await wait(60);
    const created = thread("new", [new Date().toISOString()]);
    actions.create.mockImplementation(async () => {
      const slot = scroll.querySelector('[data-slot="intro"]')!;
      slot.className = "";
      slot.setAttribute("data-comment-thread", "new");
      render([...THREADS, created]);
      return { id: "new-0", threadId: "new" };
    });
    await setRichEditorValue(
      richEditor(container.querySelector("[data-comment-pending]")!)!,
      "Which settings page?",
    );
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('[aria-label="comments.submit"]')!
        .click(),
    );
    expect(harness.selected).toBe("new");
    expect(margin()).toEqual(
      expect.arrayContaining(["a", "b", "c", "d", "new"]),
    );
    expect(collapseButton()).not.toBeNull();

    act(() => harness.select(null));
    expect(margin()).toEqual(["stack:new", "solo", "stack:l2", "l3"]);
    expect(found(foldedStacks()[0]).textContent).toContain(
      "comments.stackMore:4",
    );
  });

  it("opens the stack a posted comment makes with a block's only thread", async () => {
    render();
    act(() => harness.select("solo"));
    markPending("solo");
    act(() => harness.comment({ quotedText: "beside it", offsetTop: 0 }));
    await wait(60);
    actions.create.mockImplementation(async () => {
      const slot = scroll.querySelector('[data-slot="solo"]')!;
      slot.className = "";
      slot.setAttribute("data-comment-thread", "new");
      render([...THREADS, thread("new", [new Date().toISOString()])]);
      return { id: "new-0", threadId: "new" };
    });
    await setRichEditorValue(
      richEditor(container.querySelector("[data-comment-pending]")!)!,
      "A second thread here",
    );
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('[aria-label="comments.submit"]')!
        .click(),
    );
    expect(harness.selected).toBe("new");
    expect(margin()).toEqual(
      expect.arrayContaining(["stack:d", "solo", "new"]),
    );
    expect(collapseButton()).not.toBeNull();
  });

  it("puts a posted comment in front even when the newest thread was touched", async () => {
    render();
    act(() => harness.select("a"));
    act(() => harness.select(null));
    markPending("intro");
    act(() => harness.comment({ quotedText: "and more", offsetTop: 0 }));
    await wait(60);
    actions.create.mockImplementation(async () => {
      const slot = scroll.querySelector('[data-slot="intro"]')!;
      slot.className = "";
      slot.setAttribute("data-comment-thread", "new");
      render([...THREADS, thread("new", ["2026-10-20T06:00:00Z"])]);
      return { id: "new-0", threadId: "new" };
    });
    await setRichEditorValue(
      richEditor(container.querySelector("[data-comment-pending]")!)!,
      "Older clock, still in front",
    );
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('[aria-label="comments.submit"]')!
        .click(),
    );
    act(() => harness.select(null));
    expect(margin()[0]).toBe("stack:new");
  });

  it("keeps a posted comment in front while the pointer rests on another highlight", async () => {
    render();
    markPending("intro");
    act(() => harness.comment({ quotedText: "and more", offsetTop: 0 }));
    // The Comment button goes from under the pointer, which comes to rest on
    // another of the block's highlights.
    act(() => harness.hover("b"));
    await wait(220);
    actions.create.mockImplementation(async () => {
      const slot = found(scroll.querySelector('[data-slot="intro"]'));
      slot.className = "";
      slot.setAttribute("data-comment-thread", "new");
      render([...THREADS, thread("new", [new Date().toISOString()])]);
      return { id: "new-0", threadId: "new" };
    });
    await setRichEditorValue(
      found(
        richEditor(found(container.querySelector("[data-comment-pending]"))),
      ),
      "Posted under a resting pointer",
    );
    await act(async () =>
      found(
        container.querySelector<HTMLButtonElement>(
          '[aria-label="comments.submit"]',
        ),
      ).click(),
    );
    await wait(400);
    act(() => harness.select(null));
    expect(margin()[0]).toBe("stack:new");

    // Resting on a highlight again brings it back.
    act(() => harness.hover(null));
    act(() => harness.hover("b"));
    await wait(220);
    expect(margin()[0]).toBe("stack:b");
  });

  it("puts a clicked highlight's thread in front", async () => {
    render();
    markPending("intro");
    act(() => harness.comment({ quotedText: "and more", offsetTop: 0 }));
    await wait(60);
    actions.create.mockImplementation(async () => {
      const slot = scroll.querySelector('[data-slot="intro"]')!;
      slot.className = "";
      slot.setAttribute("data-comment-thread", "new");
      render([...THREADS, thread("new", [new Date().toISOString()])]);
      return { id: "new-0", threadId: "new" };
    });
    await setRichEditorValue(
      richEditor(container.querySelector("[data-comment-pending]")!)!,
      "Posted, then folded",
    );
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('[aria-label="comments.submit"]')!
        .click(),
    );
    act(() => found(collapseButton()).click());
    act(() => harness.hover("a"));
    await wait(220);
    act(() => harness.hover(null));
    expect(margin()[0]).toBe("stack:a");

    act(() =>
      found(
        scroll.querySelector<HTMLElement>('[data-comment-thread="new"]'),
      ).click(),
    );
    expect(margin()[0]).toBe("stack:new");
  });

  it("adds a new comment to an open stack's list as its selected card", () => {
    render();
    act(() => harness.select("a"));
    markPending("intro");
    act(() => harness.comment({ quotedText: "and more", offsetTop: 0 }));
    expect(margin()).toEqual(["a", "b", "c", "d", "solo", "stack:l2", "l3"]);
    expect(collapseButton()).not.toBeNull();
    expect(
      container.querySelector<HTMLElement>("[data-comment-pending]")?.dataset
        .commentStackState,
    ).toBeUndefined();
  });

  it("folds an open stack when a new comment starts in another block", () => {
    render();
    act(() => harness.select("a"));
    markPending("solo");
    act(() => harness.comment({ quotedText: "beside it", offsetTop: 0 }));
    expect(margin()).toEqual(["stack:a", "solo", "stack:l2", "l3"]);
    expect(collapseButton()).toBeNull();
  });

  describe("lining the card you're on up with its text", () => {
    const CARD = 100;
    let layout: { mockRestore: () => void } | null = null;
    afterEach(() => {
      layout?.mockRestore();
      layout = null;
    });

    /** Puts each highlight at a top in the margin, and makes every card 100px tall. */
    function layOut(tops: Partial<Record<string, number>>) {
      layout = vi
        .spyOn(Element.prototype, "getBoundingClientRect")
        .mockImplementation(function (this: Element) {
          const threadId = this.getAttribute("data-comment-thread");
          const top =
            threadId !== null
              ? (tops[threadId] ?? 0)
              : this.classList.contains("comment-highlight--pending")
                ? (tops.pending ?? 0)
                : 0;
          const height =
            this.hasAttribute("data-thread-card") ||
            this.hasAttribute("data-comment-pending") ||
            this.getAttribute("data-comment-stack-state") === "folded"
              ? CARD
              : 0;
          return {
            top,
            bottom: top + height,
            left: 0,
            right: 100,
            width: 100,
            height,
            x: 0,
            y: top,
            toJSON: () => ({}),
          };
        });
    }

    /** Each card's top in the margin: its place in the flow, plus its shift. */
    function cardTops() {
      let flow = 0;
      const tops = new Map<string, number>();
      for (const item of container.querySelectorAll<HTMLElement>(
        "[data-comment-layout-thread]",
      )) {
        const top = flow + parseFloat(item.style.marginTop || "0");
        const shift = Number(
          /translateY\((-?[\d.]+)px\)/.exec(item.style.transform)?.[1] ?? 0,
        );
        tops.set(found(item.dataset.commentLayoutThread), top + shift);
        flow = top + CARD;
      }
      return tops;
    }

    function collapseTop() {
      return parseFloat(
        found(
          container.querySelector<HTMLElement>(
            '[data-comment-stack-state="open"]',
          ),
        ).style.top,
      );
    }

    it("keeps the cards before the clicked one above it when they fit", async () => {
      layOut({
        a: 500,
        b: 500,
        c: 500,
        d: 500,
        solo: 900,
        l1: 1100,
        l2: 1100,
        l3: 1200,
      });
      render();
      await wait(20);
      act(() => harness.select("c"));
      const tops = cardTops();
      expect(tops.get("c")).toBe(500);
      // Collapse, a and b above it, in document order; d below.
      expect(tops.get("a")).toBe(500 - 2 * (CARD + 12));
      expect(tops.get("b")).toBe(500 - (CARD + 12));
      expect(tops.get("d")).toBe(500 + CARD + 12);
      expect(collapseTop()).toBe(500 - 2 * (CARD + 12) - 28 - 12);
    });

    it("puts the clicked card first near the top, level with its text, below a reachable Collapse row", async () => {
      // a and b would need 264px above c; the paragraph is 150px down.
      layOut({
        a: 150,
        b: 150,
        c: 150,
        d: 150,
        solo: 600,
        l1: 800,
        l2: 800,
        l3: 900,
      });
      render();
      await wait(20);
      act(() => harness.select("c"));
      const tops = cardTops();
      expect(tops.get("c")).toBe(150);
      expect(collapseTop()).toBe(150 - 28 - 12);
      // The rest follow it in document order.
      expect(tops.get("a")).toBe(150 + CARD + 12);
      expect(tops.get("b")).toBe(150 + 2 * (CARD + 12));
      expect(tops.get("d")).toBe(150 + 3 * (CARD + 12));
      // The page's other cards keep clear of the stack.
      expect(tops.get("solo")).toBeGreaterThanOrEqual(150 + 4 * (CARD + 12));
      // The margin still lists them in document order.
      expect(margin()).toEqual(["a", "b", "c", "d", "solo", "stack:l2", "l3"]);
    });

    it("keeps highlights on one line in document order, whatever order their threads came in", async () => {
      layOut({
        a: 150,
        b: 150,
        c: 150,
        d: 150,
        solo: 600,
        l1: 800,
        l2: 800,
        l3: 900,
      });
      render([...THREADS].reverse());
      await wait(20);
      act(() => harness.select("c"));
      const tops = cardTops();
      expect(tops.get("c")).toBe(150);
      expect(tops.get("a")).toBe(150 + CARD + 12);
      expect(tops.get("b")).toBe(150 + 2 * (CARD + 12));
      expect(tops.get("d")).toBe(150 + 3 * (CARD + 12));
    });

    it("lines a new comment up with its selection, folded or in the opened stack", async () => {
      layOut({
        a: 150,
        b: 150,
        c: 150,
        d: 150,
        pending: 180,
        solo: 600,
        l1: 800,
        l2: 800,
        l3: 900,
      });
      render();
      await wait(20);
      markPending("intro");
      act(() => harness.comment({ quotedText: "and more", offsetTop: 180 }));
      await wait(20);
      const pending = () =>
        found(container.querySelector<HTMLElement>("[data-comment-pending]"));
      expect(pending().dataset.commentStackState).toBe("composing");
      expect(pending().style.top).toBe("180px");

      act(() =>
        found(
          pending().querySelector<HTMLButtonElement>(
            "[data-comment-stack-show-all]",
          ),
        ).click(),
      );
      expect(collapseButton()).not.toBeNull();
      expect(pending().style.top).toBe("180px");
      expect(collapseTop()).toBe(180 - 28 - 12);
      expect(cardTops().get("a")).toBe(180 + CARD + 12);
    });
  });

  describe("folding cards that would rest far below their text", () => {
    const CARD = 300;
    const FOLDED = 200;
    let layout: { mockRestore: () => void } | null = null;
    let tops: Record<string, number> = {};
    let cardHeight = (_card: Element) => CARD;
    let foldedHeight = (_stack: Element) => FOLDED;
    const selectClicked = (event: Event) => {
      const threadId = commentThreadAt(event.target, harness.selected);
      if (threadId) harness.select(threadId);
    };
    beforeEach(() => scroll.addEventListener("click", selectClicked, true));
    afterEach(() => {
      layout?.mockRestore();
      layout = null;
      cardHeight = () => CARD;
      foldedHeight = () => FOLDED;
      vi.unstubAllGlobals();
    });

    function layOut(next: Record<string, number>) {
      tops = next;
      layout ??= vi
        .spyOn(Element.prototype, "getBoundingClientRect")
        .mockImplementation(function (this: Element) {
          const threadId = this.getAttribute("data-comment-thread");
          const top = threadId !== null ? (tops[threadId] ?? 0) : 0;
          const height = this.hasAttribute("data-thread-card")
            ? cardHeight(this)
            : this.getAttribute("data-comment-stack-state") === "folded"
              ? foldedHeight(this)
              : 0;
          return {
            top,
            bottom: top + height,
            left: 0,
            right: 100,
            width: 100,
            height,
            x: 0,
            y: top,
            toJSON: () => ({}),
          };
        });
    }

    function page(paragraphs: (string | string[])[]) {
      scroll.innerHTML = `
        <div data-document-scroll-content>
          <div class="ProseMirror">
            ${paragraphs
              .map(
                (ids) =>
                  `<p>${[ids]
                    .flat()
                    .map(
                      (id) => `<span data-comment-thread="${id}">${id}</span>`,
                    )
                    .join(" ")}</p>`,
              )
              .join("")}
          </div>
        </div>`;
      Object.defineProperty(scroll, "clientHeight", {
        configurable: true,
        value: 830,
      });
    }

    function reflows() {
      const updates = new Set<() => void>();
      vi.stubGlobal(
        "ResizeObserver",
        class {
          readonly update: () => void;
          constructor(callback: ResizeObserverCallback) {
            this.update = () => callback([], this as unknown as ResizeObserver);
          }
          observe() {
            updates.add(this.update);
          }
          unobserve() {
            updates.delete(this.update);
          }
          disconnect() {
            updates.delete(this.update);
          }
        },
      );
      return async () => {
        act(() => {
          for (const update of [...updates]) update();
        });
        await wait(20);
      };
    }

    function moveTo(next: Record<string, number>) {
      tops = next;
      act(() => {
        window.dispatchEvent(new Event("resize"));
      });
    }

    function clickText(threadId: string) {
      act(() =>
        found(
          scroll.querySelector<HTMLElement>(
            `[data-comment-thread="${threadId}"]`,
          ),
        ).click(),
      );
    }

    function replyBox(threadId: string) {
      return container.querySelector(
        `[data-thread-card="${threadId}"] [data-comment-reply-composer] [contenteditable="true"]`,
      );
    }

    async function deleteThread(
      threadId: string,
      afterDelete: () => void | Promise<void>,
    ): Promise<void> {
      actions.remove.mockImplementationOnce(async () => {
        await afterDelete();
        return { ok: true };
      });
      await confirmDelete(threadId);
    }

    function holdDelete() {
      let settle: (error?: Error) => void = () => {};
      actions.remove.mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            settle = (error) => (error ? reject(error) : resolve({ ok: true }));
          }),
      );
      return async (error?: Error) => {
        await act(async () => settle(error));
        await wait(20);
      };
    }

    async function confirmDelete(threadId: string) {
      const menu = found(
        container.querySelector<HTMLElement>(
          `[data-thread-card="${threadId}"] [aria-label="comments.commentActions"]`,
        ),
      );
      await act(async () => {
        menu.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        );
      });
      const item = found(
        [...document.querySelectorAll<HTMLElement>("[role=menuitem]")].find(
          (node) => node.textContent === "comments.deleteThread",
        ),
      );
      await act(async () => item.click());
      const confirm = found(
        [...document.querySelectorAll<HTMLButtonElement>("button")].find(
          (node) => node.textContent === "comments.delete",
        ),
      );
      await act(async () => confirm.click());
      await wait(60);
    }

    const PARAGRAPHS = ["p1", "p2", "p3", "p4"];
    const paragraphThreads = (ids = PARAGRAPHS) =>
      ids.map((id, index) => thread(id, [`2026-10-20T0${index + 1}:00:00Z`]));

    function cardTop(threadId: string) {
      const item = found(
        container.querySelector<HTMLElement>(
          `[data-comment-layout-thread="${threadId}"]`,
        ),
      );
      let flow = 0;
      for (const other of container.querySelectorAll<HTMLElement>(
        "[data-comment-layout-thread]",
      )) {
        const top = flow + parseFloat(other.style.marginTop || "0");
        if (other === item)
          return (
            top +
            Number(
              /translateY\((-?[\d.]+)px\)/.exec(other.style.transform)?.[1] ??
                0,
            )
          );
        flow =
          top +
          (other.querySelector('[data-comment-stack-state="folded"]')
            ? FOLDED
            : CARD);
      }
      throw new Error(`No card for ${threadId}`);
    }

    it("folds a card that would rest far below its text into the card above, and leaves the rest", async () => {
      page(PARAGRAPHS);
      layOut({ p1: 100, p2: 160, p3: 220, p4: 1200 });
      render(paragraphThreads());
      await wait(20);
      expect(margin()).toEqual(["stack:p2", "p3", "p4"]);
      expect(openButton("p2").getAttribute("aria-label")).toBe(
        "comments.stackShowAll:2",
      );
    });

    it("control: folds nothing on a page whose cards fit beside their text", async () => {
      page(PARAGRAPHS);
      layOut({ p1: 100, p2: 600, p3: 1100, p4: 1600 });
      render(paragraphThreads());
      await wait(20);
      expect(margin()).toEqual(["p1", "p2", "p3", "p4"]);
    });

    it("folds the card below a folded card showing AI status by the height that status adds, whichever thread has it", async () => {
      page(PARAGRAPHS);
      layOut({ p1: 100, p2: 110, p3: 130, p4: 1200 });
      render(paragraphThreads());
      await wait(20);
      expect(margin()).toEqual(["stack:p2", "p3", "p4"]);

      for (const threadId of ["p1", "p2"]) {
        act(() => root.unmount());
        root = createRoot(container);
        commentAi = aiWith([aiRequest(threadId, "failed")]);
        render(paragraphThreads());
        await wait(20);
        expect(margin()).toEqual([`stack:${threadId}`, "p4"]);
      }
    });

    it("regroups once when AI status comes to, changes on, or leaves a folded thread", async () => {
      const reflow = reflows();
      page(PARAGRAPHS);
      layOut({ p1: 100, p2: 110, p3: 130, p4: 1200 });
      const settled = async () => {
        render(paragraphThreads());
        await wait(20);
        const seen: string[] = [];
        for (let round = 0; round < 4; round += 1) {
          await reflow();
          seen.push(margin().join(" "));
        }
        expect(new Set(seen).size).toBe(1);
        return seen[0];
      };
      expect(await settled()).toBe("stack:p2 p3 p4");
      commentAi = aiWith([aiRequest("p2", "running")]);
      expect(await settled()).toBe("stack:p2 p4");
      commentAi = aiWith([
        aiRequest("p2", "failed", { error: "The model timed out" }),
      ]);
      expect(await settled()).toBe("stack:p2 p4");
      commentAi = aiWith([]);
      expect(await settled()).toBe("stack:p3 p4");
    });

    it("opens a folded thread clicked in the text beside it, its Reply box focused, without scrolling", async () => {
      const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
      const scrollTo = vi.fn();
      scroll.scrollTo = scrollTo;
      try {
        page(PARAGRAPHS);
        layOut({ p1: 100, p2: 160, p3: 220, p4: 1200 });
        render(paragraphThreads());
        await wait(20);
        clickText("p1");
        await wait(360);
        expect(harness.selected).toBe("p1");
        expect(collapseButton()).not.toBeNull();
        expect(cardTop("p1")).toBe(100);
        expect(cardTop("p2")).toBe(100 + CARD + 12);
        expect(document.activeElement).toBe(replyBox("p1"));
        expect(scrollIntoView).not.toHaveBeenCalled();
        expect(scrollTo).not.toHaveBeenCalled();

        act(() => found(collapseButton()).click());
        expect(margin()).toEqual(["stack:p1", "p3", "p4"]);
      } finally {
        scrollIntoView.mockRestore();
      }
    });

    it("opens a passage clicked just above the bottom of the window without scrolling", async () => {
      const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
      const scrollTo = vi.fn();
      scroll.scrollTo = scrollTo;
      try {
        page(["p1", "p2"]);
        layOut({ p1: 760, p2: 780 });
        render(paragraphThreads(["p1", "p2"]));
        await wait(20);
        expect(margin()).toEqual(["stack:p2"]);
        clickText("p2");
        await wait(360);
        expect(harness.selected).toBe("p2");
        expect(document.activeElement).toBe(replyBox("p2"));
        expect(scrollIntoView).not.toHaveBeenCalled();
        expect(scrollTo).not.toHaveBeenCalled();
      } finally {
        scrollIntoView.mockRestore();
      }
    });

    it("control: scrolls to a card opened from its folded stack in the margin when its text is out of view", async () => {
      const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
      try {
        page(PARAGRAPHS);
        layOut({ p1: 760, p2: 780, p3: 1500, p4: 1510 });
        render(paragraphThreads());
        await wait(20);
        expect(margin()).toEqual(["stack:p2", "stack:p4"]);
        act(() => openButton("p4").click());
        await wait(360);
        expect(harness.selected).toBe("p4");
        expect(collapseButton()).not.toBeNull();
        expect(scrollIntoView).toHaveBeenCalledTimes(1);
      } finally {
        scrollIntoView.mockRestore();
      }
    });

    it("leaves the page still for a card opened from the margin while any of its text shows, checked again before scrolling", async () => {
      const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
      try {
        page(PARAGRAPHS);
        layOut({ p1: 760, p2: 780, p3: 1500, p4: 1510 });
        render(paragraphThreads());
        await wait(20);
        act(() => openButton("p2").click());
        await wait(360);
        expect(collapseButton()).not.toBeNull();
        expect(scrollIntoView).not.toHaveBeenCalled();

        act(() => found(collapseButton()).click());
        act(() => openButton("p4").click());
        await wait(100);
        tops = { ...tops, p4: 500 };
        await wait(300);
        expect(scrollIntoView).not.toHaveBeenCalled();
      } finally {
        scrollIntoView.mockRestore();
      }
    });

    it("leaves the page still for a stacked thread selected without asking to see it, its text out of view", async () => {
      const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
      try {
        page(PARAGRAPHS);
        layOut({ p1: 760, p2: 780, p3: 1500, p4: 1510 });
        render(paragraphThreads());
        await wait(20);
        act(() => harness.select("p4"));
        await wait(360);
        expect(collapseButton()).not.toBeNull();
        expect(scrollIntoView).not.toHaveBeenCalled();
      } finally {
        scrollIntoView.mockRestore();
      }
    });

    it("never scrolls the page for a comment posted in a stack whose text left the window while it saved", async () => {
      const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
      const scrollTo = vi.fn();
      scroll.scrollTo = scrollTo;
      try {
        scroll.innerHTML = `
          <div data-document-scroll-content>
            <div class="ProseMirror">
              <p><span data-comment-thread="a">a</span> <span data-comment-thread="b">b</span> <span data-slot="ab">and more</span></p>
              <p><span data-comment-thread="c">c</span></p>
            </div>
          </div>`;
        Object.defineProperty(scroll, "clientHeight", {
          configurable: true,
          value: 830,
        });
        layOut({ a: 300, b: 300, c: 1500 });
        render(paragraphThreads(["a", "b", "c"]));
        await wait(20);
        expect(margin()).toEqual(["stack:b", "c"]);

        markPending("ab");
        act(() => harness.comment({ quotedText: "and more", offsetTop: 300 }));
        await wait(60);
        let save: (created: {
          id: string;
          threadId: string;
        }) => void = () => {};
        actions.create.mockImplementation(
          () =>
            new Promise((resolve) => {
              save = resolve;
            }),
        );
        await setRichEditorValue(
          found(
            richEditor(
              found(container.querySelector("[data-comment-pending]")),
            ),
          ),
          "Which settings page?",
        );
        await act(async () =>
          found(
            container.querySelector<HTMLButtonElement>(
              '[aria-label="comments.submit"]',
            ),
          ).click(),
        );

        const slot = found(scroll.querySelector('[data-slot="ab"]'));
        slot.className = "";
        slot.setAttribute("data-comment-thread", "new");
        moveTo({ a: -900, b: -900, new: -900, c: 300 });
        render([
          ...paragraphThreads(["a", "b", "c"]),
          thread("new", ["2026-10-20T09:00:00Z"]),
        ]);
        await act(async () => save({ id: "new-0", threadId: "new" }));
        await wait(400);
        expect(harness.selected).toBe("new");
        expect(collapseButton()).not.toBeNull();
        expect(scrollIntoView).not.toHaveBeenCalled();
        expect(scrollTo).not.toHaveBeenCalled();
      } finally {
        scrollIntoView.mockRestore();
      }
    });

    it("hands focus to the folded stack when Escape closes a thread opened in it", async () => {
      page(PARAGRAPHS);
      layOut({ p1: 100, p2: 160, p3: 220, p4: 1200 });
      render(paragraphThreads());
      await wait(20);
      act(() => harness.select("p2"));
      await wait(120);
      const composer = found(replyBox("p2") as HTMLElement | null);
      expect(document.activeElement).toBe(composer);
      await act(async () => {
        composer.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Escape",
            code: "Escape",
            keyCode: 27,
            bubbles: true,
            cancelable: true,
          }),
        );
      });
      await wait(40);
      expect(harness.selected).toBeNull();
      expect(margin()).toEqual(["stack:p2", "p3", "p4"]);
      expect(document.activeElement).toBe(openButton("p2"));
    });

    it("settles when a folded stack's height changes with the threads in it", async () => {
      const reflow = reflows();
      page([["a", "b"], "c"]);
      layOut({ a: 100, b: 100, c: 152 });
      commentAi = aiWith([aiRequest("a", "failed"), aiRequest("c", "running")]);
      foldedHeight = (stack) =>
        stack.getAttribute("data-comment-stack-front") === "a" ? 280 : 200;
      render(paragraphThreads(["a", "b", "c"]));
      await wait(20);
      const seen: string[] = [];
      for (let round = 0; round < 6; round += 1) {
        await reflow();
        seen.push(margin().join(" "));
      }
      expect(seen).toEqual(Array(6).fill(seen[0]));
    });

    it("keeps the selected thread open when its run splits in two", async () => {
      page(PARAGRAPHS);
      layOut({ p1: 100, p2: 101, p3: 102, p4: 103 });
      render(paragraphThreads());
      await wait(20);
      expect(margin()).toEqual(["stack:p4"]);
      act(() => harness.select("p4"));
      await wait(20);
      expect(replyBox("p4")).not.toBeNull();

      moveTo({ p1: 100, p2: 101, p3: 600, p4: 601 });
      await wait(60);
      expect(harness.selected).toBe("p4");
      expect(margin()).toEqual(["stack:p2", "p3", "p4"]);
      expect(collapseButton()).not.toBeNull();
      expect(replyBox("p4")).not.toBeNull();
    });

    it("leaves no stack open beside a selected thread its run no longer folds", async () => {
      page(PARAGRAPHS);
      layOut({ p1: 100, p2: 101, p3: 102, p4: 103 });
      render(paragraphThreads());
      await wait(20);
      act(() => harness.select("p4"));
      await wait(20);
      expect(collapseButton()).not.toBeNull();

      moveTo({ p1: 100, p2: 101, p3: 600, p4: 1200 });
      await wait(60);
      expect(harness.selected).toBe("p4");
      expect(margin()).toEqual(["stack:p2", "p3", "p4"]);
      expect(collapseButton()).toBeNull();
      expect(replyBox("p4")).not.toBeNull();
    });

    it("opens the next thread in its place when the one opened in a stack is deleted", async () => {
      const ids = ["p0", "p1", "p2", "p3", "p4"];
      page(ids);
      layOut({ p0: 0, p1: 200, p2: 250, p3: 300, p4: 1200 });
      render(paragraphThreads(ids));
      await wait(20);
      expect(margin()).toEqual(["p0", "stack:p3", "p4"]);
      clickText("p2");
      await wait(20);
      expect(collapseButton()).not.toBeNull();

      await deleteThread("p2", () => {
        page(ids.filter((id) => id !== "p2"));
        render(paragraphThreads(ids).filter((item) => item.threadId !== "p2"));
      });
      expect(actions.remove).toHaveBeenCalledWith({
        id: "p2-0",
        documentId: "fixture",
      });
      expect(harness.selected).toBe("p3");
      expect(collapseButton()).not.toBeNull();
      expect(replyBox("p3")).not.toBeNull();
    });

    it("opens the other thread of a two-thread stack when the open one is deleted", async () => {
      page(PARAGRAPHS);
      layOut({ p1: 100, p2: 160, p3: 1200, p4: 1800 });
      render(paragraphThreads());
      await wait(20);
      expect(margin()).toEqual(["stack:p2", "p3", "p4"]);
      clickText("p1");
      await wait(20);
      expect(replyBox("p1")).not.toBeNull();

      await deleteThread("p1", () => {
        page(["p2", "p3", "p4"]);
        render(paragraphThreads().filter((item) => item.threadId !== "p1"));
      });
      expect(harness.selected).toBe("p2");
      expect(margin()).toEqual(["p2", "p3", "p4"]);
      expect(replyBox("p2")).not.toBeNull();
    });

    it("opens the thread after a deleted one in its stack as it was, though the page reflows first", async () => {
      page(PARAGRAPHS);
      layOut({ p1: 100, p2: 101, p3: 102, p4: 103 });
      render(paragraphThreads());
      await wait(20);
      act(() => harness.select("p3"));
      await wait(20);
      expect(replyBox("p3")).not.toBeNull();

      await deleteThread("p3", async () => {
        page(["p1", "p2", "p4"]);
        moveTo({ p1: 100, p2: 101, p4: 900 });
        await vi.waitFor(() =>
          expect(
            container.querySelector(
              '[data-thread-card="p4"] [data-comment-quote]',
            ),
          ).toBeNull(),
        );
        render(paragraphThreads().filter((item) => item.threadId !== "p3"));
      });
      expect(harness.selected).toBe("p4");
      expect(replyBox("p4")).not.toBeNull();
    });

    it("opens the next thread when a delete's thread is gone, though its request then fails", async () => {
      page(["p1", "p2", "p3"]);
      layOut({ p1: 100, p2: 101, p3: 102 });
      render(paragraphThreads(["p1", "p2", "p3"]));
      await wait(20);
      act(() => harness.select("p1"));
      await wait(20);
      const settle = holdDelete();
      await confirmDelete("p1");

      page(["p2", "p3"]);
      render(paragraphThreads(["p1", "p2", "p3"]).slice(1));
      await wait(60);
      expect(harness.selected).toBe("p2");
      await settle(new Error("offline"));
      expect(harness.selected).toBe("p2");
    });

    it("keeps the next thread to open while a second delete of the same thread outlives a failed first", async () => {
      page(["p1", "p2", "p3"]);
      layOut({ p1: 100, p2: 101, p3: 102 });
      render(paragraphThreads(["p1", "p2", "p3"]));
      await wait(20);
      act(() => harness.select("p2"));
      await wait(20);
      const settleFirst = holdDelete();
      await confirmDelete("p2");

      act(() => found(collapseButton()).click());
      act(() => harness.select("p2"));
      await wait(20);
      const settleSecond = holdDelete();
      await confirmDelete("p2");
      await settleFirst(new Error("offline"));
      expect(harness.selected).toBe("p2");

      page(["p1", "p3"]);
      render(paragraphThreads(["p1", "p3"]));
      await settleSecond();
      await wait(40);
      expect(harness.selected).toBe("p3");
    });

    it("drops the selection when the open thread leaves the margin without being deleted", async () => {
      page(["p1", "p2", "p3"]);
      layOut({ p1: 100, p2: 101, p3: 102 });
      render(paragraphThreads(["p1", "p2", "p3"]));
      await wait(20);
      act(() => harness.select("p1"));
      await wait(20);
      expect(collapseButton()).not.toBeNull();

      render(paragraphThreads(["p2", "p3"]));
      await wait(60);
      expect(harness.selected).toBeNull();
      expect(collapseButton()).toBeNull();
    });

    it("opens a new comment in a block whose stack joined a run on top of that run", async () => {
      scroll.innerHTML = `
        <div data-document-scroll-content>
          <div class="ProseMirror">
            <p><span data-comment-thread="x">x</span></p>
            <p><span data-comment-thread="a">a</span> <span data-comment-thread="b">b</span> <span data-slot="ab">and more</span></p>
            <p><span data-comment-thread="c">c</span></p>
          </div>
        </div>`;
      layOut({ x: 0, a: 50, b: 50, c: 1200 });
      render(paragraphThreads(["x", "a", "b", "c"]));
      await wait(20);
      expect(margin()).toEqual(["stack:b", "c"]);

      markPending("ab");
      act(() => harness.comment({ quotedText: "and more", offsetTop: 0 }));
      await wait(20);
      const pending = found(
        container.querySelector<HTMLElement>("[data-comment-pending]"),
      );
      expect(pending.dataset.commentStackState).toBe("composing");
      expect(pending.dataset.commentStack).toBe("x");
      expect(margin()).toEqual(["c"]);
      const showAll = found(
        pending.querySelector<HTMLButtonElement>(
          "[data-comment-stack-show-all]",
        ),
      );
      expect(showAll.textContent).toContain("comments.stackMore:3");
      showAll.focus();
      act(() => showAll.click());
      expect(margin()).toEqual(["x", "a", "b", "c"]);
      expect(collapseButton()).not.toBeNull();
      expect(document.activeElement).toBe(
        richEditor(found(container.querySelector("[data-comment-pending]"))),
      );
    });

    it("never folds a thread placed only by its quote, and folds the cards after it from its full height", async () => {
      scroll.innerHTML = `
        <div data-document-scroll-content>
          <div class="ProseMirror">
            <p>quote q</p>
            <p><span data-comment-thread="m1">m1</span></p>
            <p><span data-comment-thread="m2">m2</span></p>
          </div>
        </div>`;
      const range = vi
        .spyOn(Range.prototype, "getBoundingClientRect")
        .mockImplementation(function (this: Range) {
          const top = this.startContainer.textContent === "quote q" ? 100 : 0;
          return DOMRect.fromRect({ x: 0, y: top, width: 100, height: 0 });
        });
      try {
        cardHeight = (card) =>
          card.getAttribute("data-thread-card") === "q" ? 360 : CARD;
        layOut({ m1: 150, m2: 220 });
        render(paragraphThreads(["q", "m1", "m2"]));
        await wait(20);
        expect(margin()).toEqual(["q", "stack:m2"]);
      } finally {
        range.mockRestore();
      }
    });

    it("unfolds a card once the thread above it gets shorter while folded", async () => {
      const heights: Record<string, number> = { a: 450 };
      cardHeight = (card) =>
        heights[card.getAttribute("data-thread-card") ?? ""] ?? CARD;
      page(["a", "b"]);
      layOut({ a: 100, b: 160 });
      const long = thread("a", [
        "2026-10-20T01:00:00Z",
        "2026-10-20T01:10:00Z",
        "2026-10-20T01:20:00Z",
      ]);
      const b = thread("b", ["2026-10-20T02:00:00Z"]);
      render([long, b]);
      await wait(20);
      expect(margin()).toEqual(["stack:b"]);

      heights.a = 150;
      render([{ ...long, comments: long.comments.slice(0, 1) }, b]);
      await wait(60);
      expect(margin()).toEqual(["a", "b"]);
    });

    it("measures a block's stack again once a comment in it changes, though it folded into a run", async () => {
      let stackHeight = 280;
      foldedHeight = () => stackHeight;
      page([["a", "b"], "c"]);
      layOut({ a: 100, b: 100, c: 170 });
      const threads = paragraphThreads(["a", "b", "c"]);
      render(threads);
      await wait(60);
      expect(margin()).toEqual(["stack:c"]);

      stackHeight = 120;
      render(
        threads.map((item) =>
          item.threadId === "a"
            ? {
                ...item,
                comments: item.comments.map((comment) => ({
                  ...comment,
                  content: "Short",
                  updated_at: "2026-10-21T00:00:00Z",
                })),
              }
            : item,
        ),
      );
      await wait(60);
      expect(margin()).toEqual(["stack:b", "c"]);
    });

    it("keeps the margin's folds while a card that can't fold opens taller", async () => {
      const reflow = reflows();
      scroll.innerHTML = `
        <div data-document-scroll-content>
          <div class="ProseMirror">
            <p>quote q</p>
            <p><span data-comment-thread="m1">m1</span></p>
            <p><span data-comment-thread="m2">m2</span></p>
          </div>
        </div>`;
      const range = vi
        .spyOn(Range.prototype, "getBoundingClientRect")
        .mockImplementation(function (this: Range) {
          const top = this.startContainer.textContent === "quote q" ? 100 : 0;
          return DOMRect.fromRect({ x: 0, y: top, width: 100, height: 0 });
        });
      try {
        let open = 200;
        cardHeight = (card) =>
          card.getAttribute("data-thread-card") === "q" ? open : CARD;
        layOut({ m1: 400, m2: 650 });
        render(paragraphThreads(["q", "m1", "m2"]));
        await wait(20);
        await reflow();
        expect(margin()).toEqual(["q", "m1", "m2"]);

        act(() => harness.select("q"));
        open = 520;
        await reflow();
        await reflow();
        expect(harness.selected).toBe("q");
        expect(margin()).toEqual(["q", "m1", "m2"]);
      } finally {
        range.mockRestore();
      }
    });

    it("opens the stack a selected thread's card folds into after it was selected", async () => {
      page(["p1", "p2", "p3"]);
      layOut({ p1: 100, p2: 160, p3: 400 });
      render(paragraphThreads(["p1", "p2", "p3"]));
      await wait(20);
      act(() => harness.select("p3"));
      expect(margin()).toEqual(["stack:p2", "p3"]);

      page(["p1", "p2", "added", "p3"]);
      layOut({ p1: 100, p2: 160, added: 330, p3: 400 });
      render([
        ...paragraphThreads(["p1", "p2", "p3"]),
        thread("added", ["2026-10-20T05:00:00Z"]),
      ]);
      await wait(60);
      expect(collapseButton()).not.toBeNull();
      expect(
        container.querySelector(
          '[data-thread-card="p3"] [data-comment-reply-composer]',
        ),
      ).not.toBeNull();
      expect(margin()).toEqual(["stack:p2", "added", "p3"]);
    });
  });

  describe("bringing a new thread to the front of a folded stack", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    function leaving() {
      return [
        ...container.querySelectorAll<HTMLElement>(
          "[data-comment-stack-leaving]",
        ),
      ];
    }

    function entering() {
      return [
        ...container.querySelectorAll<HTMLElement>(
          ".comment-stack-front-enter",
        ),
      ];
    }

    it("keeps the old front card under the new one as it leaves", () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      render();
      expect(leaving()).toHaveLength(0);
      act(() => harness.hover("b"));
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(margin()[0]).toBe("stack:b");
      const card = found(leaving()[0]);
      expect(card.dataset.commentStackLeaving).toBe("d");
      expect(card.textContent).toContain("Comment d");
      // Drawn just before the new front, so it stays underneath.
      expect(card.nextElementSibling?.textContent).toContain("Comment b");
      expect(entering()).toEqual([card.nextElementSibling]);
      // It's only a picture of the card that left.
      expect(card.getAttribute("aria-hidden")).toBe("true");
      expect(card.hasAttribute("inert")).toBe(true);
      expect(
        document.getElementById(
          found(openButton("b").getAttribute("aria-describedby")),
        )?.firstElementChild?.textContent,
      ).toBe("quote b");

      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(leaving()).toHaveLength(0);
      expect(margin()[0]).toBe("stack:b");
    });

    it("settles on the latest front when the pointer crosses several highlights", () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      render();
      for (const threadId of ["b", "c", "a"]) {
        act(() => harness.hover(threadId));
        act(() => {
          vi.advanceTimersByTime(190);
        });
      }
      // Only the card it just replaced is on its way out; none queue up.
      expect(margin()[0]).toBe("stack:a");
      expect(leaving().map((card) => card.dataset.commentStackLeaving)).toEqual(
        ["c"],
      );
      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(leaving()).toHaveLength(0);
      expect(margin()[0]).toBe("stack:a");
    });

    it("plays the change when a stack folds with another thread in front", () => {
      render();
      act(() => harness.select("a"));
      act(() => found(collapseButton()).click());
      expect(margin()[0]).toBe("stack:a");
      expect(leaving().map((card) => card.dataset.commentStackLeaving)).toEqual(
        ["d"],
      );
    });

    it("plays the change when another person's new thread comes to the front", async () => {
      render();
      act(() =>
        found(scroll.querySelector('[data-slot="intro"]')).setAttribute(
          "data-comment-thread",
          "new",
        ),
      );
      render([...THREADS, thread("new", ["2026-10-20T15:00:00Z"])]);
      await wait(60);
      expect(margin()[0]).toBe("stack:new");
      expect(leaving().map((card) => card.dataset.commentStackLeaving)).toEqual(
        ["d"],
      );
    });

    // Text that leads the block also changes which thread the folded card is
    // laid out under.
    it.each(["after", "before"] as const)(
      "swaps in a posted comment's saved copy without playing the change again, its text %s the others",
      async (place) => {
        render();
        const slot =
          place === "after"
            ? found(scroll.querySelector('[data-slot="intro"]'))
            : document.createElement("span");
        act(() => {
          if (place === "before")
            found(scroll.querySelector('[data-comment-thread="a"]')).before(
              slot,
            );
          slot.setAttribute("data-comment-thread", "optimistic-op");
        });
        render([...THREADS, thread("optimistic-op", ["2026-10-20T15:00:00Z"])]);
        await wait(60);
        expect(margin()).toContain("stack:optimistic-op");
        expect(entering()).toHaveLength(1);

        // The saved thread takes the stand-in's place before its change ends.
        act(() => slot.setAttribute("data-comment-thread", "new"));
        render([...THREADS, thread("new", ["2026-10-20T15:00:00Z"])]);
        await wait(60);
        expect(margin()).toContain("stack:new");
        expect(leaving()).toHaveLength(0);
        expect(entering()).toHaveLength(0);
      },
    );

    it("plays the change on folding a stack whose block moved while it was open", async () => {
      render();
      act(() => harness.select("a"));
      act(() =>
        found(scroll.querySelector(".ProseMirror")).prepend(
          document.createElement("p"),
        ),
      );
      await wait(60);
      act(() => found(collapseButton()).click());
      expect(margin()[0]).toBe("stack:a");
      expect(leaving().map((card) => card.dataset.commentStackLeaving)).toEqual(
        ["d"],
      );
    });

    it("folds without a change to play when the same thread stays in front", () => {
      render();
      act(() => harness.select("d"));
      act(() => found(collapseButton()).click());
      expect(margin()[0]).toBe("stack:d");
      expect(leaving()).toHaveLength(0);
    });
  });
});
