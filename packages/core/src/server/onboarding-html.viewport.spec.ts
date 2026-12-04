import { expect, it } from "vitest";

import { getOnboardingHtml, getResetPasswordHtml } from "./onboarding-html.js";

const pages = [
  {
    name: "sign-in",
    render: (custom?: () => string) =>
      getOnboardingHtml({ requestPath: "/sign-in", renderSignInPage: custom }),
  },
  {
    name: "password reset",
    render: (custom?: () => string) =>
      getResetPasswordHtml("/reset-password", custom),
  },
];

it.each(pages)(
  "allows mobile zoom on the fallback $name page",
  ({ render }) => {
    const html = render();
    expect(html).toContain('data-agent-native-auth-fallback="true"');
    expect(html).toContain('href="/favicon.svg"');
    expect(html).toContain('href="/icon-180.svg"');
    const viewport = html.match(/<meta name="viewport" content="([^"]+)"/)?.[1];
    expect(viewport).toBe("width=device-width, initial-scale=1");
  },
);

it.each(pages)("allows mobile zoom on a custom $name page", ({ render }) => {
  const markup = "<main><h1>Account access</h1></main>";
  const html = render(() => markup);
  expect(html).toContain(markup);
  expect(html).not.toContain('data-agent-native-auth-fallback="true"');
  const viewport = html.match(/<meta name="viewport" content="([^"]+)"/)?.[1];
  expect(viewport).toBe("width=device-width, initial-scale=1");
});
