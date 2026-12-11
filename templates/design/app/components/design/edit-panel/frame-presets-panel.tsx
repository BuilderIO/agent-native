import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@agent-native/toolkit/ui/base-ui/collapsible";
import { Heading } from "@agent-native/toolkit/ui/base-ui/heading";
import {
  Inspector,
  InspectorHeader,
} from "@agent-native/toolkit/ui/base-ui/inspector";
import { ChevronDownIcon, ChevronRightIcon } from "@radix-ui/react-icons";
import { useState } from "react";

import {
  FRAME_SIZE_PRESET_CATEGORIES,
  type FrameSizePreset,
  type FrameSizePresetCategoryKey,
} from "../inspector";
import { FRAME_PRESET_CATEGORY_ICONS } from "./frame-preset-icons";

function FramePresetCategoryGroup({
  title,
  Icon,
  presets,
  onPick,
}: {
  title: string;
  Icon: (typeof FRAME_PRESET_CATEGORY_ICONS)[FrameSizePresetCategoryKey];
  presets: FrameSizePreset[];
  onPick: (preset: FrameSizePreset) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger
        render={
          <Button
            variant="ghost"
            color="gray"
            className="w-full min-w-0 justify-start"
          />
        }
      >
        {open ? (
          <ChevronDownIcon />
        ) : (
          <ChevronRightIcon className="rtl:-scale-x-100" />
        )}
        <Icon />
        <span className="min-w-0 truncate">{title}</span>
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div className="flex flex-col ps-12">
          {presets.map((preset) => (
            <Button
              key={preset.name}
              type="button"
              variant="ghost"
              color="gray"
              className="w-full min-w-0 justify-between"
              onClick={() => onPick(preset)}
            >
              <span className="min-w-0 flex-1 truncate text-start">
                {preset.name}
              </span>
              <span className="shrink-0 tabular-nums text-fg-muted">
                {preset.width}
                {"×"}
                {preset.height}
              </span>
            </Button>
          ))}
        </div>
      </CollapsiblePanel>
    </Collapsible>
  );
}

export const FRAME_PRESET_CATEGORY_LABEL_KEYS: Record<
  FrameSizePresetCategoryKey,
  string
> = {
  phone: "editPanel.framePresets.categories.phone",
  tablet: "editPanel.framePresets.categories.tablet",
  desktop: "editPanel.framePresets.categories.desktop",
  presentation: "editPanel.framePresets.categories.presentation",
  watch: "editPanel.framePresets.categories.watch",
  paper: "editPanel.framePresets.categories.paper",
  socialMedia: "editPanel.framePresets.categories.socialMedia",
  adUnit: "editPanel.framePresets.categories.adUnit",
};

export function FramePresetsPanel({
  onPick,
}: {
  onPick: (preset: FrameSizePreset) => void;
}) {
  const t = useT();

  return (
    <Inspector
      aria-label={t("editPanel.framePresets.title")}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
    >
      <InspectorHeader>
        <Heading as="h3" textStyle="label" truncate>
          {t("editPanel.framePresets.title")}
        </Heading>
      </InspectorHeader>
      <div className="flex flex-col gap-0.5 p-2">
        {FRAME_SIZE_PRESET_CATEGORIES.map((category) => (
          <FramePresetCategoryGroup
            key={category.key}
            title={t(FRAME_PRESET_CATEGORY_LABEL_KEYS[category.key])}
            Icon={FRAME_PRESET_CATEGORY_ICONS[category.key]}
            presets={category.presets}
            onPick={onPick}
          />
        ))}
      </div>
    </Inspector>
  );
}
