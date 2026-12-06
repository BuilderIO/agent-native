import { describe, expect, it } from "vitest";

import { chatAge } from "./chat-list";

const t = (key: string, values?: Record<string, unknown>) =>
  values ? `${key}:${String(values.n)}` : key;

describe("chatAge", () => {
  const now = 10 * 24 * 60 * 60_000;

  it.each([
    [0, "mvpShell.timeNow"],
    [49_000, "mvpShell.timeNow"],
    [50_000, "mvpShell.timeMinutes:1"],
    [59 * 60_000, "mvpShell.timeMinutes:59"],
    [60 * 60_000, "mvpShell.timeHours:1"],
    [23 * 60 * 60_000 + 59 * 60_000, "mvpShell.timeHours:23"],
    [24 * 60 * 60_000, "mvpShell.timeDays:1"],
    [3 * 24 * 60 * 60_000, "mvpShell.timeDays:3"],
  ])("formats %d ms ago as %s", (elapsed, expected) => {
    expect(chatAge(now - elapsed, now, t)).toBe(expected);
  });

  it("treats a time ahead of the clock as now", () => {
    expect(chatAge(now + 5_000, now, t)).toBe("mvpShell.timeNow");
  });
});
