import { assert, expect, it } from "vitest";

import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { speedRatios } from "./store-fieldwork";

// oracle-change: The checked Lightroom guide has no timing section, so its old photo check is gone.
it("publishes no timing or speed grade for lightroom", () => {
  const data = storeFieldwork("en-US", "lightroom");
  assert.isDefined(data?.grid);
  expect(data.trial).toBeUndefined();
  expect(data.additionalTrials).toBeUndefined();
  expect(speedRatios(data.grid.apps, data.trial, "lightroom")).toEqual([
    null,
    null,
  ]);
});
