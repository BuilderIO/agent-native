/**
 * Where the public booking pages send their data requests.
 *
 * The pages live under the deployment's app prefix (`/calendar-2/schedule/…`,
 * `/calendar-2/booking/manage/…` on Labs, no prefix in local dev), and the endpoint is a Nitro route
 * at `<prefix>/public-booking`. A bare relative fetch would resolve against the page's own directory,
 * so the prefix is taken from the pathname rather than assumed.
 */
const PAGE_MARKERS = ["/booking/manage/", "/schedule/"] as const;

export function publicBookingEndpoint(pathname: string): string {
  const at = Math.max(...PAGE_MARKERS.map((m) => pathname.lastIndexOf(m)));
  if (at >= 0) return `${pathname.slice(0, at)}/public-booking`;
  // A path that is neither page (a fixture, a test harness) has no known prefix: use the root.
  return "/public-booking";
}
