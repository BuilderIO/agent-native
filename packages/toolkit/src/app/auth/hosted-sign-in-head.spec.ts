import { describe, expect, it } from "vitest";

import { hostedSignInHead } from "./hosted-sign-in-head.js";

describe("hostedSignInHead", () => {
  it("ships the spinner rules the pending button relies on", () => {
    expect(hostedSignInHead).toContain(
      ":is(.button, .icon-button)[data-loading]::after",
    );
    expect(hostedSignInHead).toContain("border: 2px solid currentColor");
    expect(hostedSignInHead).toContain("animation: spinner-turn");
    expect(hostedSignInHead).toContain("@keyframes spinner-turn");
  });
});
