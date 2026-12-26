import { assert, expect, it } from "vitest";

import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { speedRatios } from "./store-fieldwork";

// oracle-change: The checked Lightroom, Google Photos and TinyPNG guides have no timing section, so their old checks are gone. InDesign left this list when it was timed on December 25.
it.each(["lightroom", "google-photos", "tinypng"])(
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
