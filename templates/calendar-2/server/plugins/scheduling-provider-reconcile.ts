import { registerRecurringSweepHandler } from "@agent-native/core/server";

import { reconcileSchedulingProviderOperations } from "../scheduling-link-store.js";

let unregister: (() => void) | undefined;

export default function registerSchedulingProviderReconciliation(): void {
  unregister ??= registerRecurringSweepHandler(
    "calendar-scheduling-provider-reconciliation",
    async ({ signal, deadlineAt }) => {
      const result = await reconcileSchedulingProviderOperations({
        deadlineAt,
        ...(signal ? { signal } : {}),
      });
      if (result.pending)
        throw new Error(
          "Scheduling provider reconciliation remains incomplete.",
        );
    },
  );
}
