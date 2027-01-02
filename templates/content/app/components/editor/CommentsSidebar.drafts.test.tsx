// @vitest-environment happy-dom

import type { ResourceSuggestion } from "@agent-native/core/review";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, useState, type ComponentProps, type ReactNode } from "react";
import { createRoot as createReactRoot } from "react-dom/client";

import { CommentDraftProvider } from "./comment-drafts";

function createRoot(container: Parameters<typeof createReactRoot>[0]) {
  const root = createReactRoot(container);
  // The sidebar refetches the Page after an AI undo, so it needs a client.
  const queryClient = new QueryClient();
  const render = root.render.bind(root);
  root.render = (children) =>
    render(
      <QueryClientProvider client={queryClient}>
        <CommentDraftProvider documentId="test-page">
          {children}
        </CommentDraftProvider>
      </QueryClientProvider>,
    );
  return root;
}

/** Reply composers; the Discussion panel's composer for the page is not one. */
function replyEditors(root: ParentNode) {
  return [...root.querySelectorAll<HTMLElement>(".ProseMirror")].filter(
    (editor) => !editor.closest("[data-discussion-composer]"),
  );
}
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  richEditorValue,
  selectedRichText,
  setRichEditorSelection,
} from "./comment-composer-test-utils";
import {
  commentAiModelStorageKey,
  CommentsSidebar,
  suggestionTextForDisplay,
  useCommentReplyDrafts,
} from "./CommentsSidebar";
import type { DraftSuggestion } from "./suggestions/draft-session";

const { replyMutateAsync, replySettlers } = vi.hoisted(() => {
  const replySettlers: {
    resolve: () => void;
    reject: (error: unknown) => void;
  }[] = [];
  return {
    replySettlers,
    replyMutateAsync: vi.fn<
      (request: Record<string, unknown>) => Promise<void>
    >(
      () =>
        new Promise<void>((resolve, reject) => {
          replySettlers.push({ resolve, reject });
        }),
    ),
  };
});

/** The suggestion reply sent last, with ways to settle it, or a failed test
 * saying there is none. */
function lastReply() {
  const call = replyMutateAsync.mock.lastCall;
  const settle = replySettlers.length
    ? replySettlers[replySettlers.length - 1]
    : undefined;
  if (!call || !settle) throw new Error("No reply sent");
  return { request: call[0], ...settle };
}

it("isolates comment AI model selection by organization and user", () => {
  expect(
    commentAiModelStorageKey(" Reviewer@Example.test ", "workspace-a"),
  ).toBe("model:content-comment-ai:org:workspace-a:reviewer@example.test");
  expect(
    commentAiModelStorageKey("reviewer@example.test", "workspace-b"),
  ).not.toBe(commentAiModelStorageKey("reviewer@example.test", "workspace-a"));
  expect(
    commentAiModelStorageKey("other@example.test", "workspace-a"),
  ).not.toBe(commentAiModelStorageKey("reviewer@example.test", "workspace-a"));
  expect(commentAiModelStorageKey("reviewer@example.test")).toBe(
    "model:content-comment-ai:personal:reviewer@example.test",
  );
  expect(commentAiModelStorageKey()).toBeUndefined();
});

it("remembers status across pages and remounts without sharing accounts or persisting reveals", async () => {
  const container = document.createElement("div");
  let root = createRoot(container);
  let controller!: ReturnType<typeof useCommentReplyDrafts>;
  function Harness({ page, user }: { page: string; user: string }) {
    controller = useCommentReplyDrafts(page, user);
    return null;
  }
  const first = "status-first@example.test";
  const second = "status-second@example.test";
  try {
    await act(async () => root.render(<Harness page="one" user={first} />));
    expect(controller.historyFilters.status).toBe("open");
    await act(async () => controller.setHistoryFilters({ status: "resolved" }));
    await act(async () => root.render(<Harness page="two" user={first} />));
    expect(controller.historyFilters.status).toBe("resolved");
    await act(async () => controller.revealHistory(null, "link"));
    expect(controller.historyFilters.status).toBe("all");
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<Harness page="three" user={first} />));
    expect(controller.historyFilters.status).toBe("resolved");
    await act(async () => root.render(<Harness page="three" user={second} />));
    expect(controller.historyFilters.status).toBe("open");
    await act(async () => root.render(<Harness page="three" user={first} />));
    expect(controller.historyFilters.status).toBe("resolved");
  } finally {
    await act(async () => root.unmount());
    for (const user of [first, second])
      localStorage.removeItem(`content-review-status:${JSON.stringify(user)}`);
  }
});

it("leaves the page alone when a click closes a reply that isn't open", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  let controller!: ReturnType<typeof useCommentReplyDrafts>;
  // Stands for the page under the editor, which redraws with its owner.
  let renders = 0;
  function Page() {
    renders += 1;
    return null;
  }
  function Harness() {
    controller = useCommentReplyDrafts("open-reply");
    return <Page />;
  }
  try {
    await act(async () => root.render(<Harness />));
    const settled = renders;
    await act(async () => controller.setOpenReply(null));
    expect(renders).toBe(settled);

    await act(async () => controller.setOpenReply("thread-1"));
    expect(controller.openReply?.threadId).toBe("thread-1");
    const opened = renders;
    await act(async () => controller.setOpenReply("thread-1"));
    expect(renders).toBe(opened);

    await act(async () => controller.setOpenReply(null));
    expect(controller.openReply?.threadId ?? null).toBeNull();
    expect(renders).toBe(opened + 1);
  } finally {
    await act(async () => root.unmount());
  }
});

function suggestionFixture(
  input: Pick<
    ResourceSuggestion,
    | "id"
    | "threadId"
    | "authorEmail"
    | "actorKind"
    | "createdAt"
    | "status"
    | "operations"
  > & { revision: number },
): ResourceSuggestion {
  return {
    resourceType: "document",
    resourceId: "document-fixture",
    adapterKind: "markdown",
    adapterVersion: 1,
    baseRevision: "fixture-revision",
    summary: "",
    ownerEmail: null,
    orgId: null,
    visibility: "private",
    updatedAt: input.createdAt,
    metadata: null,
    ...input,
  } as ResourceSuggestion;
}

it("interleaves ordinary, saved, and draft discussions by creation time", async () => {
  const saved = suggestionFixture({
    id: "pending-chronological",
    threadId: "thread-pending-chronological",
    revision: 1,
    authorEmail: "reviewer@example.test",
    actorKind: "human",
    createdAt: "2026-09-06T12:01:00.000Z",
    status: "pending",
    operations: [
      {
        ordinal: 0,
        kind: "insert_text",
        before: { changedText: "" },
        after: { changedText: "Saved middle" },
        schemaVersion: 1,
      },
    ],
  });
  const draft: DraftSuggestion = {
    durability: "draft",
    id: "draft-chronological",
    threadId: "draft-chronological",
    authorEmail: "reviewer@example.test",
    createdAt: "2026-09-06T12:03:00.000Z",
    operations: [
      { ...saved.operations[0], after: { changedText: "Draft last" } },
    ],
    anchor: { from: 0, to: 10, prefix: "", suffix: "" },
  };
  const threads = [0, 2].map((minute) => ({
    threadId: `ordinary-${minute}`,
    quotedText: null,
    prefix: null,
    suffix: null,
    startOffset: null,
    resolved: false,
    comments: [
      {
        id: `ordinary-${minute}`,
        document_id: "chronology",
        thread_id: `ordinary-${minute}`,
        parent_id: null,
        content: `Ordinary ${minute}`,
        quoted_text: null,
        anchor_prefix: null,
        anchor_suffix: null,
        anchor_start_offset: null,
        mentions: [],
        author_email: "reviewer@example.test",
        author_name: "Reviewer",
        resolved: 0,
        created_at: `2026-09-06T12:0${minute}:00.000Z`,
        updated_at: "2026-09-06T12:05:00.000Z",
        notion_comment_id: null,
      },
    ],
  }));
  const container = document.createElement("div");
  const root = createRoot(container);
  let controller!: ReturnType<typeof useCommentReplyDrafts>;
  function Harness() {
    controller = useCommentReplyDrafts("chronology");
    return (
      <CommentsSidebar
        documentId="chronology"
        replyDrafts={controller}
        threads={threads}
        suggestions={[saved]}
        draftSuggestions={[draft]}
        presentation="history"
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness />));
    // Page order puts suggested edits, which are in the text, before
    // comments on the whole page.
    let text = container.textContent!;
    expect(text.indexOf("Saved middle")).toBeLessThan(
      text.indexOf("Ordinary 0"),
    );
    expect(text.indexOf("Draft last")).toBeLessThan(text.indexOf("Ordinary 0"));
    await act(async () => controller.setHistoryFilters({ sort: "oldest" }));
    text = container.textContent!;
    expect(text.indexOf("Ordinary 0")).toBeLessThan(
      text.indexOf("Saved middle"),
    );
    expect(text.indexOf("Saved middle")).toBeLessThan(
      text.indexOf("Ordinary 2"),
    );
    expect(text.indexOf("Ordinary 2")).toBeLessThan(text.indexOf("Draft last"));
    await act(async () => controller.setHistoryFilters({ kind: "comments" }));
    expect(container.textContent).not.toContain("Saved middle");
    expect(container.textContent).not.toContain("Draft last");
    expect(container.textContent).toContain("Ordinary 0");
  } finally {
    await act(async () => root.unmount());
    localStorage.removeItem(`content-discussion-sort:${JSON.stringify("")}`);
    localStorage.removeItem(
      `content-discussion-filters:${JSON.stringify(["", "chronology"])}`,
    );
  }
});

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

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
vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  useAvatarUrl: () => null,
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useFormatters: () => ({
    formatDate: (date: Date | string) => new Date(date).toISOString(),
  }),
  useT: () => (key: string, values?: Record<string, string>) =>
    (
      ({
        "comments.suggestionReplaceWith": "Replace “{{old}}” with “{{new}}”",
        "comments.suggestionAddText": "Add “{{text}}”",
        "comments.suggestionRemoveText": "Remove “{{text}}”",
        "comments.suggestionAddParagraph": "Add paragraph “{{text}}”",
        "comments.suggestionRemoveParagraph": "Remove paragraph “{{text}}”",
        "editor.sourceComponent.previewUnavailable": "Preview unavailable",
      }) as Partial<Record<string, string>>
    )[key]?.replace(
      /\{\{(\w+)\}\}/g,
      (_, name: string) => values?.[name] ?? "",
    ) ?? key,
}));
vi.mock("@agent-native/toolkit/app/review", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/toolkit/app/review")
  >()),
  CommentBody: ({
    body,
    mentions,
  }: {
    body: string;
    mentions?: { kind: string }[];
  }) => (
    <span data-mention-kinds={mentions?.map(({ kind }) => kind).join(",")}>
      {body.trimEnd()}
    </span>
  ),
}));
vi.mock("@agent-native/core/client/review", () => ({
  useReviewComments: ({ targetId }: { targetId: string }) => ({
    data: {
      comments: /^(materialized|pending|accepted|rejected)-/.test(targetId)
        ? [
            {
              id: `root-${targetId}`,
              threadId: `thread-${targetId}`,
              parentCommentId: null,
              status:
                targetId.startsWith("accepted-") ||
                targetId.startsWith("rejected-")
                  ? "resolved"
                  : "open",
              authorEmail: "reviewer@example.test",
              authorName: "Reviewer",
              createdAt: "2026-09-06T12:00:00.000Z",
              createdBy: "reviewer@example.test",
              body: "",
              mentions: [],
            },
            ...(targetId.startsWith("accepted-") ||
            targetId.startsWith("rejected-")
              ? [
                  {
                    id: `reply-${targetId}`,
                    threadId: `thread-${targetId}`,
                    parentCommentId: `root-${targetId}`,
                    status: "resolved",
                    authorEmail: "reviewer@example.test",
                    authorName: "Reviewer",
                    createdAt: "2026-09-06T12:01:00.000Z",
                    createdBy: "reviewer@example.test",
                    body: `existing reply ${targetId} @Sam and @Sam`,
                    mentions: [
                      { label: "Sam", id: "agent:codex:t3-code:T3 Code" },
                      { label: "Sam", email: "sam@example.test" },
                    ],
                  },
                ]
              : []),
          ]
        : [],
      discussion:
        targetId === "pending-pointer-decision"
          ? {
              reactions: {},
              threadPreferences: {
                "thread-pending-pointer-decision": {
                  muted: false,
                  unread: false,
                },
              },
              canReact: true,
              canSetThreadPreferences: true,
            }
          : undefined,
    },
    isLoading: false,
  }),
  useReplyReviewComment: () => ({
    mutateAsync: replyMutateAsync,
    isPending: false,
    error: null,
  }),
  useReactToReviewComment: () => ({ mutate: vi.fn(), isPending: false }),
  useSetReviewThreadUnread: () => ({ mutate: vi.fn(), isPending: false }),
  useSetReviewThreadMuted: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/use-comments", () => ({
  useEditComment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReactToComment: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateComment: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteComment: () => ({ mutateAsync: vi.fn() }),
  useResolveComment: () => ({ mutate: vi.fn() }),
}));
vi.mock("@/hooks/use-mention-members", () => ({
  useMentionMembers: () => ({ data: [] }),
}));
vi.mock("@/components/ui/avatar", () => ({
  Avatar: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  AvatarFallback: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  AvatarImage: () => null,
}));
vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipContent: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: ReactNode }) => <>{children}</>,
  DropdownMenuTrigger: ({ children }: { children: ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuContent: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  // Keeps the data attributes Discussion's Filter menu is found by.
  DropdownMenuGroup: ({ children, ...props }: ComponentProps<"div">) => (
    <div {...props}>{children}</div>
  ),
  DropdownMenuLabel: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuItem: ({
    children,
    disabled,
    onSelect,
    ...props
  }: Omit<ComponentProps<"button">, "onSelect"> & {
    onSelect?: (event: { preventDefault: () => void }) => void;
  }) => (
    <button {...props} disabled={disabled} onClick={onSelect}>
      {children}
    </button>
  ),
  DropdownMenuCheckboxItem: ({
    children,
    onCheckedChange,
  }: ComponentProps<"button"> & {
    onCheckedChange?: (checked: boolean) => void;
  }) => <button onClick={() => onCheckedChange?.(true)}>{children}</button>,
}));
it("shows semantic markers for whitespace-only saved and draft changes", () => {
  expect(suggestionTextForDisplay("  ")).toBe("··");
  expect(suggestionTextForDisplay("\t")).toBe("⇥");
  expect(suggestionTextForDisplay("\n")).toBe("↵");
  expect(suggestionTextForDisplay("word word\nnext")).toBe("word word↵next");
});

