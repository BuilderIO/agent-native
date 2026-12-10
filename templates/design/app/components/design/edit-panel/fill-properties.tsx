import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { ColorSwatch } from "@agent-native/toolkit/ui/base-ui/color-swatch";
import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Popover,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  EyeClosedIcon,
  EyeOpenIcon,
  MinusIcon,
  PlusIcon,
} from "@radix-ui/react-icons";
import { parseCssColor, withCssColorOpacity } from "@shared/color-utils";
import {
  gradientStopWithFillOpacity,
  readGradientFillOpacity,
} from "@shared/gradient-opacity";
import { IconWaveSine } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { DEFAULT_SHAPE_FILL } from "../canvas-primitive-style";
import {
  DesignColorPicker,
  imageFillToBackgroundStyles,
  type DesignPaintType,
  type ImageFillValue,
} from "../inspector";
import type { RenderNestedColorPicker } from "../inspector/color-picker-nested";
import { colorSwatchPaintFor } from "../inspector/color-picker-swatch";
import {
  findToken,
  parseVarReference,
  resolveVarColor,
  tokenVarCss,
} from "../inspector/color-picker-tokens";
import { inferPaintType } from "../inspector/DesignColorPicker";
import {
  fillFieldEditText,
  fillPaintName,
  GRADIENT_NAMES,
  readFillField,
  showsOpacity,
} from "../inspector/fill-field-reading";
import { InspectorControlPopoverContent } from "../inspector/InspectorControlPopover";
import { nativeCatalogDefinitionKey } from "../inspector/native-catalog-display";
import {
  NativeShaderPanel,
  persistNativeShaderEdit,
  selectedNativeInstances,
} from "../inspector/NativeShaderPanel";
import { PaintField } from "../inspector/PaintField";
import { useSavedGlslFill } from "../inspector/saved-glsl-shader";
import type { ShaderEditorContext } from "../shader-source-coordination";
import type { ElementInfo } from "../types";
import { useDesignColorTokenSource } from "./design-color-tokens";
import { isTextElement } from "./element-classification";
import { elementStableKey } from "./element-identity";
import { commitStylePatch, FieldTrailer } from "./field-primitives";
import {
  alignCssLayerValues,
  addFillLayerPatch,
  buildSolidFillLayer,
  buildGradientLayer,
  fillLayerIndex,
  isLayerHiddenBySize,
  joinCssLayers,
  parseGradientLayer,
  parseSolidFillLayer,
  parseTokenSolidFillLayer,
  reorderFillLayerArrays,
  removeBaseFillPatch,
  removeFillLayerAtIndex,
  setImageFillLayerPatch,
  splitCssLayers,
  withLayerSizeMarker,
} from "./fill-gradient-helpers";
import { ImageElementFill } from "./image-element-fill";
import {
  RowDragHandle,
  SectionIconButton,
  useRowDragReorder,
} from "./inspector-controls";
import { authoredStyleValue } from "./interaction-state-helpers";
import { hideLayoutGuideFromFills } from "./layout-guide";
import { ColorInput, PanelSection } from "./panel-primitives";
import { colorHasVisibleAlpha, cssColorOrFallback } from "./position-helpers";
import { isMixedValue, isVectorShapeSelection } from "./selection-helpers";
import type { CapturedStyleTarget } from "./style-change-types";
import type {
  BreakpointOverrideFieldContext,
  StyleChangeMeta,
  StyleChangeHandler,
  StylesChangeHandler,
} from "./style-change-types";
import { buildTextContrast, type TextContrastContext } from "./text-contrast";

const TEXT_GRADIENT_PAINT_TYPES: DesignPaintType[] = [
  "linear",
  "radial",
  "angular",
  "diamond",
];

const TEXT_BASE_PAINT_TYPES: DesignPaintType[] = [
  "solid",
  ...TEXT_GRADIENT_PAINT_TYPES,
];

const EXISTING_LAYER_PAINT_TYPES: DesignPaintType[] = [
  "solid",
  "none",
  "linear",
  "radial",
  "angular",
  "diamond",
  "image",
  "shader",
];

let layerKeyCounter = 0;
function nextLayerKey(): string {
  layerKeyCounter += 1;
  return `fill-layer-${layerKeyCounter}-${Math.random().toString(36).slice(2, 8)}`;
}

export function baseFillLayerSourceProps(
  styles: Record<string, string>,
  isVectorFillElement: boolean,
): {
  backgroundImage: string;
  backgroundSize: string;
  backgroundRepeat: string;
  backgroundPosition: string;
} {
  if (isVectorFillElement) {
    return {
      backgroundImage: "",
      backgroundSize: "",
      backgroundRepeat: "",
      backgroundPosition: "",
    };
  }
  return {
    backgroundImage: styles.backgroundImage || "",
    backgroundSize: styles.backgroundSize || "",
    backgroundRepeat: styles.backgroundRepeat || "",
    backgroundPosition: styles.backgroundPosition || "",
  };
}

export function shouldUseTextFill(
  element: ElementInfo,
  styles: Record<string, string>,
): boolean {
  const backgroundImageLayers = splitCssLayers(styles.backgroundImage || "");
  const backgroundClipLayers = splitCssLayers(styles.backgroundClip || "");
  const hasVisibleBackgroundColor =
    !isMixedValue(styles.backgroundColor) &&
    colorHasVisibleAlpha(styles.backgroundColor);
  const hasVisibleBoxBackgroundImage = backgroundImageLayers.some(
    (layer, index) => {
      const normalizedLayer = layer.trim().toLowerCase();
      if (isMixedValue(layer) || !normalizedLayer || normalizedLayer === "none")
        return false;
      const clip =
        backgroundClipLayers.length > 0
          ? backgroundClipLayers[index % backgroundClipLayers.length]
          : undefined;
      return clip?.trim().toLowerCase() !== "text";
    },
  );
  const hasTextBackgroundClip = backgroundClipLayers.some(
    (clip) => clip.trim().toLowerCase() === "text",
  );
  return (
    isTextElement(element) &&
    !hasVisibleBoxBackgroundImage &&
    (hasTextBackgroundClip || !hasVisibleBackgroundColor)
  );
}

