import { useT } from "@agent-native/core/client/i18n";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { IconCloudExclamation, IconCloudOff } from "@tabler/icons-react";

interface SaveStatusIndicatorProps {
  offline?: boolean;
  /** Edits the server has not accepted yet; each is retried automatically. */
  unsavedChangeCount?: number;
  onRetry?: () => void;
  className?: string;
}

export function SaveStatusIndicator({
  offline,
  unsavedChangeCount = 0,
  onRetry,
  className,
}: SaveStatusIndicatorProps) {
  const t = useT();
  if (offline) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Badge
              data-save-status="offline"
              color="warning"
              variant="soft"
              className={className}
            />
          }
        >
          <IconCloudOff />
          <span className="hidden sm:inline">{t("visualEditor.offline")}</span>
        </TooltipTrigger>
        <TooltipPopup>
          {t("visualEditor.changesSaveWhenReconnected")}
        </TooltipPopup>
      </Tooltip>
    );
  }

  if (unsavedChangeCount > 0) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              size="sm"
              variant="ghost"
              color="warning"
              data-save-status="unsaved"
              aria-label={t("visualEditor.saveRetrying")}
              onClick={onRetry}
              className={className}
            />
          }
        >
          <IconCloudExclamation />
          <span className="hidden sm:inline">{t("visualEditor.unsaved")}</span>
        </TooltipTrigger>
        <TooltipPopup>{t("visualEditor.saveRetrying")}</TooltipPopup>
      </Tooltip>
    );
  }

  return null;
}
