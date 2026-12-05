import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Callout,
  CalloutActions,
  CalloutIcon,
  CalloutText,
} from "@agent-native/toolkit/ui/base-ui/callout";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { IconInfoCircle, IconMessage } from "@tabler/icons-react";

export function ReadOnlyDesignBanner({
  pinMode = false,
  onCommentPin,
}: {
  pinMode?: boolean;
  onCommentPin?: () => void;
}) {
  const t = useT();

  const commentLabel = pinMode
    ? t("designEditor.stopPinningComments")
    : t("designEditor.pinComment");

  return (
    <div
      data-read-only-design-banner
      className="pointer-events-none absolute inset-x-0 bottom-0 z-[50] flex items-center justify-center px-3 pb-2"
    >
      <Callout
        variant="surface"
        color="info"
        className="pointer-events-auto max-w-full"
      >
        <CalloutIcon>
          <IconInfoCircle />
        </CalloutIcon>
        <CalloutText className="min-w-0 truncate">
          {
            "You don't have access to edit this design" /* i18n-ignore read-only notice */
          }
        </CalloutText>
        {onCommentPin ? (
          <CalloutActions>
            <Tooltip>
              <TooltipTrigger
                render={
                  <IconButton
                    type="button"
                    variant={pinMode ? "soft" : "ghost"}
                    color="info"
                    radius="full"
                    size="sm"
                    aria-label={commentLabel}
                    aria-pressed={pinMode}
                    onClick={onCommentPin}
                  />
                }
              >
                <IconMessage />
              </TooltipTrigger>
              <TooltipPopup side="top">{commentLabel}</TooltipPopup>
            </Tooltip>
          </CalloutActions>
        ) : null}
      </Callout>
    </div>
  );
}
