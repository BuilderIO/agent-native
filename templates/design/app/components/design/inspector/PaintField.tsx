import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import { TokenChip } from "@agent-native/toolkit/ui/base-ui/token-chip";
import type { ReactElement, ReactNode, Ref } from "react";

import { InlinePaintField } from "./color-picker-fields";
import {
  fillFieldEditText,
  parseFillFieldDraft,
  readFillField,
  type FillFieldReading,
} from "./fill-field-reading";

export interface PaintFieldSwatchTriggerProps {
  ariaLabel: string;
  title: string | undefined;
  disabled: boolean;
  children: ReactNode;
}

export interface PaintFieldProps {
  reading: FillFieldReading;
  swatch: ReactNode;
  swatchTrigger: (props: PaintFieldSwatchTriggerProps) => ReactElement;
  opacity: number | null;
  alpha: number;
  ariaLabel: string;
  hexLabel: string;
  opacityLabel: string;
  mixedLabel: string;
  title?: string | undefined;
  disabled?: boolean;
  fieldRef?: Ref<HTMLDivElement>;
  onCommitText?: (css: string) => void;
  onOpacityEdit?: (
    edit: { phase: "preview" | "commit"; value: number } | { phase: "cancel" },
  ) => void;
  onTokenChipClick?: () => void;
  trailing?: ReactNode;
}

function readOnlyText(reading: FillFieldReading, mixedLabel: string): string {
  switch (reading.kind) {
    case "token":
      return reading.name;
    case "mixed":
      return mixedLabel;
    case "paint":
    case "hex":
    case "css":
      return reading.text;
    case "wide":
      return `${reading.prefix} ${reading.text}`;
  }
}

export function PaintField({
  reading,
  swatch,
  swatchTrigger,
  opacity,
  alpha,
  ariaLabel,
  hexLabel,
  opacityLabel,
  mixedLabel,
  title,
  disabled = false,
  fieldRef,
  onCommitText,
  onOpacityEdit,
  onTokenChipClick,
  trailing,
}: PaintFieldProps) {
  const text = fillFieldEditText(reading);
  const trigger = swatchTrigger({
    ariaLabel,
    title,
    disabled,
    children: swatch,
  });
  const tail =
    opacity !== null || trailing ? (
      <InputSlot side="right">
        {opacity !== null ? (
          <div className="w-12">
            <InlinePaintField
              variant="ghost"
              className="text-right"
              ariaLabel={opacityLabel}
              value={String(Math.round(opacity))}
              disabled={disabled || !onOpacityEdit}
              parse={(draft) => {
                const next = Number.parseFloat(draft.replace(/%$/, ""));
                return Number.isFinite(next)
                  ? String(Math.round(Math.min(100, Math.max(0, next))))
                  : null;
              }}
              onCommit={(committed) =>
                onOpacityEdit?.({ phase: "commit", value: Number(committed) })
              }
            >
              <InputSlot side="right" unit>
                {"%"}
              </InputSlot>
            </InlinePaintField>
          </div>
        ) : null}
        {trailing}
      </InputSlot>
    ) : null;

  if (text !== null && onCommitText) {
    return (
      <div ref={fieldRef} className="min-w-0 w-full">
        <InlinePaintField
          variant="surface"
          ariaLabel={hexLabel}
          value={text}
          disabled={disabled}
          uppercase={reading.kind === "hex"}
          {...(reading.kind === "hex" ? { className: "uppercase" } : {})}
          parse={(draft) => parseFillFieldDraft(draft, alpha)}
          display={(css) =>
            fillFieldEditText(readFillField({ paint: "solid", value: css })) ??
            css
          }
          onCommit={onCommitText}
        >
          <InputSlot>{trigger}</InputSlot>
          {tail}
        </InlinePaintField>
      </div>
    );
  }
  return (
    <div ref={fieldRef} className="min-w-0 w-full">
      <Input
        variant="surface"
        readOnly
        aria-label={hexLabel}
        title={title}
        disabled={disabled}
        value={readOnlyText(reading, mixedLabel)}
        data-token-chip={reading.kind === "token" ? "" : undefined}
      >
        <InputSlot>{trigger}</InputSlot>
        {reading.kind === "token" ? (
          <InputSlot
            side="left"
            className={
              onTokenChipClick
                ? "property-token-chip cursor-pointer"
                : "property-token-chip"
            }
            aria-hidden
            onClick={onTokenChipClick}
          >
            <TokenChip>{reading.name}</TokenChip>
          </InputSlot>
        ) : null}
        {tail}
      </Input>
    </div>
  );
}

export interface PaintFieldFace {
  reading: FillFieldReading;
  swatch: ReactNode;
  opacity: number | null;
  title?: string | undefined;
  ariaLabel?: string;
  trailing?: ReactNode;
  onOpacityEdit?: PaintFieldProps["onOpacityEdit"];
}
