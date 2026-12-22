import {
  ConstraintControls,
  ConstraintPreview,
  type ConstraintEdit,
} from "@agent-native/toolkit/ui/base-ui/constraint-controls";

export type HorizontalConstraint =
  | "left"
  | "right"
  | "left-right"
  | "center"
  | "scale"
  | "mixed";
export type VerticalConstraint =
  | "top"
  | "bottom"
  | "top-bottom"
  | "center"
  | "scale"
  | "mixed";

export interface ConstraintsValue {
  horizontal: HorizontalConstraint;
  vertical: VerticalConstraint;
}

export interface ConstraintsWidgetLabels {
  title: string;
  horizontal: string;
  vertical: string;
  left: string;
  right: string;
  leftRight: string;
  top: string;
  bottom: string;
  topBottom: string;
  center: string;
  scale: string;
  mixed: string;
}

export interface ConstraintsWidgetProps {
  value: ConstraintsValue;
  onChange: (value: ConstraintsValue) => void;
  labels?: Partial<ConstraintsWidgetLabels>;
  disabled?: boolean;
  className?: string;
}

export interface ConstraintsPreviewProps {
  value: ConstraintsValue;
  size?: number;
  className?: string;
}

const DEFAULT_LABELS: ConstraintsWidgetLabels = {
  title: "Constraints", // i18n-ignore fallback component label
  horizontal: "Horizontal", // i18n-ignore fallback component label
  vertical: "Vertical", // i18n-ignore fallback component label
  left: "Left", // i18n-ignore fallback component label
  right: "Right", // i18n-ignore fallback component label
  leftRight: "Left and right", // i18n-ignore fallback component label
  top: "Top", // i18n-ignore fallback component label
  bottom: "Bottom", // i18n-ignore fallback component label
  topBottom: "Top and bottom", // i18n-ignore fallback component label
  center: "Center", // i18n-ignore fallback component label
  scale: "Scale", // i18n-ignore fallback component label
  mixed: "Mixed", // i18n-ignore fallback component label
};

export function ConstraintsPreview({
  value,
  size,
  className,
}: ConstraintsPreviewProps) {
  return (
    <ConstraintPreview
      value={value}
      className={className}
      style={size === undefined ? undefined : { width: size, height: size }}
    />
  );
}

export function ConstraintsWidget({
  value,
  onChange,
  labels,
  disabled = false,
  className,
}: ConstraintsWidgetProps) {
  const copy = { ...DEFAULT_LABELS, ...labels };

  return (
    <ConstraintControls
      value={value}
      disabled={disabled}
      {...(className !== undefined ? { className } : {})}
      labels={{
        title: copy.title,
        horizontal: copy.horizontal,
        vertical: copy.vertical,
        left: copy.left,
        right: copy.right,
        top: copy.top,
        bottom: copy.bottom,
        "left-right": copy.leftRight,
        "top-bottom": copy.topBottom,
        center: copy.center,
        scale: copy.scale,
        mixed: copy.mixed,
      }}
      onChange={(edit: ConstraintEdit) => onChange({ ...value, ...edit })}
    />
  );
}
