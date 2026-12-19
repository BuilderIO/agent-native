import {
  listStyles,
  verificationTarget,
  visualIntentSchema,
} from "@agent-native/core/design-harness";
import { describe, expect, it } from "vitest";

import { designHarnessContext } from "../shared/design-harness/options.js";
import styles from "./get-design-style.js";
import start from "./start-design-task.js";

const board = {
  task: "new" as const,
  direction: "Hang one sign per departure with the delayed train set lower.",
  outline: ["Station clock", "Cove, Vale and North Pier signs"],
  guides: ["table" as const],
};

describe("design planning", () => {
  it("keeps creative guidance opt-in and resolves an explicit preset without dumping the catalog", async () => {
    expect(designHarnessContext()).toBe("");
    const prompt = designHarnessContext({ experiment: true });
    expect(prompt).toHaveLength(1692);
    expect(prompt).toContain("the first gesture and its consequence");
    const plan = await start.run({
      ...board,
      experiment: true,
      styleId: "signal-board",
    });
    expect(plan.guides.map((g) => g.id)).toEqual(["table", "expressive"]);
    expect(plan.next).toContain("two distinct states");
    expect(plan.next).toContain("Experiment is on at full strength");
    expect(plan.next).not.toContain("the first gesture and its consequence");
    const normal = await start.run({ ...board, styleId: "signal-board" });
    expect(normal.next).toContain("Apply the resolved composition");
    expect(normal.next).not.toContain("two distinct states");
    expect(normal.next).not.toContain("Experiment is on");
    expect(normal.next).toContain("8px grid");
    const edit = await start.run({ ...board, task: "edit" });
    expect(edit.next).not.toContain("8px grid");
    expect(plan.style?.tokens["--font-data"]).toBeTruthy();
    expect(plan.styles).toBeUndefined();
    expect(start.outputSchema?.parse(plan)).toEqual(plan);
  });

  it("resolves a chart from guides alone for callers without visual intent", async () => {
    const plan = await start.run({
      ...board,
      direction: "Compare arrivals per gate.",
      outline: ["Four bars on a shared scale"],
      guides: ["charts", "charts"],
    });
    expect(plan.guides.map((g) => g.id)).toEqual(["charts"]);
    expect(plan).not.toHaveProperty("styles");
    expect(plan.style?.id).toBe("instrument");
    const styleId = "instrument";
    const options = await styles.run({ styleId });
    expect(options).toHaveProperty("options.palette");
    const result = await styles.run({ styleId, params: { palette: "cobalt" } });
    expect(styles.outputSchema?.parse(result)).toMatchObject({
      params: { palette: "cobalt" },
      tokens: { "--color-accent": expect.any(String) },
    });
  });

  it("resolves a single style from the task and tone, with independent color constraints", async () => {
    const plan = await start.run({
      ...board,
      task: "variation",
      visualIntent: {
        layout: "schedule",
        tone: "minimal",
        colors: "dark-amber",
      },
    });
    expect(plan).not.toHaveProperty("styles");
    expect(plan.style).toMatchObject({
      id: "open-grid",
      params: { palette: "signal" },
      tokens: { "--color-accent": expect.any(String) },
    });
    const editorial = await start.run({
      ...board,
      visualIntent: { layout: "schedule", tone: "editorial" },
    });
    expect(editorial.style?.id).toBe("wire-report");
    expect(editorial.style?.params.palette).toBe("sand");
  });

  it("tells the agent when the tone had no preset for the layout", async () => {
    const fallback = await start.run({
      ...board,
      visualIntent: { layout: "hero", tone: "technical" },
    });
    expect(fallback.next).toContain(
      "No hero preset is technical, so this is the nearest minimal one.",
    );
    const exact = await start.run({
      ...board,
      visualIntent: { layout: "hero", tone: "minimal" },
    });
    expect(exact.next).not.toContain("No hero preset");
  });

  it("gives tactile product demos a physical control layout", async () => {
    const plan = await start.run({
      ...board,
      visualIntent: { layout: "product-demo", tone: "tactile" },
    });
    expect(plan.style?.id).toBe("mixing-desk");
  });

  it("can reach every catalog entry without passing preset names", async () => {
    const ids = new Set<string>();
    for (const layout of visualIntentSchema.shape.layout.options) {
      for (const tone of visualIntentSchema.shape.tone.options) {
        const plan = await start.run({
          ...board,
          visualIntent: { layout, tone },
        });
        expect(plan.style).toBeDefined();
        if (plan.style) ids.add(plan.style.id);
      }
    }
    expect(ids).toEqual(new Set(listStyles().map((style) => style.id)));
  });

  it.each(["reference", "edit"] as const)(
    "protects %s work from stale controls",
    async (task) => {
      const result = await start.run({
        ...board,
        task,
        guides: ["expressive"],
        styleId: "switchback",
        visualIntent: { layout: "hero", tone: "bold" },
        experiment: true,
      });
      expect(result).toMatchObject({
        experiment: false,
        guides: [{ id: task }],
      });
      expect(result.style).toBeUndefined();
      expect(result).not.toHaveProperty("styles");
    },
  );

  it("rejects unrecognized guides, styles, and empty plans before execution", () => {
    for (const invalid of [
      { guides: ["../missing"] },
      { styleId: "no-such-style" },
      { visualIntent: { layout: "unknown", tone: "bold" } },
      { outline: [] },
      { direction: "  " },
      { direction: "x".repeat(1201) },
    ]) {
      expect(start.schema.safeParse({ ...board, ...invalid }).success).toBe(
        false,
      );
    }
  });

  it("keeps device widths distinct and never silently resizes artwork beyond capture limits", () => {
    expect(
      verificationTarget("dashboard", 1440, 900, [390, 390, 1440], false),
    ).toEqual({ fileId: "dashboard", widths: [1440, 390] });
    expect(
      verificationTarget("billboard", 6400, 3200, [], true),
    ).toHaveProperty("manualReview");
  });
});
