import { describe, expect, it } from "vitest";

import { chooseDesignStyle, visualIntentSchema } from "./choose-style.js";

describe("choosing a style from the brief", () => {
  it.each([
    [{ layout: "schedule", tone: "technical" }, "signal-board"],
    [{ layout: "dashboard", tone: "cinematic" }, "afterglow"],
    // A tone the layout has no preset for falls back to the layout's first.
    [{ layout: "dashboard", tone: "warm" }, "instrument"],
  ] as const)("maps %o to %s", (intent, id) => {
    expect(chooseDesignStyle(intent, []).id).toBe(id);
  });

  it("applies a requested color family over the preset's palette", () => {
    const intent = { layout: "schedule", tone: "technical" } as const;
    expect(chooseDesignStyle(intent, []).params.palette).not.toBe("cobalt");
    expect(
      chooseDesignStyle({ ...intent, colors: "light-blue" }, []).params.palette,
    ).toBe("cobalt");
  });

  it("lets older callers that send only guides pick a layout", () => {
    expect(chooseDesignStyle(undefined, ["imagery", "charts"]).id).toBe(
      "instrument",
    );
    expect(chooseDesignStyle(undefined, ["edit"]).id).toBe("negative-space");
  });

  it("rejects traits outside the vocabulary", () => {
    expect(
      visualIntentSchema.safeParse({ layout: "hero", tone: "minimal" }).success,
    ).toBe(true);
    expect(
      visualIntentSchema.safeParse({ layout: "hero", tone: "loud" }).success,
    ).toBe(false);
    expect(
      visualIntentSchema.safeParse({
        layout: "hero",
        tone: "minimal",
        palette: "cobalt",
      }).success,
    ).toBe(false);
  });
});
