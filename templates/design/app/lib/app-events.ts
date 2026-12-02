import type { AppEventName, AppEventProperties } from "../../shared/app-events";
import { trackDesignRelay } from "./design-relay-tracking";

export function trackAppEventRelay<N extends AppEventName>(
  name: N,
  properties: AppEventProperties[N],
): void {
  trackDesignRelay(name, properties);
}
