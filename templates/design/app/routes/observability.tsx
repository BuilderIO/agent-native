import { ObservabilityDashboard } from "@agent-native/toolkit/app/observability";

import enUSMessages from "@/i18n/en-US";

export function meta() {
  return [{ title: enUSMessages.routeTitles.agentObservability }];
}

export default function ObservabilityPage() {
  return (
    <div className="min-h-screen bg-surface-app p-6">
      <ObservabilityDashboard />
    </div>
  );
}
