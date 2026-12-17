/**
 * Where a connect round trip should land.
 *
 * The account and provider connects used to hand the OAuth start the page the user happened to be
 * on (`window.location.pathname + window.location.search`). That replays whatever the user left:
 * the permissions page, the add-account dialog route, or a settings page. Replaying a page the shell
 * cannot open surfaces the catch-all ("Route not found" / "Invalid path"), and replaying a chrome
 * page loses the calendar surface the user was working on, so the details panel comes back empty.
 *
 * This returns the last calendar surface the user was on (path + query, so an open event panel
 * survives), and only falls back to today's week when there is none. It never returns the pages that
 * start the trip.
 */

const STORAGE_KEY = "calendar-2:connect-return";

/** Route segments that are calendar surfaces rather than chrome pages or the OAuth handoff. */
const CALENDAR_SURFACE_SEGMENTS = new Set([
  "",
  "home",
  "week",
  "day",
  "month",
  "event",
  "schedule",
  "booking",
]);

const KNOWN_SEGMENTS = new Set([
  ...CALENDAR_SURFACE_SEGMENTS,
  "add-calendar-account",
  "shortcuts",
  "settings",
  "search",
  "google-permissions",
  "help",
  "feedback",
  "meet-with",
  "scheduling",
  "availability",
]);

function splitLocation(pathname: string, search: string) {
  const segments = pathname.split("/").filter((segment) => segment.length > 0);
  const first = segments.findIndex((segment) => KNOWN_SEGMENTS.has(segment));
  const frameworkAt = segments.findIndex(
    (segment) => segment.startsWith("_") || segment === "api",
  );
  const mountEnd =
    first >= 0 ? first : frameworkAt >= 0 ? frameworkAt : segments.length;
  const prefix =
    mountEnd > 0 ? `/${segments.slice(0, mountEnd).join("/")}` : "";
  const route = first >= 0 ? `/${segments.slice(first).join("/")}` : pathname;
  return { prefix, route, first, firstSegment: segments[first] ?? "" };
}

export function calendarMountPrefix(pathname: string): string {
  return splitLocation(pathname, "").prefix;
}

export function isCalendarSurfacePath(pathname: string): boolean {
  if (pathname.startsWith("//") || pathname.includes("\\")) return false;
  const segments = pathname.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) return true; 
  const { route, first, firstSegment } = splitLocation(pathname, "");
  // A path with no declared route segment is a framework path or an unreadable deep link, never a
  // surface to return to. A bare mount ("/calendar-2") has no route segment either; the caller's
  // fallback lands there as today's week instead.
  if (first === -1) return false;
  if (!CALENDAR_SURFACE_SEGMENTS.has(firstSegment)) return false;
  // `/event`, `/schedule` and `/booking` need their parameter to be a surface; a bare segment is not.
  if (["event", "schedule", "booking"].includes(firstSegment)) {
    return route.split("/").filter(Boolean).length > 1;
  }
  return true;
}

function read(): string | null {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Record the calendar surface the user is on, so a later connect can come back to it. */
export function rememberCalendarConnectReturn(
  pathname: string = window.location.pathname,
  search: string = window.location.search,
): void {
  if (!isCalendarSurfacePath(pathname)) return;
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      `${pathname}${withoutConnectError(search)}`,
    );
  } catch {
    // A blocked storage makes the fallback below the only option; that is a correct landing.
  }
}

function todayWeekPath(prefix: string, now: Date): string {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  return `${prefix}/week/${year}/${month}/${day}`;
}

function withoutConnectError(search: string): string {
  if (!search.includes("oauth_")) return search;
  const params = new URLSearchParams(search);
  params.delete("oauth_error");
  params.delete("oauth_account");
  const query = params.toString();
  return query ? `?${query}` : "";
}

/**
 * The return target for a connect started on the current page. On a calendar surface it is the page
 * itself (with its query, so the panel state rides along); anywhere else it is the remembered
 * calendar surface, and failing that today's week in this app's mount.
 */
export function calendarConnectReturnPath(
  pathname: string = window.location.pathname,
  search: string = window.location.search,
  now: Date = new Date(),
): string {
  if (isCalendarSurfacePath(pathname)) {
    const current = `${pathname}${withoutConnectError(search)}`;
    rememberCalendarConnectReturn(pathname, search);
    return current;
  }
  const remembered = read();
  if (remembered && isCalendarSurfacePath(remembered.split("?")[0] ?? ""))
    return remembered;
  return todayWeekPath(splitLocation(pathname, search).prefix, now);
}
