import { describe, expect, it } from "vitest";

import * as harness from "./index.js";

describe("@agent-native/core/design-harness", () => {
  it("exposes the documented API", () => {
    expect(Object.keys(harness).sort()).toEqual([
      "DESIGN_STYLES",
      "captureHeight",
      "captureTarget",
      "captureWidth",
      "chooseDesignStyle",
      "collectPageDiagnostics",
      "designGuides",
      "experimentDirection",
      "getStyle",
      "guideIdSchema",
      "listStyles",
      "palettes",
      "plannedExperimentDirection",
      "resolvedStyleSchema",
      "styleIdSchema",
      "styleOptionsSchema",
      "styleParamsSchema",
      "styleSummarySchema",
      "verificationTarget",
      "visualIntentSchema",
    ]);
  });
});
