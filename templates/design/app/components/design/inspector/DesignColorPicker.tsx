import { useT } from "@agent-native/core/client/i18n";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import type { ColorFormat } from "@agent-native/toolkit/ui/base-ui/color-model";
import {
  ColorPicker,
  type ColorPickerArea,
} from "@agent-native/toolkit/ui/base-ui/color-picker";
import {
  formatForValue,
  oklchOf,
  readPickerColor,
  rewriteAlpha,
  writeColor,
} from "@agent-native/toolkit/ui/base-ui/color-picker-model";
import { OKLCH_ACHROMATIC_CHROMA } from "@agent-native/toolkit/ui/base-ui/color-spaces";
import { ColorSwatch } from "@agent-native/toolkit/ui/base-ui/color-swatch";
import { GradientPane } from "@agent-native/toolkit/ui/base-ui/gradient-pane";
import {
  PAINT_TYPE_LABELS,
  PaintPickerPopup,
  type PaintPickerTab,
} from "@agent-native/toolkit/ui/base-ui/paint-picker";
import {
  PaintIconGradient,
  PaintIconImage,
  PaintIconShader,
  PaintIconSolid,
} from "@agent-native/toolkit/ui/base-ui/paint-picker-icons";
import {
  Popover,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  alphaToOpacity,
  isWideGamutNotation,
  normalizeCssColor,
  parseCssColor,
  parseCssColorExtended,
  rgbaToCss,
  opacityToAlpha,
  withColorOpacity,
  type RgbaColor,
} from "@shared/color-utils";
import {
  contrastTargets,
  fixContrast,
  rgbToHex,
  textContrastRatio,
  type ContrastFix,
} from "@shared/wcag-contrast";
import {
  isValidElement,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

import type { StyleChangeMeta } from "../edit-panel/style-change-types";
import {
  BLEND_MODE_GROUPS,
  BLEND_MODE_OPTIONS,
} from "../edit-panel/style-options";
import type { ShaderEditorContext } from "../shader-source-coordination";
import {
  ContrastBar,
  ContrastOverlay,
  useTextBackground,
  type DesignColorContrast,
} from "./color-picker-contrast";
import {
  computeContrastMap,
  readContrast,
} from "./color-picker-contrast-model";
import { ColorLibraries } from "./color-picker-libraries";
import type {
  NestedColorRequest,
  RenderNestedColorPicker,
} from "./color-picker-nested";
import {
  looksLikeImageOrGradient,
  toCssColor,
  colorSwatchPaint,
  triggerSwatchStyle,
} from "./color-picker-swatch";
import {
  findToken,
  parseVarReference,
  resolveVarColor,
  tokenVarCss,
  type DesignColorToken,
  type DesignColorTokens,
} from "./color-picker-tokens";
import type { DesignColorMode } from "./color-picker-utils";
import {
  fillPaintName,
  readFillField,
  showsOpacity,
} from "./fill-field-reading";
import {
  defaultGradient,
  gradientToCss,
  parseGradientCss,
  type GradientKind,
  type GradientValue,
} from "./gradient-css";
import { useGradientPaneLabels } from "./gradient-pane-labels";
import {
  ImageFillControls,
  imageFillToCss,
  parseImageFillCss,
  type ImageFillValue,
} from "./ImageFillControls";
import { inspectorEdgeAnchor } from "./inspector-edge-anchor";
import {
  NativeShaderPanel,
  persistNativeShaderEdit,
  selectedNativeInstances,
} from "./NativeShaderPanel";
import { PaintField, type PaintFieldFace } from "./PaintField";
import { tokenFieldName } from "./token-field-options";

export {
  expandHexShorthand,
  hasHexAlpha,
  hsvToRgba,
  parseNumericDraft,
  rgbaToHsv,
  type DesignColorMode,
} from "./color-picker-utils";
export type DesignGradientType = "linear" | "radial" | "angular" | "diamond";
export type DesignFillType = "solid" | "gradient" | "image";
export type DesignPaintType =
  | "solid"
  | "linear"
  | "radial"
  | "angular"
  | "diamond"
  | "image"
  | "shader"
  | "none";

export interface DesignFillRow {
  id: string;
  label: string;
  value: string;
  type: DesignFillType;
  opacity?: number;
  swatch?: string;
  selected?: boolean;
}

export interface DesignFillRowPatch {
  value?: string;
  opacity?: number;
}

export interface DesignGradientStop {
  id: string;
  color: string;
  position: number;
  opacity?: number;
  label?: string;
}

export interface DesignGradientStopPatch {
  color?: string;
  position?: number;
  opacity?: number;
}

export interface DesignColorPickerLabels {
  trigger: string;
  hex: string;
  rowHex: string;
  rowOpacity: string;
  red: string;
  green: string;
  blue: string;
  hue: string;
  saturation: string;
  saturationBrightness: string;
  lightness: string;
  brightness: string;
  opacity: string;
  blendMode: string;
  fills: string;
  addFill: string;
  removeFill: string;
  gradientType: string;
  gradientStops: string;
  addStop: string;
  removeStop: string;
  stopPosition: string;
  linear: string;
  radial: string;
  angular: string;
  diamond: string;
}

export interface DesignColorPickerProps {
  value: string;
  onChange: (value: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onChangeComplete?: (value: string) => void;
  onChangeCancel?: (value: string) => void;
  onPaintValueChange?: (value: string) => void;
  onImageFillChange?: (value: ImageFillValue, meta?: StyleChangeMeta) => void;
  uploadTargetKey?: string;
  backgroundImage?: string;
  backgroundSize?: string;
  backgroundRepeat?: string;
  backgroundPosition?: string;
  label?: string;
  opacity?: number;
  onOpacityChange?: (opacity: number) => void;
  blendMode?: string;
  onBlendModeChange?: (mode: string) => void;
  showBlendMode?: boolean;
  fillRows?: DesignFillRow[];
  selectedFillId?: string;
  onFillSelect?: (id: string) => void;
  onFillChange?: (id: string, patch: DesignFillRowPatch) => void;
  onAddFill?: () => void;
  onRemoveFill?: (id: string) => void;
  paintType?: DesignPaintType;
  onPaintTypeChange?: (type: DesignPaintType) => boolean | void;
  gradientType?: DesignGradientType;
  onGradientTypeChange?: (type: DesignGradientType) => void;
  gradientStops?: DesignGradientStop[];
  selectedStopId?: string;
  onGradientStopSelect?: (id: string) => void;
  onGradientStopChange?: (id: string, patch: DesignGradientStopPatch) => void;
  onAddGradientStop?: () => void;
  onRemoveGradientStop?: (id: string) => void;
  supportedPaintTypes?: DesignPaintType[];
  shaderContext?: ShaderEditorContext;
  maxGradientStops?: number;
  showReverseStops?: boolean;
  labels?: Partial<DesignColorPickerLabels>;
  allowDesignHistoryHotkeys?: boolean;
  onDesignHistoryHotkey?: () => void;
  disabled?: boolean;
  className?: string;
  face?: PaintFieldFace;
  trigger?: ReactNode;
  /** Which side of the trigger the popover opens on. The inspector is on the right, so it opens left. */
  side?: "left" | "right";
  /**
   * The design's color tokens. They fill the Libraries pane and let a fill
   * written as `var(--token)` show the color it stands for.
   */
  tokens?: DesignColorTokens;
  /**
   * Binds the fill to a token. The `Custom | Libraries` header shows only when
   * this is provided, so a picker for a token's own color leaves it out.
   */
  onPickToken?: (token: DesignColorToken) => void;
  /**
   * The custom property the fill is bound to when `value` is its resolved
   * color. The picker opens on Libraries with that token marked.
   */
  boundToken?: string;
  /** Called while the picker is open, or its value is a `var()`, so the owner can load `tokens`. */
  onRequestTokens?: () => void;
  /**
   * Contrast for a text layer's fill. The paint row gets a Contrast toggle
   * that shows only while the paint is solid.
   */
  contrast?: DesignColorContrast;
  /**
   * Opens beside this element, with no trigger of its own: the second picker a
   * gradient stop or a shader color opens beside the panel.
   */
  anchorElement?: HTMLElement | null;
  /** Escape puts back the color the picker opened with, then closes it. */
  restoreOnEscape?: boolean;
  /**
   * The color as written in the design, when it is not the one `value` holds:
   * `value` is what the browser computed, so an HSL color or a color name only
   * survives here. The Fill field reads it as written.
   */
  authoredValue?: string;
  /**
   * The color goes to something that reads only opaque sRGB, such as a shader
   * uniform: no opacity and no Display P3 or OKLCH, rather than a color the
   * consumer would flatten without saying so.
   */
  opaqueSrgb?: boolean;
}

interface PreviousColor {
  css: string;
  /** The token the fill was bound to, so restoring it binds it again. */
  boundVar: string | undefined;
  /** It was a token that could not be resolved, so there is no color to restore. */
  unresolved: boolean;
}

const UNRESOLVED_TOKEN_COPY = {
  loading: "editPanel.colorPicker.tokenLoading",
  failed: "editPanel.colorPicker.tokensFailed",
  missing: "editPanel.colorPicker.tokenMissing",
  "not-a-color": "editPanel.colorPicker.tokenNotColor",
  cycle: "editPanel.colorPicker.tokenCycle",
} as const;

const FALLBACK_COLOR: RgbaColor = { r: 0, g: 0, b: 0, a: 1 };

/** The nested picker edits one color, so it has no paint row. */
const SOLID_ONLY: DesignPaintType[] = ["solid"];

const DEFAULT_LABELS: DesignColorPickerLabels = {
  trigger: "Open color picker", // i18n-ignore fallback component label
  hex: "Hex", // i18n-ignore fallback component label
  rowHex: "Color", // i18n-ignore fallback component label
  rowOpacity: "Paint opacity", // i18n-ignore fallback component label
  red: "R", // i18n-ignore fallback component label
  green: "G", // i18n-ignore fallback component label
  blue: "B", // i18n-ignore fallback component label
  hue: "H", // i18n-ignore fallback component label
  saturation: "S", // i18n-ignore fallback component label
  saturationBrightness: "Saturation and brightness", // i18n-ignore fallback component label
  lightness: "L", // i18n-ignore fallback component label
  brightness: "B", // i18n-ignore fallback component label
  opacity: "Opacity", // i18n-ignore fallback component label
  blendMode: "Blend", // i18n-ignore fallback component label
  fills: "Fills", // i18n-ignore fallback component label
  addFill: "Add fill", // i18n-ignore fallback component label
  removeFill: "Remove fill", // i18n-ignore fallback component label
  gradientType: "Type", // i18n-ignore fallback component label
  gradientStops: "Gradient stops", // i18n-ignore fallback component label
  addStop: "Add stop", // i18n-ignore fallback component label
  removeStop: "Remove stop", // i18n-ignore fallback component label
  stopPosition: "Position", // i18n-ignore fallback component label
  linear: "Linear", // i18n-ignore fallback component label
  radial: "Radial", // i18n-ignore fallback component label
  angular: "Angular", // i18n-ignore fallback component label
  diamond: "Diamond", // i18n-ignore fallback component label
};

const GRADIENT_KINDS = [
  "linear",
  "radial",
  "angular",
  "diamond",
] as const satisfies readonly DesignPaintType[];
const GRADIENT_TYPES = new Set<DesignPaintType>(GRADIENT_KINDS);

const PAINT_ROW_TYPES: Array<{
  id: string;
  label: string;
  icon: ReactNode;
  types: DesignPaintType[];
}> = [
  {
    id: "solid",
    label: PAINT_TYPE_LABELS.solid,
    icon: <PaintIconSolid />,
    types: ["solid"],
  },
  {
    id: "gradient",
    label: PAINT_TYPE_LABELS.gradient,
    icon: <PaintIconGradient />,
    types: [...GRADIENT_KINDS],
  },
  {
    id: "image",
    label: PAINT_TYPE_LABELS.image,
    icon: <PaintIconImage />,
    types: ["image"],
  },
  {
    id: "shader",
    label: PAINT_TYPE_LABELS.shader,
    icon: <PaintIconShader />,
    types: ["shader"],
  },
];

type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };

export function hasEyeDropperSupport(): boolean {
  return typeof window !== "undefined" && "EyeDropper" in window;
}

export async function beginEyedropperPick(): Promise<string | null> {
  const EyeDropper = (window as unknown as { EyeDropper?: EyeDropperCtor })
    .EyeDropper;
  if (!EyeDropper) return null;
  try {
    const result = await new EyeDropper().open();
    return result.sRGBHex ?? null;
  } catch {
    // Browser cancels (Escape / click-away) reject the promise — treat as a
    // no-op pick rather than an error.
    return null;
  }
}

export function DesignColorPicker({
  value: rawValue,
  onChange,
  open: controlledOpen,
  onOpenChange: onControlledOpenChange,
  onChangeComplete,
  onChangeCancel,
  onPaintValueChange,
  onImageFillChange,
  uploadTargetKey,
  backgroundImage,
  backgroundSize,
  backgroundRepeat,
  backgroundPosition,
  label: _label,
  opacity,
  onOpacityChange,
  blendMode,
  onBlendModeChange,
  showBlendMode = false,
  paintType,
  onPaintTypeChange,
  gradientType,
  onGradientTypeChange,
  supportedPaintTypes,
  shaderContext,
  maxGradientStops,
  showReverseStops,
  labels,
  allowDesignHistoryHotkeys = false,
  onDesignHistoryHotkey,
  disabled = false,
  className,
  face,
  trigger,
  side = "left",
  tokens,
  onPickToken,
  boundToken,
  onRequestTokens,
  contrast,
  anchorElement,
  restoreOnEscape = false,
  authoredValue,
  opaqueSrgb = false,
}: DesignColorPickerProps) {
  const t = useT();
  const copy = { ...DEFAULT_LABELS, ...labels };
  const gradientLabels = useGradientPaneLabels();
  // A fill bound to a token arrives as `var(--token)`, which is no color the
  // editor can read. Everything below works on the color it stands for; a
  // token that cannot be resolved stays unresolved and is never drawn as one.
  const tokenResolution = resolveVarColor(rawValue, tokens);
  const value =
    tokenResolution?.kind === "color" ? tokenResolution.css : rawValue;
  const unresolvedToken =
    tokenResolution?.kind === "unresolved" ? tokenResolution : null;
  const boundVar = parseVarReference(rawValue)?.name ?? boundToken;
  const color = useMemo(
    () => parseCssColorExtended(value) ?? FALLBACK_COLOR,
    [value],
  );

  const effectiveOpacity = opacity ?? alphaToOpacity(color.a);
  const blendModeValue: string = BLEND_MODE_OPTIONS.some(
    (option) => option.value === blendMode,
  )
    ? (blendMode ?? "normal")
    : "normal";
  const parsedImageFill = useMemo(
    () =>
      backgroundImage !== undefined ||
      backgroundSize !== undefined ||
      backgroundRepeat !== undefined ||
      backgroundPosition !== undefined
        ? parseImageFillCss({
            backgroundImage: backgroundImage ?? value,
            backgroundSize,
            backgroundRepeat,
            backgroundPosition,
          })
        : parseImageFillCss(value),
    [
      backgroundImage,
      backgroundPosition,
      backgroundRepeat,
      backgroundSize,
      value,
    ],
  );

  const [outputMode, setOutputMode] = useState<DesignColorMode>("oklch");
  const [mode, setMode] = useState<DesignColorMode>(() =>
    formatForValue(value, "hex"),
  );
  const [pickedTab, setPickedTab] = useState<PaintPickerTab | null>(null);
  const anchorRef = useMemo(
    () => (anchorElement ? { current: anchorElement } : undefined),
    [anchorElement],
  );
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const needsTokens =
    open || parseVarReference(rawValue) !== null || boundToken !== undefined;
  useEffect(() => {
    if (needsTokens) onRequestTokens?.();
  }, [needsTokens, onRequestTokens]);
  useEffect(() => {
    if (!open) setPickedTab(null);
  }, [open]);
  const handleOpenChange = (nextOpen: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(nextOpen);
    onControlledOpenChange?.(nextOpen);
  };
  const fieldAnchorRef = useRef<HTMLDivElement>(null);
  const edgeAnchor = useMemo(
    () =>
      inspectorEdgeAnchor(() => anchorRef?.current ?? fieldAnchorRef.current),
    [anchorRef],
  );
  const popupRef = useRef<HTMLDivElement>(null);
  const closeFromTooltipEscape = () => {
    if (restoreOnEscape) restorePrevious();
    handleOpenChange(false);
  };
  const lastOklchHueRef = useRef<number>(0);

  // The paint type picked while the picker is open, ahead of the fill catching
  // up. It does not outlive the open picker: a fill that changed meanwhile (the
  // agent gave it a shader, an undo) must open on what it is now.
  const [localPaintType, setLocalPaintType] = useState<DesignPaintType | null>(
    null,
  );
  useEffect(() => {
    if (!open) setLocalPaintType(null);
  }, [open]);

  const [localGradient, setLocalGradient] = useState<GradientValue | null>(
    null,
  );
  const [selectedStopId, setSelectedStopId] = useState<string>("");
  const [imageFill, setImageFill] = useState<ImageFillValue>(
    () => parsedImageFill ?? { url: "", fit: "fill" },
  );
  const mountedRef = useRef(true);
  const currentUploadTargetKeyRef = useRef(uploadTargetKey);
  currentUploadTargetKeyRef.current = uploadTargetKey;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const isPaintTypeSupported = (type: DesignPaintType) =>
    (type !== "shader" || shaderContext !== undefined) &&
    (!supportedPaintTypes || supportedPaintTypes.includes(type));

  const rawEffectivePaintType: DesignPaintType =
    localPaintType ?? paintType ?? inferPaintType(value, effectiveOpacity);
  const effectivePaintType: DesignPaintType = isPaintTypeSupported(
    rawEffectivePaintType,
  )
    ? rawEffectivePaintType
    : "solid";

  const parsedGradient = useMemo(
    () => parseGradientCss(value, gradientType ?? "linear"),
    [gradientType, value],
  );
  const fallbackGradient = useMemo(
    () =>
      GRADIENT_TYPES.has(effectivePaintType)
        ? defaultGradient(effectivePaintType as GradientKind, toCssColor(color))
        : null,
    [color, effectivePaintType],
  );
  const activeGradient: GradientValue | null = GRADIENT_TYPES.has(
    effectivePaintType,
  )
    ? (localGradient ?? parsedGradient ?? fallbackGradient)
    : null;

  useEffect(() => {
    if (!parsedImageFill) return;
    setImageFill((current) =>
      current.url === parsedImageFill.url && current.fit === parsedImageFill.fit
        ? current
        : parsedImageFill,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsedImageFill?.url, parsedImageFill?.fit]);

  const lastEmittedValueRef = useRef(value);

  const previewBaseRef = useRef<string | null>(null);

  const notifyChangeComplete = () => {
    previewBaseRef.current = null;
    const last = lastEmittedValueRef.current;
    // `onPaintValueChange` owns gradient and image writes; the callback for a
    // solid color must never be handed their CSS as if it were one.
    if (onPaintValueChange && looksLikeImageOrGradient(last)) return;
    onChangeComplete?.(last);
  };

  const cancelPreview = onChangeCancel
    ? () => {
        const held = previewBaseRef.current ?? lastEmittedValueRef.current;
        const base = normalizeCssColor(held) ?? held;
        previewBaseRef.current = null;
        lastEmittedValueRef.current = base;
        onChangeCancel(base);
      }
    : undefined;

  const emitCssValue = (
    css: string,
    phase: "preview" | "commit" = "preview",
  ) => {
    if (phase === "preview") previewBaseRef.current ??= value;
    else previewBaseRef.current = null;
    lastEmittedValueRef.current = css;
    if (phase === "commit" && onChangeComplete) onChangeComplete(css);
    else onChange(css);
  };

  const emitPaintValue = (
    nextValue: string,
    phase: "preview" | "commit" = "preview",
  ) => {
    if (phase === "preview") previewBaseRef.current ??= value;
    else previewBaseRef.current = null;
    lastEmittedValueRef.current = nextValue;
    if (onPaintValueChange) onPaintValueChange(nextValue);
    else if (phase === "commit" && onChangeComplete)
      onChangeComplete(nextValue);
    else onChange(nextValue);
  };

  const emitGradient = (
    next: GradientValue,
    phase: "preview" | "commit" = "preview",
  ) => {
    setLocalGradient(next);
    if (onGradientTypeChange && next.kind !== gradientType) {
      onGradientTypeChange(next.kind as DesignGradientType);
    }
    emitPaintValue(gradientToCss(next), phase);
  };

  const selectedStop =
    activeGradient?.stops.find((s) => s.id === selectedStopId) ??
    activeGradient?.stops[0];
  const effectiveSelectedStopId = selectedStop?.id ?? "";

  const fieldCss = value;
  const fieldAlpha = opacityToAlpha(effectiveOpacity);
  const fieldRead = readPickerColor(fieldCss);
  const fieldLinear = fieldRead?.linear ?? [0, 0, 0];
  const pickerCss =
    rewriteAlpha(formatForValue(fieldCss, "hex"), fieldCss, fieldAlpha) ??
    fieldCss;
  const oklchHue = oklchOf(
    fieldRead ?? { linear: [0, 0, 0], alpha: 1, wide: null, srgb: color },
    lastOklchHueRef.current,
  );
  useEffect(() => {
    if (oklchHue.c > OKLCH_ACHROMATIC_CHROMA)
      lastOklchHueRef.current = oklchHue.h;
  }, [oklchHue.c, oklchHue.h]);
  const fieldCssRef = useRef(fieldCss);
  fieldCssRef.current = fieldCss;
  // Previous: what the fill was when editing began. Tracks the value while
  const currentAsPrevious: PreviousColor = {
    css: pickerCss,
    boundVar,
    unresolved: unresolvedToken !== null,
  };
  const previousRef = useRef(currentAsPrevious);
  if (!open) previousRef.current = currentAsPrevious;
  const previous = previousRef.current;
  // A picker opens in the notation its color was written in.
  useEffect(() => {
    if (open) {
      setMode((current) => formatForValue(fieldCssRef.current, current));
    }
  }, [open]);
  // The color in the mode's notation: what the mode would write for it.
  const fieldModeCss =
    rewriteAlpha(mode, fieldCss, fieldAlpha, lastOklchHueRef.current) ??
    rgbaToCss(color);

  /** Writes a color in the mode's notation. */
  const emitLinear = (
    linear: [number, number, number],
    phase: "preview" | "commit" = "preview",
  ) =>
    emitCssValue(
      writeColor(mode, linear, fieldAlpha, lastOklchHueRef.current),
      phase,
    );

  /** Puts back what the fill, or the picked stop, was when the picker opened. */
  const restorePrevious = () => {
    if (previous.unresolved) return;
    const token = previous.boundVar
      ? findToken(tokens, previous.boundVar)
      : null;
    if (token && onPickToken) {
      if (boundVar !== token.cssVar) onPickToken(token);
      return;
    }
    if (previous.css === pickerCss && boundVar === previous.boundVar) return;
    emitCssValue(previous.css);
    notifyChangeComplete();
  };

  const pickToken = (token: DesignColorToken) => {
    onPickToken?.(token);
    handleOpenChange(false);
  };

  const handleColorChange = (
    css: string,
    details: { phase: "preview" | "commit"; color: RgbaColor },
  ) => {
    const nextOpacity = alphaToOpacity(details.color.a);
    const opacityChanged = nextOpacity !== effectiveOpacity;
    const colorChanged =
      rgbaToCss({ ...details.color, a: 1 }) !== rgbaToCss({ ...color, a: 1 }) ||
      isWideGamutNotation(css) !== isWideGamutNotation(fieldCss) ||
      (isWideGamutNotation(css) && !opacityChanged);
    if (opacityChanged && onOpacityChange) {
      previewBaseRef.current ??= value;
      lastEmittedValueRef.current = css;
      onOpacityChange(nextOpacity);
      if (!colorChanged) {
        if (details.phase === "commit") notifyChangeComplete();
        return;
      }
    }
    emitCssValue(css, details.phase);
  };

  const emitImageFill = (next: ImageFillValue, meta?: StyleChangeMeta) => {
    if (
      mountedRef.current &&
      currentUploadTargetKeyRef.current === uploadTargetKey
    ) {
      setImageFill(next);
    }
    if (onImageFillChange) {
      onImageFillChange(next, meta);
      return;
    }
    emitPaintValue(imageFillToCss(next));
    notifyChangeComplete();
  };

  const setPaintType = (nextType: DesignPaintType) => {
    if (disabled) return;
    if (!isPaintTypeSupported(nextType)) return;

    const activeNativeFill = selectedNativeInstances(
      shaderContext?.content,
      shaderContext?.nodeId,
      "fill",
      shaderContext?.selector,
    ).instances[0];
    if (
      effectivePaintType === "shader" &&
      nextType !== "shader" &&
      activeNativeFill &&
      shaderContext
    ) {
      void persistNativeShaderEdit(shaderContext, {
        kind: "remove",
        instanceId: activeNativeFill.id,
      })
        .then(() => applyPaintType(nextType))
        .catch((error) => {
          reportWriteFailure(error, {
            label: t("editPanel.shaders.saveFailed"),
          });
        });
      return;
    }
    applyPaintType(nextType);
  };

  const applyPaintType = (nextType: DesignPaintType) => {
    if (nextType === "shader") {
      setLocalPaintType("shader");
      return;
    }
    if (onPaintTypeChange) {
      setLocalPaintType(nextType);
      if (onPaintTypeChange(nextType) !== false) return;
    }

    setLocalPaintType(nextType);

    if (nextType === "none") {
      lastEmittedValueRef.current = "transparent";
      onChange("transparent");
      notifyChangeComplete();
      return;
    }
    if (nextType === "solid") {
      emitCssValue(
        rgbaToCss(
          withColorOpacity(
            color,
            effectiveOpacity > 0 ? effectiveOpacity : 100,
          ),
        ),
      );
      notifyChangeComplete();
      return;
    }
    if (GRADIENT_TYPES.has(nextType)) {
      const base =
        activeGradient ??
        defaultGradient(nextType as GradientKind, toCssColor(color));
      const next: GradientValue = { ...base, kind: nextType as GradientKind };
      setSelectedStopId(next.stops[0]?.id ?? "");
      emitGradient(next);
      notifyChangeComplete();
      return;
    }
    if (nextType === "image") {
      const nextImageFill = parsedImageFill ?? imageFill;
      if (!nextImageFill.url) return;
      if (onImageFillChange) {
        onImageFillChange(nextImageFill);
        return;
      }
      emitPaintValue(imageFillToCss(nextImageFill));
      notifyChangeComplete();
      return;
    }
  };

  const showColorControls =
    effectivePaintType === "solid" || effectivePaintType === "none";

  // ── Contrast: a text layer's solid fill, against what is behind it ───────
  const [contrastOn, setContrastOn] = useState(false);
  const contrastToggleVisible =
    contrast !== undefined && effectivePaintType === "solid";
  const contrastActive = contrastToggleVisible && contrastOn;
  const textBackground = useTextBackground(contrast, open && contrastActive);
  const contrastReading =
    contrastActive && contrast
      ? readContrast({
          large: contrast.large,
          background: textBackground,
          linear: fieldLinear,
          alpha: fieldAlpha,
        })
      : null;
  const readyContrast =
    contrastReading?.kind === "ready" ? contrastReading : null;
  /** The color as it reads back once written in this mode, or null if it cannot be written. */
  const settleWritten = (
    candidate: [number, number, number],
  ): [number, number, number] | null =>
    readPickerColor(
      writeColor(mode, candidate, fieldAlpha, lastOklchHueRef.current),
    )?.linear ?? null;
  const previewContrastFix = (target: number): ContrastFix =>
    readyContrast
      ? fixContrast({
          linear: fieldLinear,
          alpha: fieldAlpha,
          background: readyContrast.background,
          target,
          hueHint: lastOklchHueRef.current,
          settle: settleWritten,
        })
      : { kind: "unreachable" };
  const applyContrastFix = (target: number) => {
    const fix = previewContrastFix(target);
    if (fix.kind === "fixed") emitLinear(fix.linear, "commit");
  };
  const askAgentToFixContrast = () => {
    if (!contrast) return;
    contrast.onAskAgent({
      ratio: readyContrast?.ratio ?? null,
      targetRatio: contrastTargets(contrast.large ?? false).aa,
      large: contrast.large,
      background: readyContrast ? rgbToHex(readyContrast.background) : null,
      foreground: fieldModeCss,
    });
    handleOpenChange(false);
  };

  /**
   * The second picker, beside the panel and level with the row whose swatch
   * was clicked. It is a sibling popover rendered inside this one's React
   * tree, so a click in it is not a click outside the panel, and Escape
   * closes it before it closes the panel.
   */
  const renderNestedColorPicker: RenderNestedColorPicker = (
    request: NestedColorRequest,
  ) => (
    <DesignColorPicker
      open
      anchorElement={request.anchor}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) request.onClose();
      }}
      value={request.css}
      paintType={
        request.supportedPaintTypes ? inferPaintType(request.css, 100) : "solid"
      }
      supportedPaintTypes={request.supportedPaintTypes ?? SOLID_ONLY}
      maxGradientStops={request.maxGradientStops}
      showReverseStops={request.showReverseStops}
      onChange={request.onChange}
      onChangeComplete={request.onCommit}
      side={side}
      restoreOnEscape
      opaqueSrgb={request.opaqueSrgb}
      allowDesignHistoryHotkeys={allowDesignHistoryHotkeys}
      onDesignHistoryHotkey={onDesignHistoryHotkey}
      disabled={disabled || request.disabled}
      labels={labels}
    />
  );

  const paintTypes = PAINT_ROW_TYPES.flatMap((entry) => {
    const supported = entry.types.filter(isPaintTypeSupported);
    if (supported.length === 0) return [];
    const first = supported.find((_, index) => index === 0);
    const active = supported.includes(effectivePaintType);
    return [
      {
        id: entry.id,
        label: entry.label,
        icon: entry.icon,
        active,
        onSelect: () => {
          if (!active && first) setPaintType(first);
        },
      },
    ];
  });

  const unresolvedTitle = unresolvedToken
    ? t(UNRESOLVED_TOKEN_COPY[unresolvedToken.reason], {
        name: unresolvedToken.name,
      })
    : undefined;
  const fieldTokenName =
    effectivePaintType === "solid" && boundVar
      ? tokenFieldName(boundVar)
      : null;
  const fieldReading = readFillField({
    paint: GRADIENT_TYPES.has(effectivePaintType)
      ? "gradient"
      : effectivePaintType === "solid"
        ? "solid"
        : effectivePaintType === "image"
          ? "image"
          : effectivePaintType === "shader"
            ? "shader"
            : "none",
    paintName: fillPaintName(effectivePaintType, copy),
    value,
    authored: authoredValue,
    token: fieldTokenName
      ? { name: fieldTokenName, unresolved: unresolvedToken !== null }
      : null,
  });
  const shownOpacity = showsOpacity(fieldReading, effectiveOpacity)
    ? effectiveOpacity
    : null;
  const fieldIsTyped =
    fieldReading.kind === "hex" ||
    fieldReading.kind === "css" ||
    fieldReading.kind === "wide";
  const fieldTitle =
    unresolvedTitle ??
    (fieldReading.kind === "wide"
      ? value
      : fieldReading.kind === "css"
        ? (authoredValue ?? value)
        : fieldTokenName && boundVar
          ? tokenVarCss(boundVar)
          : undefined);

  /**
   * Writes what was typed into the Fill field: hex and rgb as a color with its
   * opacity, anything else (Display P3, OKLCH, a name, an HSL color) as typed.
   */
  const commitFieldText = (css: string) => {
    if (!/^(?:#|rgba?\()/i.test(css)) {
      emitCssValue(css, "commit");
      return;
    }
    const parsed = parseCssColor(css);
    if (!parsed) return;
    const nextOpacity = alphaToOpacity(parsed.a);
    if (nextOpacity !== effectiveOpacity && onOpacityChange) {
      onOpacityChange(nextOpacity);
    }
    emitCssValue(rgbaToCss(withColorOpacity(parsed, nextOpacity)), "commit");
  };

  // The header stays through every paint type, so switching to a gradient does
  // not move the picker's contents; picking a token there makes the fill that
  // solid: a gradient picked from it opens on its own controls.
  const showHeader = onPickToken !== undefined;
  const activeTab: PaintPickerTab = showHeader
    ? (pickedTab ??
      (effectivePaintType === "solid" &&
      (boundVar || (tokens?.status === "ready" && tokens.tokens.length > 0))
        ? "tokens"
        : "custom"))
    : "custom";
  const pane =
    activeTab === "tokens"
      ? "tokens"
      : GRADIENT_TYPES.has(effectivePaintType)
        ? "gradient"
        : effectivePaintType === "image"
          ? "image"
          : effectivePaintType === "shader"
            ? "shader"
            : contrastActive
              ? "contrast"
              : "solid";

  function renderPane() {
    if (activeTab === "tokens") {
      return (
        <ColorLibraries
          tokens={tokens}
          {...(boundVar !== undefined && { activeVar: boundVar })}
          disabled={disabled}
          onPick={pickToken}
        />
      );
    }
    if (effectivePaintType === "image") {
      return (
        <ImageFillControls
          key={uploadTargetKey}
          value={imageFill}
          disabled={disabled}
          {...(uploadTargetKey !== undefined && { uploadTargetKey })}
          onChange={emitImageFill}
        />
      );
    }
    if (activeGradient) {
      return (
        <GradientPane
          value={activeGradient}
          selectedStopId={effectiveSelectedStopId}
          onSelectedStopChange={setSelectedStopId}
          kinds={GRADIENT_KINDS.filter(isPaintTypeSupported)}
          onKindChange={setPaintType}
          {...(maxGradientStops !== undefined && {
            maxStops: maxGradientStops,
          })}
          {...(showReverseStops !== undefined && { showReverseStops })}
          disabled={disabled}
          labels={{ ...gradientLabels, type: copy.gradientType }}
          renderColorPicker={renderNestedColorPicker}
          onChange={(next) => emitGradient({ ...activeGradient, ...next })}
          onCommit={notifyChangeComplete}
        />
      );
    }
    if (effectivePaintType === "shader" && shaderContext) {
      return (
        <NativeShaderPanel
          context={shaderContext}
          placement="fill"
          catalogOnly
          renderColorPicker={renderNestedColorPicker}
        />
      );
    }
    if (!showColorControls) return null;
    return (
      <ColorPicker
        value={pickerCss}
        previousValue={previous.css}
        onValueChange={handleColorChange}
        onCancel={cancelPreview}
        onRestorePrevious={restorePrevious}
        newUnresolved={unresolvedToken !== null}
        previousUnresolved={previous.unresolved}
        format={mode}
        onFormatChange={setMode}
        outputFormat={outputMode}
        onOutputFormatChange={setOutputMode}
        outputFormats={OUTPUT_FORMATS}
        onTooltipEscape={closeFromTooltipEscape}
        opaque={opaqueSrgb}
        disabled={disabled}
        labels={colorPickerLabels}
        beforeArea={
          contrastReading ? (
            <ContrastBar
              reading={contrastReading}
              foreground={fieldModeCss}
              disabled={disabled}
              previewFix={previewContrastFix}
              onFix={applyContrastFix}
              onAskAgent={askAgentToFixContrast}
            />
          ) : undefined
        }
        areaOverlay={
          readyContrast
            ? (area) => (
                <ContrastMapOverlay
                  area={area}
                  alpha={fieldAlpha}
                  background={readyContrast.background}
                  target={readyContrast.targets.aa}
                />
              )
            : undefined
        }
      />
    );
  }

  const colorPickerLabels = {
    area: copy.saturationBrightness,
    hue: copy.hue,
    saturation: copy.saturation,
    brightness: copy.brightness,
    opacity: copy.opacity,
    hex: copy.hex,
    format: t("editPanel.colorPicker.colorModel"),
    newColor: t("editPanel.colorPicker.newColor"),
    previousColor: t("editPanel.colorPicker.restorePrevious"),
    newTooltip: t("editPanel.colorPicker.newTooltip"),
    previousTooltip: t("editPanel.colorPicker.previousTooltip"),
    previousRestoreHint: t("editPanel.colorPicker.previousRestoreHint"),
    previousUnavailable: t("editPanel.colorPicker.previousUnavailable"),
    copy: t("editPanel.colorPicker.copyValue"),
    copied: t("editPanel.colorPicker.copied"),
    outsideSrgb: (hex: string) =>
      t("editPanel.colorPicker.outsideSrgb", { hex }),
    outsideP3: (css: string) => t("editPanel.colorPicker.outsideP3", { css }),
    channels: {
      rgb: [copy.red, copy.green, copy.blue],
      hsl: [copy.hue, copy.saturation, copy.lightness],
      hsb: [copy.hue, copy.saturation, copy.brightness],
      p3: [copy.red, copy.green, copy.blue],
      oklch: [copy.lightness, "C", copy.hue],
    },
  };

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Popover
        open={open}
        onOpenChange={(nextOpen, details) => {
          if (!nextOpen && details.reason === "focus-out") {
            details.cancel();
            return;
          }
          if (!nextOpen && details.reason === "escape-key" && restoreOnEscape) {
            restorePrevious();
          }
          handleOpenChange(nextOpen);
        }}
      >
        {anchorRef ? null : isValidElement(trigger) ? (
          <PopoverTrigger render={trigger} />
        ) : (
          <PaintField
            fieldRef={fieldAnchorRef}
            reading={face?.reading ?? fieldReading}
            swatch={
              face?.swatch ?? (
                <ColorSwatch
                  size="sm"
                  aria-hidden
                  {...colorSwatchPaint(
                    unresolvedToken !== null
                      ? {}
                      : triggerSwatchStyle(value, color),
                  )}
                  unresolved={unresolvedToken !== null}
                />
              )
            }
            swatchTrigger={({ ariaLabel, title, disabled: off, children }) => (
              <PopoverTrigger
                render={
                  <IconButton
                    type="button"
                    variant="ghost"
                    color="gray"
                    size="sm"
                    disabled={off}
                    aria-label={ariaLabel}
                    title={title}
                  />
                }
              >
                {children}
              </PopoverTrigger>
            )}
            opacity={face ? face.opacity : shownOpacity}
            alpha={opacityToAlpha(effectiveOpacity)}
            ariaLabel={face?.ariaLabel ?? copy.trigger}
            hexLabel={copy.rowHex}
            opacityLabel={copy.rowOpacity}
            mixedLabel=""
            title={face?.title ?? fieldTitle}
            disabled={disabled}
            trailing={face?.trailing}
            {...(!face &&
              fieldIsTyped && {
                onCommitText: commitFieldText,
              })}
            {...(face?.onOpacityEdit && {
              onOpacityEdit: face.onOpacityEdit,
            })}
            onTokenChipClick={
              disabled ? undefined : () => handleOpenChange(true)
            }
            {...(!face && {
              onOpacityEdit: (edit) => {
                if (edit.phase === "cancel") {
                  const base = previewBaseRef.current;
                  previewBaseRef.current = null;
                  if (base !== null) (onChangeCancel ?? onChange)(base);
                  return;
                }
                const nextOpacity = Math.round(edit.value);
                if (edit.phase === "commit" && onOpacityChange) {
                  onOpacityChange(nextOpacity);
                }
                emitCssValue(
                  rewriteAlpha(
                    mode,
                    value,
                    opacityToAlpha(nextOpacity),
                    lastOklchHueRef.current,
                  ) ?? rgbaToCss(withColorOpacity(color, nextOpacity)),
                  edit.phase,
                );
              },
            })}
          />
        )}

        <PaintPickerPopup
          ref={popupRef}
          {...(anchorRef || !trigger
            ? {
                anchor: edgeAnchor,
                ...((anchorRef?.current ?? fieldAnchorRef.current)?.closest(
                  "[data-design-inspector-frame]",
                ) && { sideOffset: 0 }),
              }
            : {})}
          side={side}
          pane={pane}
          tab={activeTab}
          {...(showHeader && { onTabChange: setPickedTab })}
          onClose={() => handleOpenChange(false)}
          paintTypes={paintTypes}
          {...(showBlendMode &&
            onBlendModeChange && {
              blend: {
                label: copy.blendMode,
                value: blendModeValue,
                groups: BLEND_MODE_GROUPS.map((group) =>
                  group.map((mode) => ({
                    value: mode,
                    label:
                      BLEND_MODE_OPTIONS.find((option) => option.value === mode)
                        ?.label ?? mode,
                  })),
                ),
                onChange: onBlendModeChange,
              },
            })}
          {...(contrastToggleVisible && {
            contrast: {
              label: t("editPanel.colorPicker.contrast"),
              pressed: contrastOn,
              onToggle: () => setContrastOn((current) => !current),
            },
          })}
          disabled={disabled}
          onTooltipEscape={closeFromTooltipEscape}
          labels={{
            custom: t("editPanel.colorPicker.custom"),
            tokens: t("editPanel.colorPicker.libraries"),
            close: t("editPanel.colorPicker.close"),
            dialog: t("editPanel.colorPicker.dialog"),
          }}
          data-design-chrome-region="right-panel"
          data-design-history-hotkeys={
            allowDesignHistoryHotkeys ? "true" : undefined
          }
          onKeyDown={(event) => {
            if (
              (event.metaKey || event.ctrlKey) &&
              !event.altKey &&
              (event.key.toLowerCase() === "z" ||
                event.key.toLowerCase() === "y")
            ) {
              onDesignHistoryHotkey?.();
            }
            // The editor's delete hotkey listens on window and takes these as
            // aimed at the selected canvas layer. In the picker they are for
            // what it holds (a gradient pin, a text field), never the layer.
            if (event.key === "Backspace" || event.key === "Delete") {
              event.stopPropagation();
            }
          }}
          initialFocus={popupRef}
          tabIndex={-1}
        >
          {renderPane()}
        </PaintPickerPopup>
      </Popover>
    </div>
  );
}

