import { assert, expect, it } from "vitest";

import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { speedRatios } from "./store-fieldwork";

// oracle-change: The checked Lightroom, InDesign, Illustrator, Google Photos and TinyPNG guides have no timing section, so their old checks are gone.
it.each(["lightroom", "indesign", "illustrator", "google-photos", "tinypng"])(
  "publishes no timing or speed grade for %s",
  (slug) => {
    const data = storeFieldwork("en-US", slug);
    assert.isDefined(data?.grid);
    expect(data.trial).toBeUndefined();
    expect(data.additionalTrials).toBeUndefined();
    expect(speedRatios(data.grid.apps, data.trial, slug)).toEqual(
      data.grid.apps.map(() => null),
    );
  },
);
