// @vitest-environment happy-dom
import type { ReviewComment } from "@agent-native/core/review";
import type { ReviewThread } from "@agent-native/toolkit/app/review";
import { act, cloneElement, createContext, useContext } from "react";
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactElement,
  ReactNode,
} from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  notificationMutate: vi.fn(),
  notificationMode: "all" as string,
  unreadMutate: vi.fn(),
  bulkUnreadMutate: vi.fn(),
  reviewState: {
    data: undefined as
      | {
          comments: ReviewComment[];
          discussion: {
            threadPreferences: Record<string, { unread?: boolean }>;
            canSetThreadPreferences: boolean;
          };
        }
      | undefined,
    isLoading: false,
    isError: false,
  },
}));

vi.mock("@/hooks/use-view-settings", async () => {
  const { useState } = await import("react");
  return {
    useViewSettings: () => {
      const [showResolvedComments, setShowResolvedComments] = useState(false);
      return {
        settings: { showResolvedComments },
        update: (patch: { showResolvedComments?: boolean }) => {
          if (patch.showResolvedComments !== undefined) {
            setShowResolvedComments(patch.showResolvedComments);
          }
        },
        toggle: vi.fn(),
      };
    },
  };
});

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: () => ({ data: { mode: mocks.notificationMode } }),
  useActionMutation: () => ({ mutate: mocks.notificationMutate }),
}));

vi.mock("@agent-native/core/client/review", () => ({
  useSetReviewThreadUnread: () => ({
    mutate: mocks.unreadMutate,
    isPending: false,
  }),
  useSetReviewThreadsUnread: () => ({
    mutate: mocks.bulkUnreadMutate,
    isPending: false,
  }),
  useReviewComments: () => mocks.reviewState,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: { count?: number }) =>
    options?.count === undefined ? key : `${key}:${options.count}`,
  useFormatters: () => ({
    formatRelativeTime: (value: number, unit: string) => `${value} ${unit}`,
    formatDate: () => "date",
  }),
}));

vi.mock("@agent-native/toolkit/ui/base-ui/button", () => {
  const passButton = ({
    children,
    variant: _variant,
    color: _color,
    size: _size,
    ...props
  }: ButtonHTMLAttributes<HTMLButtonElement> & Record<string, unknown>) => (
    <button type="button" {...props}>
      {children}
    </button>
  );
  return {
    IconButton: passButton,
    ButtonLink: ({
      children,
      href,
    }: {
      children?: ReactNode;
      href: string;
    }) => <a href={href}>{children}</a>,
  };
});

