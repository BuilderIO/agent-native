import { describe, expect, it } from "vitest";

import { panelWhenCommentsOff } from "./share.$shareId";

describe("share panels in the Desktop host", () => {
  it("keeps comments selected when an image share has no other visible panel", () => {
    expect(panelWhenCommentsOff("comments", true, true)).toBe("comments");
  });
});
