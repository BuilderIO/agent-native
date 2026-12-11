import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { registerBeforeAgentTurnGate } from "@agent-native/core/client/navigation";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { BUILD_FRAME_CHANGES_KEY } from "@shared/build-status";
import {
  changeKey,
  MAX_CHANGES_PER_BUILD,
  type PendingChange,
} from "@shared/pending-changes";
import { useEffect, useRef, useState } from "react";

import { useReportAnStudioLimit } from "@/lib/an-studio-limit";

const IDLE_MS = 3000;
const RUN_POLL_MS = 2000;

const abortedGate = (signal: AbortSignal) =>
  new Promise<false>((resolve) =>
    signal.addEventListener("abort", () => resolve(false), { once: true }),
  );

export function useBackgroundBuild({
  designId,
  enabled,
  changes,
}: {
  designId: string;
  enabled: boolean;
  changes: readonly PendingChange[];
}): void {
  const reportLimit = useReportAnStudioLimit();
  const build = useActionMutation("build-frame-changes", {
    mutationKey: BUILD_FRAME_CHANGES_KEY,
  });
  const [pointerDown, setPointerDown] = useState(false);
  const run = useActionQuery(
    "read-build-batch",
    { designId },
    {
      enabled,
      refetchInterval: (query) =>
        query.state.data?.running || build.isPending ? RUN_POLL_MS : false,
    },
  );
  const paused = pointerDown || build.isPending || Boolean(run.data?.running);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const changesRef = useRef(changes);
  changesRef.current = changes;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scheduled = useRef(false);
  const dirty = useRef(false);
  const idleWaiters = useRef<Array<() => void>>([]);

  const cancel = () => {
    scheduled.current = false;
    clearTimeout(timer.current);
  };
  const buildNow = async () => {
    cancel();
    const result = await build.mutateAsync({ designId });
    if (result.sentCount >= MAX_CHANGES_PER_BUILD) dirty.current = true;
  };
  const schedule = () => {
    cancel();
    scheduled.current = true;
    timer.current = setTimeout(() => {
      scheduled.current = false;
      buildNow().catch((error: Error) => {
        if (!reportLimit(error))
          toast.add({ type: "error", title: error.message });
      });
    }, IDLE_MS);
  };
  const settle = () =>
    new Promise<void>((resolve) => {
      if (!pausedRef.current) return resolve();
      idleWaiters.current.push(resolve);
    });

  const latest = useRef({ buildNow, settle, cancel });
  latest.current = { buildNow, settle, cancel };

  useEffect(() => {
    if (!enabled) return;
    const down = () => setPointerDown(true);
    const up = () => setPointerDown(false);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [enabled]);

  const changesKey = changes.map(changeKey).join("\n");
  useEffect(() => {
    if (!enabled) return;
    if (changes.length === 0) return cancel();
    if (pausedRef.current) dirty.current = true;
    else schedule();
  }, [changesKey]);

  useEffect(() => {
    if (!enabled) return;
    if (paused) {
      if (scheduled.current) dirty.current = true;
      return cancel();
    }
    if (dirty.current) {
      dirty.current = false;
      schedule();
    }
    for (const resolve of idleWaiters.current.splice(0)) resolve();
  }, [paused, enabled]);

  useEffect(() => {
    if (!enabled) return;
    return registerBeforeAgentTurnGate((signal) => {
      if (changesRef.current.length === 0) return true;
      if (signal.aborted) return false;
      latest.current.cancel();
      const built = latest.current.settle().then(async () => {
        if (signal.aborted) return false;
        try {
          await latest.current.buildNow();
        } catch (error) {
          if (reportLimit(error as Error)) return false;
          toast.add({ type: "error", title: (error as Error).message });
        }
        return true;
      });
      return Promise.race([built, abortedGate(signal)]);
    });
  }, [enabled]);

  useEffect(() => cancel, []);
}
