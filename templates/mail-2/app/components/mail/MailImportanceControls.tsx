import { useT } from "@agent-native/core/client/i18n";
import { useIsHouseSkin } from "@agent-native/toolkit/app/house";
import { Button as HouseButton } from "@agent-native/toolkit/ui/base-ui/button";

import type { MailPriority } from "../../../shared/mail-priority.js";
import { Button } from "../ui/button";
import type { useMailImportanceInbox } from "./use-mail-importance-inbox";

export function MailImportanceControls({
  importance,
}: {
  importance: ReturnType<typeof useMailImportanceInbox>;
}) {
  const t = useT();
  const Control = useIsHouseSkin() ? HouseButton : Button;
  if (!importance.available) return null;
  return (
    <div
      aria-label={t("mail.importance.sortingLabel")}
      role="group"
      className="ml-auto flex shrink-0 items-center gap-1"
    >
      {(["high", "medium", "low", "noise"] as const).map(
        (priority: MailPriority) => (
          <Control
            key={priority}
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={!importance.collapsed.has(priority)}
            onClick={() => importance.toggleBucket(priority)}
          >
            {t(`mail.priority.${priority}`)}
            <span className="ml-1 tabular-nums">
              {importance.counts[priority]}
            </span>
          </Control>
        ),
      )}
    </div>
  );
}
