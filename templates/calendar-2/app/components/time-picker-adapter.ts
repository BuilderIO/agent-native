import type { ComponentType, Ref } from "react";

export type ReferenceTimePickerMode = "clock" | "text";

export interface ReferenceTimePickerProps {
  mode: ReferenceTimePickerMode;
  minuteOfDay: number;
  dialogRef: Ref<HTMLDivElement>;
  onModeChange: (mode: ReferenceTimePickerMode) => void;
  onConfirm: (minuteOfDay: number) => void;
  onCancel: () => void;
  onBlurOutside: (next: EventTarget | null) => void;
}

export type ReferenceTimePickerComponent =
  ComponentType<ReferenceTimePickerProps>;

export const loadReferenceTimePicker:
  | (() => Promise<{ default: ReferenceTimePickerComponent }>)
  | null = null;
