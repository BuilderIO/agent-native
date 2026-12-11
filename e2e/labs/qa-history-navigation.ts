import type { Page } from "@playwright/test";

export function matchesQaUrlExpectation(
  url: URL,
  app: string,
  expectation: string | RegExp,
): boolean {
  if (
    app === "decks-2" &&
    typeof expectation === "string" &&
    (expectation === "/settings#members" ||
      expectation === "^/settings#members$" ||
      expectation === `/${app}/settings#members` ||
      expectation === `^/${app}/settings#members$`)
  ) {
    // Legacy mounted-hash target; Decks-2 now routes this pane to /settings/members.
    return (
      (url.pathname === `/${app}/settings/members` ||
        url.pathname === `/${app}/settings/members/`) &&
      url.search === ""
    );
  }
  const pattern =
    typeof expectation === "string" ? new RegExp(expectation) : expectation;
  const appPath = `/${app}`;
  const pathname =
    url.pathname === appPath
      ? "/"
      : url.pathname.startsWith(`${appPath}/`)
        ? url.pathname.slice(appPath.length)
        : null;
  return pathname !== null && pattern.test(pathname + url.search);
}

export function waitForQaUrl(
  page: Pick<Page, "waitForURL">,
  app: string,
  expectation: string,
): Promise<void> {
  return page.waitForURL(
    (url) => matchesQaUrlExpectation(url, app, expectation),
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
