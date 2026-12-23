import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { nonBlackBlurLayers } from "./qa-standalone-chat-dev-smoke-shadow";

describe("computed composer shadows", () => {
  it("accepts black elevation and leaves zero-blur focus rings out of the check", () => {
    assert.deepEqual(
      nonBlackBlurLayers(
        "rgba(0, 0, 0, 0.2) 0px 8px 30px 0px, rgb(51, 102, 255) 0px 0px 0px 2px inset, color(srgb 0 0 0 / 0.06) 0px 1px 2px 0px",
      ),
      [],
    );
    assert.deepEqual(nonBlackBlurLayers("none"), []);
  });

  it("flags every non-black blur, including the former gray elevation in both CSS color formats", () => {
    const gray = "rgba(26, 26, 26, 0.06) 0px 8px 15px 0px";
    const colorMix = "color(srgb 0.13 0.13 0.13 / 0.22) 0px 8px 30px 0px";
    const blue = "color(display-p3 0 0.2 0.8 / 0.1) 0px 8px 30px 0px";
    assert.deepEqual(
      nonBlackBlurLayers(
        `${gray}, rgb(51, 102, 255) 0px 0px 0px 2px, ${colorMix}, ${blue}`,
      ),
      [gray, colorMix, blue],
    );
  });
});
