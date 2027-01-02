import { afterEach, describe, expect, it, vi } from "vitest";

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import type { AuthPageProps } from "../shared/auth-page-types.js";
import { encodeContinuation } from "../shared/sign-in-journey.js";
import { getOnboardingHtml } from "./onboarding-html.js";

function readAuthPageData(html: string): AuthPageProps {
  const data = html.match(
    /<script type="application\/json" id="agent-native-auth-data">([\s\S]*?)<\/script>/,
  )?.[1];
  if (!data) throw new Error("auth page data is missing");
  return JSON.parse(data) as AuthPageProps;
}

describe("signInDestinationCopy", () => {
  const copy = {
    "en-US": { title: "View this design", subtitle: "Sign in to continue." },
  };

  afterEach(() => {
    resetAppConfigForTests();
    vi.unstubAllEnvs();
  });

  it("leaves destinationCopy out of the page data without the option", () => {
    const html = getOnboardingHtml({
      requestPath: `/sign-in?c=${encodeContinuation("/design/x")}`,
    });

    expect(readAuthPageData(html)).not.toHaveProperty("destinationCopy");
  });

  it("passes the decoded return path to the function and puts its copy in the page data", () => {
    const signInDestinationCopy = vi.fn(() => copy);
    const html = getOnboardingHtml({
      requestPath: `/sign-in?c=${encodeContinuation("/design/x?a=1#n")}`,
      signInDestinationCopy,
    });

    expect(signInDestinationCopy).toHaveBeenCalledWith("/design/x?a=1#n");
    expect(readAuthPageData(html).destinationCopy).toEqual(copy);
  });

  it("gives the function the return path without the app's base path", () => {
    vi.stubEnv("APP_BASE_PATH", "/studio");
    const signInDestinationCopy = vi.fn(() => copy);

    getOnboardingHtml({
      requestPath: `/studio/sign-in?c=${encodeContinuation("/studio/design/x", "/studio")}`,
      signInDestinationCopy,
    });

    expect(signInDestinationCopy).toHaveBeenCalledWith("/design/x");
  });

  it.each([
    [
      "an off-origin path",
      Buffer.from(encodeURIComponent("https://evil.example/x")).toString(
        "base64url",
      ),
    ],
    ["a value that is not a token", "!!!"],
  ])("gives the function the app home, never %s", (_label, hostileToken) => {
    defineAppConfig({ app: { homePath: "/inbox" } });
    const signInDestinationCopy = vi.fn(() => copy);

    getOnboardingHtml({
      requestPath: `/sign-in?c=${hostileToken}`,
      signInDestinationCopy,
    });

    expect(signInDestinationCopy).toHaveBeenCalledWith("/inbox");
  });

  function copyForUiPage(target: string) {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CORS_ALLOWED_ORIGINS", "https://app.example.com");
    const resume = `/_agent-native/auth/ui-return?${new URLSearchParams({ to: target })}`;
    const html = getOnboardingHtml({
      requestPath: `/sign-in?c=${encodeContinuation(resume)}`,
      signInDestinationCopy: (path) =>
        path.startsWith("/design/") ? copy : undefined,
    });
    return readAuthPageData(html).destinationCopy;
  }

  it("matches the page of a UI on another trusted origin", () => {
    expect(copyForUiPage("https://app.example.com/design/x?a=1")).toEqual(copy);
  });

  it("keeps the welcome heading for a UI origin the server doesn't trust", () => {
    expect(copyForUiPage("https://evil.example/design/x")).toBeUndefined();
  });

  it("leaves destinationCopy out when the function returns nothing", () => {
    const html = getOnboardingHtml({
      requestPath: "/sign-in",
      signInDestinationCopy: () => undefined,
    });

    expect(readAuthPageData(html)).not.toHaveProperty("destinationCopy");
  });
});
