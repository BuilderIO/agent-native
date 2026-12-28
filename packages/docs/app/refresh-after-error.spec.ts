import { describe, expect, it, vi } from "vitest";

import { refreshAfterError } from "./refresh-after-error";

function fakeWindow({ page = "/apps/reviews/t3/", onLine = true } = {}) {
  const kept = new Map<string, string>();
  const reload = vi.fn();
  const win = {
    navigator: { onLine },
    location: { pathname: page, reload },
    sessionStorage: {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
    },
  };
  return { win: win as unknown as Window, raw: win, reload };
}

describe("refreshAfterError", () => {
  it("refreshes a page once, then lets its error show", () => {
    const { win, reload } = fakeWindow();
    expect(refreshAfterError(win, 1_000)).toBe(true);
    expect(refreshAfterError(win, 60_000)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("refreshes another page, and the same page again later", () => {
    const { win, raw, reload } = fakeWindow();
    refreshAfterError(win, 1_000);
    raw.location.pathname = "/oss-benchmarks/";
    expect(refreshAfterError(win, 2_000)).toBe(true);
    expect(refreshAfterError(win, 400_000)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(3);
  });

  it("never refreshes offline or without somewhere to record it", () => {
    const offline = fakeWindow({ onLine: false });
    expect(refreshAfterError(offline.win)).toBe(false);
    const blocked = fakeWindow();
    blocked.raw.sessionStorage.setItem = () => {
      throw new Error("blocked");
    };
    expect(refreshAfterError(blocked.win)).toBe(false);
    expect(offline.reload).not.toHaveBeenCalled();
    expect(blocked.reload).not.toHaveBeenCalled();
  });
});
