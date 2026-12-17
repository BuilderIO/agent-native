import { getSession } from "@agent-native/core/server";
import { getUserSetting } from "@agent-native/core/settings";
import {
  defineEventHandler,
  getCookie,
  getMethod,
  getRequestHeader,
  getRequestURL,
  sendRedirect,
  setCookie,
  setResponseHeader,
  type H3Event,
} from "h3";

import { CALENDAR_INTERFACE_THEME_COOKIE } from "../../app/lib/calendar-interface-theme.js";
import {
  CALENDAR_VIEW_SETTINGS_KEY,
  parseCalendarViewSettings,
} from "../../shared/calendar-view-settings.js";

/**
 * The interface theme is saved per account, and the document's pre-paint script
 * can only read browser storage. A fresh browser context has neither the cookie
 * nor localStorage, so it paints the calendar's light shell and only switches to
 * a saved dark theme after the settings read lands. This middleware writes the
 * readable mirror on the first HTML request that carries a session, then bounces
 * that request once so the followed document can paint the saved theme. The
 * bounced response is `no-store` and its body is empty, so no per-account value
 * enters a shared cache. The guard cookie stops a redirect loop when a browser
 * refuses the theme cookie.
 */
const THEME_BOOTSTRAP_GUARD_COOKIE = "calendar-2-interface-theme-bootstrap";

const THEME_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

const THEME_BOOTSTRAP_GUARD_MAX_AGE_SECONDS = 10;

function isDocumentRequest(event: H3Event): boolean {
  if (getRequestHeader(event, "sec-fetch-dest") === "document") return true;
  return (getRequestHeader(event, "accept") ?? "").includes("text/html");
}

export default defineEventHandler(async (event) => {
  const h3Event = event as H3Event;
  if (getMethod(h3Event) !== "GET") return;
  if (!isDocumentRequest(h3Event)) return;
  if (getCookie(h3Event, CALENDAR_INTERFACE_THEME_COOKIE)) return;
  if (getCookie(h3Event, THEME_BOOTSTRAP_GUARD_COOKIE)) return;

  const session = await getSession(h3Event);
  if (!session?.email) return;

  const saved = await getUserSetting(session.email, CALENDAR_VIEW_SETTINGS_KEY);
  const theme = parseCalendarViewSettings(saved).interfaceTheme;
  if (theme !== "light" && theme !== "dark") return;

  const cookieAttrs = {
    httpOnly: false,
    path: "/",
    sameSite: "lax" as const,
  };
  setCookie(h3Event, CALENDAR_INTERFACE_THEME_COOKIE, theme, {
    ...cookieAttrs,
    maxAge: THEME_COOKIE_MAX_AGE_SECONDS,
  });
  setCookie(h3Event, THEME_BOOTSTRAP_GUARD_COOKIE, "1", {
    ...cookieAttrs,
    maxAge: THEME_BOOTSTRAP_GUARD_MAX_AGE_SECONDS,
  });
  const url = getRequestURL(h3Event);
  setResponseHeader(h3Event, "Cache-Control", "no-store");
  return sendRedirect(h3Event, `${url.pathname}${url.search}`, 302);
});
