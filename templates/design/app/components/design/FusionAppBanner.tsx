import { sendToAgentChat } from "@agent-native/core/client/agent-chat";
import { useActionMutation } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { openAgentSidebar } from "@agent-native/toolkit/app/shared";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Callout,
  CalloutActions,
  CalloutIcon,
  CalloutText,
} from "@agent-native/toolkit/ui/base-ui/callout";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { ExclamationTriangleIcon, ReloadIcon } from "@radix-ui/react-icons";
import { useCallback, useEffect, useRef } from "react";

import { setAppSetupProgress } from "./app-setup-progress";

const SYNC_POLL_INTERVAL_MS = 8000;

export interface FusionAppBannerProps {
  designId: string;
  status: "building" | "ready" | "error";
  statusMessage?: string;
  /** The app was built before, so a non-ready app is waking, not building. */
  built?: boolean;
  /** Checking the app takes edit access; viewers see the saved status. */
  canSync?: boolean;
  /** Only wake the app on open: no notice, polling or build prompt. */
  quiet?: boolean;
  onQuietWake?: () => void;
}

/** Canvas notice while a Builder app is building or failed to build. */
export function FusionAppBanner({
  designId,
  status,
  statusMessage,
  built = false,
  canSync = true,
  quiet = false,
  onQuietWake,
}: FusionAppBannerProps) {
  const t = useT();
  const syncMutation = useActionMutation("sync-builder-app", {
    errorNotification: "caller",
  });
  const syncMutateRef = useRef(syncMutation.mutate);
  syncMutateRef.current = syncMutation.mutate;
  const syncInFlightRef = useRef(false);
  const runSync = useCallback((): void => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    syncMutateRef.current(
      { designId },
      {
        onSuccess: (result) => {
          if (quiet) {
            onQuietWake?.();
            return;
          }
          if (
            result.status !== "ready" ||
            !("firstPrompt" in result) ||
            !result.firstPrompt
          )
            return;
          sendToAgentChat({
            message: result.firstPrompt,
            context: JSON.stringify({
              designId,
              next: "send-builder-message with firstPrompt: true",
            }),
            submit: true,
            openSidebar: true,
          });
        },
        onSettled: () => {
          syncInFlightRef.current = false;
        },
      },
    );
  }, [designId, quiet, onQuietWake]);
  // A container saved as ready may have gone to sleep since: check it once
  // on open. One that is starting is then polled until it is up.
  useEffect(() => {
    if (canSync) runSync();
  }, [canSync, runSync]);
  useEffect(() => {
    if (quiet || !canSync || status !== "building") return;
    runSync();
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      runSync();
    }, SYNC_POLL_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [canSync, quiet, runSync, status]);

  // A check that failed for this editor (e.g. no Builder access) isn't saved
  // to the app, so it shows only in this editor's banner.
  const checkError =
    syncMutation.data?.status === "error" ? syncMutation.data.message : null;

  // A first build shows its progress in the Agent sidebar instead.
  const firstBuild = status === "building" && !built;
  const showSetupCard = !quiet && firstBuild && !checkError;
  useEffect(() => {
    if (!showSetupCard) return;
    setAppSetupProgress(statusMessage);
  }, [showSetupCard, statusMessage]);
  useEffect(() => {
    if (!showSetupCard) return;
    openAgentSidebar();
    return () => setAppSetupProgress(null);
  }, [showSetupCard]);

  if (quiet || showSetupCard) return null;

  if (status === "building" && !firstBuild) {
    return (
      <div className="pointer-events-auto absolute left-1/2 top-2 z-30 max-w-[calc(100%-2rem)] -translate-x-1/2">
        <Callout variant="surface" color="gray">
          <CalloutIcon>
            <Spinner />
          </CalloutIcon>
          <CalloutText className="truncate">
            {t("fusionApp.banner.starting")}
          </CalloutText>
          {checkError ? (
            <CalloutText className="min-w-0 truncate">{checkError}</CalloutText>
          ) : null}
        </Callout>
      </div>
    );
  }

  // A failed app, or a working one this editor's check couldn't reach.
  if (status === "error" || checkError) {
    return (
      <div className="pointer-events-auto absolute left-1/2 top-2 z-30 max-w-[calc(100%-2rem)] -translate-x-1/2">
        <Callout variant="surface" color="danger">
          <CalloutIcon>
            <ExclamationTriangleIcon />
          </CalloutIcon>
          <CalloutText className="truncate">
            {checkError || statusMessage || t("fusionApp.banner.buildFailed")}
          </CalloutText>
          {canSync ? (
            <CalloutActions>
              <Button
                size="sm"
                variant="outline"
                loading={syncMutation.isPending}
                onClick={() => {
                  runSync();
                }}
                color="gray"
              >
                <ReloadIcon />
                {t("fusionApp.banner.retry")}
              </Button>
            </CalloutActions>
          ) : null}
        </Callout>
      </div>
    );
  }

  // A ready app has no banner: Preview, Publish, Push and queued edits live
  // in the top-right app menu (FusionAppMenu).
  return null;
}
