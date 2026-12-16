import {
  addSurfaceVisibilityListener,
  isSurfaceHidden,
} from "@agent-native/core/surface-visibility";
import { useEffect } from "react";

import type { useMailDraftSession } from "./use-mail-draft-session";

export function useMailDraftContinuation({
  session,
  enabled,
  cursor,
  notBefore,
  resume,
}: {
  session: ReturnType<typeof useMailDraftSession>["session"];
  enabled: boolean;
  cursor: string | undefined;
  notBefore: number | undefined;
  resume: () => Promise<unknown>;
}) {
  useEffect(() => {
    if (!enabled || notBefore === undefined) return;
    const token = JSON.stringify([cursor, notBefore]);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      if (isSurfaceHidden() || session.getSnapshot().scheduledTokens.has(token))
        return;
      timer = setTimeout(
        () => {
          if (isSurfaceHidden()) return;
          const { scheduledTokens } = session.getSnapshot();
          if (scheduledTokens.has(token)) return;
          if (Date.now() < notBefore) {
            schedule();
            return;
          }
          // Consume before sending; an error or a remount cannot replay this deadline.
          scheduledTokens.add(token);
          void resume();
        },
        Math.max(0, notBefore - Date.now()),
      );
    };
    schedule();
    const unsubscribe = addSurfaceVisibilityListener(schedule);
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [session, enabled, cursor, notBefore, resume]);
}
