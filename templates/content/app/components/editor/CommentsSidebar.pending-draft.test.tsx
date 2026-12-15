// @vitest-environment happy-dom

import { readFileSync } from "node:fs";
import { URL as NodeURL } from "node:url";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, useState, type Dispatch, type SetStateAction } from "react";
import { createRoot as createReactRoot, type Root } from "react-dom/client";

import { TooltipProvider } from "@/components/ui/tooltip";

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
          <TooltipProvider>{children}</TooltipProvider>
        </CommentDraftProvider>
      </QueryClientProvider>,
    );
  return root;
}
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CommentThread } from "@/hooks/use-comments";

import {
  richEditor,
  richEditorValue,
  richSelectionDirection,
  selectedRichText,
  setRichEditorSelection,
  setRichEditorValue,
  typeRichEditorText,
} from "./comment-composer-test-utils";
import {
  CommentsSidebar,
  useCommentReplyDrafts,
  usePendingCommentDraft,
  type PendingCommentSelection,
} from "./CommentsSidebar";

const { createComment, notifyError, reconcile } = vi.hoisted(() => ({
  createComment: vi.fn(),
  notifyError: vi.fn(),
  reconcile: vi.fn(),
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
vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  useAvatarUrl: () => null,
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useFormatters: () => ({
    formatDate: (date: Date | string) => new Date(date).toISOString(),
  }),
  useT: () => (key: string) => key,
}));
vi.mock("@/hooks/use-comments", () => ({
  useEditComment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReactToComment: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateComment: () => ({
    reconcileAmbiguous: reconcile,
    mutateAsync: (payload: unknown) =>
      new Promise((resolve, reject) =>
        createComment(payload, { onSuccess: resolve, onError: reject }),
      ),
    isPending: false,
  }),
  useDeleteComment: () => ({ mutateAsync: vi.fn() }),
  useResolveComment: () => ({ mutate: vi.fn() }),
}));
vi.mock("@/hooks/use-mention-members", () => ({
  useMentionMembers: () => ({
    data: [{ email: "reviewer@example.test", name: "Reviewer" }],
  }),
}));
vi.mock("sonner", () => ({ toast: { error: notifyError } }));

type Pending = PendingCommentSelection;
const selected: Pending = {
  quotedText: "better",
  offsetTop: 80,
  anchor: {
    quotedText: "better",
    prefix: "A ",
    suffix: " paragraph.",
    startOffset: 2,
  },
  range: { from: 3, to: 9 },
};

