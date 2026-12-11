import { useT } from "@agent-native/core/client/i18n";
import { InspectorGrid } from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@agent-native/toolkit/ui/base-ui/segmented-control";
import type { PenMirroring } from "@shared/pen-path";
import {
  IconVectorBezier,
  IconVectorBezier2,
  IconVectorSpline,
} from "@tabler/icons-react";

import { ScrubStyleInput } from "./field-primitives";
import { PanelSection } from "./panel-primitives";

export function VectorVertexMirroring({
  mirroring,
  onChange,
  point,
  onPointChange,
}: {
  mirroring: PenMirroring;
  onChange: (mirroring: PenMirroring) => void;
  point: { x: number; y: number };
  onPointChange: (point: { x: number; y: number }) => void;
}) {
  const t = useT();
  const options = [
    {
      value: "none",
      label: t("editPanel.labels.noMirroring"),
      Icon: IconVectorSpline,
    },
    {
      value: "angle",
      label: t("editPanel.labels.mirrorAngle"),
      Icon: IconVectorBezier,
    },
    {
      value: "angleAndLength",
      label: t("editPanel.labels.mirrorAngleAndLength"),
      Icon: IconVectorBezier2,
    },
  ] as const;
  return (
    <div data-vector-vertex-mirroring>
      <PanelSection title={t("editPanel.labels.vector")}>
        <div className="flex flex-col gap-2 px-2 pb-2">
          <InspectorGrid className="items-center">
            <ScrubStyleInput
              label="X"
              ariaLabel="Point X"
              precision={2}
              value={String(point.x)}
              onChange={(x) => onPointChange({ x, y: point.y })}
            />
            <div className="col-span-2 min-w-0">
              <ScrubStyleInput
                label="Y"
                ariaLabel="Point Y"
                precision={2}
                value={String(point.y)}
                onChange={(y) => onPointChange({ x: point.x, y })}
              />
            </div>
          </InspectorGrid>
          <SegmentedControl
            aria-label={t("editPanel.labels.vector")}
            value={mirroring}
            onValueChange={(next) => onChange(next as PenMirroring)}
          >
            {options.map(({ value, label, Icon }) => (
              <SegmentedControlItem
                key={value}
                value={value}
                aria-label={label}
                title={label}
              >
                <Icon aria-hidden />
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
      </PanelSection>
    </div>
  );
}
