// @vitest-environment happy-dom

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getActivePlaybackComments,
  getPlaybackCommentVisibleMs,
  PlaybackCommentOverlay,
  COMMENT_PREVIEW_WIDTH_PX,
  PLAYBACK_COMMENT_VISIBLE_MS,
  type PlaybackComment,
} from "./playback-comment-overlay";

vi.mock("@agent-native/core/client/hooks", () => ({
  useAvatarUrl: () => "https://lh3.googleusercontent.com/avatar.jpg",
}));

vi.mock("@/components/ui/avatar", () => ({
  Avatar: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
    <div {...props}>{children}</div>
  ),
  AvatarImage: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    <img {...props} />
  ),
  AvatarFallback: ({
    children,
    ...props
  }: React.HTMLAttributes<HTMLDivElement>) => <div {...props}>{children}</div>,
}));

const comment: PlaybackComment = {
  id: "comment-1",
  authorEmail: "madison@example.com",
  authorName: "Madison",
  content: "Please take a look at this.",
  videoTimestampMs: 12_000,
  parentId: null,
};

describe("playback comment timing", () => {
  it("shows a root comment from its timestamp for three seconds", () => {
    expect(getActivePlaybackComments([comment], 11_999)).toEqual([]);
    expect(getActivePlaybackComments([comment], 12_000)).toEqual([comment]);
    expect(
      getActivePlaybackComments(
        [comment],
        12_000 + PLAYBACK_COMMENT_VISIBLE_MS - 1,
      ),
    ).toEqual([comment]);
    expect(
      getActivePlaybackComments(
        [comment],
        12_000 + PLAYBACK_COMMENT_VISIBLE_MS,
      ),
    ).toEqual([]);
  });

  it("scales the media-time window with playback speed", () => {
    expect(getPlaybackCommentVisibleMs(2.5)).toBe(7_500);
    expect(getActivePlaybackComments([comment], 12_000 + 7_499, 2.5)).toEqual([
      comment,
    ]);
    expect(getActivePlaybackComments([comment], 12_000 + 7_500, 2.5)).toEqual(
      [],
    );
  });

  it("does not surface replies while showing every root comment over playback", () => {
    const reply = { ...comment, id: "reply-1", parentId: comment.id };
    const resolved = { ...comment, id: "resolved-1", resolved: true };

    expect(getActivePlaybackComments([reply, resolved], 12_500)).toEqual([
      resolved,
    ]);
  });
});

