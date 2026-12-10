import { describe, expect, it } from "vitest";

import {
  EMBED_COPY_REFRESH_INTERVAL_MS,
  isEmbedCopyDue,
} from "./embed-refresh.js";

const now = Date.parse("2026-12-07T19:00:00.000Z");
const minutes = (count: number) => count * 60_000;

describe("isEmbedCopyDue", () => {
  it("asks again for a copy an hour old or more", () => {
    expect(EMBED_COPY_REFRESH_INTERVAL_MS).toBe(minutes(60));
    expect(isEmbedCopyDue({ copiedAt: "2026-12-07T18:00:00.000Z", now })).toBe(
      true,
    );
    expect(isEmbedCopyDue({ copiedAt: "2026-11-07T16:40:00.000Z", now })).toBe(
      true,
    );
  });

  it("leaves a copy made within the hour", () => {
    expect(isEmbedCopyDue({ copiedAt: "2026-12-07T18:01:00.000Z", now })).toBe(
      false,
    );
    expect(isEmbedCopyDue({ copiedAt: "2026-12-07T19:05:00.000Z", now })).toBe(
      false,
    );
  });

  it("doesn't ask twice within the hour, even when the copy stayed old", () => {
    expect(
      isEmbedCopyDue({
        copiedAt: "2026-11-07T16:40:00.000Z",
        lastAskedAt: now - minutes(59),
        now,
      }),
    ).toBe(false);
    expect(
      isEmbedCopyDue({
        copiedAt: "2026-11-07T16:40:00.000Z",
        lastAskedAt: now - minutes(60),
        now,
      }),
    ).toBe(true);
  });

  it("ignores an ask recorded later than now", () => {
    expect(
      isEmbedCopyDue({
        copiedAt: "2026-11-07T16:40:00.000Z",
        lastAskedAt: now + minutes(5),
        now,
      }),
    ).toBe(true);
  });

  it("asks for a copy with no readable date", () => {
    expect(isEmbedCopyDue({ copiedAt: "", now })).toBe(true);
    expect(isEmbedCopyDue({ copiedAt: "yesterday", now })).toBe(true);
  });

  it("takes another interval", () => {
    expect(
      isEmbedCopyDue({
        copiedAt: "2026-12-07T18:50:00.000Z",
        now,
        intervalMs: minutes(5),
      }),
    ).toBe(true);
  });
});
