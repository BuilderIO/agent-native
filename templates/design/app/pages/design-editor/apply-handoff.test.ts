import { describe, expect, it } from "vitest";

import {
  applyBatchKeys,
  composeApplyHandoff,
  deliveredLocalRecords,
  getDurableApplyHandoff,
  styleHandoffRecord,
  submittedApplyBatchKeys,
  tweakHandoffRecord,
} from "./apply-handoff";
import type { PendingEditSessionMarkerResult } from "./pending-edit-session-marker";

const gap = (newValue: number) =>
  tweakHandoffRecord({ id: "gap", label: "Gap", oldValue: 1, newValue });

describe("composeApplyHandoff", () => {
  it("orders remote, visuals, and tweak deltas after one leading full-app header", () => {
    const result = composeApplyHandoff({
      remote: {
        revision: 7,
        records: [styleHandoffRecord("remote-1", "Remote instructions")],
      },
      local: [
        styleHandoffRecord("visual-1", "Visual instructions"),
        tweakHandoffRecord({
          id: "spacing",
          label: "Spacing",
          oldValue: 2,
          newValue: 4,
        }),
      ],
      fullApp: { enabled: true, designId: "design-1" },
    });
    expect(result.prompt.startsWith("This is a full-app design")).toBe(true);
    expect(result.prompt.indexOf("send-builder-message")).toBeLessThan(
      result.prompt.indexOf("Remote instructions"),
    );
    expect(result.prompt.indexOf("Remote instructions")).toBeLessThan(
      result.prompt.indexOf("Visual instructions"),
    );
    expect(result.prompt.indexOf("Visual instructions")).toBeLessThan(
      result.prompt.indexOf("Changed tweaks"),
    );
    expect(result.prompt.match(/send-builder-message/g)).toHaveLength(2);
    expect(result.prompt.match(/This is a full-app design/g)).toHaveLength(1);
    expect(result.prompt).toContain("revision: 7,");
    expect(result.records.map((record) => record.key)).toEqual([
      "remote-1",
      "visual-1",
      "spacing",
    ]);
    expect(result.remote).toBe(true);
  });

  it("includes tweak-only deltas and keeps their acknowledgement explicit", () => {
    const result = composeApplyHandoff({
      local: [
        tweakHandoffRecord({
          id: "speed",
          label: "Speed",
          oldValue: 1,
          newValue: 3,
        }),
      ],
      fullApp: { enabled: true, designId: "design-1" },
    });
    expect(result.prompt).toContain("Speed (id: `speed`): 1 → 3");
    expect(result.prompt).toContain("acknowledge-visual-edit-pending");
    expect(result.prompt).toContain("revision: <exact-handoff-revision>");
    expect(result.remote).toBe(false);
    expect(getDurableApplyHandoff(result)).toEqual({
      pendingEditCount: 1,
      prompt: result.prompt,
      records: result.records,
    });
  });

  it("publishes one pending count per record", () => {
    const handoff = composeApplyHandoff({
      local: [
        styleHandoffRecord("visual-1", "Visual instructions"),
        styleHandoffRecord("visual-2", "More visual instructions"),
        gap(2),
      ],
      fullApp: { enabled: false },
    });
    expect(getDurableApplyHandoff(handoff)?.pendingEditCount).toBe(3);
    expect(getDurableApplyHandoff(handoff)?.prompt).toContain("Changed tweaks");
    expect(
      getDurableApplyHandoff(
        composeApplyHandoff({ local: [], fullApp: { enabled: false } }),
      ),
    ).toBeNull();
  });

  it("routes full-app tweaks through Builder without local source instructions", () => {
    const { prompt } = composeApplyHandoff({
      local: [gap(2)],
      fullApp: { enabled: true, designId: "d1" },
    });
    expect(prompt).toContain("send-builder-message");
    expect(prompt).not.toContain("Locate the source files");
    expect(prompt).not.toContain("verify the running page");
  });

  it("does not repeat a local change the durable handoff already carries", () => {
    const visual = styleHandoffRecord("v1", "Same visual instruction");
    const result = composeApplyHandoff({
      remote: { revision: 9, records: [visual, gap(2)] },
      local: [visual, gap(2)],
      fullApp: { enabled: true, designId: "d1" },
    });

    expect(result.prompt.match(/Same visual instruction/g)).toHaveLength(1);
    expect(result.prompt.match(/Gap \(id: `gap`\)/g)).toHaveLength(1);
    expect(result.records).toHaveLength(2);
  });

  it("sends a newer local tweak value instead of the stale published one", () => {
    const result = composeApplyHandoff({
      remote: { revision: 9, records: [gap(2)] },
      local: [gap(5)],
      fullApp: { enabled: false, designId: "d1" },
    });

    expect(result.prompt).toContain("Gap (id: `gap`): 1 → 5");
    expect(result.prompt).not.toContain("1 → 2");
    expect(result.prompt).toContain('appliedTweaks: [{ id: "gap", value: 5 }]');
    expect(result.records).toEqual([gap(5)]);
  });

  it("keeps every uncovered local edit's own instructions when an earlier edit is covered", () => {
    const first = styleHandoffRecord("v1", "First edit instructions");
    const second = styleHandoffRecord("v2", "Second edit instructions");
    const result = composeApplyHandoff({
      remote: { revision: 3, records: [first] },
      local: [first, second],
      fullApp: { enabled: false },
    });

    expect(result.prompt).toContain("First edit instructions");
    expect(result.prompt).toContain("Second edit instructions");
    expect(result.records).toEqual([first, second]);
  });

  it("finalizes local edits the durable handoff already carried", () => {
    const covered = styleHandoffRecord("v1", "Covered instructions");
    const fresh = styleHandoffRecord("v2", "Fresh instructions");
    const handoff = composeApplyHandoff({
      remote: { revision: 3, records: [covered] },
      local: [covered, fresh],
      fullApp: { enabled: false },
    });

    expect(deliveredLocalRecords(handoff, [covered, fresh])).toEqual([
      covered,
      fresh,
    ]);
    expect(
      deliveredLocalRecords(handoff, [
        covered,
        styleHandoffRecord("v1", "Edited after Apply"),
      ]),
    ).toEqual([covered]);
  });

  it("keeps localhost source instructions when a disabled full app has an id", () => {
    const { prompt } = composeApplyHandoff({
      local: [gap(2)],
      fullApp: { enabled: false, designId: "d1" },
    });
    expect(prompt).toContain("Apply the remix board changes to source code");
    expect(prompt).toContain("Locate the source files");
    expect(prompt).not.toContain("send-builder-message");
  });

  it("uses the current design ID in local tweak acknowledgement instructions", () => {
    const handoff = composeApplyHandoff({
      local: [
        tweakHandoffRecord({
          id: "radius",
          label: "Corner radius",
          oldValue: "8px",
          newValue: "12px",
        }),
      ],
      fullApp: { enabled: false, designId: "design-123" },
    });

    expect(handoff.prompt).toContain(
      'acknowledge-visual-edit-pending with { designId: "design-123",',
    );
    expect(handoff.prompt).toContain(
      "Apply the remix board changes to source code and verify the running page.",
    );
    expect(handoff.prompt).not.toContain("send-builder-message");
  });

  it("tells the agent which revision to acknowledge for a remote style-only handoff", () => {
    const { prompt } = composeApplyHandoff({
      remote: {
        revision: 12,
        records: [styleHandoffRecord("v1", "Remote style")],
      },
      local: [],
      fullApp: { enabled: false },
    });
    expect(prompt).toContain("acknowledge only revision 12");
  });
});

