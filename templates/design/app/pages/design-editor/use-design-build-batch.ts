import { useActionQuery } from "@agent-native/core/client/hooks";
import { buildStatusView } from "@shared/build-status";
import { useMemo } from "react";

export function useDesignBuildBatch(designId: string, enabled: boolean) {
  const query = useActionQuery(
    "read-build-batch",
    { designId },
    {
      enabled: enabled && Boolean(designId),
      refetchInterval: (query) =>
        query.state.data?.running ||
        query.state.data?.batch?.changes.some(
          (change) => change.status === "sent",
        )
          ? 2000
          : false,
    },
  );
  const changes = query.data?.batch?.changes;
  return useMemo(() => buildStatusView(changes ?? []), [changes]);
}
