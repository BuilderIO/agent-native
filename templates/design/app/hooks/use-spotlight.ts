import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef } from "react";

const POLL_MS = 3_000;

export interface DesignSpotlightSession {
  spotlighterEmail: string;
  spotlighterName: string;
  startedAt: string;
  isMine: boolean;
  countdownEndsAt: number;
  myResponse: "pending" | "accepted" | "denied";
  progress: { accepted: number; total: number } | null;
  takeover: {
    requesterEmail: string;
    requesterName: string;
    endsAt: number;
  } | null;
  takeoverRequestedByMe: boolean;
}

export function countdownSecondsLeft(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

export function useSpotlight(designId: string) {
  const t = useT();
  const queryClient = useQueryClient();
  const params = useMemo(() => ({ designId }), [designId]);
  const queryKey = useMemo(
    () => ["action", "get-design-spotlight", params],
    [params],
  );
  const query = useActionQuery("get-design-spotlight", params, {
    enabled: Boolean(designId),
    refetchInterval: (q) => (q.state.data?.spotlight ? POLL_MS : false),
    refetchIntervalInBackground: false,
  });
  const mutationOptions = { errorNotification: "shared" } as const;
  const start = useActionMutation("start-design-spotlight", mutationOptions);
  const stop = useActionMutation("stop-design-spotlight", mutationOptions);
  const respond = useActionMutation(
    "respond-design-spotlight",
    mutationOptions,
  );
  const takeoverRequest = useActionMutation(
    "request-design-spotlight-takeover",
    mutationOptions,
  );
  const takeoverResponse = useActionMutation(
    "respond-design-spotlight-takeover",
    mutationOptions,
  );
  const { refetch } = query;
  const startMutate = start.mutate;
  const stopMutate = stop.mutate;
  const respondMutate = respond.mutate;
  const requestMutate = takeoverRequest.mutate;
  const takeoverMutate = takeoverResponse.mutate;

  const live = query.data?.spotlight ?? null;
  const dataUpdatedAt = query.dataUpdatedAt;
  const countdownAnchor = useRef<{ startedAt: string; endsAt: number } | null>(
    null,
  );
  if (live && countdownAnchor.current?.startedAt !== live.startedAt) {
    countdownAnchor.current = {
      startedAt: live.startedAt,
      endsAt: dataUpdatedAt + live.secondsRemaining * 1000,
    };
  }
  const takeoverAnchor = useRef<{ key: string; endsAt: number } | null>(null);
  const liveTakeover = live?.takeover ?? null;
  if (liveTakeover) {
    const key = `${live?.startedAt}|${liveTakeover.requesterEmail}`;
    if (takeoverAnchor.current?.key !== key) {
      takeoverAnchor.current = {
        key,
        endsAt: dataUpdatedAt + liveTakeover.secondsRemaining * 1000,
      };
    }
  }

  const countdownEndsAt = countdownAnchor.current?.endsAt ?? 0;
  const takeoverEndsAt = liveTakeover
    ? (takeoverAnchor.current?.endsAt ?? 0)
    : 0;
  const session = useMemo<DesignSpotlightSession | null>(
    () =>
      live
        ? {
            spotlighterEmail: live.spotlighterEmail,
            spotlighterName: live.spotlighterName,
            startedAt: live.startedAt,
            isMine: live.isMine,
            countdownEndsAt,
            myResponse: live.myResponse,
            progress: live.progress,
            takeover: live.takeover
              ? {
                  requesterEmail: live.takeover.requesterEmail,
                  requesterName: live.takeover.requesterName,
                  endsAt: takeoverEndsAt,
                }
              : null,
            takeoverRequestedByMe: live.takeoverRequestedByMe,
          }
        : null,
    [live, countdownEndsAt, takeoverEndsAt],
  );

  useEffect(() => {
    const timers = [countdownEndsAt, takeoverEndsAt]
      .filter((at) => at > Date.now())
      .map((at) =>
        window.setTimeout(() => void refetch(), at - Date.now() + 150),
      );
    return () => timers.forEach(window.clearTimeout);
  }, [countdownEndsAt, takeoverEndsAt, refetch]);

  const setCache = useCallback(
    (next: { spotlight: typeof live }) =>
      queryClient.setQueryData(queryKey, next),
    [queryClient, queryKey],
  );

  const spotlightMe = useCallback(() => {
    startMutate(params, {
      onSuccess: (result) => {
        setCache({ spotlight: result.spotlight });
        void refetch();
      },
    });
  }, [params, startMutate, setCache, refetch]);

  const stopSpotlight = useCallback(() => {
    setCache({ spotlight: null });
    stopMutate(params, { onSettled: () => void refetch() });
  }, [params, stopMutate, setCache, refetch]);

  const answer = useCallback(
    (response: "accepted" | "denied") => {
      if (live) setCache({ spotlight: { ...live, myResponse: response } });
      respondMutate(
        { ...params, response },
        { onSettled: () => void refetch() },
      );
    },
    [params, live, respondMutate, setCache, refetch],
  );

  const requestTakeover = useCallback(() => {
    requestMutate(params, {
      onSuccess: (result) => {
        toast.add({
          title: t("designEditor.spotlight.requestSent", {
            name: result.spotlighterName,
          }),
        });
        void refetch();
      },
    });
  }, [params, requestMutate, refetch, t]);

  const answerTakeover = useCallback(
    (approve: boolean) => {
      if (live) setCache({ spotlight: { ...live, takeover: null } });
      takeoverMutate(
        { ...params, approve },
        { onSettled: () => void refetch() },
      );
    },
    [params, live, takeoverMutate, setCache, refetch],
  );

  return {
    spotlightMe,
    spotlighting: Boolean(session?.isMine),
    session,
    stopSpotlight,
    answer,
    requestTakeover,
    answerTakeover,
  };
}