it("shows semantic markers for a source-contextual whitespace-only operation", async () => {
  const suggestion = suggestionFixture({
    id: "pending-context-whitespace",
    threadId: "thread-pending-context-whitespace",
    revision: 1,
    authorEmail: "reviewer@example.test",
    actorKind: "human",
    createdAt: "2026-09-06T12:00:00.000Z",
    status: "pending",
    operations: [
      {
        id: "context-whitespace-operation",
        ordinal: 0,
        kind: "insert_text",
        targetId: "body",
        before: { markdown: "ab", changedText: "" },
        after: { markdown: "a \tb", changedText: " \t" },
        anchor: { from: 1, to: 1, prefix: "a", suffix: "b" },
        schemaVersion: 1,
      },
    ],
  });
  const container = document.createElement("div");
  const root = createRoot(container);
  function Harness() {
    const replyDrafts = useCommentReplyDrafts("document-context-whitespace");
    return (
      <CommentsSidebar
        documentId="document-context-whitespace"
        replyDrafts={replyDrafts}
        suggestions={[suggestion]}
        presentation="history"
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness />));
    // oracle-change: a card says each change as one sentence, Replace “old” with “new”, so the separate with/Replace lines and the open-to-see-what-it-replaces checks are gone
    expect(container.textContent).toContain("Replace “ab” with “a·⇥b”");
    expect(container.textContent).not.toContain(" \t");
  } finally {
    await act(async () => root.unmount());
  }
});

it.each([
  ["", "<br>", "Add “↵”"],
  ["<br>", "", "Remove “↵”"],
  ["Ec<br>ho", "Ec<br/>again", "Replace “Ec↵ho” with “Ec↵again”"],
])(
  "renders meaningful hard-break summaries for before %j and after %j",
  async (before, after, sentence) => {
    const suggestion = suggestionFixture({
      id: "pending-break",
      threadId: "thread-pending-break",
      revision: 1,
      authorEmail: "reviewer@example.test",
      actorKind: "human",
      createdAt: "2026-09-06T12:00:00.000Z",
      status: "pending",
      operations: [
        {
          id: "break-operation",
          ordinal: 0,
          kind:
            before && after
              ? "replace_text"
              : before
                ? "delete_text"
                : "insert_text",
          before: { changedText: before },
          after: { changedText: after },
          schemaVersion: 1,
        },
      ],
    });
    const container = document.createElement("div");
    const root = createRoot(container);
    function Harness() {
      const replyDrafts = useCommentReplyDrafts("document-break");
      return (
        <CommentsSidebar
          documentId="document-break"
          replyDrafts={replyDrafts}
          suggestions={[suggestion]}
          presentation="history"
          forceVisible
        />
      );
    }
    try {
      await act(async () => root.render(<Harness />));
      expect(container.textContent).toContain(sentence);
      expect(container.textContent).not.toContain("<br");
    } finally {
      await act(async () => root.unmount());
    }
  },
);

it("renders exact marked hard-break replacement summaries without delimiter leakage", async () => {
  const beforeMarkdown = "**Prefix Upper**<br>**Lower suffix.**";
  const from = beforeMarkdown.indexOf("Upper");
  const to = beforeMarkdown.indexOf("Lower") + "Lower".length;
  const afterMarkdown = `${beforeMarkdown.slice(0, from)}Across${beforeMarkdown.slice(to)}`;
  const suggestion = suggestionFixture({
    id: "pending-marked-break",
    threadId: "thread-pending-marked-break",
    revision: 1,
    authorEmail: "reviewer@example.test",
    actorKind: "human",
    createdAt: "2026-09-06T12:00:00.000Z",
    status: "pending",
    operations: [
      {
        id: "marked-break-operation",
        ordinal: 0,
        kind: "replace_text",
        targetId: "body",
        before: {
          markdown: beforeMarkdown,
          changedText: beforeMarkdown.slice(from, to),
        },
        after: { markdown: afterMarkdown, changedText: "Across" },
        anchor: {
          from,
          to,
          prefix: beforeMarkdown.slice(0, from),
          suffix: beforeMarkdown.slice(to),
        },
        schemaVersion: 1,
      },
    ],
  });
  const container = document.createElement("div");
  const root = createRoot(container);
  let controller!: ReturnType<typeof useCommentReplyDrafts>;
  function Harness() {
    controller = useCommentReplyDrafts("document-marked-break");
    return (
      <CommentsSidebar
        documentId="document-marked-break"
        replyDrafts={controller}
        suggestions={[suggestion]}
        presentation="history"
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness />));
    expect(
      [...container.querySelectorAll("strong")]
        .map((element) => element.textContent)
        .join(""),
    ).toBe("UpperLowerAcross");
    await act(async () =>
      controller.setOpenReply(suggestion.threadId, suggestion.id, false),
    );
    expect(
      [...container.querySelectorAll("strong")]
        .map((element) => element.textContent)
        .join(""),
    ).toBe("UpperLowerAcross");
    expect(container.innerHTML).toContain(
      "<strong>Upper</strong><br><strong>Lower</strong>",
    );
    expect(container.textContent).not.toContain("**");
    expect(container.textContent).not.toContain("<br>");
  } finally {
    await act(async () => root.unmount());
  }
});

it("preserves all history filters across rail and Sheet remounts, keeping them per document and resetting only for a reveal intent", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  let controller!: ReturnType<typeof useCommentReplyDrafts>;
  function Harness({
    documentId,
    layout,
  }: {
    documentId: string;
    layout: string;
  }) {
    controller = useCommentReplyDrafts(documentId);
    return (
      <CommentsSidebar
        key={layout}
        replyDrafts={controller}
        documentId={documentId}
        presentation="history"
        forceVisible
      />
    );
  }
  const filters = {
    status: "open" as const,
    kind: "suggestions" as const,
    author: "reviewer@example.test",
    tab: "notes",
    target: "all" as const,
    mentionsMe: false,
    query: "",
    sort: "page" as const,
  };
  const unfiltered = {
    kind: "all",
    author: null,
    tab: null,
    target: "all",
    mentionsMe: false,
    query: "",
    sort: "page",
  };
  try {
    await act(async () =>
      root.render(<Harness documentId="one" layout="rail" />),
    );
    await act(async () => controller.setHistoryFilters(filters));
    await act(async () =>
      root.render(<Harness documentId="one" layout="sheet" />),
    );
    expect(controller.historyFilters).toEqual(filters);
    await act(async () =>
      root.render(<Harness documentId="one" layout="rail" />),
    );
    expect(controller.historyFilters).toEqual(filters);
    await act(async () => controller.revealHistory("conflict", null));
    expect(controller.historyFilters).toEqual({ status: "all", ...unfiltered });
    await act(async () => controller.setHistoryFilters(filters));
    await act(async () => controller.revealHistory("conflict", null));
    expect(controller.historyFilters).toEqual(filters);
    await act(async () => controller.revealHistory(null, "explicit-link"));
    expect(controller.historyFilters.status).toBe("all");
    await act(async () => controller.setHistoryFilters(filters));
    await act(async () =>
      root.render(<Harness documentId="two" layout="sheet" />),
    );
    expect(controller.historyFilters).toEqual({
      status: "open",
      ...unfiltered,
    });
    // Each Page keeps the filters someone chose on it.
    await act(async () =>
      root.render(<Harness documentId="one" layout="rail" />),
    );
    expect(controller.historyFilters).toEqual(filters);
  } finally {
    await act(async () => root.unmount());
    for (const documentId of ["one", "two"])
      localStorage.removeItem(
        `content-discussion-filters:${JSON.stringify(["", documentId])}`,
      );
    localStorage.removeItem(`content-discussion-sort:${JSON.stringify("")}`);
  }
});

