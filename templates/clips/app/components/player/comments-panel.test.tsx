// @vitest-environment happy-dom

import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import React, { act } from "react";
import { createPortal } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import {
  useCommentAccessRefresh,
  useCommentAccessToken,
} from "../../hooks/use-comment-access-refresh";
import {
  boxSendButton,
  boxText,
  type CommentBoxElement,
  findCommentBox,
  mentionInBox,
  pressInBox,
  replaceBoxText,
  sendButton,
  setBoxText,
  typeInBox,
} from "./comment-box-test-helpers";
import {
  type Comment,
  commentIdsDeletedWith,
  CommentsPanel,
  relativeTime,
} from "./comments-panel";
import {
  type PlaybackComment,
  PlaybackCommentOverlay,
} from "./playback-comment-overlay";
import { TimestampedCommentBar } from "./timestamped-comment-button";

type MockedMutationOptions = {
  headers?: Record<string, string> | (() => Record<string, string> | undefined);
  onMutate?: (vars: Record<string, unknown>) => unknown;
};

const actionMocks = vi.hoisted(() => ({
  addComment: vi.fn(),
  updateComment: vi.fn(),
  deleteComment: vi.fn(),
  otherMutation: vi.fn(),
  mutationOptions: new Map<string, any>(),
  requests: vi.fn(),
  realMutations: false,
}));

vi.mock("@agent-native/core/client/uploads", () => ({
  uploadEditorImage: async (file: File) => ({
    src: "https://cdn.builder.io/api/v1/image/" + file.name,
    provider: "builder",
  }),
}));

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/client/hooks")>();
  return {
    cn: (...classes: Array<string | false | null | undefined>) =>
      classes.filter(Boolean).join(" "),
    useActionMutation: (name: string, options?: MockedMutationOptions) => {
      if (actionMocks.realMutations)
        return actual.useActionMutation(name, options);
      actionMocks.mutationOptions.set(name, options);
      return {
        mutate: (vars: Record<string, unknown>) => {
          const headers =
            typeof options?.headers === "function"
              ? options.headers()
              : options?.headers;
          actionMocks.requests(name, vars, headers);
          void options?.onMutate?.(vars);
          return (
            name === "add-comment"
              ? actionMocks.addComment
              : name === "update-comment"
                ? actionMocks.updateComment
                : name === "delete-comment"
                  ? actionMocks.deleteComment
                  : actionMocks.otherMutation
          )(vars);
        },
      };
    },
    useAvatarUrl: () => null,
  };
});

vi.mock("@agent-native/core/client/use-avatar", () => ({
  useAvatarUrl: () => null,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
  useFormatters: () => ({
    formatRelativeTime: (
      value: number,
      unit: Intl.RelativeTimeFormatUnit,
      options?: Intl.RelativeTimeFormatOptions,
    ) => {
      if (options?.numeric === "auto" && value === 0) return "now";
      const amount = Math.abs(value);
      return `${amount} ${unit}${amount === 1 ? "" : "s"} ${value < 0 ? "ago" : "from now"}`;
    },
  }),
}));

vi.mock("../../hooks/use-mention-members", () => ({
  useMentionMembers: () => ({
    data: [{ email: "member@example.com", name: "Member" }],
  }),
}));

const rootComment: Comment & { authorEmail: string } = {
  id: "comment-1",
  threadId: "thread-1",
  parentId: null,
  authorEmail: "author@example.com",
  authorName: "Author",
  content:
    "Please take a look at https://example.com/docs?item=1 and www.example.org/help.",
  videoTimestampMs: 12_000,
  emojiReactionsJson: "{}",
  resolved: false,
  createdAt: "2026-07-10T12:00:00.000Z",
  updatedAt: "2026-07-10T12:00:00.000Z",
};

class MockResizeObserver implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

// oracle-change: the textarea auto-resize to 40vh, its resize observer and its classes are gone; the kit comment box sizes itself
async function mentionMember(composer: CommentBoxElement, text: string) {
  replaceBoxText(composer, `${text} `);
  await mentionInBox(composer, "", "Member");
  expect(boxText(composer)).toBe(`${text} @Member`);
}

describe("comment timestamps", () => {
  const now = Date.parse("2026-09-04T12:00:00.000Z");
  const formatRelativeTime = (
    value: number,
    unit: Intl.RelativeTimeFormatUnit,
  ) => {
    const amount = Math.abs(value);
    return `${amount} ${unit}${amount === 1 ? "" : "s"} ago`;
  };

  it.each([
    [45 * 60 * 1000, "45 minutes ago"],
    [18 * 60 * 60 * 1000, "18 hours ago"],
    [3 * 24 * 60 * 60 * 1000, "3 days ago"],
    [2 * 30 * 24 * 60 * 60 * 1000, "2 months ago"],
    [365 * 24 * 60 * 60 * 1000, "1 year ago"],
  ])(
    "uses full relative units for an elapsed timestamp",
    (elapsed, expected) => {
      const createdAt = new Date(now - elapsed).toISOString();
      expect(relativeTime(createdAt, formatRelativeTime, now)).toBe(expected);
    },
  );

  it("uses a localized near-now value for a just-created comment", () => {
    const formatter = vi.fn(
      (
        _value: number,
        _unit: Intl.RelativeTimeFormatUnit,
        options?: Intl.RelativeTimeFormatOptions,
      ) => (options?.numeric === "auto" ? "now" : "unexpected"),
    );
    expect(
      relativeTime(new Date(now - 30_000).toISOString(), formatter, now),
    ).toBe("now");
    expect(formatter).toHaveBeenCalledWith(0, "second", { numeric: "auto" });
  });

  it("does not round into the next unit before its boundary", () => {
    expect(
      relativeTime(
        new Date(now - 59.9 * 60_000).toISOString(),
        formatRelativeTime,
        now,
      ),
    ).toBe("59 minutes ago");
    expect(
      relativeTime(
        new Date(now - 23.9 * 3_600_000).toISOString(),
        formatRelativeTime,
        now,
      ),
    ).toBe("23 hours ago");
  });

  it("returns an empty value for an invalid timestamp", () => {
    expect(relativeTime("not-a-date", formatRelativeTime, now)).toBe("");
  });
});

async function openMenu(trigger: HTMLButtonElement | null) {
  expect(trigger).not.toBeNull();
  await act(async () => {
    trigger?.focus();
    trigger?.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "ArrowDown",
        bubbles: true,
        cancelable: true,
      }),
    );
    await Promise.resolve();
  });
}

const fakeShareKey = ["public-recording", "fake-share"];

function fakeShare(commentAccessToken: string, comments: Comment[]) {
  return {
    ok: true,
    status: 200,
    data: { recording: { commentAccessToken }, comments },
  };
}

function ProofShare({
  shareFetch,
  getCurrentMs,
}: {
  shareFetch: (context: {
    signal: AbortSignal;
  }) => Promise<ReturnType<typeof fakeShare>>;
  getCurrentMs?: (() => number) | undefined;
}) {
  const shareQ = useQuery({ queryKey: fakeShareKey, queryFn: shareFetch });
  const getCommentAccessToken = useCommentAccessToken(shareQ, fakeShareKey);
  const share = shareQ.data?.data;
  if (!share) return null;
  return (
    <CommentsPanel
      recordingId="recording-1"
      comments={share.comments}
      currentMs={34_000}
      getCurrentMs={getCurrentMs}
      currentUserEmail="viewer@example.com"
      enableComments
      canComment
      onSeek={vi.fn()}
      queryKey={fakeShareKey}
      selectComments={(data) =>
        (data as ReturnType<typeof fakeShare> | undefined)?.data.comments
      }
      applyComments={(data, next) => {
        const current = data as ReturnType<typeof fakeShare> | undefined;
        return current
          ? { ...current, data: { ...current.data, comments: next } }
          : current;
      }}
      commentAccessToken={share.recording.commentAccessToken}
      getCommentAccessToken={getCommentAccessToken}
      presentation="share"
    />
  );
}

// Like the share and recording routes: the page owns the draft, whether the
// bar is open, and the time it comments at, taken from the playhead when it
// opens; the bar paints inside the player only while the player is fullscreen,
// where the player's own playback comments also paint.
function FullscreenCommentPage({
  fullscreen,
  player,
  initialDraft = "",
  getPlayheadMs,
  playbackComments,
  onClose,
  ...bar
}: Omit<
  React.ComponentProps<typeof TimestampedCommentBar>,
  "draft" | "onDraftChange" | "portalContainer"
> & {
  fullscreen: boolean;
  player: HTMLElement;
  initialDraft?: string;
  getPlayheadMs?: () => number;
  playbackComments?: PlaybackComment[];
}) {
  const [draft, setDraft] = React.useState(initialDraft);
  const [open, setOpen] = React.useState(true);
  const [atMs, setAtMs] = React.useState(bar.atMs);
  return (
    <>
      {playbackComments
        ? createPortal(
            <PlaybackCommentOverlay
              comments={playbackComments}
              currentMs={atMs}
            />,
            player,
          )
        : null}
      <button
        type="button"
        onClick={() => {
          setAtMs(getPlayheadMs?.() ?? atMs);
          setOpen(true);
        }}
      >
        commentsPanel.commentButton
      </button>
      <TimestampedCommentBar
        {...bar}
        atMs={atMs}
        open={open}
        draft={draft}
        onDraftChange={setDraft}
        onClose={() => {
          onClose();
          setOpen(false);
        }}
        portalContainer={fullscreen ? player : undefined}
      />
    </>
  );
}

