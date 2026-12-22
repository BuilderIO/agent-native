import { registerCsrfExemptPath } from "@agent-native/core/server";

export const ANALYTICS_TRACK_PATH = "/api/analytics/track";

export default function registerAnalyticsCsrfExemptions(): void {
  registerCsrfExemptPath(ANALYTICS_TRACK_PATH);
}