const batchTweak = (newValue: number | string) =>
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

describe("submittedApplyBatchKeys", () => {
  it("does not mark local edits as submitted by a review-only prompt", () => {
    const suggestion = { revision: 8, text: "Review this suggestion" };
    const local = batchTweak(1.5);
    const submitted = submittedApplyBatchKeys({
      handoff: { prompt: "review prompt", records: [], remote: false },
      remote: { revision: 8, reviewOnly: true },
      suggestion,
      recovery: {
        visible: true,
        marker: { status: "present", marker: { count: 1, updatedAt: 10 } },
      },
    });

    expect([...submitted].sort()).toEqual(
      applyBatchKeys({
        local: [],
        suggestion,
        recovery: {
          visible: true,
          marker: { status: "present", marker: { count: 1, updatedAt: 10 } },
        },
      }).sort(),
    );
    expect(
      isNewBatch(
        submitted,
        applyBatchKeys({
          local: [local],
          suggestion,
          recovery: {
            visible: true,
            marker: { status: "present", marker: { count: 1, updatedAt: 10 } },
          },
        }),
      ),
    ).toBe(true);
  });

  it("tracks delivered remote records without consuming a separate suggestion", () => {
    const suggestion = { revision: 9, text: "Another suggestion" };
    const remote = batchTweak(2);
    const submitted = submittedApplyBatchKeys({
      handoff: { prompt: "apply prompt", records: [remote], remote: true },
      remote: { revision: 8 },
    });

    expect([...submitted].sort()).toEqual(
      applyBatchKeys({
        local: [],
        remote: { revision: 8, records: [remote] },
      }).sort(),
    );
    expect(
      isNewBatch(
        submitted,
        applyBatchKeys({
          local: [],
          remote: { revision: 8, records: [remote] },
          suggestion,
        }),
      ),
    ).toBe(true);
  });
});

