// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  countdownSecondsLeft,
  type DesignSpotlightSession,
} from "@/hooks/use-spotlight";

import { DesignSpotlightHint } from "./DesignSpotlightHint";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, unknown>) =>
    options ? `${key}:${JSON.stringify(options)}` : key,
}));

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const session = (over: Partial<DesignSpotlightSession> = {}) => ({
  spotlighterEmail: "ana@example.com",
  spotlighterName: "Ana",
  startedAt: "2026-12-04T10:00:00.000Z",
  isMine: false,
  countdownEndsAt: Date.now() - 1,
  myResponse: "pending" as const,
  progress: null,
  takeover: null,
  takeoverRequestedByMe: false,
  ...over,
});

const fns = () => ({
  onFollow: vi.fn(),
  onStopFollowing: vi.fn(),
  onStopSpotlight: vi.fn(),
  onAnswer: vi.fn(),
  onAnswerTakeover: vi.fn(),
});

const render = (props: Partial<Parameters<typeof DesignSpotlightHint>[0]>) =>
  act(async () =>
    root.render(
      <DesignSpotlightHint
        session={session()}
        followingEmail={null}
        inset={{ left: 0, right: 0 }}
        {...fns()}
        {...props}
      />,
    ),
  );

const press = (label: string) =>
  act(async () =>
    [...host.querySelectorAll("button")]
      .find((b) => b.textContent.includes(label))
      ?.click(),
  );
const bar = () => host.querySelector("[data-design-spotlight-hint]");

describe("countdownSecondsLeft", () => {
  it("rounds up and never goes negative", () => {
    expect(countdownSecondsLeft(5000, 0)).toBe(5);
    expect(countdownSecondsLeft(5000, 4001)).toBe(1);
    expect(countdownSecondsLeft(5000, 9000)).toBe(0);
  });
});

describe("DesignSpotlightHint viewer", () => {
  it("shows nothing during the spotlighter's countdown", async () => {
    await render({ session: session({ countdownEndsAt: Date.now() + 3000 }) });
    expect(host.textContent).toBe("");
  });

  it("asks with Deny and Accept and never follows unasked", async () => {
    const f = fns();
    await render(f);
    expect(bar()?.getAttribute("data-design-spotlight-hint")).toBe("request");
    expect(host.querySelector('[role="status"]')).not.toBeNull();
    expect(host.textContent).toContain('wouldLike:{"name":"Ana"}');
    await act(async () => void vi.advanceTimersByTime(30_000));
    expect(f.onFollow).not.toHaveBeenCalled();
    expect(f.onAnswer).not.toHaveBeenCalled();
    await press("spotlight.accept");
    expect(f.onAnswer).toHaveBeenCalledWith("accepted");
  });

  it("Deny answers denied and dismisses for this viewer", async () => {
    const f = fns();
    await render(f);
    await press("spotlight.deny");
    expect(f.onAnswer).toHaveBeenCalledWith("denied");
    await render({ ...f, session: session({ myResponse: "denied" }) });
    expect(host.textContent).toBe("");
    expect(f.onFollow).not.toHaveBeenCalled();
  });

  it("waits until open menus close before asking", async () => {
    const menu = document.createElement("div");
    menu.setAttribute("role", "menu");
    menu.setAttribute("data-open", "");
    document.body.append(menu);
    await render({});
    await act(async () => void vi.advanceTimersByTime(300));
    expect(bar()).toBeNull();
    menu.remove();
    await act(async () => void vi.advanceTimersByTime(300));
    expect(bar()?.getAttribute("data-design-spotlight-hint")).toBe("request");
  });

  it("follows once after accepting and shows the following bar with an outline", async () => {
    const f = fns();
    await render({
      ...f,
      session: session({ myResponse: "accepted" }),
      followingEmail: "ana@example.com",
    });
    expect(f.onFollow).toHaveBeenCalledTimes(1);
    expect(f.onFollow).toHaveBeenCalledWith("ana@example.com");
    expect(host.textContent).toContain('following:{"name":"Ana"}');
    expect(
      host.querySelector("[data-design-spotlight-outline]"),
    ).not.toBeNull();
  });

  it("leaving by wheel stops following and answers denied", async () => {
    const f = fns();
    await render({
      ...f,
      session: session({ myResponse: "accepted" }),
      followingEmail: "ana@example.com",
    });
    await act(
      async () =>
        void document.body.dispatchEvent(new Event("wheel", { bubbles: true })),
    );
    expect(f.onStopFollowing).toHaveBeenCalled();
    expect(f.onAnswer).toHaveBeenCalledWith("denied");
  });
});

describe("DesignSpotlightHint spotlighter", () => {
  it("counts down with Cancel and Esc, which cancels", async () => {
    const f = fns();
    await render({
      ...f,
      session: session({ isMine: true, countdownEndsAt: Date.now() + 3000 }),
    });
    expect(host.textContent).toContain('startsIn:{"count":3}');
    expect(
      host
        .querySelector("[data-design-spotlight-outline]")
        ?.getAttribute("data-design-spotlight-outline"),
    ).toBe("soft");
    await act(async () => void vi.advanceTimersByTime(1000));
    expect(host.textContent).toContain('startsIn:{"count":2}');
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(f.onStopSpotlight).toHaveBeenCalledTimes(1);
  });

  it("shows N of M accepted and only Stop ends it, not Esc", async () => {
    const f = fns();
    await render({
      ...f,
      session: session({ isMine: true, progress: { accepted: 2, total: 3 } }),
    });
    expect(host.textContent).toContain(
      'spotlightingProgress:{"accepted":2,"total":3}',
    );
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(f.onStopSpotlight).not.toHaveBeenCalled();
    await press("spotlight.stop");
    expect(f.onStopSpotlight).toHaveBeenCalled();
  });

  it("drops the count when nobody else is present", async () => {
    await render({
      session: session({ isMine: true, progress: { accepted: 0, total: 0 } }),
    });
    expect(host.textContent).toContain("spotlightingYou");
  });

  it("asks about a takeover request, approve or deny", async () => {
    const f = fns();
    const takeover = {
      requesterEmail: "vee@example.com",
      requesterName: "Vee",
      endsAt: Date.now() + 10_000,
    };
    await render({ ...f, session: session({ isMine: true, takeover }) });
    expect(bar()?.getAttribute("data-design-spotlight-hint")).toBe("takeover");
    expect(host.textContent).toContain('wouldLike:{"name":"Vee"}');
    await press("spotlight.accept");
    expect(f.onAnswerTakeover).toHaveBeenCalledWith(true);
    await press("spotlight.deny");
    expect(f.onAnswerTakeover).toHaveBeenCalledWith(false);
  });

  it("renders nothing without a spotlight", async () => {
    await render({ session: null });
    expect(host.textContent).toBe("");
  });
});
