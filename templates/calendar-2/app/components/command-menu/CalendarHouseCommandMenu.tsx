import { CommandMenu } from "@agent-native/toolkit/app/shared";
import { useState, type ComponentProps } from "react";
import { createPortal } from "react-dom";

import { useCalendarHouseSurface } from "@/components/house/kit";

export function CalendarHouseCommandMenu(
  props: ComponentProps<typeof CommandMenu>,
) {
  const surface = useCalendarHouseSurface("dialog", "dialog.surface");
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);

  if (!surface["data-an-surface"]) return <CommandMenu {...props} />;

  return (
    <>
      {createPortal(
        <div
          ref={setPortal}
          className="calendar-command-portal"
          {...surface}
        />,
        document.body,
      )}
      {portal ? <CommandMenu {...props} container={portal} /> : null}
    </>
  );
}
