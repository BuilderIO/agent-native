// @vitest-environment happy-dom

import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isApplePlatform } from "@/hooks/useDesignHotkeys";

import {
  ACTIONS_ISLAND_CLOSE_DELAY_MS,
  ACTIONS_ISLAND_OPEN_DELAY_MS,
  InteractActionsIsland,
} from "./interact-actions-island";

function must<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("expected element is missing");
  return value;
}

function Actions() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div data-slot="actions">
      <button type="button" data-slot="comments">
        Comments
      </button>
      <button
        type="button"
        data-slot="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
      >
        Menu
      </button>
      <button type="button" data-slot="share">
        Share
      </button>
    </div>
  );
}

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let outside: HTMLButtonElement;

async function mount(hasUnreadComments = false) {
  await act(async () => {
    root.render(
      <InteractActionsIsland
        label="Share and people"
        unreadLabel="Unread comments"
        hasUnreadComments={hasUnreadComments}
      >
        <Actions />
      </InteractActionsIsland>,
    );
  });
}

const island = () => must(host.querySelector("[data-design-actions-island]"));
const state = () => island().getAttribute("data-design-actions-island");
const toggle = () =>
  host.querySelector<HTMLButtonElement>("[data-design-actions-island-toggle]");
const slot = (name: string) =>
  must(host.querySelector<HTMLButtonElement>(`[data-slot="${name}"]`));

function pointer(type: "pointerover" | "pointerout", target: Element) {
  act(() => {
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        relatedTarget: type === "pointerout" ? outside : null,
      }),
    );
  });
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function press(key: string, init: KeyboardEventInit = {}, target?: Element) {
  act(() => {
    (target ?? document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, ...init }),
    );
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  outside = document.createElement("button");
  document.body.appendChild(outside);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  outside.remove();
  vi.useRealTimers();
});

describe("InteractActionsIsland", () => {
  it("starts folded to one named button with the actions hidden", async () => {
    await mount();
    expect(state()).toBe("folded");
    const button = must(toggle());
    expect(button.getAttribute("aria-label")).toBe("Share and people");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(slot("share").closest("[hidden]")).not.toBeNull();
  });

  it("unfolds on hover only after the open delay and folds after the close delay", async () => {
    await mount();
    pointer("pointerover", must(toggle()));
    advance(ACTIONS_ISLAND_OPEN_DELAY_MS - 1);
    expect(state()).toBe("folded");
    advance(1);
    expect(state()).toBe("open");
    expect(slot("share").closest("[hidden]")).toBeNull();

    pointer("pointerout", slot("share"));
    advance(ACTIONS_ISLAND_CLOSE_DELAY_MS - 1);
    expect(state()).toBe("open");
    advance(1);
    expect(state()).toBe("folded");
  });

  it("does not unfold when the pointer only passes over it", async () => {
    await mount();
    pointer("pointerover", must(toggle()));
    advance(ACTIONS_ISLAND_OPEN_DELAY_MS / 2);
    pointer("pointerout", must(toggle()));
    advance(ACTIONS_ISLAND_OPEN_DELAY_MS * 2);
    expect(state()).toBe("folded");
  });

  it("stays open when the pointer comes back before the close delay", async () => {
    await mount();
    pointer("pointerover", must(toggle()));
    advance(ACTIONS_ISLAND_OPEN_DELAY_MS);
    pointer("pointerout", slot("share"));
    advance(ACTIONS_ISLAND_CLOSE_DELAY_MS / 2);
    pointer("pointerover", slot("share"));
    advance(ACTIONS_ISLAND_CLOSE_DELAY_MS * 2);
    expect(state()).toBe("open");
  });

  it("unfolds on click", async () => {
    await mount();
    act(() => {
      must(toggle()).click();
    });
    expect(state()).toBe("open");
  });

  it("unfolds on keyboard focus and moves focus to Share", async () => {
    await mount();
    press("Tab", {}, document.body);
    act(() => {
      must(toggle()).focus();
    });
    expect(state()).toBe("open");
    expect(document.activeElement).toBe(slot("share"));
  });

  it("does not unfold when focus only follows a pointer press", async () => {
    await mount();
    act(() => {
      must(toggle()).dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true }),
      );
      must(toggle()).focus();
    });
    expect(state()).toBe("folded");
  });

  it("toggles with Shift and the primary modifier plus S", async () => {
    await mount();
    const chord = {
      shiftKey: true,
      metaKey: isApplePlatform(),
      ctrlKey: !isApplePlatform(),
    };
    press("S", chord, document.body);
    expect(state()).toBe("open");
    expect(document.activeElement).toBe(slot("share"));
    press("S", chord);
    expect(state()).toBe("folded");
    expect(document.activeElement).toBe(toggle());
  });

  it("folds on Escape and returns focus to the folded button", async () => {
    await mount();
    press("Tab", {}, document.body);
    act(() => {
      must(toggle()).focus();
    });
    expect(state()).toBe("open");
    press("Escape");
    expect(state()).toBe("folded");
    expect(document.activeElement).toBe(toggle());
  });

  it("holds open while a menu opened from inside it is open", async () => {
    await mount();
    pointer("pointerover", must(toggle()));
    advance(ACTIONS_ISLAND_OPEN_DELAY_MS);
    await act(async () => {
      slot("menu").click();
    });
    pointer("pointerout", slot("menu"));
    advance(ACTIONS_ISLAND_CLOSE_DELAY_MS * 3);
    expect(state()).toBe("open");

    await act(async () => {
      slot("menu").click();
    });
    advance(ACTIONS_ISLAND_CLOSE_DELAY_MS);
    expect(state()).toBe("folded");
  });

  it("marks unread comments on the folded button", async () => {
    await mount(true);
    const button = must(toggle());
    expect(
      button.querySelector("[data-design-actions-island-unread-dot]"),
    ).not.toBeNull();
    expect(button.getAttribute("aria-label")).toBe(
      "Share and people, Unread comments",
    );
  });

  it("shows no unread dot without unread comments", async () => {
    await mount(false);
    expect(
      must(toggle()).querySelector("[data-design-actions-island-unread-dot]"),
    ).toBeNull();
  });
});
