import { measureCpuMs } from "@agent-native/core/testing/cpu-time";
import { describe, expect, it } from "vitest";

import { bodyHoldsChanges } from "./document-intent-merge.js";
import {
  mergeKeepingEditedBlocks,
  mergeMarkerFallbackBlocks,
} from "./marker-fallback-block-merge.js";

describe("mergeMarkerFallbackBlocks (strict separate unique plain paragraphs only)", () => {
  it("merges non-overlapping unique plain-paragraph additions, edits, and deletions with exact whole-text output", () => {
    const base = "Alpha\nBravo\nCharlie\nDelta";
    const current = "Alpha\nBravo agent\nCharlie\nDelta";
    const candidate = "Alpha\nBravo\nDelta\nEcho human";
    const merged = mergeMarkerFallbackBlocks({
      baseContent: base,
      candidateContent: candidate,
      currentContent: current,
    });
    expect(merged?.content).toBe("Alpha\nBravo agent\nDelta\nEcho human");
  });

  it("4a: merges disjoint unique plain-paragraph additions at the same gap and satisfies bodyHoldsChanges", () => {
    const base = "P1 alpha\nP2 beta";
    const current = "P1 alpha\nP2 beta\nP5 agent AGENT_4A";
    const candidate = "P1 alpha\nP2 beta\nP4 person HUMAN_4A";
    const merged = mergeMarkerFallbackBlocks({
      baseContent: base,
      candidateContent: candidate,
      currentContent: current,
    });
    expect(merged?.content).toBe(
      "P1 alpha\nP2 beta\nP4 person HUMAN_4A\nP5 agent AGENT_4A",
    );
    expect(bodyHoldsChanges(base, merged?.content ?? "", candidate)).toBe(true);
  });

  it("4.1 row 3: preserves block order for [A,B,C] vs [A_edit,B,C] vs [A,B_edit,G,C] -> [A_edit,B_edit,G,C]", () => {
    const merged = mergeMarkerFallbackBlocks({
      baseContent: "A\nB\nC",
      candidateContent: "A_edit\nB\nC",
      currentContent: "A\nB_edit\nG\nC",
    });
    expect(merged?.content).toBe("A_edit\nB_edit\nG\nC");
  });

  it("4.1 rows 1 & 2: returns null on repeated blocks (including repeated lines, empty blocks, dividers, and moved blocks)", () => {
    expect(
      mergeMarkerFallbackBlocks({
        baseContent: "A\nB",
        candidateContent: "A\nX\nX\nB",
        currentContent: "A\nG\nB",
      }),
    ).toBeNull();

    expect(
      mergeMarkerFallbackBlocks({
        baseContent: "X\nX",
        candidateContent: "X",
        currentContent: "Y\nX",
      }),
    ).toBeNull();

    expect(
      mergeMarkerFallbackBlocks({
        baseContent: "Intro\nOutro",
        candidateContent: "Intro\n<empty-block/>\n<empty-block/>\nOutro",
        currentContent: "Intro\nAgent line\nOutro",
      }),
    ).toBeNull();

    expect(
      mergeMarkerFallbackBlocks({
        baseContent: "Intro\nOutro",
        candidateContent: "Intro\n---\n---\nOutro",
        currentContent: "Intro\nAgent line\nOutro",
      }),
    ).toBeNull();

    // Moved block -> null
    expect(
      mergeMarkerFallbackBlocks({
        baseContent: "First\nSecond\nThird",
        candidateContent: "Third\nFirst\nSecond",
        currentContent: "First\nSecond edited\nThird",
      }),
    ).toBeNull();
  });

  it("4.2 & 4b: returns null whenever both sides touched the same paragraph, so the intent merge owns same-paragraph typing", () => {
    const sameParagraph: Array<[string, string, string]> = [
      ["Ship", "Ship red car", "Ship cartoon"],
      ["X", "Xcat", "Xtree"],
      ["Plan now ", "Plan now go", "Plan now on top"],
      ["Plan now", "Plan now alpha", "Plan now alpha beta"],
      ["Start middle end", "Start A middle end", "Start middle end B"],
      [
        "P1 alpha\nP2 beta",
        "P1 alpha\nP2 beta HUMAN_4B",
        "P1 alpha\nP2 beta AGENT_4B",
      ],
      ["Plan old text", "Plan new text", "Plan old text extra"],
      ["Plan old text", "Plan old text extra", "Plan text"],
    ];
    for (const [
      baseContent,
      candidateContent,
      currentContent,
    ] of sameParagraph) {
      expect(
        mergeMarkerFallbackBlocks({
          baseContent,
          candidateContent,
          currentContent,
        }),
        `${baseContent} | ${candidateContent} | ${currentContent}`,
      ).toBeNull();
    }
  });

  it("4.3: returns null on lists, tables, headings, formatted text, and deletion vs modification in both directions", () => {
    // Lists
    expect(
      mergeMarkerFallbackBlocks({
        baseContent: "- one\n- two",
        candidateContent: "- one human\n- two",
        currentContent: "- one\n- two agent",
      }),
    ).toBeNull();

    // Tables
    expect(
      mergeMarkerFallbackBlocks({
        baseContent: "| A | B |\n| --- | --- |\n| 1 | 2 |",
        candidateContent: "| A | B |\n| --- | --- |\n| 1h | 2 |",
        currentContent: "| A | B |\n| --- | --- |\n| 1 | 2a |",
      }),
    ).toBeNull();

    // Headings
    expect(
      mergeMarkerFallbackBlocks({
        baseContent: "# Heading\nBody",
        candidateContent: "# Heading human\nBody",
        currentContent: "# Heading\nBody agent",
      }),
    ).toBeNull();

    // Formatted (bold) paragraph
    expect(
      mergeMarkerFallbackBlocks({
        baseContent: "**Bold**\nPlain",
        candidateContent: "**Bold human**\nPlain",
        currentContent: "**Bold**\nPlain agent",
      }),
    ).toBeNull();

    // Deletion vs modification (candidate deletes, current modifies)
    expect(
      mergeMarkerFallbackBlocks({
        baseContent: "Top\nTarget\nBottom",
        candidateContent: "Top\nBottom",
        currentContent: "Top\nTarget agent\nBottom",
      }),
    ).toBeNull();

    // Deletion vs modification (current deletes, candidate modifies)
    expect(
      mergeMarkerFallbackBlocks({
        baseContent: "Top\nTarget\nBottom",
        candidateContent: "Top\nTarget human\nBottom",
        currentContent: "Top\nBottom",
      }),
    ).toBeNull();
  });

  it("4.5: merges 20,000 paragraphs with independent edits under 500 ms CPU and returns null past the block cap", () => {
    const baseLines = Array.from({ length: 20_000 }, (_, i) => `Block ${i}`);
    const candLines = [...baseLines];
    candLines[10] = "Block 10 HUMAN_EDIT";
    const currLines = [...baseLines];
    currLines[19_990] = "Block 19990 AGENT_EDIT";

    const expectedLines = [...baseLines];
    expectedLines[10] = "Block 10 HUMAN_EDIT";
    expectedLines[19_990] = "Block 19990 AGENT_EDIT";

    const resultRef: {
      value: ReturnType<typeof mergeMarkerFallbackBlocks>;
    } = { value: null };
    const cpuMs = measureCpuMs(() => {
      resultRef.value = mergeMarkerFallbackBlocks({
        baseContent: baseLines.join("\n"),
        candidateContent: candLines.join("\n"),
        currentContent: currLines.join("\n"),
      });
    });
    expect(resultRef.value?.content).toBe(expectedLines.join("\n"));
    // oracle-change: The unchanged merge takes 105-150 ms on its first run and
    // 205 ms on a busy CI runner. This is here to catch growth that isn't
    // linear, which takes seconds.
    expect(cpuMs).toBeLessThan(500);

    // Over 25,000-block limit -> returns null immediately
    const overLines = Array.from({ length: 25_001 }, (_, i) => `Over ${i}`);
    expect(
      mergeMarkerFallbackBlocks({
        baseContent: overLines.join("\n"),
        candidateContent: overLines.join("\n"),
        currentContent: overLines.join("\n"),
      }),
    ).toBeNull();
  });
});

