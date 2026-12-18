import { describe, expect, it } from "vitest";

import {
  chooseDesignStyle,
  nearestTones,
  resolveDesignStyle,
  visualIntentSchema,
} from "./choose-style.js";

const layouts = visualIntentSchema.shape.layout.options;
const tones = visualIntentSchema.shape.tone.options;
const pairs = layouts.flatMap((layout) =>
  tones.map((tone) => ({ layout, tone })),
);
const exact = (
  layout: (typeof layouts)[number],
  tone: (typeof tones)[number],
) => resolveDesignStyle({ layout, tone }, []).fallback === undefined;

describe("choosing a style from the brief", () => {
  it.each([
    [{ layout: "schedule", tone: "technical" }, "signal-board"],
    [{ layout: "dashboard", tone: "cinematic" }, "afterglow"],
    // A tone the layout has no preset for takes its nearest registered tone.
    [{ layout: "dashboard", tone: "warm" }, "control-room"],
    [{ layout: "hero", tone: "technical" }, "polar-light"],
    [{ layout: "hero", tone: "bold" }, "arcade"],
  ] as const)("maps %o to %s", (intent, id) => {
    expect(chooseDesignStyle(intent, []).id).toBe(id);
  });

  it.each(pairs)(
    "resolves $layout/$tone to its own tone or the nearest declared one",
    ({ layout, tone }) => {
      const choice = resolveDesignStyle({ layout, tone }, []);
      expect(choice.style.id).toBe(chooseDesignStyle({ layout, tone }, []).id);
      if (choice.tone === tone) {
        expect(choice.fallback).toBeUndefined();
        return;
      }
      expect(choice.fallback).toEqual({
        requestedTone: tone,
        tone: choice.tone,
      });
      const rank = nearestTones[tone].indexOf(choice.tone!);
      expect(rank).toBeGreaterThanOrEqual(0);
      expect(exact(layout, choice.tone!)).toBe(true);
      for (const closer of nearestTones[tone].slice(0, rank)) {
        expect(exact(layout, closer)).toBe(false);
      }
    },
  );

  it("declares every other tone, once, as a nearest tone", () => {
    for (const tone of tones) {
      expect([...nearestTones[tone]].sort()).toEqual(
        tones.filter((other) => other !== tone).sort(),
      );
    }
  });

  it("keeps exact matches and flags every other pair as a fallback", () => {
    const fallbacks = pairs.filter(({ layout, tone }) => !exact(layout, tone));
    expect(pairs).toHaveLength(135);
    expect(fallbacks).toHaveLength(71);
  });

  it("reports no tone or fallback when only guides choose", () => {
    const choice = resolveDesignStyle(undefined, ["charts"]);
    expect(choice).toMatchObject({ layout: "dashboard" });
    expect(choice.tone).toBeUndefined();
    expect(choice.fallback).toBeUndefined();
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
