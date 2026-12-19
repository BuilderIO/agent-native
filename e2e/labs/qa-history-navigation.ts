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
  if (pathname === null) return false;

  // Recipes can name the workspace mount or start at the app-relative path.
  const route = pattern.source.replace(/^\^/, "").replaceAll("\\/", "/");
  const suffix = route.slice(appPath.length);
  const mounted =
    route.startsWith(appPath) &&
    (suffix === "" ||
      suffix === "$" ||
      suffix.startsWith("/") ||
      suffix.startsWith("\\?"));
  if (!mounted) return pattern.test(pathname + url.search);

  if (suffix === "" || suffix === "/") return pathname === "/";
  if (/^\/[\w/-]+$/.test(suffix)) {
    return pathname === suffix || pathname.startsWith(suffix + "/");
  }
  return pattern.exec(url.pathname + url.search)?.index === 0;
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