describe("mergeKeepingEditedBlocks", () => {
  const merge = (
    baseContent: string,
    candidateContent: string,
    currentContent: string,
  ) =>
    mergeKeepingEditedBlocks({ baseContent, candidateContent, currentContent })
      ?.content ?? null;

  it.each([
    ["an edited paragraph", "A\nB\nC", "A\nB x\nC", "A\nC", "A\nB x\nC"],
    ["an edited heading", "A\n# B\nC", "A\n# B x\nC", "A\nC", "A\n# B x\nC"],
    [
      "only the edited one of two deleted paragraphs",
      "A\nB\nC\nD",
      "A\nB x\nC\nD",
      "A\nD",
      "A\nB x\nD",
    ],
    ["the last paragraph", "A\nB", "A\nB x", "A", "A\nB x"],
    [
      "both writers' other changes",
      "O\nA\nB\nC\nD",
      "O\nA\nB x\nC\nD y",
      "O z\nA\nC\nD",
      "O z\nA\nB x\nC\nD y",
    ],
  ])("keeps %s", (_name, base, candidate, current, expected) => {
    expect(merge(base, candidate, current)).toBe(expected);
  });

  it("gives up when both changed the same paragraph or one repeats", () => {
    expect(merge("A\nB\nC", "A\nB x\nC", "A\nB y\nC")).toBeNull();
    expect(merge("A\nB\nB\nC", "A\nB\nB x\nC", "A\nC")).toBeNull();
  });
});
