import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  InspectorGrid,
  InspectorSelectPopup,
} from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Popover,
  PopoverPopup,
  PopoverTitle,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { Slider } from "@agent-native/toolkit/ui/base-ui/slider";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { EyeClosedIcon, EyeOpenIcon } from "@radix-ui/react-icons";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { ScrubInput } from "../inspector";
import { useInspectorEdgeAnchor } from "../inspector/inspector-edge-anchor";
import type { ElementInfo } from "../types";
import { commitStylePatch } from "./field-primitives";
import {
  exposureFilterUrl,
  exposureFromFilter,
  withoutExposureFilter,
} from "./image-exposure-filter";
import { SectionIconButton } from "./inspector-controls";
import type {
  StyleChangeHandler,
  StylesChangeHandler,
} from "./style-change-types";

export type ImageScaleMode = "fill" | "fit" | "crop";

export const IMAGE_SCALE_MARKER = "--an-image-scale";

export function imageScaleModePatch(
  mode: ImageScaleMode,
): Record<string, string> {
  return {
    objectFit: mode === "fit" ? "contain" : "cover",
    [IMAGE_SCALE_MARKER]: mode === "crop" ? "crop" : "none",
  };
}

export function imageScaleModeFromStyles(
  styles: Record<string, string>,
): ImageScaleMode {
  if (styles.objectFit === "contain") return "fit";
  if (styles[IMAGE_SCALE_MARKER]?.trim() === "crop") return "crop";
  if (styles.objectFit === "cover") return "fill";
  return "fill";
}

export interface ImageAdjustments {
  opacity: number;
  exposure: number;
  contrast: number;
  saturation: number;
}

const ADJUSTMENT_STOPS: Record<
  "contrast" | "saturation",
  { fn: string; stops: Array<[number, number]> }
> = {
  contrast: {
    fn: "contrast",
    stops: [
      [-100, 0.82],
      [-50, 0.92],
      [0, 1],
      [50, 1.06],
      [100, 1.1],
    ],
  },
  saturation: {
    fn: "saturate",
    stops: [
      [-100, 0],
      [-50, 0.35],
      [0, 1],
      [50, 1.15],
      [100, 2.5],
    ],
  },
};

function interpolate(
  stops: Array<[number, number]>,
  x: number,
  from: 0 | 1,
): number {
  const to = from === 0 ? 1 : 0;
  for (let index = 1; index < stops.length; index++) {
    const a = stops[index - 1]!;
    const b = stops[index]!;
    if (x <= b[from] || index === stops.length - 1) {
      const ratio = (x - a[from]) / (b[from] - a[from]);
      const clamped = Math.min(1, Math.max(0, ratio));
      return a[to] + (b[to] - a[to]) * clamped;
    }
  }
  return x;
}

const round = (value: number, places: number) =>
  Math.round(value * 10 ** places) / 10 ** places;

export function imageAdjustmentsFromFilter(
  filter: string | undefined,
): ImageAdjustments {
  const read = (key: keyof typeof ADJUSTMENT_STOPS) => {
    const { fn, stops } = ADJUSTMENT_STOPS[key];
    const match = filter?.match(new RegExp(`${fn}\\(\\s*([\\d.]+)(%?)\\s*\\)`));
    if (!match) return 0;
    const amount = Number(match[1]) / (match[2] ? 100 : 1);
    return Math.round(interpolate(stops, amount, 1));
  };
  const opacity = filter?.match(/\bopacity\(\s*([\d.]+)(%?)\s*\)/);
  return {
    opacity: opacity
      ? Math.round(Number(opacity[1]) * (opacity[2] ? 1 : 100))
      : 100,
    exposure: exposureFromFilter(filter),
    contrast: read("contrast"),
    saturation: read("saturation"),
  };
}

export function imageAdjustmentFilter(
  filter: string | undefined,
  adjustments: ImageAdjustments,
): string {
  const current = imageAdjustmentsFromFilter(filter);
  const changed = (key: keyof ImageAdjustments) =>
    adjustments[key] !== current[key];
  const curveKeys = (
    Object.keys(ADJUSTMENT_STOPS) as Array<keyof typeof ADJUSTMENT_STOPS>
  ).filter(changed);
  const rewritten: string[] = curveKeys.map((key) => ADJUSTMENT_STOPS[key].fn);
  if (changed("opacity")) rewritten.push("opacity");
  let kept = filter && filter !== "none" ? filter : "";
  if (changed("exposure")) kept = withoutExposureFilter(kept);
  if (rewritten.length) {
    kept = kept.replace(
      new RegExp(`\\b(?:${rewritten.join("|")})\\([^)]*\\)`, "g"),
      " ",
    );
  }
  kept = kept.replace(/\s+/g, " ").trim();
  const curves = curveKeys
    .filter((key) => adjustments[key] !== 0)
    .map((key) => {
      const { fn, stops } = ADJUSTMENT_STOPS[key];
      return `${fn}(${round(interpolate(stops, adjustments[key], 0), 3)})`;
    });
  const exposure =
    changed("exposure") && adjustments.exposure
      ? exposureFilterUrl(adjustments.exposure)
      : "";
  const opacity =
    changed("opacity") && adjustments.opacity < 100
      ? `opacity(${adjustments.opacity / 100})`
      : "";
  return (
    [kept, exposure, ...curves, opacity].filter(Boolean).join(" ") || "none"
  );
}