it("focuses a linked thread once without focusing its reply composer", async () => {
  const suggestion = suggestionFixture({
    id: "pending-link",
    threadId: "thread-pending-link",
    revision: 1,
    authorEmail: "reviewer@example.test",
    actorKind: "human",
    createdAt: "2026-09-06T12:00:00.000Z",
    status: "pending",
    operations: [],
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const scroll = vi
    .spyOn(HTMLElement.prototype, "scrollIntoView")
    .mockImplementation(() => {});
  const consumed = vi.fn();
  function Harness({ focus }: { focus: boolean }) {
    const drafts = useCommentReplyDrafts("document-link");
    return (
      <CommentsSidebar
        replyDrafts={drafts}
        documentId="document-link"
        suggestions={[suggestion]}
        presentation="history"
        canComment
        forceVisible
        focusSuggestionId={focus ? suggestion.id : null}
        onSuggestionFocused={consumed}
      />
    );
  }
  try {
    await act(async () => root.render(<Harness focus={false} />));
    expect(scroll).not.toHaveBeenCalled();
    await act(async () => root.render(<Harness focus />));
    await act(
      async () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
    );
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(consumed).toHaveBeenCalledTimes(1);
    expect(document.activeElement?.getAttribute("tabindex")).toBe("-1");
    expect(document.activeElement?.tagName).not.toBe("TEXTAREA");
    await act(async () => root.render(<Harness focus={false} />));
    await act(
      async () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
    );
    expect(scroll).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => root.unmount());
    scroll.mockRestore();
    container.remove();
  }
});

it.each([
  ["editor.acceptSuggestion", "accepted", "ltr"],
  ["editor.rejectSuggestion", "rejected", "rtl"],
] as const)(
  "decides a focused expanded suggestion on the first native-like %s pointer sequence as %s in %s",
  async (label, decision, direction) => {
    const suggestion = suggestionFixture({
      id: "pending-pointer-decision",
      threadId: "thread-pending-pointer-decision",
      revision: 1,
      authorEmail: "reviewer@example.test",
      actorKind: "human",
      createdAt: "2026-09-06T12:00:00.000Z",
      status: "pending",
      operations: [
        {
          ordinal: 0,
          kind: "replace_text",
          before: { changedText: "before" },
          after: { changedText: "after" },
          schemaVersion: 1,
        },
      ],
    });
    const container = document.createElement("div");
    container.dir = direction;
    document.body.append(container);
    const root = createRoot(container);
    const onDecide = vi.fn();
    function Harness({ compact = false }: { compact?: boolean }) {
      const drafts = useCommentReplyDrafts("document-pointer-decision");
      return (
        <CommentsSidebar
          replyDrafts={drafts}
          documentId="document-pointer-decision"
          suggestions={[suggestion]}
          presentation="history"
          canComment
          canDecideSuggestions
          onDecideSuggestion={(_, nextDecision) => onDecide(nextDecision)}
          forceVisible
          compact={compact}
        />
      );
    }
    try {
      await act(async () => root.render(<Harness />));
      const card = container.querySelector<HTMLElement>(
        `[data-suggestion-id="${suggestion.id}"] [data-thread-card]`,
      )!;
      const summary = card.querySelector<HTMLElement>(
        "[data-suggestion-change]",
      );
      expect(summary?.textContent).toBe("Replace “before” with “after”");
      await act(async () => summary?.click());
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 70));
      });
      const composer = card.querySelector<HTMLElement>(".ProseMirror")!;
      expect(document.activeElement).toBe(composer);
      // Thread actions sit inline in the first row, so no header space is
      // reserved for an overlay.
      expect(card.querySelector("[data-comment-row-actions]")).not.toBeNull();
      let moreActions = card.querySelector<HTMLButtonElement>(
        'button[aria-label="comments.moreActions"]',
      )!;
      expect(moreActions.className).toContain("md:opacity-0");
      moreActions.focus();
      expect(document.activeElement).toBe(moreActions);
      composer.focus();

      const trigger = card.querySelector<HTMLButtonElement>(
        `button[aria-label="${label}"]`,
      )!;
      await act(async () => {
        trigger.dispatchEvent(
          new PointerEvent("pointerdown", { bubbles: true, cancelable: true }),
        );
        const mouseDown = new MouseEvent("mousedown", {
          bubbles: true,
          cancelable: true,
        });
        trigger.dispatchEvent(mouseDown);
        if (!mouseDown.defaultPrevented) trigger.focus();
        trigger.dispatchEvent(
          new MouseEvent("mouseup", { bubbles: true, cancelable: true }),
        );
        trigger.dispatchEvent(
          new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            detail: 1,
          }),
        );
      });

      expect(document.activeElement).toBe(trigger);
      expect(onDecide).toHaveBeenCalledOnce();
      expect(onDecide).toHaveBeenCalledWith(decision);
      expect(trigger.isConnected).toBe(true);
      expect(card.querySelector(`button[aria-label="${label}"]`)).toBe(trigger);

      await act(async () => root.render(<Harness compact />));
      moreActions = container.querySelector<HTMLButtonElement>(
        'button[aria-label="comments.moreActions"]',
      )!;
      expect(moreActions.className).not.toContain("md:opacity-0");
      moreActions.focus();
      expect(document.activeElement).toBe(moreActions);
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  },
);

function pendingSuggestion(id: string) {
  return suggestionFixture({
    id,
    threadId: `thread-${id}`,
    revision: 1,
    authorEmail: "reviewer@example.test",
    actorKind: "human",
    createdAt: "2026-09-06T12:00:00.000Z",
    status: "pending",
    operations: [
      {
        ordinal: 0,
        kind: "replace_text",
        before: { changedText: "before" },
        after: { changedText: "after" },
        schemaVersion: 1,
      },
    ],
  });
}

it.each([
  { presentation: "inline", compact: false, decidable: true, overlays: true },
  { presentation: "inline", compact: false, decidable: false, overlays: false },
  { presentation: "inline", compact: true, decidable: true, overlays: false },
  { presentation: "history", compact: false, decidable: true, overlays: false },
] as const)(
  "draws a suggestion's reactions and menu before its Accept ($presentation, compact $compact, decidable $decidable)",
  async ({ presentation, compact, decidable, overlays }) => {
    const suggestion = pendingSuggestion("pending-pointer-decision");
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    function Harness() {
      const drafts = useCommentReplyDrafts("document-quiet-actions");
      return (
        <CommentsSidebar
          replyDrafts={drafts}
          documentId="document-quiet-actions"
          suggestions={[suggestion]}
          presentation={presentation}
          compact={compact}
          canComment
          canDecideSuggestions={decidable}
          onDecideSuggestion={vi.fn()}
          forceVisible
        />
      );
    }
    try {
      await act(async () => root.render(<Harness />));
      const quiet = container.querySelector(
        `[data-suggestion-id="${suggestion.id}"] [data-comment-quiet-actions]`,
      );
      const classes = quiet?.className.split(" ") ?? [];
      expect(classes).toContain("order-first");
      expect(classes.includes("absolute")).toBe(overlays);
      expect(
        quiet?.querySelector('[aria-label="comments.moreActions"]'),
      ).not.toBeNull();
      expect(quiet?.querySelector("[data-suggestion-decision]")).toBeNull();
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  },
);

it("reaches a suggestion's Accept before its reactions and menu, with no stop on the card itself", async () => {
  const suggestion = pendingSuggestion("pending-pointer-decision");
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  function Harness() {
    const drafts = useCommentReplyDrafts("document-card-stops");
    return (
      <CommentsSidebar
        replyDrafts={drafts}
        documentId="document-card-stops"
        suggestions={[suggestion]}
        presentation="history"
        canComment
        canDecideSuggestions
        onDecideSuggestion={vi.fn()}
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness />));
    const card = container.querySelector<HTMLElement>(
      `[data-suggestion-id="${suggestion.id}"] [data-thread-card]`,
    );
    if (!card) throw new Error("No suggestion card");
    expect(card.getAttribute("tabindex")).toBe("-1");
    const stops = [
      ...card.querySelectorAll<HTMLElement>(
        "button:not(:disabled), a[href], [tabindex]",
      ),
    ].filter((element) => element.getAttribute("tabindex") !== "-1");
    const stop = (label: string) =>
      stops.findIndex(
        (element) => element.getAttribute("aria-label") === label,
      );
    const accept = stop("editor.acceptSuggestion");
    expect(accept).toBe(2);
    expect(stop("editor.rejectSuggestion")).toBe(accept + 1);
    expect(stop("comments.addReaction")).toBeGreaterThan(accept + 1);
    expect(stop("comments.moreActions")).toBeGreaterThan(accept + 1);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

describe("focus after a decision", () => {
  const first = pendingSuggestion("pending-focus-first");
  const second = pendingSuggestion("pending-focus-second");
  let container: HTMLDivElement;
  let editor: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  const onDecide = vi.fn();
  function Harness({ suggestions }: { suggestions: ResourceSuggestion[] }) {
    const drafts = useCommentReplyDrafts("document-decision-focus");
    return (
      <CommentsSidebar
        replyDrafts={drafts}
        documentId="document-decision-focus"
        suggestions={suggestions}
        presentation="history"
        canComment
        canDecideSuggestions
        onDecideSuggestion={(suggestion, decision) =>
          onDecide(suggestion.id, decision)
        }
        forceVisible
      />
    );
  }
  const show = (suggestions: ResourceSuggestion[]) =>
    act(async () => root.render(<Harness suggestions={suggestions} />));
  const cardOf = (id: string) =>
    container.querySelector<HTMLElement>(
      `[data-suggestion-id="${id}"] [data-thread-card]`,
    );
  const decide = async (id: string, label: string, detail: number) => {
    const button = container.querySelector<HTMLButtonElement>(
      `[data-suggestion-id="${id}"] button[aria-label="${label}"]`,
    );
    if (!button) throw new Error(`No ${label} on ${id}`);
    button.focus();
    await act(async () => {
      button.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, detail }),
      );
    });
  };
  beforeEach(() => {
    onDecide.mockClear();
    editor = document.createElement("div");
    editor.className = "content-editor";
    editor.setAttribute("contenteditable", "true");
    editor.tabIndex = -1;
    container = document.createElement("div");
    document.body.append(editor, container);
    root = createRoot(container);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    editor.remove();
  });

  it("goes to the next card once the decided one goes, then to the page", async () => {
    await show([first, second]);
    await decide(first.id, "editor.acceptSuggestion", 0);
    expect(onDecide).toHaveBeenCalledWith(first.id, "accepted");
    await show([second]);
    expect(document.activeElement).toBe(cardOf(second.id));

    await decide(second.id, "editor.rejectSuggestion", 0);
    expect(onDecide).toHaveBeenCalledWith(second.id, "rejected");
    await show([]);
    expect(document.activeElement).toBe(editor);
  });

  it("goes back to a card before the decided one when it was the last", async () => {
    await show([first, second]);
    const cards = [
      ...container.querySelectorAll<HTMLElement>("[data-suggestion-id]"),
    ].map((card) => card.dataset.suggestionId);
    const last = cards[cards.length - 1] === first.id ? first : second;
    const other = last === first ? second : first;
    await decide(last.id, "editor.acceptSuggestion", 0);
    await show([other]);
    expect(document.activeElement).toBe(cardOf(other.id));
  });

  it("leaves focus to the pointer after a click", async () => {
    await show([first, second]);
    await decide(first.id, "editor.acceptSuggestion", 1);
    expect(onDecide).toHaveBeenCalledWith(first.id, "accepted");
    await show([second]);
    expect(document.activeElement).toBe(document.body);
  });

  it("goes to the open tab's editor when the page body's tab is hidden", async () => {
    const body = document.createElement("div");
    body.setAttribute("data-primary-block-field-panel", "");
    body.hidden = true;
    body.append(editor);
    const open = document.createElement("div");
    open.setAttribute("data-block-field-panel", "");
    const field = document.createElement("div");
    field.className = "content-editor";
    field.setAttribute("contenteditable", "true");
    field.tabIndex = -1;
    open.append(field);
    document.body.prepend(body, open);
    try {
      await show([first]);
      await decide(first.id, "editor.acceptSuggestion", 0);
      await show([]);
      expect(document.activeElement).toBe(field);
    } finally {
      body.remove();
      open.remove();
    }
  });
});