vi.mock("@agent-native/toolkit/ui/base-ui/input", () => ({
  Input: ({
    children,
    size: _size,
    ...props
  }: InputHTMLAttributes<HTMLInputElement> & { size?: string }) => (
    <>
      <input {...props} />
      {children}
    </>
  ),
  InputSlot: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock("@agent-native/toolkit/ui/base-ui/skeleton", () => ({
  Skeleton: () => <span data-skeleton="" />,
}));

const RadioGroupContext = createContext<{
  value?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
}>({});

function MockRadioItem({
  children,
  value,
  disabled,
}: {
  children?: ReactNode;
  value: string;
  disabled?: boolean;
}) {
  const group = useContext(RadioGroupContext);
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={group.value === value}
      disabled={disabled}
      onClick={() => group.onValueChange?.(value)}
    >
      {children}
    </button>
  );
}

vi.mock("@agent-native/toolkit/ui/base-ui/menu", () => {
  const passthrough = ({ children }: { children?: ReactNode }) => (
    <>{children}</>
  );
  return {
    Menu: passthrough,
    MenuTrigger: ({
      render,
      children,
    }: {
      render: ReactElement<Record<string, unknown>>;
      children?: ReactNode;
    }) => cloneElement(render, undefined, children),
    MenuPopup: passthrough,
    MenuGroupLabel: passthrough,
    MenuShortcut: passthrough,
    MenuRadioGroup: ({
      children,
      value,
      onValueChange,
    }: {
      children?: ReactNode;
      value?: string;
      onValueChange?: (value: string) => void;
    }) => (
      <RadioGroupContext.Provider value={{ value, onValueChange }}>
        {children}
      </RadioGroupContext.Provider>
    ),
    MenuRadioItem: MockRadioItem,
    MenuSeparator: () => null,
    MenuCheckboxItem: ({
      children,
      checked,
      onCheckedChange,
      disabled,
    }: {
      children?: ReactNode;
      checked?: boolean;
      onCheckedChange?: (checked: boolean) => void;
      disabled?: boolean;
    }) => (
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onCheckedChange?.(!checked)}
      >
        {children}
      </button>
    ),
    MenuItem: ({
      children,
      onClick,
      disabled,
    }: {
      children?: ReactNode;
      onClick?: () => void;
      disabled?: boolean;
    }) => (
      <button
        type="button"
        role="menuitem"
        disabled={disabled}
        onClick={() => onClick?.()}
      >
        {children}
      </button>
    ),
  };
});

import {
  compareReviewThreads,
  getUnreadReviewThreadIds,
  ReviewCommentsPanel,
  type ReviewCommentsPanelProps,
} from "./ReviewCommentsPanel";

const SCREENS: ReviewCommentsPanelProps["screens"] = [
  { id: "screen-1", name: "Screen 1", route: "/home" },
  { id: "screen-2", name: "Screen 2", route: null },
];

function makeComment(overrides: Record<string, unknown>): ReviewComment {
  return {
    id: "comment",
    resourceType: "design",
    resourceId: "design-1",
    threadId: "thread",
    parentCommentId: null,
    targetId: null,
    status: "open",
    body: "Comment body",
    authorEmail: "other@example.com",
    authorName: "Other",
    createdBy: "human",
    createdAt: "2026-10-25T10:00:00.000Z",
    ...overrides,
  } as unknown as ReviewComment;
}

function makeRoot(
  threadId: string,
  overrides: Record<string, unknown> = {},
): ReviewComment {
  return makeComment({ id: `${threadId}-root`, threadId, ...overrides });
}

function makeThread(root: ReviewComment): ReviewThread {
  return { root, replies: [] };
}

function setComments(
  comments: ReviewComment[],
  unreadThreadIds: string[] = [],
) {
  mocks.reviewState.data = {
    comments,
    discussion: {
      threadPreferences: Object.fromEntries(
        unreadThreadIds.map((threadId) => [threadId, { unread: true }]),
      ),
      canSetThreadPreferences: true,
    },
  };
}

const FIXTURE = [
  makeRoot("t-hero", {
    targetId: "screen-1",
    body: "Hero headline wraps",
    createdAt: "2026-10-26T10:00:00.000Z",
  }),
  makeRoot("t-copy", {
    targetId: "screen-1",
    body: "Copy button needs a hover state",
    authorEmail: "me@example.com",
    authorName: "Me",
    createdAt: "2026-10-25T10:00:00.000Z",
  }),
  makeRoot("t-docs", {
    targetId: "screen-2",
    body: "Docs title should match",
    createdAt: "2026-10-24T10:00:00.000Z",
  }),
  makeRoot("t-board", {
    targetId: null,
    body: "Board wide question",
    createdAt: "2026-10-23T10:00:00.000Z",
  }),
  makeRoot("t-old", {
    targetId: "screen-2",
    body: "Already fixed",
    status: "resolved",
    createdAt: "2026-10-22T10:00:00.000Z",
  }),
];

let mounted: { container: HTMLElement; root: Root } | null = null;

function renderPanel(props: Partial<ReviewCommentsPanelProps> = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { container, root };
  act(() => {
    root.render(
      <ReviewCommentsPanel
        designId="design-1"
        canComment
        screens={SCREENS}
        {...props}
      />,
    );
  });
  return container;
}

function rowIds(container: HTMLElement): string[] {
  return [...container.querySelectorAll("[data-review-thread-row]")].map(
    (row) => row.getAttribute("data-review-thread-id") ?? "",
  );
}

function typeInSearch(input: HTMLInputElement, value: string) {
  act(() => {
    // React tracks the value through its own setter, so write through the
    // prototype's setter for the change to reach onChange.
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    setValue?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function clickButton(container: HTMLElement, selector: string) {
  const element = container.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  act(() => element.click());
}

function clickMenuItem(container: HTMLElement, label: string) {
  const item = [
    ...container.querySelectorAll<HTMLElement>(
      "[role=menuitemcheckbox], [role=menuitem], [role=menuitemradio]",
    ),
  ].find((candidate) => candidate.textContent === label);
  if (!item) throw new Error(`Missing menu item ${label}`);
  act(() => item.click());
}

describe("ReviewCommentsPanel", () => {
  beforeEach(() => {
    mocks.notificationMutate.mockReset();
    mocks.notificationMode = "all";
    mocks.unreadMutate.mockReset();
    mocks.bulkUnreadMutate.mockReset();
    mocks.reviewState.isLoading = false;
    mocks.reviewState.isError = false;
    setComments(FIXTURE);
  });

  afterEach(() => {
    if (!mounted) return;
    act(() => mounted?.root.unmount());
    mounted.container.remove();
    mounted = null;
  });

  it("lists threads as rows, not expanded articles", () => {
    const container = renderPanel();

    expect(
      container.querySelector("[data-review-comments-panel]"),
    ).not.toBeNull();
    expect(container.querySelector("article")).toBeNull();
    expect(rowIds(container)).toEqual([
      "t-hero",
      "t-copy",
      "t-docs",
      "t-board",
    ]);
  });

  // oracle-change: the panel is a flat thread list now; grouping, search, filter menu, mark-all-read and New thread tests went with those controls
  it("names the page on each row's meta line and leaves board threads unnamed", () => {
    const container = renderPanel();

    const row = (id: string) =>
      container.querySelector<HTMLElement>(`[data-review-thread-id="${id}"]`);
    expect(row("t-hero")?.textContent).toContain("Screen 1");
    expect(row("t-docs")?.textContent).toContain("Screen 2");
    expect(row("t-board")?.textContent).not.toContain("Screen");
    expect(container.querySelector("[aria-labelledby]")).toBeNull();
    expect(
      container.querySelectorAll("ul > li > [data-review-thread-row]"),
    ).toHaveLength(4);
  });

  it("announces the visible thread count as a live status", () => {
    const container = renderPanel();
    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      "review.threadsCount:4",
    );

    const input = container.querySelector<HTMLInputElement>("input");
    if (!input) throw new Error("Missing search input");
    typeInSearch(input, "hero");

    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      "review.threadsCount:1",
    );
  });

  it("shows the count of visible threads and leaves resolved ones out until asked", () => {
    const container = renderPanel();

    expect(container.textContent).toContain("review.threadsCount:4");

    clickButton(container, '[aria-label="review.filter"]');
    clickMenuItem(container, "review.showResolved");

    expect(container.textContent).toContain("review.threadsCount:5");
    expect(rowIds(container)).toContain("t-old");
  });

  it("keeps resolved rows at full opacity and labels them resolved", () => {
    const container = renderPanel();
    clickButton(container, '[aria-label="review.filter"]');
    clickMenuItem(container, "review.showResolved");

    const resolvedRow = container.querySelector<HTMLElement>(
      '[data-review-thread-id="t-old"]',
    );
    expect(resolvedRow?.classList.contains("opacity-60")).toBe(false);
    expect(resolvedRow?.querySelector(".sr-only")?.textContent).toContain(
      "review.resolved",
    );
    const openRow = container.querySelector<HTMLElement>(
      '[data-review-thread-id="t-hero"]',
    );
    expect(openRow?.classList.contains("opacity-60")).toBe(false);
  });

  it("filters rows by the search input and shows no find shortcut", () => {
    const container = renderPanel();

    const input = container.querySelector<HTMLInputElement>("input");
    if (!input) throw new Error("Missing search input");
    typeInSearch(input, "hero");
    expect(rowIds(container)).toEqual(["t-hero"]);
    expect(container.textContent).not.toContain("⌘F");

    typeInSearch(input, "");
    expect(rowIds(container)).toHaveLength(4);
  });

  it("leaves the find shortcut to the app's global search", () => {
    const container = renderPanel();
    const input = container.querySelector<HTMLInputElement>("input");

    act(() => {
      container.querySelector("[data-review-comments-panel]")?.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "f",
          metaKey: true,
          bubbles: true,
        }),
      );
    });

    expect(document.activeElement).not.toBe(input);
  });

  it("keeps the Filter button plain while a filter is on", () => {
    const container = renderPanel();
    clickButton(container, '[aria-label="review.filter"]');
    clickMenuItem(container, "review.showResolved");

    const button = container.querySelector<HTMLElement>(
      '[aria-label="review.filter"]',
    );
    expect(button?.querySelector('span[aria-hidden="true"]')).toBeNull();
  });

  it("offers only the sort and filter items the design shows", () => {
    const container = renderPanel();
    const labels = [
      ...container.querySelectorAll(
        "[role=menuitemradio], [role=menuitemcheckbox]",
      ),
    ].map((item) => item.textContent);

    expect(labels).toEqual([
      "review.sortByDate",
      "review.sortByUnread",
      "review.showResolved",
      "review.onlyYours",
      "review.currentPage",
      "review.selectedLayer",
      "review.notificationsAll",
      "review.notificationsMentions",
      "review.notificationsNone",
    ]);
  });

  it("calls the focus handler with the thread when a row is clicked", () => {
    const onSelectThread = vi.fn();
    const container = renderPanel({ onSelectThread });

    clickButton(container, '[data-review-thread-id="t-docs"]');

    expect(onSelectThread).toHaveBeenCalledTimes(1);
    expect(onSelectThread.mock.calls[0]?.[0]).toMatchObject({
      root: { threadId: "t-docs" },
    });
  });

  it("marks the active row and leaves the others plain", () => {
    const container = renderPanel({ activeThreadId: "t-copy" });

    const active = container.querySelector<HTMLElement>(
      '[data-review-thread-id="t-copy"]',
    );
    expect(active?.hasAttribute("data-selected")).toBe(true);
    expect(active?.getAttribute("aria-current")).toBe("true");
    const other = container.querySelector<HTMLElement>(
      '[data-review-thread-id="t-hero"]',
    );
    expect(other?.hasAttribute("data-selected")).toBe(false);
    expect(other?.getAttribute("aria-current")).toBeNull();
  });

  it("marks an unread thread read when its row is selected", () => {
    setComments(FIXTURE, ["t-hero"]);
    const onSelectThread = vi.fn();
    const container = renderPanel({ onSelectThread });

    clickButton(container, '[data-review-thread-id="t-hero"]');

    expect(mocks.unreadMutate).toHaveBeenCalledWith(
      expect.objectContaining({ threadId: "t-hero", unread: false }),
      expect.any(Object),
    );
    expect(onSelectThread).toHaveBeenCalledTimes(1);
  });

  it("marks all unread threads with one bulk mutation from the filter menu", () => {
    setComments(FIXTURE, ["t-hero", "t-docs"]);
    const container = renderPanel();

    clickMenuItem(container, "review.markAllRead");

    expect(mocks.bulkUnreadMutate).toHaveBeenCalledTimes(1);
    expect(mocks.bulkUnreadMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: "design",
        resourceId: "design-1",
        threadIds: expect.arrayContaining(["t-hero", "t-docs"]),
        unread: false,
      }),
      expect.any(Object),
    );
    expect(mocks.unreadMutate).not.toHaveBeenCalled();
  });

  it("disables mark-all-read when nothing is unread", () => {
    const container = renderPanel();

    const item = [
      ...container.querySelectorAll<HTMLButtonElement>("[role=menuitem]"),
    ].find((candidate) => candidate.textContent === "review.markAllRead");
    expect(item?.disabled).toBe(true);
  });

  it("only offers Hide comments when the caller can use it", () => {
    const bare = renderPanel();
    expect(bare.textContent).not.toContain("canvasMenu.toggleCommentsHide");
    act(() => mounted?.root.unmount());
    mounted?.container.remove();
    mounted = null;

    const onHide = vi.fn();
    const container = renderPanel({ onHide });
    clickMenuItem(container, "canvasMenu.toggleCommentsHide");
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it("shows the saved comment notification mode and saves a change", () => {
    mocks.notificationMode = "mentions";
    const container = renderPanel({ currentUserEmail: "me@example.com" });

    const checked = [
      ...container.querySelectorAll<HTMLElement>("[role=menuitemradio]"),
    ].filter((item) => item.getAttribute("aria-checked") === "true");
    expect(checked.map((item) => item.textContent)).toContain(
      "review.notificationsMentions",
    );

    clickMenuItem(container, "review.notificationsNone");
    expect(mocks.notificationMutate).toHaveBeenCalledWith({ mode: "none" });
  });

  it("shows the empty state when there are no threads", () => {
    setComments([]);
    const container = renderPanel();

    expect(container.querySelector("[data-review-thread-row]")).toBeNull();
    expect(container.textContent).toContain("review.emptyState");
  });

  it("shows a skeleton with no count while loading", () => {
    mocks.reviewState.data = undefined;
    mocks.reviewState.isLoading = true;
    const container = renderPanel();

    expect(container.querySelector('[role="status"]')).not.toBeNull();
    expect(container.querySelector("[data-skeleton]")).not.toBeNull();
    expect(container.textContent).not.toContain("review.threadsCount");
    expect(container.textContent).not.toContain("review.emptyState");
  });

  it("reports a failed load instead of the empty state", () => {
    mocks.reviewState.data = undefined;
    mocks.reviewState.isError = true;
    const container = renderPanel();

    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "common.genericError",
    );
    expect(container.textContent).not.toContain("review.emptyState");
  });

  it("does not ask a signed-in viewer to sign in to comment", () => {
    const markup = renderToStaticMarkup(
      <ReviewCommentsPanel
        designId="design-1"
        canComment={false}
        currentUserEmail="viewer@example.com"
        screens={[]}
        signInHref="/sign-in"
      />,
    );

    expect(markup).not.toContain("review.signInToComment");
  });

  it("offers sign-in to anonymous viewers who cannot comment", () => {
    const markup = renderToStaticMarkup(
      <ReviewCommentsPanel
        designId="design-1"
        canComment={false}
        screens={[]}
        signInHref="/sign-in"
      />,
    );

    expect(markup).toContain("review.signInToComment");
  });

  it("filters to the current page's screen", () => {
    const container = renderPanel({ currentTargetId: "screen-2" });
    clickButton(container, '[aria-label="review.filter"]');
    clickMenuItem(container, "review.currentPage");

    expect(rowIds(container)).toEqual(["t-docs"]);
  });

  it("treats a null current target as the board", () => {
    const container = renderPanel({ currentTargetId: null });
    clickButton(container, '[aria-label="review.filter"]');
    clickMenuItem(container, "review.currentPage");

    expect(rowIds(container)).toEqual(["t-board"]);
  });

  it("filters to the signed-in viewer's threads", () => {
    const container = renderPanel({ currentUserEmail: "ME@example.com" });
    clickButton(container, '[aria-label="review.filter"]');
    clickMenuItem(container, "review.onlyYours");

    expect(rowIds(container)).toEqual(["t-copy"]);
  });

  it("keeps the comparator's unread-first and date ordering", () => {
    const comments = [
      { threadId: "unread", parentCommentId: null },
      { threadId: "reply-only", parentCommentId: "root" },
    ] as ReviewComment[];
    const preferences = {
      unread: { muted: false, unread: true },
      "reply-only": { muted: false, unread: true },
    };
    expect(getUnreadReviewThreadIds(comments, preferences)).toEqual(
      new Set(["unread"]),
    );
    const makeDated = (threadId: string, createdAt: string) =>
      makeThread(makeRoot(threadId, { createdAt }));
    expect(
      compareReviewThreads(
        makeDated("unread", "2026-01-01T00:00:00.000Z"),
        makeDated("read", "2026-02-01T00:00:00.000Z"),
        "unread",
        preferences,
      ),
    ).toBeLessThan(0);
    expect(
      compareReviewThreads(
        makeDated("old", "2026-01-01T00:00:00.000Z"),
        makeDated("new", "2026-02-01T00:00:00.000Z"),
        "date",
        preferences,
      ),
    ).toBeGreaterThan(0);
  });
});
