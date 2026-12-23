import type { Page } from "@playwright/test";

import { qaUrlMatchesPattern } from "./qa-url-pattern.ts";

export function matchesQaUrlExpectation(
  url: URL,
  app: string,
  expectation: string | RegExp,
  expectedOrigin?: string,
): boolean {
  const appPath = `/${app}`;
  // Recipes can name the workspace mount or start at the app-relative path.
  const source =
    typeof expectation === "string" ? expectation : expectation.source;
  const route = source.replace(/^\^/, "").replaceAll("\\/", "/");
  const suffix = route.slice(appPath.length);
  const mounted =
    route.startsWith(appPath) &&
    (suffix === "" ||
      suffix === "$" ||
      suffix.startsWith("/") ||
      suffix.startsWith("\\?"));
  if (!mounted) {
    if (
      typeof expectation === "string" &&
      expectation.startsWith("/") &&
      url.pathname !== appPath &&
      !url.pathname.startsWith(`${appPath}/`)
    )
      return false;
    return qaUrlMatchesPattern(url, app, expectation, expectedOrigin);
  }

  if (expectedOrigin && url.origin !== expectedOrigin) return false;
  const pathname =
    url.pathname === appPath
      ? "/"
      : url.pathname.startsWith(`${appPath}/`)
        ? url.pathname.slice(appPath.length)
        : null;
  if (pathname === null) return false;

  if (suffix === "" || suffix === "/") return pathname === "/";
  if (/^\/[\w/-]+$/.test(suffix)) {
    return pathname === suffix || pathname.startsWith(suffix + "/");
  }
  const pattern =
    typeof expectation === "string" ? new RegExp(expectation) : expectation;
  return pattern.exec(url.pathname + url.search)?.index === 0;
}

export function normalizeQaTargetRoute(app: string, route: string): string {
  if (app !== "mail-2") return route;
  return route.replace(
    /^(\^?\/?(?:mail-2\/)?settings\/?)?mail-settings-writing(?=$|[?\\()#|$])/,
    "$1app/drafting",
  );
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
