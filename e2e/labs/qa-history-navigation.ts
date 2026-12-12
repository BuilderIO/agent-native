import type { Page } from "@playwright/test";

export function matchesQaUrlExpectation(
  url: URL,
  app: string,
  expectation: string | RegExp,
): boolean {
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

export function normalizeQaTargetRoute(app: string, route: string): string {
  if (app !== "mail-2") return route;
  return route.replace(
    /^(\^?\/?(?:mail-2\/)?settings\/?)?mail-settings-writing(?=$|[?\\(#\x2f$])/,
    "$1app/drafting",
  );
}

export function waitForQaUrl(
  page: Pick<Page, "waitForURL">,
  app: string,
  expectation: string,
): Promise<void> {
  const appPath = `/${app}`;
  const anchored = expectation.startsWith("^");
  const route = anchored ? expectation.slice(1) : expectation;
  const appRoot = [
    appPath,
    `${appPath}/`,
    `${appPath}$`,
    `${appPath}/$`,
  ].includes(route);
  const appRootQuery =
    route.startsWith(`${appPath}\\?`) || route.startsWith(`${appPath}/\\?`);
  const normalizedExpectation = appRoot
    ? route.endsWith("$")
      ? "^/$"
      : "^/(?:\\?.*)?$"
    : appRootQuery
      ? `^/${route.slice(appPath.length).replace(/^\//, "")}`
      : route.startsWith(`${appPath}/`)
        ? `${anchored ? "^" : ""}${route.slice(appPath.length)}`
        : expectation;
  const pattern = new RegExp(normalizedExpectation);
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