it.each(["ordinary", "suggestion"] as const)(
  "preserves the active %s reply and backward caret range across responsive remounts",
  async (kind) => {
    const saved = suggestionFixture({
      id: "pending-responsive",
      threadId: "thread-pending-responsive",
      revision: 1,
      authorEmail: "reviewer@example.test",
      actorKind: "human",
      createdAt: "2026-09-06T12:00:00.000Z",
      status: "pending",
      operations: [
        {
          ordinal: 0,
          kind: "insert_text",
          before: { changedText: "" },
          after: { changedText: "proposal" },
          schemaVersion: 1,
        },
      ],
    });
    // On text, so the margin rail shows it too; a page comment stays in the
    // Discussion panel.
    const thread = {
      threadId: "ordinary-responsive",
      resolved: false,
      quotedText: "Quoted line",
      prefix: null,
      suffix: null,
      startOffset: null,
      comments: [
        {
          id: "ordinary-root",
          document_id: "responsive",
          thread_id: "ordinary-responsive",
          parent_id: null,
          content: "Review this",
          quoted_text: "Quoted line",
          anchor_prefix: null,
          anchor_suffix: null,
          anchor_start_offset: null,
          mentions: [],
          author_email: "reviewer@example.test",
          author_name: "Reviewer",
          resolved: 0,
          created_at: "2026-09-06T12:00:00.000Z",
          updated_at: "2026-09-06T12:00:00.000Z",
          notion_comment_id: null,
        },
      ],
    };
    const threadId = kind === "suggestion" ? saved.threadId : thread.threadId;
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    let drafts!: ReturnType<typeof useCommentReplyDrafts>;
    function Harness({ surface }: { surface: string }) {
      drafts = useCommentReplyDrafts("responsive");
      return (
        <CommentsSidebar
          key={surface}
          replyDrafts={drafts}
          documentId="responsive"
          threads={kind === "ordinary" ? [thread] : []}
          suggestions={kind === "suggestion" ? [saved] : []}
          presentation={surface === "sheet" ? "history" : "inline"}
          canComment
          forceVisible
        />
      );
    }
    const settle = async () =>
      act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 70));
      });
    try {
      await act(async () => root.render(<Harness surface="rail" />));
      const reply = [...container.querySelectorAll("button")].find(
        (button) => button.textContent === "comments.reply",
      );
      await act(async () => reply!.click());
      await act(async () =>
        drafts.setText(threadId, "First line\nSecond line"),
      );
      await settle();
      let input = replyEditors(container)[0];
      await setRichEditorSelection(input, 3, 15, "backward");
      for (const surface of ["sheet", "rail"]) {
        await act(async () => root.render(<Harness surface={surface} />));
        await settle();
        expect(replyEditors(container)).toHaveLength(1);
        input = replyEditors(container)[0];
        expect(richEditorValue(input)).toBe("First line\nSecond line");
        expect(document.activeElement).toBe(input);
        expect(selectedRichText(input)).toBe("st lineSec");
      }
      input.blur();
      await act(async () => root.render(<Harness surface="sheet" />));
      await settle();
      expect(document.activeElement).not.toBe(replyEditors(container)[0]);
      await act(async () => drafts.setOpenReply(null));
      await act(async () => root.render(<Harness surface="rail" />));
      expect(replyEditors(container)).toEqual([]);
      expect(drafts.get(threadId).text).toBe("First line\nSecond line");
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  },
);

it("hands focus from a retained inert history rail to the sheet without clearing its range", async () => {
  const saved = suggestionFixture({
    id: "pending-inert",
    threadId: "thread-pending-inert",
    revision: 1,
    authorEmail: "reviewer@example.test",
    actorKind: "human",
    createdAt: "2026-09-06T12:00:00.000Z",
    status: "pending",
    operations: [
      {
        ordinal: 0,
        kind: "insert_text",
        before: { changedText: "" },
        after: { changedText: "proposal" },
        schemaVersion: 1,
      },
    ],
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  let drafts!: ReturnType<typeof useCommentReplyDrafts>;
  function Harness({
    compact = false,
    retained = true,
  }: {
    compact?: boolean;
    retained?: boolean;
  }) {
    drafts = useCommentReplyDrafts("inert-handoff");
    const sidebar = (
      <CommentsSidebar
        replyDrafts={drafts}
        documentId="inert-handoff"
        suggestions={[saved]}
        presentation="history"
        canComment
        forceVisible
      />
    );
    return (
      <>
        <aside inert={compact || undefined} data-history-rail>
          {retained ? sidebar : null}
        </aside>
        {compact ? <section data-sheet>{sidebar}</section> : null}
      </>
    );
  }
  const settle = async () =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 70));
    });
  try {
    await act(async () => root.render(<Harness />));
    const reply = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "comments.reply",
    );
    await act(async () => reply!.click());
    await act(async () =>
      drafts.setText(saved.threadId, "First line\nSecond line"),
    );
    await settle();
    const oldInput = replyEditors(container)[0];
    await setRichEditorSelection(oldInput, 3, 15, "backward");
    await act(async () => root.render(<Harness compact />));
    expect(oldInput.isConnected).toBe(true);
    expect(oldInput.closest("[inert]")).not.toBeNull();
    oldInput.blur();
    await settle();
    const input = replyEditors(container.querySelector("[data-sheet]")!)[0];
    expect(document.activeElement).toBe(input);
    expect(richEditorValue(input)).toBe("First line\nSecond line");
    expect(selectedRichText(input)).toBe("st lineSec");
    expect(
      replyEditors(container).filter((element) => !element.closest("[inert]")),
    ).toEqual([input]);
    await act(async () => root.render(<Harness compact retained={false} />));
    expect(document.activeElement).toBe(input);
    expect(drafts.focus.current?.threadId).toBe(saved.threadId);
    input.blur();
    expect(drafts.focus.current).toBeNull();
    await act(async () => root.render(<Harness />));
    await settle();
    expect(document.activeElement).not.toBe(replyEditors(container)[0]);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("matches Notion operation order, disclosure, and full-line colors for draft and saved cards", async () => {
  const operations = [
    {
      ordinal: 0,
      kind: "delete_text",
      before: { changedText: "run" },
      after: { changedText: "" },
      schemaVersion: 1,
    },
    {
      ordinal: 1,
      kind: "insert_text",
      before: { changedText: "" },
      after: { changedText: "An " },
      schemaVersion: 1,
    },
    {
      ordinal: 2,
      kind: "replace_text",
      before: { changedText: "workflow" },
      after: { changedText: "workflows" },
      schemaVersion: 1,
    },
  ];
  const saved = suggestionFixture({
    id: "pending-summary",
    revision: 1,
    threadId: "thread-pending-summary",
    authorEmail: "reviewer@example.test",
    actorKind: "human",
    createdAt: "2026-09-06T12:00:00.000Z",
    status: "pending",
    operations,
  });
  const draft: DraftSuggestion = {
    durability: "draft",
    id: "draft-summary",
    threadId: "draft-summary",
    authorEmail: "reviewer@example.test",
    createdAt: "2026-09-06T12:01:00.000Z",
    operations,
    anchor: { from: 0, to: 8, prefix: "", suffix: "" },
  };
  const container = document.createElement("div");
  const root = createRoot(container);
  function Harness() {
    const replyDrafts = useCommentReplyDrafts("document-summary");
    return (
      <CommentsSidebar
        replyDrafts={replyDrafts}
        documentId="document-summary"
        suggestions={[saved]}
        draftSuggestions={[draft]}
        hoveredSuggestionId={saved.id}
        canComment
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness />));
    for (const id of [saved.id, draft.id]) {
      const card = container.querySelector(`[data-suggestion-id="${id}"]`);
      const sentences = [
        ...(card?.querySelectorAll("[data-suggestion-change]") ?? []),
      ];
      expect(sentences.map((sentence) => sentence.textContent)).toEqual([
        "Remove “run”",
        "Add “An”",
        "Replace “workflow” with “workflows”",
      ]);
      const sentence = (position: number) =>
        card?.querySelector(
          `[data-suggestion-change]:nth-of-type(${position})`,
        );
      const removedText = sentence(1)?.querySelector(
        '[data-suggestion-change-text="removed"]',
      );
      expect(removedText?.className).toContain("text-muted-foreground");
      expect(removedText?.querySelector(".line-through")?.textContent).toBe(
        "run",
      );
      expect(
        sentence(2)?.querySelector('[data-suggestion-change-text="inserted"]')
          ?.className,
      ).toContain("text-[hsl(var(--suggestion))]");
      expect(
        [
          ...(sentence(3)?.querySelectorAll(
            '[data-suggestion-change-text="inserted"] .underline',
          ) ?? []),
        ].map((span) => span.textContent),
      ).toEqual(["s"]);
    }

    const savedCard = container.querySelector(
      `[data-suggestion-id="${saved.id}"] [data-thread-card]`,
    );
    expect(savedCard?.className).toContain("ring-foreground/15");
    expect(
      savedCard?.querySelector('.ProseMirror[aria-label="comments.reply"]'),
    ).toBeNull();

    const replyButton = [...savedCard!.querySelectorAll("button")].find(
      (button) => button.textContent === "comments.reply",
    );
    await act(async () => replyButton?.click());
    expect(
      savedCard?.querySelector('.ProseMirror[aria-label="comments.reply"]'),
    ).not.toBeNull();
    expect(
      [...(savedCard?.querySelectorAll("[data-suggestion-change]") ?? [])].map(
        (sentence) => sentence.textContent,
      ),
    ).toEqual([
      "Remove “run”",
      "Add “An”",
      "Replace “workflow” with “workflows”",
    ]);
  } finally {
    await act(async () => root.unmount());
  }
});

