import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { ChevronRightIcon } from "@radix-ui/react-icons";
import { Fragment } from "react";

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
      className="pointer-events-auto fixed z-[65] flex max-w-[min(32rem,calc(100vw-2rem))] items-center overflow-hidden rounded-popup border border-line bg-surface-raised px-1 text-fg shadow-elevation-2"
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
            <ChevronRightIcon aria-hidden className="shrink-0 text-fg-muted" />
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            color="gray"
            highContrast={step.layerId === pick.activeLayerId}
            aria-current={
              step.layerId === pick.activeLayerId ? "true" : undefined
            }
            className="min-w-0 truncate"
            onClick={() => onSelectStep(step.layerId)}
          >
            {step.label}
          </Button>
        </Fragment>
      ))}
    </nav>
  );
}
