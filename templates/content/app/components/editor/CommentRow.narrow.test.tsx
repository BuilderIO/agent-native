// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CommentQuietActions,
  CommentRow,
  useCommentTimestamp,
} from "./CommentRow";

const { formatRelativeTime } = vi.hoisted(() => ({
  formatRelativeTime: vi.fn(
    (
      amount: number,
      unit: Intl.RelativeTimeFormatUnit,
      options?: Intl.RelativeTimeFormatOptions,
    ) => new Intl.RelativeTimeFormat("en-US", options).format(amount, unit),
  ),
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
  useFormatters: () => ({
    formatDate: () => "Sep 10, 2026, 9:00 AM",
    formatRelativeTime,
  }),
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useAvatarUrl: () => null,
}));
vi.mock("@agent-native/toolkit/app/review", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/toolkit/app/review")
  >()),
  CommentBody: ({ body }: { body: string }) => <>{body}</>,
}));

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const NOW = new Date("2026-09-10T12:00:00Z").getTime();

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  formatRelativeTime.mockClear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

function Labels({ ages }: { ages: number[] }) {
  const timestamp = useCommentTimestamp();
  return (
    <ul>
      {ages.map((age) => (
        <li key={age}>{timestamp(NOW - age).label}</li>
      ))}
    </ul>
  );
}

describe("comment header in a 320px column", () => {
  it("labels recent activity in the narrow relative style", () => {
    const minute = 60_000;
    act(() =>
      root.render(
        <Labels
          ages={[10_000, 7 * minute, 3 * 60 * minute, 14 * 1440 * minute]}
        />,
      ),
    );

    expect(
      [...host.querySelectorAll("li")].map((li) => li.textContent),
    ).toEqual(["now", "7m ago", "3h ago", "2w ago"]);
    for (const [, , options] of formatRelativeTime.mock.calls) {
      expect(options?.style).toBe("narrow");
    }
  });

  it("shortens a long name before the badge and time wrap beneath it", () => {
    act(() =>
      root.render(
        <CommentRow
          avatar={null}
          name="Alexandra Featherstonehaugh"
          badge={<span data-testid="badge">Agent</span>}
          timestamp={{ label: "7m ago", title: "Sep 10, 2026, 11:53 AM" }}
          actions={<button type="button">More</button>}
        />,
      ),
    );

    const identity = host.querySelector("[data-comment-row-identity]");
    expect(
      identity?.closest('[data-review-comment-row="margin"]'),
    ).toBeTruthy();
    expect(identity?.className).toContain("flex-wrap");
    expect(identity?.className).toContain("flex-1");
    expect(identity?.textContent).toContain("Alexandra Featherstonehaugh");
    expect(identity?.querySelector("time")?.textContent).toBe("7m ago");
    expect(identity?.querySelector("time")?.getAttribute("title")).toBe(
      "Sep 10, 2026, 11:53 AM",
    );

    const name = identity?.querySelector(
      '[title="Alexandra Featherstonehaugh"]',
    );
    expect(name?.className.split(" ")).toEqual(
      expect.arrayContaining(["truncate", "grow", "basis-15", "max-w-max"]),
    );

    const actions = host.querySelector("[data-comment-row-actions]");
    expect(identity?.contains(actions ?? null)).toBe(false);
    expect(actions?.className).toContain("shrink-0");
    expect(actions?.className).not.toContain("invisible");
  });

  it("reserves hover-revealed actions so revealing them never reflows the card", () => {
    act(() =>
      root.render(
        <CommentRow
          avatar={null}
          name="Sam"
          revealActions="hover"
          actions={<button type="button">More</button>}
        />,
      ),
    );

    const actions = host.querySelector("[data-comment-row-actions]");
    const classes = actions?.className.split(/\s+/) ?? [];
    expect(classes).toContain("invisible");
    expect(classes).toContain("group-hover/comment:visible");
    expect(classes).toContain("group-focus-within/comment:visible");
    expect(classes).toContain("pointer-coarse:visible");
    expect(classes).not.toContain("hidden");
  });

  it("lays quiet actions over the author line, except on touch and small screens", () => {
    act(() =>
      root.render(
        <CommentRow
          avatar={null}
          name="Sam"
          actions={
            <>
              <button type="button">Resolve</button>
              <CommentQuietActions overlay>
                <button type="button">React</button>
              </CommentQuietActions>
            </>
          }
        />,
      ),
    );

    const quiet = host.querySelector("[data-comment-quiet-actions]");
    expect(quiet?.className.split(" ")).toEqual(
      expect.arrayContaining([
        "absolute",
        "end-full",
        "order-first",
        "max-md:static",
        "pointer-coarse:static",
        "group-hover/comment:bg-popover",
        "group-focus-within/comment:bg-popover",
      ]),
    );
    expect(
      host.querySelector("[data-comment-row-actions]")?.className.split(" "),
    ).toContain("relative");
  });

  it("draws quiet actions before the others when they share the line", () => {
    act(() =>
      root.render(
        <CommentQuietActions overlay={false}>
          <button type="button">React</button>
        </CommentQuietActions>,
      ),
    );

    const classes = host
      .querySelector("[data-comment-quiet-actions]")
      ?.className.split(" ");
    expect(classes).toContain("order-first");
    expect(classes).not.toContain("absolute");
  });
});