it.each([
  ["joining paragraphs with a space", "\n", " ", "Replace “↵” with “·”"],
  ["splitting a paragraph", " ", "\n", "Replace “·” with “↵”"],
  ["swapping whitespace", "  ", "\t", "Replace “··” with “⇥”"],
  [
    "joining paragraphs inside a rewrite",
    "first\nsecond",
    "first second",
    "Replace “first↵second” with “first·second”",
  ],
])(
  "shows what %s replaces on collapsed draft and saved cards",
  async (_label, before, after, sentence) => {
    const operations = [
      {
        ordinal: 0,
        kind: "replace_text",
        before: { changedText: before },
        after: { changedText: after },
        schemaVersion: 1,
      },
    ];
    const saved = suggestionFixture({
      id: "saved-join",
      revision: 1,
      threadId: "thread-saved-join",
      authorEmail: "reviewer@example.test",
      actorKind: "human",
      createdAt: "2026-09-06T12:00:00.000Z",
      status: "pending",
      operations,
    });
    const draft: DraftSuggestion = {
      durability: "draft",
      id: "draft-join",
      threadId: "draft-join",
      authorEmail: "reviewer@example.test",
      createdAt: "2026-09-06T12:01:00.000Z",
      operations,
      anchor: { from: 0, to: 1, prefix: "", suffix: "" },
    };
    const container = document.createElement("div");
    const root = createRoot(container);
    function Harness() {
      const replyDrafts = useCommentReplyDrafts("document-join");
      return (
        <CommentsSidebar
          replyDrafts={replyDrafts}
          documentId="document-join"
          suggestions={[saved]}
          draftSuggestions={[draft]}
          canComment
          forceVisible
        />
      );
    }
    try {
      await act(async () => root.render(<Harness />));
      for (const id of [saved.id, draft.id]) {
        const card = container.querySelector(`[data-suggestion-id="${id}"]`);
        expect(card?.textContent).toContain(sentence);
      }
    } finally {
      await act(async () => root.unmount());
    }
  },
);

