import {
  AlignmentPicker,
  type AlignmentCellPosition,
  type AlignmentValue,
} from "@agent-native/toolkit/ui/base-ui/alignment-picker";

export type AlignmentHorizontal = "left" | "center" | "right";
export type AlignmentVertical = "top" | "middle" | "bottom";
export type DistributionAxis = "horizontal" | "vertical";
export type FlowDirection = "horizontal" | "vertical";

export interface AlignmentMatrixValue {
  horizontal: AlignmentHorizontal;
  vertical: AlignmentVertical;
}

export interface AlignmentMatrixLabels {
  title: string;
  alignTopLeft: string;
  alignTopCenter: string;
  alignTopRight: string;
  alignMiddleLeft: string;
  alignCenter: string;
  alignMiddleRight: string;
  alignBottomLeft: string;
  alignBottomCenter: string;
  alignBottomRight: string;
}

export interface AlignmentMatrixProps {
  value: AlignmentMatrixValue;
  mixed?: boolean;
  onChange: (value: AlignmentMatrixValue) => void;
  labels?: Partial<AlignmentMatrixLabels>;
  disabled?: boolean;
  className?: string;
  direction?: FlowDirection;
}

const DEFAULT_LABELS: AlignmentMatrixLabels = {
  title: "Align", // i18n-ignore fallback component label
  alignTopLeft: "Align top left", // i18n-ignore fallback component label
  alignTopCenter: "Align top center", // i18n-ignore fallback component label
  alignTopRight: "Align top right", // i18n-ignore fallback component label
  alignMiddleLeft: "Align middle left", // i18n-ignore fallback component label
  alignCenter: "Align center", // i18n-ignore fallback component label
  alignMiddleRight: "Align middle right", // i18n-ignore fallback component label
  alignBottomLeft: "Align bottom left", // i18n-ignore fallback component label
  alignBottomCenter: "Align bottom center", // i18n-ignore fallback component label
  alignBottomRight: "Align bottom right", // i18n-ignore fallback component label
};

const POSITION_BY_HORIZONTAL = {
  left: "start",
  center: "center",
  right: "end",
} as const;
const POSITION_BY_VERTICAL = {
  top: "start",
  middle: "center",
  bottom: "end",
} as const;
const HORIZONTAL_BY_POSITION = {
  start: "left",
  center: "center",
  end: "right",
} as const;
const VERTICAL_BY_POSITION = {
  start: "top",
  center: "middle",
  end: "bottom",
} as const;

export function toPickerAlignment(
  value: AlignmentMatrixValue,
  direction: FlowDirection,
): AlignmentValue {
  const horizontal = POSITION_BY_HORIZONTAL[value.horizontal];
  const vertical = POSITION_BY_VERTICAL[value.vertical];
  return direction === "horizontal"
    ? { justify: horizontal, align: vertical }
    : { justify: vertical, align: horizontal };
}

export function fromPickerAlignment(
  value: AlignmentValue,
  direction: FlowDirection,
): AlignmentMatrixValue {
  const main = value.justify === "space-between" ? "center" : value.justify;
  const cross =
    value.align === "stretch"
      ? "center"
      : value.align === "baseline"
        ? "start"
        : value.align;
  return direction === "horizontal"
    ? {
        horizontal: HORIZONTAL_BY_POSITION[main],
        vertical: VERTICAL_BY_POSITION[cross],
      }
    : {
        horizontal: HORIZONTAL_BY_POSITION[cross],
        vertical: VERTICAL_BY_POSITION[main],
      };
}

export function alignmentCellLabel(
  { row, column }: AlignmentCellPosition,
  copy: AlignmentMatrixLabels,
): string {
  const key = `${row ?? "center"}-${column ?? "center"}`;
  const labels: Record<string, string> = {
    "start-start": copy.alignTopLeft,
    "start-center": copy.alignTopCenter,
    "start-end": copy.alignTopRight,
    "center-start": copy.alignMiddleLeft,
    "center-center": copy.alignCenter,
    "center-end": copy.alignMiddleRight,
    "end-start": copy.alignBottomLeft,
    "end-center": copy.alignBottomCenter,
    "end-end": copy.alignBottomRight,
  };
  return labels[key] ?? copy.alignCenter;
}

export function AlignmentMatrix({
  value,
  mixed = false,
  onChange,
  labels,
  disabled = false,
  className,
  direction = "horizontal",
}: AlignmentMatrixProps) {
  const copy = { ...DEFAULT_LABELS, ...labels };

  return (
    <AlignmentPicker
      className={className}
      aria-label={copy.title}
      disabled={disabled}
      direction={direction === "horizontal" ? "row" : "column"}
      getCellLabel={(position) => alignmentCellLabel(position, copy)}
      mixed={mixed}
      value={toPickerAlignment(value, direction)}
      onValueChange={(next) => onChange(fromPickerAlignment(next, direction))}
    />
  );
}
