import { useT } from "@agent-native/core/client/i18n";
import { AlignmentPicker } from "@agent-native/toolkit/ui/base-ui/alignment-picker";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { InspectorGrid } from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { ChevronDownIcon, Cross2Icon, SizeIcon } from "@radix-ui/react-icons";
import { useState } from "react";

import type { ElementInfo } from "../types";
import { ScrubStyleInput } from "./field-primitives";
import { SectionIconButton } from "./inspector-controls";
import { PanelSection } from "./panel-primitives";

export type ScaleAnchorOffset = 0 | 0.5 | 1;

export interface ScaleAnchor {
  x: ScaleAnchorOffset;
  y: ScaleAnchorOffset;
}

export interface ScaleToolControls {
  onScale: (factor: number, anchor: ScaleAnchor) => void;
  onExit: () => void;
}

const SCALE_PRESETS = [0.25, 0.5, 0.75, 1, 2, 3, 4, 5, 10];

const ANCHORS: Array<{
  x: ScaleAnchorOffset;
  y: ScaleAnchorOffset;
  labelKey: string;
}> = [
  { x: 0, y: 0, labelKey: "topLeft" },
  { x: 0.5, y: 0, labelKey: "topCenter" },
  { x: 1, y: 0, labelKey: "topRight" },
  { x: 0, y: 0.5, labelKey: "middleLeft" },
  { x: 0.5, y: 0.5, labelKey: "center" },
  { x: 1, y: 0.5, labelKey: "middleRight" },
  { x: 0, y: 1, labelKey: "bottomLeft" },
  { x: 0.5, y: 1, labelKey: "bottomCenter" },
  { x: 1, y: 1, labelKey: "bottomRight" },
];

const ANCHOR_POSITIONS = { 0: "start", 0.5: "center", 1: "end" } as const;

function anchorOffset(position: string): ScaleAnchorOffset | undefined {
  return position === "start"
    ? 0
    : position === "center"
      ? 0.5
      : position === "end"
        ? 1
        : undefined;
}

function roundFactor(value: number): number {
  return Math.round(value * 100) / 100;
}

export function ScaleProperties({
  element,
  controls,
}: {
  element: ElementInfo;
  controls: ScaleToolControls;
}) {
  const t = useT();
  const width = Number.parseFloat(element.computedStyles.width ?? "") || 0;
  const height = Number.parseFloat(element.computedStyles.height ?? "") || 0;
  const [baseWidth] = useState(width);
  const [anchor, setAnchor] = useState<ScaleAnchor>({ x: 0.5, y: 0.5 });
  const factor = baseWidth > 0 ? width / baseWidth : 1;
  const factorLabel = t("editPanel.scale.factor");

  const scaleTo = (targetFactor: number) => {
    if (!(targetFactor > 0) || !(factor > 0)) return;
    const relative = targetFactor / factor;
    if (Math.abs(relative - 1) < 1e-6) return;
    controls.onScale(relative, anchor);
  };

  return (
    <div
      data-design-scale-section
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        controls.onExit();
      }}
    >
      <PanelSection
        title={t("editPanel.scale.title")}
        actions={
          <SectionIconButton
            label={t("editPanel.scale.exit")}
            onClick={controls.onExit}
          >
            <Cross2Icon className="size-3.5" />
          </SectionIconButton>
        }
      >
        <InspectorGrid className="items-center">
          <div className="min-w-0">
            <ScrubStyleInput
              label="W"
              ariaLabel={t("editPanel.labels.width")}
              value={String(roundFactor(width))}
              unit=""
              min={1}
              precision={0}
              onChange={(value, meta) => {
                if (meta?.phase === "commit") scaleTo(value / baseWidth);
              }}
            />
          </div>
          <div className="col-span-2 min-w-0">
            <ScrubStyleInput
              label="H"
              ariaLabel={t("editPanel.labels.height")}
              value={String(roundFactor(height))}
              unit=""
              min={1}
              precision={0}
              onChange={(value, meta) => {
                if (meta?.phase === "commit" && height > 0) {
                  scaleTo((value / height) * factor);
                }
              }}
            />
          </div>
        </InspectorGrid>
        <InspectorGrid className="items-start">
          <div className="flex min-w-0 items-center gap-0.5">
            <div className="min-w-0 flex-1">
              <ScrubStyleInput
                label={factorLabel}
                hideIcon={false}
                icon={SizeIcon}
                ariaLabel={factorLabel}
                value={String(roundFactor(factor))}
                unit="x"
                min={0.01}
                step={0.1}
                precision={2}
                onChange={(value, meta) => {
                  if (meta?.phase !== "commit") return;
                  scaleTo(value);
                  if (meta.source === "commit") controls.onExit();
                }}
              />
            </div>
            <Menu>
              <MenuTrigger
                render={
                  <IconButton
                    type="button"
                    variant="ghost"
                    aria-label={t("editPanel.scale.presets")}
                    className="shrink-0"
                    color="gray"
                  />
                }
              >
                <ChevronDownIcon aria-hidden />
              </MenuTrigger>
              <MenuPopup size="sm" align="end">
                {SCALE_PRESETS.map((preset) => (
                  <MenuItem
                    key={preset}
                    onClick={() => {
                      scaleTo(preset);
                      controls.onExit();
                    }}
                  >
                    {`${preset}x`}
                  </MenuItem>
                ))}
              </MenuPopup>
            </Menu>
          </div>
          <div className="col-span-2 min-w-0">
            <AlignmentPicker
              aria-label={t("editPanel.scale.anchor")}
              value={{
                justify: ANCHOR_POSITIONS[anchor.x],
                align: ANCHOR_POSITIONS[anchor.y],
              }}
              onValueChange={(next) => {
                const x = anchorOffset(next.justify);
                const y = anchorOffset(next.align);
                if (x !== undefined && y !== undefined) setAnchor({ x, y });
              }}
              getCellLabel={({ row, column }) =>
                t(
                  `editPanel.scale.${
                    ANCHORS.find(
                      (option) =>
                        ANCHOR_POSITIONS[option.x] === (column ?? "center") &&
                        ANCHOR_POSITIONS[option.y] === (row ?? "center"),
                    )?.labelKey ?? "center"
                  }`,
                )
              }
            />
          </div>
        </InspectorGrid>
      </PanelSection>
    </div>
  );
}
