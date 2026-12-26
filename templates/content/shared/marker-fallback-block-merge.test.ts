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
});
