import { useT } from "@agent-native/core/client/i18n";
import {
  BuilderConnectPopover,
  useBuilderConnectFlow,
} from "@agent-native/toolkit/app/settings";
import { IconExternalLink, IconLoader2 } from "@tabler/icons-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";

const NOTES_SETUP_ERROR_CODES: ReadonlySet<string> = new Set([
  "feature_not_configured",
  "llm_provider_missing",
]);

export function isNotesSetupError(error: unknown): boolean {
  const code = (error as { errorCode?: unknown } | null | undefined)?.errorCode;
  return typeof code === "string" && NOTES_SETUP_ERROR_CODES.has(code);
}

export function MeetingNotesSetupCard({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  const connectStartedHere = useRef(false);
  const builderConnect = useBuilderConnectFlow({
    provisionAccount: true,
    trackingSource: "clips_meeting_notes",
    trackingFlow: "meeting_notes",
    onConnected: () => {
      if (!connectStartedHere.current) return;
      connectStartedHere.current = false;
      onRetry();
    },
  });
  const connected = builderConnect.statusResolved && builderConnect.configured;
  const statusPending =
    !builderConnect.statusResolved && !builderConnect.statusUnavailable;

  return (
    <div
      data-testid="meeting-notes-setup-card"
      className="mb-4 rounded-md border border-border bg-accent/30 px-3 py-2.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1">
          {connected ? (
            <p className="text-xs text-foreground">
              {t("meetingDetail.notesBuilderFailed")}
            </p>
          ) : (
            <>
              <p className="text-xs font-medium text-foreground">
                {t("meetingDetail.notesSetupTitle")}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {t("meetingDetail.notesSetupDescription")}
              </p>
            </>
          )}
        </div>
        {connected ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="h-7 shrink-0 px-2 text-[11px]"
          >
            {t("meetingDetail.retry")}
          </Button>
        ) : (
          <BuilderConnectPopover
            flow={builderConnect}
            side="bottom"
            align="end"
            onConnect={(provisionAccount) => {
              connectStartedHere.current = true;
              builderConnect.start({ provisionAccount });
            }}
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={builderConnect.connecting || statusPending}
              className="h-7 shrink-0 gap-1 px-2 text-[11px]"
            >
              {builderConnect.connecting ? (
                <>
                  <IconLoader2 className="h-3 w-3 animate-spin" />
                  {t("transcriptPanel.waiting")}
                </>
              ) : (
                <>
                  <IconExternalLink className="h-3 w-3" />
                  {t("settings.connectBuilder")}
                </>
              )}
            </Button>
          </BuilderConnectPopover>
        )}
      </div>
      {builderConnect.error ? (
        <p className="mt-2 text-[11px] text-destructive">
          {builderConnect.error}
        </p>
      ) : null}
    </div>
  );
}