describe("applyBatchKeys", () => {
  it("treats a later value for an already submitted tweak as a new batch", () => {
    const submitted = applyBatchKeys({ local: [batchTweak(1.5)] });

    expect(
      isNewBatch(submitted, applyBatchKeys({ local: [batchTweak(1.5)] })),
    ).toBe(false);
    expect(
      isNewBatch(submitted, applyBatchKeys({ local: [batchTweak(1.67)] })),
    ).toBe(true);
  });

  it("does not confuse a number with the string that prints the same", () => {
    expect(applyBatchKeys({ local: [batchTweak(2)] })).not.toEqual(
      applyBatchKeys({ local: [batchTweak("2")] }),
    );
  });

  it("tracks a visible recovery marker alongside a submitted edit batch", () => {
    const marker = {
      status: "present",
      marker: { count: 2, updatedAt: 10 },
    } satisfies PendingEditSessionMarkerResult;
    const handoff = {
      prompt: "apply prompt",
      records: [batchTweak(2)],
      remote: false,
    };
    const submitted = submittedApplyBatchKeys({
      handoff,
      recovery: { visible: true, marker },
    });

    expect(
      isNewBatch(
        submitted,
        applyBatchKeys({
          local: handoff.records,
          recovery: { visible: true, marker },
        }),
      ),
    ).toBe(false);
  });

  it("does not keep a remote record pending when a local edit supersedes it", () => {
    const remote = batchTweak(1.5);
    const local = batchTweak(2);
    const visible = applyBatchKeys({
      local: [local],
      remote: { revision: 3, records: [remote] },
    });
    const submitted = submittedApplyBatchKeys({
      handoff: { prompt: "apply prompt", records: [local], remote: true },
      remote: { revision: 3 },
    });

    expect([...visible].sort()).toEqual([...submitted].sort());
    expect(isNewBatch(submitted, visible)).toBe(false);
  });

  it("tracks value changes in a remote handoff's tweaks too", () => {
    const submitted = applyBatchKeys({
      local: [],
      remote: { revision: 3, records: [batchTweak(1.5)] },
    });

    expect(
      isNewBatch(
        submitted,
        applyBatchKeys({
          local: [],
          remote: { revision: 3, records: [batchTweak(1.67)] },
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