describe("PlaybackCommentOverlay", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the author and comment above the timeline window", () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <PlaybackCommentOverlay comments={[comment]} currentMs={12_500} />,
      );
    });

    expect(container.textContent).toContain("Madison");
    expect(container.textContent).toContain("Please take a look at this.");
    expect(
      container.querySelector("[data-player-playback-comment]")?.className,
    ).toContain("bottom-[6.5rem]");
    expect(
      container.querySelector("[data-player-playback-comment]")?.className,
    ).toContain("z-40");
    expect(
      container
        .querySelector("[data-player-comment-preview] img")
        ?.getAttribute("src"),
    ).toBe("https://lh3.googleusercontent.com/avatar.jpg");
    expect(
      container.querySelector("[data-player-comment-preview]")?.className,
    ).toContain("w-80 max-w-full");
    expect(COMMENT_PREVIEW_WIDTH_PX).toBe(320);

    act(() => root.unmount());
    container.remove();
  });

  it("anchors the highlighted comment to its timeline position", () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <PlaybackCommentOverlay
          comments={[comment]}
          currentMs={12_500}
          durationMs={60_000}
          getTimelinePositionMs={() => 15_000}
          getTimelineLane={() => 1}
        />,
      );
    });

    expect(
      container.querySelector<HTMLElement>("[data-player-comment-preview]")
        ?.parentElement?.style.left,
    ).toBe("25%");
    expect(
      container.querySelector<HTMLElement>("[data-player-comment-preview]")
        ?.parentElement?.style.bottom,
    ).toBe("1.75rem");

    act(() => root.unmount());
    container.remove();
  });

  it("keeps highlighted comments aligned with higher marker lanes", () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <PlaybackCommentOverlay
          comments={[comment]}
          currentMs={12_500}
          durationMs={60_000}
          getTimelinePositionMs={() => 15_000}
          getTimelineLane={() => 2}
        />,
      );
    });

    expect(
      container.querySelector<HTMLElement>("[data-player-comment-preview]")
        ?.parentElement?.style.bottom,
    ).toBe("3.5rem");

    act(() => root.unmount());
    container.remove();
  });

  it("anchors near-edge highlighted cards inward", async () => {
    class TestResizeObserver {
      constructor(private readonly callback: () => void) {}

      observe(target: Element): void {
        const width = target.hasAttribute("data-player-playback-comment")
          ? 640
          : COMMENT_PREVIEW_WIDTH_PX;
        Object.defineProperty(target, "getBoundingClientRect", {
          configurable: true,
          value: () => ({ width }),
        });
        this.callback();
      }

      disconnect(): void {}
    }
    vi.stubGlobal("ResizeObserver", TestResizeObserver);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <PlaybackCommentOverlay
          comments={[{ ...comment, videoTimestampMs: 600 }]}
          currentMs={600}
          durationMs={10_000}
        />,
      );
    });

    let card = container.querySelector<HTMLElement>(
      "[data-player-comment-preview]",
    );
    expect(card?.parentElement?.className).toContain("left-0");

    await act(async () => {
      root.render(
        <PlaybackCommentOverlay
          comments={[{ ...comment, videoTimestampMs: 9_400 }]}
          currentMs={9_400}
          durationMs={10_000}
        />,
      );
    });

    card = container.querySelector<HTMLElement>(
      "[data-player-comment-preview]",
    );
    expect(card?.parentElement?.className).toContain("right-0");

    act(() => root.unmount());
    container.remove();
  });

  it("keeps highlighted comments inside the player at either timeline edge", () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <PlaybackCommentOverlay
          comments={[{ ...comment, videoTimestampMs: 0 }]}
          currentMs={0}
          durationMs={60_000}
        />,
      );
    });

    const startCard = container.querySelector<HTMLElement>(
      "[data-player-comment-preview]",
    );
    expect(startCard?.parentElement?.className).toContain("left-0");
    expect(startCard?.parentElement?.style.left).toBe("0%");

    act(() => {
      root.render(
        <PlaybackCommentOverlay
          comments={[{ ...comment, videoTimestampMs: 60_000 }]}
          currentMs={60_000}
          durationMs={60_000}
        />,
      );
    });

    const endCard = container.querySelector<HTMLElement>(
      "[data-player-comment-preview]",
    );
    expect(endCard?.parentElement?.className).toContain("right-0");
    expect(endCard?.parentElement?.style.right).toBe("0%");

    act(() => root.unmount());
    container.remove();
  });

  it("does not render comments mapped into an excluded edit range", () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <PlaybackCommentOverlay
          comments={[comment]}
          currentMs={12_500}
          durationMs={60_000}
          getTimelinePositionMs={() => null}
        />,
      );
    });

    expect(
      container.querySelector("[data-player-playback-comment]"),
    ).toBeNull();

    act(() => root.unmount());
    container.remove();
  });

  it("renders inline Markdown without creating heading elements", () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <PlaybackCommentOverlay
          comments={[
            {
              ...comment,
              content:
                "# Label\n\n**Bold**, `code`, and [link](https://example.com)",
            },
          ]}
          currentMs={12_500}
        />,
      );
    });

    expect(container.querySelector("h1, h2, h3, h4, h5, h6")).toBeNull();
    expect(container.querySelector("strong")?.textContent).toBe("Bold");
    expect(container.querySelector("code")?.textContent).toBe("code");
    expect(container.textContent).toContain("Label");
    expect(
      container.querySelector('[class*="line-clamp-3"]')?.className,
    ).toContain("text-background dark:text-foreground");
    // The preview is a card that opens the comment, so a link reads as text.
    expect(container.querySelector("a")).toBeNull();
    const link = container.querySelector('[class*="decoration-background"]');
    expect(link?.textContent).toBe("link");
    expect(link?.className).toContain("text-background");
    expect(link?.className).toContain("dark:text-foreground");
    expect(container.querySelector("code")?.className).toContain(
      "bg-background/15 text-background",
    );
    expect(container.querySelector("code")?.className).toContain(
      "dark:bg-foreground/15 dark:text-foreground",
    );
    expect(container.innerHTML).not.toContain("text-primary-foreground");

    act(() => root.unmount());
    container.remove();
  });

  it("shows an Anonymous fallback when a redacted public comment has no author name or email", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <PlaybackCommentOverlay
          comments={[
            {
              ...comment,
              authorEmail: null,
              authorName: null,
            },
          ]}
          currentMs={12_000}
        />,
      );
    });

    expect(container.textContent).toContain("Anonymous");
    act(() => root.unmount());
    container.remove();
  });
});

describe("embedded playback comments", () => {
  it("passes public comments into the player used by Slack unfurls", () => {
    const embedRoute = readFileSync(
      resolve(process.cwd(), "app/routes/embed.$shareId.tsx"),
      "utf8",
    );

    expect(embedRoute).toContain(
      "const comments = dataQ.data?.data?.comments ?? [];",
    );
    expect(embedRoute).toContain("comments={comments}");
  });
});
