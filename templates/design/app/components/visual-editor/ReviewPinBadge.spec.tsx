// @vitest-environment happy-dom

import { act, createRef, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/use-avatar", () => ({
  useAvatarUrl: () => null,
}));

import { ReviewPinBadge, uniqueReviewPinAuthors } from "./ReviewPinBadge";

const AUTHORS = [
  { email: "reviewer@example.com" },
  { email: "second@example.com" },
];

describe("ReviewPinBadge", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const render = (element: ReactElement) => act(() => root.render(element));
  const pin = () => container.querySelector<HTMLButtonElement>("button");

  it("stacks the authors and shows the comment count", () => {
    render(<ReviewPinBadge authors={AUTHORS} count={3} ariaLabel="Thread" />);

    expect(pin()?.getAttribute("aria-label")).toBe("Thread");
    expect(pin()?.textContent).toBe("RS3");
  });

  it("draws a named author as two letters, hidden from screen readers like the rest of the pin", () => {
    render(
      <ReviewPinBadge
        authors={[{ name: "Enzo Ames", email: "enzo@example.com" }]}
        ariaLabel="Thread"
      />,
    );

    expect(pin()?.textContent).toBe("EA");
    expect(pin()?.querySelector('[aria-hidden="true"]')?.textContent).toBe(
      "EA",
    );
  });

  it("stacks an agent's mark with people, with no letters for the agent", () => {
    render(
      <ReviewPinBadge
        authors={[
          { name: "Enzo Ames", email: "enzo@example.com" },
          { name: "Claude", agent: { kind: "claude" } },
        ]}
        ariaLabel="Thread"
      />,
    );

    expect(pin()?.textContent).toBe("EA");
    expect(pin()?.querySelectorAll("svg")).toHaveLength(1);
  });

  it("marks the selected pin so the part draws its double ring", () => {
    render(
      <ReviewPinBadge authors={AUTHORS} ariaLabel="Thread" selected={false} />,
    );
    // oracle-change: the pin now draws ring, unread fill and resolved state through the comment-pin part, so tests assert its data attributes
    expect(pin()?.hasAttribute("data-selected")).toBe(false);

    render(<ReviewPinBadge authors={AUTHORS} ariaLabel="Thread" selected />);

    expect(pin()?.hasAttribute("data-selected")).toBe(true);
    expect(pin()?.className).toContain("comment-pin");
  });

  it("fills an unread pin through the part instead of adding a dot", () => {
    render(<ReviewPinBadge authors={AUTHORS} ariaLabel="Thread" />);
    expect(pin()?.hasAttribute("data-unread")).toBe(false);

    render(<ReviewPinBadge authors={AUTHORS} ariaLabel="Thread" unread />);

    expect(pin()?.hasAttribute("data-unread")).toBe(true);
    expect(pin()?.querySelector("[data-review-pin-unread-dot]")).toBeNull();
  });

  it("keeps the avatars and count when the pin is unread", () => {
    render(
      <ReviewPinBadge authors={AUTHORS} count={3} ariaLabel="Thread" unread />,
    );

    expect(pin()?.textContent).toBe("RS3");
  });

  it("keeps unread and selected together", () => {
    render(
      <ReviewPinBadge authors={AUTHORS} ariaLabel="Thread" unread selected />,
    );

    expect(pin()?.hasAttribute("data-unread")).toBe(true);
    expect(pin()?.hasAttribute("data-selected")).toBe(true);
  });

  describe("resolved", () => {
    const check = () =>
      container.querySelector<SVGElement>("[data-review-pin-resolved-check]");
    // Opacity anywhere on the pin or its parts would dim the initials.
    const dimmed = () =>
      [pin(), ...Array.from(pin()?.querySelectorAll("*") ?? [])].filter(
        (element) =>
          /(^|\s)opacity-/.test(element?.getAttribute("class") ?? "") ||
          /opacity/.test(element?.getAttribute("style") ?? ""),
      );

    it("keeps the initials and avatars at full opacity instead of dimming the pin", () => {
      render(
        <ReviewPinBadge
          authors={AUTHORS}
          count={3}
          ariaLabel="Thread, resolved"
          resolved
        />,
      );

      expect(dimmed()).toEqual([]);
      expect(pin()?.textContent).toBe("RS3");
    });

    it("shows a check that screen readers skip, and the part mutes the pin", () => {
      render(<ReviewPinBadge authors={AUTHORS} ariaLabel="Thread" resolved />);

      expect(check()).not.toBeNull();
      expect(check()?.getAttribute("aria-hidden")).toBe("true");
      expect(pin()?.hasAttribute("data-resolved")).toBe(true);
      expect(pin()?.contains(check())).toBe(true);
      expect(pin()?.getAttribute("aria-label")).toBe("Thread");
    });

    it("places the check after the avatars and the count", () => {
      render(
        <ReviewPinBadge
          authors={AUTHORS}
          count={3}
          ariaLabel="Thread"
          resolved
        />,
      );

      expect(
        Array.from(pin()?.children ?? []).map((child) =>
          child.hasAttribute("data-review-pin-resolved-check")
            ? "check"
            : child.textContent,
        ),
      ).toEqual(["R", "S", "3", "check"]);
    });

    it("leaves an open pin without the check", () => {
      render(<ReviewPinBadge authors={AUTHORS} ariaLabel="Thread" />);

      expect(check()).toBeNull();
    });

    it("keeps the unread fill, the selected ring and the count beside the check", () => {
      render(
        <ReviewPinBadge
          authors={AUTHORS}
          count={2}
          ariaLabel="Thread"
          resolved
          unread
          selected
        />,
      );

      expect(check()).not.toBeNull();
      expect(pin()?.hasAttribute("data-unread")).toBe(true);
      expect(pin()?.hasAttribute("data-selected")).toBe(true);
      expect(pin()?.textContent).toBe("RS2");
    });

    it("hides the check while a pin is pending", () => {
      render(
        <ReviewPinBadge
          authors={AUTHORS}
          ariaLabel="Thread"
          resolved
          pending
        />,
      );

      expect(check()).toBeNull();
    });
  });

  it("passes the ref and button attributes through to the button", () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <ReviewPinBadge
        ref={ref}
        authors={AUTHORS}
        ariaLabel="Thread"
        aria-expanded={true}
        aria-haspopup="dialog"
      />,
    );

    expect(ref.current).toBe(pin());
    expect(pin()?.getAttribute("aria-expanded")).toBe("true");
    expect(pin()?.getAttribute("aria-haspopup")).toBe("dialog");
  });
});

describe("uniqueReviewPinAuthors", () => {
  it("keeps the first of each author by email, name, or agent kind", () => {
    expect(
      uniqueReviewPinAuthors([
        { email: "A@example.com" },
        { email: "a@example.com", name: "Alex" },
        { name: "Sam" },
        { name: "sam" },
        { name: "Claude", agent: { kind: "claude" } },
        { name: "Claude", agent: { kind: "claude" } },
      ]),
    ).toEqual([
      { email: "A@example.com" },
      { name: "Sam" },
      { name: "Claude", agent: { kind: "claude" } },
    ]);
  });

  it("tells agents that share their owner's email apart, and from the owner", () => {
    const owner = { name: "Alex", email: "alex@example.com" };
    const claude = {
      name: "Claude",
      email: "alex@example.com",
      agent: { kind: "claude" as const },
    };
    const codex = {
      name: "Codex",
      email: "alex@example.com",
      agent: { kind: "codex" as const },
    };
    expect(
      uniqueReviewPinAuthors([owner, claude, codex, { ...claude }]),
    ).toEqual([owner, claude, codex]);
  });
});
