import {
  getAppConfig,
  resolveAppHomePath,
} from "@agent-native/core/app-config";
import { getAppUrl } from "@agent-native/core/server";
import type { H3Event } from "h3";

import {
  ALREADY_LINKED_ERROR_CODE,
  CONNECT_FAILED_ERROR_CODE,
  CONSENT_DECLINED_ERROR_CODE,
} from "../../shared/account-link-error.js";

// Google sends the browser to /_agent-native/google/callback, which relays (302) to this
// provider callback, the only route that renders the ownership refusal.
const OWNERSHIP_MESSAGE = "already linked to another user";
const GMAIL_OAUTH_CALLBACK =
  /\/_agent-native\/connections\/oauth\/gmail\/callback\/?$/;
const GMAIL_OAUTH_START =
  /\/_agent-native\/connections\/oauth\/gmail\/start\/?$/;
const GOOGLE_CALENDAR_OAUTH_START =
  /\/_agent-native\/connections\/oauth\/google_calendar\/start\/?$/;

function backToApp(event: H3Event, params: Record<string, string> = {}) {
  const app = getAppConfig().app as Parameters<typeof resolveAppHomePath>[0];
  const back = new URL(getAppUrl(event, resolveAppHomePath(app)));
  for (const [name, value] of Object.entries(params))
    back.searchParams.set(name, value);
  return new Response(null, {
    status: 302,
    headers: { Location: back.href, "Referrer-Policy": "no-referrer" },
  });
}

const accountsError = (event: H3Event, code: string) =>
  backToApp(event, { addAccounts: "1", oauthError: code });

function isThrownFailure(event: H3Event, result: unknown): boolean {
  if (
    typeof result !== "object" ||
    result === null ||
    result instanceof Response ||
    !("error" in result) ||
    typeof result.error !== "string"
  )
    return false;
  const status = event.res.status ?? 200;
  return (
    Boolean(event.req.headers.get("accept")?.includes("text/html")) &&
    status >= 400 &&
    status !== 401
  );
}

// The framework callback answers an account that another user already owns with a
// 409 page whose only exit is the sign-in screen. Add Accounts starts from Settings, so
// that outcome goes back there carrying an error code the overlay renders inline.
export async function returnFailedWorkspaceProviderOAuthToApp(
  event: H3Event,
  next: () => unknown,
): Promise<unknown> {
  const result = await next();
  if (event.req.method !== "GET") return result;
  const url = new URL(event.req.url);
  if (GOOGLE_CALENDAR_OAUTH_START.test(url.pathname)) {
    return result instanceof Response &&
      result.status >= 500 &&
      (result.headers.get("content-type") ?? "").includes("text/html")
      ? backToApp(event, {
          destination: "calendar",
          view: "week",
          calendarConnect: "1",
          calendarConnectError: "1",
        })
      : result;
  }
  if (GMAIL_OAUTH_START.test(url.pathname)) {
    return result instanceof Response &&
      result.status >= 500 &&
      (result.headers.get("content-type") ?? "").includes("text/html")
      ? accountsError(event, CONNECT_FAILED_ERROR_CODE)
      : result;
  }
  if (!GMAIL_OAUTH_CALLBACK.test(url.pathname)) return result;
  if (isThrownFailure(event, result))
    return accountsError(event, CONNECT_FAILED_ERROR_CODE);
  if (!(result instanceof Response)) return result;
  if (!(result.headers.get("content-type") ?? "").includes("text/html")) {
    return result;
  }
  if (
    result.status === 400 &&
    url.searchParams.get("error") === "access_denied"
  )
    return backToApp(event, {
      addAccounts: "1",
      oauthError: CONSENT_DECLINED_ERROR_CODE,
    });
  // The provider returns HTML for a failed exchange or a second partial grant.
  // Keep other refusals (including a wrong account) on their own page.
  if (result.status === 400 || result.status === 502) {
    const page = await result.clone().text();
    if (
      (result.status === 400 &&
        page.includes("Gmail OAuth token exchange failed (")) ||
      (result.status === 502 &&
        page.includes("Gmail could not complete the OAuth token exchange."))
    )
      return accountsError(event, CONNECT_FAILED_ERROR_CODE);
  }
  if (
    result.status === 403 &&
    (await result.clone().text()).includes(
      "Google did not grant the Gmail access this app needs.",
    )
  ) {
    return accountsError(event, CONSENT_DECLINED_ERROR_CODE);
  }
  if (result.status !== 409) return result;
  // A 409 here can also come from other failures; only this message is the ownership refusal.
  if (!(await result.clone().text()).includes(OWNERSHIP_MESSAGE)) return result;
  return accountsError(event, ALREADY_LINKED_ERROR_CODE);
}
