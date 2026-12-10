import type { Page } from "@playwright/test";

import { qaUrlMatchesPattern } from "./qa-url-pattern.ts";

export function matchesQaUrlExpectation(
  url: URL,
  app: string,
  expectation: string | RegExp,
  expectedOrigin?: string,
): boolean {
  return qaUrlMatchesPattern(url, app, expectation, expectedOrigin);
}

export function waitForQaUrl(
  page: Pick<Page, "waitForURL">,
  app: string,
  expectation: string,
  expectedOrigin?: string,
): Promise<void> {
  return page.waitForURL(
    (url) => matchesQaUrlExpectation(url, app, expectation, expectedOrigin),
    {
      timeout: 20_000,
    },
  );
}

export async function runQaHistoryNavigation(
  page: Page,
  direction: "back" | "forward",
): Promise<void> {
  if (direction === "back") {
    await page.goBack({ waitUntil: "domcontentloaded" });
  } else {
    await page.goForward({ waitUntil: "domcontentloaded" });
  }
}
