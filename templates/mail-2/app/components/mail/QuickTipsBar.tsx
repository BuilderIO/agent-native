import { useT } from "@agent-native/core/client/i18n";
import { IconX } from "@tabler/icons-react";
import { useId } from "react";

import { useMailHouseRoot } from "../../house/mail-house";
import { Button } from "../ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import {
  MAIL_QUICK_TIPS_CONTENT,
  type MailQuickTipsContext,
} from "./quick-tips";

// `QuickTipsBar`: a gradient MessageBar at the bottom of the workspace that lists the current
// surface's keyboard shortcuts. `close` is absent for the empty (unspecified) hint, so the bar
// renders without a dismiss control.
export function QuickTipsBar({
  context,
  onClose,
}: {
  context: MailQuickTipsContext;
  onClose: () => void;
}) {
  const t = useT();
  const houseRoot = useMailHouseRoot("tips");
  const parts = MAIL_QUICK_TIPS_CONTENT[context];
  const closeLabel = t("mail.quickTips.close");
  const closeLabelId = useId();
  return (
    <div
      {...houseRoot}
      role="status"
      className="mail-quick-tips MessageBar"
      data-mail-quick-tips={context}
      aria-label={t("mail.quickTips.barLabel")}
    >
      <span className="mail-quick-tips-description MessageBar-description MessageBar-quick-tip">
        {parts.map((part, index) => {
          if (part.kind === "dot")
            return (
              <span
                // eslint-disable-next-line react/no-array-index-key
                key={`dot-${index}`}
                className="mail-quick-tips-dot MessageBar-dot"
                aria-hidden="true"
              >
                ·
              </span>
            );
          if (part.kind === "key")
            return (
              <span
                // eslint-disable-next-line react/no-array-index-key
                key={`key-${index}`}
                className="mail-quick-tips-key Key Key-status-bar Key-quick-tips-bar"
              >
                <span className="Key-inner">{part.label}</span>
              </span>
            );
          if (part.kind === "keyword")
            return (
              <span
                // eslint-disable-next-line react/no-array-index-key
                key={`keyword-${index}`}
                className="mail-quick-tips-keyword"
              >
                &quot;{part.label}&quot;
              </span>
            );
          return (
            <span
              // eslint-disable-next-line react/no-array-index-key
              key={`text-${index}`}
              className="mail-quick-tips-word"
              data-scoring-mask={
                part.key === "mail.quickTips.forCommand"
                  ? "product-name"
                  : undefined
              }
            >
              {t(part.key)}
            </span>
          );
        })}
      </span>
      {parts.length > 0 ? (
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="mail-quick-tips-close MessageBar-close !rounded-none"
                aria-labelledby={closeLabelId}
                title={closeLabel}
                onClick={onClose}
              >
                <span id={closeLabelId} hidden>
                  {closeLabel}
                </span>
                <IconX aria-hidden="true" size={14} />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="left">{closeLabel}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : null}
    </div>
  );
}
