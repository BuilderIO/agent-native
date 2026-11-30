const KEEPALIVE_BUDGET_BYTES = 60 * 1024;
const TEXT_PLAIN = "text/plain;charset=UTF-8";

let keepaliveBytesInFlight = 0;

function supportsKeepaliveFetch(): boolean {
  return (
    typeof fetch === "function" &&
    typeof Request === "function" &&
    "keepalive" in Request.prototype
  );
}

/**
 * Posts an analytics payload without the visitor's cookies, and keeps it
 * alive through page hide and unload.
 *
 * Sends a `credentials: "omit"` keepalive `fetch`. Keepalive requests share a
 * 64 KiB per-page budget, so a payload that would push the in-flight total
 * past 60 KiB goes out as a plain cookieless `fetch` instead. Browsers without
 * keepalive `fetch` fall back to `navigator.sendBeacon`, which attaches
 * cookies. Delivery is best effort; failures are dropped.
 */
export function postAnalyticsBeacon(endpoint: string, body: string): void {
  try {
    if (!supportsKeepaliveFetch()) {
      if (navigator.sendBeacon(endpoint, body)) return;
      if (typeof fetch !== "function") return;
      void fetch(endpoint, {
        method: "POST",
        body,
        credentials: "omit",
        headers: { "Content-Type": TEXT_PLAIN },
      }).catch(() => {});
      return;
    }
    const bytes = new TextEncoder().encode(body).byteLength;
    const keepalive = keepaliveBytesInFlight + bytes <= KEEPALIVE_BUDGET_BYTES;
    if (keepalive) keepaliveBytesInFlight += bytes;
    void fetch(endpoint, {
      method: "POST",
      body,
      keepalive,
      credentials: "omit",
      headers: { "Content-Type": TEXT_PLAIN },
    })
      .catch(() => {})
      .finally(() => {
        if (keepalive) keepaliveBytesInFlight -= bytes;
      });
    // coercion-ok: analytics delivery must never throw into the page
  } catch {}
}
