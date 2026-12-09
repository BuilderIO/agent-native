import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { ColorSwatch } from "@agent-native/toolkit/ui/base-ui/color-swatch";
import type { EffectPaint } from "@shared/native-effects";
import { useState } from "react";

import type { RenderNestedColorPicker } from "./color-picker-nested";
import { colorSwatchPaint, swatchStyle } from "./color-picker-swatch";
import { readFillField } from "./fill-field-reading";
import {
  nativeEffectPaintFromCss,
  nativeEffectPaintToCss,
  NativeShaderPaintValueError,
} from "./native-shader-paint";
import { useNativeShaderPropertyDraft } from "./native-shader-property-draft";
import { PaintField } from "./PaintField";

export function NativeShaderPaintControls({
  label,
  value,
  maxStops,
  allowedKinds,
  disabled,
  onCommit,
  onPreview,
  renderColorPicker,
}: {
  label: string;
  value: EffectPaint;
  maxStops: number;
  allowedKinds?: EffectPaint["kind"][];
  disabled: boolean;
  onCommit: (value: EffectPaint) => Promise<boolean>;
  onPreview?: (value: EffectPaint) => void;
  renderColorPicker?: RenderNestedColorPicker;
}) {
  const t = useT();
  const { draft, preview, commit, cancel } = useNativeShaderPropertyDraft(
    value,
    onCommit,
    onPreview,
  );
  const [pickerAnchor, setPickerAnchor] = useState<HTMLElement | null>(null);
  const css = nativeEffectPaintToCss(draft);
  const parseAllowedPaint = (nextCss: string) => {
    const next = nativeEffectPaintFromCss(nextCss, draft, maxStops);
    if (allowedKinds && !allowedKinds.includes(next.kind))
      throw new NativeShaderPaintValueError("native-paint-unsupported-kind");
    return next;
  };
  return (
    <>
      <PaintField
        reading={readFillField({
          paint: draft.kind === "solid" ? "solid" : "gradient",
          value: css,
          ...(draft.kind === "solid"
            ? {}
            : { paintName: t(`editPanel.colorPicker.${draft.kind}`) }),
        })}
        swatch={
          <ColorSwatch
            size="sm"
            aria-hidden
            {...colorSwatchPaint(swatchStyle(css))}
          />
        }
        swatchTrigger={({ ariaLabel, children }) => (
          <IconButton
            type="button"
            variant="ghost"
            color="gray"
            size="sm"
            aria-label={ariaLabel}
            disabled={disabled || !renderColorPicker}
            onClick={(event) => setPickerAnchor(event.currentTarget)}
          >
            {children}
          </IconButton>
        )}
        opacity={Math.round(
          (draft.kind === "solid" ? draft.color.alpha : (draft.opacity ?? 1)) *
            100,
        )}
        alpha={1}
        ariaLabel={label}
        hexLabel={label}
        opacityLabel={label}
        mixedLabel=""
        disabled={disabled}
      />
      {pickerAnchor
        ? renderColorPicker?.({
            anchor: pickerAnchor,
            css,
            supportedPaintTypes: allowedKinds ?? [
              "solid",
              "linear",
              "radial",
              "angular",
              "diamond",
            ],
            maxGradientStops: maxStops,
            showReverseStops: false,
            disabled,
            onChange: (nextCss) => {
              preview(parseAllowedPaint(nextCss));
            },
            onCommit: (nextCss) => commit(parseAllowedPaint(nextCss)),
            onClose: () => {
              cancel();
              setPickerAnchor(null);
            },
          })
        : null}
    </>
  );
}
