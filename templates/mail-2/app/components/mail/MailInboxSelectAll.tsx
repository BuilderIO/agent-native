import { IconSquare, IconSquareCheck } from "@tabler/icons-react";

import { Button } from "../ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";

export function MailInboxSelectAll({
  t,
  allSelected,
  onToggle,
}: {
  t: (key: string) => string;
  allSelected: boolean;
  onToggle: () => void;
}) {
  const Icon = allSelected ? IconSquareCheck : IconSquare;
  const modifier =
    typeof navigator === "undefined" ||
    /Mac|iPhone|iPad/i.test(navigator.platform)
      ? "⌘"
      : "Ctrl";
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            role="checkbox"
            aria-label={t("mail.navigation.selectAll")}
            aria-checked={allSelected}
            data-inbox-select-all
            className="mail-inbox-select-all"
            onClick={(event) => {
              event.stopPropagation();
              onToggle();
            }}
          >
            <Icon aria-hidden="true" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right" align="start">
          <div className="flex justify-between gap-4">
            <span>{t("mail.navigation.selectAll")}</span>
            <span>{modifier} shift A</span>
          </div>
          <div className="flex justify-between gap-4">
            <span>{t("mail.navigation.selectAllFromHere")}</span>
            <span>{modifier} A</span>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
