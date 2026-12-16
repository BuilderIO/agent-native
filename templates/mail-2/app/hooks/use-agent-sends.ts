import { readClientAppState } from "@agent-native/core/client/application-state";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  AGENT_SENDS_KEY,
  readAgentSends,
  type AgentSend,
} from "../../shared/agent-sent-reply";
import {
  hasHandledAgentCommand,
  markAgentCommandHandled,
} from "./use-navigation-state";

const READ_TIMEOUT_MS = 10_000;
const READ_AGAIN_MS = [2_000, 4_000, 8_000];
const READ_AGAIN_LATER_MS = 30_000;

const handledId = (send: AgentSend) =>
  `agent-send:${send.mutationId}:${send.outcome}`;

export function useAgentSends(accountEmail: string | undefined) {
  const { data, isPending, refetch } = useQuery({
    queryKey: ["app-state", AGENT_SENDS_KEY],
    queryFn: async () =>
      readAgentSends(
        await readClientAppState(AGENT_SENDS_KEY, {
          signal: AbortSignal.timeout(READ_TIMEOUT_MS),
        }),
        Date.now(),
      ),
    retry: false,
    refetchInterval: ({ state }) =>
      state.data === undefined && state.status === "error"
        ? (READ_AGAIN_MS[state.errorUpdateCount - 1] ?? READ_AGAIN_LATER_MS)
        : false,
    refetchOnWindowFocus: false,
  });
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void refetch();
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("agentNative:refresh-data", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("agentNative:refresh-data", refresh);
    };
  }, [refetch]);
  const [handledCount, setHandledCount] = useState(0);
  const account = accountEmail?.trim().toLowerCase();
  const accountSends = useMemo(
    () => (data ?? []).filter((send) => send.accountEmail === account),
    [account, data],
  );
  const sends = useMemo(
    () =>
      accountSends.filter((send) => !hasHandledAgentCommand(handledId(send))),
    [accountSends, handledCount],
  );
  const markHandled = useCallback((send: AgentSend) => {
    markAgentCommandHandled(handledId(send));
    setHandledCount((count) => count + 1);
  }, []);
  return {
    sends,
    accountSends,
    unread: data === undefined,
    settled: !isPending && !sends.some((send) => send.outcome === "sent"),
    markHandled,
  };
}
