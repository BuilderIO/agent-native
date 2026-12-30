import { describe, expect, it, vi } from "vitest";

const SPINNER_SENTINEL = vi.hoisted(() => "/* spinner-part-sentinel-7f3a9c */");

vi.mock("@agent-native/design-system/parts/spinner.css?raw", () => ({
  default: SPINNER_SENTINEL,
}));

import { hostedSignInHead } from "./hosted-sign-in-head.js";

describe("hostedSignInHead", () => {
  it("includes the spinner part stylesheet the pending button relies on", () => {
    expect(hostedSignInHead).toContain(SPINNER_SENTINEL);
  });
});