it("names suggestion authors by display name before their email", async () => {
  const ownEmail = "an-e2e-probe-agent@agents.example.test";
  const operations = [
    {
      ordinal: 0,
      kind: "insert_text",
      before: { changedText: "" },
      after: { changedText: "Added" },
      schemaVersion: 1,
    },
  ];
  const saved = (id: string, authorEmail: string) =>
    suggestionFixture({
      id,
      revision: 1,
      threadId: `thread-${id}`,
      authorEmail,
      actorKind: "human",
      createdAt: "2026-09-06T12:00:00.000Z",
      status: "pending",
      operations,
    });
  const ownSaved = saved("own-saved", ownEmail);
  const recordNamed = saved("pending-named", "reviewer@example.test");
  const unnamed = saved("other-unnamed", "someone.else@example.test");
  const draft: DraftSuggestion = {
    durability: "draft",
    id: "own-draft",
    threadId: "own-draft",
    authorEmail: ownEmail,
    createdAt: "2026-09-06T12:01:00.000Z",
    operations,
    anchor: { from: 0, to: 5, prefix: "", suffix: "" },
  };
  const container = document.createElement("div");
  // Attached, so the Filter menu can open inside the panel.
  document.body.append(container);
  const root = createRoot(container);
  function Harness({ presentation }: { presentation: "inline" | "history" }) {
    const replyDrafts = useCommentReplyDrafts("document-authors");
    return (
      <CommentsSidebar
        replyDrafts={replyDrafts}
        documentId="document-authors"
        suggestions={[ownSaved, recordNamed, unnamed]}
        draftSuggestions={[draft]}
        currentUserEmail={ownEmail}
        currentUserName="Probe Agent"
        presentation={presentation}
        forceVisible
      />
    );
  }
  const cardText = (id: string) =>
    container.querySelector(`[data-suggestion-id="${id}"]`)?.textContent ?? "";
  try {
    await act(async () => root.render(<Harness presentation="inline" />));
    expect(cardText(draft.id)).toContain("Probe Agent");
    expect(cardText(ownSaved.id)).toContain("Probe Agent");
    expect(cardText(recordNamed.id)).toContain("Reviewer");
    expect(cardText(unnamed.id)).toContain("Someone Else");
    expect(container.textContent).not.toContain("an-e2e-probe-agent");

    await act(async () => root.render(<Harness presentation="history" />));
    // The people to filter by are in the Filter menu.
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>("[data-discussion-filter-trigger]")!
        .click(),
    );
    const authorFilters = [
      ...document.querySelectorAll(
        '[data-discussion-filter-group="person"] [data-discussion-filter-option]',
      ),
    ].map((option) => option.textContent);
    expect(authorFilters).toContain("Probe Agent");
    expect(container.textContent).not.toContain("an-e2e-probe-agent");
    expect(document.body.textContent).not.toContain("an-e2e-probe-agent");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("highlights only changed text beside unchanged markdown formatting", async () => {
  const saved = suggestionFixture({
    id: "formatted-replacement",
    revision: 1,
    threadId: "thread-formatted-replacement",
    authorEmail: "reviewer@example.test",
    actorKind: "human",
    createdAt: "2026-09-06T12:00:00.000Z",
    status: "pending",
    operations: [
      {
        ordinal: 0,
        kind: "replace_text",
        before: { markdown: "**bold** cat!", changedText: "**bold** cat!" },
        after: { markdown: "**bold** dog!", changedText: "**bold** dog!" },
        anchor: { from: 0, to: 13, prefix: "", suffix: "" },
        schemaVersion: 1,
      },
    ],
  });
  const container = document.createElement("div");
  const root = createRoot(container);
  function Harness() {
    const replyDrafts = useCommentReplyDrafts("document-formatted-replacement");
    return (
      <CommentsSidebar
        replyDrafts={replyDrafts}
        documentId="document-formatted-replacement"
        suggestions={[saved]}
        canComment
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness />));
    const card = container.querySelector(
      '[data-suggestion-id="formatted-replacement"]',
    );
    const sentence = () =>
      card?.querySelector("[data-suggestion-change]")?.textContent;
    expect(sentence()).toBe("Replace “cat!” with “dog!”");
    expect(card?.textContent).not.toContain("Preview unavailable");
    const detailsButton = [...(card?.querySelectorAll("button") ?? [])].find(
      (button) => button.textContent === "comments.suggestionDetails",
    );
    await act(async () => detailsButton?.click());
    expect(sentence()).toBe("Replace “bold cat!” with “bold dog!”");
    expect(card?.textContent).not.toContain("Preview unavailable");
    expect(
      [...(card?.querySelectorAll("strong") ?? [])].filter(
        (element) => element.textContent === "bold",
      ),
    ).toHaveLength(2);
    const changed = [...(card?.querySelectorAll("span") ?? [])].find((span) =>
      span.className.includes("decoration-[hsl(var(--suggestion))]"),
    );
    expect(changed?.textContent).toBe("dog");
  } finally {
    await act(async () => root.unmount());
  }
});

it("marks whole words, not scattered letters, when a suggestion rewrites words", async () => {
  const replacement = (ordinal: number, before: string, after: string) => ({
    ordinal,
    kind: "replace_text" as const,
    before: { markdown: before, changedText: before },
    after: { markdown: after, changedText: after },
    anchor: { from: 0, to: before.length, prefix: "", suffix: "" },
    schemaVersion: 1,
  });
  const card = async (
    id: string,
    operations: ReturnType<typeof replacement>[],
    check: (card: Element) => void,
  ) => {
    const saved = suggestionFixture({
      id,
      revision: 1,
      threadId: `thread-${id}`,
      authorEmail: "reviewer@example.test",
      actorKind: "human",
      createdAt: "2026-09-06T12:00:00.000Z",
      status: "pending",
      operations,
    });
    const container = document.createElement("div");
    const root = createRoot(container);
    function Harness() {
      const replyDrafts = useCommentReplyDrafts(`document-${id}`);
      return (
        <CommentsSidebar
          replyDrafts={replyDrafts}
          documentId={`document-${id}`}
          suggestions={[saved]}
          canComment
          forceVisible
        />
      );
    }
    try {
      await act(async () => root.render(<Harness />));
      const shown = container.querySelector(`[data-suggestion-id="${id}"]`);
      if (!shown) throw new Error(`No card for ${id}`);
      check(shown);
    } finally {
      await act(async () => root.unmount());
    }
  };
  const marked = (card: Element) =>
    [...card.querySelectorAll("span")]
      .filter((span) =>
        span.className.includes("decoration-[hsl(var(--suggestion))]"),
      )
      .map((span) => span.textContent.trim());

  // By letters, this marks "m", "de n", "e" and "d" of the new sentence.
  await card(
    "rewritten-sentence",
    [
      replacement(
        0,
        "Clips keeps the recording you already made",
        "No special recording mode needed",
      ),
    ],
    (rewritten) => {
      expect(rewritten.textContent).toContain(
        "Replace “Clips keeps the recording you already made” with “No special recording mode needed”",
      );
      expect(marked(rewritten)).toEqual([]);
    },
  );
  await card(
    "rewritten-clause",
    [
      replacement(
        0,
        "be on by default for existing users, or opt-in until January",
        "stay opt-in for existing users until the January release",
      ),
    ],
    (rewritten) => {
      expect(rewritten.textContent).toContain(
        "Replace “be on by default for existing users, or opt-in until January” with “stay opt-in for existing users until the January release”",
      );
      expect(
        [
          ...rewritten.querySelectorAll(
            '[data-suggestion-change-text="removed"] .line-through',
          ),
        ].map((span) => span.textContent),
      ).toEqual([
        "be on by default for existing users, or opt-in until January",
      ]);
      expect(marked(rewritten)).toEqual([]);
    },
  );
  await card(
    "swapped-word",
    [replacement(0, "The quick brown fox jumps", "The quick red fox jumps")],
    (swapped) => {
      expect(swapped.textContent).toContain("Replace “brown” with “red”");
      expect(marked(swapped)).toEqual([]);
    },
  );
  // An agent's find and replace narrows to the word; by letters, it marks "ed".
  await card("narrowed-word", [replacement(0, "brown", "red")], (narrowed) => {
    expect(narrowed.textContent).toContain("Replace “brown” with “red”");
    expect(marked(narrowed)).toEqual([]);
  });
  await card(
    "formatted-rewrite",
    [replacement(0, "**Clips** keeps the take", "**Clips** makes no demands")],
    (formatted) => {
      expect(formatted.querySelector("strong")).toBeNull();
      expect(formatted.textContent).toContain(
        "Replace “keeps the take” with “makes no demands”",
      );
      expect(marked(formatted)).toEqual([]);
    },
  );
  await card(
    "code-letter",
    [replacement(0, "`fooBar`", "`fooBaz`")],
    (code) => {
      expect(code.textContent).toContain("Replace “fooBar” with “fooBaz”");
      expect(
        [...code.querySelectorAll("[data-suggestion-change] code")].map(
          (element) => element.textContent,
        ),
      ).toEqual(["fooBar", "fooBaz"]);
    },
  );
});

it.each([
  [
    "adds",
    "Support asked for a note.",
    "Support asked for a note.\n\nMarketing will draft it.",
    "Add paragraph “Marketing will draft it.”",
  ],
  [
    "removes",
    "Support asked for a note.\n\nMarketing will draft it.",
    "Support asked for a note.",
    "Remove paragraph “Marketing will draft it.”",
  ],
])(
  "says a replacement that only %s a paragraph as that",
  async (_label, before, after, sentence) => {
    const saved = suggestionFixture({
      id: "paragraph",
      revision: 1,
      threadId: "thread-paragraph",
      authorEmail: "reviewer@example.test",
      actorKind: "agent",
      createdAt: "2026-09-06T12:00:00.000Z",
      status: "pending",
      operations: [
        {
          ordinal: 0,
          kind: "replace_text",
          before: { markdown: before, changedText: before },
          after: { markdown: after, changedText: after },
          anchor: { from: 0, to: before.length, prefix: "", suffix: "" },
          schemaVersion: 1,
        },
      ],
    });
    const container = document.createElement("div");
    const root = createRoot(container);
    function Harness() {
      const replyDrafts = useCommentReplyDrafts("document-paragraph");
      return (
        <CommentsSidebar
          replyDrafts={replyDrafts}
          documentId="document-paragraph"
          suggestions={[saved]}
          canComment
          forceVisible
        />
      );
    }
    try {
      await act(async () => root.render(<Harness />));
      expect(
        container.querySelector(
          '[data-suggestion-id="paragraph"] [data-suggestion-change]',
        )?.textContent,
      ).toBe(sentence);
    } finally {
      await act(async () => root.unmount());
    }
  },
);

it("keeps a change's formatting, says several blocks as text, and opens a short replacement for any reader", async () => {
  const onActivateSuggestion = vi.fn();
  const show = async (
    id: string,
    operation: {
      before: string;
      after: string;
      changedBefore: string;
      changedAfter: string;
      from: number;
    },
    check: (card: HTMLElement) => void,
    canComment = true,
  ) => {
    const saved = suggestionFixture({
      id,
      revision: 1,
      threadId: `thread-${id}`,
      authorEmail: "reviewer@example.test",
      actorKind: "human",
      createdAt: "2026-09-06T12:00:00.000Z",
      status: "pending",
      operations: [
        {
          ordinal: 0,
          kind: "replace_text",
          before: {
            markdown: operation.before,
            changedText: operation.changedBefore,
          },
          after: {
            markdown: operation.after,
            changedText: operation.changedAfter,
          },
          anchor: {
            from: operation.from,
            to: operation.from + operation.changedBefore.length,
            prefix: "",
            suffix: "",
          },
          schemaVersion: 1,
        },
      ],
    });
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    function Harness() {
      const replyDrafts = useCommentReplyDrafts(`document-${id}`);
      return (
        <CommentsSidebar
          replyDrafts={replyDrafts}
          documentId={`document-${id}`}
          suggestions={[saved]}
          canComment={canComment}
          onActivateSuggestion={onActivateSuggestion}
          forceVisible
        />
      );
    }
    try {
      await act(async () => root.render(<Harness />));
      const card = container.querySelector<HTMLElement>(
        `[data-suggestion-id="${id}"]`,
      );
      if (!card) throw new Error(`No card for ${id}`);
      check(card);
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  };
  const text = (card: HTMLElement) =>
    card.querySelector("[data-suggestion-change]")?.textContent;

  await show(
    "struck-word",
    {
      before: "~~workflow~~",
      after: "~~workflows~~",
      changedBefore: "~~workflow~~",
      changedAfter: "~~workflows~~",
      from: 0,
    },
    (card) => {
      expect(text(card)).toBe("Replace “workflow” with “workflows”");
      expect(
        [...card.querySelectorAll("[data-suggestion-change] s")].map(
          (element) => element.textContent,
        ),
      ).toEqual(["workflow", "workflow", "s"]);
    },
  );
  await show(
    "code-inside",
    {
      before: "`fooBar`",
      after: "`fooBaz`",
      changedBefore: "fooBar",
      changedAfter: "fooBaz",
      from: 1,
    },
    (card) => {
      expect(text(card)).toBe("Replace “fooBar” with “fooBaz”");
      expect(
        [...card.querySelectorAll("[data-suggestion-change] code")].map(
          (element) => element.textContent,
        ),
      ).toEqual(["fooBar", "fooBaz"]);
    },
  );
  await show(
    "two-blocks",
    {
      before: "Intro.",
      after: "Intro.\nFirst note.\nSecond note.",
      changedBefore: "Intro.",
      changedAfter: "Intro.\nFirst note.\nSecond note.",
      from: 0,
    },
    (card) => {
      expect(text(card)).toMatch(/^Add “First note\.[\s\S]*Second note\.”$/);
    },
  );
  await show(
    "short-swap",
    {
      before: "The cat sat.",
      after: "The dog sat.",
      changedBefore: "cat",
      changedAfter: "dog",
      from: 4,
    },
    (card) => {
      expect(text(card)).toBe("Replace “cat” with “dog”");
      act(() => card.querySelector<HTMLElement>("[data-thread-card]")?.click());
      expect(onActivateSuggestion).toHaveBeenCalledWith("short-swap");
    },
    false,
  );
});

it("shows an explicit unavailable label for invalid provided suggestion context", async () => {
  const saved = suggestionFixture({
    id: "invalid-presentation",
    revision: 1,
    threadId: "thread-invalid-presentation",
    authorEmail: "reviewer@example.test",
    actorKind: "human",
    createdAt: "2026-09-06T12:00:00.000Z",
    status: "pending",
    operations: [
      {
        ordinal: 0,
        kind: "insert_text",
        before: { markdown: "**Other**", changedText: "" },
        after: { markdown: "**Other**", changedText: "proposal" },
        anchor: { from: 2, to: 2, prefix: "**", suffix: "Other**" },
        schemaVersion: 1,
      },
    ],
  });
  const container = document.createElement("div");
  const root = createRoot(container);
  function Harness() {
    const replyDrafts = useCommentReplyDrafts("document-invalid-presentation");
    return (
      <CommentsSidebar
        replyDrafts={replyDrafts}
        documentId="document-invalid-presentation"
        suggestions={[saved]}
        presentation="history"
        canComment
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness />));
    const card = container.querySelector(
      '[data-suggestion-id="invalid-presentation"]',
    );
    expect(card?.textContent).toContain("Preview unavailable");
    expect(card?.textContent).not.toContain("proposal");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("shares hover, focus, and reduced-motion behavior across comment and suggestion cards", async () => {
  // On text: the rail leaves a comment on the whole page to the panel.
  const thread = {
    threadId: "ordinary-thread",
    quotedText: "Quoted line",
    prefix: null,
    suffix: null,
    startOffset: null,
    resolved: false,
    comments: [
      {
        id: "ordinary-comment",
        document_id: "document-comments",
        thread_id: "ordinary-thread",
        parent_id: null,
        content: "A focused comment",
        quoted_text: "Quoted line",
        anchor_prefix: null,
        anchor_suffix: null,
        anchor_start_offset: null,
        mentions: [],
        author_email: "reviewer@example.test",
        author_name: "Reviewer",
        resolved: 0,
        created_at: "2026-09-06T12:00:00.000Z",
        updated_at: "2026-09-06T12:00:00.000Z",
        notion_comment_id: null,
      },
    ],
  };
  const operation = {
    ordinal: 0,
    kind: "insert_text",
    before: { changedText: "" },
    after: { changedText: "proposal" },
    schemaVersion: 1,
  };
  const saved = suggestionFixture({
    id: "pending-shared-card",
    revision: 1,
    threadId: "thread-pending-shared-card",
    authorEmail: "reviewer@example.test",
    actorKind: "human",
    createdAt: "2026-09-06T12:01:00.000Z",
    status: "pending",
    operations: [operation],
  });
  const draft: DraftSuggestion = {
    durability: "draft",
    id: "draft-shared-card",
    threadId: "draft-shared-card",
    authorEmail: "reviewer@example.test",
    createdAt: "2026-09-06T12:02:00.000Z",
    operations: [operation],
    anchor: { from: 0, to: 8, prefix: "", suffix: "" },
  };
  const container = document.createElement("div");
  const root = createRoot(container);
  function Harness({ active = false }: { active?: boolean }) {
    const replyDrafts = useCommentReplyDrafts("document-comments");
    return (
      <CommentsSidebar
        replyDrafts={replyDrafts}
        documentId="document-comments"
        threads={[thread]}
        suggestions={[saved]}
        draftSuggestions={[draft]}
        activeThreadId={active ? thread.threadId : null}
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness />));
    const cards = [thread.threadId, saved.threadId, draft.threadId].map(
      (threadId) => container.querySelector(`[data-thread-card="${threadId}"]`),
    );
    expect(cards.every(Boolean)).toBe(true);
    expect(new Set(cards.map((card) => card?.className)).size).toBe(1);
    expect(cards[0]?.className).toContain("hover:-translate-x-2");
    expect(cards[0]?.className).toContain("hover:shadow-comment-emphasis");
    expect(cards[0]?.className).toContain("focus-within:-translate-x-2");
    expect(cards[0]?.className).toContain("motion-reduce:hover:translate-x-0");

    await act(async () => root.render(<Harness active />));
    expect(
      container.querySelector(`[data-thread-card="${thread.threadId}"]`)
        ?.className,
    ).toContain("ring-foreground/15");
  } finally {
    await act(async () => root.unmount());
  }
});

it("keeps replies and mentions across composer remounts and isolates documents and threads", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  let drafts!: ReturnType<typeof useCommentReplyDrafts>;
  function Owner({
    documentId,
    threadId,
    open,
  }: {
    documentId: string;
    threadId: string;
    open: boolean;
  }) {
    drafts = useCommentReplyDrafts(documentId);
    return open ? (
      <textarea readOnly value={drafts.get(threadId).text} />
    ) : null;
  }
  const show = async (documentId: string, threadId: string, open = true) => {
    await act(async () => {
      root.render(
        <Owner documentId={documentId} threadId={threadId} open={open} />,
      );
    });
  };
  try {
    await show("document-one", "ordinary-thread");
    await act(async () => {
      drafts.setText("ordinary-thread", "Unsent @Example reply");
      drafts.setMentions("ordinary-thread", [
        { email: "example@example.test", name: "Example" },
      ]);
      drafts.setText("suggestion-thread", "Unsent suggestion reply");
    });
    await show("document-one", "ordinary-thread", false);
    await show("document-one", "ordinary-thread");
    expect(container.querySelector("textarea")?.value).toBe(
      "Unsent @Example reply",
    );
    expect(drafts.get("ordinary-thread").mentions).toEqual([
      { email: "example@example.test", name: "Example" },
    ]);
    await show("document-one", "suggestion-thread");
    expect(container.querySelector("textarea")?.value).toBe(
      "Unsent suggestion reply",
    );
    await show("document-two", "ordinary-thread");
    expect(container.querySelector("textarea")?.value).toBe("");
    await show("document-one", "ordinary-thread");
    expect(container.querySelector("textarea")?.value).toBe(
      "Unsent @Example reply",
    );
    await act(async () => {
      drafts.clear("ordinary-thread");
    });
    expect(drafts.get("ordinary-thread")).toMatchObject({
      text: "",
      mentions: [],
    });
    expect(drafts.get("suggestion-thread").text).toBe(
      "Unsent suggestion reply",
    );
  } finally {
    await act(async () => root.unmount());
  }
});

it("renders an existing saved proposal and a live draft in the rail and Pending history", async () => {
  const saved = suggestionFixture({
    id: "saved-publish",
    revision: 1,
    threadId: "thread-saved-publish",
    authorEmail: "reviewer@example.test",
    actorKind: "human",
    createdAt: "2026-09-06T12:00:00.000Z",
    status: "pending",
    operations: [
      {
        ordinal: 0,
        kind: "delete_text",
        before: { changedText: "publish" },
        after: { changedText: "" },
        schemaVersion: 1,
      },
    ],
  });
  const draft: DraftSuggestion = {
    durability: "draft",
    id: "draft-session-0",
    threadId: "draft-session-0",
    authorEmail: "reviewer@example.test",
    createdAt: "2026-09-06T12:01:00.000Z",
    operations: [
      {
        ordinal: 0,
        kind: "insert_text",
        before: { changedText: "" },
        after: { changedText: "eded" },
        schemaVersion: 1,
      },
    ],
    anchor: { from: 10, to: 14, prefix: "", suffix: "" },
  };
  const container = document.createElement("div");
  const root = createRoot(container);
  function Harness({ presentation }: { presentation: "inline" | "history" }) {
    const replyDrafts = useCommentReplyDrafts("document-one");
    return (
      <CommentsSidebar
        replyDrafts={replyDrafts}
        documentId="document-one"
        suggestions={[saved]}
        draftSuggestions={[draft]}
        activeSuggestionId={draft.id}
        presentation={presentation}
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness presentation="inline" />));
    expect(container.textContent).toContain("publish");
    expect(container.textContent).toContain("eded");
    expect(container.textContent).toContain("editor.toolbar.suggesting");
    expect(container.textContent).not.toContain("comments.empty");

    await act(async () => root.render(<Harness presentation="history" />));
    const pendingFilter = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "comments.pending",
    );
    await act(async () => pendingFilter?.click());
    expect(container.textContent).toContain("publish");
    expect(container.textContent).toContain("eded");
    expect(container.textContent).not.toContain("comments.noFilteredComments");
  } finally {
    await act(async () => root.unmount());
  }
});

