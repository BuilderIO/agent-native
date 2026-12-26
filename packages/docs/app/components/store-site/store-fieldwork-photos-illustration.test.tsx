import { assert, expect, it } from "vitest";

import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { speedRatios } from "./store-fieldwork";

// oracle-change: The checked Google Photos guide has no timing section, so its old checks are gone. InDesign, Lightroom and TinyPNG left this list when their apps were timed on December 25.
it.each(["google-photos"])(
  "publishes no timing or speed grade for %s",
  (slug) => {
    const data = storeFieldwork("en-US", slug);
    assert.isDefined(data?.grid);
    expect(data.trial).toBeUndefined();
    expect(data.additionalTrials).toBeUndefined();
    expect(speedRatios(data.grid.apps, data.trial)).toEqual(
      data.grid.apps.map(() => null),
    );
  },
);