export function FillProperties({
  element: selectedElement,
  onStyleChange: commitStyle,
  onStylesChange: commitStyles,
  shaderContext,
  onRemoveShaderFill,
  breakpointOverrideContext,
  hideAddFill = false,
  cancelOpacityGestureOnHistoryUndo = false,
  allowDesignHistoryHotkeys = false,
  onAddFill,
  capturedStyleTargets,
  uploadScopeKey,
  contrastContext,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  shaderContext?: ShaderEditorContext;
  /**
   * Takes the element's shader off, with the fallback color it was painted
   * over. The fill row's remove button calls it instead of clearing the color
   * when the fill is a shader: clearing the color leaves the shader running.
   */
  onRemoveShaderFill?: () => void;
  /** Where the selected text layer is, so the picker can measure its contrast. */
  contrastContext?: TextContrastContext;
  breakpointOverrideContext?: BreakpointOverrideFieldContext;
  hideAddFill?: boolean;
  cancelOpacityGestureOnHistoryUndo?: boolean;
  allowDesignHistoryHotkeys?: boolean;
  onAddFill?: () => "base" | "layer" | null;
  capturedStyleTargets?: CapturedStyleTarget[];
  uploadScopeKey?: string;
}) {
  const { element, onStyleChange, onStylesChange } = useMemo(
    () => hideLayoutGuideFromFills(selectedElement, commitStyle, commitStyles),
    [selectedElement, commitStyle, commitStyles],
  );
  const t = useT();
  const tokenSource = useDesignColorTokenSource();
  const commitImageFillPatch = (
    patch: Record<string, string>,
    meta?: Parameters<StyleChangeHandler>[2],
  ) =>
    commitStylePatch(
      patch,
      onStyleChange,
      onStylesChange,
      capturedStyleTargets ? { ...meta, capturedStyleTargets } : meta,
    );
  const styles: Record<string, string> = {
    ...element.computedStyles,
    backgroundImage: authoredStyleValue(element, "backgroundImage") ?? "",
  };
  const isTextFillElement = shouldUseTextFill(element, styles);
  const textContrast = useMemo(
    () =>
      isTextFillElement && contrastContext
        ? buildTextContrast({ context: contrastContext, styles, t })
        : undefined,
    // `styles` is rebuilt each render; the size and weight are what it reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isTextFillElement, contrastContext, styles.fontSize, styles.fontWeight, t],
  );
  const isVectorFillElement = isVectorShapeSelection(element);
  const savedFill = useSavedGlslFill(shaderContext);
  const readsSavedFill =
    !isVectorFillElement &&
    !isTextFillElement &&
    Boolean(shaderContext?.nodeId);
  const fillShader = readsSavedFill ? savedFill.fill : null;
  const isNativeVectorFillElement =
    isVectorFillElement &&
    element.tagName.toLowerCase() === "svg" &&
    Boolean(shaderContext?.fileId) &&
    !shaderContext?.editSource;
  const nativeFill = useMemo(
    () =>
      (isVectorFillElement && !isNativeVectorFillElement) || isTextFillElement
        ? { instances: [], definitions: [], errors: [] }
        : selectedNativeInstances(
            shaderContext?.content,
            shaderContext?.nodeId,
            "fill",
            shaderContext?.selector,
          ),
    [
      shaderContext?.content,
      shaderContext?.nodeId,
      shaderContext?.selector,
      isTextFillElement,
      isVectorFillElement,
      isNativeVectorFillElement,
    ],
  );
  const nativeFillInstances = nativeFill.instances;
  const nativeFillRows = [...nativeFillInstances].reverse();
  const [nativeControlsOpenId, setNativeControlsOpenId] = useState<
    string | null
  >(null);
  const [nativeBusyId, setNativeBusyId] = useState<string | null>(null);
  const editNativeFill = async (
    instanceId: string,
    operation: Parameters<typeof persistNativeShaderEdit>[1],
  ) => {
    if (!shaderContext) return;
    setNativeBusyId(instanceId);
    try {
      await persistNativeShaderEdit(shaderContext, operation);
      if (operation.kind === "remove") setNativeControlsOpenId(null);
    } catch (error) {
      toast.add({
        type: "error",
        title:
          error instanceof Error
            ? error.message
            : t("editPanel.shaders.saveFailed"),
      });
    } finally {
      setNativeBusyId(null);
    }
  };
  const reorderNativeFills = (from: number, to: number) => {
    const reordered = [...nativeFillRows];
    const [moved] = reordered.splice(from, 1);
    if (!moved) return;
    reordered.splice(to, 0, moved);
    const canonical = reordered.reverse();
    const nextIndex = canonical.findIndex(
      (instance) => instance.id === moved.id,
    );
    void editNativeFill(moved.id, {
      kind: "reorder",
      instanceId: moved.id,
      beforeInstanceId: canonical[nextIndex + 1]?.id ?? null,
    });
  };
  const nativeFillDrag = useRowDragReorder(
    nativeFillRows.length,
    reorderNativeFills,
  );
  const renderNativeColorPicker: RenderNestedColorPicker = (request) => (
    <DesignColorPicker
      open
      anchorElement={request.anchor}
      onOpenChange={(open) => {
        if (!open) request.onClose();
      }}
      value={request.css}
      paintType={
        request.supportedPaintTypes ? inferPaintType(request.css, 100) : "solid"
      }
      supportedPaintTypes={request.supportedPaintTypes ?? ["solid"]}
      maxGradientStops={request.maxGradientStops}
      showReverseStops={request.showReverseStops}
      onChange={request.onChange}
      onChangeComplete={request.onCommit}
      side="left"
      restoreOnEscape
      opaqueSrgb={request.opaqueSrgb}
      disabled={request.disabled}
    />
  );
  const fillProperty = isTextFillElement
    ? "color"
    : isVectorFillElement
      ? "fill"
      : "backgroundColor";
  const [hiddenFillSizeStash, setHiddenFillSizeStash] = useState<
    Record<string, string>
  >({});
  const [openFillPickerKey, setOpenFillPickerKey] = useState<string | null>(
    null,
  );
  const fillStashKey = elementStableKey(element);
  const opacityPreviewBaseRef = useRef<Map<string, string>>(new Map());
  const gradientBeforeSolidRef = useRef<{
    elementKey: string;
    byLayerKey: Map<string, string>;
  }>({ elementKey: fillStashKey, byLayerKey: new Map() });
  useEffect(() => {
    gradientBeforeSolidRef.current = {
      elementKey: fillStashKey,
      byLayerKey: new Map(),
    };
    setOpenFillPickerKey((current) =>
      current?.startsWith(`${fillStashKey}:`) ? current : null,
    );
  }, [fillStashKey]);
  const setFillPickerOpen = (key: string, open: boolean) => {
    setOpenFillPickerKey((current) =>
      open ? key : current === key ? null : current,
    );
  };
  const layerKeysRef = useRef<{ elementKey: string; keys: string[] }>({
    elementKey: "",
    keys: [],
  });
  const pendingConvertedLayerRef = useRef<{
    elementKey: string;
    key: string;
    index: number;
    previousLayerCount: number;
  } | null>(null);
  const pickerHandoffRef = useRef<{ from: string; to: string } | null>(null);
  const renderedFillValue = isTextFillElement
    ? styles.color || ""
    : isVectorFillElement
      ? element.inlineStyles?.["--an-vector-fill-gradient"] ||
        styles["--an-vector-fill-gradient"] ||
        styles.fill ||
        ""
      : styles.backgroundColor || "";
  const inlineFillValue = isVectorFillElement
    ? (element.inlineStyles?.["--an-vector-fill-gradient"] ??
      element.inlineStyles?.[fillProperty])
    : element.inlineStyles?.[fillProperty];
  const authoredFillValue =
    inlineFillValue !== undefined && isMixedValue(inlineFillValue)
      ? undefined
      : inlineFillValue;
  const storedPaint = readGradientFillOpacity([
    { color: authoredFillValue ?? renderedFillValue },
  ]);
  const cssFillHidden = storedPaint.opacity === 0;
  const isHidden = cssFillHidden;
  const fillValue = cssFillHidden
    ? storedPaint.stops[0]!.color
    : renderedFillValue;
  const backgroundLayers = isVectorFillElement
    ? []
    : splitCssLayers(styles.backgroundImage || "");
  const backgroundSizeLayers = isVectorFillElement
    ? []
    : splitCssLayers(styles.backgroundSize || "");
  const backgroundRepeatLayers = isVectorFillElement
    ? []
    : splitCssLayers(styles.backgroundRepeat || "");
  const backgroundPositionLayers = isVectorFillElement
    ? []
    : splitCssLayers(styles.backgroundPosition || "");
  const baseFillLayerProps = baseFillLayerSourceProps(
    styles,
    isVectorFillElement,
  );
  const fillIsMixed =
    isMixedValue(fillValue) ||
    (!isVectorFillElement &&
      (isMixedValue(styles.backgroundImage) ||
        isMixedValue(styles.backgroundSize) ||
        isMixedValue(styles.backgroundRepeat) ||
        isMixedValue(styles.backgroundPosition) ||
        (isTextFillElement && isMixedValue(styles.backgroundClip))));
  const hasBackgroundLayer =
    !isVectorFillElement && backgroundLayers.length > 0;
  const authoredFill = authoredFillValue?.trim().toLowerCase();
  const isOpenPenPath =
    element.tagName.toLowerCase() === "svg" &&
    element.primitiveKind === "path" &&
    element.vectorStrokeCanAlign === false;
  const hasAuthoredFill = Boolean(
    authoredFill && authoredFill !== "transparent" && authoredFill !== "none",
  );
  const hasBaseFill = isOpenPenPath
    ? hasAuthoredFill
    : isTextFillElement || colorHasVisibleAlpha(fillValue) || hasAuthoredFill;
  const hasVisibleFill =
    hasBaseFill ||
    hasBackgroundLayer ||
    nativeFillInstances.length > 0 ||
    Boolean(fillShader) ||
    (readsSavedFill && savedFill.status !== "ready");
  const pendingConversion = pendingConvertedLayerRef.current;
  if (
    pendingConversion?.elementKey === fillStashKey &&
    layerKeysRef.current.elementKey === fillStashKey &&
    backgroundLayers.length === pendingConversion.previousLayerCount + 1
  ) {
    layerKeysRef.current.keys.splice(
      pendingConversion.index,
      0,
      pendingConversion.key,
    );
    pendingConvertedLayerRef.current = null;
  } else if (pendingConversion?.elementKey !== fillStashKey) {
    pendingConvertedLayerRef.current = null;
  }
  if (
    layerKeysRef.current.elementKey !== fillStashKey ||
    layerKeysRef.current.keys.length !== backgroundLayers.length
  ) {
    const previousKeys =
      layerKeysRef.current.elementKey === fillStashKey
        ? layerKeysRef.current.keys
        : [];
    layerKeysRef.current = {
      elementKey: fillStashKey,
      keys: backgroundLayers.map((_, i) => previousKeys[i] ?? nextLayerKey()),
    };
  }
  const layerKeys = layerKeysRef.current.keys;
  // The base picker stays open until the converted layer's row exists, so an
  // Escape before the save lands closes it instead of being lost.
  useEffect(() => {
    const handoff = pickerHandoffRef.current;
    if (!handoff) return;
    if (!layerKeys.some((key) => `${fillStashKey}:${key}` === handoff.to)) {
      return;
    }
    pickerHandoffRef.current = null;
    setOpenFillPickerKey((current) =>
      current === handoff.from ? handoff.to : current,
    );
  });
  const imageFillUploadScopeKey = JSON.stringify([
    uploadScopeKey ?? null,
    fillStashKey,
    fillProperty,
    (capturedStyleTargets ?? []).map((target) => [
      target.fileId,
      target.layerId,
      elementStableKey(target.elementInfo),
    ]),
  ]);
  const imageFillUploadTargetKey = (layerKey: string) =>
    JSON.stringify([imageFillUploadScopeKey, layerKey]);
  const imageFillUploadTargetKeyForSelection = (selectedFillId: string) => {
    const layerIndex = fillLayerIndex(selectedFillId);
    const layerKey =
      layerIndex === null
        ? "base"
        : (layerKeysRef.current.keys[layerIndex] ?? `index:${layerIndex}`);
    return imageFillUploadTargetKey(layerKey);
  };
  const imageFillUploadContext = {
    scopeKey: imageFillUploadScopeKey,
    layerKeys: [...layerKeys],
    backgroundLayers,
    backgroundSizeLayers,
    backgroundRepeatLayers,
    backgroundPositionLayers,
    onStyleChange,
    onStylesChange,
    capturedStyleTargets,
  };
  const latestImageFillUploadContextRef = useRef(imageFillUploadContext);
  latestImageFillUploadContextRef.current = imageFillUploadContext;
  const createImageFillUploadChange = (
    layerKey: string,
    capturedLayerIndex: number,
  ) => {
    const capturedContext = imageFillUploadContext;
    return (value: ImageFillValue, meta?: StyleChangeMeta) => {
      const latestContext = latestImageFillUploadContextRef.current;
      const latestLayerIndex = latestContext.layerKeys.indexOf(layerKey);
      if (
        latestContext.scopeKey === capturedContext.scopeKey &&
        latestLayerIndex < 0
      ) {
        return;
      }
      const useLatestContext =
        latestContext.scopeKey === capturedContext.scopeKey &&
        latestLayerIndex >= 0;
      const context = useLatestContext ? latestContext : capturedContext;
      const layerIndex = useLatestContext
        ? latestLayerIndex
        : capturedLayerIndex;
      const patch = setImageFillLayerPatch(
        {
          backgroundImage: context.backgroundLayers,
          backgroundSize: context.backgroundSizeLayers,
          backgroundRepeat: context.backgroundRepeatLayers,
          backgroundPosition: context.backgroundPositionLayers,
        },
        layerIndex,
        imageFillToBackgroundStyles(value),
      );
      const commitMeta = context.capturedStyleTargets
        ? { ...meta, capturedStyleTargets: context.capturedStyleTargets }
        : meta;
      commitStylePatch(
        patch,
        context.onStyleChange,
        context.onStylesChange,
        commitMeta,
      );
    };
  };

  const handleFillVisibilityToggle = () => {
    onStyleChange(
      fillProperty,
      isHidden
        ? fillValue
        : gradientStopWithFillOpacity(authoredFillValue || fillValue, 0),
    );
  };

  const reorderFillLayers = (from: number, to: number) => {
    const patch = reorderFillLayerArrays(
      {
        backgroundImage: backgroundLayers,
        backgroundSize: backgroundSizeLayers,
        backgroundRepeat: backgroundRepeatLayers,
        backgroundPosition: backgroundPositionLayers,
      },
      from,
      to,
    );
    const nextKeys = [...layerKeysRef.current.keys];
    const [movedKey] = nextKeys.splice(from, 1);
    if (movedKey) nextKeys.splice(to, 0, movedKey);
    layerKeysRef.current.keys = nextKeys;
    if (onStylesChange) {
      onStylesChange(patch);
      return;
    }
    Object.entries(patch).forEach(([property, value]) =>
      onStyleChange(property, value),
    );
  };
  const fillDrag = useRowDragReorder(
    backgroundLayers.length,
    reorderFillLayers,
  );

  const commitBackgroundImageChange = (
    backgroundImage: string,
    meta?: Parameters<StyleChangeHandler>[2],
  ) => {
    if (!isTextFillElement) {
      onStyleChange("backgroundImage", backgroundImage, meta);
      return;
    }
    const hasGradient = splitCssLayers(backgroundImage).some((layer) =>
      Boolean(parseGradientLayer(layer)),
    );
    const capturedMeta = capturedStyleTargets
      ? { ...meta, capturedStyleTargets }
      : meta;
    commitStylePatch(
      {
        backgroundImage,
        backgroundClip: hasGradient ? "text" : "border-box",
      },
      onStyleChange,
      onStylesChange,
      capturedMeta,
    );
  };

  const addFill = () => {
    if (onAddFill) {
      const added = onAddFill();
      if (added === "base") {
        setOpenFillPickerKey(fillStashKey + ":base");
      } else if (added === "layer") {
        const key = nextLayerKey();
        pendingConvertedLayerRef.current = {
          elementKey: fillStashKey,
          key,
          index: 0,
          previousLayerCount: backgroundLayers.length,
        };
        setOpenFillPickerKey(fillStashKey + ":" + key);
      }
      return;
    }
    if (fillIsMixed) {
      if (isVectorFillElement) {
        commitStylePatch(
          { fill: DEFAULT_SHAPE_FILL },
          onStyleChange,
          onStylesChange,
        );
        return;
      }
      const replacement: Record<string, string> = isTextFillElement
        ? {
            color: "#000000", // guard:allow-raw-color — a concrete fallback for mixed text paint.
            backgroundImage: "none",
            backgroundClip: "border-box",
          }
        : {
            color: "#000000", // guard:allow-raw-color — adding a fill to a mixed selection seeds real canvas paint.
            backgroundColor: "#ffffff", // guard:allow-raw-color — adding a fill to a mixed selection seeds real canvas paint.
            backgroundImage: "none",
          };
      commitStylePatch(replacement, onStyleChange, onStylesChange);
      return;
    }
    if (isTextFillElement) {
      onStyleChange(
        "color",
        cssColorOrFallback(
          styles.color,
          "#000000", // guard:allow-raw-color — restores a concrete authored text fill.
        ),
      );
      return;
    }
    if (isVectorFillElement) {
      onStyleChange(
        "fill",
        cssColorOrFallback(styles.fill, DEFAULT_SHAPE_FILL),
      );
      return;
    }
    const addFillPatch = addFillLayerPatch({
      backgroundColor: styles.backgroundColor,
      backgroundLayers,
      backgroundSizeLayers,
      backgroundRepeatLayers,
      backgroundPositionLayers,
    });
    if (addFillPatch.backgroundImage !== undefined) {
      const addedLayerKey = nextLayerKey();
      layerKeysRef.current.keys = [addedLayerKey, ...layerKeysRef.current.keys];
      setOpenFillPickerKey(`${fillStashKey}:${addedLayerKey}`);
    }
    commitStylePatch(addFillPatch, onStyleChange, onStylesChange);
  };

  return (
    <PanelSection
      title={t("editPanel.sections.fill")}
      actions={
        <>
          {!hideAddFill && (onAddFill || !isTextFillElement || fillIsMixed) ? (
            <SectionIconButton
              label={t("editPanel.labels.addFill")}
              onClick={addFill}
            >
              <PlusIcon />
            </SectionIconButton>
          ) : null}
        </>
      }
    >
      {element.tagName.toLowerCase() === "img" ? (
        <ImageElementFill
          element={element}
          onStyleChange={onStyleChange}
          onStylesChange={onStylesChange}
        />
      ) : null}
      {fillIsMixed ? (
        <Text as="p" color="gray">
          {
            "Click + to replace mixed content" /* i18n-ignore mixed-content helper text */
          }
        </Text>
      ) : hasVisibleFill ? (
        <div className="flex flex-col gap-2">
          {nativeFillRows.map((instance, index) => {
            const definition = nativeFill.definitions.find(
              (item) =>
                item.id === instance.definitionId &&
                item.version === instance.definitionVersion,
            );
            const definitionKey =
              definition && nativeCatalogDefinitionKey(definition);
            const title = definition
              ? definitionKey
                ? t(definitionKey)
                : definition.name
              : t("editPanel.shaders.shader");
            const busy = nativeBusyId === instance.id;
            return (
              <Popover
                key={instance.id}
                open={nativeControlsOpenId === instance.id}
                onOpenChange={(open) =>
                  setNativeControlsOpenId(open ? instance.id : null)
                }
              >
                <div
                  className="grid grid-cols-[minmax(0,1fr)_var(--control-height-3)_var(--control-height-3)] items-center gap-1 group relative"
                  draggable={nativeFillRows.length > 1}
                  data-native-fill-id={instance.id}
                  {...nativeFillDrag.getRowProps(index)}
                >
                  {nativeFillRows.length > 1 ? (
                    <div className="absolute inset-y-0 -start-4 flex w-4 items-center">
                      <RowDragHandle
                        label={t("editPanel.labels.reorderLayer")}
                        dropIndicator={
                          nativeFillDrag.dragIndex != null &&
                          nativeFillDrag.overIndex === index
                            ? nativeFillDrag.overIndex >
                              nativeFillDrag.dragIndex
                              ? "after"
                              : "before"
                            : null
                        }
                        {...nativeFillDrag.getHandleProps(index)}
                      />
                    </div>
                  ) : null}
                  <div className="min-w-0">
                    <PaintField
                      reading={{ kind: "paint", text: title }}
                      swatch={<IconWaveSine aria-hidden />}
                      swatchTrigger={({ ariaLabel, children }) => (
                        <PopoverTrigger
                          render={
                            <IconButton
                              type="button"
                              variant="ghost"
                              color="gray"
                              size="sm"
                              aria-label={ariaLabel}
                            />
                          }
                        >
                          {children}
                        </PopoverTrigger>
                      )}
                      opacity={
                        instance.enabled
                          ? Math.round(instance.opacity * 100)
                          : 0
                      }
                      alpha={instance.opacity}
                      ariaLabel={title}
                      hexLabel={title}
                      opacityLabel={t("editPanel.labels.opacity")}
                      mixedLabel=""
                      disabled={busy}
                      onOpacityEdit={(edit) => {
                        if (edit.phase !== "commit") return;
                        void editNativeFill(instance.id, {
                          kind: "set-instance",
                          instanceId: instance.id,
                          opacity: Math.round(edit.value) / 100,
                        });
                      }}
                    />
                  </div>
                  <SectionIconButton
                    label={
                      instance.enabled
                        ? t("editPanel.labels.hideLayer")
                        : t("editPanel.labels.showLayer")
                    }
                    disabled={busy}
                    onClick={() =>
                      void editNativeFill(instance.id, {
                        kind: "set-instance",
                        instanceId: instance.id,
                        enabled: !instance.enabled,
                      })
                    }
                  >
                    {instance.enabled ? <EyeOpenIcon /> : <EyeClosedIcon />}
                  </SectionIconButton>
                  <SectionIconButton
                    label={t("editPanel.labels.removeLayer")}
                    disabled={busy}
                    onClick={() =>
                      void editNativeFill(instance.id, {
                        kind: "remove",
                        instanceId: instance.id,
                      })
                    }
                  >
                    <MinusIcon />
                  </SectionIconButton>
                </div>
                <InspectorControlPopoverContent
                  title={title}
                  icon={<IconWaveSine />}
                  onClose={() => setNativeControlsOpenId(null)}
                  className="w-[min(320px,calc(100vw-2rem))]"
                  bodyClassName="max-h-[70vh] overflow-y-auto p-0"
                >
                  {shaderContext ? (
                    <NativeShaderPanel
                      context={shaderContext}
                      placement="fill"
                      instanceId={instance.id}
                      showCatalog={false}
                      showRemoveButton={false}
                      renderColorPicker={renderNativeColorPicker}
                    />
                  ) : null}
                </InspectorControlPopoverContent>
              </Popover>
            );
          })}
          {readsSavedFill && savedFill.status !== "ready" ? (
            <div className="grid grid-cols-[minmax(0,1fr)_var(--control-height-3)_var(--control-height-3)] items-center gap-1">
              <div className="col-span-3 min-w-0">
                {savedFill.status === "pending" ? (
                  <Skeleton className="w-full" />
                ) : (
                  <Text as="p" role="alert" color="gray">
                    {t("common.genericError")}
                  </Text>
                )}
              </div>
            </div>
          ) : null}
          {fillShader && onRemoveShaderFill ? (
            <div className="grid grid-cols-[minmax(0,1fr)_var(--control-height-3)_var(--control-height-3)] items-center gap-1">
              <div className="col-span-2 min-w-0">
                <Input
                  readOnly
                  aria-label={fillShader.name}
                  value={fillShader.name}
                >
                  <InputSlot>
                    <IconWaveSine />
                  </InputSlot>
                </Input>
              </div>
              <SectionIconButton
                label={t("editPanel.labels.removeLayer")}
                onClick={onRemoveShaderFill}
              >
                <MinusIcon />
              </SectionIconButton>
            </div>
          ) : null}
          {hasBaseFill ? (
            <div className="grid grid-cols-[minmax(0,1fr)_var(--control-height-3)_var(--control-height-3)] items-center gap-1 relative">
              <div className="col-span-1 min-w-0">
                <ColorInput
                  label=""
                  value={fillValue}
                  onChange={(v, meta) =>
                    onStyleChange(
                      fillProperty,
                      isHidden ? gradientStopWithFillOpacity(v, 0) : v,
                      meta,
                    )
                  }
                  onChangeCancel={
                    cancelOpacityGestureOnHistoryUndo
                      ? (v) =>
                          onStyleChange(fillProperty, v, { phase: "cancel" })
                      : undefined
                  }
                  {...baseFillLayerProps}
                  allowDesignHistoryHotkeys={allowDesignHistoryHotkeys}
                  open={openFillPickerKey === `${fillStashKey}:base`}
                  onOpenChange={(open) =>
                    setFillPickerOpen(`${fillStashKey}:base`, open)
                  }
                  blendMode={
                    isVectorFillElement || isTextFillElement
                      ? undefined
                      : styles.backgroundBlendMode || "normal"
                  }
                  onBlendModeChange={
                    isVectorFillElement || isTextFillElement
                      ? undefined
                      : (v) => onStyleChange("backgroundBlendMode", v)
                  }
                  supportsLayeredFills={!isVectorFillElement}
                  singlePaint={isVectorFillElement}
                  onBackgroundImageChange={
                    isVectorFillElement
                      ? undefined
                      : commitBackgroundImageChange
                  }
                  onSolidToGradientChange={
                    isVectorFillElement
                      ? (patch) =>
                          onStyleChange(fillProperty, patch.backgroundImage)
                      : isTextFillElement
                        ? undefined
                        : (patch) => {
                            const convertedLayerKey = nextLayerKey();
                            pendingConvertedLayerRef.current = {
                              elementKey: fillStashKey,
                              key: convertedLayerKey,
                              index: backgroundLayers.length,
                              previousLayerCount: backgroundLayers.length,
                            };
                            pickerHandoffRef.current = {
                              from: `${fillStashKey}:base`,
                              to: `${fillStashKey}:${convertedLayerKey}`,
                            };
                            commitStylePatch(
                              patch,
                              onStyleChange,
                              onStylesChange,
                            );
                          }
                  }
                  onImageFillLayerChange={
                    isVectorFillElement || isTextFillElement
                      ? undefined
                      : commitImageFillPatch
                  }
                  imageFillUploadTargetKeyForSelection={
                    imageFillUploadTargetKeyForSelection
                  }
                  supportedPaintTypes={
                    isVectorFillElement
                      ? isNativeVectorFillElement
                        ? ["solid", "linear", "radial", "shader"]
                        : ["solid", "linear", "radial"]
                      : isTextFillElement
                        ? TEXT_BASE_PAINT_TYPES
                        : undefined
                  }
                  contrast={textContrast}
                  bindTokens={!isVectorFillElement}
                  boundToken={parseVarReference(authoredFillValue ?? "")?.name}
                  pickerKey={[
                    element.sourceId ??
                      element.id ??
                      element.selector ??
                      element.tagName,
                    fillProperty,
                  ].join(":")}
                  shaderContext={
                    isTextFillElement || nativeFillInstances.length > 0
                      ? undefined
                      : shaderContext
                  }
                  authoredValue={
                    authoredFillValue ? storedPaint.stops[0]!.color : undefined
                  }
                />
              </div>
              <SectionIconButton
                label={
                  isHidden
                    ? t("editPanel.labels.showLayer")
                    : t("editPanel.labels.hideLayer")
                }
                onClick={handleFillVisibilityToggle}
                activateOnPointerDown
              >
                {isHidden ? <EyeClosedIcon /> : <EyeOpenIcon />}
              </SectionIconButton>
              <SectionIconButton
                label={t("editPanel.labels.removeLayer")}
                onClick={() => {
                  commitStylePatch(
                    removeBaseFillPatch(fillProperty, element.inlineStyles),
                    onStyleChange,
                    onStylesChange,
                  );
                }}
              >
                <MinusIcon />
              </SectionIconButton>
              {!isVectorFillElement && !isTextFillElement ? (
                <div className="absolute inset-y-0 end-14 z-10 flex w-2 items-center justify-center">
                  <FieldTrailer
                    element={element}
                    overrideProperty="background-color"
                    breakpointOverrideContext={breakpointOverrideContext}
                  />
                </div>
              ) : null}
            </div>
          ) : null}
          {!isVectorFillElement
            ? backgroundLayers.map((layer, index) => {
                // A solid layer bound to a token reads as that token: the
                // swatch and field show the color it resolves to.
                const tokenLayerCss = parseTokenSolidFillLayer(layer);
                const solidFillColor =
                  parseSolidFillLayer(layer) ?? tokenLayerCss;
                const layerTokenResolution = tokenLayerCss
                  ? resolveVarColor(tokenLayerCss, tokenSource?.tokens)
                  : null;
                const layerTokenVar = tokenLayerCss
                  ? parseVarReference(tokenLayerCss)?.name
                  : undefined;
                const gradient = solidFillColor
                  ? null
                  : parseGradientLayer(layer);
                const layerKey = layerKeys[index];
                const pickerKey = `${fillStashKey}:${layerKey}`;
                const hidden = isLayerHiddenBySize(backgroundSizeLayers[index]);
                const opacity = gradient
                  ? (gradient.opacity ?? 100)
                  : solidFillColor
                    ? Math.round(
                        (parseCssColor(
                          layerTokenResolution?.kind === "color"
                            ? layerTokenResolution.css
                            : solidFillColor,
                        )?.a ?? 1) * 100,
                      )
                    : 100;
                // The field reads a fill in its own notation: a wide color as
                // written, a gradient or image by its name.
                const layerReading = layerTokenVar
                  ? readFillField({
                      paint: "solid",
                      value:
                        layerTokenResolution?.kind === "color"
                          ? layerTokenResolution.css
                          : "",
                      token: {
                        name:
                          findToken(tokenSource?.tokens, layerTokenVar)?.name ??
                          layerTokenVar,
                        unresolved: layerTokenResolution?.kind !== "color",
                      },
                    })
                  : solidFillColor
                    ? readFillField({ paint: "solid", value: solidFillColor })
                    : readFillField({
                        paint: gradient ? "gradient" : "image",
                        value: layer,
                        paintName: fillPaintName(
                          gradient ? gradient.type : "image",
                          GRADIENT_NAMES,
                        ),
                      });
                const layerOpacity = hidden ? 0 : opacity;
                const label =
                  fillFieldEditText(layerReading) ??
                  (layerReading.kind === "paint"
                    ? layerReading.text
                    : layerReading.kind === "token"
                      ? layerReading.name
                      : "");
                const replaceLayer = (
                  nextLayer: string,
                  meta?: Parameters<StyleChangeHandler>[2],
                ) => {
                  const nextLayers = [...backgroundLayers];
                  nextLayers[index] = nextLayer;
                  commitBackgroundImageChange(joinCssLayers(nextLayers), meta);
                };
                // A text layer has no solid layer to bind: its token becomes the
                // text color, as Solid does for a text fill.
                const removeLayer = (replacementColor?: string) => {
                  const patch: Record<string, string> = removeFillLayerAtIndex(
                    {
                      backgroundImage: backgroundLayers,
                      backgroundSize: backgroundSizeLayers,
                      backgroundRepeat: backgroundRepeatLayers,
                      backgroundPosition: backgroundPositionLayers,
                    },
                    index,
                  );
                  if (isTextFillElement) {
                    const remainingLayers = splitCssLayers(
                      patch.backgroundImage,
                    );
                    const hasGradient = remainingLayers.some((remainingLayer) =>
                      Boolean(parseGradientLayer(remainingLayer)),
                    );
                    patch.backgroundClip = hasGradient ? "text" : "border-box";
                    if (replacementColor) {
                      patch.color = replacementColor;
                    } else if (
                      !hasGradient &&
                      remainingLayers.length === 0 &&
                      gradient &&
                      !colorHasVisibleAlpha(fillValue)
                    ) {
                      patch.color = gradient.stops[0]?.color ?? "#000000"; // guard:allow-raw-color — preserve a concrete text paint when removing its last gradient.
                    }
                  }
                  const removedLayerKey = layerKeysRef.current.keys[index];
                  layerKeysRef.current.keys.splice(index, 1);
                  if (removedLayerKey) {
                    gradientBeforeSolidRef.current.byLayerKey.delete(
                      removedLayerKey,
                    );
                    const removedSizeKey = `${fillStashKey}:fill-size:${removedLayerKey}`;
                    setHiddenFillSizeStash((previous) => {
                      if (!(removedSizeKey in previous)) return previous;
                      const next = { ...previous };
                      delete next[removedSizeKey];
                      return next;
                    });
                  }
                  if (removedLayerKey) {
                    setOpenFillPickerKey((current) =>
                      current === `${fillStashKey}:${removedLayerKey}`
                        ? null
                        : current,
                    );
                  }
                  commitStylePatch(patch, onStyleChange, onStylesChange);
                };
                const sizeStashKey = `${fillStashKey}:fill-size:${layerKey}`;
                const setLayerHidden = (nextHidden: boolean) => {
                  if (nextHidden) {
                    const current = alignCssLayerValues(
                      backgroundSizeLayers,
                      backgroundLayers.length,
                      "auto",
                    )[index];
                    if (current && !isLayerHiddenBySize(current)) {
                      setHiddenFillSizeStash((prev) => ({
                        ...prev,
                        [sizeStashKey]: current,
                      }));
                    }
                    onStyleChange(
                      "backgroundSize",
                      withLayerSizeMarker(
                        backgroundSizeLayers,
                        backgroundLayers.length,
                        index,
                        true,
                      ),
                    );
                    return;
                  }

                  const restored = hiddenFillSizeStash[sizeStashKey];
                  setHiddenFillSizeStash((prev) => {
                    const next = { ...prev };
                    delete next[sizeStashKey];
                    return next;
                  });
                  onStyleChange(
                    "backgroundSize",
                    withLayerSizeMarker(
                      backgroundSizeLayers,
                      backgroundLayers.length,
                      index,
                      false,
                      restored,
                    ),
                  );
                };

                return (
                  <div
                    key={layerKey}
                    data-fill-layer-row=""
                    className="grid grid-cols-[minmax(0,1fr)_var(--control-height-3)_var(--control-height-3)] items-center gap-1 group relative"
                    draggable
                    {...fillDrag.getRowProps(index)}
                  >
                    <div className="absolute inset-y-0 -start-4 flex w-4 items-center">
                      <RowDragHandle
                        label={t("editPanel.labels.reorderLayer")}
                        dropIndicator={
                          fillDrag.dragIndex != null &&
                          fillDrag.overIndex === index
                            ? fillDrag.overIndex > fillDrag.dragIndex
                              ? "after"
                              : "before"
                            : null
                        }
                        {...fillDrag.getHandleProps(index)}
                      />
                    </div>
                    <div className="flex min-w-0 items-center gap-1">
                      {/* Single Popover, owned by DesignColorPicker itself
                          (via the `trigger` prop) — this row previously
                          wrapped DesignColorPicker in a *second*,
                          independent outer Popover for this custom-looking
                          trigger. Two nested popovers meant the outer one
                          opened first (showing DesignColorPicker's own
                          default trigger, requiring a second click to
                          actually reach the picker), and the outer popover's
                          dismissable layer treated clicks on the inner
                          picker's portaled content as "outside", closing
                          both popovers the instant the gradient editor was
                          touched or the fill type was switched. */}
                      <DesignColorPicker
                        key={`${layerKey}:${openFillPickerKey === pickerKey}`}
                        uploadTargetKey={imageFillUploadTargetKey(layerKey)}
                        open={openFillPickerKey === pickerKey}
                        onOpenChange={(open) => {
                          setFillPickerOpen(pickerKey, open);
                          if (
                            !open &&
                            gradientBeforeSolidRef.current.elementKey ===
                              fillStashKey
                          ) {
                            gradientBeforeSolidRef.current.byLayerKey.delete(
                              layerKey,
                            );
                          }
                        }}
                        face={{
                          reading: layerReading,
                          title:
                            layerReading.kind === "wide"
                              ? (solidFillColor ?? undefined)
                              : undefined,
                          swatch: (
                            <ColorSwatch
                              size="sm"
                              aria-hidden
                              {...colorSwatchPaintFor(
                                layerTokenResolution?.kind === "color"
                                  ? layerTokenResolution.css
                                  : layer,
                              )}
                              unresolved={
                                layerTokenVar !== undefined &&
                                layerTokenResolution?.kind !== "color"
                              }
                            />
                          ),
                          opacity: showsOpacity(layerReading, layerOpacity)
                            ? layerOpacity
                            : null,
                          ...((gradient ||
                            (solidFillColor && !layerTokenVar)) && {
                            onOpacityEdit: (edit) => {
                              if (edit.phase === "cancel") {
                                const base =
                                  opacityPreviewBaseRef.current.get(pickerKey);
                                opacityPreviewBaseRef.current.delete(pickerKey);
                                if (base !== undefined) {
                                  replaceLayer(base, { phase: "cancel" });
                                }
                                return;
                              }
                              if (
                                !opacityPreviewBaseRef.current.has(pickerKey)
                              ) {
                                opacityPreviewBaseRef.current.set(
                                  pickerKey,
                                  layer,
                                );
                              }
                              if (edit.phase === "commit") {
                                opacityPreviewBaseRef.current.delete(pickerKey);
                              }
                              const next = Math.round(edit.value);
                              const nextLayer = gradient
                                ? buildGradientLayer(
                                    gradient.type,
                                    gradient.stops,
                                    gradient.prefix,
                                    next,
                                  )
                                : buildSolidFillLayer(
                                    withCssColorOpacity(
                                      solidFillColor ?? "",
                                      next,
                                    ) ??
                                      solidFillColor ??
                                      "",
                                  );
                              replaceLayer(nextLayer, { phase: edit.phase });
                            },
                          }),
                        }}
                        className="min-w-0 flex-1"
                        tokens={tokenSource?.tokens}
                        onRequestTokens={tokenSource?.request}
                        boundToken={layerTokenVar}
                        onPickToken={
                          tokenSource
                            ? (token) => {
                                const css = tokenVarCss(token.cssVar);
                                if (isTextFillElement) removeLayer(css);
                                else replaceLayer(buildSolidFillLayer(css));
                              }
                            : undefined
                        }
                        value={solidFillColor ?? layer}
                        onPaintTypeChange={(type) => {
                          if (type === "solid") {
                            if (gradient) {
                              gradientBeforeSolidRef.current.byLayerKey.set(
                                layerKey,
                                layer,
                              );
                            }
                            const firstStop = gradient?.stops[0];
                            const firstStopColor = firstStop
                              ? parseCssColor(firstStop.color)
                              : null;
                            const solidColor = solidFillColor
                              ? solidFillColor
                              : firstStopColor && firstStop
                                ? (withCssColorOpacity(
                                    firstStop.color,
                                    ((firstStop.opacity ??
                                      firstStopColor.a * 100) *
                                      (gradient?.opacity ?? 100)) /
                                      100,
                                  ) ?? firstStop.color)
                                : cssColorOrFallback(
                                    undefined,
                                    "#000000", // guard:allow-raw-color — a missing paint restores the concrete canvas fallback.
                                  );
                            replaceLayer(buildSolidFillLayer(solidColor));
                            return true;
                          }
                          if (
                            type === "linear" ||
                            type === "radial" ||
                            type === "angular" ||
                            type === "diamond"
                          ) {
                            const storedGradient =
                              gradientBeforeSolidRef.current.elementKey ===
                              fillStashKey
                                ? gradientBeforeSolidRef.current.byLayerKey.get(
                                    layerKey,
                                  )
                                : undefined;
                            if (!storedGradient) return false;
                            const stored = parseGradientLayer(storedGradient);
                            if (!stored) return false;
                            replaceLayer(
                              stored.type === type
                                ? storedGradient
                                : buildGradientLayer(
                                    type,
                                    stored.stops,
                                    undefined,
                                    stored.opacity,
                                  ),
                            );
                            gradientBeforeSolidRef.current.byLayerKey.delete(
                              layerKey,
                            );
                            return true;
                          }
                          if (type === "none") {
                            removeLayer();
                            return true;
                          }
                          return false;
                        }}
                        onPaintValueChange={replaceLayer}
                        onChange={(nextColor) => {
                          if (solidFillColor) {
                            replaceLayer(buildSolidFillLayer(nextColor));
                            return;
                          }
                          if (!gradient) return;
                          const firstStop = gradient.stops[0];
                          if (!firstStop) return;
                          replaceLayer(
                            buildGradientLayer(
                              gradient.type,
                              [
                                { ...firstStop, color: nextColor },
                                ...gradient.stops.slice(1),
                              ],
                              gradient.prefix,
                              gradient.opacity,
                            ),
                          );
                        }}
                        onImageFillChange={
                          isTextFillElement
                            ? undefined
                            : createImageFillUploadChange(layerKey, index)
                        }
                        paintType={
                          solidFillColor ? "solid" : (gradient?.type ?? "image")
                        }
                        supportedPaintTypes={
                          isTextFillElement
                            ? TEXT_GRADIENT_PAINT_TYPES
                            : EXISTING_LAYER_PAINT_TYPES
                        }
                        shaderContext={
                          isTextFillElement ? undefined : shaderContext
                        }
                        backgroundImage={layer}
                        backgroundSize={backgroundSizeLayers[index]}
                        backgroundRepeat={backgroundRepeatLayers[index]}
                        backgroundPosition={backgroundPositionLayers[index]}
                        gradientType={gradient?.type}
                        onGradientTypeChange={(type) => {
                          if (!gradient) return;
                          replaceLayer(
                            buildGradientLayer(
                              type,
                              gradient.stops,
                              undefined,
                              gradient.opacity,
                            ),
                          );
                        }}
                        fillRows={[
                          {
                            id: `layer-${index}`,
                            label,
                            value: solidFillColor ?? layer,
                            type: solidFillColor
                              ? "solid"
                              : gradient
                                ? "gradient"
                                : "image",
                            selected: true,
                            swatch: layer,
                          },
                        ]}
                        selectedFillId={`layer-${index}`}
                      />
                    </div>
                    <SectionIconButton
                      label={
                        hidden
                          ? t("editPanel.labels.showLayer")
                          : t("editPanel.labels.hideLayer")
                      }
                      onClick={() => setLayerHidden(!hidden)}
                      activateOnPointerDown
                    >
                      {hidden ? <EyeClosedIcon /> : <EyeOpenIcon />}
                    </SectionIconButton>
                    <SectionIconButton
                      label={t("editPanel.labels.removeLayer")}
                      onClick={() => removeLayer()}
                    >
                      <MinusIcon />
                    </SectionIconButton>
                  </div>
                );
              })
            : null}
        </div>
      ) : null}
    </PanelSection>
  );
}
