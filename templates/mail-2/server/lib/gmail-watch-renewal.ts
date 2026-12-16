/**
 * What to do with the per-account renewal claim after one renewal attempt.
 *
 * The sweep runs frequently (the recurring-sweep cadence is about a minute). If a
 * failed attempt released its claim, the very next sweep would re-claim and retry,
 * so a database that is timing out — which is exactly when the connection read
 * fails — turns into a retry storm: the 2026-11-09 served log showed 61 renewal
 * failures in 20 minutes, each after a ~8 s DB timeout. Holding the claim on a
 * failure lets it lapse at the claim expiry (`WATCH_RENEW_CLAIM_MS`) before the
 * next attempt. A "skipped" attempt (the account is not connected, or the watch
 * is not configured) releases the claim so a reconnect retries on the next sweep.
 */
export type WatchRenewalOutcome = "completed" | "skipped" | "failed";

export function watchRenewalClaimDisposition(
  outcome: WatchRenewalOutcome,
): "release" | "hold" {
  return outcome === "failed" ? "hold" : "release";
}
