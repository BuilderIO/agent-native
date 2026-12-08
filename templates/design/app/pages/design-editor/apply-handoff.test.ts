import { describe, expect, it } from "vitest";

import { applyBatchKeys, tweakHandoffRecord } from "./apply-handoff";
import type { PendingEditSessionMarkerResult } from "./pending-edit-session-marker";

const tweak = (newValue: number | string) =>
  tweakHandoffRecord({
    id: "twist",
    label: "Twist",
    oldValue: 1,
    newValue,
    cssVar: "--sail-twist",
  });

/** Mirrors the dismissal check: a key outside the submitted set re-exposes Apply. */
const isNewBatch = (submitted: string[], next: string[]) =>
  next.some((key) => !submitted.includes(key));

describe("applyBatchKeys", () => {
  it("treats a later value for an already submitted tweak as a new batch", () => {
    const submitted = applyBatchKeys({ local: [tweak(1.5)] });

    expect(isNewBatch(submitted, applyBatchKeys({ local: [tweak(1.5)] }))).toBe(
      false,
    );
    expect(
      isNewBatch(submitted, applyBatchKeys({ local: [tweak(1.67)] })),
    ).toBe(true);
  });

  it("does not confuse a number with the string that prints the same", () => {
    expect(applyBatchKeys({ local: [tweak(2)] })).not.toEqual(
      applyBatchKeys({ local: [tweak("2")] }),
    );
  });

  it("tracks value changes in a remote handoff's tweaks too", () => {
    const submitted = applyBatchKeys({
      local: [],
      remote: { revision: 3, records: [tweak(1.5)] },
    });

    expect(
      isNewBatch(
        submitted,
        applyBatchKeys({
          local: [],
          remote: { revision: 3, records: [tweak(1.67)] },
        }),
      ),
    ).toBe(true);
  });

  describe("recovery", () => {
    const recovery = (marker: PendingEditSessionMarkerResult, visible = true) =>
      applyBatchKeys({ local: [], recovery: { visible, marker } });

    it("adds no key while the recovery hint is hidden", () => {
      expect(
        recovery(
          { status: "present", marker: { count: 2, updatedAt: 10 } },
          false,
        ),
      ).toEqual([]);
    });

    it("treats a different lost session as a new batch", () => {
      const submitted = recovery({
        status: "present",
        marker: { count: 2, updatedAt: 10 },
      });

      expect(
        isNewBatch(
          submitted,
          recovery({
            status: "present",
            marker: { count: 2, updatedAt: 10 },
          }),
        ),
      ).toBe(false);
      expect(
        isNewBatch(
          submitted,
          recovery({
            status: "present",
            marker: { count: 3, updatedAt: 10 },
          }),
        ),
      ).toBe(true);
      expect(
        isNewBatch(
          submitted,
          recovery({
            status: "present",
            marker: { count: 2, updatedAt: 20 },
          }),
        ),
      ).toBe(true);
    });

    it("keeps an unreadable marker distinct from a readable one", () => {
      const unreadable = recovery({ status: "unavailable", reason: "denied" });

      expect(
        isNewBatch(
          unreadable,
          recovery({
            status: "present",
            marker: { count: 1, updatedAt: 10 },
          }),
        ),
      ).toBe(true);
      expect(
        isNewBatch(
          unreadable,
          recovery({ status: "unavailable", reason: "quota" }),
        ),
      ).toBe(true);
    });
  });
});