describe("CommentsPanel reply composer", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;

  function renderPanel(
    currentUserEmail = "viewer@example.com",
    comments: Comment[] = [rootComment],
    presentation: "default" | "share" | "inline" = "share",
    enableComments = true,
    canDeleteOwnComments?: boolean,
    commentAccessToken?: string,
    canReopenAnyThread?: boolean,
    currentMs = 34_000,
  ) {
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <CommentsPanel
            commentAccessToken={commentAccessToken}
            recordingId="recording-1"
            comments={comments}
            currentMs={currentMs}
            currentUserEmail={currentUserEmail}
            enableComments={enableComments}
            canComment={enableComments}
            canDeleteOwnComments={canDeleteOwnComments}
            canReopenAnyThread={canReopenAnyThread}
            onSeek={vi.fn()}
            queryKey={["recording", "recording-1"]}
            presentation={presentation}
          />
        </QueryClientProvider>,
      );
    });
  }

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("ResizeObserver", MockResizeObserver);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    renderPanel();
  });

  afterEach(() => {
    act(() => root.unmount());
    window.localStorage.clear();
    container.remove();
    vi.unstubAllGlobals();
    actionMocks.mutationOptions.clear();
    vi.clearAllMocks();
  });

  async function renderProofShare(
    shareFetch: Parameters<typeof ProofShare>[0]["shareFetch"],
    getCurrentMs?: () => number,
  ) {
    act(() => root.render(null));
    actionMocks.realMutations = true;
    onTestFinished(() => {
      actionMocks.realMutations = false;
    });
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <ProofShare shareFetch={shareFetch} getCurrentMs={getCurrentMs} />
        </QueryClientProvider>,
      );
    });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  }

  function renderFullscreenCommentPage(
    props: Omit<
      React.ComponentProps<typeof FullscreenCommentPage>,
      "fullscreen" | "player"
    >,
  ) {
    act(() => root.render(null));
    actionMocks.realMutations = true;
    const player = document.createElement("div");
    document.body.appendChild(player);
    onTestFinished(() => {
      actionMocks.realMutations = false;
      player.remove();
    });
    const setFullscreen = (fullscreen: boolean) =>
      act(() =>
        root.render(
          <QueryClientProvider client={queryClient}>
            <FullscreenCommentPage
              {...props}
              fullscreen={fullscreen}
              player={player}
            />
          </QueryClientProvider>,
        ),
      );
    setFullscreen(true);
    const bar = () => {
      const composer = findCommentBox("commentsPanel.composerPlaceholder");
      const send = composer ? boxSendButton(composer) : null;
      if (!composer || !send) throw new Error("Expected the comment bar");
      return {
        composer,
        send,
        alert: document.body.querySelector('[role="alert"]'),
      };
    };
    const isOpen = () =>
      findCommentBox("commentsPanel.composerPlaceholder") !== null;
    const close = (how: "Cancel" | "Escape") =>
      act(() => {
        if (how === "Escape") {
          bar().composer.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: "Escape",
              bubbles: true,
              cancelable: true,
            }),
          );
          return;
        }
        Array.from(document.body.querySelectorAll("button"))
          .find((button) => button.textContent === "common.cancel")
          ?.click();
      });
    const reopen = () =>
      act(() => {
        Array.from(document.body.querySelectorAll("button"))
          .find(
            (button) => button.textContent === "commentsPanel.commentButton",
          )
          ?.click();
      });
    return { player, setFullscreen, bar, isOpen, close, reopen };
  }

  // The page's proof renewal and the add-comment POST, each held until the
  // test settles it, so a fullscreen send can fail after newer typing.
  function deferredCommentTransport() {
    const renewals: Array<(proof: string | Error) => void> = [];
    const getCommentAccessToken = vi.fn(
      (_refusedToken?: string | null) =>
        new Promise<string>((resolve, reject) => {
          renewals.push((proof) =>
            proof instanceof Error ? reject(proof) : resolve(proof),
          );
        }),
    );
    const responses: Array<(reply: { status: number; body: unknown }) => void> =
      [];
    const fetch = vi.fn<typeof globalThis.fetch>(
      () =>
        new Promise((resolve) => {
          responses.push(({ status, body }) =>
            resolve(
              new Response(
                JSON.stringify(
                  body ??
                    (status === 200
                      ? { id: "comment-sent" }
                      : { error: "Forbidden" }),
                ),
                { status, headers: { "Content-Type": "application/json" } },
              ),
            ),
          );
        }),
    );
    vi.stubGlobal("fetch", fetch);
    const settle = <T,>(queue: Array<(value: T) => void>, value: T) =>
      act(async () => {
        const next = queue.shift();
        assert.isDefined(next, "Expected a held renewal or request");
        next(value);
        // React Query publishes the settled state to render a tick later.
        await new Promise((resolve) => setTimeout(resolve, 0));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    return {
      getCommentAccessToken,
      fetch,
      renew: (proof: string | Error) => settle(renewals, proof),
      respond: (status: number, body?: unknown) =>
        settle(responses, { status, body }),
      sent: (call: number) => {
        const init = fetch.mock.calls[call]?.[1];
        return {
          token: new Headers(init?.headers).get("x-clips-comment-token"),
          body: JSON.parse(String(init?.body)),
        };
      },
    };
  }

  const pageAlerts = () => document.body.querySelectorAll('[role="alert"]');
  const failedBarComment = (content: string) =>
    Array.from(document.body.querySelectorAll("li")).find((row) =>
      row.textContent.includes(content),
    );
  const failedBarCommentButton = (content: string, label: string) =>
    Array.from(
      failedBarComment(content)?.querySelectorAll("button") ?? [],
    ).find((button) => button.textContent === label);
  const expectFailedBarComment = (content: string, clock: string) => {
    const row = failedBarComment(content);
    assert.isDefined(row, `Expected "${content}" kept as a failed comment`);
    expect(row.textContent).toContain(clock);
    expect(row.querySelector('[role="alert"]')?.textContent).toBe(
      "notificationsRoute.sendFailed",
    );
  };
  // A fullscreen player is the stacking context, so the z-index of its child
  // that holds an element decides whether a sibling paints over it.
  const playerLayer = (
    player: HTMLElement,
    element: Element | null | undefined,
  ) => {
    let layer = element;
    while (layer && layer.parentElement !== player) {
      layer = layer.parentElement;
    }
    const zIndex = layer?.className.match(/(?:^|\s)z-\[?(\d+)\]?(?:\s|$)/)?.[1];
    assert.isDefined(zIndex, "Expected a layered child of the player");
    return Number(zIndex);
  };

  const commentCard = (content: string) =>
    Array.from(container.querySelectorAll("li"))
      .map((item) => item.firstElementChild)
      .find((card) => card?.textContent.includes(content));

  const pressCommentButton = async (content: string, label: string) => {
    await act(async () => {
      Array.from(commentCard(content)?.querySelectorAll("button") ?? [])
        .find((button) => button.textContent.trim() === label)
        ?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  };

  const frame = {
    url: "https://cdn.builder.io/api/v1/image/frame.png",
    name: "frame.png",
    contentType: "image/png",
    provider: "builder",
  };

  async function attachFrame(box: CommentBoxElement) {
    const input = box
      .closest("form")
      ?.querySelector<HTMLInputElement>("[data-review-image-input]");
    assert.isDefined(input);
    assert.isNotNull(input);
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [new File(["frame"], frame.name, { type: frame.contentType })],
    });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(box.closest("form")?.querySelector("img")?.getAttribute("src")).toBe(
      frame.url,
    );
  }

  it.each(["share", "inline", "default"] as const)(
    "posts an image alone through the %s player and shows it immediately",
    async (presentation) => {
      renderPanel("viewer@example.com", [rootComment], presentation);
      const box = findCommentBox("commentsPanel.leaveComment", container);
      assert.isNotNull(box);
      await attachFrame(box);
      await act(async () => {
        boxSendButton(box)?.click();
      });
      expect(actionMocks.addComment).toHaveBeenCalledWith(
        expect.objectContaining({
          content: "",
          attachments: [frame],
          videoTimestampMs: 34000,
        }),
      );
      expect(
        container
          .querySelector("[data-review-comment-attachments] img")
          ?.getAttribute("src"),
      ).toBe(frame.url);
      expect(
        box.closest("form")?.querySelector("[data-review-composer-image]"),
      ).toBeNull();
    },
  );

  it("restores a viewer's draft at its original frame and forgets it after sending", async () => {
    const composer = () => {
      const box = findCommentBox("commentsPanel.leaveComment", container);
      assert.isNotNull(box);
      return box;
    };
    await attachFrame(composer());
    replaceBoxText(composer(), "Keep this frame");
    act(() => root.render(null));
    renderPanel("other@example.com");
    expect(boxText(composer())).toBe("");
    expect(container.querySelector("[data-review-composer-image]")).toBeNull();
    renderPanel(
      "viewer@example.com",
      [rootComment],
      "share",
      true,
      undefined,
      undefined,
      undefined,
      51000,
    );
    expect(boxText(composer())).toBe("Keep this frame");
    await act(async () => {
      boxSendButton(composer())?.click();
    });
    expect(actionMocks.addComment).toHaveBeenCalledWith(
      expect.objectContaining({
        content: "Keep this frame",
        attachments: [frame],
        videoTimestampMs: 34000,
      }),
    );
    act(() => root.render(null));
    renderPanel();
    expect(boxText(composer())).toBe("");
    expect(container.querySelector("[data-review-composer-image]")).toBeNull();
  });

  it("keeps reply drafts with their own parent across switches and reloads", async () => {
    const other = {
      ...rootComment,
      id: "second",
      threadId: "second",
      content: "Second thread",
    };
    const show = () => renderPanel("viewer@example.com", [rootComment, other]);
    const reply = async (content: string) => {
      await pressCommentButton(content, "commentsPanel.reply");
      const box = findCommentBox("commentsPanel.writeReply", container);
      assert.isNotNull(box);
      return box;
    };
    show();
    const first = await reply(rootComment.content);
    replaceBoxText(first, "For the first thread");
    await attachFrame(first);
    const second = await reply(other.content);
    expect(boxText(second)).toBe("");
    expect(container.querySelector("[data-review-composer-image]")).toBeNull();
    replaceBoxText(second, "For the second thread");
    act(() => root.render(null));
    show();
    expect(boxText(await reply(rootComment.content))).toBe(
      "For the first thread",
    );
    expect(
      container
        .querySelector("[data-review-composer-image] img")
        ?.getAttribute("src"),
    ).toBe(frame.url);
    expect(boxText(await reply(other.content))).toBe("For the second thread");
  });

  it("keeps a reply image on its parent's frame and out of the main draft", async () => {
    await pressCommentButton(rootComment.content, "commentsPanel.reply");
    const box = findCommentBox("commentsPanel.writeReply", container);
    assert.isNotNull(box);
    await attachFrame(box);
    replaceBoxText(box, "See this");
    await act(async () => {
      boxSendButton(box)?.click();
    });
    expect(actionMocks.addComment).toHaveBeenCalledWith(
      expect.objectContaining({
        content: "See this",
        attachments: [frame],
        parentId: rootComment.id,
        videoTimestampMs: rootComment.videoTimestampMs,
      }),
    );
    expect(container.querySelector("[data-review-composer-image]")).toBeNull();
  });

  async function editRoot() {
    await openMenu(
      container.querySelector<HTMLButtonElement>(
        '[aria-label="commentsPanel.moreActions"]',
      ),
    );
    const edit = Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent.trim() === "commentsPanel.editComment");
    assert.isDefined(edit);
    await act(async () => {
      edit.click();
    });
    const box = findCommentBox("commentsPanel.editComment", container);
    assert.isNotNull(box);
    return box;
  }

  it("recovers an unfinished edit and its image until the author cancels", async () => {
    const reopen = () => {
      act(() => root.render(null));
      renderPanel(rootComment.authorEmail);
      return editRoot();
    };
    const editor = await reopen();
    replaceBoxText(editor, "New caption");
    await attachFrame(editor);
    expect(boxText(await reopen())).toBe("New caption");
    expect(
      container
        .querySelector("[data-review-composer-image] img")
        ?.getAttribute("src"),
    ).toBe(frame.url);
    act(() => {
      Array.from(container.querySelectorAll("button"))
        .find((button) => button.textContent.trim() === "common.cancel")
        ?.click();
    });
    expect(boxText(await reopen())).toBe(rootComment.content);
    expect(container.querySelector("[data-review-composer-image]")).toBeNull();
  });

  it("restores an edit and its image after a failed save", async () => {
    renderPanel(rootComment.authorEmail);
    const box = await editRoot();
    replaceBoxText(box, "Keep my changes");
    await attachFrame(box);
    await act(async () => {
      boxSendButton(box)?.click();
    });
    const vars = actionMocks.updateComment.mock.calls[0]?.[0];
    assert.isDefined(vars);
    const options = actionMocks.mutationOptions.get("update-comment");
    await act(async () => {
      options.onError(new Error("Save failed"), vars, {
        type: "update",
        commentId: rootComment.id,
        operationToken: 1,
      });
    });
    expect(
      boxText(findCommentBox("commentsPanel.editComment", container)),
    ).toBe("Keep my changes");
    expect(
      container
        .querySelector("[data-review-composer-image] img")
        ?.getAttribute("src"),
    ).toBe(frame.url);
    act(() => {
      Array.from(container.querySelectorAll("button"))
        .find((button) => button.textContent.trim() === "common.cancel")
        ?.click();
    });
    expect(
      container.querySelector("[data-review-comment-attachments]"),
    ).toBeNull();
    expect(container.textContent).toContain(rootComment.content);
  });

  it("drops an unfinished edit if the original comment changed elsewhere", async () => {
    renderPanel(rootComment.authorEmail);
    replaceBoxText(await editRoot(), "Local edit");
    act(() => root.render(null));
    renderPanel(rootComment.authorEmail, [
      { ...rootComment, content: "More recent edit" },
    ]);
    expect(boxText(await editRoot())).toBe("More recent edit");
  });

  it("accepts an empty caption when the saved edit still has an image", async () => {
    renderPanel(rootComment.authorEmail, [
      { ...rootComment, attachments: [frame] },
    ]);
    const box = await editRoot();
    replaceBoxText(box, "");
    await act(async () => {
      boxSendButton(box)?.click();
    });
    const vars = actionMocks.updateComment.mock.calls[0]?.[0];
    expect(vars).toMatchObject({ id: rootComment.id, content: "" });
    expect(vars).not.toHaveProperty("attachments");
    expect(
      container
        .querySelector("[data-review-comment-attachments] img")
        ?.getAttribute("src"),
    ).toBe(frame.url);
  });

  it("removes a visible image without changing the caption or dropping hidden references", async () => {
    const hidden = { ...frame, url: "https://uploads.example.test/other.png" };
    renderPanel(rootComment.authorEmail, [
      { ...rootComment, attachments: [frame, hidden] },
    ]);
    expect(
      container.querySelectorAll("[data-review-comment-attachments] img"),
    ).toHaveLength(1);
    const box = await editRoot();
    await act(async () => {
      box
        .closest("form")
        ?.querySelector<HTMLButtonElement>(
          "[data-review-composer-image] button",
        )
        ?.click();
    });
    await act(async () => {
      boxSendButton(box)?.click();
    });
    expect(actionMocks.updateComment).toHaveBeenCalledWith(
      expect.objectContaining({
        id: rootComment.id,
        attachments: [hidden],
        content: rootComment.content,
      }),
    );
  });

  it("supplies current password proof to every comment mutation after rotation", () => {
    for (const token of ["fake-first-grant", "fake-rotated-grant", undefined]) {
      renderPanel(
        "viewer@example.com",
        [rootComment],
        "share",
        true,
        undefined,
        token,
      );
      for (const name of [
        "add-comment",
        "react-to-comment",
        "delete-comment",
        "update-comment",
      ]) {
        const options = actionMocks.mutationOptions.get(name);
        const headers =
          typeof options?.headers === "function"
            ? options.headers()
            : options?.headers;
        expect(headers?.["x-clips-comment-token"]).toBe(token);
      }
    }
  });

  it("refreshes proof before a fullscreen comment sends", async () => {
    act(() => root.render(null));
    actionMocks.realMutations = true;
    onTestFinished(() => {
      actionMocks.realMutations = false;
    });
    let completeRenewal!: (token: string) => void;
    const renewal = new Promise<string>((resolve) => {
      completeRenewal = resolve;
    });
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () =>
        new Response(JSON.stringify({ id: "comment-1" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetch);
    act(() =>
      root.render(
        <QueryClientProvider client={queryClient}>
          <TimestampedCommentBar
            recordingId="recording-1"
            atMs={12000}
            draft="Fake fullscreen comment"
            onClose={vi.fn()}
            commentAccessToken="fake-expired-proof"
            getCommentAccessToken={() => renewal}
          />
        </QueryClientProvider>,
      ),
    );
    const send = sendButton("commentsPanel.commentAt 0:12", container);
    expect(send).not.toBeNull();
    await act(async () => {
      send?.click();
    });
    expect(fetch).not.toHaveBeenCalled();
    await act(async () => {
      completeRenewal("fake-fresh-proof");
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    const init = fetch.mock.calls[0]?.[1];
    assert.isDefined(init);
    expect(new Headers(init.headers).get("x-clips-comment-token")).toBe(
      "fake-fresh-proof",
    );
    expect(JSON.parse(String(init.body))).toEqual({
      recordingId: "recording-1",
      content: "Fake fullscreen comment",
      videoTimestampMs: 12000,
      idempotencyKey: expect.stringMatching(/^[A-Za-z0-9_-]{16,64}$/),
    });
  });

  it("waits for pending password renewal before cancelling queries or sending a mutation", async () => {
    act(() => root.render(null));
    actionMocks.realMutations = true;
    onTestFinished(() => {
      actionMocks.realMutations = false;
    });
    let completeRenewal!: (value: { token: string }) => void;
    const deferred = new Promise<{ token: string }>((resolve) => {
      completeRenewal = resolve;
    });
    const cancel = vi.spyOn(queryClient, "cancelQueries");
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () =>
        new Response(JSON.stringify({ id: "comment-1" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetch);
    const renew = () =>
      queryClient
        .fetchQuery({
          queryKey: ["recording", "recording-1"],
          queryFn: () => deferred,
        })
        .catch(() => null);
    function PendingShare() {
      useCommentAccessRefresh("fake-expired-proof", renew);
      return (
        <CommentsPanel
          recordingId="recording-1"
          comments={[
            {
              ...rootComment,
              emojiReactionsJson: JSON.stringify({
                "👍": ["other@example.com"],
              }),
            },
          ]}
          currentMs={0}
          currentUserEmail="viewer@example.com"
          enableComments
          canComment
          onSeek={vi.fn()}
          queryKey={["recording", "recording-1"]}
          commentAccessToken="fake-expired-proof"
          getCommentAccessToken={async () => (await renew())?.token}
        />
      );
    }
    act(() =>
      root.render(
        <QueryClientProvider client={queryClient}>
          <PendingShare />
        </QueryClientProvider>,
      ),
    );
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    const reaction = container.querySelector<HTMLButtonElement>(
      "button[aria-pressed]",
    );
    expect(reaction).not.toBeNull();
    await act(async () => {
      reaction?.click();
    });
    expect(cancel).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    await act(async () => {
      completeRenewal({ token: "fake-fresh-proof" });
    });
    expect(cancel).toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(1);
    const init = fetch.mock.calls[0]?.[1];
    assert.isDefined(init);
    expect(new Headers(init.headers).get("x-clips-comment-token")).toBe(
      "fake-fresh-proof",
    );
    expect(JSON.parse(String(init.body))).toEqual({
      commentId: "comment-1",
      emoji: "👍",
    });
  });

  it.each(["renewed", "rejected"] as const)(
    "shows a comment at once while stale proof renews, then sends only %s proof",
    async (outcome) => {
      act(() => root.render(null));
      actionMocks.realMutations = true;
      onTestFinished(() => {
        actionMocks.realMutations = false;
      });
      const shareKey = ["public-recording", "fake-share"];
      let settleRenewal!: () => void;
      const shareFetches = [
        async () => ({ token: "fake-stale-proof", comments: [rootComment] }),
        () =>
          new Promise<{ token: string; comments: Comment[] }>(
            (resolve, reject) => {
              settleRenewal = () =>
                outcome === "renewed"
                  ? resolve({
                      token: "fake-renewed-proof",
                      comments: [rootComment],
                    })
                  : reject(new Error("fake renewal failure"));
            },
          ),
      ];
      const fetch = vi.fn<typeof globalThis.fetch>(
        async () =>
          new Response(
            JSON.stringify({ id: "comment-2", threadId: "comment-2" }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
      );
      vi.stubGlobal("fetch", fetch);
      function StaleShare() {
        const shareQ = useQuery({
          queryKey: shareKey,
          queryFn: () => {
            const nextFetch = shareFetches.shift();
            assert.isDefined(nextFetch);
            return nextFetch();
          },
        });
        if (!shareQ.data) return null;
        return (
          <CommentsPanel
            recordingId="recording-1"
            comments={shareQ.data.comments}
            currentMs={0}
            currentUserEmail="viewer@example.com"
            enableComments
            canComment
            onSeek={vi.fn()}
            queryKey={shareKey}
            selectComments={(data) =>
              (data as { comments?: Comment[] } | undefined)?.comments
            }
            applyComments={(data, next) =>
              data ? { ...(data as object), comments: next } : data
            }
            commentAccessToken={shareQ.data.token}
            getCommentAccessToken={async () => {
              const result = await shareQ.refetch({ cancelRefetch: false });
              if (result.error) throw result.error;
              return result.data?.token;
            }}
            presentation="share"
          />
        );
      }
      await act(async () => {
        root.render(
          <QueryClientProvider client={queryClient}>
            <StaleShare />
          </QueryClientProvider>,
        );
      });
      await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
      const composer = findCommentBox("commentsPanel.leaveComment", container);
      assert.isNotNull(composer);
      replaceBoxText(composer, "Fake stale-proof comment");
      await act(async () => {
        composer.dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            ctrlKey: true,
            key: "Enter",
          }),
        );
      });
      const feed = () =>
        Array.from(container.querySelectorAll("li"))
          .map((item) => item.textContent)
          .join(" ");
      expect(feed()).toContain("Fake stale-proof comment");
      expect(fetch).not.toHaveBeenCalled();

      await act(async () => {
        settleRenewal();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      if (outcome === "rejected") {
        expect(feed()).not.toContain("Fake stale-proof comment");
        expect(fetch).not.toHaveBeenCalled();
        return;
      }
      expect(feed()).toContain("Fake stale-proof comment");
      expect(fetch).toHaveBeenCalledTimes(1);
      const init = fetch.mock.calls[0]?.[1];
      assert.isDefined(init);
      expect(new Headers(init.headers).get("x-clips-comment-token")).toBe(
        "fake-renewed-proof",
      );
    },
  );

  it("sends every comment write on a fresh grant at once and renews only after a refusal", async () => {
    const ownComment: Comment = {
      ...rootComment,
      authorEmail: "viewer@example.com",
      emojiReactionsJson: JSON.stringify({ "👍": ["other@example.com"] }),
    };
    const shareFetch = vi.fn(async () =>
      fakeShare(`fake-proof-${shareFetch.mock.calls.length}`, [ownComment]),
    );
    const responses: Array<(response: Response) => void> = [];
    const fetch = vi.fn<typeof globalThis.fetch>(
      () => new Promise((resolve) => responses.push(resolve)),
    );
    vi.stubGlobal("fetch", fetch);
    const flush = () =>
      act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    await renderProofShare(shareFetch);
    const feed = () =>
      Array.from(container.querySelectorAll("li"))
        .map((item) => item.textContent)
        .join(" ");
    const sent = (index: number) => {
      const init = fetch.mock.calls[index]?.[1] as RequestInit | undefined;
      return {
        token: new Headers(init?.headers).get("x-clips-comment-token"),
        body: JSON.parse(String(init?.body)),
      };
    };
    const composer = () =>
      findCommentBox("commentsPanel.leaveComment", container);
    const submitComment = async (content: string) => {
      const field = composer();
      assert.isNotNull(field);
      replaceBoxText(field, content);
      await act(async () => {
        composer()?.dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            ctrlKey: true,
            key: "Enter",
          }),
        );
      });
    };
    const chooseMenuItem = async (label: string) => {
      await openMenu(
        container.querySelector<HTMLButtonElement>(
          '[aria-label="commentsPanel.moreActions"]',
        ),
      );
      const item = Array.from(
        document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
      ).find((candidate) => candidate.textContent.trim() === label);
      expect(item).toBeDefined();
      await act(async () => {
        item?.click();
      });
      await flush();
    };

    await submitComment("Fake fresh-proof comment");
    expect(feed()).toContain("Fake fresh-proof comment");
    expect(sent(0)).toMatchObject({
      token: "fake-proof-1",
      body: { content: "Fake fresh-proof comment" },
    });

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("button[aria-pressed]")
        ?.click();
    });
    expect(feed()).toContain("👍2");
    expect(sent(1)).toMatchObject({
      token: "fake-proof-1",
      body: { commentId: "comment-1", emoji: "👍" },
    });

    await chooseMenuItem("commentsPanel.editComment");
    const editField = findCommentBox("commentsPanel.editComment", container);
    assert.isNotNull(editField);
    replaceBoxText(editField, "Fake fresh-proof edit");
    await act(async () => {
      Array.from(container.querySelectorAll("button"))
        .find((button) => button.textContent.trim() === "common.save")
        ?.click();
    });
    expect(feed()).toContain("Fake fresh-proof edit");
    expect(sent(2)).toMatchObject({
      token: "fake-proof-1",
      body: { id: "comment-1", content: "Fake fresh-proof edit" },
    });

    await chooseMenuItem("commentsPanel.delete");
    expect(feed()).not.toContain("Fake fresh-proof edit");
    expect(sent(3)).toMatchObject({
      token: "fake-proof-1",
      body: { id: "comment-1" },
    });
    expect(shareFetch).toHaveBeenCalledTimes(1);

    await act(async () => {
      const respondForbidden = responses[0];
      assert.isDefined(respondForbidden);
      respondForbidden(
        new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await submitComment("Fake retried comment");
    await flush();
    expect(shareFetch).toHaveBeenCalledTimes(2);
    expect(sent(4)).toMatchObject({
      token: "fake-proof-2",
      body: { content: "Fake retried comment" },
    });
  });

  it("joins a proof renewal already in flight instead of cancelling it", async () => {
    let finishRenewal!: () => void;
    let renewalAborted = false;
    const shareFetch = vi.fn(async ({ signal }: { signal: AbortSignal }) => {
      const proof = `fake-proof-${shareFetch.mock.calls.length}`;
      if (proof !== "fake-proof-1") {
        signal.addEventListener("abort", () => {
          renewalAborted = true;
        });
        await new Promise<void>((resolve) => {
          finishRenewal = resolve;
        });
      }
      return fakeShare(proof, [rootComment]);
    });
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () =>
        new Response(
          JSON.stringify({ id: "comment-2", threadId: "comment-2" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetch);
    await renderProofShare(shareFetch);
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(shareFetch).toHaveBeenCalledTimes(2);

    const composer = findCommentBox("commentsPanel.leaveComment", container);
    assert.isNotNull(composer);
    replaceBoxText(composer, "Fake comment during renewal");
    await act(async () => {
      sendButton("commentsPanel.commentButton", container)?.click();
    });
    expect(container.querySelectorAll("li")).toHaveLength(2);
    expect(fetch).not.toHaveBeenCalled();

    await act(async () => {
      finishRenewal();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(renewalAborted).toBe(false);
    expect(shareFetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenCalledTimes(1);
    const init = fetch.mock.calls[0]?.[1];
    assert.isDefined(init);
    expect(new Headers(init.headers).get("x-clips-comment-token")).toBe(
      "fake-proof-2",
    );
  });

  it.each([
    ["comment", false],
    ["reply", false],
    ["comment", true],
    ["reply", true],
  ] as const)(
    "returns a failed %s to its composer with feedback when stale proof cannot renew (image %s)",
    async (kind, withImage) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      onTestFinished(() => {
        vi.useRealTimers();
      });
      let playheadMs = 34_000;
      let settleRenewal!: (renewed: boolean) => void;
      const shareFetch = vi.fn(async () => {
        const proof = `fake-proof-${shareFetch.mock.calls.length}`;
        if (proof !== "fake-proof-1") {
          await new Promise<void>((resolve, reject) => {
            settleRenewal = (renewed) =>
              renewed ? resolve() : reject(new Error("fake renewal failure"));
          });
        }
        return fakeShare(proof, [rootComment]);
      });
      const fetch = vi.fn<typeof globalThis.fetch>(
        async () =>
          new Response(
            JSON.stringify({ id: "comment-2", threadId: "thread-1" }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
      );
      vi.stubGlobal("fetch", fetch);
      await renderProofShare(shareFetch, () => playheadMs);
      if (kind === "reply") {
        await act(async () => {
          Array.from(container.querySelectorAll("button"))
            .find(
              (button) => button.textContent.trim() === "commentsPanel.reply",
            )
            ?.click();
          await new Promise((resolve) => setTimeout(resolve, 0));
        });
      }
      const label =
        kind === "reply"
          ? "commentsPanel.writeReply"
          : "commentsPanel.leaveComment";
      const composer = () => findCommentBox(label, container);
      const send = async () => {
        await act(async () => {
          sendButton(
            kind === "reply"
              ? "commentsPanel.reply"
              : "commentsPanel.commentButton",
            container,
          )?.click();
        });
      };
      const field = composer();
      assert.isNotNull(field);
      await mentionMember(field, "Hi");
      if (withImage) await attachFrame(field);
      playheadMs = 50_000;
      vi.setSystemTime(Date.now() + 300_000);

      await send();
      expect(container.querySelectorAll("li")).toHaveLength(2);
      expect(boxText(composer())).toBe("");
      expect(shareFetch).toHaveBeenCalledTimes(2);
      await act(async () => {
        settleRenewal(false);
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(container.querySelectorAll("li")).toHaveLength(1);
      expect(fetch).not.toHaveBeenCalled();
      expect(boxText(composer())).toBe("Hi @Member");
      expect(
        composer()
          ?.closest("form")
          ?.querySelector("[data-review-composer-image] img")
          ?.getAttribute("src"),
      ).toBe(withImage ? frame.url : undefined);
      expect(container.querySelector('[role="alert"]')?.textContent).toBe(
        "notificationsRoute.sendFailed",
      );

      await send();
      await act(async () => {
        settleRenewal(true);
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(container.querySelector('[role="alert"]')).toBeNull();
      expect(fetch).toHaveBeenCalledTimes(1);
      const init = fetch.mock.calls[0]?.[1];
      assert.isDefined(init);
      expect(new Headers(init.headers).get("x-clips-comment-token")).toBe(
        "fake-proof-3",
      );
      expect(JSON.parse(String(init.body))).toMatchObject({
        content: "Hi @Member",
        ...(withImage ? { attachments: [frame] } : {}),
        mentions: [{ email: "member@example.com", name: "Member" }],
        ...(kind === "reply"
          ? {
              videoTimestampMs: 12_000,
              threadId: "thread-1",
              parentId: "comment-1",
            }
          : { videoTimestampMs: 34_000 }),
      });
    },
  );

  it("keeps newer typing when a send fails behind it, and keeps the failed comment in the feed to retry", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    let playheadMs = 34_000;
    const renewals: Array<(renewed: boolean) => void> = [];
    const shareFetch = vi.fn(async () => {
      const proof = `fake-proof-${shareFetch.mock.calls.length}`;
      if (proof !== "fake-proof-1") {
        await new Promise<void>((resolve, reject) => {
          renewals.push((renewed) =>
            renewed ? resolve() : reject(new Error("fake renewal failure")),
          );
        });
      }
      return fakeShare(proof, [rootComment]);
    });
    const fetch = vi.fn<typeof globalThis.fetch>(
      async (): Promise<Response> => {
        const id = `comment-sent-${fetch.mock.calls.length}`;
        return new Response(JSON.stringify({ id, threadId: id }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    );
    vi.stubGlobal("fetch", fetch);
    await renderProofShare(shareFetch, () => playheadMs);
    const composer = findCommentBox("commentsPanel.leaveComment", container);
    assert.isNotNull(composer);
    const send = () =>
      act(async () => {
        sendButton("commentsPanel.commentButton", container)?.click();
      });
    const settleRenewal = (renewed: boolean) =>
      act(async () => {
        renewals.shift()?.(renewed);
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    const sent = (index: number) => {
      const init = fetch.mock.calls[index]?.[1] as RequestInit | undefined;
      return {
        token: new Headers(init?.headers).get("x-clips-comment-token"),
        body: JSON.parse(String(init?.body)),
      };
    };
    const alerts = () => container.querySelectorAll('[role="alert"]');

    await mentionMember(composer, "Hi");
    playheadMs = 50_000;
    vi.setSystemTime(Date.now() + 300_000);
    await send();
    expect(commentCard("Hi @Member")).toBeDefined();
    replaceBoxText(composer, "Fake newer draft");
    await settleRenewal(false);

    expect(fetch).not.toHaveBeenCalled();
    expect(boxText(composer)).toBe("Fake newer draft");
    expect(alerts()).toHaveLength(1);
    expect(
      commentCard("Hi @Member")?.querySelector('[role="alert"]')?.textContent,
    ).toBe("notificationsRoute.sendFailed");

    await send();
    await settleRenewal(true);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(sent(0)).toMatchObject({
      token: "fake-proof-3",
      body: { content: "Fake newer draft", videoTimestampMs: 50_000 },
    });
    expect(commentCard("Fake newer draft")).toBeDefined();
    expect(alerts()).toHaveLength(1);
    expect(
      commentCard("Hi @Member")?.querySelector('[role="alert"]'),
    ).not.toBeNull();

    await pressCommentButton("Hi @Member", "libraryGrid.retry");
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(shareFetch).toHaveBeenCalledTimes(3);
    expect(sent(1)).toMatchObject({
      token: "fake-proof-3",
      body: {
        content: "Hi @Member",
        mentions: [{ email: "member@example.com", name: "Member" }],
        videoTimestampMs: 34_000,
      },
    });
    expect(sent(1).body).not.toHaveProperty("parentId");
    expect(alerts()).toHaveLength(0);
    expect(container.querySelectorAll("li")).toHaveLength(3);
    expect(commentCard("Fake newer draft")).toBeDefined();
    expect(boxText(composer)).toBe("");
  });

  it.each([
    {
      newer: "typed",
      draft: "Fake newest draft",
      failed: ["Fake first comment", "Fake second comment"],
    },
    {
      newer: "nothing",
      draft: "Fake first comment",
      failed: ["Fake second comment"],
    },
  ])(
    "keeps every comment that fails together without replacing an earlier one ($newer)",
    async ({ newer, draft, failed }) => {
      const shareFetch = vi.fn(async () =>
        fakeShare(`fake-proof-${shareFetch.mock.calls.length}`, [rootComment]),
      );
      const responses: Array<(response: Response) => void> = [];
      const fetch = vi.fn<typeof globalThis.fetch>(
        () => new Promise((resolve) => responses.push(resolve)),
      );
      vi.stubGlobal("fetch", fetch);
      await renderProofShare(shareFetch);
      const composer = findCommentBox("commentsPanel.leaveComment", container);
      assert.isNotNull(composer);
      const submit = async (content: string) => {
        replaceBoxText(composer, content);
        await act(async () => {
          sendButton("commentsPanel.commentButton", container)?.click();
        });
      };
      const respond = (status: number) =>
        act(async () => {
          for (const resolve of responses.splice(0)) {
            resolve(
              new Response(
                JSON.stringify(
                  status === 200
                    ? { id: "comment-sent", threadId: "comment-sent" }
                    : { error: "Forbidden" },
                ),
                { status, headers: { "Content-Type": "application/json" } },
              ),
            );
          }
          await new Promise((resolve) => setTimeout(resolve, 0));
        });
      const failedComments = () =>
        ["Fake first comment", "Fake second comment"].filter((content) =>
          commentCard(content)?.querySelector('[role="alert"]'),
        );

      await submit("Fake first comment");
      await submit("Fake second comment");
      if (newer === "typed") {
        replaceBoxText(composer, "Fake newest draft");
      }
      expect(fetch).toHaveBeenCalledTimes(2);
      await respond(403);

      expect(boxText(composer)).toBe(draft);
      expect(failedComments()).toEqual(failed);
      expect(container.querySelectorAll("li")).toHaveLength(1 + failed.length);

      await pressCommentButton("Fake second comment", "libraryGrid.retry");
      expect(fetch).toHaveBeenCalledTimes(3);
      expect(shareFetch).toHaveBeenCalledTimes(2);
      const init = fetch.mock.calls[2]?.[1];
      assert.isDefined(init);
      expect(new Headers(init.headers).get("x-clips-comment-token")).toBe(
        "fake-proof-2",
      );
      expect(JSON.parse(String(init.body))).toMatchObject({
        content: "Fake second comment",
      });
      expect(failedComments()).toEqual(failed.slice(0, -1));
      expect(container.querySelectorAll("li")).toHaveLength(1 + failed.length);

      await respond(200);
      expect(failedComments()).toEqual(failed.slice(0, -1));
      expect(commentCard("Fake second comment")).toBeDefined();
      if (newer === "typed") {
        await pressCommentButton("Fake first comment", "commentsPanel.delete");
        expect(commentCard("Fake first comment")).toBeUndefined();
      }
      expect(boxText(composer)).toBe(draft);
      expect(fetch).toHaveBeenCalledTimes(3);
    },
  );

  it.each([
    { otherReply: "kept open", restored: false },
    { otherReply: "cancelled", restored: true },
  ])(
    "restores a failed reply only while no other comment's reply composer is open, and otherwise keeps it in the feed to retry ($otherReply)",
    async ({ otherReply, restored }) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      onTestFinished(() => {
        vi.useRealTimers();
      });
      const otherComment: Comment = {
        ...rootComment,
        id: "comment-2",
        threadId: "thread-2",
        content: "Fake second thread",
        videoTimestampMs: 20_000,
      };
      const renewals: Array<(renewed: boolean) => void> = [];
      const shareFetch = vi.fn(async () => {
        const proof = `fake-proof-${shareFetch.mock.calls.length}`;
        if (proof !== "fake-proof-1") {
          await new Promise<void>((resolve, reject) => {
            renewals.push((renewed) =>
              renewed ? resolve() : reject(new Error("fake renewal failure")),
            );
          });
        }
        return fakeShare(proof, [rootComment, otherComment]);
      });
      const fetch = vi.fn<typeof globalThis.fetch>(
        async () =>
          new Response(
            JSON.stringify({ id: "comment-sent", threadId: "thread-1" }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
      );
      vi.stubGlobal("fetch", fetch);
      await renderProofShare(shareFetch);
      const openReply = (content: string) =>
        pressCommentButton(content, "commentsPanel.reply");
      const settleRenewal = (renewed: boolean) =>
        act(async () => {
          renewals.shift()?.(renewed);
          await new Promise((resolve) => setTimeout(resolve, 0));
        });
      const replyComposer = () =>
        findCommentBox("commentsPanel.writeReply", container);
      const replyingTo = () =>
        replyComposer()?.closest("li")?.firstElementChild?.textContent;
      const alerts = () => container.querySelectorAll('[role="alert"]');

      await openReply("Please take a look");
      const failedReply = replyComposer();
      assert.isNotNull(failedReply);
      await mentionMember(failedReply, "Fake failed reply");
      vi.setSystemTime(Date.now() + 300_000);
      await act(async () => {
        sendButton("commentsPanel.reply", container)?.click();
      });
      expect(container.textContent).toContain("Fake failed reply");
      expect(replyComposer()).toBeNull();

      await openReply("Fake second thread");
      expect(replyingTo()).toContain("Fake second thread");
      if (otherReply === "cancelled") {
        act(() => {
          replyComposer()?.dispatchEvent(
            new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }),
          );
        });
        expect(replyComposer()).toBeNull();
      }
      await settleRenewal(false);

      expect(fetch).not.toHaveBeenCalled();
      expect(replyingTo()).toContain(
        restored ? "Please take a look" : "Fake second thread",
      );
      expect(boxText(replyComposer())).toBe(
        restored ? "Fake failed reply @Member" : "",
      );
      expect(alerts()).toHaveLength(1);
      expect(alerts()[0]?.textContent).toBe("notificationsRoute.sendFailed");
      expect(Boolean(commentCard("Fake failed reply"))).toBe(!restored);
      if (restored) return;

      const newerReply = replyComposer();
      assert.isNotNull(newerReply);
      replaceBoxText(newerReply, "Fake newer reply");
      expect(
        commentCard("Fake failed reply")?.querySelector('[role="alert"]'),
      ).not.toBeNull();
      expect(
        commentCard("Fake failed reply")?.closest("ul")?.closest("li")
          ?.firstElementChild?.textContent,
      ).toContain("Please take a look");
      await pressCommentButton("Fake failed reply", "libraryGrid.retry");
      await settleRenewal(true);

      expect(fetch).toHaveBeenCalledTimes(1);
      const init = fetch.mock.calls[0]?.[1];
      assert.isDefined(init);
      expect(new Headers(init.headers).get("x-clips-comment-token")).toBe(
        "fake-proof-3",
      );
      expect(JSON.parse(String(init.body))).toMatchObject({
        content: "Fake failed reply @Member",
        mentions: [{ email: "member@example.com", name: "Member" }],
        videoTimestampMs: 12_000,
        threadId: "thread-1",
        parentId: "comment-1",
      });
      expect(alerts()).toHaveLength(0);
      expect(commentCard("Fake failed reply")).toBeDefined();
      expect(replyingTo()).toContain("Fake second thread");
      expect(boxText(replyComposer())).toBe("Fake newer reply");
    },
  );

  it("restores the player bar separately from the panel for the same viewer and workspace", async () => {
    const show = (orgId: string | undefined, atMs: number) => {
      act(() =>
        root.render(
          <QueryClientProvider client={queryClient}>
            <TimestampedCommentBar
              recordingId="recording-1"
              currentUserEmail="viewer@example.com"
              orgId={orgId}
              atMs={atMs}
              onClose={vi.fn()}
            />
          </QueryClientProvider>,
        ),
      );
      const box = findCommentBox(
        "commentsPanel.composerPlaceholder",
        container,
      );
      assert.isNotNull(box);
      return box;
    };
    const field = show(undefined, 12000);
    replaceBoxText(field, "My player draft");
    await attachFrame(field);
    act(() => root.render(null));
    renderPanel();
    const panel = findCommentBox("commentsPanel.leaveComment", container);
    assert.isNotNull(panel);
    expect(boxText(panel)).toBe("");
    expect(container.querySelector("[data-review-composer-image]")).toBeNull();
    expect(boxText(show("b", 22000))).toBe("");
    expect(container.querySelector("[data-review-composer-image]")).toBeNull();
    expect(boxText(show(undefined, 34000))).toBe("My player draft");
    expect(
      container
        .querySelector("[data-review-composer-image] img")
        ?.getAttribute("src"),
    ).toBe(frame.url);
    expect(
      sendButton("commentsPanel.commentAt 0:34", container),
    ).not.toBeNull();
  });

  it("keeps an image-only draft through fullscreen changes and retries the same image at its frame", async () => {
    const transport = deferredCommentTransport();
    const { bar, setFullscreen, isOpen } = renderFullscreenCommentPage({
      recordingId: "recording-1",
      atMs: 12000,
      onClose: vi.fn(),
      getCommentAccessToken: transport.getCommentAccessToken,
    });
    await attachFrame(bar().composer);
    setFullscreen(false);
    await act(async () => {
      bar().send.click();
    });
    await transport.renew("fake-proof-1");
    const sent = transport.sent(0);
    expect(sent.body).toMatchObject({
      content: "",
      videoTimestampMs: 12000,
      attachments: [frame],
    });
    await transport.respond(403);
    setFullscreen(true);
    expect(
      bar().composer.closest("form")?.querySelector("img")?.getAttribute("src"),
    ).toBe(frame.url);
    await act(async () => {
      bar().send.click();
    });
    await transport.renew("fake-proof-2");
    expect(transport.sent(1).body).toEqual(sent.body);
    await transport.respond(200);
    expect(isOpen()).toBe(false);
  });

  it("previews an image-only comment at its frame without loading unrelated hosts", () => {
    const other = { ...frame, url: "https://other.example.test/image.png" };
    act(() =>
      root.render(
        <PlaybackCommentOverlay
          currentMs={12000}
          comments={[
            {
              ...rootComment,
              content: "",
              videoTimestampMs: 12000,
              attachments: [frame, other],
            },
          ]}
        />,
      ),
    );
    expect(
      container.querySelectorAll("[data-review-composer-image] img"),
    ).toHaveLength(1);
    expect(
      container
        .querySelector("[data-review-composer-image] img")
        ?.getAttribute("src"),
    ).toBe(frame.url);
  });

  it("keeps a fullscreen draft with feedback when proof cannot renew, then sends it on retry after leaving fullscreen and reopening", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () =>
        new Response(JSON.stringify({ id: "comment-2" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetch);
    const getCommentAccessToken = vi
      .fn<(refusedToken?: string | null) => Promise<string>>()
      .mockRejectedValueOnce(new Error("fake password changed"))
      .mockResolvedValueOnce("fake-renewed-proof");
    const onAdded = vi.fn();
    const onClose = vi.fn();
    const { player, setFullscreen, bar, isOpen, close, reopen } =
      renderFullscreenCommentPage({
        recordingId: "recording-1",
        atMs: 12000,
        initialDraft: "Fake fullscreen comment",
        onAdded,
        onClose,
        commentAccessToken: "fake-stale-proof",
        getCommentAccessToken,
      });
    expect(player.contains(bar().composer)).toBe(true);
    await act(async () => {
      bar().send.click();
    });
    setFullscreen(false);
    expect(player.contains(bar().composer)).toBe(false);
    expect(bar().alert?.textContent).toBe("notificationsRoute.sendFailed");
    expect(fetch).not.toHaveBeenCalled();
    expect(onAdded).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(boxText(bar().composer)).toBe("Fake fullscreen comment");
    expect(bar().send.disabled).toBe(false);
    close("Escape");
    expect(isOpen()).toBe(false);
    reopen();
    expect(bar().alert?.textContent).toBe("notificationsRoute.sendFailed");
    expect(boxText(bar().composer)).toBe("Fake fullscreen comment");
    expect(bar().send.disabled).toBe(false);

    await act(async () => {
      bar().send.click();
    });
    expect(getCommentAccessToken).toHaveBeenLastCalledWith("fake-stale-proof");
    expect(fetch).toHaveBeenCalledTimes(1);
    const init = fetch.mock.calls[0]?.[1];
    assert.isDefined(init);
    expect(new Headers(init.headers).get("x-clips-comment-token")).toBe(
      "fake-renewed-proof",
    );
    expect(onAdded).toHaveBeenCalledTimes(1);
    expect(isOpen()).toBe(false);
    reopen();
    expect(bar().alert).toBeNull();
    expect(boxText(bar().composer)).toBe("");
  });

  it("sends a fullscreen comment once however often send repeats, the composer closes and reopens, or the player leaves fullscreen before it settles", async () => {
    let completeRenewal!: (token: string) => void;
    const renewal = new Promise<string>((resolve) => {
      completeRenewal = resolve;
    });
    const getCommentAccessToken = vi.fn(() => renewal);
    let completeRequest!: () => void;
    const request = new Promise<void>((resolve) => {
      completeRequest = resolve;
    });
    const fetch = vi.fn<typeof globalThis.fetch>(async () => {
      await request;
      return new Response(JSON.stringify({ id: "comment-2" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetch);
    const onAdded = vi.fn();
    const { player, setFullscreen, bar, isOpen, close, reopen } =
      renderFullscreenCommentPage({
        recordingId: "recording-1",
        atMs: 12000,
        onAdded,
        onClose: vi.fn(),
        commentAccessToken: "fake-expired-proof",
        getCommentAccessToken,
      });
    const pressSend = (modifier: "ctrlKey" | "metaKey") =>
      bar().composer.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          [modifier]: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    replaceBoxText(bar().composer, "Fake fullscreen comment");

    // Same tick, before React Query publishes the pending state.
    await act(async () => {
      pressSend("ctrlKey");
      bar().send.click();
      pressSend("metaKey");
    });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(bar().send.disabled).toBe(true);
    await act(async () => {
      pressSend("ctrlKey");
    });
    const resend = async () => {
      expect(boxText(bar().composer)).toBe("Fake fullscreen comment");
      expect(bar().send.disabled).toBe(true);
      await act(async () => {
        pressSend("ctrlKey");
        bar().send.click();
        pressSend("metaKey");
      });
    };
    for (const fullscreen of [false, true]) {
      setFullscreen(fullscreen);
      expect(player.contains(bar().composer)).toBe(fullscreen);
      await resend();
    }
    for (const how of ["Cancel", "Escape"] as const) {
      close(how);
      expect(isOpen()).toBe(false);
      reopen();
      await resend();
    }
    expect(getCommentAccessToken).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();

    await act(async () => {
      completeRenewal("fake-fresh-proof");
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    setFullscreen(false);
    await resend();
    close("Escape");
    reopen();
    await resend();
    expect(isOpen()).toBe(true);

    await act(async () => {
      completeRequest();
    });
    expect(getCommentAccessToken).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(
      new Headers(fetch.mock.calls[0]?.[1]?.headers).get(
        "x-clips-comment-token",
      ),
    ).toBe("fake-fresh-proof");
    expect(onAdded).toHaveBeenCalledTimes(1);
    expect(isOpen()).toBe(false);
    reopen();
    expect(boxText(bar().composer)).toBe("");
    expect(bar().alert).toBeNull();

    replaceBoxText(bar().composer, "Fake follow-up comment");
    await act(async () => {
      pressSend("ctrlKey");
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    const firstKey = JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))
      .idempotencyKey as unknown;
    expect(JSON.parse(String(fetch.mock.calls[1]?.[1]?.body))).toEqual({
      recordingId: "recording-1",
      content: "Fake follow-up comment",
      videoTimestampMs: 12000,
      idempotencyKey: expect.any(String),
    });
    expect(
      JSON.parse(String(fetch.mock.calls[1]?.[1]?.body)).idempotencyKey,
    ).not.toBe(firstKey);
    expect(onAdded).toHaveBeenCalledTimes(2);
  });

  it.each(["Cancel", "Escape"] as const)(
    "finishes a comment closed with %s while it sends, and reopens without the posted draft",
    async (how) => {
      let completeRenewal!: (token: string) => void;
      const renewal = new Promise<string>((resolve) => {
        completeRenewal = resolve;
      });
      let completeRequest!: () => void;
      const request = new Promise<void>((resolve) => {
        completeRequest = resolve;
      });
      const fetch = vi.fn<typeof globalThis.fetch>(async () => {
        await request;
        return new Response(JSON.stringify({ id: "comment-2" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      });
      vi.stubGlobal("fetch", fetch);
      const onAdded = vi.fn();
      const { bar, isOpen, close, reopen } = renderFullscreenCommentPage({
        recordingId: "recording-1",
        atMs: 12000,
        initialDraft: "Fake fullscreen comment",
        onAdded,
        onClose: vi.fn(),
        commentAccessToken: "fake-expired-proof",
        getCommentAccessToken: () => renewal,
      });
      await act(async () => {
        bar().send.click();
      });
      close(how);
      await act(async () => {
        completeRenewal("fake-fresh-proof");
      });
      expect(fetch).toHaveBeenCalledTimes(1);
      await act(async () => {
        completeRequest();
      });
      expect(onAdded).toHaveBeenCalledTimes(1);
      expect(isOpen()).toBe(false);

      reopen();
      expect(boxText(bar().composer)).toBe("");
      expect(bar().alert).toBeNull();
      await act(async () => {
        bar().send.click();
      });
      expect(fetch).toHaveBeenCalledTimes(1);
    },
  );

  it.each(["stays open", "Cancel", "Escape", "leaves fullscreen"] as const)(
    "keeps text typed while a fullscreen comment sends unsent after it posts, then sends it next (%s)",
    async (meanwhile) => {
      let completeRenewal!: (token: string) => void;
      const renewal = new Promise<string>((resolve) => {
        completeRenewal = resolve;
      });
      const getCommentAccessToken = vi.fn(() => renewal);
      let completeRequest!: () => void;
      const request = new Promise<void>((resolve) => {
        completeRequest = resolve;
      });
      const fetch = vi.fn<typeof globalThis.fetch>(async () => {
        await request;
        return new Response(JSON.stringify({ id: "comment-2" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      });
      vi.stubGlobal("fetch", fetch);
      const onAdded = vi.fn();
      const { player, setFullscreen, bar, isOpen, close, reopen } =
        renderFullscreenCommentPage({
          recordingId: "recording-1",
          atMs: 12000,
          initialDraft: "Fake first comment",
          onAdded,
          onClose: vi.fn(),
          commentAccessToken: "fake-expired-proof",
          getCommentAccessToken,
        });
      const sentContent = (call: number) =>
        JSON.parse(String(fetch.mock.calls[call]?.[1]?.body)).content;
      await act(async () => {
        bar().send.click();
      });
      replaceBoxText(bar().composer, "Fake follow-up comment");
      if (meanwhile === "leaves fullscreen") {
        setFullscreen(false);
        expect(player.contains(bar().composer)).toBe(false);
      } else if (meanwhile !== "stays open") {
        close(meanwhile);
        expect(isOpen()).toBe(false);
      }

      await act(async () => {
        completeRenewal("fake-fresh-proof");
      });
      await act(async () => {
        completeRequest();
      });
      // React Query publishes the settled state to render a tick later.
      await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(sentContent(0)).toBe("Fake first comment");
      expect(onAdded).toHaveBeenCalledTimes(1);
      if (meanwhile === "Cancel" || meanwhile === "Escape") {
        expect(isOpen()).toBe(false);
        reopen();
      }
      expect(isOpen()).toBe(true);
      expect(boxText(bar().composer)).toBe("Fake follow-up comment");
      expect(bar().alert).toBeNull();
      expect(bar().send.disabled).toBe(false);

      await act(async () => {
        bar().send.click();
      });
      expect(getCommentAccessToken).toHaveBeenCalledTimes(2);
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(sentContent(1)).toBe("Fake follow-up comment");
      expect(onAdded).toHaveBeenCalledTimes(2);
      expect(isOpen()).toBe(false);
      reopen();
      expect(boxText(bar().composer)).toBe("");
    },
  );

  it.each(["renewal", "request"] as const)(
    "keeps a fullscreen comment that fails behind newer typing beside it, to retry at its own time without touching the newer draft, through fullscreen changes and closing (%s fails)",
    async (failing) => {
      const transport = deferredCommentTransport();
      let playheadMs = 12_000;
      const onAdded = vi.fn();
      const onClose = vi.fn();
      const { player, setFullscreen, bar, isOpen, close, reopen } =
        renderFullscreenCommentPage({
          recordingId: "recording-1",
          atMs: playheadMs,
          getPlayheadMs: () => playheadMs,
          initialDraft: "Fake first comment",
          onAdded,
          onClose,
          commentAccessToken: "fake-stale-proof",
          getCommentAccessToken: transport.getCommentAccessToken,
        });
      await act(async () => {
        bar().send.click();
      });
      replaceBoxText(bar().composer, "Fake newer draft");
      if (failing === "renewal") {
        await transport.renew(new Error("fake password changed"));
      } else {
        await transport.renew("fake-fresh-proof");
        expect(transport.fetch).toHaveBeenCalledTimes(1);
        await transport.respond(403);
      }
      const posts = failing === "renewal" ? 0 : 1;
      const expectBoth = (fullscreen: boolean) => {
        expect(player.contains(bar().composer)).toBe(fullscreen);
        expect(boxText(bar().composer)).toBe("Fake newer draft");
        expect(bar().send.disabled).toBe(false);
        expectFailedBarComment("Fake first comment", "0:12");
        expect(pageAlerts()).toHaveLength(1);
      };

      expectBoth(true);
      expect(transport.fetch).toHaveBeenCalledTimes(posts);
      expect(onAdded).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      setFullscreen(false);
      expectBoth(false);
      close("Cancel");
      expect(isOpen()).toBe(false);
      playheadMs = 50_000;
      reopen();
      expect(bar().send.textContent.trim()).toBe(
        "commentsPanel.commentAt 0:50",
      );
      expectBoth(false);
      setFullscreen(true);
      close("Escape");
      expect(isOpen()).toBe(false);
      reopen();
      expectBoth(true);

      // Same tick, before React Query publishes the pending state.
      await act(async () => {
        failedBarCommentButton(
          "Fake first comment",
          "libraryGrid.retry",
        )?.click();
        bar().send.click();
        failedBarCommentButton(
          "Fake first comment",
          "libraryGrid.retry",
        )?.click();
      });
      await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
      expect(transport.getCommentAccessToken).toHaveBeenCalledTimes(2);
      expect(transport.getCommentAccessToken).toHaveBeenLastCalledWith(
        failing === "renewal" ? "fake-stale-proof" : "fake-fresh-proof",
      );
      expect(bar().send.disabled).toBe(true);
      expect(pageAlerts()).toHaveLength(0);
      await transport.renew("fake-retry-proof");
      expect(transport.fetch).toHaveBeenCalledTimes(posts + 1);
      expect(transport.sent(posts)).toEqual({
        token: "fake-retry-proof",
        body: {
          recordingId: "recording-1",
          content: "Fake first comment",
          videoTimestampMs: 12_000,
          idempotencyKey: expect.any(String),
        },
      });
      expect(transport.sent(posts).body.idempotencyKey).toBe(
        transport.sent(0).body.idempotencyKey,
      );
      await transport.respond(200);
      expect(onAdded).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(2);
      expect(isOpen()).toBe(true);
      expect(boxText(bar().composer)).toBe("Fake newer draft");
      expect(failedBarComment("Fake first comment")).toBeUndefined();
      expect(pageAlerts()).toHaveLength(0);

      await act(async () => {
        bar().send.click();
      });
      await transport.renew("fake-next-proof");
      expect(transport.sent(posts + 1)).toEqual({
        token: "fake-next-proof",
        body: {
          recordingId: "recording-1",
          content: "Fake newer draft",
          videoTimestampMs: 50_000,
          idempotencyKey: expect.any(String),
        },
      });
      expect(transport.sent(posts + 1).body.idempotencyKey).not.toBe(
        transport.sent(posts).body.idempotencyKey,
      );
      await transport.respond(200);
      expect(onAdded).toHaveBeenCalledTimes(2);
      expect(isOpen()).toBe(false);
      reopen();
      expect(boxText(bar().composer)).toBe("");
    },
  );

  it.each([
    { composer: "unchanged", draft: "Fake first comment", row: false },
    { composer: "cleared", draft: "", row: true },
  ])(
    "shows a fullscreen comment that fails in one place, the composer while it still holds the text and otherwise a row to retry ($composer)",
    async ({ draft, row }) => {
      const transport = deferredCommentTransport();
      const { bar } = renderFullscreenCommentPage({
        recordingId: "recording-1",
        atMs: 12_000,
        initialDraft: "Fake first comment",
        onClose: vi.fn(),
        commentAccessToken: "fake-stale-proof",
        getCommentAccessToken: transport.getCommentAccessToken,
      });
      await act(async () => {
        bar().send.click();
      });
      replaceBoxText(bar().composer, draft);
      await transport.renew(new Error("fake password changed"));

      expect(boxText(bar().composer)).toBe(draft);
      expect(pageAlerts()).toHaveLength(1);
      expect(Boolean(failedBarComment("Fake first comment"))).toBe(row);
      expect(
        Boolean(
          failedBarCommentButton("Fake first comment", "libraryGrid.retry"),
        ),
      ).toBe(row);
      if (row) expectFailedBarComment("Fake first comment", "0:12");
    },
  );

  it("keeps a fullscreen comment that fails behind newer typing, and the composer, above the player's playback comments, which stay once it closes", async () => {
    const transport = deferredCommentTransport();
    const { player, bar, isOpen, close } = renderFullscreenCommentPage({
      recordingId: "recording-1",
      atMs: 12_000,
      initialDraft: "Fake first comment",
      onClose: vi.fn(),
      commentAccessToken: "fake-stale-proof",
      getCommentAccessToken: transport.getCommentAccessToken,
      playbackComments: [
        {
          id: "comment-playing",
          content: "Fake playback comment",
          videoTimestampMs: 12_000,
          authorName: "Author",
        },
      ],
    });
    await act(async () => {
      bar().send.click();
    });
    replaceBoxText(bar().composer, "Fake newer draft");
    await transport.renew(new Error("fake password changed"));
    expectFailedBarComment("Fake first comment", "0:12");
    const playbackComments = () =>
      player.querySelector("[data-player-playback-comment]");
    expect(playbackComments()?.textContent).toContain("Fake playback comment");

    for (const control of [
      failedBarCommentButton("Fake first comment", "libraryGrid.retry"),
      failedBarCommentButton("Fake first comment", "commentsPanel.delete"),
      bar().composer,
      bar().send,
    ]) {
      expect(playerLayer(player, control)).toBeGreaterThan(
        playerLayer(player, playbackComments()),
      );
    }

    close("Cancel");
    expect(isOpen()).toBe(false);
    expect(playbackComments()?.textContent).toContain("Fake playback comment");
  });

  it("keeps fullscreen comments that fail behind newer typing apart, lists one that fails again once, and deletes one without a request", async () => {
    const transport = deferredCommentTransport();
    let playheadMs = 12_000;
    const onAdded = vi.fn();
    const { bar, close, reopen } = renderFullscreenCommentPage({
      recordingId: "recording-1",
      atMs: playheadMs,
      getPlayheadMs: () => playheadMs,
      initialDraft: "Fake first comment",
      onAdded,
      onClose: vi.fn(),
      commentAccessToken: "fake-stale-proof",
      getCommentAccessToken: transport.getCommentAccessToken,
    });
    const sendThenType = async (newer: string) => {
      await act(async () => {
        bar().send.click();
      });
      replaceBoxText(bar().composer, newer);
    };
    const rows = () => document.body.querySelectorAll("li");

    await sendThenType("Fake second comment");
    await transport.renew(new Error("fake password changed"));
    close("Escape");
    playheadMs = 20_000;
    reopen();
    await sendThenType("Fake third draft");
    await transport.renew("fake-fresh-proof");
    await transport.respond(403);

    expect(boxText(bar().composer)).toBe("Fake third draft");
    expect(rows()).toHaveLength(2);
    expectFailedBarComment("Fake first comment", "0:12");
    expectFailedBarComment("Fake second comment", "0:20");
    expect(pageAlerts()).toHaveLength(2);

    await act(async () => {
      failedBarCommentButton(
        "Fake first comment",
        "libraryGrid.retry",
      )?.click();
    });
    await transport.renew(new Error("fake password changed again"));
    expect(boxText(bar().composer)).toBe("Fake third draft");
    expect(rows()).toHaveLength(2);
    expectFailedBarComment("Fake first comment", "0:12");
    expectFailedBarComment("Fake second comment", "0:20");

    await act(async () => {
      failedBarCommentButton(
        "Fake first comment",
        "commentsPanel.delete",
      )?.click();
    });
    expect(failedBarComment("Fake first comment")).toBeUndefined();
    expect(rows()).toHaveLength(1);
    expect(transport.getCommentAccessToken).toHaveBeenCalledTimes(3);
    expect(transport.fetch).toHaveBeenCalledTimes(1);

    await act(async () => {
      failedBarCommentButton(
        "Fake second comment",
        "libraryGrid.retry",
      )?.click();
    });
    await transport.renew("fake-retry-proof");
    expect(transport.sent(1)).toEqual({
      token: "fake-retry-proof",
      body: {
        recordingId: "recording-1",
        content: "Fake second comment",
        videoTimestampMs: 20_000,
        idempotencyKey: transport.sent(0).body.idempotencyKey,
      },
    });
    expect(transport.sent(0).body).toMatchObject({
      content: "Fake second comment",
      idempotencyKey: expect.any(String),
    });
    await transport.respond(200);
    expect(onAdded).toHaveBeenCalledTimes(1);
    expect(rows()).toHaveLength(0);
    expect(pageAlerts()).toHaveLength(0);
    expect(boxText(bar().composer)).toBe("Fake third draft");
  });

  it("sends a fullscreen comment that failed again with its first key, and edited text with a new one", async () => {
    const transport = deferredCommentTransport();
    const { bar } = renderFullscreenCommentPage({
      recordingId: "recording-1",
      atMs: 12_000,
      initialDraft: "Fake lost reply comment",
      onAdded: vi.fn(),
      onClose: vi.fn(),
      commentAccessToken: "fake-proof",
      getCommentAccessToken: transport.getCommentAccessToken,
    });
    const sendAndFail = async (status: number) => {
      await act(async () => {
        bar().send.click();
      });
      await transport.renew("fake-proof");
      await transport.respond(status);
    };

    await sendAndFail(500);
    expect(bar().alert?.textContent).toBe("notificationsRoute.sendFailed");
    expect(boxText(bar().composer)).toBe("Fake lost reply comment");
    await sendAndFail(500);
    replaceBoxText(bar().composer, "Fake edited comment");
    await sendAndFail(200);

    const keys = [0, 1, 2].map(
      (call) => transport.sent(call).body.idempotencyKey as unknown,
    );
    expect(keys[0]).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
    expect(keys[2]).not.toBe(keys[0]);
    expect(transport.sent(2).body.content).toBe("Fake edited comment");
  });

  it("closes a fullscreen comment whose resend finds it already posted and since changed", async () => {
    const transport = deferredCommentTransport();
    const onAdded = vi.fn();
    const onClose = vi.fn();
    const { bar } = renderFullscreenCommentPage({
      recordingId: "recording-1",
      atMs: 12_000,
      initialDraft: "Fake lost reply comment",
      onAdded,
      onClose,
      commentAccessToken: "fake-proof",
      getCommentAccessToken: transport.getCommentAccessToken,
    });
    const send = async (status: number, body?: unknown) => {
      await act(async () => {
        bar().send.click();
      });
      await transport.renew("fake-proof");
      await transport.respond(status, body);
    };

    await send(500);
    expect(bar().alert?.textContent).toBe("notificationsRoute.sendFailed");
    await send(409, {
      error: "Fake key already used",
      errorCode: "comment_key_used",
    });

    expect(transport.sent(1).body.idempotencyKey).toBe(
      transport.sent(0).body.idempotencyKey,
    );
    expect(onAdded).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(pageAlerts()).toHaveLength(0);
  });

  it.each(["comment", "reply"] as const)(
    "sends a %s put back in its box after a failed send with its first key, and edited text with a new one",
    async (kind) => {
      act(() => root.render(null));
      actionMocks.realMutations = true;
      onTestFinished(() => {
        actionMocks.realMutations = false;
      });
      const transport = deferredCommentTransport();
      renderPanel();
      if (kind === "reply") {
        const reply = Array.from(container.querySelectorAll("button")).find(
          (button) => button.textContent.trim() === "commentsPanel.reply",
        );
        assert.isDefined(reply);
        act(() => reply.click());
      }
      const composer = () =>
        findCommentBox(
          kind === "reply"
            ? "commentsPanel.writeReply"
            : "commentsPanel.leaveComment",
          container,
        );
      const sendAndFail = async (status: number) => {
        await act(async () => {
          sendButton(
            kind === "reply"
              ? "commentsPanel.reply"
              : "commentsPanel.commentButton",
            container,
          )?.click();
        });
        await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
        await transport.respond(status);
      };
      const field = composer();
      assert.isNotNull(field);
      replaceBoxText(field, "Fake lost reply comment");

      await sendAndFail(500);
      expect(boxText(composer())).toBe("Fake lost reply comment");
      await sendAndFail(500);
      const edited = composer();
      assert.isNotNull(edited);
      expect(boxText(edited)).toBe("Fake lost reply comment");
      replaceBoxText(edited, "Fake edited comment");
      await sendAndFail(200);

      expect(transport.fetch).toHaveBeenCalledTimes(3);
      const keys = [0, 1, 2].map(
        (call) => transport.sent(call).body.idempotencyKey as unknown,
      );
      expect(keys[0]).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
      expect(keys[1]).toBe(keys[0]);
      expect(keys[2]).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
      expect(keys[2]).not.toBe(keys[0]);
      expect(transport.sent(2).body.content).toBe("Fake edited comment");
    },
  );

  it("shows a resent comment once when a share read already brought in the saved copy", async () => {
    act(() => root.render(null));
    actionMocks.realMutations = true;
    onTestFinished(() => {
      actionMocks.realMutations = false;
    });
    const transport = deferredCommentTransport();
    renderPanel();
    const send = async () => {
      await act(async () => {
        sendButton("commentsPanel.commentButton", container)?.click();
      });
      await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    };
    const field = findCommentBox("commentsPanel.leaveComment", container);
    assert.isNotNull(field);
    replaceBoxText(field, "Fake lost reply comment");
    await send();
    await transport.respond(500);
    renderPanel("viewer@example.com", [
      rootComment,
      {
        ...rootComment,
        id: "comment-sent",
        threadId: "comment-sent",
        authorEmail: "viewer@example.com",
        authorName: "Viewer",
        content: "Fake lost reply comment",
      },
    ]);
    await send();
    await transport.respond(200);

    expect(transport.sent(1).body.idempotencyKey).toBe(
      transport.sent(0).body.idempotencyKey,
    );
    expect(
      container.textContent.split("Fake lost reply comment").length - 1,
    ).toBe(1);
  });

  it("clears a comment whose resend finds it already posted and since changed, without a failure toast", async () => {
    act(() => root.render(null));
    actionMocks.realMutations = true;
    const failures = vi.fn();
    window.addEventListener("agent-native:write-failure", failures);
    onTestFinished(() => {
      actionMocks.realMutations = false;
      window.removeEventListener("agent-native:write-failure", failures);
    });
    const transport = deferredCommentTransport();
    renderPanel();
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");
    const send = async (status: number, body?: unknown) => {
      await act(async () => {
        sendButton("commentsPanel.commentButton", container)?.click();
      });
      await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
      await transport.respond(status, body);
    };
    const field = findCommentBox("commentsPanel.leaveComment", container);
    assert.isNotNull(field);
    replaceBoxText(field, "Fake lost reply comment");

    await send(500);
    expect(failures).toHaveBeenCalledTimes(1);
    expect(
      boxText(findCommentBox("commentsPanel.leaveComment", container)),
    ).toBe("Fake lost reply comment");
    await send(409, {
      error: "Fake key already used",
      errorCode: "comment_key_used",
    });

    expect(transport.sent(1).body.idempotencyKey).toBe(
      transport.sent(0).body.idempotencyKey,
    );
    expect(failures).toHaveBeenCalledTimes(1);
    expect(
      boxText(findCommentBox("commentsPanel.leaveComment", container)),
    ).toBe("");
    expect(container.textContent).not.toContain("Fake lost reply comment");
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["recording", "recording-1"],
    });
  });

  it.each(["active", "resumed"])(
    "renews expired proof before a %s viewer submits",
    async (mode) => {
      vi.useFakeTimers();
      onTestFinished(() => {
        vi.useRealTimers();
      });
      const refresh = vi.fn();
      function UnlockedShare() {
        const [token, setToken] = React.useState("fake-initial-proof");
        const renew = React.useCallback(async () => {
          refresh();
          setToken(`fake-renewed-proof-${refresh.mock.calls.length}`);
        }, []);
        useCommentAccessRefresh(token, renew);
        return (
          <CommentsPanel
            recordingId="recording-1"
            comments={[
              {
                ...rootComment,
                emojiReactionsJson: JSON.stringify({
                  "👍": ["other@example.com"],
                }),
              },
            ]}
            currentMs={0}
            currentUserEmail="viewer@example.com"
            enableComments
            canComment
            onSeek={vi.fn()}
            queryKey={["recording", "recording-1"]}
            commentAccessToken={token}
          />
        );
      }
      act(() =>
        root.render(
          <QueryClientProvider client={queryClient}>
            <UnlockedShare />
          </QueryClientProvider>,
        ),
      );
      if (mode === "active") {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(660_000);
        });
      } else {
        vi.setSystemTime(Date.now() + 660_000);
        await act(async () => {
          window.dispatchEvent(new Event("focus"));
        });
      }
      expect(refresh).toHaveBeenCalledTimes(mode === "active" ? 2 : 1);
      const reaction = container.querySelector<HTMLButtonElement>(
        "button[aria-pressed]",
      );
      expect(reaction).not.toBeNull();
      act(() => reaction?.click());
      expect(actionMocks.requests).toHaveBeenLastCalledWith(
        "react-to-comment",
        { commentId: "comment-1", emoji: "👍" },
        {
          "x-clips-comment-token": `fake-renewed-proof-${mode === "active" ? 2 : 1}`,
        },
      );
    },
  );

  it("renders comment URLs as safe external links without including punctuation", () => {
    const absoluteUrl = container.querySelector<HTMLAnchorElement>(
      'a[href="https://example.com/docs?item=1"]',
    );
    const wwwUrl = container.querySelector<HTMLAnchorElement>(
      'a[href="https://www.example.org/help"]',
    );

    expect(absoluteUrl?.textContent).toBe("https://example.com/docs?item=1");
    expect(absoluteUrl?.target).toBe("_blank");
    expect(absoluteUrl?.rel).toBe("noopener noreferrer");
    expect(wwwUrl?.textContent).toBe("www.example.org/help");
    expect(container.textContent).toContain("www.example.org/help.");
  });

  it("keeps reactions on one compact action row as secondary buttons", () => {
    renderPanel("viewer@example.com", [
      {
        ...rootComment,
        emojiReactionsJson: JSON.stringify({
          "👍": ["viewer@example.com"],
          "💡": ["other@example.com"],
        }),
      },
    ]);

    const actionRow = container.querySelector<HTMLElement>(
      "[data-comment-actions]",
    );
    const reactionButtons = actionRow?.querySelectorAll<HTMLButtonElement>(
      'button[aria-pressed="true"], button[aria-pressed="false"]',
    );

    expect(actionRow?.className).toContain("flex-nowrap");
    expect(reactionButtons).toHaveLength(2);
    expect(reactionButtons?.[0].className).toContain("bg-secondary");
    expect(reactionButtons?.[0].className).toContain("h-7");
    expect(reactionButtons?.[1].className).toContain("bg-secondary");
    act(() => reactionButtons?.[0].click());
    expect(actionMocks.otherMutation).toHaveBeenCalledWith({
      commentId: "comment-1",
      emoji: "👍",
    });
  });

  it("gives comment actions shadcn hover feedback", () => {
    const replyButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "commentsPanel.reply",
    );
    const reactionButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="commentsPanel.react"]',
    );

    expect(replyButton?.className).toContain("hover:bg-accent");
    expect(replyButton?.className).toContain("hover:text-accent-foreground");
    expect(reactionButton?.className).toContain("hover:bg-accent");
    expect(reactionButton?.className).toContain("hover:text-accent-foreground");

    renderPanel("author@example.com");
    const menuTrigger = container.querySelector<HTMLButtonElement>(
      '[data-comment-actions] [aria-label="commentsPanel.moreActions"]',
    );
    expect(menuTrigger?.className).toContain("hover:bg-accent");
    expect(menuTrigger?.className).toContain("hover:text-accent-foreground");
  });

  it("marks a resolved thread and offers no reply into it", () => {
    renderPanel("viewer@example.com", [
      { ...rootComment, resolved: true },
      {
        ...rootComment,
        id: "reply-1",
        parentId: rootComment.id,
        content: "Replied before it was resolved",
        resolved: true,
        createdAt: "2026-07-10T12:01:00.000Z",
      },
    ]);
    const buttons = Array.from(container.querySelectorAll("button"), (button) =>
      button.textContent.trim(),
    );

    expect(container.textContent).toContain("commentsPanel.resolved");
    expect(container.textContent).toContain("Replied before it was resolved");
    expect(container.querySelector(".opacity-60")).toBeNull();
    expect(container.querySelectorAll("[data-comment-actions]")).toHaveLength(
      2,
    );
    expect(buttons).not.toContain("commentsPanel.reply");
    expect(buttons).not.toContain("commentsPanel.unresolve");
  });

  it("lets the author resolve a root, hides replies, and restores it if the save fails", async () => {
    renderPanel(rootComment.authorEmail, [
      rootComment,
      {
        ...rootComment,
        id: "reply-1",
        parentId: rootComment.id,
        content: "A reply",
      },
    ]);
    const buttons = (label: string) =>
      Array.from(container.querySelectorAll("button")).filter(
        (button) => button.textContent.trim() === label,
      );
    expect(buttons("commentsPanel.resolve")).toHaveLength(1);
    await pressCommentButton(rootComment.content, "commentsPanel.resolve");
    const vars = { id: rootComment.id, resolved: true };
    expect(actionMocks.requests).toHaveBeenCalledWith(
      "resolve-comment",
      vars,
      undefined,
    );
    expect(buttons("commentsPanel.reply")).toHaveLength(0);
    expect(buttons("commentsPanel.unresolve")).toHaveLength(1);
    expect(container.textContent).toContain("A reply");
    await act(async () => {
      actionMocks.mutationOptions
        .get("resolve-comment")
        .onError(new Error("save failed"), vars, undefined);
    });
    expect(buttons("commentsPanel.resolve")).toHaveLength(1);
    expect(buttons("commentsPanel.reply").length).toBeGreaterThan(0);
  });

  it("offers Resolve on another person's thread only to signed-in editors when comments are enabled", () => {
    const offered = () =>
      Array.from(container.querySelectorAll("button")).some(
        (button) => button.textContent.trim() === "commentsPanel.resolve",
      );
    expect(offered()).toBe(false);
    renderPanel(
      "editor@example.com",
      [rootComment],
      "share",
      true,
      undefined,
      undefined,
      true,
    );
    expect(offered()).toBe(true);
    renderPanel(
      "editor@example.com",
      [rootComment],
      "share",
      false,
      undefined,
      undefined,
      true,
    );
    expect(offered()).toBe(false);
    renderPanel("", [rootComment], "share", true, undefined, undefined, true);
    expect(offered()).toBe(false);
  });

  it("lets the thread's author reopen it, and then reply", async () => {
    renderPanel("author@example.com", [{ ...rootComment, resolved: true }]);
    const button = (label: string) =>
      Array.from(container.querySelectorAll("button")).find(
        (candidate) => candidate.textContent.trim() === label,
      );
    expect(button("commentsPanel.reply")).toBeUndefined();

    act(() => button("commentsPanel.unresolve")?.click());
    expect(actionMocks.requests).toHaveBeenCalledWith(
      "resolve-comment",
      { id: rootComment.id, resolved: false },
      undefined,
    );
    await act(async () => {
      await actionMocks.mutationOptions
        .get("resolve-comment")
        .onMutate({ id: rootComment.id, resolved: false });
    });

    expect(container.textContent).not.toContain("commentsPanel.resolved");
    expect(button("commentsPanel.unresolve")).toBeUndefined();
    expect(button("commentsPanel.reply")).toBeDefined();
  });

  it("offers Reopen on someone else's thread only to the recording's editors", () => {
    const resolved = [{ ...rootComment, resolved: true }];
    const reopenOffered = () =>
      Array.from(container.querySelectorAll("button")).some(
        (button) => button.textContent.trim() === "commentsPanel.unresolve",
      );

    renderPanel("viewer@example.com", resolved);
    expect(reopenOffered()).toBe(false);
    renderPanel(
      "editor@example.com",
      resolved,
      "share",
      true,
      undefined,
      undefined,
      true,
    );
    expect(reopenOffered()).toBe(true);
    renderPanel(
      "editor@example.com",
      resolved,
      "share",
      false,
      undefined,
      undefined,
      true,
    );
    expect(reopenOffered()).toBe(false);
    renderPanel("", resolved, "share", true, undefined, undefined, true);
    expect(reopenOffered()).toBe(false);
  });

  it("shows the thread resolved again when reopening it fails", async () => {
    renderPanel("author@example.com", [{ ...rootComment, resolved: true }]);
    const options = actionMocks.mutationOptions.get("resolve-comment");
    expect(options).toBeDefined();
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");

    await act(async () => {
      await options.onMutate({ id: rootComment.id, resolved: false });
    });
    expect(container.textContent).not.toContain("commentsPanel.resolved");

    await act(async () => {
      options.onError?.(
        new Error("reopen failed"),
        { id: rootComment.id, resolved: false },
        undefined,
      );
      await Promise.resolve();
    });

    expect(container.textContent).toContain("commentsPanel.resolved");
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["recording", "recording-1"],
    });
  });

  it("puts the conversation's comment box beside the viewer's avatar", () => {
    const composer = findCommentBox("commentsPanel.leaveComment", container);
    assert.isNotNull(composer);
    const form = composer.closest("form");
    assert.isNotNull(form);

    expect(composer.closest("[data-review-composer-field]")).not.toBeNull();
    expect(form.previousElementSibling?.textContent).toBe("V");
    expect(
      form.querySelector('button[aria-label="commentsPanel.react"]'),
    ).toBeNull();
    expect(
      form.querySelector('button[aria-label="commentsPanel.reply"]'),
    ).toBeNull();
    expect(sendButton("commentsPanel.commentButton", form)).not.toBeNull();
  });

  it("docks the inline composer below the feed with a compact arrow action", () => {
    renderPanel("viewer@example.com", [rootComment], "inline");

    const composer = findCommentBox("commentsPanel.leaveComment", container);
    assert.isNotNull(composer);
    const field = composer.closest("[data-review-composer-field]");
    const comment = Array.from(container.querySelectorAll("p")).find(
      (element) => element.textContent?.includes("Please take a look"),
    );

    expect(field).not.toBeNull();
    expect(
      field?.querySelector('button[aria-label="commentsPanel.react"]'),
    ).toBeNull();
    expect(
      field?.querySelector('button[aria-label="commentsPanel.reply"]'),
    ).toBeNull();
    expect(composer.closest(".comment-widget-shadow")).not.toBeNull();
    const composerDock = composer.closest(".shrink-0");
    expect(composerDock?.className).toContain("relative");
    expect(composerDock?.className).toContain("z-10");
    expect(composerDock?.className).toContain("bg-transparent");
    expect(composerDock?.className).toContain("-mt-16");
    expect(composerDock?.className).toContain("pt-16");
    expect(composerDock?.className).toContain("pointer-events-none");
    const fade = composerDock?.querySelector('[aria-hidden="true"]');
    expect(fade?.className).toContain("absolute");
    expect(fade?.className).toContain("top-0");
    expect(fade?.className).toContain("z-0");
    expect(fade?.className).toContain("bg-gradient-to-b");
    expect(fade?.className).toContain("lg:to-background");
    expect(composerDock?.lastElementChild?.className).toContain(
      "pointer-events-auto",
    );
    expect(composerDock?.lastElementChild?.className).toContain(
      "relative z-10",
    );
    expect(composerDock?.lastElementChild?.className).toContain(
      "bg-background",
    );
    expect(composerDock?.className).not.toContain("border-t");
    const submit = sendButton("commentsPanel.commentButton", container);
    expect(submit?.className).toContain("size-[22px]");
    expect(submit?.querySelector(".tabler-icon-arrow-up")).not.toBeNull();
    expect(submit?.disabled).toBe(true);
    expect(comment).toBeDefined();
    expect(
      (comment as Node).compareDocumentPosition(composer) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    replaceBoxText(composer, "A new comment");

    expect(submit?.disabled).toBe(false);
    expect(container.querySelector("kbd")).toBeNull();
  });

  it("keeps inline comments scrollable with the composer available, at every width", () => {
    renderPanel("viewer@example.com", [rootComment], "inline");

    const panel = container.firstElementChild as HTMLElement | null;
    const listRegion = container.querySelector("ul")?.parentElement;
    const commentList = container.querySelector("ul");

    expect(panel?.className).toContain("h-full");
    expect(panel?.className).not.toMatch(/\blg:h-full\b/);
    expect(listRegion?.className).toContain("overflow-y-auto");
    expect(listRegion?.className).not.toMatch(/\blg:overflow-y-auto\b/);
    expect(listRegion?.className).toContain("overscroll-contain");
    expect(listRegion?.className).not.toMatch(/\blg:overscroll-contain\b/);
    expect(commentList?.className).toContain("pb-16");
    expect(
      Array.from(commentList?.querySelectorAll(":scope > li") ?? []).every(
        (item) => !item.className.includes("min-h-[140px]"),
      ),
    ).toBe(true);
    expect(
      Array.from(container.querySelectorAll("[data-comment-actions]")).length,
    ).toBeGreaterThan(0);
  });

  it("scrolls the default (sidebar) preset at every width too", () => {
    renderPanel("viewer@example.com", [rootComment], "default");

    const listRegion = container.querySelector("ul")?.parentElement;

    expect(listRegion?.className).toContain("overflow-y-auto");
    expect(listRegion?.className).not.toMatch(/\blg:overflow-y-auto\b/);
  });

  it("shows a clear sign-in action for a signed-out viewer", () => {
    const onUnauthenticated = vi.fn();

    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <CommentsPanel
            recordingId="recording-1"
            comments={[rootComment]}
            currentMs={34_000}
            enableComments
            canComment={false}
            onSeek={vi.fn()}
            onUnauthenticated={onUnauthenticated}
            queryKey={["recording", "recording-1"]}
            presentation="inline"
          />
        </QueryClientProvider>,
      );
    });

    const signInButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("commentsPanel.signInToComment"),
    );

    expect(signInButton).toBeDefined();
    expect(signInButton?.className).toContain("justify-start");
    expect(signInButton?.querySelector("span.rounded-xl")).toBeNull();
    expect(signInButton?.querySelector("svg")).toBeNull();
    expect(findCommentBox("commentsPanel.leaveComment", container)).toBeNull();
    expect(container.textContent).not.toContain("commentsPanel.beFirst");
    act(() => signInButton?.click());
    expect(onUnauthenticated).toHaveBeenCalledWith("comment");
  });

  it("offers all Clips reactions through the shared picker", async () => {
    const trigger = container.querySelector<HTMLButtonElement>(
      '[data-review-reaction-bar] button[aria-label="commentsPanel.react"]',
    );
    await openMenu(trigger);
    const choices = Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    );
    expect(
      choices.map((item) => item.querySelector("[aria-hidden]")?.textContent),
    ).toEqual(["👍", "❤️", "🔥", "👏", "🎉", "😂", "🤯", "👀"]);
    const choice = choices[6];
    assert.isDefined(choice);
    await act(async () => {
      choice.click();
    });
    expect(actionMocks.otherMutation).toHaveBeenCalledWith({
      commentId: rootComment.id,
      emoji: "🤯",
    });
  });

  it("keeps reply and reaction affordances visible before the account gate", async () => {
    const onUnauthenticated = vi.fn();

    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <CommentsPanel
            recordingId="recording-1"
            comments={[rootComment]}
            currentMs={34_000}
            enableComments
            canComment={false}
            onSeek={vi.fn()}
            onUnauthenticated={onUnauthenticated}
            queryKey={["recording", "recording-1"]}
            presentation="inline"
          />
        </QueryClientProvider>,
      );
    });

    const reply = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("commentsPanel.reply"),
    );
    const react = container.querySelector<HTMLButtonElement>(
      'button[aria-label="commentsPanel.react"]',
    );

    expect(reply).toBeDefined();
    expect(react).toBeDefined();
    act(() => reply?.click());
    expect(onUnauthenticated).toHaveBeenCalledWith("comment");
    await openMenu(react);
    await act(async () => {
      document.body.querySelector<HTMLElement>('[role="menuitem"]')?.click();
    });
    expect(onUnauthenticated).toHaveBeenCalledWith("react");
    expect(actionMocks.otherMutation).not.toHaveBeenCalled();
  });

  it("renders inline Markdown while flattening headings", () => {
    renderPanel("viewer@example.com", [
      {
        ...rootComment,
        content: "# Not a heading\n\n**Bold**, *italic* and `inline code`.",
      },
    ]);

    expect(container.querySelector("h1, h2, h3, h4, h5, h6")).toBeNull();
    expect(container.querySelector("strong")?.textContent).toBe("Bold");
    expect(container.querySelector("em")?.textContent).toBe("italic");
    expect(container.querySelector("code")?.textContent).toBe("inline code");
    expect(container.textContent).toContain("Not a heading");
  });

  it("formats typed Markdown in the new-comment box and sends it as Markdown", () => {
    const composer = findCommentBox("commentsPanel.leaveComment", container);
    assert.isNotNull(composer);

    typeInBox(composer, "format this");
    act(() => {
      composer.editor.commands.selectAll();
    });
    pressInBox(composer, "b", { ctrlKey: true });
    act(() => {
      composer.editor.commands.focus("end");
    });
    pressInBox(composer, "b", { ctrlKey: true });
    typeInBox(composer, " and _this_");

    expect(composer.querySelector("strong")?.textContent).toBe("format this");
    expect(composer.querySelector("em")?.textContent).toBe("this");
    pressInBox(composer, "Enter");

    expect(actionMocks.addComment).toHaveBeenCalledWith(
      expect.objectContaining({
        content: "**format this** and *this*",
      }),
    );
  });

  it("opens and focuses a reply field inline without replacing the new-comment draft", async () => {
    const newComment = findCommentBox("commentsPanel.leaveComment", container);
    expect(newComment).not.toBeNull();

    act(() => {
      if (!newComment) return;
      setBoxText(newComment, "Keep this draft");
    });

    const replyButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "commentsPanel.reply",
    );
    expect(replyButton).toBeDefined();

    await act(async () => {
      replyButton?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const inlineReply = findCommentBox("commentsPanel.writeReply", container);
    expect(inlineReply).not.toBeNull();
    expect(document.activeElement).toBe(inlineReply);
    expect(boxText(newComment)).toBe("Keep this draft");
    expect(
      inlineReply
        ?.closest("[data-review-composer-field]")
        ?.hasAttribute("data-expanded"),
    ).toBe(true);
    const inlineReplySubmit = sendButton(
      "commentsPanel.reply",
      inlineReply?.closest("form") ?? container,
    );
    expect(inlineReplySubmit?.className).toContain("size-[22px]");
    expect(
      inlineReply!.compareDocumentPosition(newComment as Node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(inlineReply?.closest(".border-s")).toBeNull();
  });

  it("inserts organization member mentions from autocomplete", async () => {
    const composer = findCommentBox("commentsPanel.leaveComment", container);
    expect(composer).not.toBeNull();

    assert.isNotNull(composer);
    replaceBoxText(composer, "Hi ");
    await mentionInBox(composer, "", "Member");

    expect(boxText(composer)).toBe("Hi @Member");
    expect(composer.querySelector("[data-review-mention-chip]")).not.toBeNull();
    act(() => sendButton("commentsPanel.commentButton", container)?.click());

    expect(actionMocks.addComment).toHaveBeenCalledWith({
      recordingId: "recording-1",
      content: "Hi @Member",
      videoTimestampMs: 34_000,
      mentions: [{ email: "member@example.com", name: "Member" }],
      idempotencyKey: expect.any(String),
    });
  });

  it("submits the inline reply to the selected thread", async () => {
    const replyButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "commentsPanel.reply",
    );

    await act(async () => {
      replyButton?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const inlineReply = findCommentBox("commentsPanel.writeReply", container);
    act(() => {
      if (!inlineReply) return;
      setBoxText(inlineReply, "Inline response");
    });

    const sendReply = sendButton("commentsPanel.reply", container);
    expect(sendReply?.querySelector(".tabler-icon-arrow-up")).not.toBeNull();
    await act(async () => {
      sendReply?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(actionMocks.addComment).toHaveBeenCalledWith({
      recordingId: "recording-1",
      content: "Inline response",
      videoTimestampMs: 12_000,
      threadId: "thread-1",
      parentId: "comment-1",
      idempotencyKey: expect.any(String),
    });
    expect(container.textContent).toContain("Inline response");
  });

  it("nests replies two levels deep and caps further reply affordances", async () => {
    const firstReply: Comment = {
      ...rootComment,
      id: "comment-1-reply-1",
      parentId: rootComment.id,
      authorName: "First Reply",
      content: "A first-level reply.",
      createdAt: "2026-07-10T12:01:00.000Z",
      updatedAt: "2026-07-10T12:01:00.000Z",
    };
    const secondReply: Comment = {
      ...rootComment,
      id: "comment-1-reply-2",
      parentId: firstReply.id,
      authorName: "Second Reply",
      content: "A second-level reply.",
      createdAt: "2026-07-10T12:02:00.000Z",
      updatedAt: "2026-07-10T12:02:00.000Z",
    };
    renderPanel(
      "viewer@example.com",
      [rootComment, firstReply, secondReply],
      "share",
    );

    const rootList = container.querySelector("ul");
    const rootItem = rootList?.querySelector(":scope > li");
    const firstLevelList = rootItem?.querySelector(":scope > ul");
    const firstReplyItem = firstLevelList?.querySelector(":scope > li");
    const secondLevelList = firstReplyItem?.querySelector(":scope > ul");
    const secondReplyItem = secondLevelList?.querySelector(":scope > li");

    expect(firstReplyItem?.textContent).toContain("A first-level reply.");
    expect(secondReplyItem?.textContent).toContain("A second-level reply.");
    expect(secondReplyItem?.parentElement).toBe(secondLevelList);

    const replyButtons = Array.from(
      container.querySelectorAll("[data-comment-actions] button"),
    ).filter((button) => button.textContent?.trim() === "commentsPanel.reply");
    expect(replyButtons).toHaveLength(2);

    const firstReplyButton = Array.from(
      firstReplyItem?.querySelectorAll("button") ?? [],
    ).find((button) => button.textContent?.trim() === "commentsPanel.reply");
    await act(async () => {
      firstReplyButton?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const nestedComposer = firstReplyItem
      ? findCommentBox("commentsPanel.writeReply", firstReplyItem)
      : null;
    expect(nestedComposer).not.toBeNull();
    act(() => {
      if (!nestedComposer) return;
      setBoxText(nestedComposer, "A nested response.");
    });
    act(() =>
      firstReplyItem
        ? sendButton("commentsPanel.reply", firstReplyItem)?.click()
        : undefined,
    );

    expect(actionMocks.addComment).toHaveBeenCalledWith(
      expect.objectContaining({
        content: "A nested response.",
        threadId: rootComment.threadId,
        parentId: firstReply.id,
      }),
    );
    expect(
      Array.from(secondReplyItem?.querySelectorAll("button") ?? []).some(
        (button) => button.textContent?.trim() === "commentsPanel.reply",
      ),
    ).toBe(false);
  });

  it("removes what the server deletes: a first comment's thread, or one reply", () => {
    const firstReply = {
      ...rootComment,
      id: "reply-1",
      parentId: rootComment.id,
    };
    const secondReply = {
      ...rootComment,
      id: "reply-2",
      parentId: firstReply.id,
    };
    const comments = [rootComment, firstReply, secondReply];

    expect(commentIdsDeletedWith(comments, rootComment.id)).toEqual(
      new Set([rootComment.id, firstReply.id, secondReply.id]),
    );
    expect(commentIdsDeletedWith(comments, firstReply.id)).toEqual(
      new Set([firstReply.id]),
    );
  });

  it("rolls back one failed reaction without discarding another optimistic reaction", async () => {
    renderPanel("viewer@example.com");
    const options = actionMocks.mutationOptions.get("react-to-comment");
    expect(options).toBeDefined();

    const first = await options.onMutate({
      commentId: rootComment.id,
      emoji: "👍",
    });
    const second = await options.onMutate({
      commentId: rootComment.id,
      emoji: "💡",
    });

    await act(async () => {
      options.onError?.(
        new Error("reaction failed"),
        {
          commentId: rootComment.id,
          emoji: "👍",
        },
        first,
      );
      await Promise.resolve();
    });

    const commentText = container.textContent ?? "";
    expect(commentText).toContain("💡1");
    expect(commentText).not.toContain("👍1");
    expect(second).toMatchObject({ type: "reaction", emoji: "💡" });
  });

  it("keeps same-emoji toggles ordered when both requests fail", async () => {
    renderPanel("viewer@example.com");
    const options = actionMocks.mutationOptions.get("react-to-comment");
    expect(options).toBeDefined();

    const first = await options.onMutate({
      commentId: rootComment.id,
      emoji: "👍",
    });
    const second = await options.onMutate({
      commentId: rootComment.id,
      emoji: "👍",
    });

    await act(async () => {
      options.onError?.(
        new Error("first reaction failed"),
        { commentId: rootComment.id, emoji: "👍" },
        first,
      );
      options.onError?.(
        new Error("second reaction failed"),
        { commentId: rootComment.id, emoji: "👍" },
        second,
      );
      await Promise.resolve();
    });

    expect(container.textContent).not.toContain("👍1");
  });

  it("ignores an older reaction response after a newer toggle", async () => {
    renderPanel("viewer@example.com");
    const options = actionMocks.mutationOptions.get("react-to-comment");
    expect(options).toBeDefined();
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");

    const first = await options.onMutate({
      commentId: rootComment.id,
      emoji: "👍",
    });
    const second = await options.onMutate({
      commentId: rootComment.id,
      emoji: "👍",
    });

    await act(async () => {
      options.onSuccess?.(
        { reactions: {} },
        { commentId: rootComment.id, emoji: "👍" },
        second,
      );
      await Promise.resolve();
    });
    expect(container.textContent).not.toContain("👍1");
    expect(invalidateQueries).not.toHaveBeenCalled();

    await act(async () => {
      options.onSuccess?.(
        { reactions: { "👍": ["viewer@example.com"] } },
        { commentId: rootComment.id, emoji: "👍" },
        first,
      );
      await Promise.resolve();
    });
    expect(container.textContent).not.toContain("👍1");
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["recording", "recording-1"],
    });
  });

  it("restores the confirmed edit when every overlapping edit fails", async () => {
    renderPanel("author@example.com");
    const options = actionMocks.mutationOptions.get("update-comment");
    expect(options).toBeDefined();

    const first = await options.onMutate({
      id: rootComment.id,
      content: "Rejected edit A",
    });
    const second = await options.onMutate({
      id: rootComment.id,
      content: "Rejected edit B",
    });

    await act(async () => {
      options.onError?.(
        new Error("first edit failed"),
        { id: rootComment.id, content: "Rejected edit A" },
        first,
      );
      options.onError?.(
        new Error("second edit failed"),
        { id: rootComment.id, content: "Rejected edit B" },
        second,
      );
      await Promise.resolve();
    });

    act(() => {
      Array.from(container.querySelectorAll("button"))
        .find((button) => button.textContent?.trim() === "common.cancel")
        ?.click();
    });

    expect(container.textContent).toContain(rootComment.content);
    expect(container.textContent).not.toContain("Rejected edit A");
    expect(container.textContent).not.toContain("Rejected edit B");
  });

  it("only offers comment editing to the comment author", () => {
    expect(
      container.querySelector('li [aria-label="commentsPanel.moreActions"]'),
    ).toBeNull();

    renderPanel("AUTHOR@example.com");

    const menuTrigger = container.querySelector<HTMLButtonElement>(
      '[aria-label="commentsPanel.moreActions"]',
    );
    expect(menuTrigger).not.toBeNull();
    expect(menuTrigger?.className).toContain("opacity-0");
    expect(menuTrigger?.className).toContain("group-hover/comment:opacity-100");
    expect(menuTrigger?.className).toContain(
      "group-focus-within/comment:opacity-100",
    );
  });

  it("prefills and saves an author's comment inline", async () => {
    renderPanel("author@example.com");

    const menuTrigger = container.querySelector<HTMLButtonElement>(
      '[aria-label="commentsPanel.moreActions"]',
    );
    await openMenu(menuTrigger);

    const editItem = Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent?.trim() === "commentsPanel.editComment");
    expect(editItem).toBeDefined();

    await act(async () => {
      editItem?.click();
      await Promise.resolve();
    });

    const editor = findCommentBox("commentsPanel.editComment", container);
    expect(boxText(editor)).toBe(rootComment.content);
    // The closing menu hands focus back to its button a tick later; Edit
    // swaps that button out, so focus stays in the edit box.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(document.activeElement).toBe(editor);
    assert.isNotNull(editor);
    const { selection, doc } = editor.editor.state;
    expect(selection.empty).toBe(true);
    expect(selection.from).toBe(doc.content.size - 1);

    act(() => {
      if (!editor) return;
      setBoxText(editor, "Updated comment");
    });

    const save = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "common.save",
    );
    act(() => save?.click());

    expect(actionMocks.updateComment).toHaveBeenCalledWith({
      id: "comment-1",
      content: "Updated comment",
    });
  });

  it("opens an edit formatted, and saves a mention picked while editing", async () => {
    renderPanel("author@example.com", [
      {
        ...rootComment,
        content: "**Bold** note for @Member",
        mentions: [{ name: "Member" }],
      },
    ]);
    await openMenu(
      container.querySelector<HTMLButtonElement>(
        'li [aria-label="commentsPanel.moreActions"]',
      ),
    );
    const editItem = Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent.trim() === "commentsPanel.editComment");
    await act(async () => {
      editItem?.click();
      await Promise.resolve();
    });

    const editor = findCommentBox("commentsPanel.editComment", container);
    assert.isNotNull(editor);
    expect(editor.querySelector("strong")?.textContent).toBe("Bold");
    expect(
      editor.querySelector("[data-review-mention-chip]")?.textContent,
    ).toBe("@Member");
    const save = sendButton("common.save", container);
    expect(save?.disabled).toBe(true);

    act(() => {
      editor.editor.commands.focus("end");
    });
    typeInBox(editor, " and ");
    await mentionInBox(editor, "", "Member");
    expect(save?.disabled).toBe(false);
    act(() => save?.click());

    expect(actionMocks.updateComment).toHaveBeenCalledWith({
      id: "comment-1",
      content: "**Bold** note for @Member and @Member",
      mentions: [{ email: "member@example.com", name: "Member" }],
    });
  });

  it("cancels comment editing without saving", async () => {
    renderPanel("author@example.com");

    const menuTrigger = container.querySelector<HTMLButtonElement>(
      '[aria-label="commentsPanel.moreActions"]',
    );
    await openMenu(menuTrigger);
    const editItem = Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent?.trim() === "commentsPanel.editComment");
    await act(async () => {
      editItem?.click();
      await Promise.resolve();
    });

    const cancel = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "common.cancel",
    );
    act(() => cancel?.click());

    expect(findCommentBox("commentsPanel.editComment", container)).toBeNull();
    expect(actionMocks.updateComment).not.toHaveBeenCalled();
  });

  it("submits a new comment for a signed-in viewer", () => {
    const newComment = findCommentBox("commentsPanel.leaveComment", container);
    expect(newComment).not.toBeNull();

    act(() => {
      if (!newComment) return;
      setBoxText(newComment, "Viewer note");
    });

    act(() => {
      newComment?.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          ctrlKey: true,
          key: "Enter",
        }),
      );
    });

    expect(actionMocks.addComment).toHaveBeenCalledWith({
      recordingId: "recording-1",
      content: "Viewer note",
      videoTimestampMs: 34_000,
      idempotencyKey: expect.any(String),
    });
  });

  it("captures the player's live timestamp when the rendered time is stale", () => {
    const getCurrentMs = vi.fn(() => 72_000);

    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <CommentsPanel
            recordingId="recording-1"
            comments={[rootComment]}
            currentMs={0}
            getCurrentMs={getCurrentMs}
            currentUserEmail="viewer@example.com"
            enableComments
            canComment
            onSeek={vi.fn()}
            queryKey={["recording", "recording-1"]}
            presentation="inline"
          />
        </QueryClientProvider>,
      );
    });

    const newComment = findCommentBox("commentsPanel.leaveComment", container);
    expect(newComment).not.toBeNull();

    act(() => {
      if (!newComment) return;
      setBoxText(newComment, "Live timestamp note");
    });

    act(() => {
      if (!newComment) return;
      newComment.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
    });

    expect(getCurrentMs).toHaveBeenCalledTimes(1);
    expect(actionMocks.addComment).toHaveBeenCalledWith({
      recordingId: "recording-1",
      content: "Live timestamp note",
      videoTimestampMs: 72_000,
      idempotencyKey: expect.any(String),
    });
  });

  it("submits a new comment with Enter while keeping Shift+Enter for newlines", () => {
    const newComment = findCommentBox("commentsPanel.leaveComment", container);
    expect(newComment).not.toBeNull();

    act(() => {
      if (!newComment) return;
      setBoxText(newComment, "Viewer note");
    });

    act(() => {
      if (!newComment) return;
      newComment.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
    });

    expect(actionMocks.addComment).toHaveBeenCalledWith({
      recordingId: "recording-1",
      content: "Viewer note",
      videoTimestampMs: 34_000,
      idempotencyKey: expect.any(String),
    });

    actionMocks.addComment.mockClear();
    renderPanel();
    const multilineComment = findCommentBox(
      "commentsPanel.leaveComment",
      container,
    );
    expect(multilineComment).not.toBeNull();

    act(() => {
      if (!multilineComment) return;
      setBoxText(multilineComment, "Viewer note");
    });

    act(() => {
      if (!multilineComment) return;
      multilineComment.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
          shiftKey: true,
        }),
      );
    });

    expect(actionMocks.addComment).not.toHaveBeenCalled();
  });

  it("gives the timestamped bar the comment box, with its time beside the send action", () => {
    act(() => {
      root.render(
        <TimestampedCommentBar
          recordingId="recording-1"
          atMs={34_000}
          onClose={vi.fn()}
        />,
      );
    });

    const composer = findCommentBox(
      "commentsPanel.composerPlaceholder",
      container,
    );
    assert.isNotNull(composer);
    const form = composer.closest("form");
    const send = sendButton("commentsPanel.commentAt 0:34", container);

    expect(composer.closest(".max-w-lg")).not.toBeNull();
    expect(
      form?.querySelector("[data-review-comment-tools-end]")?.textContent,
    ).toBe("commentsPanel.commentAt 0:34");
    expect(
      form?.querySelector('button[aria-label="commentsPanel.addEmoji"]'),
    ).toBeNull();
    expect(send?.querySelector(".tabler-icon-arrow-up")).not.toBeNull();
    expect(send?.disabled).toBe(true);

    replaceBoxText(composer, "A timestamped comment");

    expect(send?.disabled).toBe(false);
  });

  it("renders a shadcn empty state with an icon when there are no comments", () => {
    renderPanel("viewer@example.com", [], "share");

    const empty = container.querySelector("[data-slot=empty]");
    const icon = container.querySelector("[data-slot=empty-icon]");
    const svg = icon ? icon.querySelector("svg") : null;

    expect(empty).not.toBeNull();
    expect(icon).not.toBeNull();
    expect(svg).not.toBeNull();
    expect(container.textContent).toContain("commentsPanel.beFirst");
  });

  it.each(["reply", "edit"])(
    "closes an open %s composer when comments are disabled",
    async (operation) => {
      renderPanel("author@example.com");
      if (operation === "reply") {
        const reply = Array.from(container.querySelectorAll("button")).find(
          (button) => button.textContent.trim() === "commentsPanel.reply",
        );
        assert.isDefined(reply);
        act(() => reply.click());
      } else {
        await openMenu(
          container.querySelector<HTMLButtonElement>(
            '[aria-label="commentsPanel.moreActions"]',
          ),
        );
        const edit = Array.from(
          document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
        ).find(
          (item) => item.textContent.trim() === "commentsPanel.editComment",
        );
        assert.isDefined(edit);
        await act(async () => {
          edit.click();
          await Promise.resolve();
        });
      }
      expect(container.querySelector('[role="textbox"]')).not.toBeNull();
      renderPanel("author@example.com", [rootComment], "share", false);
      expect(container.querySelector('[role="textbox"]')).toBeNull();
      expect(container.textContent).toContain(
        rootComment.content.split(" https:")[0],
      );
    },
  );

  it("shows saved owner comments read-only when comments are disabled", () => {
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <CommentsPanel
            recordingId="recording-1"
            comments={[{ ...rootComment, content: "Fake saved comment" }]}
            currentMs={34_000}
            currentUserEmail="owner@example.com"
            enableComments={false}
            canComment={false}
            onSeek={vi.fn()}
            queryKey={["recording", "recording-1"]}
          />
        </QueryClientProvider>,
      );
    });
    expect(container.textContent).toContain("Fake saved comment");
    expect(container.querySelector('[contenteditable="true"]')).toBeNull();
    expect(container.textContent).not.toContain("commentsPanel.reply");
  });

  it.each([
    {
      viewer: "the author with comments on",
      email: "author@example.com",
      enableComments: true,
      canDeleteOwnComments: undefined,
      items: ["commentsPanel.editComment", "commentsPanel.delete"],
    },
    {
      viewer: "the author reviewing history with comments off",
      email: "author@example.com",
      enableComments: false,
      canDeleteOwnComments: true,
      items: ["commentsPanel.delete"],
    },
    {
      viewer: "the recording owner on another author's history",
      email: "owner@example.com",
      enableComments: false,
      canDeleteOwnComments: true,
      items: null,
    },
    {
      viewer: "the author when the caller grants no deletion",
      email: "author@example.com",
      enableComments: false,
      canDeleteOwnComments: undefined,
      items: null,
    },
  ])(
    "gives $viewer only the comment menu actions they may take",
    async ({ email, enableComments, canDeleteOwnComments, items }) => {
      renderPanel(
        email,
        [rootComment],
        "inline",
        enableComments,
        canDeleteOwnComments,
      );
      const menuTrigger = container.querySelector<HTMLButtonElement>(
        '[aria-label="commentsPanel.moreActions"]',
      );
      if (items === null) {
        expect(menuTrigger).toBeNull();
        return;
      }
      await openMenu(menuTrigger);
      expect(
        Array.from(
          document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
          (item) => item.textContent.trim(),
        ),
      ).toEqual(items);
    },
  );

  it("lets the author delete saved history while comments are off", async () => {
    renderPanel(
      "author@example.com",
      [
        {
          ...rootComment,
          emojiReactionsJson: JSON.stringify({ "👍": ["member@example.com"] }),
        },
      ],
      "inline",
      false,
      true,
    );
    const buttons = () =>
      Array.from(container.querySelectorAll("button"), (button) =>
        (button.getAttribute("aria-label") ?? button.textContent).trim(),
      );
    expect(buttons()).not.toContain("commentsPanel.reply");
    expect(buttons()).not.toContain("commentsPanel.react");
    expect(
      container.querySelector<HTMLButtonElement>(
        "[data-review-reaction-bar] button",
      )?.disabled,
    ).toBe(true);
    expect(container.textContent).toContain("👍1");
    expect(container.textContent).not.toContain("commentsPanel.resolve");
    expect(container.querySelector('[role="textbox"]')).toBeNull();

    await openMenu(
      container.querySelector<HTMLButtonElement>(
        '[aria-label="commentsPanel.moreActions"]',
      ),
    );
    const deleteItem = Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent.trim() === "commentsPanel.delete");
    assert.isDefined(deleteItem);
    await act(async () => {
      deleteItem.click();
    });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(actionMocks.deleteComment).toHaveBeenCalledWith({
      id: rootComment.id,
    });
    expect(container.textContent).not.toContain("Please take a look");
  });

  it("renders the shared empty state icon when comments are disabled", () => {
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <CommentsPanel
            recordingId="recording-1"
            comments={[]}
            currentMs={34_000}
            currentUserEmail="viewer@example.com"
            enableComments={false}
            canComment={false}
            onSeek={vi.fn()}
            queryKey={["recording", "recording-1"]}
            presentation="share"
          />
        </QueryClientProvider>,
      );
    });

    const empty = container.querySelector("[data-slot=empty]");
    const icon = container.querySelector("[data-slot=empty-icon]");
    const svg = icon ? icon.querySelector("svg") : null;

    expect(empty).not.toBeNull();
    expect(icon).not.toBeNull();
    expect(svg).not.toBeNull();
    expect(container.textContent).toContain("commentsPanel.disabled");
  });
});
