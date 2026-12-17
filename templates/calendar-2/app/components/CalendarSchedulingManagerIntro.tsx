import { useT } from "@agent-native/core/client/i18n";
import { Button as HouseButton } from "@/components/ui/base-ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { useIsHouseSkin } from "@/components/house/kit";
import { Button } from "@/components/ui/button";

import type { CalendarSchedulingManagerProps } from "./CalendarSchedulingManager";
import { useCalendarTooltip } from "./use-calendar-tooltip";

export function CalendarSchedulingManagerIntro({
  onCreate,
}: Pick<CalendarSchedulingManagerProps, "onCreate">) {
  const t = useT();
  return (
    <div className="calendar-scheduling-manager-intro">
      <p>{t("calendarStudio.scheduling.managerDescription")}</p>
      <div className="calendar-scheduling-manager-actions">
        <SchedulingCreateButton type="recurring" onCreate={onCreate} />
        <SchedulingCreateButton type="one_off" onCreate={onCreate} />
      </div>
    </div>
  );
}

function SchedulingCreateButton({
  type,
  onCreate,
}: {
  type: "one_off" | "recurring";
  onCreate: CalendarSchedulingManagerProps["onCreate"];
}) {
  const t = useT();
  const { open, schedule } = useCalendarTooltip();
  const isHouse = useIsHouseSkin();
  const recurring = type === "recurring";
  const props = {
    className: recurring
      ? "calendar-scheduling-manager-recurring"
      : "calendar-scheduling-manager-one-off",
    onMouseEnter: () => schedule(true, 0),
    onMouseLeave: () => schedule(false, 150),
    onFocus: () => schedule(true, 500),
    onBlur: () => schedule(false, 0),
    onClick: () => {
      schedule(false, 0);
      onCreate(type);
    },
  };
  const content = (
    <>
      <span>
        {t(
          recurring
            ? "calendarStudio.scheduling.createRecurringLink"
            : "calendarStudio.scheduling.createOneOffLink",
        )}
      </span>
      {!recurring ? <kbd>S</kbd> : null}
    </>
  );
  return (
    <TooltipProvider delayDuration={0} disableHoverableContent>
      <Tooltip open={open}>
        <TooltipTrigger asChild>
          {isHouse ? (
            <HouseButton
              type="button"
              size="md"
              variant={recurring ? "solid" : "surface"}
              {...props}
            >
              {content}
            </HouseButton>
          ) : (
            <Button
              type="button"
              variant={recurring ? "default" : "outline"}
              {...props}
            >
              {content}
            </Button>
          )}
        </TooltipTrigger>
        <TooltipContent
          className="calendar-scheduling-manager-tooltip"
          side="right"
          align="start"
          sideOffset={8}
          collisionPadding={8}
          onEscapeKeyDown={() => schedule(false, 0)}
        >
          <span>
            {t(
              recurring
                ? "calendarStudio.scheduling.createRecurringLinkTooltip"
                : "calendarStudio.scheduling.createOneOffLinkTooltip",
            )}
          </span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
