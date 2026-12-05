// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  searchParams: new URLSearchParams(),
  setSearchParams: vi.fn(),
  useRecordingSearch: vi.fn(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, values?: Record<string, unknown>) =>
    key === "searchBar.matchAt"
      ? `Match at ${values?.time} in video`
      : key === "searchBar.transcript"
        ? "Transcript"
        : key,
}));

vi.mock("@tabler/icons-react", () => {
  const Icon = () => <span />;
  return { IconClock: Icon, IconSearch: Icon, IconX: Icon };
});

vi.mock("react-router", () => ({
  useNavigate: () => mocks.navigate,
  useSearchParams: () => [mocks.searchParams, mocks.setSearchParams],
}));

vi.mock("@/components/player/scrubber", () => ({
  msToClock: (value: number) => {
    const seconds = Math.floor(value / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  },
}));

vi.mock("@/components/ui/popover", () => {
  const Passthrough = ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  );
  return {
    Popover: Passthrough,
    PopoverContent: Passthrough,
    PopoverAnchor: Passthrough,
  };
});

vi.mock("@/hooks/use-library", () => ({
  useRecordingSearch: mocks.useRecordingSearch,
}));

vi.mock("@/lib/utils", () => ({
  cn: (...values: Array<string | undefined>) =>
    values.filter(Boolean).join(" "),
  shortcutLabel: (shortcut: string) => shortcut,
}));

import { SearchBar } from "./search-bar";

