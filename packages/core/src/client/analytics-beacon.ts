import { reserveKeepaliveBytes } from "./keepalive-budget.js";

const TEXT_PLAIN = "text/plain;charset=UTF-8";

function supportsKeepaliveFetch(): boolean {
  return (
    typeof fetch === "function" &&
    typeof Request === "function" &&
    "keepalive" in Request.prototype
  );
}

function postCookieless(endpoint: string, body: string, keepalive: boolean) {
  return fetch(endpoint, {
    method: "POST",
    body,
    keepalive,
    credentials: "omit",
    headers: { "Content-Type": TEXT_PLAIN },
  });
}

/**
 * Cookieless analytics POST that survives page hide. Keepalive bodies share
 * the page's 64 KiB budget; a payload past it goes without keepalive. Browsers
 * without keepalive `fetch` use `navigator.sendBeacon`.
 */
export function postAnalyticsBeacon(endpoint: string, body: string): void {
  try {
    if (!supportsKeepaliveFetch()) {
      if (
        typeof navigator.sendBeacon === "function" &&
        navigator.sendBeacon(endpoint, body)
      ) {
        return;
      }
      if (typeof fetch === "function") {
        void postCookieless(endpoint, body, false).catch(() => {});
      }
      return;
    }
    const release = reserveKeepaliveBytes(
      "analytics",
      new TextEncoder().encode(body).byteLength,
    );
    void postCookieless(endpoint, body, release !== undefined)
      .catch(() => {})
      .finally(() => release?.());
    // coercion-ok: analytics delivery must never throw into the page
  } catch {}
}
