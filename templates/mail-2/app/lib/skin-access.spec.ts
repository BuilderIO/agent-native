import { describe, expect, it } from "vitest";

import {
  referenceExperienceAvailable,
  referenceSkinAvailable,
} from "./skin-access";

describe("skin access", () => {
  it("never offers an alternate skin in this build", () => {
    expect(referenceSkinAvailable(new Request("https://mail.example/"))).toBe(
      false,
    );
    expect(referenceExperienceAvailable({} as never)).toBe(false);
  });
});
