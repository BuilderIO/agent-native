import { expect, it } from "vitest";

import { getOnboardingHtml, getResetPasswordHtml } from "./onboarding-html.js";

it.each([
  ["sign-in", () => getOnboardingHtml({ requestPath: "/sign-in" })],
  ["password reset", () => getResetPasswordHtml()],
] as const)("allows mobile zoom on the %s page", (_page, render) => {
  const html = render();
  const viewport = html.match(/<meta name="viewport" content="([^"]+)"/)?.[1];
  expect(viewport).toBe("width=device-width, initial-scale=1");
});
