import { measureCpuMs } from "@agent-native/core/testing/cpu-time";
import { describe, expect, it } from "vitest";

import { bodyHoldsChanges } from "./document-intent-merge.js";
import { mergeMarkerFallbackBlocks } from "./marker-fallback-block-merge.js";

describe("mergeMarkerFallbackBlocks (Item 5)", () => {
  it("combines non-overlapping block additions, edits, and deletions", () => {
    const base = "P1 alpha\nP2 beta\nP3 gamma\nP4 delta";
    const candidate = "P1 alpha HUMAN\nP3 gamma\nP4 delta";
    const current = "P1 alpha\nP2 beta\nP3 gamma\nP4 delta AGENT\nP5 new";
    const merged = mergeMarkerFallbackBlocks({
      baseContent: base,
      candidateContent: candidate,
      currentContent: current,
    });
    expect(merged).not.toBeNull();
    expect(merged?.content).toBe(
      "P1 alpha HUMAN\nP3 gamma\nP4 delta AGENT\nP5 new",
    );
  });

  it("keeps both paragraphs when person and agent both add a paragraph at the same spot (4a) and satisfies bodyHoldsChanges", () => {
    const base = "P1 alpha\nP2 beta";
    const candidate = "P1 alpha\nP2 beta\nP4 person PWORD";
    const current = "P1 alpha\nP2 beta\nP5 agent AGENTW";
    const merged = mergeMarkerFallbackBlocks({
      baseContent: base,
      candidateContent: candidate,
      currentContent: current,
    });
    expect(merged).not.toBeNull();
    expect(merged?.content).toContain("P4 person PWORD");
    expect(merged?.content).toContain("P5 agent AGENTW");
    expect(bodyHoldsChanges(base, merged?.content ?? "", candidate)).toBe(true);
  });

  it("keeps both insertions when person and agent both append to the same paragraph (4b) and satisfies bodyHoldsChanges", () => {
    const base = "P1 alpha\nP2 beta";
    const candidate = "P1 alpha\nP2 beta PWORD";
    const current = "P1 alpha\nP2 beta AGENTW";
    const merged = mergeMarkerFallbackBlocks({
      baseContent: base,
      candidateContent: candidate,
      currentContent: current,
    });
    expect(merged).not.toBeNull();
    expect(merged?.content).toContain("PWORD");
    expect(merged?.content).toContain("AGENTW");
    expect(bodyHoldsChanges(base, merged?.content ?? "", candidate)).toBe(true);
  });

  it("removes a block only when the other side left it unchanged, keeping agent edits on everything-cleared", () => {
    const base = "P1\nP2\nP3\nP4\nP5";
    const candidate = "NEXT_SAVE_OK";
    const current = "P1\nP2\nP3 AGENT_G\nP4\nP5";
    const merged = mergeMarkerFallbackBlocks({
      baseContent: base,
      candidateContent: candidate,
      currentContent: current,
    });
    expect(merged).not.toBeNull();
    expect(merged?.content).toContain("AGENT_G");
    expect(merged?.content).toContain("NEXT_SAVE_OK");
    expect(merged?.content).not.toContain("P1");
    expect(merged?.content).not.toContain("P2");
  });

  it("keeps both blocks on destructive same-span replacement without duplicating identical blocks", () => {
    const base = "Ship on Tuesday.";
    const candidate = "Ship on Wednesday.";
    const current = "Ship on Thursday.";
    const merged = mergeMarkerFallbackBlocks({
      baseContent: base,
      candidateContent: candidate,
      currentContent: current,
    });
    expect(merged).not.toBeNull();
    expect(merged?.content).toContain("Thursday");
    expect(merged?.content).toContain("Wednesday");
  });

  it("deduplicates overlapping suffix/prefix when a queued save extends an already-merged word", () => {
    const res = mergeMarkerFallbackBlocks({
      baseContent: "P1 alpha\nP2 beta",
      currentContent: "P1 alpha\nP2 beta wordA wordG",
      candidateContent: "P1 alpha\nP2 beta wordA2 wordA",
    });
    expect(res).not.toBeNull();
    expect(res?.content).toBe("P1 alpha\nP2 beta wordA2 wordA wordG");
  });

  it("Point 1: preserves duplicate identical blocks added within one side while deduping across sides by max count", () => {
    // Same-gap pure addition: person adds two identical dividers/lines while agent adds one divider + one new line
    const base = "Intro\nOutro";
    const cand = "Intro\n---\n---\nOutro";
    const curr = "Intro\n---\nAgent line\nOutro";
    const gapRes = mergeMarkerFallbackBlocks({
      baseContent: base,
      candidateContent: cand,
      currentContent: curr,
    });
    expect(gapRes).not.toBeNull();
    const dividerCount = (gapRes?.content.match(/^---$/gm) ?? []).length;
    expect(dividerCount).toBe(2);
    expect(gapRes?.content).toContain("Agent line");

    // Non-empty base conflict span: person replaces Middle with two identical lines while agent replaces Middle with another line
    const base2 = "Top\nMiddle\nBottom";
    const cand2 = "Top\nSame line\nSame line\nBottom";
    const curr2 = "Top\nAgent replaced\nBottom";
    const spanRes = mergeMarkerFallbackBlocks({
      baseContent: base2,
      candidateContent: cand2,
      currentContent: curr2,
    });
    expect(spanRes).not.toBeNull();
    const sameCount = (spanRes?.content.match(/^Same line$/gm) ?? []).length;
    expect(sameCount).toBe(2);
    expect(spanRes?.content).toContain("Agent replaced");
  });

  it("Point 2: only deduplicates whole-word overlaps and never glues or swallows partial words", () => {
    const res1 = mergeMarkerFallbackBlocks({
      baseContent: "Plan now ",
      candidateContent: "Plan now go",
      currentContent: "Plan now on top",
    });
    expect(res1?.content).toBe("Plan now go on top");

    const res2 = mergeMarkerFallbackBlocks({
      baseContent: "Plan now ",
      candidateContent: "Plan now a",
      currentContent: "Plan now also",
    });
    expect(res2?.content).toBe("Plan now a also");

    const res3 = mergeMarkerFallbackBlocks({
      baseContent: "Plan now ",
      candidateContent: "Plan now also",
      currentContent: "Plan now a",
    });
    expect(res3?.content).toBe("Plan now also a");
  });

  it("Point 6: trims common prefix/suffix so 5,000 blocks with 1 edit per side merges under 200 ms, and returns null past 4M remaining cells", () => {
    const baseLines = Array.from({ length: 5000 }, (_, i) => `Block ${i}`);
    const candLines = [...baseLines];
    candLines[10] = "Block 10 HUMAN_EDIT";
    const currLines = [...baseLines];
    currLines[4990] = "Block 4990 AGENT_EDIT";
    const measured: { result?: ReturnType<typeof mergeMarkerFallbackBlocks> } =
      {};
    const cpuMs = measureCpuMs(() => {
      measured.result = mergeMarkerFallbackBlocks({
        baseContent: baseLines.join("\n"),
        candidateContent: candLines.join("\n"),
        currentContent: currLines.join("\n"),
      });
    });
    const res = measured.result;
    expect(res).not.toBeNull();
    expect(res?.content).toContain("Block 10 HUMAN_EDIT");
    expect(res?.content).toContain("Block 4990 AGENT_EDIT");
    expect(cpuMs).toBeLessThan(200);

    // > 4,000,000 remaining cells (2,100 x 2,100 = 4,410,000) -> returns null safely
    const bigBase = Array.from({ length: 2100 }, (_, i) => `B${i}`).join("\n");
    const bigCand = Array.from({ length: 2100 }, (_, i) => `C${i}`).join("\n");
    const bigCurr = Array.from({ length: 2100 }, (_, i) => `A${i}`).join("\n");
    expect(
      mergeMarkerFallbackBlocks({
        baseContent: bigBase,
        candidateContent: bigCand,
        currentContent: bigCurr,
      }),
    ).toBeNull();
  });
});
