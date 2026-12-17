// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import { useFormatters } from "./i18n.js";

describe("formatResetTime", () => {
  it("shows a time today, a weekday and time this week, and a date further out", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const now = new Date(2026, 11, 2, 10, 0);
    const today = new Date(2026, 11, 2, 16, 0);
    const thisWeek = new Date(2026, 11, 3, 1, 0);
    const later = new Date(2027, 0, 1, 0, 0);
    const resets = [today, thisWeek, later];
    let shown: string[] = [];
    function Probe() {
      const { formatResetTime } = useFormatters();
      shown = resets.map((at) => formatResetTime(at.toISOString(), now));
      return null;
    }
    const container = document.createElement("div");
    const root = createRoot(container);
    await act(async () => root.render(<Probe />));
    act(() => root.unmount());

    const format = (at: Date, options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat("en-US", options).format(at);
    expect(shown).toEqual([
      format(today, { timeStyle: "short" }),
      format(thisWeek, {
        weekday: "short",
        hour: "numeric",
        minute: "2-digit",
      }),
      format(later, {
        month: "long",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
    ]);
    vi.unstubAllGlobals();
  });
});