describe("new comment responsive draft", () => {
  let container: HTMLDivElement;
  let root: Root;
  let start: (pending: Pending | null) => void;
  let owner!: ReturnType<typeof usePendingCommentDraft>;
  const completed = vi.fn();

  function Owner({
    width,
    documentId = "document-one",
    canComment = true,
  }: {
    width: number;
    documentId?: string;
    canComment?: boolean;
  }) {
    const {
      pendingComment,
      setPendingComment,
      changePendingComment,
      completePendingComment,
      prefillPendingComment,
    } = usePendingCommentDraft(documentId);
    owner = {
      pendingComment,
      setPendingComment,
      changePendingComment,
      completePendingComment,
      prefillPendingComment,
    };
    start = setPendingComment;
    const replyDrafts = useCommentReplyDrafts(documentId);
    const sidebar = (
      <CommentsSidebar
        documentId={documentId}
        replyDrafts={replyDrafts}
        pendingComment={pendingComment}
        onPendingChange={changePendingComment}
        canComment={canComment}
        compact={width < 800}
        alignToAnchors={width >= 800}
        forceVisible
        onPendingDone={(id, threadId) => {
          if (completePendingComment(id)) completed(threadId);
        }}
      />
    );
    return (
      <>
        <button data-outside>Outside</button>
        <div data-page-editor contentEditable tabIndex={-1} />
        {width < 800 ? (
          <section key="anchored">{sidebar}</section>
        ) : (
          <aside key="rail">{sidebar}</aside>
        )}
      </>
    );
  }

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    createComment.mockReset();
    completed.mockReset();
    notifyError.mockReset();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });
  const settle = async () =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 75));
    });
  const input = () => richEditor(container)!;
  const show = async (width: number, documentId = "document-one") => {
    await act(async () =>
      root.render(<Owner width={width} documentId={documentId} />),
    );
    await settle();
  };
  const open = async (pending = selected) => {
    await act(async () => start(pending));
    await settle();
  };
  const type = async (value: string) => {
    await setRichEditorValue(input(), value);
    expect(richEditorValue(input())).toBe(value);
  };
  const press = async (key: string) =>
    act(async () => {
      input().dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true }),
      );
    });
  const addMention = async () => {
    await type("Mobile");
    await typeRichEditorText(input(), " @Rev");
    await press("Enter");
    await settle();
    expect(richEditorValue(input())).toBe("Mobile @Reviewer ");
  };
  const submit = async () => {
    const button = [...container.querySelectorAll("button")].find(
      (node) => node.getAttribute("aria-label") === "comments.submit",
    )!;
    await act(async () => button.click());
  };

  it("keeps real typed text, mention payload and selected anchor across mobile/compact/desktop/mobile", async () => {
    await show(390);
    await open();
    await addMention();
    await typeRichEditorText(input(), "baseline comment");
    const reviewerChip = () =>
      input().querySelector('[data-mention-ref-id="reviewer@example.test"]');
    for (const width of [768, 1280, 390]) {
      await show(width);
      expect(richEditorValue(input())).toBe(
        "Mobile @Reviewer baseline comment",
      );
      expect(reviewerChip()).not.toBeNull();
    }
    expect(owner.pendingComment).toMatchObject({
      quotedText: selected.quotedText,
      anchor: selected.anchor,
      range: selected.range,
    });
    await submit();
    expect(createComment).toHaveBeenCalledTimes(1);
    expect(createComment.mock.calls[0]![0]).toMatchObject({
      documentId: "document-one",
      content: "Mobile @Reviewer baseline comment",
      quotedText: "better",
      anchorPrefix: "A ",
      anchorSuffix: " paragraph.",
      anchorStartOffset: 2,
      mentions: JSON.stringify([
        { kind: "person", email: "reviewer@example.test", name: "Reviewer" },
      ]),
    });
  });

  it("restores a focused backward selection so resumed typing replaces the intended text", async () => {
    await show(390);
    await open();
    await type("Mobile baseline comment");
    await setRichEditorSelection(input(), 7, 15, "backward");
    await show(1280);
    expect(document.activeElement).toBe(input());
    expect(selectedRichText(input())).toBe("baseline");
    expect(richSelectionDirection(input())).toBe("backward");
    await type(
      richEditorValue(input()).slice(0, 7) +
        "updated" +
        richEditorValue(input()).slice(15),
    );
    expect(richEditorValue(input())).toBe("Mobile updated comment");
  });

  it("does not steal deliberately moved focus on a responsive remount", async () => {
    await show(390);
    await open();
    await type("Keep this draft");
    const outside =
      container.querySelector<HTMLButtonElement>("[data-outside]")!;
    input().dispatchEvent(
      new FocusEvent("blur", { bubbles: true, relatedTarget: outside }),
    );
    outside.focus();
    await show(1280);
    expect(document.activeElement).toBe(outside);
    expect(richEditorValue(input())).toBe("Keep this draft");
  });

  it.each([390, 1280])(
    "takes focus from the page that opened a new comment at %ipx",
    async (width) => {
      await show(width);
      // The selection toolbar and Mod+Shift+M leave focus in the page.
      const page = container.querySelector<HTMLElement>("[data-page-editor]")!;
      page.focus();
      expect(document.activeElement).toBe(page);
      await open();
      expect(document.activeElement).toBe(input());
    },
  );

  it("lets focus moved away right after opening stay put", async () => {
    await show(1280);
    vi.useFakeTimers({
      toFake: [
        "setTimeout",
        "clearTimeout",
        "requestAnimationFrame",
        "cancelAnimationFrame",
      ],
    });
    try {
      await act(async () => start(selected));
      const outside =
        container.querySelector<HTMLButtonElement>("[data-outside]");
      if (!outside) throw new Error("Outside focus target was not rendered");
      outside.focus();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(50);
        vi.advanceTimersToNextFrame();
      });
      expect(document.activeElement).toBe(outside);
    } finally {
      vi.useRealTimers();
    }
  });

  it("retains a failed submission, clears success and explicitly starts a fresh selection", async () => {
    await show(390);
    await open();
    await type("Retry this comment");
    await submit();
    await act(async () =>
      createComment.mock.calls[0]![1].onError(new Error("offline")),
    );
    expect(richEditorValue(input())).toBe("Retry this comment");
    expect(completed).not.toHaveBeenCalled();
    await submit();
    await act(async () =>
      createComment.mock.calls[1]![1].onSuccess({ threadId: "created-thread" }),
    );
    expect(richEditor(container)).toBeNull();
    expect(completed).toHaveBeenCalledWith("created-thread");
    await open({
      ...selected,
      quotedText: "other",
      range: { from: 20, to: 25 },
    });
    expect(richEditorValue(input())).toBe("");
    await type("Cancel this comment");
    await act(async () =>
      [...container.querySelectorAll("button")]
        .find((node) => node.textContent === "comments.cancel")!
        .click(),
    );
    expect(richEditor(container)).toBeNull();
    await open();
    expect(richEditorValue(input())).toBe("");
  });

  it("cancels an empty new comment on Escape, and asks before discarding typed text", async () => {
    const confirmation = () =>
      document.querySelector<HTMLElement>('[role="alertdialog"]');
    await show(1280);
    await open();
    await press("Escape");
    await settle();
    expect(confirmation()).toBeNull();
    expect(richEditor(container)).toBeNull();
    expect(completed).toHaveBeenCalledTimes(1);

    await open();
    await type("Unsent thought");
    await press("Escape");
    await settle();
    expect(confirmation()?.textContent).toContain(
      "comments.discardCommentQuestion",
    );
    expect(richEditorValue(input())).toBe("Unsent thought");
    const discard = [...confirmation()!.querySelectorAll("button")].find(
      (button) => button.textContent === "comments.discard",
    )!;
    expect(document.activeElement).toBe(discard);
    await act(async () => discard.click());
    await settle();
    expect(confirmation()).toBeNull();
    expect(richEditor(container)).toBeNull();
    expect(completed).toHaveBeenCalledTimes(2);
    await open();
    expect(richEditorValue(input())).toBe("");
  });

  it("keeps a written new comment open when another thread opens, and closes an empty one", async () => {
    await show(1280);
    await open();
    await act(async () => owner.setPendingComment(null, { keepWritten: true }));
    await settle();
    expect(owner.pendingComment).toBeNull();
    expect(richEditor(container)).toBeNull();

    await open();
    await type("Half a thought");
    await act(async () => owner.setPendingComment(null, { keepWritten: true }));
    await settle();
    expect(owner.pendingComment).not.toBeNull();
    expect(richEditorValue(input())).toBe("Half a thought");
    // Closing it on purpose still works.
    await act(async () => owner.setPendingComment(null));
    await settle();
    expect(owner.pendingComment).toBeNull();
  });

  it("isolates document drafts and does not preserve text when a new selection replaces one", async () => {
    await show(390);
    await open();
    await addMention();
    await open({ ...selected, quotedText: "replacement" });
    expect(richEditorValue(input())).toBe("");
    await type("Other selection draft");
    await show(390, "document-two");
    expect(richEditor(container)).toBeNull();
    await open();
    expect(richEditorValue(input())).toBe("");
    await type("Document two draft");
    await submit();
    expect(createComment.mock.calls[0]![0]).toMatchObject({
      documentId: "document-two",
      content: "Document two draft",
      mentions: undefined,
    });
  });

  it.each(["success", "failure"] as const)(
    "does not let an older %s dismiss a new selection",
    async (outcome) => {
      await show(390);
      await open();
      await type("Old comment");
      await submit();
      const oldSubmission = createComment.mock.calls[0]![1];
      await open({
        ...selected,
        quotedText: "new selection",
        range: { from: 30, to: 43 },
      });
      await type("New comment");
      await act(async () =>
        outcome === "success"
          ? oldSubmission.onSuccess({ threadId: "old-thread" })
          : oldSubmission.onError(new Error("late error")),
      );
      expect(richEditorValue(input())).toBe("New comment");
      expect(completed).not.toHaveBeenCalled();
      expect(owner.pendingComment).toMatchObject({
        quotedText: "new selection",
        range: { from: 30, to: 43 },
      });
    },
  );

  it("does not complete a previous document's submission over the next document", async () => {
    await show(390);
    await open();
    await type("Old document comment");
    await submit();
    const oldSubmission = createComment.mock.calls[0]![1];
    await show(1280, "document-two");
    await open();
    await type("Current document comment");
    await act(async () =>
      oldSubmission.onSuccess({ threadId: "old-document-thread" }),
    );
    expect(richEditorValue(input())).toBe("Current document comment");
    expect(owner.pendingComment?.documentId).toBe("document-two");
    expect(completed).not.toHaveBeenCalled();
  });

  it("focuses a fresh draft once and does not submit after comment permission is revoked", async () => {
    await show(390);
    await open();
    expect(document.activeElement).toBe(input());
    await type("Permission changed");
    await act(async () =>
      root.render(<Owner width={390} canComment={false} />),
    );
    await submit();
    expect(createComment).not.toHaveBeenCalled();
    expect(richEditorValue(input())).toBe("Permission changed");
  });

  it("keeps an in-flight submission disabled through remount and retains it on failure", async () => {
    await show(390);
    await open();
    await type("Pending comment");
    await submit();
    await show(1280);
    expect(richEditorValue(input())).toBe("");
    expect(input().getAttribute("contenteditable") === "false").toBe(true);
    await submit();
    expect(createComment).toHaveBeenCalledTimes(1);
    await act(async () =>
      createComment.mock.calls[0]![1].onError(new Error("offline")),
    );
    expect(input().getAttribute("contenteditable") === "false").toBe(false);
    expect(richEditorValue(input())).toBe("Pending comment");
  });

  it("submits a root comment once when clicked twice before rendering", async () => {
    await show(390);
    await open();
    await type("One comment");
    const button = container.querySelector<HTMLButtonElement>(
      "[data-comment-composer] [data-comment-send]",
    )!;
    await act(async () => {
      button.click();
      button.click();
    });
    expect(createComment).toHaveBeenCalledTimes(1);
  });

  it("completes an optimistic root handoff after an unresolved save is retried", async () => {
    let setThreads!: Dispatch<SetStateAction<CommentThread[]>>;
    function HandoffOwner() {
      const [threads, updateThreads] = useState<CommentThread[]>([]);
      const pending = usePendingCommentDraft("document-one");
      const replyDrafts = useCommentReplyDrafts("document-one");
      setThreads = updateThreads;
      owner = pending;
      start = pending.setPendingComment;
      return (
        <CommentsSidebar
          documentId="document-one"
          replyDrafts={replyDrafts}
          threads={threads}
          pendingComment={pending.pendingComment}
          onPendingChange={pending.changePendingComment}
          onPendingDone={pending.completePendingComment}
          alignToAnchors={false}
          forceVisible
        />
      );
    }
    createComment.mockImplementationOnce((payload, _callbacks) => {
      const request = payload as {
        clientOperationId: string;
        content: string;
        documentId: string;
      };
      const id = `optimistic-${request.clientOperationId}`;
      setThreads([
        {
          threadId: id,
          quotedText: "better",
          prefix: null,
          suffix: null,
          startOffset: null,
          resolved: false,
          comments: [
            {
              id,
              document_id: request.documentId,
              thread_id: id,
              parent_id: null,
              content: request.content,
              quoted_text: "better",
              anchor_prefix: null,
              anchor_suffix: null,
              anchor_start_offset: null,
              mentions: [],
              author_email: "reviewer@example.test",
              author_name: "Reviewer",
              resolved: 0,
              created_at: "2026-09-22T12:00:00Z",
              updated_at: "2026-09-22T12:00:00Z",
              notion_comment_id: null,
              mutation: {
                operationId: request.clientOperationId,
                kind: "create",
                status: "pending",
              },
            },
          ],
        },
      ]);
    });
    await act(async () => root.render(<HandoffOwner />));
    await open();
    await type("Optimistic root comment");
    await submit();

    expect(
      container.querySelectorAll(
        '[data-thread-card], textarea[placeholder="comments.add"]',
      ),
    ).toHaveLength(1);
    expect(
      container.querySelector("[data-thread-card]")?.textContent,
    ).toContain("Optimistic root comment");

    await act(async () => {
      createComment.mock.calls[0]![1].onError(
        Object.assign(new Error("Request timed out"), { timedOut: true }),
      );
      setThreads((current) =>
        current.map((thread) => ({
          ...thread,
          comments: thread.comments.map((comment) => ({
            ...comment,
            mutation: comment.mutation && {
              ...comment.mutation,
              status: "error" as const,
              ambiguous: true,
            },
          })),
        })),
      );
    });
    reconcile.mockResolvedValueOnce("unresolved");
    await act(async () =>
      [...container.querySelectorAll("button")]
        .find((button) => button.textContent === "comments.checkSaved")!
        .click(),
    );
    expect(owner.pendingComment).not.toBeNull();
    await act(async () =>
      [...container.querySelectorAll("button")]
        .find((button) => button.textContent === "comments.retry")!
        .click(),
    );
    expect(createComment).toHaveBeenCalledTimes(2);
    expect(createComment.mock.calls[1]![0]).toMatchObject({
      clientOperationId: (
        createComment.mock.calls[0]![0] as {
          clientOperationId: string;
        }
      ).clientOperationId,
    });
    await act(async () =>
      createComment.mock.calls[1]![1].onSuccess({
        id: "saved-root",
        threadId: "saved-root",
      }),
    );
    expect(owner.pendingComment).toBeNull();
  });

  it("does not refocus or replace a native selection on text-only owner updates", async () => {
    await show(390);
    await open();
    await type("Keep the caret");
    await setRichEditorSelection(input(), 5, 8, "backward");
    const focus = vi.spyOn(input(), "focus");
    await act(async () =>
      owner.changePendingComment(owner.pendingComment!.id, () => ({
        mentions: [],
      })),
    );
    await settle();
    expect(focus).not.toHaveBeenCalled();
    expect(selectedRichText(input())).toBe("the");
    expect(richSelectionDirection(input())).toBe("backward");
  });

  it("does not steal focus moved after remount but before deferred restoration", async () => {
    await show(390);
    await open();
    await type("Keep this draft");
    vi.useFakeTimers({
      toFake: [
        "setTimeout",
        "clearTimeout",
        "requestAnimationFrame",
        "cancelAnimationFrame",
      ],
    });
    try {
      await act(async () => root.render(<Owner width={1280} />));
      const outside =
        container.querySelector<HTMLButtonElement>("[data-outside]");
      if (!outside) throw new Error("Outside focus target was not rendered");
      outside.focus();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(50);
        vi.advanceTimersToNextFrame();
      });
      expect(document.activeElement).toBe(outside);
    } finally {
      vi.useRealTimers();
    }
  });

  it("wires the production document owner through every responsive sidebar", () => {
    const source = readFileSync(
      new NodeURL("./DocumentEditor.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain("usePendingCommentDraft(documentId)");
    // The rail shows a new comment only while its Blocks field tab is open,
    // and Info only under the Property it's on. Beside a page with no
    // Properties on it, a new comment on one waits in Info.
    expect(source).toMatch(
      /pendingComment=\{\s*infoProperty\s*\? pendingComment\?\.property\?\.propertyId === infoProperty\s*\? pendingComment\s*: null\s*: presentation === "history" \|\| blockFieldComments\.pendingVisible\s*\? pagePendingComment\s*: null\s*\}/,
    );
    expect(source).toMatch(/const propertiesOnPage =\s*host === "preview" &&/);
    expect(source).toMatch(
      /const pagePendingComment =\s*pendingComment\?\.property && !propertiesOnPage/,
    );
    // Comment on a Property goes back to words written elsewhere, and only
    // the open Property's box holds the selected thread and its reply.
    expect(source).toMatch(
      /const start = infoPropertyCommentStart\(\s*hasPendingComment/,
    );
    expect(source).toMatch(
      /selectedThreadId=\{\s*infoProperty && infoPropertyId !== infoProperty\s*\? null\s*: selectedThreadId\s*\}/,
    );
    // Leaving Info closes an empty Property draft under any row, and a link
    // to comment on a Property starts it in Info off the peek.
    expect(source).toContain(
      "if (infoPendingComment) setPendingComment(null, { keepWritten: true });",
    );
    expect(source).toContain(
      "if (property && canComment) startLinkedPropertyComment(property);",
    );
    // Starting a Comment on the text, a block or a Clip brings back one
    // waiting under a Property in Info, and a suggested edit leaves it:
    // selected, started as a suggestion draft, or opened from a link. Only
    // moving to another Page clears it.
    expect(
      source.match(/if \(returnToHeldPropertyComment\(\)\) return;/g),
    ).toHaveLength(4);
    // Not one under a Property deleted meanwhile, which nothing can show.
    expect(source).toMatch(
      /const heldPropertyCommentId =\s*pendingHeld && !propertiesOnPage/,
    );
    expect(source).toContain(
      "{ propertyId: pendingPropertyId, written: pendingHeld }",
    );
    expect(
      source.match(
        /setPendingComment\(null, \{ keepWritten: holdsPropertyComment \}\);/g,
      ),
    ).toHaveLength(3);
    expect(source.match(/setPendingComment\(null\);/g)).toHaveLength(1);
    expect(source).toContain("onPendingChange={changePendingComment}");
    expect(source).toContain("if (!completePendingComment(id)) return;");
    // Opening a thread keeps a new comment someone has written.
    expect(source).toContain("setPendingComment(null, { keepWritten: true });");
    expect(source).not.toMatch(
      /\[pendingComment,\s*setPendingComment\]\s*=\s*useState/,
    );
  });
});
