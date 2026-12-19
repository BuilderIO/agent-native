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
