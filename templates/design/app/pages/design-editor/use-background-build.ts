import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  changeKey,
  MAX_CHANGES_PER_BUILD,
  type PendingChange,
} from "@shared/pending-changes";
import { useEffect, useRef, useState } from "react";

import { useReportAnStudioLimit } from "@/lib/an-studio-limit";

const IDLE_MS = 3000;
const RUN_POLL_MS = 2000;

export function useBackgroundBuild({
  designId,
  enabled,
  agentBusy,
  changes,
}: {
  designId: string;
  enabled: boolean;
  agentBusy: boolean;
  changes: readonly PendingChange[];
}): void {
  const reportLimit = useReportAnStudioLimit();
  const build = useActionMutation("build-frame-changes");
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
  const paused =
    pointerDown || agentBusy || build.isPending || Boolean(run.data?.running);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scheduled = useRef(false);
  const dirty = useRef(false);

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
  }, [paused, enabled]);

  useEffect(() => cancel, []);
}
