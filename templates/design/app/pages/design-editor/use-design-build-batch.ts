import { useAgentChatRunningThreads } from "@agent-native/core/client/agent-chat";
import { useActionQuery } from "@agent-native/core/client/hooks";
import {
  BUILD_FRAME_CHANGES_KEY,
  buildStatusView,
  isBuildSettled,
} from "@shared/build-status";
import { useIsMutating } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";

const BUILD_REQUEST_WINDOW_MS = 15 * 60_000;

type BuildRequest = { at: number; batchBefore?: string | null };
const buildRequests = new Map<string, BuildRequest>();
const buildRequestListeners = new Set<() => void>();

function subscribeBuildRequests(listener: () => void) {
  buildRequestListeners.add(listener);
  return () => buildRequestListeners.delete(listener);
}

// Chat run events don't always reach this tab, so a Build click starts polling on its own.
export function noteBuildRequested(designId: string) {
  buildRequests.set(designId, { at: Date.now() });
  notifyBuildRequests();
}

function notifyBuildRequests() {
  for (const listener of buildRequestListeners) listener();
}

export function useDesignBuildBatch(designId: string, enabled: boolean) {
  const buildingLocally =
    useIsMutating({ mutationKey: BUILD_FRAME_CHANGES_KEY }) > 0;
  // Builds start from agent chat, so a run can be building before this tab has seen it.
  const agentRunning = useAgentChatRunningThreads().runningThreadIds.size > 0;
  const request = useSyncExternalStore(subscribeBuildRequests, () =>
    buildRequests.get(designId),
  );
  const query = useActionQuery(
    "read-build-batch",
    { designId },
    {
      enabled: enabled && Boolean(designId),
      refetchInterval: (query) =>
        query.state.data?.running ||
        buildingLocally ||
        agentRunning ||
        awaitingRequestedBuild(request, query.state.data)
          ? 2000
          : false,
    },
  );
  const currentBatchId = query.data?.batch?.batchId ?? null;
  const hasData = query.data !== undefined;
  useEffect(() => {
    if (request && request.batchBefore === undefined && hasData) {
      request.batchBefore = currentBatchId;
    }
  }, [request, hasData, currentBatchId]);
  const { refetch } = query;
  const wasAgentRunning = useRef(agentRunning);
  const runStartedAt = useRef(0);
  useEffect(() => {
    if (!wasAgentRunning.current && agentRunning)
      runStartedAt.current = Date.now();
    if (wasAgentRunning.current && !agentRunning && enabled) {
      // The last poll can land just before the run marks its batch sent.
      void refetch();
      // A run that saw the Build click has ended, so stop waiting even if it made no batch.
      const pending = buildRequests.get(designId);
      if (pending && pending.at <= runStartedAt.current) {
        buildRequests.delete(designId);
        notifyBuildRequests();
      }
    }
    wasAgentRunning.current = agentRunning;
  }, [agentRunning, designId, enabled, refetch]);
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

function awaitingRequestedBuild(
  request: BuildRequest | undefined,
  data:
    | {
        running: boolean;
        batch: {
          batchId: string;
          changes: Parameters<typeof isBuildSettled>[2];
          outcome: Parameters<typeof isBuildSettled>[1];
        } | null;
      }
    | undefined,
) {
  if (!request || Date.now() - request.at > BUILD_REQUEST_WINDOW_MS) {
    return false;
  }
  const batch = data?.batch;
  if (!batch || request.batchBefore === undefined) return true;
  return (
    batch.batchId === request.batchBefore ||
    !isBuildSettled(data.running, batch.outcome, batch.changes)
  );
}
