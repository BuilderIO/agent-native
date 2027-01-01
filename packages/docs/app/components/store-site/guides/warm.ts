// Gets a guide page ready before the visitor clicks. These routes have a
// `clientLoader`, so the framework's own warmup leaves out their data.
import { translatedTask, sitePathForLocale } from "../../docs-locale";
import { downloadGuides } from "./load";

const GUIDE = /^\/(?:([^/]+)\/)?apps\/(reviews|alternatives)\/[^/]+\/?$/;
/** The browser may reuse a page's data for this long. */
const FRESH_MS = 60_000;
const MAX_ACTIVE = 4;

const warmedAt = new Map<string, number>();
const waiting: string[] = [];
let active = 0;

/** The address React Router will ask for this page's data. */
export function guideDataUrl(pathname: string) {
  const match = GUIDE.exec(pathname);
  if (!match || translatedTask(sitePathForLocale(pathname))) return;
  const [, locale, section] = match;
  const route = `routes/${locale ? "$locale." : ""}apps.${section}.$slug`;
  const file = pathname.endsWith("/")
    ? pathname + "_.data"
    : pathname + ".data";
  return file + "?_routes=" + encodeURIComponent(route);
}

async function warm(pathname: string, dataUrl: string, fromIntent: boolean) {
  try {
    const [response] = await Promise.all([
      fetch(dataUrl, {
        credentials: "same-origin",
        priority: fromIntent ? "high" : "low",
      }),
      downloadGuides(pathname),
    ]);
    if (!response.ok) warmedAt.delete(pathname);
    // The browser keeps a response only once it has been read.
    await response.arrayBuffer();
  } catch {
    // The click loads it again and reports any error.
    warmedAt.delete(pathname);
  }
}

function pump() {
  while (active < MAX_ACTIVE) {
    const pathname = waiting.shift();
    if (!pathname) return;
    const dataUrl = guideDataUrl(pathname);
    if (!dataUrl) continue;
    active += 1;
    void warm(pathname, dataUrl, false).finally(() => {
      active -= 1;
      pump();
    });
  }
}

export function warmGuide(href: string, fromIntent: boolean) {
  const { pathname } = new URL(href, window.location.href);
  const dataUrl = guideDataUrl(pathname);
  if (!dataUrl) return;
  const queued = waiting.indexOf(pathname);
  const fresh = Date.now() - (warmedAt.get(pathname) ?? -Infinity) < FRESH_MS;
  if (fresh && !(fromIntent && queued >= 0)) return;
  if (queued >= 0) waiting.splice(queued, 1);
  warmedAt.set(pathname, Date.now());
  if (fromIntent) return void warm(pathname, dataUrl, true);
  waiting.push(pathname);
  pump();
}
