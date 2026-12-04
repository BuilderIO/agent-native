import { useT } from "@agent-native/core/client/i18n";
import { ChevronRightIcon } from "@radix-ui/react-icons";
import { Fragment } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { InteractPick } from "../domains/use-interact-capture";

const TAG_HEIGHT_PX = 24;
const TAG_GAP_PX = 4;

export function InteractPickTag({
  pick,
  onSelectStep,
}: {
  pick: InteractPick;
  onSelectStep: (layerId: string) => void;
}) {
  const t = useT();
  const above = pick.anchor.top >= TAG_HEIGHT_PX + TAG_GAP_PX;
  return (
    <nav
      aria-label={t("designEditor.interactCapture.pickPath")}
      data-interact-pick-tag=""
      className="pointer-events-auto fixed z-[65] flex max-w-[min(32rem,calc(100vw-2rem))] items-center overflow-hidden rounded-md border border-border bg-popover px-0.5 text-popover-foreground shadow-sm"
      style={{
        left: Math.max(8, pick.anchor.left),
        top: above
          ? pick.anchor.top - TAG_HEIGHT_PX - TAG_GAP_PX
          : pick.anchor.top + pick.anchor.height + TAG_GAP_PX,
        height: TAG_HEIGHT_PX,
      }}
    >
      {pick.steps.map((step, index) => (
        <Fragment key={step.layerId}>
          {index > 0 ? (
            <ChevronRightIcon
              aria-hidden
              className="size-3 shrink-0 text-muted-foreground"
            />
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-current={
              step.layerId === pick.activeLayerId ? "true" : undefined
            }
            className={cn(
              // guard:allow-part-geometry breadcrumb steps in the pick path tag are 20px chips, smaller than any Button size
              "h-5 min-w-0 truncate rounded-sm px-1.5 text-xs font-normal",
              step.layerId === pick.activeLayerId
                ? // guard:allow-part-geometry breadcrumb steps in the pick path tag are 20px chips, smaller than any Button size
                  "font-medium text-foreground"
                : "text-muted-foreground",
            )}
            onClick={() => onSelectStep(step.layerId)}
          >
            {step.label}
          </Button>
        </Fragment>
      ))}
    </nav>
  );
}
