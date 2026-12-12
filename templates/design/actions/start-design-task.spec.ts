import { describe, expect, it } from "vitest";

import { designHarnessContext } from "../shared/design-harness/options.js";
import { verificationTarget } from "../shared/design-harness/verification.js";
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
    expect(designHarnessContext({ styleId: "signal-board" })).not.toContain(
      prompt,
    );
    const plan = await start.run({
      ...board,
      experiment: true,
      styleId: "signal-board",
    });
    expect(plan.guides.map((g) => g.id)).toEqual(["table", "expressive"]);
    expect(plan.style?.tokens["--font-data"]).toBeTruthy();
    expect(plan.styles).toBeUndefined();
    expect(start.outputSchema?.parse(plan)).toEqual(plan);
  });

  it("returns a discoverable catalog and only requested guides for an automatic chart", async () => {
    const plan = await start.run({
      ...board,
      direction: "Compare arrivals per gate.",
      outline: ["Four bars on a shared scale"],
      guides: ["charts", "charts"],
    });
    expect(plan.guides.map((g) => g.id)).toEqual(["charts"]);
    expect(plan.style).toBeUndefined();
    const styleId = plan.styles?.find((s) => s.id === "instrument")?.id;
    if (!styleId) throw new Error("Missing instrument preset");
    const options = await styles.run({ styleId });
    expect(options).toHaveProperty("options.palette");
    const result = await styles.run({ styleId, params: { palette: "cobalt" } });
    expect(styles.outputSchema?.parse(result)).toMatchObject({
      params: { palette: "cobalt" },
      tokens: { "--color-accent": expect.any(String) },
    });
  });

  it.each(["reference", "edit"] as const)(
    "protects %s work from stale controls",
    async (task) => {
      const result = await start.run({
        ...board,
        task,
        guides: ["expressive"],
        styleId: "switchback",
        experiment: true,
      });
      expect(result).toMatchObject({
        experiment: false,
        guides: [{ id: task }],
      });
      expect(result.style).toBeUndefined();
      expect(result.styles).toBeUndefined();
    },
  );

  it("rejects unrecognized guides, styles, and empty plans before execution", () => {
    for (const invalid of [
      { guides: ["../missing"] },
      { styleId: "no-such-style" },
      { outline: [] },
      { direction: "  " },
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
