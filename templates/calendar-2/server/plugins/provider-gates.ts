import { defineAppConfig } from "@agent-native/core/app-config";
import { registerLabsProviderGates } from "@agent-native/core/provider-api/labs-provider-gates";

import { registerCalendarProviderBudgetGate } from "../calendar-provider-budget.js";

export default function providerGates() {
  defineAppConfig({ agent: { interactiveChatTurns: true } });
  registerCalendarProviderBudgetGate();
  registerLabsProviderGates({
    appId: "calendar-2",
    calendarReadLimit: { ratePerMinute: 60, burst: 60 },
  });
}
