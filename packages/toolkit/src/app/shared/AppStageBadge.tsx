import { getAppStatus } from "@agent-native/core/shared/app-status";
import { Badge } from "@agent-native/toolkit/ui/badge";

/** The maturity label beside an app's name in app lists and app pane headers. */
export function AppStageBadge({ appId }: { appId: string }) {
  const status = getAppStatus(appId);
  if (status !== "alpha") return null;
  return (
    <Badge variant="outline" size="sm" className="shrink-0 capitalize">
      {status}
    </Badge>
  );
}
