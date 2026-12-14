import { describe, expect, it } from "vitest";

import { ATTACHMENT_ONLY_MESSAGE } from "./attachment-only-message.js";

describe("attachment-only message", () => {
  it("uses the shared sentinel text", () => {
    expect(ATTACHMENT_ONLY_MESSAGE).toBe("Use the attached context.");
  });
});
