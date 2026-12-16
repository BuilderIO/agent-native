import { useActionQuery } from "@agent-native/core/client/hooks";
import { BUILD_FRAME_CHANGES_KEY, buildStatusView } from "@shared/build-status";
import { useIsMutating } from "@tanstack/react-query";
import { useMemo } from "react";

export function useDesignBuildBatch(designId: string, enabled: boolean) {
  const buildingLocally =
    useIsMutating({ mutationKey: BUILD_FRAME_CHANGES_KEY }) > 0;
  const query = useActionQuery(
    "read-build-batch",
    { designId },
    {
      enabled: enabled && Boolean(designId),
      refetchInterval: (query) =>
        query.state.data?.running || buildingLocally ? 2000 : false,
    },
  );
  const running = query.data?.running ?? false;
  const changes = query.data?.batch?.changes;
  return useMemo(
    () => ({ ...buildStatusView(changes ?? []), running, changes }),
    [changes, running],
  );
}
