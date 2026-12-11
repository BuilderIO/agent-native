import type { Page } from "@playwright/test";

export function matchesQaUrlExpectation(
  url: URL,
  app: string,
  expectation: string | RegExp,
): boolean {
  const pattern =
    typeof expectation === "string"
      ? new RegExp(expectation)
      : new RegExp(expectation.source, expectation.flags.replace(/[gy]/g, ""));
  const appPath = `/${app}`;
  const pathname =
    url.pathname === appPath
      ? "/"
      : url.pathname.startsWith(`${appPath}/`)
        ? url.pathname.slice(appPath.length)
        : null;
  if (pathname === null) return false;
  // Expectations may be app-relative (`/settings`) or workspace-mounted
  // (`/content-2/settings`); accept either form of the same URL.
  return [pathname, url.pathname].some((path) =>
    pattern.test(path + url.search),
  );
}

export function waitForQaUrl(
  page: Pick<Page, "waitForURL">,
  app: string,
  expectation: string,
): Promise<void> {
  const pattern = new RegExp(expectation);
  return page.waitForURL((url) => matchesQaUrlExpectation(url, app, pattern), {
    timeout: 20_000,
  });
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
