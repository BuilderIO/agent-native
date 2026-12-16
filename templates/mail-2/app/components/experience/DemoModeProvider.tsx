import { appPath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import {
  demoModeEpoch,
  type DemoModeChange,
  type DemoModeSettings,
} from "@agent-native/toolkit/app/house/demo-mode";
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router";
import { toast } from "sonner";

import {
  readLastConfirmedDemoMode,
  setDemoModeActive,
  writeLastConfirmedDemoMode,
} from "../../lib/demo-mode-state";
import {
  callAction,
  useActionQuery,
  useSession,
} from "../../lib/mail-action-hooks";
import { MailBootSkeleton } from "../mail/MailBootSkeleton";
import { DemoModeIndicator } from "./DemoModeIndicator";

interface DemoMode {
  enabled: boolean;
  settings: DemoModeSettings | null;
  change(next: DemoModeChange): Promise<boolean>;
}

const DemoModeContext = createContext<DemoMode>({
  enabled: false,
  settings: null,
  change: async () => false,
});

export const useDemoMode = () => useContext(DemoModeContext);

const QUERY_KEY = ["action", "get-demo-mode"];

export function DemoModeProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const { status } = useSession();
  const signedOut = status === "unauthenticated";
  const query = useActionQuery<DemoModeSettings>("get-demo-mode", undefined, {
    method: "GET",
    enabled: !signedOut,
    retry: true,
    networkMode: "always",
  });
  const [remembered] = useState(
    () => readLastConfirmedDemoMode() ?? { enabled: false, revision: 0 },
  );
  const settings = query.data ?? null;
  const state =
    settings ?? (signedOut ? { enabled: false, revision: 0 } : remembered);
  const epoch = demoModeEpoch(state);
  const { enabled } = state;
  const [applied, setApplied] = useState(() => {
    setDemoModeActive(enabled);
    return epoch;
  });
  const [covering, setCovering] = useState(false);

  useEffect(() => {
    if (settings) writeLastConfirmedDemoMode(settings);
  }, [settings]);

  useEffect(() => {
    if (epoch === applied) return;
    setDemoModeActive(enabled);
    if (enabled && applied === "off") {
      if (pathname.startsWith("/settings")) window.location.reload();
      else window.location.replace(appPath("/home"));
      return;
    }
    const stale = {
      predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
        queryKey[1] !== "get-demo-mode",
    };
    void queryClient.cancelQueries(stale);
    queryClient.removeQueries(stale);
    toast.dismiss();
    setApplied(epoch);
  }, [applied, enabled, epoch, pathname, queryClient]);

  const change = useCallback(
    async (next: DemoModeChange) => {
      if (next.enabled) setCovering(true);
      try {
        const saved = await callAction<DemoModeSettings>(
          "manage-demo-mode",
          next,
        );
        await queryClient.cancelQueries({ queryKey: QUERY_KEY });
        queryClient.setQueriesData({ queryKey: QUERY_KEY }, saved);
        return true;
      } catch {
        toast.error(t("mail.demoMode.error"));
        return false;
      } finally {
        setCovering(false);
      }
    },
    [queryClient, t],
  );

  const value = useMemo(
    () => ({ enabled, settings, change }),
    [change, enabled, settings],
  );
  return (
    <DemoModeContext.Provider value={value}>
      {covering || epoch !== applied ? (
        <MailBootSkeleton />
      ) : (
        <Fragment key={epoch}>{children}</Fragment>
      )}
      {enabled ? <DemoModeIndicator /> : null}
    </DemoModeContext.Provider>
  );
}