it("materializes a draft Reply from history and focuses the durable thread composer", async () => {
  const draft: DraftSuggestion = {
    durability: "draft",
    id: "draft-reply",
    threadId: "draft-reply",
    authorEmail: "reviewer@example.test",
    createdAt: "2026-09-06T12:01:00.000Z",
    operations: [
      {
        ordinal: 0,
        kind: "insert_text",
        before: { changedText: "" },
        after: { changedText: "reply change" },
        schemaVersion: 1,
      },
    ],
    anchor: { from: 0, to: 12, prefix: "", suffix: "" },
  };
  const materialized = suggestionFixture({
    id: "materialized-reply",
    revision: 1,
    threadId: "thread-materialized-reply",
    authorEmail: "reviewer@example.test",
    actorKind: "human",
    createdAt: "2026-09-06T12:01:00.000Z",
    status: "pending",
    operations: draft.operations,
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  function Harness() {
    const replyDrafts = useCommentReplyDrafts("document-reply");
    const [saved, setSaved] = useState<ResourceSuggestion[]>([]);
    const [drafts, setDrafts] = useState([draft]);
    const [activeId, setActiveId] = useState<string | null>(null);
    return (
      <CommentsSidebar
        replyDrafts={replyDrafts}
        documentId="document-reply"
        suggestions={saved}
        draftSuggestions={drafts}
        activeSuggestionId={activeId}
        onActivateSuggestion={setActiveId}
        onMaterializeDraft={async () => {
          setSaved([materialized]);
          setDrafts([]);
          return materialized;
        }}
        presentation="history"
        canComment
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness />));
    const reply = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "comments.reply",
    );
    await act(async () => {
      reply?.click();
      await Promise.resolve();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 70));
    });
    const composer = container.querySelector<HTMLElement>(
      '.ProseMirror[aria-label="comments.reply"]',
    );
    expect(composer).not.toBeNull();
    expect(document.activeElement).toBe(composer);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("opens an unanchored history thread so its recovery actions remain reachable", async () => {
  const thread = {
    threadId: "stale-anchor-thread",
    quotedText: "Text changed by the partial operation",
    prefix: null,
    suffix: null,
    startOffset: null,
    resolved: false,
    comments: [
      {
        id: "stale-anchor-root",
        document_id: "document-recovery",
        thread_id: "stale-anchor-thread",
        parent_id: null,
        content: "Recover the unfinished operation",
        quoted_text: "Text changed by the partial operation",
        anchor_prefix: null,
        anchor_suffix: null,
        anchor_start_offset: null,
        mentions: [],
        author_email: "reviewer@example.test",
        author_name: "Reviewer",
        resolved: 0,
        created_at: "2026-09-17T12:00:00.000Z",
        updated_at: "2026-09-17T12:00:00.000Z",
        notion_comment_id: null,
      },
    ],
  };
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  function Harness() {
    const replyDrafts = useCommentReplyDrafts("document-recovery");
    return (
      <CommentsSidebar
        documentId="document-recovery"
        replyDrafts={replyDrafts}
        threads={[thread]}
        presentation="history"
        canComment
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness />));
    // The feed shows the anchored text and an inline Reply action.
    expect(container.querySelector("[data-comment-quote]")?.textContent).toBe(
      "Text changed by the partial operation",
    );
    const reply = container.querySelector<HTMLButtonElement>(
      "[data-comment-reply-action]",
    );
    await act(async () => reply?.click());
    expect(
      container.querySelector<HTMLElement>(
        '.ProseMirror[aria-label="comments.reply"]',
      ),
    ).not.toBeNull();
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("keeps decided suggestion history readable and replies only to pending threads", async () => {
  replyMutateAsync.mockClear();
  const operation = {
    ordinal: 0,
    kind: "replace_text",
    before: { changedText: "original" },
    after: { changedText: "proposal" },
    schemaVersion: 1,
  };
  const suggestions = (["accepted", "rejected", "pending"] as const).map(
    (status) =>
      suggestionFixture({
        id: `${status}-suggestion`,
        revision: 1,
        threadId: `thread-${status}-suggestion`,
        authorEmail: "reviewer@example.test",
        actorKind: "human",
        createdAt: "2026-09-06T12:00:00.000Z",
        status,
        operations: [operation],
      }),
  );
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  let drafts!: ReturnType<typeof useCommentReplyDrafts>;
  function Harness() {
    drafts = useCommentReplyDrafts("document-lifecycle");
    return (
      <CommentsSidebar
        replyDrafts={drafts}
        documentId="document-lifecycle"
        suggestions={suggestions}
        presentation="history"
        canComment
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness />));
    await act(async () => drafts.setHistoryFilters({ status: "all" }));
    expect(container.textContent).toContain(
      "existing reply accepted-suggestion",
    );
    expect(
      container.querySelector('[data-mention-kinds="agent,person"]'),
    ).toBeTruthy();
    expect(container.textContent).toContain(
      "existing reply rejected-suggestion",
    );
    expect(container.textContent).toContain("comments.accepted");
    expect(container.textContent).toContain("comments.rejected");
    expect(container.textContent).toContain(
      "Replace “original” with “proposal”",
    );
    expect(
      [...container.querySelectorAll("button")].filter(
        (button) => button.textContent === "comments.suggestionDetails",
      ),
    ).toHaveLength(0);
    const replyButtons = [...container.querySelectorAll("button")].filter(
      (button) => button.textContent === "comments.reply",
    );
    expect(replyButtons).toHaveLength(1);

    await act(async () => replyButtons[0]?.click());
    await act(async () => {
      drafts.setText("thread-pending-suggestion", "Pending reply");
    });
    const submit = () =>
      container.querySelector<HTMLButtonElement>(
        '[data-comment-reply-composer] button[aria-label="comments.submit"]',
      );
    expect(submit()?.disabled).toBe(false);
    await act(async () => {
      submit()?.click();
      submit()?.click();
    });
    expect(replyMutateAsync).toHaveBeenCalledTimes(1);
    expect(replyMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        commentId: "root-pending-suggestion",
        body: "Pending reply",
      }),
    );
    const firstOperationId = lastReply().request.clientOperationId;
    const timeout = Object.assign(new Error("Request timed out"), {
      timedOut: true,
    });
    await act(async () => {
      lastReply().reject(timeout);
    });
    expect(drafts.get("thread-pending-suggestion").text).toBe("Pending reply");
    expect(submit()?.disabled).toBe(false);
    await act(async () => submit()?.click());
    expect(replyMutateAsync).toHaveBeenCalledTimes(2);
    expect(lastReply().request.clientOperationId).toBe(firstOperationId);
    const refused = Object.assign(new Error("Too many requests"), {
      status: 429,
    });
    await act(async () => {
      lastReply().reject(refused);
    });
    expect(submit()?.disabled).toBe(false);
    await act(async () => submit()?.click());
    expect(replyMutateAsync).toHaveBeenCalledTimes(3);
    expect(lastReply().request.clientOperationId).toBe(firstOperationId);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("keeps a suggestion reply's key when its card remounts", async () => {
  replyMutateAsync.mockClear();
  const suggestions = [
    suggestionFixture({
      id: "pending-suggestion",
      revision: 1,
      threadId: "thread-pending-suggestion",
      authorEmail: "reviewer@example.test",
      actorKind: "human",
      createdAt: "2026-09-06T12:00:00.000Z",
      status: "pending",
      operations: [
        {
          ordinal: 0,
          kind: "replace_text",
          before: { changedText: "original" },
          after: { changedText: "proposal" },
          schemaVersion: 1,
        },
      ],
    }),
  ];
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  let drafts!: ReturnType<typeof useCommentReplyDrafts>;
  function Harness({ mount }: { mount: number }) {
    drafts = useCommentReplyDrafts("document-reply-remount");
    return (
      <CommentsSidebar
        key={mount}
        replyDrafts={drafts}
        documentId="document-reply-remount"
        suggestions={suggestions}
        presentation="history"
        canComment
        forceVisible
      />
    );
  }
  const button = (matches: (button: HTMLButtonElement) => boolean) =>
    [...container.querySelectorAll("button")].find(matches);
  const submitButton = () =>
    container.querySelector<HTMLButtonElement>(
      '[data-comment-reply-composer] button[aria-label="comments.submit"]',
    );
  const reply = () =>
    act(async () => {
      button((b) => b.textContent === "comments.reply")?.click();
    });
  const send = () =>
    act(async () => {
      submitButton()?.click();
    });
  try {
    await act(async () => root.render(<Harness mount={0} />));
    await reply();
    await act(async () => {
      drafts.setText("thread-pending-suggestion", "Pending reply");
    });
    await send();
    const key = lastReply().request.clientOperationId;
    await act(async () => {
      lastReply().reject(
        Object.assign(new Error("Request timed out"), { timedOut: true }),
      );
    });

    await act(async () => root.render(<Harness mount={1} />));
    if (!submitButton()) await reply();
    await send();
    expect(replyMutateAsync).toHaveBeenCalledTimes(2);
    expect(lastReply().request.clientOperationId).toBe(key);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("closes a saved suggestion reply's box in Discussion and hands focus to Reply", async () => {
  replyMutateAsync.mockClear();
  const suggestions = [
    suggestionFixture({
      id: "pending-suggestion",
      revision: 1,
      threadId: "thread-pending-suggestion",
      authorEmail: "reviewer@example.test",
      actorKind: "human",
      createdAt: "2026-09-06T12:00:00.000Z",
      status: "pending",
      operations: [
        {
          ordinal: 0,
          kind: "replace_text",
          before: { changedText: "original" },
          after: { changedText: "proposal" },
          schemaVersion: 1,
        },
      ],
    }),
  ];
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  let drafts: ReturnType<typeof useCommentReplyDrafts> | undefined;
  function Harness() {
    drafts = useCommentReplyDrafts("document-reply-saved");
    return (
      <CommentsSidebar
        replyDrafts={drafts}
        documentId="document-reply-saved"
        suggestions={suggestions}
        presentation="history"
        canComment
        forceVisible
      />
    );
  }
  const replyAction = () =>
    container.querySelector<HTMLButtonElement>("[data-comment-reply-action]");
  const box = () => container.querySelector("[data-comment-reply-composer]");
  try {
    await act(async () => root.render(<Harness />));
    await act(async () => replyAction()?.click());
    await act(async () => {
      drafts?.setText("thread-pending-suggestion", "Saved reply");
    });
    await act(async () => {
      box()
        ?.querySelector<HTMLButtonElement>(
          'button[aria-label="comments.submit"]',
        )
        ?.click();
    });
    expect(replyMutateAsync).toHaveBeenCalledTimes(1);
    expect(box()).not.toBeNull();

    await act(async () => {
      lastReply().resolve();
    });
    expect(box()).toBeNull();
    await act(
      () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
    );
    expect(document.activeElement).toBe(replyAction());
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("keeps whole person and agent tags in suggestion replies without sending private threads", async () => {
  replyMutateAsync.mockClear();
  const suggestions = [
    suggestionFixture({
      id: "pending-suggestion",
      revision: 1,
      threadId: "thread-pending-suggestion",
      authorEmail: "reviewer@example.test",
      actorKind: "human",
      createdAt: "2026-09-06T12:00:00.000Z",
      status: "pending",
      operations: [
        {
          ordinal: 0,
          kind: "replace_text",
          before: { changedText: "original" },
          after: { changedText: "proposal" },
          schemaVersion: 1,
        },
      ],
    }),
  ];
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  let drafts!: ReturnType<typeof useCommentReplyDrafts>;
  function Harness() {
    drafts = useCommentReplyDrafts("document-reply-mentions");
    return (
      <CommentsSidebar
        replyDrafts={drafts}
        documentId="document-reply-mentions"
        suggestions={suggestions}
        presentation="history"
        canComment
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness />));
    const replyButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "comments.reply",
    );
    await act(async () => replyButton?.click());
    await act(async () => {
      drafts.setText(
        "thread-pending-suggestion",
        "Ask @Samantha, not `@Sam`, and @Samantha again with @Codex",
      );
      drafts.setMentions("thread-pending-suggestion", [
        { email: "sam@example.test", name: "Sam" },
        { email: "samantha@example.test", name: "Samantha" },
        {
          kind: "agent",
          model: "codex",
          name: "Codex",
          engine: "t3-code",
          provider: "T3 Code",
          thread: "private",
        },
      ]);
    });
    const submit = container.querySelector<HTMLButtonElement>(
      '[data-comment-reply-composer] button[aria-label="comments.submit"]',
    );
    await act(async () => submit?.click());

    expect(replyMutateAsync).toHaveBeenCalledTimes(1);
    expect(lastReply().request.mentions).toEqual([
      { email: "samantha@example.test", label: "Samantha" },
      { id: "agent:codex:t3-code:T3 Code", label: "Codex" },
    ]);
    expect(JSON.stringify(lastReply().request)).not.toContain("private");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("labels an open comment whose quoted text is no longer in the page", async () => {
  const commentThread = (threadId: string, quotedText: string) => ({
    threadId,
    quotedText,
    prefix: null,
    suffix: null,
    startOffset: null,
    resolved: false,
    comments: [
      {
        id: `${threadId}-root`,
        document_id: "document-orphan",
        thread_id: threadId,
        parent_id: null,
        content: "Should this stay?",
        quoted_text: quotedText,
        anchor_prefix: null,
        anchor_suffix: null,
        anchor_start_offset: null,
        mentions: [],
        author_email: "reviewer@example.test",
        author_name: "Reviewer",
        resolved: 0,
        created_at: "2026-10-05T11:24:43.172Z",
        updated_at: "2026-10-05T11:24:43.172Z",
        notion_comment_id: null,
      },
    ],
  });
  // Minimized from a page where a comment quoted a suggested sentence that
  // was never saved, so the quote exists nowhere in the page.
  const orphan = commentThread(
    "orphan-thread",
    "Encoding our newfound knowledge into skills is how we keep raising the bar.",
  );
  const anchored = commentThread("anchored-thread", "Hand edits are gold");
  const scroll = document.createElement("div");
  scroll.innerHTML =
    '<div class="ProseMirror"><p>I have already promised Apoorva my next one.</p><h2>Hand edits are gold</h2></div>';
  document.body.append(scroll);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  function Harness() {
    const replyDrafts = useCommentReplyDrafts("document-orphan");
    return (
      <CommentsSidebar
        documentId="document-orphan"
        replyDrafts={replyDrafts}
        threads={[orphan, anchored]}
        scrollContainerRef={{ current: scroll }}
        surface="panel"
        canComment
        forceVisible
      />
    );
  }
  try {
    await act(async () => root.render(<Harness />));
    await act(
      () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
    );
    const labelFor = (threadId: string) =>
      container.querySelector(
        `[data-thread-card="${threadId}"] [data-comment-anchor-unavailable]`,
      );
    expect(labelFor("orphan-thread")?.textContent).toBe("comments.unanchored");
    expect(labelFor("anchored-thread")).toBeNull();
  } finally {
    await act(async () => root.unmount());
    container.remove();
    scroll.remove();
  }
});

it("does not label a thread before its new id is measured", async () => {
  const commentThread = (threadId: string) => ({
    threadId,
    quotedText: "Hand edits are gold",
    prefix: null,
    suffix: null,
    startOffset: null,
    resolved: false,
    comments: [
      {
        id: `${threadId}-root`,
        document_id: "document-renamed",
        thread_id: threadId,
        parent_id: null,
        content: "Make this specific",
        quoted_text: "Hand edits are gold",
        anchor_prefix: null,
        anchor_suffix: null,
        anchor_start_offset: null,
        mentions: [],
        author_email: "reviewer@example.test",
        author_name: "Reviewer",
        resolved: 0,
        created_at: "2026-10-05T11:24:43.172Z",
        updated_at: "2026-10-05T11:24:43.172Z",
        notion_comment_id: null,
      },
    ],
  });
  const scroll = document.createElement("div");
  scroll.innerHTML =
    '<div class="ProseMirror"><h2>Hand edits are gold</h2></div>';
  document.body.append(scroll);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  function Harness({ threadId }: { threadId: string }) {
    const replyDrafts = useCommentReplyDrafts("document-renamed");
    return (
      <CommentsSidebar
        documentId="document-renamed"
        replyDrafts={replyDrafts}
        threads={[commentThread(threadId)]}
        scrollContainerRef={{ current: scroll }}
        surface="panel"
        canComment
        forceVisible
      />
    );
  }
  const nextFrame = () =>
    act(
      () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
    );
  const labelFor = (threadId: string) =>
    container.querySelector(
      `[data-thread-card="${threadId}"] [data-comment-anchor-unavailable]`,
    );
  try {
    await act(async () => root.render(<Harness threadId="optimistic-1" />));
    await nextFrame();
    expect(labelFor("optimistic-1")).toBeNull();

    // The saved thread replaces its optimistic copy under a new id.
    act(() => root.render(<Harness threadId="saved-1" />));
    expect(container.querySelector('[data-thread-card="saved-1"]')).not.toBe(
      null,
    );
    expect(labelFor("saved-1")).toBeNull();

    await nextFrame();
    expect(labelFor("saved-1")).toBeNull();
  } finally {
    await act(async () => root.unmount());
    container.remove();
    scroll.remove();
  }
});