function AdjustmentSlider({
  label,
  value,
  onChange,
  onCommit,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  onCommit: (value: number) => void;
}) {
  return (
    <InspectorGrid className="items-center">
      <div className="min-w-0">
        <Text color="gray" className="truncate">
          {label}
        </Text>
      </div>
      <div className="col-span-2 flex min-w-0 items-center">
        <Slider
          thumbLabel={label}
          value={value}
          min={-100}
          max={100}
          step={1}
          onValueChange={(next) => onChange(next)}
          onValueCommitted={(next) => onCommit(next)}
          className="w-full"
        />
      </div>
    </InspectorGrid>
  );
}

export function ImageElementFill({
  element,
  onStyleChange,
  onStylesChange,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
}) {
  const edge = useInspectorEdgeAnchor();
  const t = useT();
  const styles = element.computedStyles;
  const mode = imageScaleModeFromStyles(styles);
  const filter = styles.filter;
  const [adjustments, setAdjustments] = useState(() =>
    imageAdjustmentsFromFilter(filter),
  );
  useEffect(() => setAdjustments(imageAdjustmentsFromFilter(filter)), [filter]);
  const labels: Record<ImageScaleMode, string> = {
    fill: t("editPanel.labels.imageScaleFill"),
    fit: t("editPanel.labels.imageScaleFit"),
    crop: t("editPanel.labels.imageScaleCrop"),
  };
  const adjust = (
    key: keyof ImageAdjustments,
    value: number,
    phase: "preview" | "commit",
  ) => {
    const next = { ...adjustments, [key]: value };
    setAdjustments(next);
    onStyleChange("filter", imageAdjustmentFilter(filter, next), { phase });
  };
  const hidden = adjustments.opacity === 0;
  const opacityBeforeHideRef = useRef(100);
  const toggleHidden = () => {
    if (!hidden) opacityBeforeHideRef.current = adjustments.opacity;
    adjust("opacity", hidden ? opacityBeforeHideRef.current : 0, "commit");
  };
  const thumbnail = element.imageSource ? (
    <img
      src={element.imageSource}
      alt=""
      className="size-4 shrink-0 rounded-[3px] border border-line-subtle object-cover"
    />
  ) : (
    <span className="size-4 shrink-0 rounded-[3px] border border-line-subtle" />
  );
  const sliders: Array<[Exclude<keyof ImageAdjustments, "opacity">, string]> = [
    ["exposure", t("editPanel.labels.imageExposure")],
    ["contrast", t("editPanel.labels.imageContrast")],
    ["saturation", t("editPanel.labels.imageSaturation")],
  ];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_var(--control-height-3)_var(--control-height-3)] items-center gap-1">
      <div className="col-span-1 flex min-w-0 items-center gap-1">
        <Popover>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="surface"
                color="gray"
                aria-label={t("editPanel.labels.imageAdjustments")}
                className="min-w-0 flex-1 justify-start"
              />
            }
          >
            {thumbnail}
            <span className="min-w-0 flex-1 truncate">
              {t("editPanel.labels.image")}
            </span>
          </PopoverTrigger>
          <div className="w-12 shrink-0">
            <ScrubInput
              label={t("editPanel.labels.opacity")}
              icon={null}
              value={adjustments.opacity}
              min={0}
              max={100}
              step={1}
              precision={0}
              unit="%"
              onChange={(value, meta) =>
                adjust(
                  "opacity",
                  value,
                  meta.phase === "preview" ? "preview" : "commit",
                )
              }
            />
          </div>
          <PopoverPopup
            id={edge.id}
            anchor={edge.anchor}
            side="left"
            align="start"
            sideOffset={0}
            data-design-chrome-region="right-panel"
          >
            <PopoverTitle>{t("editPanel.labels.image")}</PopoverTitle>
            <div className="w-63 flex flex-col gap-2">
              <Select
                aria-label={t("editPanel.labels.imageScaleMode")}
                value={mode}
                items={(Object.keys(labels) as ImageScaleMode[]).map((key) => ({
                  value: key,
                  label: labels[key],
                }))}
                onValueChange={(next) => {
                  if (next === null) return;
                  commitStylePatch(
                    imageScaleModePatch(next as ImageScaleMode),
                    onStyleChange,
                    onStylesChange,
                  );
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <InspectorSelectPopup>
                  {(Object.keys(labels) as ImageScaleMode[]).map((key) => (
                    <SelectItem key={key} value={key}>
                      {labels[key]}
                    </SelectItem>
                  ))}
                </InspectorSelectPopup>
              </Select>
              {element.imageSource ? (
                <img
                  src={element.imageSource}
                  alt=""
                  className={cn(
                    "h-30 w-full rounded-md border border-line-subtle",
                    mode === "fit" ? "object-contain" : "object-cover",
                  )}
                  style={{
                    filter: filter && filter !== "none" ? filter : undefined,
                  }}
                />
              ) : null}
              {sliders.map(([key, label]) => (
                <AdjustmentSlider
                  key={key}
                  label={label}
                  value={adjustments[key]}
                  onChange={(value) => adjust(key, value, "preview")}
                  onCommit={(value) => adjust(key, value, "commit")}
                />
              ))}
            </div>
          </PopoverPopup>
        </Popover>
      </div>
      <SectionIconButton
        label={
          hidden
            ? t("editPanel.labels.showLayer")
            : t("editPanel.labels.hideLayer")
        }
        onClick={toggleHidden}
        activateOnPointerDown
      >
        {hidden ? (
          <EyeClosedIcon className="size-3.5" />
        ) : (
          <EyeOpenIcon className="size-3.5" />
        )}
      </SectionIconButton>
    </div>
  );
}
