// @vitest-environment happy-dom

import type { CommentImage } from "@shared/comment-images";
import { serializeStoredCommentMentions } from "@shared/comment-mentions";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Comment } from "@/hooks/use-comments";

import { CommentDraftProvider, useCommentDraft } from "./comment-drafts";
import { CommentEntry } from "./CommentEntry";

const { reconcile, mutateAsync, createRetry, deleteComment, toastError } =
  vi.hoisted(() => ({
    reconcile: vi.fn(),
    mutateAsync: vi.fn(),
    createRetry: vi.fn(),
    deleteComment: vi.fn(),
    toastError: vi.fn(),
  }));
vi.mock("sonner", () => ({ toast: { error: toastError } }));
vi.mock("@/hooks/use-comments", () => ({
  useCreateComment: () => ({
    reconcileAmbiguous: reconcile,
    mutateAsync: createRetry,
  }),
  useEditComment: () => ({ isPending: false, mutateAsync }),
  useDeleteComment: () => ({ isPending: false, mutateAsync: deleteComment }),
  useReactToComment: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  useAvatarUrl: () => null,
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
  useFormatters: () => ({ formatDate: () => "Sep 10" }),
}));
vi.mock("@agent-native/toolkit/app/review", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/toolkit/app/review")
  >()),
  CommentBody: ({ body }: { body: string }) => <>{body}</>,
}));
vi.mock("@/hooks/use-mention-members", () => ({
  useMentionMembers: () => ({ data: [] }),
}));
vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: ReactNode }) => <>{children}</>,
  DropdownMenuTrigger: ({ children }: { children: ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuContent: ({ children }: { children: ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuGroup: ({ children }: { children: ReactNode }) => <>{children}</>,
  DropdownMenuItem: ({
    children,
    onSelect,
  }: {
    children: ReactNode;
    onSelect: () => void;
  }) => <button onClick={onSelect}>{children}</button>,
  DropdownMenuSeparator: () => <hr />,
}));
vi.mock("@/components/ui/dialog", () => {
  const Part = ({ children }: { children?: ReactNode }) => <>{children}</>;
  return {
    Dialog: ({ open, children }: { open: boolean; children: ReactNode }) =>
      open ? <div role="alertdialog">{children}</div> : null,
    DialogClose: Part,
    DialogContent: Part,
    DialogDescription: Part,
    DialogFooter: Part,
    DialogHeader: Part,
    DialogTitle: Part,
  };
});
vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipContent: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("./CommentComposer", () => ({
  CommentComposer: ({
    value,
    onChange,
    onSubmit,
    onCancel,
    onEscape,
    confirmEscape,
    ariaLabel,
    submitLabel,
    images,
    onImagesChange,
  }: {
    value: string;
    onChange: (value: string) => void;
    onSubmit: () => void;
    onCancel?: () => void;
    onEscape?: () => void;
    confirmEscape?: string | false;
    ariaLabel: string;
    submitLabel?: string;
    images?: readonly CommentImage[];
    onImagesChange?: (images: CommentImage[]) => void;
  }) => (
    <>
      <textarea
        aria-label={ariaLabel}
        data-confirm-escape={String(confirmEscape ?? false)}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {submitLabel ? <button onClick={onSubmit}>{submitLabel}</button> : null}
      {onCancel ? <button onClick={onCancel}>comments.cancel</button> : null}
      {onEscape ? <button onClick={onEscape}>Escape</button> : null}
      {onImagesChange ? (
        <button onClick={() => onImagesChange(images?.slice(1) ?? [])}>
          Remove first image
        </button>
      ) : null}
    </>
  ),
}));

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const comment: Comment = {
  id: "comment-1",
  document_id: "doc-1",
  thread_id: "comment-1",
  parent_id: null,
  content: "Original comment",
  quoted_text: null,
  anchor_prefix: null,
  anchor_suffix: null,
  anchor_start_offset: null,
  mentions: [],
  author_email: "author@example.test",
  author_name: "Author",
  resolved: 0,
  created_at: "2026-09-10T12:00:00Z",
  updated_at: "2026-09-10T12:00:00Z",
  notion_comment_id: null,
};
let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let sourceDraft: ReturnType<typeof useCommentDraft>;
let editDraft: ReturnType<typeof useCommentDraft>;

function DraftProbe() {
  sourceDraft = useCommentDraft("pending");
  editDraft = useCommentDraft("edit:comment-1", {
    text: comment.content,
    mentions: [],
    aiDraft: null,
  });
  return null;
}
function Harness({
  visible = true,
  entry = comment,
  canDeleteThread,
  keepsAppliedAiChange,
}: {
  visible?: boolean;
  entry?: Comment;
  canDeleteThread?: boolean;
  keepsAppliedAiChange?: boolean;
}) {
  return (
    <CommentDraftProvider
      documentId="doc-1"
      currentUserEmail={comment.author_email}
    >
      <DraftProbe />
      {visible && (
        <CommentEntry
          comment={entry}
          documentId="doc-1"
          currentUserEmail={comment.author_email}
          canComment
          canDeleteThread={canDeleteThread}
          keepsAppliedAiChange={keepsAppliedAiChange}
        />
      )}
    </CommentDraftProvider>
  );
}
async function type(text: string) {
  const area = container.querySelector("textarea");
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value",
  )?.set;
  if (!area || !setValue) throw new Error("No edit box to type in");
  await act(async () => {
    setValue.call(area, text);
    area.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
function image(id: string): CommentImage {
  return {
    url: `/api/private-media/${id}`,
    name: `${id}.png`,
    contentType: "image/png",
  };
}
async function click(label: string) {
  const button = [...container.querySelectorAll("button")].find(
    (node) => node.textContent === label,
  );
  expect(button).toBeDefined();
  await act(async () => button!.click());
}
beforeEach(() => {
  vi.clearAllMocks();
  reconcile.mockResolvedValue("confirmed");
  createRetry.mockResolvedValue({ id: "saved-reply", threadId: "comment-1" });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

it("checks an uncertain reply before retrying with its original operation ID", async () => {
  reconcile.mockResolvedValue("unresolved");
  const entry: Comment = {
    ...comment,
    id: "optimistic-operation-1",
    parent_id: "comment-1",
    content: "Reply text",
    mutation: {
      operationId: "operation-1",
      kind: "create",
      status: "error",
      ambiguous: true,
    },
  };
  await act(async () => root.render(<Harness entry={entry} />));
  expect(container.textContent).not.toContain("comments.retry");
  await click("comments.checkSaved");
  expect(reconcile).toHaveBeenCalledWith("doc-1", "operation-1");
  await click("comments.retry");
  expect(createRetry).toHaveBeenCalledWith(
    expect.objectContaining({
      clientOperationId: "operation-1",
      documentId: "doc-1",
      threadId: "comment-1",
      parentId: "comment-1",
      content: "Reply text",
    }),
  );
});
it("retries an uncertain new thread on its Property or in its tab", async () => {
  reconcile.mockResolvedValue("unresolved");
  const uncertain = (id: string, extra: Partial<Comment>): Comment => ({
    ...comment,
    id: `optimistic-${id}`,
    thread_id: `optimistic-${id}`,
    mutation: {
      operationId: id,
      kind: "create",
      status: "error",
      ambiguous: true,
    },
    ...extra,
  });
  const cases: [Comment, Record<string, unknown>][] = [
    [
      uncertain("operation-property", {
        property_id: "status",
        property_database_id: "collection-2",
      }),
      {
        propertyId: "status",
        databaseId: "collection-2",
        fieldId: undefined,
        quotedText: undefined,
      },
    ],
    [
      uncertain("operation-tab", { field_id: "notes", quoted_text: "dolor" }),
      {
        fieldId: "notes",
        propertyId: undefined,
        databaseId: undefined,
        quotedText: "dolor",
      },
    ],
  ];
  for (const [entry, target] of cases) {
    createRetry.mockClear();
    await act(async () => root.render(<Harness entry={entry} />));
    await click("comments.checkSaved");
    await click("comments.retry");
    expect(createRetry).toHaveBeenCalledWith(
      expect.objectContaining({
        clientOperationId: entry.mutation!.operationId,
        threadId: undefined,
        parentId: undefined,
        ...target,
      }),
    );
  }
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  localStorage.clear();
});

it("saves an edit's mentions in text order when a person and an agent share a name", async () => {
  const agent = {
    kind: "agent" as const,
    model: "claude",
    name: "Claude",
  };
  const person = {
    kind: "person" as const,
    email: "claude@example.test",
    name: "Claude",
  };
  mutateAsync.mockResolvedValue(undefined);
  await act(async () =>
    root.render(
      <Harness
        entry={{
          ...comment,
          content: "@Claude asked @Claude",
          mentions: [agent, person],
        }}
      />,
    ),
  );
  await click("comments.edit");
  await click("comments.save");

  expect(mutateAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      content: "@Claude asked @Claude",
      mentions: serializeStoredCommentMentions([agent, person]),
    }),
    expect.anything(),
  );
});

it("keeps an edit draft when its row unmounts and reopens", async () => {
  await act(async () => root.render(<Harness />));
  await click("comments.edit");
  await act(async () => editDraft.setText("Unfinished revision"));
  expect(container.querySelector("textarea")?.value).toBe(
    "Unfinished revision",
  );
  await act(async () => root.render(<Harness visible={false} />));
  await act(async () => root.render(<Harness />));
  await click("comments.edit");
  expect(container.querySelector("textarea")?.value).toBe(
    "Unfinished revision",
  );
  await click("comments.cancel");
  await click("comments.edit");
  expect(container.querySelector("textarea")?.value).toBe(comment.content);
});

it("has Escape confirm only a changed edit, and restores the comment once it cancels", async () => {
  await act(async () => root.render(<Harness />));
  await click("comments.edit");
  const confirmEscape = () =>
    container.querySelector("textarea")?.dataset.confirmEscape;
  expect(confirmEscape()).toBe("false");
  await act(async () => editDraft.setText("Original comment, revised"));
  expect(confirmEscape()).toBe("edit");
  // The composer runs this once the dialog's Discard is chosen.
  await click("Escape");
  expect(container.querySelector("textarea")).toBeNull();
  await click("comments.edit");
  expect(container.querySelector("textarea")?.value).toBe(comment.content);
  expect(confirmEscape()).toBe("false");
});

it("leaves images another save added alone when an edit only changes the text", async () => {
  mutateAsync.mockResolvedValue(undefined);
  const first = { ...comment, attachments: [image("first")] };
  await act(async () => root.render(<Harness entry={first} />));
  await click("comments.edit");
  await type("Original comment, revised");
  await act(async () =>
    root.render(
      <Harness
        entry={{ ...first, attachments: [image("first"), image("second")] }}
      />,
    ),
  );
  await click("comments.save");

  expect(mutateAsync).toHaveBeenCalledTimes(1);
  const request = mutateAsync.mock.calls[0]?.[0];
  expect(request).toMatchObject({ content: "Original comment, revised" });
  expect(request).not.toHaveProperty("attachments");
});

it("sends the images an edit changed", async () => {
  mutateAsync.mockResolvedValue(undefined);
  await act(async () =>
    root.render(
      <Harness
        entry={{ ...comment, attachments: [image("first"), image("second")] }}
      />,
    ),
  );
  await click("comments.edit");
  await click("Remove first image");
  await click("comments.save");

  expect(mutateAsync).toHaveBeenCalledWith(
    expect.objectContaining({ attachments: [image("second")] }),
    expect.anything(),
  );
});

it("does not count a repeated mention's extra pills as an edit", async () => {
  const ana = {
    kind: "person" as const,
    email: "ana@example.test",
    name: "Ana",
  };
  await act(async () =>
    root.render(
      <Harness
        entry={{ ...comment, content: "@Ana asked @Ana", mentions: [ana] }}
      />,
    ),
  );
  await click("comments.edit");
  // The editor reports one mention per pill; the comment stores one per name.
  await act(async () => {
    editDraft.setText("@Ana asked @Ana");
    editDraft.setMentions([ana, ana]);
  });
  expect(container.querySelector("textarea")?.dataset.confirmEscape).toBe(
    "false",
  );
});

it.each([false, true])(
  "checks a submitted operation after remount without clearing newer text (%s)",
  async (newerDraft) => {
    const entry: Comment = {
      ...comment,
      mutation: {
        operationId: "operation-1",
        kind: "create",
        status: "error",
        ambiguous: true,
      },
    };
    await act(async () => root.render(<Harness entry={entry} />));
    await act(async () => sourceDraft.setText("Submitted comment"));
    sourceDraft.markSubmitted("operation-1");
    if (newerDraft)
      await act(async () => sourceDraft.setText("Newer unsent comment"));
    await act(async () =>
      root.render(<Harness visible={false} entry={entry} />),
    );
    await act(async () => root.render(<Harness entry={entry} />));
    await click("comments.checkSaved");
    expect(reconcile).toHaveBeenCalledWith("doc-1", "operation-1");
    expect(sourceDraft.draft.text).toBe(
      newerDraft ? "Newer unsent comment" : "",
    );
  },
);

it("keeps the submitted draft when checking remains unresolved", async () => {
  reconcile.mockResolvedValue("unresolved");
  const entry: Comment = {
    ...comment,
    mutation: {
      operationId: "operation-1",
      kind: "create",
      status: "error",
      ambiguous: true,
    },
  };
  await act(async () => root.render(<Harness entry={entry} />));
  await act(async () => sourceDraft.setText("Submitted comment"));
  sourceDraft.markSubmitted("operation-1");
  await click("comments.checkSaved");
  expect(sourceDraft.draft.text).toBe("Submitted comment");
  expect(container.querySelector('[role="alert"]')?.textContent).toBe(
    "comments.saveUnconfirmed",
  );
});

it("names the agent without a badge, says who it wrote for in its card, and keeps the time compact", async () => {
  await act(async () =>
    root.render(
      <Harness
        entry={{
          ...comment,
          author_name: "AI Agent",
          actorKind: "agent",
          submission_source: "agent",
          author_model: "gpt-5-6-sol",
        }}
      />,
    ),
  );

  expect(container.textContent).toContain("GPT");
  expect(container.querySelector("[data-comment-agent-badge]")).toBeNull();
  const time = container.querySelector("time");
  expect(time?.getAttribute("datetime")).toBe(comment.created_at);
  // The time truncates before a short author name does.
  expect(time?.className).toContain("truncate");
  expect(time?.className).toContain("whitespace-nowrap");

  const name = container.querySelector<HTMLElement>(
    "[data-comment-author-name]",
  );
  expect(name).not.toBeNull();
  await act(async () => name?.click());
  const onBehalf = document.querySelector("[data-comment-identity-on-behalf]");
  expect(onBehalf?.getAttribute("data-comment-identity-on-behalf")).toBe(
    "agent",
  );
  expect(onBehalf?.textContent).toContain("comments.aiAttribution");
  expect(onBehalf?.textContent).toContain("comments.aiSourceAgent");
});

it("keeps the Agent badge on a person's row their agent posted", async () => {
  await act(async () =>
    root.render(
      <Harness
        entry={{
          ...comment,
          submission_source: "mcp",
          author_client: "claude-code",
        }}
      />,
    ),
  );

  expect(
    container.querySelector("[data-comment-author-name]")?.textContent,
  ).toContain(comment.author_name ?? "");
  expect(container.querySelector("[data-comment-agent-badge]")).not.toBeNull();
});

it("gives a comment another app's agent wrote the agent's card", async () => {
  await act(async () =>
    root.render(
      <Harness
        entry={{
          ...comment,
          author_name: "AI Agent",
          actorKind: "agent",
          submission_source: "a2a",
          author_model: "gpt-5-6-sol",
        }}
      />,
    ),
  );
  const name = container.querySelector<HTMLElement>(
    "[data-comment-author-name]",
  )!;
  await act(async () => name.click());

  expect(name.textContent).toContain("GPT");
  expect(
    document
      .querySelector("[data-comment-identity-card]")
      ?.getAttribute("data-comment-identity-card"),
  ).toBe("agent");
});

it("lets a long author shrink while keeping thread actions inline after the menu", async () => {
  const author = "A reviewer with a long display name";
  await act(async () =>
    root.render(
      <CommentDraftProvider
        documentId="doc-1"
        currentUserEmail={comment.author_email}
      >
        <CommentEntry
          comment={{ ...comment, author_name: author }}
          documentId="doc-1"
          currentUserEmail={comment.author_email}
          canComment
          headerActions={<button data-testid="resolve">resolve</button>}
        />
      </CommentDraftProvider>,
    ),
  );

  const actions = container.querySelector("[data-comment-row-actions]");
  const name = [...container.querySelectorAll("span")].find(
    (node) => node.textContent === author,
  );
  expect(name?.className).toContain("min-w-0");
  expect(name?.className).toContain("truncate");
  expect(name?.className).not.toContain("shrink-0");
  expect(actions?.className).toContain("shrink-0");
  const buttons = [...(actions?.querySelectorAll("button") ?? [])];
  expect(buttons[buttons.length - 1]?.dataset.testid).toBe("resolve");
  expect(
    actions?.querySelector(
      "[data-comment-quiet-actions] > [data-comment-add-reaction]",
    ),
  ).not.toBeNull();
  expect(
    buttons.some(
      (button) =>
        button.getAttribute("aria-label") === "comments.commentActions",
    ),
  ).toBe(true);
});

it("keeps the exact AI conversation link in the comment overflow", async () => {
  const onOpenAiConversation = vi.fn();
  await act(async () =>
    root.render(
      <CommentDraftProvider
        documentId="doc-1"
        currentUserEmail={comment.author_email}
      >
        <CommentEntry
          comment={comment}
          documentId="doc-1"
          currentUserEmail={comment.author_email}
          canComment
          onOpenAiConversation={onOpenAiConversation}
        />
      </CommentDraftProvider>,
    ),
  );

  await click("comments.aiOpenConversation");
  expect(onOpenAiConversation).toHaveBeenCalledOnce();
});

function hasButton(label: string) {
  return [...container.querySelectorAll("button")].some(
    (node) => node.textContent === label,
  );
}

it("deletes your own reply once you confirm", async () => {
  deleteComment.mockResolvedValue({ ok: true, deletedIds: ["reply-1"] });
  const reply: Comment = {
    ...comment,
    id: "reply-1",
    parent_id: "comment-1",
    content: "My reply",
  };
  await act(async () => root.render(<Harness entry={reply} />));

  await click("comments.deleteComment");
  expect(container.textContent).toContain("comments.deleteCommentQuestion");
  expect(deleteComment).not.toHaveBeenCalled();
  await click("comments.delete");
  expect(deleteComment).toHaveBeenCalledWith({
    id: "reply-1",
    documentId: "doc-1",
  });
  expect(container.querySelector("[role=alertdialog]")).toBeNull();
});

it("moves focus to what is left once a delete takes the row away", async () => {
  deleteComment.mockResolvedValue({ ok: true });
  const reply: Comment = {
    ...comment,
    id: "reply-1",
    parent_id: "comment-1",
    content: "My reply",
  };
  // The delete drops the row from the list; the cards stay, as in the
  // sidebar, and the deleted thread's card stands in for its neighbor.
  const renderCards = (entry: Comment, visible: boolean) =>
    act(async () =>
      root.render(
        <div data-comments-sidebar>
          <div data-thread-card="comment-1" tabIndex={0}>
            <Harness visible={visible} entry={entry} canDeleteThread />
          </div>
          <div data-thread-card="comment-2" tabIndex={0} />
        </div>,
      ),
    );
  // Confirming focuses the dialog's button, as a real click would.
  const confirm = async () => {
    [...container.querySelectorAll("button")]
      .find((node) => node.textContent === "comments.delete")
      ?.focus();
    await click("comments.delete");
  };
  const card = (id: string) =>
    container.querySelector(`[data-thread-card="${id}"]`);

  // A deleted reply leaves its thread, which takes focus.
  await renderCards(reply, true);
  await click("comments.deleteComment");
  await confirm();
  await renderCards(reply, false);
  expect(document.activeElement).toBe(card("comment-1"));

  // A deleted thread hands focus to the next thread.
  await renderCards(comment, true);
  await click("comments.deleteThread");
  await confirm();
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  await renderCards(comment, false);
  expect(document.activeElement).toBe(card("comment-2"));
  expect(
    focus.mock.calls[focus.mock.contexts.indexOf(card("comment-2"))]?.[0],
  ).toEqual({ preventScroll: true });
  focus.mockRestore();
});

it("says the AI's change stays in the page when its thread goes", async () => {
  await act(async () =>
    root.render(<Harness entry={comment} canDeleteThread />),
  );
  await click("comments.deleteThread");
  expect(container.textContent).toContain("comments.deleteThreadDescription");

  await act(async () =>
    root.render(
      <Harness entry={comment} canDeleteThread keepsAppliedAiChange />,
    ),
  );
  expect(container.textContent).toContain(
    "comments.deleteThreadAiChangeDescription",
  );
});

it("keeps the delete dialog open with the error when a delete fails", async () => {
  deleteComment.mockRejectedValue(
    Object.assign(new Error("Someone else replied"), {
      errorCode: "comment_thread_changed",
    }),
  );
  await act(async () =>
    root.render(<Harness entry={comment} canDeleteThread />),
  );

  await click("comments.deleteThread");
  expect(container.textContent).toContain("comments.deleteThreadQuestion");
  await click("comments.delete");
  expect(deleteComment).toHaveBeenCalledWith({
    id: "comment-1",
    documentId: "doc-1",
  });
  expect(container.querySelector("[role=alertdialog]")).not.toBeNull();
  // The reason in the reader's language, not the server's English.
  expect(toastError).toHaveBeenCalledWith("empty.genericError", {
    description: "comments.deleteRefusedReplied",
  });
});

it("offers Delete thread only when the thread can go, and never for a Notion comment or someone else's", async () => {
  await act(async () => root.render(<Harness entry={comment} />));
  expect(hasButton("comments.deleteThread")).toBe(false);
  expect(hasButton("comments.edit")).toBe(true);

  await act(async () =>
    root.render(<Harness entry={comment} canDeleteThread />),
  );
  expect(hasButton("comments.deleteThread")).toBe(true);

  await act(async () =>
    root.render(
      <Harness
        entry={{ ...comment, notion_comment_id: "notion-1" }}
        canDeleteThread
      />,
    ),
  );
  expect(hasButton("comments.deleteThread")).toBe(false);

  const othersReply: Comment = {
    ...comment,
    id: "reply-2",
    parent_id: "comment-1",
    author_email: "someone-else@example.test",
  };
  await act(async () => root.render(<Harness entry={othersReply} />));
  expect(hasButton("comments.deleteComment")).toBe(false);
});