const OUTPUT_FORMATS: ColorFormat[] = ["oklch", "p3"];

function ContrastMapOverlay({
  area,
  alpha,
  background,
  target,
}: {
  area: ColorPickerArea;
  alpha: number;
  background: { r: number; g: number; b: number };
  target: number;
}) {
  const hue = useDeferredValue(area.hue);
  const { r, g, b } = background;
  const map = useMemo(
    () =>
      computeContrastMap(
        (s, v) =>
          textContrastRatio(area.linearAt(hue, s, v), alpha, { r, g, b }) <
          target,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hue, area.wide, alpha, r, g, b, target],
  );
  return <ContrastOverlay map={map} />;
}

export function inferPaintType(
  value: string,
  opacity: number,
): DesignPaintType {
  const lower = value.trim().toLowerCase();
  if (lower.includes("gradient(")) {
    if (
      lower.startsWith("radial-gradient") ||
      lower.startsWith("repeating-radial-gradient")
    ) {
      if (/closest-corner/.test(lower) || /ellipse\s+closest-side/.test(lower))
        return "diamond";
      return "radial";
    }
    if (
      lower.startsWith("conic-gradient") ||
      lower.startsWith("repeating-conic-gradient")
    )
      return "angular";
    return "linear";
  }
  if (lower.startsWith("url(")) return "image";
  const parsed = parseCssColorExtended(value);
  if (opacity <= 0 || parsed?.a === 0 || value.trim() === "transparent") {
    return "none";
  }
  return "solid";
}

export const GRADIENT_PAINT_TYPES: ReadonlySet<DesignPaintType> = new Set([
  "linear",
  "radial",
  "angular",
  "diamond",
]);

export function resolveActivePaint(
  paintType: DesignPaintType | undefined,
  localPaintType: DesignPaintType | null,
  value: string,
  opacity: number,
): {
  effectivePaintType: DesignPaintType;
  showGradientEditor: boolean;
  showImageControls: boolean;
  showShaderPanel: boolean;
} {
  const effectivePaintType: DesignPaintType =
    localPaintType ?? paintType ?? inferPaintType(value, opacity);
  return {
    effectivePaintType,
    showGradientEditor: GRADIENT_PAINT_TYPES.has(effectivePaintType),
    showImageControls: effectivePaintType === "image",
    showShaderPanel: effectivePaintType === "shader",
  };
}
