import { useAgentChatRunningThreads } from "@agent-native/core/client/agent-chat";
import { useActionQuery } from "@agent-native/core/client/hooks";
import { BUILD_FRAME_CHANGES_KEY, buildStatusView } from "@shared/build-status";
import { useIsMutating } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";

export function useDesignBuildBatch(designId: string, enabled: boolean) {
  const buildingLocally =
    useIsMutating({ mutationKey: BUILD_FRAME_CHANGES_KEY }) > 0;
  // Builds start from agent chat, so a run can be building before this tab has seen it.
  const agentRunning = useAgentChatRunningThreads().runningThreadIds.size > 0;
  const query = useActionQuery(
    "read-build-batch",
    { designId },
    {
      enabled: enabled && Boolean(designId),
      refetchInterval: (query) =>
        query.state.data?.running || buildingLocally || agentRunning
          ? 2000
          : false,
    },
  );
  const { refetch } = query;
  const wasAgentRunning = useRef(agentRunning);
  useEffect(() => {
    // The last poll can land just before the run marks its batch sent.
    if (wasAgentRunning.current && !agentRunning && enabled) void refetch();
    wasAgentRunning.current = agentRunning;
  }, [agentRunning, enabled, refetch]);
  const running = query.data?.running ?? false;
  const batchId = query.data ? (query.data.batch?.batchId ?? null) : undefined;
  const changes = query.data?.batch?.changes;
  const outcome = query.data?.batch?.outcome ?? null;
  return useMemo(
    () => ({
      ...buildStatusView(changes ?? [], running),
      running,
      batchId,
      changes,
      outcome,
    }),
    [batchId, changes, outcome, running],
  );
}
