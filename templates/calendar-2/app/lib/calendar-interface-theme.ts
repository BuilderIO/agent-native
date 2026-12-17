import { THEME_STORAGE_KEY_ATTRIBUTE } from "@agent-native/core/client/theme";
import type { CalendarInterfaceTheme } from "../../shared/calendar-view-settings";

/**
 * The interface theme is saved server-side per account, but the document's
 * pre-paint script can only read browser storage. Mirroring the choice into a
 * cookie lets a fresh webview or a new browser context paint the saved theme
 * before the settings read lands, instead of a white flash.
 */
export const CALENDAR_INTERFACE_THEME_COOKIE = "calendar-2-interface-theme";

const CALENDAR_INTERFACE_THEME_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

const CALENDAR_INTERFACE_THEME_COOKIE_PREFIX = `${CALENDAR_INTERFACE_THEME_COOKIE}=`;

export function isCalendarInterfaceTheme(
  value: string | null | undefined,
): value is CalendarInterfaceTheme {
  return value === "system" || value === "light" || value === "dark";
}

export function readCalendarInterfaceThemeCookie(
  cookieHeader: string,
): CalendarInterfaceTheme | null {
  for (const entry of cookieHeader.split(";")) {
    const trimmed = entry.trim();
    if (!trimmed.startsWith(CALENDAR_INTERFACE_THEME_COOKIE_PREFIX)) continue;
    let value: string;
    try {
      value = decodeURIComponent(
        trimmed.slice(CALENDAR_INTERFACE_THEME_COOKIE_PREFIX.length),
      );
    } catch {
      // coercion-ok: a malformed cookie holds no readable theme choice.
      return null;
    }
    return isCalendarInterfaceTheme(value) ? value : null;
  }
  return null;
}

export function writeCalendarInterfaceThemeCookie(
  theme: CalendarInterfaceTheme,
): void {
  document.cookie = `${CALENDAR_INTERFACE_THEME_COOKIE_PREFIX}${encodeURIComponent(theme)}; Path=/; Max-Age=${CALENDAR_INTERFACE_THEME_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
}

/**
 * Runs after the generated theme init script. That script resolves the URL
 * override, the local choice, and the default; this one only fills the gap it
 * leaves, when the document's storage key holds no explicit choice, from the
 * cookie mirror. The theme is seeded back into storage so next-themes agrees.
 */
export function getCalendarInterfaceThemeInitScript(): string {
  return `(function(){try{var scheme=new URLSearchParams(window.location.search).get("colorScheme");if(scheme==="light"||scheme==="dark")return;var key=document.documentElement.getAttribute(${JSON.stringify(THEME_STORAGE_KEY_ATTRIBUTE)})||"theme";var stored=window.localStorage.getItem(key);if(stored==="light"||stored==="dark"||stored==="system")return;var prefix=${JSON.stringify(CALENDAR_INTERFACE_THEME_COOKIE_PREFIX)};var saved=null;var cookies=document.cookie?document.cookie.split(";"):[];for(var i=0;i<cookies.length;i++){var entry=cookies[i].trim();if(entry.indexOf(prefix)!==0)continue;saved=decodeURIComponent(entry.slice(prefix.length));break}if(saved!=="light"&&saved!=="dark"&&saved!=="system")return;window.localStorage.setItem(key,saved);var resolved=saved;if(saved==="system"){resolved=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}var root=document.documentElement;root.classList.remove("light","dark");root.classList.add(resolved);root.setAttribute("data-theme",resolved);root.style.colorScheme=resolved}catch(error){console.warn("Calendar theme could not be restored before paint",error)}})();`;
}