describe("SearchBar command-menu handoff", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    mocks.navigate.mockReset();
    mocks.searchParams = new URLSearchParams();
    mocks.setSearchParams.mockReset();
    mocks.useRecordingSearch.mockReset().mockReturnValue({
      data: { results: [] },
      isFetching: false,
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    if (vi.isFakeTimers()) {
      vi.clearAllTimers();
      vi.useRealTimers();
    }
    vi.unstubAllGlobals();
  });

  it("focuses the recordings input and clears the route marker", () => {
    mocks.searchParams = new URLSearchParams({ focus: "search" });
    act(() => root.render(<SearchBar />));

    const input = container.querySelector<HTMLInputElement>("input");
    expect(input).not.toBeNull();
    expect(document.activeElement).toBe(input);
    expect(mocks.setSearchParams).toHaveBeenCalledWith(expect.any(Function), {
      replace: true,
    });
  });

  it("leaves Cmd+K available for the app command menu", () => {
    act(() => root.render(<SearchBar />));

    const input = container.querySelector<HTMLInputElement>("input");
    expect(input).not.toBeNull();

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          key: "k",
          metaKey: true,
        }),
      );
    });

    expect(document.activeElement).not.toBe(input);
    expect(mocks.setSearchParams).not.toHaveBeenCalled();
  });

  it("focuses search when / is pressed outside a text field", () => {
    act(() => root.render(<SearchBar />));

    const input = container.querySelector<HTMLInputElement>("input");
    expect(input).not.toBeNull();
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "/",
    });

    void act(() => window.dispatchEvent(event));

    expect(document.activeElement).toBe(input);
    expect(event.defaultPrevented).toBe(true);
  });

  it("focuses search when / requires Shift on the current keyboard layout", () => {
    act(() => root.render(<SearchBar />));

    const input = container.querySelector<HTMLInputElement>("input");
    expect(input).not.toBeNull();
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "/",
      shiftKey: true,
    });

    void act(() => window.dispatchEvent(event));

    expect(document.activeElement).toBe(input);
    expect(event.defaultPrevented).toBe(true);
  });

  it("leaves / available while typing in a text field", () => {
    act(() => root.render(<SearchBar />));

    const otherInput = document.createElement("input");
    document.body.appendChild(otherInput);
    otherInput.focus();
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "/",
    });

    void act(() => otherInput.dispatchEvent(event));

    expect(document.activeElement).toBe(otherInput);
    expect(event.defaultPrevented).toBe(false);
    otherInput.remove();
  });

  it("shows the slash shortcut", () => {
    act(() => root.render(<SearchBar />));

    expect(container.textContent).toContain("/");
    const input = container.querySelector<HTMLInputElement>("input");
    expect(input?.type).toBe("search");
    expect(input?.getAttribute("aria-label")).toBe("searchBar.placeholder");
    expect(input?.className).toContain("focus-visible:ring-inset");
    expect(input?.className).toContain("focus-visible:ring-offset-0");
    expect(input?.className).toContain("focus-visible:ring-ring/40");
    expect(container.querySelector("kbd")?.dataset.slot).toBe("kbd");
    expect(container.querySelector("kbd")?.textContent).toBe("/");
    expect(container.textContent).not.toContain("cmd+k");
  });

  it("searches only the latest query after 200ms", () => {
    vi.useFakeTimers();
    act(() => root.render(<SearchBar />));

    const input = container.querySelector<HTMLInputElement>("input");
    expect(input).not.toBeNull();

    const inputValueSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    expect(inputValueSetter).toBeDefined();

    const enterQuery = (query: string) => {
      act(() => {
        if (!input || !inputValueSetter) return;
        inputValueSetter.call(input, query);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    };

    enterQuery("c");
    void act(() => vi.advanceTimersByTime(100));
    enterQuery("cl");
    void act(() => vi.advanceTimersByTime(100));
    enterQuery("clip");

    expect(input?.value).toBe("clip");
    expect(mocks.useRecordingSearch).not.toHaveBeenCalledWith("c");
    expect(mocks.useRecordingSearch).not.toHaveBeenCalledWith("cl");
    expect(mocks.useRecordingSearch).not.toHaveBeenCalledWith("clip");

    void act(() => vi.advanceTimersByTime(199));
    expect(mocks.useRecordingSearch).not.toHaveBeenCalledWith("clip");

    void act(() => vi.advanceTimersByTime(1));
    expect(mocks.useRecordingSearch).toHaveBeenLastCalledWith("clip");
  });

  it("labels the match time as a position within the video and seeks there", () => {
    vi.useFakeTimers();
    mocks.useRecordingSearch.mockReturnValue({
      data: {
        results: [
          {
            id: "recording-1",
            title: "Clip title",
            description: "",
            thumbnailUrl: null,
            trashedAt: "2026-09-22T12:00:00.000Z",
            durationMs: 30_000,
            matchType: "transcript",
            snippet: "A matching transcript excerpt",
            matchMs: 2_000,
            matchPanel: "transcript",
            createdAt: "2026-09-22T00:00:00.000Z",
            updatedAt: "2026-09-22T00:00:00.000Z",
          },
        ],
      },
      isFetching: false,
    });
    act(() => root.render(<SearchBar />));

    const input = container.querySelector<HTMLInputElement>("input");
    const inputValueSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    expect(input).not.toBeNull();
    expect(inputValueSetter).toBeDefined();

    act(() => {
      if (!input || !inputValueSetter) return;
      inputValueSetter.call(input, "matching");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    void act(() => vi.advanceTimersByTime(200));

    expect(container.textContent).toContain("Transcript");
    expect(container.textContent).toContain("Match at 0:02 in video");
    expect(container.textContent).toContain("navigation.trash");

    const result = container.querySelector<HTMLElement>('[role="option"]');
    expect(result).not.toBeNull();
    act(() => result?.click());

    expect(mocks.navigate).toHaveBeenCalledWith(
      "/r/recording-1?t=2&panel=transcript",
    );
  });

  it("syncs with the URL ?q= parameter and updates it on Enter and clear", () => {
    mocks.searchParams = new URLSearchParams({ q: "onboarding" });
    act(() => root.render(<SearchBar />));

    const input = container.querySelector<HTMLInputElement>("input");
    expect(input?.value).toBe("onboarding");

    mocks.searchParams = new URLSearchParams({ q: "pricing" });
    act(() => root.render(<SearchBar />));
    expect(input?.value).toBe("pricing");

    const inputValueSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    act(() => {
      inputValueSetter?.call(input, "  launch demo  ");
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => {
      input?.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
    });
    expect(mocks.setSearchParams).toHaveBeenCalled();
    const enterCalls = mocks.setSearchParams.mock.calls;
    const enterUpdater = enterCalls[enterCalls.length - 1]?.[0] as (
      prev: URLSearchParams,
    ) => URLSearchParams;
    expect(enterUpdater(new URLSearchParams("sort=recent")).get("q")).toBe(
      "launch demo",
    );

    const clearButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="searchBar.clear"]',
    );
    expect(clearButton).not.toBeNull();
    act(() => clearButton?.click());
    const clearCalls = mocks.setSearchParams.mock.calls;
    const clearUpdater = clearCalls[clearCalls.length - 1]?.[0] as (
      prev: URLSearchParams,
    ) => URLSearchParams;
    expect(clearUpdater(new URLSearchParams("q=pricing")).has("q")).toBe(false);
  });

  it("ignores Enter while IME composition is active", () => {
    act(() => root.render(<SearchBar />));

    const input = container.querySelector<HTMLInputElement>("input");
    const inputValueSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    act(() => {
      inputValueSetter?.call(input, "nihon");
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const composingEnter = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "Enter",
      isComposing: true,
    });
    act(() => {
      input?.dispatchEvent(composingEnter);
    });

    expect(composingEnter.defaultPrevented).toBe(false);
    expect(mocks.setSearchParams).not.toHaveBeenCalled();
  });
});
