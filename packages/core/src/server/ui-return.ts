import { defineEventHandler, getMethod, getQuery, setResponseStatus } from "h3";

import {
  UI_RETURN_PATH,
  UI_RETURN_TARGET_PARAM,
} from "../shared/api-base-url.js";
import { stripPathPrefix } from "../shared/framework-route-prefix.js";
import { shouldAllowMcpEmbedCredentials } from "../shared/mcp-embed-headers.js";
import { canonicalFrameworkPathname } from "./framework-route-prefix.js";

/**
 * The UI URL to send a freshly signed-in browser to, or `null` when the
 * target is not on an origin allowed to read credentialed responses
 * (`CORS_ALLOWED_ORIGINS`). That is the same trust the session cookie already
 * extends to the origin, so this redirect grants nothing new.
 */
export function trustedUiReturnUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || !URL.canParse(raw)) return null;
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  return shouldAllowMcpEmbedCredentials(url.origin) ? url.href : null;
}

/**
 * The page sign-in leads to, without the app's base path. A UI on another
 * origin resumes through the UI-return route, so its page is that route's
 * target, used only when the route would redirect there.
 */
export function signInDestinationPath(
  resumeHref: string,
  basePath: string,
): string {
  const appPath = (url: URL) =>
    stripPathPrefix(url.pathname, basePath) ?? url.pathname;
  const resume = new URL(resumeHref, "http://an.invalid");
  const target =
    canonicalFrameworkPathname(appPath(resume)) === UI_RETURN_PATH
      ? trustedUiReturnUrl(resume.searchParams.get(UI_RETURN_TARGET_PARAM))
      : null;
  const page = target ? new URL(target) : resume;
  return appPath(page) + page.search + page.hash;
}

export const uiReturnHandler = defineEventHandler((event) => {
  const method = getMethod(event);
  if (method !== "GET" && method !== "HEAD") {
    setResponseStatus(event, 405);
    return { error: "Method not allowed" };
  }
  const target = trustedUiReturnUrl(getQuery(event)[UI_RETURN_TARGET_PARAM]);
  if (!target) {
    setResponseStatus(event, 400);
    return {
      error:
        "Sign-in return target is not an allowed UI origin. Add the UI origin to CORS_ALLOWED_ORIGINS on the server.",
    };
  }
  // A web Response, not h3's sendRedirect: see the Google auth-url route.
  return new Response(null, {
    status: 302,
    headers: { Location: target, "Cache-Control": "no-store" },
  });
});
