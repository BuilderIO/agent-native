import { sendToAgentChat } from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import { recorder } from "@agent-native/core/client/recorder";
import {
  Button,
  ButtonLink,
  IconButton,
} from "@agent-native/toolkit/ui/base-ui/button";
import { Callout, CalloutText } from "@agent-native/toolkit/ui/base-ui/callout";
import { ColorSwatch } from "@agent-native/toolkit/ui/base-ui/color-swatch";
import {
  DesignPropertyInspector,
  DesignSelectionHeader,
} from "@agent-native/toolkit/ui/base-ui/design-property-inspector";
import { Field, FieldLabel } from "@agent-native/toolkit/ui/base-ui/field";
import { FontPicker } from "@agent-native/toolkit/ui/base-ui/font-picker";
import { Heading } from "@agent-native/toolkit/ui/base-ui/heading";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import {
  InspectorGrid,
  InspectorSelectPopup,
} from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { Switch } from "@agent-native/toolkit/ui/base-ui/switch";
import {
  SegmentedTabsList,
  SegmentedTabsTab,
  Tabs,
} from "@agent-native/toolkit/ui/base-ui/tabs";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  Tooltip,
  TooltipPopup,
  TooltipProvider,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import type { TweakDefinition } from "@shared/api";
import { alphaToOpacity, parseCssColor } from "@shared/color-utils";
import {
  listInteractionStates,
  readResolvedStateStyles,
  type InteractionState,
} from "@shared/interaction-states";
import type { LayoutGrid } from "@shared/layout-grid";
import {
  IconAngle,
  IconChevronDown,
  IconChevronRight,
  IconCode,
  IconComponents,
  IconDeviceMobile,
  IconExternalLink,
  IconPlus,
  IconRotateClockwise,
  IconTarget,
} from "@tabler/icons-react";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";
import {
  PngCaptureError,
  type PngCaptureErrorCode,
} from "@/pages/design-editor/png-export-render";
import type { EditorMode } from "@/pages/design-editor/types";

import {
  AppFrameOriginSection,
  type AppFrameOrigin,
} from "./edit-panel/app-frame-origin-section";
import { AppearanceProperties } from "./edit-panel/appearance-properties";
import {
  alpineDataValueLiteral,
  canRebuildAlpineDataLosslessly,
  elementHtmlPreview,
  highlightedHtml,
  isBooleanPropValue,
  openingTagOf,
  parseAlpineDataObject,
  replaceAlpineDataKeyValue,
  serializeAlpineDataObject,
  truncateOpeningTag,
  vscodeDeepLink,
} from "./edit-panel/code-inspect-helpers";
import { CodeSection, type CodeSectionProps } from "./edit-panel/code-section";
import {
  ComponentSection,
  type RuntimeComponentDetails,
} from "./edit-panel/component-section";
import {
  DesignSystemSection,
  type DesignSystemSectionProps,
} from "./edit-panel/design-system-section";
import {
  type DocumentColorSourceFile,
  type SelectionColorValue,
  type SelectionColorScope,
  selectionColorValues,
} from "./edit-panel/document-colors";
import { EffectsProperties } from "./edit-panel/effects-properties";
import {
  elementHasComponentAnnotation,
  inspectorObjectTitle,
  isBoxlessText,
  isLineElement,
  isContainerElement,
  isTextElement,
  commitElementMinMax,
} from "./edit-panel/element-classification";
import {
  deriveLockedAspectSize,
  elementStableKey,
  interactionStateSelectionKey,
} from "./edit-panel/element-identity";
import {
  commitStylePatch,
  ScrubStyleInput,
} from "./edit-panel/field-primitives";
import {
  buildGradientLayer,
  defaultGradientStops,
  type FillLayerArrays,
  isLayerHiddenBySize,
  joinCssLayers,
  parseGradientLayer,
  removeFillLayerAtIndex,
  solidToGradientPatch,
  splitCssLayers,
  withLayerSizeMarker,
} from "./edit-panel/fill-gradient-helpers";
import { FillProperties } from "./edit-panel/fill-properties";
import { FramePresetsPanel } from "./edit-panel/frame-presets-panel";
import type { InspectCodeSourceLocation } from "./edit-panel/inspect-code-source";
import {
  InspectorIconButton,
  InspectorSegment,
  SectionIconButton,
} from "./edit-panel/inspector-controls";
import { InspectorProviders } from "./edit-panel/inspector-edit-context";
import {
  authoredStyleValue,
  elementWithInteractionStateStyles,
  resolveInteractionStateValue,
} from "./edit-panel/interaction-state-helpers";
import { isInteractiveElement } from "./edit-panel/interactive-element";
import { LayoutGridProperties } from "./edit-panel/layout-grid-properties";
import { LayoutGuideProperties } from "./edit-panel/layout-guide-properties";
import { LayoutContextProperties } from "./edit-panel/layout-properties";
import { LayoutSection } from "./edit-panel/layout-section";
import {
  ColorInput,
  PanelSection,
  PropInput,
} from "./edit-panel/panel-primitives";
import {
  cssColorOrFallback,
  fourValuesEqual,
  outlineOffsetForPosition,
  readStrokeOutlinePosition,
  readTextStrokeStyle,
  resolveTextStrokeColor,
  roundToOneDecimal,
  strokeHiddenByColor,
  textStrokeIsVisible,
} from "./edit-panel/position-helpers";
import {
  ScaleProperties,
  type ScaleToolControls,
} from "./edit-panel/scale-properties";
import { mixedElementFromSelection } from "./edit-panel/selection-helpers";
import { StrokeProperties } from "./edit-panel/stroke-properties";
import {
  type CapturedSelectionColorScopeIdentity,
  type BreakpointOverrideFieldContext,
  type CapturedStyleTarget,
  type ApplyLayoutFlowHandler,
  type SelectionColorChangeHandler,
  type StyleChangeHandler,
  type StyleChangeMeta,
  type StylesByTargetHandler,
  type StylesChangeHandler,
  type TrackUndoableEdit,
} from "./edit-panel/style-change-types";
import type { TextContrastContext } from "./edit-panel/text-contrast";
import {
  mergeRotationValue,
  normalizeRotationDegrees,
  sharedRotationValue,
} from "./edit-panel/transform-helpers";
import { TweakProperties } from "./edit-panel/tweak-properties";
import {
  tweaksForSelection,
  tweakTargetsForSelection,
} from "./edit-panel/tweak-scope";
import {
  displayFontFamilyName,
  FONT_FAMILY_OPTIONS,
  resolveFontFamilySelectValue,
  sortFontFamilyOptions,
} from "./edit-panel/typography-helpers";
import { TypographyProperties } from "./edit-panel/typography-properties";
import {
  ExportSettingsPanel,
  DesignColorPicker,
  SizingConstraintRows,
  SizingField,
  type ScrubInputChangeMeta,
  useExportRows,
  type ExportSettingsValue,
  type FrameSizePreset,
  InteractionStatePanel,
  type ActiveInteractionState,
  useOpenSizingConstraints,
} from "./inspector";
import { colorSwatchPaintFor } from "./inspector/color-picker-swatch";
import { readFillField, showsOpacity } from "./inspector/fill-field-reading";
import { useRemoveSavedGlslShader } from "./inspector/saved-glsl-shader";
import { readVisualScrubInputs } from "./inspector/ScrubInput";
import type { LocalhostWriteConsentPayload } from "./LocalhostWriteConsentDialog";
import { getActiveScreenIframeId } from "./multi-screen/iframe-targeting";
import type { SubtreeColorStylesRead } from "./multi-screen/read-portable-style-snapshot";
import type { ScreenHeightMode } from "./multi-screen/screen-height";
import {
  clampScreenDimension,
  type ScreenSizeConstraints,
} from "./multi-screen/screen-sizing";
import type {
  ShaderEditorContext,
  ShaderSourceEditResult,
  ShaderSourceTransform,
} from "./shader-source-coordination";
import type { StatesPanelProps } from "./StatesPanel";
import type { ElementInfo, TextEditingState } from "./types";

function elementInspectorKey(
  element: ElementInfo,
  scope: string | null | undefined,
): string {
  return `${scope || "selection"}:${elementStableKey(element)}`;
}

// guard:allow-raw-color — authored selections need a concrete CSS color fallback.
const DEFAULT_AUTHORED_COLOR = "#000000";

export {
  alpineDataValueLiteral,
  canRebuildAlpineDataLosslessly,
  elementHtmlPreview,
  isBooleanPropValue,
  openingTagOf,
  parseAlpineDataObject,
  replaceAlpineDataKeyValue,
  serializeAlpineDataObject,
  truncateOpeningTag,
};
export {
  buildGradientLayer,
  defaultGradientStops,
  isLayerHiddenBySize,
  joinCssLayers,
  parseGradientLayer,
  removeFillLayerAtIndex,
  solidToGradientPatch,
  splitCssLayers,
  withLayerSizeMarker,
  type FillLayerArrays,
};
export {
  fourValuesEqual,
  outlineOffsetForPosition,
  readStrokeOutlinePosition,
  readTextStrokeStyle,
  resolveTextStrokeColor,
  roundToOneDecimal,
  strokeHiddenByColor,
  textStrokeIsVisible,
};
export { deriveLockedAspectSize };
export { mergeRotationValue, normalizeRotationDegrees };
export { mixedElementFromSelection };
export { authoredStyleValue, resolveInteractionStateValue };
export { isTextElement };
export { ComponentSection };
export type { DocumentColorSourceFile };
export type {
  SelectionColorChangeHandler,
  SelectionColorScope,
  StyleChangeHandler,
  StyleChangeMeta,
  StylesChangeHandler,
};

export function mergeOptimisticInteractionStateStyles(
  persisted: Record<string, string> | undefined,
  pending: Record<string, string> | undefined,
): Record<string, string> | undefined {
  if (!persisted && !pending) return undefined;
  return { ...(persisted ?? {}), ...(pending ?? {}) };
}

const NO_SHADER_CONTEXT: ShaderEditorContext = {};

/**
 * The Fill section with its shader removal wired. Removing a shader fill takes
 * the shader with it: clearing the fill's color alone would leave it running.
 * The write is a hook, so it lives here and the panel needs a query client only
 * when a fill is shown.
 */
function ShaderAwareFillProperties(
  props: ComponentProps<typeof FillProperties>,
) {
  const { remove } = useRemoveSavedGlslShader(
    props.shaderContext ?? NO_SHADER_CONTEXT,
  );
  const nodeId = props.shaderContext?.nodeId;
  return (
    <FillProperties
      {...props}
      onRemoveShaderFill={nodeId ? () => void remove("fill") : undefined}
    />
  );
}

export type DesignViewMode = "single" | "overview";

const MIN_SCREEN_FRAME_SIZE_PX = 24;
const EMPTY_SCREEN_SIZE_CONSTRAINTS: ScreenSizeConstraints = {
  width: { min: null, max: null },
  height: { min: null, max: null },
};

interface EditPanelProps {
  designSystem?: DesignSystemSectionProps | undefined;
  codeSource?: CodeSectionProps | undefined;
  selectedElement: ElementInfo | null;
  selectedLayerName?: string;
  textEditingState?: TextEditingState;
  selectionHidden?: boolean;
  onToggleSelectionHidden?: () => void;
  selectedElements?: ElementInfo[];
  selectedScreenGeometry?: ScreenGeometrySelection | null;
  /** The selected screen's route, shown beside its name. */
  selectedScreenRoute?: string;
  selectedScreenLayoutGrid?: LayoutGrid | null;
  onLayoutGridChange?: (
    frameId: string,
    next: Partial<LayoutGrid> | null,
  ) => void;
  canvasBackground?: string | null;
  canvasBackgroundFallback?: string | null;
  onCanvasBackgroundChange?: (value: string, meta?: StyleChangeMeta) => void;
  onScreenGeometryChange?: (
    screenId: string,
    next: Partial<
      Pick<ScreenGeometrySelection, "x" | "y" | "width" | "height" | "rotation">
    >,
  ) => void;
  onScreenHeightModeChange?: (screenId: string, mode: ScreenHeightMode) => void;
  selectedScreenSource?: ScreenSourceSelection | null;
  sourceLocationUnavailable?: boolean;
  sourceLocationSnapshotFailed?: boolean;
  appCopies?: {
    count: number;
    justThisOne: boolean;
    onJustThisOneChange: (on: boolean) => void;
  } | null;
  localhostConnections?: LocalhostConnectionOption[];
  onScreenSourceChange?: (
    screenId: string,
    next: {
      sourceType: "static" | "url";
      url?: string;
      connectionId?: string;
    },
    onSettled?: () => void,
  ) => void;
  onScreenUrlChange?: (screenId: string, url: string) => void;
  screenSourcePending?: boolean;
  appFrameOrigin?: AppFrameOrigin;
  pageStyles?: Record<string, string>;
  selectedScreenElement?: ElementInfo | null;
  onSelectedScreenStyleChange?: StyleChangeHandler;
  onSelectedScreenStylesChange?: StylesChangeHandler;
  vectorPointRadius?: { value: number; max: number } | null;
  vectorPointSelected?: boolean;
  onVectorPointRadiusChange?: (
    value: number,
    meta?: ScrubInputChangeMeta,
  ) => void;
  selectionColorScopes?: SelectionColorScope[];
  onSelectionColorChange?: SelectionColorChangeHandler;
  onSelectionColorTarget?: (color: string) => void;
  canSelectSelectionColorTarget?: (color: string) => boolean;
  onSelectionColorPickerOpenChange?: (from: string, open: boolean) => void;
  readSubtreeColorStyles?: (element: ElementInfo) => SubtreeColorStylesRead;
  zoom?: number;
  width?: number;
  viewMode: DesignViewMode;
  mode: EditorMode;
  readOnly?: boolean;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  onStylesChangeByTarget?: StylesByTargetHandler;
  trackUndoableEdit?: TrackUndoableEdit;
  onExport?: (settings: ExportSettingsValue[]) => void;
  onRenderExportPreview?: () => Promise<Blob>;
  exporting?: boolean;
  fileId?: string;
  boardFileId?: string;
  previewFrameId?: string;
  activeContent?: string;
  pendingInteractionStateStyles?: Partial<
    Record<InteractionState, Record<string, string>>
  >;
  activeFileUpdatedAt?: string | null;
  getComponentExpectedFiles?: () => Promise<
    Array<{
      fileId: string;
      versionHash: string;
    }>
  >;
  files?: DocumentColorSourceFile[];
  designId?: string;
  onComponentPropApplied?: (
    fileId: string,
    content: string,
    updatedAt?: string,
  ) => void;
  onShaderSourceApplied?: (
    fileId: string,
    content: string,
    updatedAt?: string,
    beforeContent?: string,
  ) => void;
  /**
   * Edits a file's HTML through the editor. A shader on a frame drawn on the
   * board has to be written this way: the server's source actions cannot
   * serve the board.
   */
  onShaderSourceEdit?: (
    fileId: string,
    transform: ShaderSourceTransform,
  ) => ShaderSourceEditResult;
  onTokensApplied?: (resolvedCssVars: Record<string, string>) => void;
  statesPanelProps?: Omit<StatesPanelProps, "designId">;
  componentNodeId?: string;
  componentRuntime?: RuntimeComponentDetails;
  requestLocalhostWrite?: (opts: {
    files: string[];
    onGranted: LocalhostWriteConsentPayload["onGranted"];
    onCancel?: () => void;
  }) => void;
  componentDetailsReady?: boolean;
  componentInstanceHasLocalOverrides?: boolean;
  onResetComponentInstanceOverrides?: (nodeId: string) => void;
  onRestoreComponent?: (nodeId: string) => void;
  onGoToMainComponent?: () => void;
  componentSwapPickerRequest?: number;
  sourceCapabilities?: string[];
  onCreateComponent?: (name: string) => void;
  selectedElementAlreadyComponent?: boolean;
  defaultComponentName?: string;
  inspectCode?: InspectCodeData;
  aiActions?: ReactNode;
  /** Every tweak in the design; the panel shows the ones scoped to the selection. */
  tweaks?: readonly TweakDefinition[];
  tweakValues?: Record<string, string | number | boolean>;
  onTweakChange?: (id: string, value: string | number | boolean) => void;
  activeTool?: string;
  scaleToolControls?: ScaleToolControls;
  onCreateScreenFromPreset?: (preset: FrameSizePreset) => void;
  onDisableAutoLayout?: (nodeId: string) => void;
  onApplyLayoutFlow?: ApplyLayoutFlowHandler;
  onAlignSelection?: (
    edge: "left" | "center-h" | "right" | "top" | "center-v" | "bottom",
  ) => void;
  alignSelectionDisabled?: boolean;
  alignSelectionDisabledReason?: string;
  onDistributeSelection?: (axis: "horizontal" | "vertical") => void;
  onTidyUp?: () => void;
  onToggleAbsolutePosition?: (absolute: boolean) => void;
  tidyUpAvailable?: boolean;
  onAddAutoLayout?: () => void;
  onInteractionStateChange?: (state: ActiveInteractionState) => void;
  availableInteractionStates?: readonly InteractionState[];
  breakpointContext?: {
    breakpointWidths: readonly number[];
    baseWidthPx: number;
    activeWidthPx: number | null;
    html: string;
  };
}

export interface ScreenGeometrySelection {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Canvas degrees, clockwise; the field shows it counter-clockwise, like layer Rotation. */
  rotation?: number;
  heightMode?: ScreenHeightMode;
  sizeConstraints?: ScreenSizeConstraints;
}

export interface ScreenSourceSelection {
  sourceType: "static" | "url";
  url?: string;
  connectionId?: string;
}

export interface LocalhostConnectionOption {
  id: string;
  name?: string | null;
  devServerUrl?: string | null;
}

export interface InspectCodeData {
  html?: string | null;
  tagName?: string | null;
  id?: string | null;
  classes?: string[];
  sourceLocation?:
    | (InspectCodeSourceLocation & {
        snippet?: string;
      })
    | null;
}

function sourcePositionLabel(
  source: Pick<InspectCodeSourceLocation, "filePath" | "line" | "column">,
): string {
  if (source.line == null) return source.filePath;
  return `${source.filePath}:${source.line}${source.column == null ? "" : `:${source.column}`}`;
}

function sourcePrecisionLabel(
  method: InspectCodeSourceLocation["method"],
): string | null {
  if (method === "debug-stack") return "Runtime-transformed location"; // i18n-ignore design inspector technical provenance label
  if (
    method === "debug-source" ||
    method === "debug-stack-remapped" ||
    method === "data-attribute"
  ) {
    return "Authored source location"; // i18n-ignore design inspector technical provenance label
  }
  return null;
}

function SourceLocationSummary({
  source,
}: {
  source: InspectCodeSourceLocation;
}) {
  const precision = sourcePrecisionLabel(source.method);
  const ownerPrecision = source.owner
    ? sourcePrecisionLabel(source.owner.method)
    : null;
  return (
    <div className="space-y-1">
      <div
        className="rounded-control bg-fill-neutral px-2 py-1.5"
        title={sourcePositionLabel(source)}
      >
        <div className="flex min-w-0 items-center gap-1">
          <IconCode className="size-3 shrink-0 text-fg-subtle" />
          {source.componentName ? (
            <span className="shrink-0 font-medium text-fg">
              {source.componentName}
            </span>
          ) : null}
          <span className="min-w-0 flex-1 truncate type-code text-fg-muted">
            {sourcePositionLabel(source)}
          </span>
        </div>
        {precision ? (
          <div className="mt-0.5 pl-4 type-caption text-fg-subtle">
            {precision}
          </div>
        ) : null}
      </div>
      {source.owner ? (
        <div
          className="rounded-control border border-line-subtle px-2 py-1 type-caption text-fg-muted"
          title={sourcePositionLabel(source.owner)}
        >
          <div className="truncate">
            <span className="mr-1 font-medium text-fg-muted">
              {"Owner" /* i18n-ignore design inspector provenance label */}
            </span>
            {source.owner.componentName
              ? `${source.owner.componentName} · `
              : ""}
            <span className="font-mono">
              {sourcePositionLabel(source.owner)}
            </span>
            {source.owner.key ? ` · key ${source.owner.key}` : ""}
          </div>
          {ownerPrecision ? (
            <div className="mt-0.5 type-caption text-fg-subtle">
              {ownerPrecision}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function CreateComponentPopover({
  open,
  onOpenChange,
  defaultName,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultName: string;
  onSubmit: (name: string) => void;
}) {
  const t = useT();
  const [name, setName] = useState(defaultName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setName(defaultName);
  }, [open, defaultName]);

  const commit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    onOpenChange(false);
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <IconButton
                  type="button"
                  variant="ghost"
                  color="gray"
                  className="shrink-0"
                  aria-label={t("editPanel.sourceInspector.createComponent")}
                />
              }
            />
          }
        >
          <IconComponents />
        </TooltipTrigger>
        <TooltipPopup>
          {t("editPanel.sourceInspector.createComponent")}
        </TooltipPopup>
      </Tooltip>
      <PopoverPopup
        align="end"
        sideOffset={8}
        initialFocus={() => {
          window.requestAnimationFrame(() => inputRef.current?.select());
          return inputRef.current ?? true;
        }}
      >
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            commit();
          }}
        >
          <div className="space-y-1">
            <h3 className="type-label-strong text-fg">
              {t("editPanel.sourceInspector.createComponent")}
            </h3>
            <Text as="p" color="gray">
              {
                "Name this element so it becomes a reusable component. The agent can then extract props and replace repeated instances." /* i18n-ignore design inspector copy */
              }
            </Text>
          </div>
          <Field className="space-y-1.5">
            <FieldLabel className="type-body-small text-fg-muted">
              {"Component name" /* i18n-ignore design inspector label */}
            </FieldLabel>
            <Input
              ref={inputRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                "PrimaryButton" /* i18n-ignore design inspector placeholder */
              }
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              color="gray"
            >
              {"Cancel" /* i18n-ignore design inspector action */}
            </Button>
            <Button type="submit" disabled={!name.trim()}>
              {"Create" /* i18n-ignore design inspector action */}
            </Button>
          </div>
        </form>
      </PopoverPopup>
    </Popover>
  );
}

function InspectCodePopover({ data }: { data: InspectCodeData }) {
  const t = useT();
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <IconButton
                  type="button"
                  variant="ghost"
                  color="gray"
                  aria-label={t("editPanel.sourceInspector.inspectCode")}
                />
              }
            />
          }
        >
          <IconCode />
        </TooltipTrigger>
        <TooltipPopup>
          {t("editPanel.sourceInspector.inspectCode")}
        </TooltipPopup>
      </Tooltip>
      <PopoverPopup align="end" className="space-y-2">
        <InspectCodePopoverBody data={data} />
      </PopoverPopup>
    </Popover>
  );
}

function InspectCodePopoverBody({ data }: { data: InspectCodeData }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const html = data.html ?? "";
  const source = data.sourceLocation ?? null;
  const snippet =
    elementHtmlPreview(data) ?? source?.snippet ?? (html.trim() || null);

  const handleCopy = () => {
    if (!snippet) return;
    void navigator.clipboard
      ?.writeText(snippet)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1200);
      })
      .catch(() => {
        /* clipboard may be unavailable; ignore */
      });
  };

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="type-label-small uppercase text-fg-subtle">
          {t("editPanel.sourceInspector.inspectCode")}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleCopy}
          disabled={!snippet}
          color="gray"
        >
          {
            copied
              ? "Copied" /* i18n-ignore design inspector action */
              : "Copy" /* i18n-ignore design inspector action */
          }
        </Button>
      </div>

      {source ? <SourceLocationSummary source={source} /> : null}

      {snippet ? (
        <pre className="max-h-64 overflow-auto overscroll-contain rounded-control bg-fill-neutral p-2 type-code text-fg">
          <code>{highlightedHtml(snippet)}</code>
        </pre>
      ) : (
        <p className="px-1 py-2 text-fg-muted">
          {
            "No source available for this element." /* i18n-ignore design inspector empty */
          }
        </p>
      )}

      {source?.absolutePath ? (
        <ButtonLink
          href={vscodeDeepLink(source.absolutePath, source.line, source.column)}
          variant="outline"
          className="w-full"
        >
          <IconExternalLink />
          {t("editPanel.sourceInspector.openInVsCode")}
        </ButtonLink>
      ) : null}
    </>
  );
}

function SelectionHeader({
  element,
  layerName,
  selectedCount = 0,
  onCreateComponent,
  createComponentOpen = false,
  onCreateComponentOpenChange,
  showCreateComponentAction = true,
  defaultComponentName = "Component",
  inspectCode,
  trailing,
}: {
  element: ElementInfo | null;
  layerName?: string;
  selectedCount?: number;
  onCreateComponent?: (name: string) => void;
  createComponentOpen?: boolean;
  onCreateComponentOpenChange?: (open: boolean) => void;
  showCreateComponentAction?: boolean;
  defaultComponentName?: string;
  inspectCode?: InspectCodeData;
  trailing?: ReactNode;
}) {
  const t = useT();
  if (!element) return null;

  const title =
    selectedCount > 1
      ? `${selectedCount} selected`
      : layerName?.trim() || inspectorObjectTitle(element);
  const repeatCount =
    selectedCount > 1 ? 0 : (element.repeat?.instanceCount ?? 0);

  return (
    <DesignSelectionHeader
      data-design-inspector-header
      className="sticky top-0 z-10"
      actions={
        <div className="flex items-center gap-1">
          {showCreateComponentAction ? (
            onCreateComponent && onCreateComponentOpenChange ? (
              <CreateComponentPopover
                open={createComponentOpen}
                onOpenChange={onCreateComponentOpenChange}
                defaultName={defaultComponentName}
                onSubmit={onCreateComponent}
              />
            ) : (
              <SectionIconButton
                label={t("editPanel.sourceInspector.createComponent")}
                disabled
              >
                <IconComponents />
              </SectionIconButton>
            )
          ) : null}
          {inspectCode ? (
            <InspectCodePopover data={inspectCode} />
          ) : (
            <SectionIconButton
              label={t("editPanel.sourceInspector.inspectCode")}
              disabled
            >
              <IconCode />
            </SectionIconButton>
          )}
          {trailing}
        </div>
      }
    >
      <Heading as="h2" textStyle="label">
        {title}
      </Heading>
      {repeatCount > 1 ? (
        <span>{t("editPanel.repeatAffectsAll", { count: repeatCount })}</span>
      ) : null}
    </DesignSelectionHeader>
  );
}

function ScreenSelectionHeader({
  screen,
  route,
  trailing,
}: {
  screen: ScreenGeometrySelection;
  route?: string;
  trailing?: ReactNode;
}) {
  return (
    <DesignSelectionHeader
      data-design-inspector-header
      className="sticky top-0 z-10"
      actions={
        <div className="flex items-center gap-1">
          {route ? <span title={route}>{route}</span> : null}
          {trailing}
        </div>
      }
    >
      <Heading as="h2" textStyle="label">
        {screen.title}
      </Heading>
    </DesignSelectionHeader>
  );
}

function ScreenSizePresetPicker({
  onPick,
}: {
  onPick: (preset: FrameSizePreset) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const label = t("editPanel.framePresets.applyToFrame");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <IconButton
                  type="button"
                  variant="ghost"
                  color="gray"
                  size="sm"
                  aria-label={label}
                />
              }
            />
          }
        >
          <IconDeviceMobile />
        </TooltipTrigger>
        <TooltipPopup side="left">{label}</TooltipPopup>
      </Tooltip>
      <PopoverPopup align="end" side="left" className="p-0">
        <div className="flex max-h-80 flex-col overflow-hidden">
          <FramePresetsPanel
            onPick={(preset) => {
              onPick(preset);
              setOpen(false);
            }}
          />
        </div>
      </PopoverPopup>
    </Popover>
  );
}

function ScreenGeometryProperties({
  screen,
  onGeometryChange,
  onHeightModeChange,
  onConstraintChange,
  selectedScreenSource,
  localhostConnections = [],
  onScreenSourceChange,
  onScreenUrlChange,
  screenSourcePending = false,
}: {
  screen: ScreenGeometrySelection;
  onGeometryChange?: (
    screenId: string,
    next: Partial<
      Pick<ScreenGeometrySelection, "x" | "y" | "width" | "height" | "rotation">
    >,
  ) => void;
  onHeightModeChange?: (screenId: string, mode: ScreenHeightMode) => void;
  onConstraintChange?: (
    axis: "horizontal" | "vertical",
    kind: "min" | "max",
    value: number | null,
    meta?: StyleChangeMeta,
  ) => void;
  selectedScreenSource?: ScreenSourceSelection | null;
  localhostConnections?: LocalhostConnectionOption[];
  onScreenSourceChange?: (
    screenId: string,
    next: {
      sourceType: "static" | "url";
      url?: string;
      connectionId?: string;
    },
    onSettled?: () => void,
  ) => void;
  onScreenUrlChange?: (screenId: string, url: string) => void;
  screenSourcePending?: boolean;
}) {
  const openConstraints = useOpenSizingConstraints(screen.id);
  const t = useT();
  const noop = useCallback(() => {}, []);
  const editable = Boolean(onGeometryChange);
  const sourceEditable = Boolean(onScreenSourceChange);
  const urlEditable = sourceEditable || Boolean(onScreenUrlChange);
  const persistedSourceType = selectedScreenSource?.sourceType ?? "static";
  const showSource =
    persistedSourceType === "url" || localhostConnections.length > 0;
  const heightMode = screen.heightMode ?? "auto";
  const [sourceMode, setSourceMode] = useState<"static" | "url">(
    persistedSourceType,
  );
  const staticSourceTransitionInFlightRef = useRef(false);
  const [sourceUrlDraft, setSourceUrlDraft] = useState(
    selectedScreenSource?.url ?? "",
  );
  const [connectionDraft, setConnectionDraft] = useState(
    selectedScreenSource?.connectionId ?? "",
  );

  useEffect(() => {
    setSourceMode(persistedSourceType);
    setSourceUrlDraft(selectedScreenSource?.url ?? "");
    setConnectionDraft(selectedScreenSource?.connectionId ?? "");
  }, [
    persistedSourceType,
    screen.id,
    selectedScreenSource?.connectionId,
    selectedScreenSource?.url,
  ]);

  useEffect(() => {
    if (!screenSourcePending || persistedSourceType === "static") {
      staticSourceTransitionInFlightRef.current = false;
    }
  }, [persistedSourceType, screen.id, screenSourcePending]);

  const commitUrl = useCallback(
    (nextConnectionId = connectionDraft) => {
      const url = sourceUrlDraft.trim();
      if (!urlEditable || !url || screenSourcePending) return;
      if (onScreenUrlChange) {
        onScreenUrlChange(screen.id, url);
      } else {
        onScreenSourceChange?.(screen.id, {
          sourceType: "url",
          url,
          ...(nextConnectionId ? { connectionId: nextConnectionId } : {}),
        });
      }
    },
    [
      connectionDraft,
      onScreenUrlChange,
      onScreenSourceChange,
      screen.id,
      screenSourcePending,
      urlEditable,
      sourceUrlDraft,
    ],
  );
  const commit = useCallback(
    (
      next: Partial<
        Pick<
          ScreenGeometrySelection,
          "x" | "y" | "width" | "height" | "rotation"
        >
      >,
    ) => onGeometryChange?.(screen.id, next),
    [onGeometryChange, screen.id],
  );

  return (
    <>
      {showSource ? (
        <PanelSection title={t("editPanel.screenSource.title")}>
          <div className="flex min-w-0 flex-col gap-2">
            <Tabs
              value={sourceMode}
              onValueChange={(value) => {
                const nextMode = value as "static" | "url";
                if (nextMode === "url") {
                  setSourceMode("url");
                  return;
                }
                if (persistedSourceType === "static") {
                  setSourceMode("static");
                  return;
                }
                if (
                  screenSourcePending ||
                  staticSourceTransitionInFlightRef.current
                ) {
                  return;
                }
                staticSourceTransitionInFlightRef.current = true;
                setSourceMode("url");
                onScreenSourceChange?.(
                  screen.id,
                  { sourceType: "static" },
                  () => {
                    staticSourceTransitionInFlightRef.current = false;
                  },
                );
              }}
              className="w-full"
            >
              <SegmentedTabsList className="w-full">
                <SegmentedTabsTab
                  value="static"
                  disabled={!sourceEditable || screenSourcePending}
                >
                  {t("editPanel.positionOptions.static")}
                </SegmentedTabsTab>
                <SegmentedTabsTab
                  value="url"
                  disabled={!sourceEditable || screenSourcePending}
                >
                  {t("editPanel.screenSource.url")}
                </SegmentedTabsTab>
              </SegmentedTabsList>
            </Tabs>
            {sourceMode === "url" ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <Input
                    value={sourceUrlDraft}
                    onChange={(event) => setSourceUrlDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        commitUrl();
                      }
                      if (event.key === "Escape") {
                        setSourceUrlDraft(selectedScreenSource?.url ?? "");
                        event.currentTarget.blur();
                      }
                    }}
                    placeholder={t("editPanel.screenSource.urlPlaceholder")}
                    aria-label={t("editPanel.screenSource.urlLabel")}
                    disabled={!urlEditable || screenSourcePending}
                    className="min-w-0 flex-1"
                  />
                  <Button
                    type="button"
                    variant="soft"
                    className="shrink-0"
                    disabled={
                      !urlEditable ||
                      screenSourcePending ||
                      !sourceUrlDraft.trim()
                    }
                    onClick={() => commitUrl()}
                    color="gray"
                  >
                    {screenSourcePending
                      ? "…"
                      : t("editPanel.screenSource.update")}
                  </Button>
                </div>
                {localhostConnections.length > 1 ||
                (!selectedScreenSource?.connectionId &&
                  localhostConnections.length > 0) ? (
                  <Select
                    value={connectionDraft}
                    items={localhostConnections.map((connection) => ({
                      value: connection.id,
                      label:
                        connection.name ||
                        connection.devServerUrl ||
                        connection.id,
                    }))}
                    onValueChange={(next) => {
                      if (next === null) return;
                      setConnectionDraft(next);
                      if (persistedSourceType === "url") commitUrl(next);
                    }}
                    disabled={!sourceEditable || screenSourcePending}
                  >
                    <SelectTrigger className="w-full min-w-0">
                      <SelectValue
                        placeholder={t("editPanel.screenSource.chooseLocalApp")}
                      />
                    </SelectTrigger>
                    <InspectorSelectPopup>
                      {localhostConnections.map((connection) => (
                        <SelectItem key={connection.id} value={connection.id}>
                          {connection.name ||
                            connection.devServerUrl ||
                            connection.id}
                        </SelectItem>
                      ))}
                    </InspectorSelectPopup>
                  </Select>
                ) : null}
              </div>
            ) : null}
          </div>
        </PanelSection>
      ) : null}
      <PanelSection title={t("editPanel.sections.positionLayout")}>
        <div className="flex min-w-0 flex-col gap-1">
          <InspectorGrid className="items-center">
            <div className="min-w-0">
              <ScrubStyleInput
                label="X"
                value={`${Math.round(screen.x)}px`}
                onChange={editable ? (value) => commit({ x: value }) : noop}
                disabled={!editable}
              />
            </div>
            <div className="col-span-2 min-w-0">
              <ScrubStyleInput
                label="Y"
                value={`${Math.round(screen.y)}px`}
                onChange={editable ? (value) => commit({ y: value }) : noop}
                disabled={!editable}
              />
            </div>
          </InspectorGrid>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <InspectorGrid className="items-center">
            <div className="min-w-0">
              <ScrubStyleInput
                label="Rotation"
                ariaLabel={t("editPanel.labels.rotation")}
                tooltipLabel={t("editPanel.labels.rotation")}
                hideIcon={false}
                icon={IconAngle}
                labelClassName="[&>span]:sr-only"
                value={`${normalizeRotationDegrees(-(screen.rotation ?? 0))}deg`}
                unit="deg"
                onChange={
                  editable
                    ? (value) =>
                        commit({ rotation: normalizeRotationDegrees(-value) })
                    : noop
                }
                disabled={!editable}
              />
            </div>
            <div className="col-span-2 min-w-0">
              <InspectorSegment className="w-full">
                <InspectorIconButton
                  label={t("canvasMenu.rotateClockwise")}
                  disabled={!editable}
                  onClick={() =>
                    commit({
                      rotation: normalizeRotationDegrees(
                        (screen.rotation ?? 0) + 90,
                      ),
                    })
                  }
                >
                  <IconRotateClockwise />
                </InspectorIconButton>
              </InspectorSegment>
            </div>
          </InspectorGrid>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <InspectorGrid className="items-center">
            <div className="min-w-0">
              <SizingField
                axis="W"
                sizingAxis="horizontal"
                value="fixed"
                resolvedSize={screen.width}
                minMax={screen.sizeConstraints?.width}
                options={["fixed"]}
                disabled={!editable}
                onChange={() => {}}
                onSizeChange={
                  editable
                    ? (value) =>
                        commit({
                          width: Math.max(
                            MIN_SCREEN_FRAME_SIZE_PX,
                            clampScreenDimension(
                              value,
                              "width",
                              screen.sizeConstraints ??
                                EMPTY_SCREEN_SIZE_CONSTRAINTS,
                            ),
                          ),
                        })
                    : undefined
                }
                onAddConstraint={
                  onConstraintChange ? openConstraints.open : undefined
                }
              />
            </div>
            <div className="min-w-0">
              <SizingField
                axis="H"
                sizingAxis="vertical"
                value={heightMode === "hug" ? "hug" : "fixed"}
                resolvedSize={screen.height}
                minMax={screen.sizeConstraints?.height}
                options={["fixed", "hug"]}
                autoMode={{
                  active: heightMode === "auto",
                  label: t("editPanel.alignSelfOptions.auto"),
                  onSelect: () => onHeightModeChange?.(screen.id, "auto"),
                }}
                showAdvancedOptions
                disabled={!editable}
                onChange={(mode) => {
                  if (mode === "fixed" || mode === "hug") {
                    onHeightModeChange?.(screen.id, mode);
                  }
                }}
                onSizeChange={
                  editable
                    ? (value) =>
                        commit({
                          height: Math.max(
                            MIN_SCREEN_FRAME_SIZE_PX,
                            clampScreenDimension(
                              value,
                              "height",
                              screen.sizeConstraints ??
                                EMPTY_SCREEN_SIZE_CONSTRAINTS,
                            ),
                          ),
                        })
                    : undefined
                }
                onAddConstraint={
                  onConstraintChange ? openConstraints.open : undefined
                }
              />
            </div>
            {editable ? (
              <ScreenSizePresetPicker
                onPick={(preset) =>
                  commit({ width: preset.width, height: preset.height })
                }
              />
            ) : (
              <div />
            )}
            {onConstraintChange ? (
              <SizingConstraintRows
                width={screen.sizeConstraints?.width}
                height={screen.sizeConstraints?.height}
                currentSize={{
                  horizontal: screen.width,
                  vertical: screen.height,
                }}
                openSlots={openConstraints.slots}
                onClose={openConstraints.close}
                disabled={!editable}
                onChange={onConstraintChange}
              />
            ) : null}
          </InspectorGrid>
        </div>
      </PanelSection>
    </>
  );
}

export function resolveBackgroundPanelScope(input: {
  viewMode: DesignViewMode;
  mode: EditorMode;
  readOnly: boolean;
}): "canvas" | "document" | null {
  if (input.readOnly) return null;
  if (input.viewMode === "single" && input.mode === "edit") return "document";
  return "canvas";
}

function PageProperties({
  scope,
  styles,
  onStyleChange,
  onStylesChange,
  canvasBackground,
  canvasBackgroundFallback,
  onCanvasBackgroundChange,
}: {
  scope: "canvas" | "document";
  styles: Record<string, string>;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  canvasBackground?: string | null;
  canvasBackgroundFallback?: string | null;
  onCanvasBackgroundChange?: (value: string, meta?: StyleChangeMeta) => void;
}) {
  const t = useT();
  const baseFontFamilyOptions = sortFontFamilyOptions(
    FONT_FAMILY_OPTIONS.map((option) => ({
      value: option.value,
      label:
        option.label ??
        (option.key
          ? t(`editPanel.fontFamilies.${option.key}`)
          : displayFontFamilyName(option.value)),
    })),
  );
  const fontFamily = resolveFontFamilySelectValue(styles.fontFamily);
  const fontFamilyOptions = sortFontFamilyOptions(
    FONT_FAMILY_OPTIONS.some((option) => option.value === fontFamily)
      ? baseFontFamilyOptions
      : [
          {
            value: fontFamily,
            label: displayFontFamilyName(styles.fontFamily || fontFamily),
          },
          ...baseFontFamilyOptions,
        ],
  );

  return (
    <div>
      {scope === "canvas" && onCanvasBackgroundChange ? (
        <PanelSection title={t("editPanel.sections.canvas")}>
          <ColorInput
            label={t("editPanel.labels.background")}
            value={canvasBackground ?? canvasBackgroundFallback ?? ""}
            supportedPaintTypes={["solid", "none"]}
            onChange={(value, meta) => onCanvasBackgroundChange(value, meta)}
            allowDesignHistoryHotkeys
          />
        </PanelSection>
      ) : null}
      {scope === "document" ? (
        <PanelSection title={t("editPanel.sections.page")}>
          <ColorInput
            label={t("editPanel.labels.background")}
            value={styles.backgroundColor || ""}
            onChange={(v, meta) => onStyleChange("backgroundColor", v, meta)}
            backgroundImage={styles.backgroundImage}
            backgroundSize={styles.backgroundSize}
            backgroundRepeat={styles.backgroundRepeat}
            backgroundPosition={styles.backgroundPosition}
            onBackgroundImageChange={(v) => onStyleChange("backgroundImage", v)}
            onSolidToGradientChange={(patch) =>
              commitStylePatch(patch, onStyleChange, onStylesChange)
            }
            onImageFillLayerChange={(patch) =>
              commitStylePatch(patch, onStyleChange, onStylesChange)
            }
            blendMode={styles.backgroundBlendMode || "normal"}
            onBlendModeChange={(v) => onStyleChange("backgroundBlendMode", v)}
            supportsLayeredFills
            allowDesignHistoryHotkeys
          />
          <InspectorGrid className="items-center">
            <Text as="span" color="gray" className="type-body-small">
              {t("editPanel.labels.font")}
            </Text>
            <div className="col-span-2 min-w-0">
              <FontPicker
                googleFonts
                aria-label={t("editPanel.labels.font")}
                value={fontFamily}
                options={fontFamilyOptions}
                labels={{
                  popup: t("editPanel.labels.font"),
                  search: t("root.commandSearch"),
                  catalogUnavailable: t(
                    "editPanel.fontPicker.catalogUnavailable",
                  ),
                }}
                popupProps={{ "data-design-chrome-region": "right-panel" }}
                className="w-full"
                onValueChange={(v) => onStyleChange("fontFamily", v)}
              />
            </div>
          </InspectorGrid>
          <PropInput
            label={t("editPanel.labels.baseSize")}
            value={styles.fontSize || "16px"}
            onChange={(v) => onStyleChange("fontSize", v)}
            placeholder="16px"
            defaultUnit="px"
          />
        </PanelSection>
      ) : null}
    </div>
  );
}

const EXPORT_PREVIEW_FAILURE_KEYS = {
  "no-preview": "editPanel.exportPreview.noPreview",
  "external-preview": "editPanel.exportPreview.externalPreview",
  "read-only-preview": "editPanel.exportPreview.readOnlyPreview",
  "selection-unresolved": "editPanel.exportPreview.selectionUnresolved",
  "blob-failed": "editPanel.exportPreview.failed",
} as const satisfies Record<PngCaptureErrorCode, string>;

function exportPreviewFailureKey(reason: PngCaptureErrorCode | null) {
  return reason
    ? EXPORT_PREVIEW_FAILURE_KEYS[reason]
    : ("editPanel.exportPreview.failed" as const);
}

function ExportPreview({
  element,
  onRender,
}: {
  element: ElementInfo | null;
  onRender?: () => Promise<Blob>;
}) {
  const t = useT();
  const rect = element?.boundingRect;
  const [rendered, setRendered] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const width = rendered?.width ?? rect?.width ?? null;
  const height = rendered?.height ?? rect?.height ?? null;
  const aspect =
    width != null && height != null && width > 0 && height > 0
      ? width / height
      : 1;
  const [state, setState] = useState<
    | { status: "idle" }
    | { status: "loading" }
    | { status: "ready"; url: string }
    | { status: "failed"; reason: PngCaptureErrorCode | null }
  >({ status: "idle" });

  useEffect(() => {
    if (!onRender) {
      setState({ status: "idle" });
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;
    setState({ status: "loading" });
    setRendered(null);
    void onRender()
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setState({ status: "ready", url: objectUrl });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({
          status: "failed",
          reason: error instanceof PngCaptureError ? error.code : null,
        });
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [onRender]);

  return (
    <div className="mt-1.5 rounded-control border border-line bg-fill-neutral p-3">
      <div
        className="mx-auto flex max-h-28 items-center justify-center overflow-hidden"
        style={{
          aspectRatio: aspect,
          width: aspect >= 1 ? "100%" : "auto",
          height: aspect < 1 ? "7rem" : "auto",
        }}
      >
        {state.status === "ready" ? (
          <img
            src={state.url}
            alt=""
            className="size-full object-contain"
            style={{
              imageRendering: "auto",
            }}
            onLoad={(event) =>
              setRendered({
                width: event.currentTarget.naturalWidth,
                height: event.currentTarget.naturalHeight,
              })
            }
          />
        ) : (
          <div className="flex size-full items-center justify-center rounded-control border border-line bg-surface-app px-2 text-center type-caption text-fg-muted">
            {state.status === "failed"
              ? t(exportPreviewFailureKey(state.reason))
              : t("editPanel.exportPreview.rendering")}
          </div>
        )}
      </div>
      {width != null && height != null ? (
        <p className="mt-2 text-center type-caption tabular-nums text-fg-muted">
          {Math.round(width)} × {Math.round(height)}
        </p>
      ) : null}
    </div>
  );
}

function ExportPreviewDisclosure({
  element,
  onRender,
}: {
  element: ElementInfo | null;
  onRender?: () => Promise<Blob>;
}) {
  const [open, setOpen] = useState(false);
  const label = "Preview"; // i18n-ignore design inspector label

  return (
    <div className="min-h-4">
      <Button
        type="button"
        variant="ghost"
        color="gray"
        size="sm"
        onClick={() => setOpen((shown) => !shown)}
        aria-expanded={open}
      >
        {open ? (
          <IconChevronDown />
        ) : (
          <IconChevronRight className="rtl:-scale-x-100" />
        )}
        {label}
      </Button>
      {open ? <ExportPreview element={element} onRender={onRender} /> : null}
    </div>
  );
}

const NO_SELECTION_ELEMENTS: ElementInfo[] = [];
const NO_TWEAKS: TweakDefinition[] = [];

export function withCapturedSelectionColorScopeIdentities(
  scopes: SelectionColorScope[],
  meta?: StyleChangeMeta,
): StyleChangeMeta | undefined {
  if (!meta?.requirePersistedSourceAcceptance) return meta;

  const identities: CapturedSelectionColorScopeIdentity[] = scopes
    .map(({ fileId, sourceId, selector, wholeDocument }) => ({
      fileId,
      ...(sourceId !== undefined ? { sourceId } : {}),
      ...(selector !== undefined ? { selector } : {}),
      ...(wholeDocument !== undefined ? { wholeDocument } : {}),
    }))
    .sort((left, right) => {
      const leftKey = JSON.stringify(left);
      const rightKey = JSON.stringify(right);
      return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0;
    });

  return {
    ...meta,
    capturedSelectionColorScopeIdentities: identities,
  };
}

export function SelectionColorsProperties({
  elements,
  scopes,
  onColorChange,
  onColorTarget,
  canSelectColorTarget,
  onColorPickerOpenChange,
  colors: providedColors,
  title,
  readSubtreeColorStyles,
}: {
  elements: ElementInfo[];
  scopes?: SelectionColorScope[];
  onColorChange?: SelectionColorChangeHandler;
  onColorTarget?: (color: string) => void;
  canSelectColorTarget?: (color: string) => boolean;
  onColorPickerOpenChange?: (from: string, open: boolean) => void;
  colors?: SelectionColorValue[];
  title?: string;
  readSubtreeColorStyles?: (element: ElementInfo) => SubtreeColorStylesRead;
}) {
  const [expanded, setExpanded] = useState(false);
  const t = useT();
  // Scoped reads never look at elements, which some callers rebuild per render.
  const colorElements = scopes?.length ? NO_SELECTION_ELEMENTS : elements;
  const colors = useMemo(
    () =>
      providedColors ??
      selectionColorValues(
        colorElements,
        scopes,
        expanded ? readSubtreeColorStyles : undefined,
      ),
    [providedColors, colorElements, scopes, expanded, readSubtreeColorStyles],
  );
  const onColorPickerOpenChangeRef = useRef(onColorPickerOpenChange);
  onColorPickerOpenChangeRef.current = onColorPickerOpenChange;
  const scopeIdentity = JSON.stringify({
    scopes: scopes?.map(({ fileId, sourceId, selector, wholeDocument }) => ({
      fileId,
      sourceId,
      selector,
      wholeDocument,
    })),
    elements: scopes?.length
      ? []
      : elements.map(({ sourceId, selector }) => ({ sourceId, selector })),
  });
  const [pickerSession, setPickerSession] = useState<{
    colors: SelectionColorValue[];
    from: string;
    index: number;
    value: string;
    scopeIdentity: string;
  } | null>(null);
  const pickerSessionRef = useRef<typeof pickerSession>(null);
  const activeGestureRef = useRef<{
    index: number;
    startValue: string;
    scopeIdentity: string;
  } | null>(null);
  const updatePickerSession = (next: typeof pickerSession) => {
    pickerSessionRef.current = next;
    setPickerSession(next);
  };
  useEffect(() => {
    const current = pickerSessionRef.current;
    if (current) onColorPickerOpenChangeRef.current?.(current.from, false);
    pickerSessionRef.current = null;
    setPickerSession(null);
    activeGestureRef.current = null;
  }, [scopeIdentity]);
  const visibleColors =
    pickerSession?.scopeIdentity === scopeIdentity
      ? pickerSession.colors.map((color, index) =>
          index === pickerSession.index
            ? { ...color, value: pickerSession.value }
            : color,
        )
      : colors;

  const setColorPickerOpen = (
    index: number,
    color: SelectionColorValue,
    open: boolean,
  ) => {
    if (open) {
      const next = {
        colors: colors.map((entry) => ({ ...entry })),
        from: color.value,
        index,
        value: color.value,
        scopeIdentity,
      };
      activeGestureRef.current = null;
      updatePickerSession(next);
      onColorPickerOpenChange?.(next.from, true);
      return;
    }
    const current = pickerSessionRef.current;
    if (current?.scopeIdentity !== scopeIdentity || current.index !== index) {
      return;
    }
    onColorPickerOpenChange?.(current.from, false);
    activeGestureRef.current = null;
    updatePickerSession(null);
  };

  const changeColor = (
    index: number,
    color: SelectionColorValue,
    value: string,
    phase: StyleChangeMeta["phase"],
  ) => {
    const currentSession = pickerSessionRef.current;
    const sameSession =
      currentSession?.scopeIdentity === scopeIdentity &&
      currentSession.index === index;
    if (!sameSession || !currentSession) return;
    const session = currentSession;
    const current = activeGestureRef.current;
    const sameGesture =
      current?.scopeIdentity === scopeIdentity && current.index === index;
    const closeOnRefusal = () => {
      onColorPickerOpenChangeRef.current?.(session.from, false);
      activeGestureRef.current = null;
      updatePickerSession(null);
    };
    if (phase === "preview") {
      const nextGesture = sameGesture
        ? current
        : { index, startValue: session.value, scopeIdentity };
      activeGestureRef.current = nextGesture;
      updatePickerSession({ ...session, value });
      if (onColorChange?.(session.from, value, { phase }) === false) {
        closeOnRefusal();
      }
      return;
    }
    if (onColorChange?.(session.from, value, { phase }) === false) {
      closeOnRefusal();
      return;
    }
    if (phase === "cancel") {
      updatePickerSession({
        ...session,
        value: sameGesture ? current.startValue : session.value,
      });
    } else {
      updatePickerSession({ ...session, value });
    }
    activeGestureRef.current = null;
  };
  if (!visibleColors.length) return null;

  return (
    <PanelSection
      title={
        title ?? "Selection colors" /* i18n-ignore design inspector label */
      }
    >
      {expanded ? (
        <InspectorGrid className="items-center">
          {visibleColors.map((color, index) => {
            const value = color.value;
            const parsed = parseCssColor(value);
            const opacity = parsed ? alphaToOpacity(parsed.a) : 100;
            const reading = readFillField({ paint: "solid", value });
            return (
              <div
                key={index}
                className="col-span-3 flex w-full min-w-0 items-center gap-1"
              >
                <DesignColorPicker
                  className="min-w-0 flex-1"
                  face={{
                    reading,
                    ariaLabel: value,
                    title: reading.kind === "wide" ? value : undefined,
                    swatch: (
                      <ColorSwatch
                        size="sm"
                        aria-hidden
                        {...colorSwatchPaintFor(value)}
                      />
                    ),
                    opacity: showsOpacity(reading, opacity) ? opacity : null,
                    trailing:
                      color.count && color.count > 1 ? (
                        <span className="shrink-0 tabular-nums">
                          ×{color.count}
                        </span>
                      ) : null,
                  }}
                  value={cssColorOrFallback(value, DEFAULT_AUTHORED_COLOR)}
                  open={
                    pickerSession?.scopeIdentity === scopeIdentity &&
                    pickerSession.index === index
                  }
                  onOpenChange={(open) =>
                    setColorPickerOpen(index, color, open)
                  }
                  supportedPaintTypes={["solid"]}
                  onChange={(next) =>
                    changeColor(index, color, next, "preview")
                  }
                  onChangeComplete={(next) =>
                    changeColor(index, color, next, "commit")
                  }
                  onChangeCancel={(next) =>
                    changeColor(index, color, next, "cancel")
                  }
                  allowDesignHistoryHotkeys
                  onDesignHistoryHotkey={() => {
                    if (activeGestureRef.current) return;
                    setColorPickerOpen(index, color, false);
                  }}
                  disabled={!onColorChange}
                />
                {onColorTarget && (canSelectColorTarget?.(value) ?? true) ? (
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <IconButton
                          type="button"
                          variant="ghost"
                          color="gray"
                          className="shrink-0"
                          aria-label={`${t("designEditor.keyboardShortcuts.commands.find")}: ${value}`}
                          onClick={() => onColorTarget(value)}
                        />
                      }
                    >
                      <IconTarget />
                    </TooltipTrigger>
                    <TooltipPopup side="left">
                      {t("designEditor.keyboardShortcuts.commands.find")}
                    </TooltipPopup>
                  </Tooltip>
                ) : null}
              </div>
            );
          })}
        </InspectorGrid>
      ) : (
        <InspectorGrid>
          <div className="col-span-3 min-w-0">
            <Button
              type="button"
              variant="surface"
              color="gray"
              className="w-full justify-between"
              onClick={() => setExpanded(true)}
            >
              <span className="truncate">
                {
                  "Show selection colors" /* i18n-ignore design inspector label */
                }
              </span>
              <div className="flex shrink-0 items-center -space-x-1">
                {colors.slice(0, 3).map((color, index) => (
                  <ColorSwatch
                    key={`${color.value}-${index}`}
                    size="sm"
                    aria-hidden
                    {...colorSwatchPaintFor(color.value)}
                  />
                ))}
              </div>
            </Button>
          </div>
        </InspectorGrid>
      )}
    </PanelSection>
  );
}

export const EditPanel = memo(function EditPanel({
  designSystem,
  codeSource,
  selectedElement,
  selectedLayerName,
  textEditingState,
  selectionHidden = false,
  onToggleSelectionHidden,
  selectedElements,
  selectedScreenGeometry,
  selectedScreenRoute,
  selectedScreenLayoutGrid,
  onLayoutGridChange,
  canvasBackground,
  canvasBackgroundFallback,
  onCanvasBackgroundChange,
  onScreenGeometryChange,
  onScreenHeightModeChange,
  selectedScreenSource,
  sourceLocationUnavailable = false,
  sourceLocationSnapshotFailed = false,
  appCopies,
  localhostConnections,
  onScreenSourceChange,
  onScreenUrlChange,
  screenSourcePending,
  appFrameOrigin,
  pageStyles = {},
  selectedScreenElement,
  onSelectedScreenStyleChange,
  onSelectedScreenStylesChange,
  vectorPointRadius,
  vectorPointSelected,
  onVectorPointRadiusChange,
  selectionColorScopes = [],
  onSelectionColorChange: onSelectionColorChangeProp,
  onSelectionColorTarget,
  canSelectSelectionColorTarget,
  onSelectionColorPickerOpenChange,
  readSubtreeColorStyles,
  viewMode,
  mode,
  width = 256,
  readOnly = false,
  onStyleChange: onStyleChangeProp,
  onStylesChange: onStylesChangeProp,
  onStylesChangeByTarget,
  trackUndoableEdit,
  onTokensApplied,
  onExport,
  onRenderExportPreview,
  exporting = false,
  fileId,
  boardFileId,
  previewFrameId,
  activeContent,
  pendingInteractionStateStyles,
  activeFileUpdatedAt,
  getComponentExpectedFiles,
  files,
  designId,
  onComponentPropApplied,
  onShaderSourceApplied,
  onShaderSourceEdit,
  componentNodeId,
  componentRuntime,
  requestLocalhostWrite,
  componentDetailsReady = true,
  componentInstanceHasLocalOverrides = false,
  onResetComponentInstanceOverrides,
  onRestoreComponent,
  onGoToMainComponent,
  componentSwapPickerRequest,
  sourceCapabilities = [],
  onCreateComponent,
  selectedElementAlreadyComponent = false,
  defaultComponentName = "Component",
  inspectCode,
  aiActions,
  tweaks,
  tweakValues,
  onTweakChange,
  activeTool,
  scaleToolControls,
  onCreateScreenFromPreset,
  onAlignSelection,
  alignSelectionDisabled = false,
  alignSelectionDisabledReason,
  onDistributeSelection,
  onTidyUp,
  onToggleAbsolutePosition,
  tidyUpAvailable = false,
  onAddAutoLayout,
  onDisableAutoLayout,
  onApplyLayoutFlow,
  onInteractionStateChange,
  availableInteractionStates,
  breakpointContext,
}: EditPanelProps) {
  const t = useT();
  const exportRows = useExportRows();
  const resetExportRows = exportRows.reset;
  const exportAddRef = useRef<HTMLSpanElement>(null);
  const [createComponentOpen, setCreateComponentOpen] = useState(false);
  const [interactionState, setInteractionState] =
    useState<ActiveInteractionState>(null);
  useEffect(
    () =>
      recorder.watch("inspector", () => ({
        state: interactionState ?? "default",
        fields: readVisualScrubInputs(),
      })),
    [interactionState],
  );
  const [interactionStateMenuOpen, setInteractionStateMenuOpen] =
    useState(false);

  const effectiveSelectedElements = useMemo(
    () =>
      selectedElements && selectedElements.length > 0
        ? selectedElements
        : selectedElement
          ? [selectedElement]
          : [],
    [selectedElement, selectedElements],
  );
  const capturedStyleTargets = useMemo<CapturedStyleTarget[]>(
    () =>
      effectiveSelectedElements.map((element) => ({
        fileId: element.sourceLayerIdentity?.screenId ?? "",
        layerId: element.sourceLayerIdentity?.nodeId ?? "",
        elementInfo: element,
      })),
    [effectiveSelectedElements],
  );
  const inspectorEdit = useMemo(
    () => ({
      targets: capturedStyleTargets,
      commitByTarget: interactionState ? undefined : onStylesChangeByTarget,
      trackUndoableEdit,
      onTokensApplied,
    }),
    [
      capturedStyleTargets,
      interactionState,
      onStylesChangeByTarget,
      trackUndoableEdit,
      onTokensApplied,
    ],
  );
  const sharedSelectionRotation = useMemo(
    () =>
      effectiveSelectedElements.length > 1
        ? sharedRotationValue(effectiveSelectedElements)
        : undefined,
    [effectiveSelectedElements],
  );
  const inspectorElement = useMemo(() => {
    const element =
      effectiveSelectedElements.length > 1
        ? mixedElementFromSelection(effectiveSelectedElements)
        : (effectiveSelectedElements[0] ?? null);
    if (
      !element ||
      effectiveSelectedElements.length !== 1 ||
      !(
        textEditingState?.hasRange ||
        (textEditingState?.active && textEditingState.computedStyles)
      ) ||
      !textEditingState.screenId ||
      element.sourceLayerIdentity?.screenId !== textEditingState.screenId
    ) {
      return element;
    }
    const matchesSourceId =
      !!textEditingState.sourceId &&
      [
        element.sourceLayerIdentity?.nodeId,
        element.runtimeSourceId,
        element.sourceId,
      ].includes(textEditingState.sourceId);
    const matchesSelector =
      !!textEditingState.selector &&
      [element.selector, element.runtimeSelector].includes(
        textEditingState.selector,
      );
    if (!matchesSourceId && !matchesSelector) return element;

    const computedStyles = { ...element.computedStyles };
    const inlineStyles = { ...(element.inlineStyles ?? {}) };
    delete computedStyles.resolvedLineHeightPx;
    const rangeStyles = textEditingState.computedStyles ?? {};
    Object.assign(computedStyles, rangeStyles);
    for (const property of Object.keys(rangeStyles)) {
      if (property !== "resolvedLineHeightPx") delete inlineStyles[property];
    }
    Object.assign(inlineStyles, textEditingState.inlineStyles ?? {});
    const resolvedElement = { ...element, computedStyles };
    if (Object.keys(inlineStyles).length > 0) {
      resolvedElement.inlineStyles = inlineStyles;
    } else {
      delete resolvedElement.inlineStyles;
    }
    return resolvedElement;
  }, [effectiveSelectedElements, textEditingState]);
  const selectedCount = effectiveSelectedElements.length;
  const selectedElementsKey = JSON.stringify(
    effectiveSelectedElements.map(elementStableKey),
  );
  // The shader is written into the file the element is in, which is not always
  // the active one: a frame drawn on the board lives in the board file.
  const shaderFileId =
    inspectorElement?.sourceLayerIdentity?.screenId ?? fileId;
  const shaderContext: ShaderEditorContext | undefined = useMemo(() => {
    if (!designId || !shaderFileId || selectedCount > 1) return undefined;
    // A screen deleted while selected is gone; reading it would 404.
    if (!files?.some((file) => file.id === shaderFileId)) return undefined;
    const nodeId = inspectorElement?.sourceId;
    if (!nodeId) return undefined;
    const base = {
      designId,
      fileId: shaderFileId,
      nodeId,
      selector: inspectorElement?.selector,
      onApplied: onShaderSourceApplied,
    };
    if (shaderFileId === boardFileId) {
      // The board is held by the editor and cannot be fetched or written
      // through the source actions; without the editor's edit there is no way
      // to apply a shader to it, so none is offered.
      if (!onShaderSourceEdit) return undefined;
      return {
        ...base,
        content: files?.find((file) => file.id === shaderFileId)?.content,
        editSource: (transform) => onShaderSourceEdit(shaderFileId, transform),
      };
    }
    return {
      ...base,
      content:
        shaderFileId === fileId
          ? activeContent
          : files?.find((file) => file.id === shaderFileId)?.content,
    };
  }, [
    activeContent,
    boardFileId,
    designId,
    fileId,
    files,
    selectedCount,
    shaderFileId,
    inspectorElement?.sourceId,
    inspectorElement?.selector,
    onShaderSourceApplied,
    onShaderSourceEdit,
  ]);
  const textContrastContext: TextContrastContext | undefined = useMemo(() => {
    if (selectedCount > 1 || !inspectorElement) return undefined;
    const selector =
      inspectorElement.runtimeSelector ?? inspectorElement.selector;
    const screenId = inspectorElement.sourceLayerIdentity?.screenId ?? fileId;
    if (!selector || !screenId) return undefined;
    return {
      designId,
      screenId,
      nodeId: inspectorElement.sourceId,
      selector,
    };
  }, [
    designId,
    fileId,
    inspectorElement?.runtimeSelector,
    inspectorElement?.selector,
    inspectorElement?.sourceId,
    inspectorElement?.sourceLayerIdentity?.screenId,
    selectedCount,
  ]);
  const screenShaderContext: ShaderEditorContext | undefined = useMemo(() => {
    const screenFileId = selectedScreenGeometry?.id;
    const nodeId = selectedScreenElement?.sourceId;
    if (!designId || !screenFileId || !nodeId) return undefined;
    if (!files?.some((file) => file.id === screenFileId)) return undefined;
    return {
      designId,
      fileId: screenFileId,
      nodeId,
      selector: selectedScreenElement?.selector,
      onApplied: onShaderSourceApplied,
    };
  }, [
    designId,
    files,
    selectedScreenGeometry?.id,
    selectedScreenElement?.sourceId,
    selectedScreenElement?.selector,
    onShaderSourceApplied,
  ]);
  const selectedScreenElements = useMemo(
    () => (selectedScreenElement ? [selectedScreenElement] : []),
    [selectedScreenElement],
  );
  const selectionAlreadyComponent =
    selectedCount === 1 &&
    (selectedElementAlreadyComponent ||
      elementHasComponentAnnotation(selectedElement));
  const canCreateComponent = Boolean(
    onCreateComponent &&
    selectedElement &&
    selectedCount <= 1 &&
    !selectionAlreadyComponent,
  );
  const selectedElementKey = inspectorElement
    ? interactionStateSelectionKey(inspectorElement, fileId, selectedCount)
    : "none";
  const lastInteractionStateSourceIdRef = useRef<string | null>(null);
  if (selectedCount <= 1 && inspectorElement?.sourceId) {
    lastInteractionStateSourceIdRef.current = inspectorElement.sourceId;
  }
  const backgroundPanelScope = resolveBackgroundPanelScope({
    viewMode,
    mode,
    readOnly,
  });
  const selectionHasTextElement = effectiveSelectedElements.some((element) =>
    isTextElement(element),
  );
  const selectionIsTextOnly =
    effectiveSelectedElements.length > 0 &&
    effectiveSelectedElements.every((element) => isTextElement(element));
  const selectionIsLineOnly =
    effectiveSelectedElements.length > 0 &&
    effectiveSelectedElements.every((element) => isLineElement(element));
  const selectionIsGroup =
    selectedCount === 1 && inspectorElement?.isGroup === true;
  const selectionHidesCornerRadius =
    selectionIsGroup ||
    (effectiveSelectedElements.length > 0 &&
      effectiveSelectedElements.every(
        (element) => isBoxlessText(element) || isLineElement(element),
      ));
  const selectionHasContainerElement = effectiveSelectedElements.some(
    (element) => isContainerElement(element),
  );
  useEffect(() => {
    resetExportRows();
  }, [selectedElementKey, resetExportRows]);

  useEffect(() => {
    if (!canCreateComponent) setCreateComponentOpen(false);
  }, [canCreateComponent]);

  useEffect(() => {
    setInteractionState(null);
    setInteractionStateMenuOpen(false);
    onInteractionStateChange?.(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally omits onInteractionStateChange: this only needs to fire when the SELECTION changes, not when the parent passes a new callback identity.
  }, [selectedElementKey]);

  const handleInteractionStateChange = useCallback(
    (next: ActiveInteractionState) => {
      setInteractionState(next);
      onInteractionStateChange?.(next);
    },
    [onInteractionStateChange],
  );

  const interactionStatesWithOverrides = useMemo(():
    | ReadonlySet<InteractionState>
    | undefined => {
    if (!activeContent || selectedCount > 1) return undefined;
    const nodeId = inspectorElement?.sourceId;
    if (!nodeId) return undefined;
    const states = listInteractionStates(activeContent, nodeId);
    const pendingStates = Object.entries(pendingInteractionStateStyles ?? {})
      .filter(([, styles]) => styles && Object.keys(styles).length > 0)
      .map(([state]) => state as InteractionState);
    const combined = [...states, ...pendingStates];
    return combined.length > 0 ? new Set(combined) : undefined;
  }, [
    activeContent,
    pendingInteractionStateStyles,
    selectedCount,
    inspectorElement?.sourceId,
  ]);

  const shouldRenderInteractionStatePanel = Boolean(
    (selectedCount <= 1 &&
      inspectorElement?.sourceId &&
      (isInteractiveElement(inspectorElement) ||
        (interactionStatesWithOverrides?.size ?? 0) > 0)) ||
    ((interactionState !== null || interactionStateMenuOpen) &&
      lastInteractionStateSourceIdRef.current),
  );

  const interactionStatePanel = shouldRenderInteractionStatePanel ? (
    <InteractionStatePanel
      activeState={interactionState}
      onActiveStateChange={handleInteractionStateChange}
      open={interactionStateMenuOpen}
      onOpenChange={setInteractionStateMenuOpen}
      availableStates={availableInteractionStates}
      statesWithOverrides={interactionStatesWithOverrides}
    />
  ) : null;
  // Top slot only while the layer has states to edit; otherwise the picker
  // waits below Layout instead of leading every inspector.
  const interactionStatePinned =
    !inspectorElement ||
    interactionState !== null ||
    (interactionStatesWithOverrides?.size ?? 0) > 0;

  const activeInteractionStateStyles = useMemo(():
    | Record<string, string>
    | undefined => {
    if (!activeContent || !interactionState || selectedCount > 1) {
      return undefined;
    }
    const nodeId = inspectorElement?.sourceId;
    if (!nodeId) return undefined;
    return mergeOptimisticInteractionStateStyles(
      readResolvedStateStyles(
        activeContent,
        nodeId,
        interactionState,
        breakpointContext?.activeWidthPx,
      ),
      pendingInteractionStateStyles?.[interactionState],
    );
  }, [
    activeContent,
    interactionState,
    selectedCount,
    inspectorElement?.sourceId,
    breakpointContext?.activeWidthPx,
    pendingInteractionStateStyles,
  ]);

  const stateResolvedInspectorElement = useMemo(
    () =>
      inspectorElement
        ? elementWithInteractionStateStyles(
            inspectorElement,
            activeInteractionStateStyles,
          )
        : null,
    [activeInteractionStateStyles, inspectorElement],
  );

  const inspectorElementForSections =
    stateResolvedInspectorElement ?? inspectorElement;
  const inspectorElementSectionKey = inspectorElementForSections
    ? elementInspectorKey(inspectorElementForSections, fileId)
    : "inspector";
  const componentSectionPreviewFrameId =
    previewFrameId ??
    (viewMode === "overview" && fileId && breakpointContext
      ? getActiveScreenIframeId({
          id: fileId,
          ...(breakpointContext.activeWidthPx !== null
            ? { activeBreakpointWidth: breakpointContext.activeWidthPx }
            : {}),
          breakpointWidths: [...breakpointContext.breakpointWidths],
        })
      : fileId);
  const selectedScreenElementSectionKey = selectedScreenElement
    ? elementInspectorKey(selectedScreenElement, selectedScreenGeometry?.id)
    : "selected-screen";

  const onStyleChange = useCallback<StyleChangeHandler>(
    (property, value, meta) => {
      onStyleChangeProp(
        property,
        value,
        interactionState ? { ...meta, interactionState } : meta,
      );
    },
    [onStyleChangeProp, interactionState],
  );
  const onStylesChange = useCallback<StylesChangeHandler>(
    (styles, meta) => {
      if (!onStylesChangeProp) return;
      onStylesChangeProp(
        styles,
        interactionState ? { ...meta, interactionState } : meta,
      );
    },
    [onStylesChangeProp, interactionState],
  );
  const onSelectionColorChange = useCallback<SelectionColorChangeHandler>(
    (from, to, meta) =>
      onSelectionColorChangeProp?.(
        from,
        to,
        interactionState ? { ...meta, interactionState } : meta,
      ),
    [interactionState, onSelectionColorChangeProp],
  );

  const breakpointOverrideFieldContext = useMemo(():
    | BreakpointOverrideFieldContext
    | undefined => {
    if (!breakpointContext || selectedCount > 1) return undefined;
    const nodeId = inspectorElement?.sourceId;
    return {
      nodeId,
      breakpointWidths: breakpointContext.breakpointWidths,
      baseWidthPx: breakpointContext.baseWidthPx,
      activeWidthPx: breakpointContext.activeWidthPx,
      html: breakpointContext.html,
      onReset: (property, maxWidthPx) => {
        if (!nodeId) return;
        // The reset's `value` argument is the current (post-reset) display
        // value — the base/wider-scope value the field falls back to once
        // the override is cleared — never a new value to persist; see the
        // `breakpointReset` doc on `StyleChangeMeta` for the full contract.
        const camelProperty = property.replace(
          /-([a-z])/g,
          (_, letter: string) => letter.toUpperCase(),
        );
        const fallback =
          inspectorElement?.computedStyles[property] ??
          inspectorElement?.computedStyles[camelProperty] ??
          "";
        onStyleChange(property, fallback, {
          breakpointReset: { property, maxWidthPx },
        });
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onStyleChange is a stable useCallback (see above) whose own deps already cover onStyleChangeProp/interactionState; omitting it here avoids recreating this context on every keystroke of an unrelated interaction-state toggle.
  }, [breakpointContext, selectedCount, inspectorElement]);

  const scrolledRecentlyRef = useRef(false);
  const userScrollIntentRef = useRef(false);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showFramePresets =
    !readOnly && activeTool === "frame" && Boolean(onCreateScreenFromPreset);
  const scopedTweaks = useMemo(() => {
    if (!tweaks?.length || !onTweakChange) return NO_TWEAKS;
    const targets = tweakTargetsForSelection({
      elements: effectiveSelectedElements,
      ...(fileId ? { fallbackScreenId: fileId } : {}),
      ...(selectedScreenGeometry?.id
        ? { screenId: selectedScreenGeometry.id }
        : {}),
    });
    return tweaksForSelection(
      tweaks,
      targets,
      (screenId) => files?.find((file) => file.id === screenId)?.content,
    );
  }, [
    effectiveSelectedElements,
    fileId,
    files,
    onTweakChange,
    selectedScreenGeometry,
    tweaks,
  ]);
  const tweaksSection =
    scopedTweaks.length > 0 && onTweakChange ? (
      <PanelSection title={t("designEditor.tweaks")}>
        <div
          data-design-inspector-tweaks
          className="flex min-w-0 flex-col gap-2"
        >
          <TweakProperties
            tweaks={scopedTweaks}
            values={tweakValues ?? {}}
            onChange={onTweakChange}
          />
        </div>
      </PanelSection>
    ) : null;
  return (
    <TooltipProvider delay={300} timeout={400}>
      <InspectorProviders designId={designId} edit={inspectorEdit}>
        <div
          data-design-inspector-frame
          className={cn(
            "shrink-0 bg-surface-nav",
            "relative flex h-full min-h-0 flex-col overflow-hidden",
          )}
          style={{ width, maxWidth: "100%" }}
        >
          {showFramePresets ? (
            <FramePresetsPanel
              onPick={(preset) => onCreateScreenFromPreset?.(preset)}
            />
          ) : (
            <>
              <DesignPropertyInspector
                className="min-h-0 flex-1 overscroll-contain"
                onWheelCapture={() => {
                  userScrollIntentRef.current = true;
                }}
                onTouchMoveCapture={() => {
                  userScrollIntentRef.current = true;
                }}
                onScroll={() => {
                  if (!userScrollIntentRef.current) return;
                  scrolledRecentlyRef.current = true;
                  if (scrollTimerRef.current !== null) {
                    clearTimeout(scrollTimerRef.current);
                  }
                  scrollTimerRef.current = setTimeout(() => {
                    scrolledRecentlyRef.current = false;
                    userScrollIntentRef.current = false;
                    scrollTimerRef.current = null;
                  }, 300);
                }}
                onClickCapture={(e) => {
                  if (!scrolledRecentlyRef.current) return;
                  scrolledRecentlyRef.current = false;
                  userScrollIntentRef.current = false;
                  if (scrollTimerRef.current !== null) {
                    clearTimeout(scrollTimerRef.current);
                    scrollTimerRef.current = null;
                  }
                  e.stopPropagation();
                  e.preventDefault();
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Tab") return;
                  const panel = e.currentTarget;
                  // React bubbles a portaled popover's keys (the color picker)
                  // through this handler although the popover sits outside the
                  // panel; its Tab is the popover's own.
                  if (!panel.contains(e.target as Node)) return;
                  const focusable = Array.from(
                    panel.querySelectorAll<HTMLElement>(
                      'input, button, select, textarea, [tabindex]:not([tabindex="-1"])',
                    ),
                  ).filter(
                    (el) =>
                      !el.hasAttribute("disabled") &&
                      el.tabIndex !== -1 &&
                      !el.closest('[aria-hidden="true"]'),
                  );
                  const current = document.activeElement as HTMLElement | null;
                  const idx = current ? focusable.indexOf(current) : -1;
                  const nextIdx = e.shiftKey ? idx - 1 : idx + 1;
                  const next: HTMLElement | undefined =
                    idx === -1 ? undefined : focusable[nextIdx];
                  if (!next) return;
                  e.preventDefault();
                  next.focus();
                }}
              >
                <SelectionHeader
                  element={inspectorElement}
                  layerName={selectedLayerName}
                  selectedCount={selectedCount}
                  onCreateComponent={
                    canCreateComponent ? onCreateComponent : undefined
                  }
                  createComponentOpen={createComponentOpen}
                  onCreateComponentOpenChange={setCreateComponentOpen}
                  showCreateComponentAction={!selectionAlreadyComponent}
                  defaultComponentName={defaultComponentName}
                  inspectCode={
                    inspectCode && selectedElement && selectedCount <= 1
                      ? inspectCode
                      : undefined
                  }
                />
                <>
                  {!inspectorElement && selectedScreenGeometry ? (
                    <ScreenSelectionHeader
                      screen={selectedScreenGeometry}
                      {...(selectedScreenSource?.sourceType === "url" &&
                      selectedScreenRoute !== undefined
                        ? { route: selectedScreenRoute }
                        : {})}
                    />
                  ) : null}
                  {sourceLocationSnapshotFailed ? (
                    <Callout role="status" color="warning" variant="soft">
                      <CalloutText>
                        {t("designEditor.toasts.sourceLocationSnapshotFailed")}
                      </CalloutText>
                    </Callout>
                  ) : sourceLocationUnavailable ? (
                    <Callout role="status" color="warning" variant="soft">
                      <CalloutText>
                        {t("editPanel.sourceInspector.noSourceLocations")}
                      </CalloutText>
                    </Callout>
                  ) : null}
                  {appCopies && selectedCount <= 1 ? (
                    <div className="flex items-center justify-between gap-2 border-b border-border/80 px-3 py-2 text-xs">
                      <span>
                        {t("designEditor.build.copies", {
                          count: appCopies.count,
                        })}
                      </span>
                      <Text
                        as="label"
                        className="flex shrink-0 items-center gap-1.5"
                      >
                        {t("designEditor.build.justThisOne")}
                        <Switch
                          checked={appCopies.justThisOne}
                          onCheckedChange={appCopies.onJustThisOneChange}
                        />
                      </Text>
                    </div>
                  ) : null}

                  {selectedElement?.textFromData && selectedCount <= 1 ? (
                    <div className="flex items-center justify-between gap-2 border-b border-border/80 px-3 py-2 text-xs">
                      <span>{t("designEditor.build.textFromData")}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          sendToAgentChat({
                            message: `The text of the element at ${selectedElement.textFromData} comes from data. Change it where that data is defined, not in this element.`,
                            submit: true,
                          })
                        }
                      >
                        {t("designEditor.build.askAgent")}
                      </Button>
                    </div>
                  ) : null}

                  {designId && componentNodeId && selectedCount <= 1 && (
                    <ComponentSection
                      designId={designId}
                      {...(fileId !== undefined ? { fileId } : {})}
                      {...(boardFileId !== undefined ? { boardFileId } : {})}
                      {...(componentSectionPreviewFrameId !== undefined
                        ? { previewFrameId: componentSectionPreviewFrameId }
                        : {})}
                      {...(activeContent !== undefined
                        ? { activeContent }
                        : {})}
                      {...(activeFileUpdatedAt !== undefined
                        ? { activeFileUpdatedAt }
                        : {})}
                      {...(getComponentExpectedFiles !== undefined
                        ? { getExpectedFiles: getComponentExpectedFiles }
                        : {})}
                      componentDetailsReady={componentDetailsReady}
                      nodeId={componentNodeId}
                      {...(requestLocalhostWrite !== undefined
                        ? { requestLocalhostWrite }
                        : {})}
                      hasLocalOverrides={componentInstanceHasLocalOverrides}
                      {...(componentSwapPickerRequest !== undefined
                        ? { swapPickerRequest: componentSwapPickerRequest }
                        : {})}
                      {...(onResetComponentInstanceOverrides !== undefined
                        ? {
                            onResetOverrides: () =>
                              onResetComponentInstanceOverrides(
                                componentNodeId,
                              ),
                          }
                        : {})}
                      {...(onRestoreComponent !== undefined
                        ? {
                            onRestoreComponent: () =>
                              onRestoreComponent(componentNodeId),
                          }
                        : {})}
                      {...(onGoToMainComponent !== undefined
                        ? { onGoToMainComponent }
                        : {})}
                      {...(onComponentPropApplied !== undefined
                        ? { onComponentPropApplied }
                        : {})}
                      sourceCapabilities={sourceCapabilities}
                      {...(componentRuntime !== undefined
                        ? { runtime: componentRuntime }
                        : {})}
                    />
                  )}

                  {designSystem && selectedCount <= 1 ? (
                    <DesignSystemSection {...designSystem} />
                  ) : null}

                  {codeSource && inspectorElement && selectedCount <= 1 ? (
                    <CodeSection {...codeSource} />
                  ) : null}

                  {aiActions ? (
                    <div className="border-b border-line-subtle px-2 py-1.5">
                      {aiActions}
                    </div>
                  ) : null}

                  {tweaksSection}

                  {!inspectorElement && selectedScreenGeometry ? (
                    <>
                      {appFrameOrigin ? (
                        <AppFrameOriginSection origin={appFrameOrigin} />
                      ) : null}
                      <ScreenGeometryProperties
                        screen={selectedScreenGeometry}
                        {...(!readOnly && onScreenGeometryChange !== undefined
                          ? { onGeometryChange: onScreenGeometryChange }
                          : {})}
                        {...(!readOnly && onScreenHeightModeChange !== undefined
                          ? { onHeightModeChange: onScreenHeightModeChange }
                          : {})}
                        {...(!readOnly &&
                        selectedScreenElement &&
                        onSelectedScreenStyleChange !== undefined
                          ? {
                              onConstraintChange: (
                                axis: "horizontal" | "vertical",
                                kind: "min" | "max",
                                value: number | null,
                                meta?: StyleChangeMeta,
                              ) =>
                                commitElementMinMax(
                                  axis,
                                  kind,
                                  value,
                                  onSelectedScreenStyleChange,
                                  meta,
                                ),
                            }
                          : {})}
                        {...(selectedScreenSource !== undefined
                          ? { selectedScreenSource }
                          : {})}
                        {...(localhostConnections !== undefined
                          ? { localhostConnections }
                          : {})}
                        {...(!readOnly && onScreenSourceChange !== undefined
                          ? { onScreenSourceChange }
                          : {})}
                        {...(!readOnly && onScreenUrlChange !== undefined
                          ? { onScreenUrlChange }
                          : {})}
                        {...(screenSourcePending !== undefined
                          ? { screenSourcePending }
                          : {})}
                      />
                      {onLayoutGridChange ? (
                        <LayoutGridProperties
                          grid={selectedScreenLayoutGrid ?? null}
                          readOnly={readOnly}
                          onChange={(next) =>
                            onLayoutGridChange(selectedScreenGeometry.id, next)
                          }
                        />
                      ) : null}
                      {selectedScreenElement && onSelectedScreenStyleChange ? (
                        <>
                          <LayoutContextProperties
                            key={`layout-context:${selectedScreenElementSectionKey}`}
                            element={selectedScreenElement}
                            onStyleChange={onSelectedScreenStyleChange}
                            {...(onSelectedScreenStylesChange !== undefined
                              ? {
                                  onStylesChange: onSelectedScreenStylesChange,
                                }
                              : {})}
                            {...(onDisableAutoLayout !== undefined
                              ? { onDisableAutoLayout }
                              : {})}
                            {...(onApplyLayoutFlow !== undefined
                              ? { onApplyLayoutFlow }
                              : {})}
                          />
                          <AppearanceProperties
                            key={`appearance:${selectedScreenElementSectionKey}`}
                            element={selectedScreenElement}
                            onStyleChange={onSelectedScreenStyleChange}
                            {...(onSelectedScreenStylesChange !== undefined
                              ? {
                                  onStylesChange: onSelectedScreenStylesChange,
                                }
                              : {})}
                            hidden={selectionHidden}
                            {...(onToggleSelectionHidden !== undefined
                              ? { onToggleHidden: onToggleSelectionHidden }
                              : {})}
                          />
                          <ShaderAwareFillProperties
                            key={`fill:${selectedScreenElementSectionKey}`}
                            element={selectedScreenElement}
                            uploadScopeKey={selectedScreenElementSectionKey}
                            onStyleChange={onSelectedScreenStyleChange}
                            {...(onSelectedScreenStylesChange !== undefined
                              ? {
                                  onStylesChange: onSelectedScreenStylesChange,
                                }
                              : {})}
                            {...(screenShaderContext !== undefined
                              ? { shaderContext: screenShaderContext }
                              : {})}
                          />
                          <StrokeProperties
                            key={`stroke:${selectedScreenElementSectionKey}`}
                            element={selectedScreenElement}
                            onStyleChange={onSelectedScreenStyleChange}
                            {...(onSelectedScreenStylesChange !== undefined
                              ? {
                                  onStylesChange: onSelectedScreenStylesChange,
                                }
                              : {})}
                          />
                          <EffectsProperties
                            key={`effects:${selectedScreenElementSectionKey}`}
                            element={selectedScreenElement}
                            onStyleChange={onSelectedScreenStyleChange}
                            {...(onSelectedScreenStylesChange !== undefined
                              ? {
                                  onStylesChange: onSelectedScreenStylesChange,
                                }
                              : {})}
                            {...(screenShaderContext !== undefined
                              ? { shaderContext: screenShaderContext }
                              : {})}
                          />
                          <SelectionColorsProperties
                            elements={selectedScreenElements}
                            scopes={selectionColorScopes}
                            {...(readSubtreeColorStyles !== undefined
                              ? { readSubtreeColorStyles }
                              : {})}
                            {...(onSelectionColorTarget !== undefined
                              ? { onColorTarget: onSelectionColorTarget }
                              : {})}
                            {...(canSelectSelectionColorTarget !== undefined
                              ? {
                                  canSelectColorTarget:
                                    canSelectSelectionColorTarget,
                                }
                              : {})}
                            {...(onSelectionColorPickerOpenChange !== undefined
                              ? {
                                  onColorPickerOpenChange:
                                    onSelectionColorPickerOpenChange,
                                }
                              : {})}
                            {...(!readOnly && !interactionState
                              ? { onColorChange: onSelectionColorChange }
                              : {})}
                          />
                        </>
                      ) : null}
                    </>
                  ) : null}

                  {!inspectorElement &&
                  !selectedScreenGeometry &&
                  selectionColorScopes.length > 0 ? (
                    <SelectionColorsProperties
                      elements={[]}
                      scopes={selectionColorScopes}
                      {...(onSelectionColorTarget !== undefined
                        ? { onColorTarget: onSelectionColorTarget }
                        : {})}
                      {...(canSelectSelectionColorTarget !== undefined
                        ? {
                            canSelectColorTarget: canSelectSelectionColorTarget,
                          }
                        : {})}
                      {...(onSelectionColorPickerOpenChange !== undefined
                        ? {
                            onColorPickerOpenChange:
                              onSelectionColorPickerOpenChange,
                          }
                        : {})}
                      {...(!readOnly && !interactionState
                        ? { onColorChange: onSelectionColorChange }
                        : {})}
                    />
                  ) : null}

                  {!inspectorElement &&
                  !selectedScreenGeometry &&
                  backgroundPanelScope ? (
                    <PageProperties
                      scope={backgroundPanelScope}
                      styles={pageStyles}
                      onStyleChange={onStyleChange}
                      onStylesChange={onStylesChange}
                      {...(canvasBackground !== undefined
                        ? { canvasBackground }
                        : {})}
                      {...(canvasBackgroundFallback !== undefined
                        ? { canvasBackgroundFallback }
                        : {})}
                      {...(onCanvasBackgroundChange !== undefined
                        ? { onCanvasBackgroundChange }
                        : {})}
                    />
                  ) : null}

                  {interactionStatePinned ? interactionStatePanel : null}

                  {inspectorElement && (
                    <>
                      <LayoutSection
                        key={`layout:${inspectorElementSectionKey}:${selectedElementsKey}`}
                        element={
                          stateResolvedInspectorElement ?? inspectorElement
                        }
                        selectionCount={effectiveSelectedElements.length}
                        selectedElements={effectiveSelectedElements}
                        {...(sharedSelectionRotation !== undefined
                          ? { sharedRotation: sharedSelectionRotation }
                          : {})}
                        onStyleChange={onStyleChange}
                        onStylesChange={onStylesChange}
                        {...(onApplyLayoutFlow !== undefined
                          ? { onApplyLayoutFlow }
                          : {})}
                        {...(onAlignSelection !== undefined
                          ? { onAlignSelection }
                          : {})}
                        alignSelectionDisabled={alignSelectionDisabled}
                        {...(alignSelectionDisabledReason !== undefined
                          ? { alignSelectionDisabledReason }
                          : {})}
                        {...(onDistributeSelection !== undefined
                          ? { onDistributeSelection }
                          : {})}
                        {...(onTidyUp !== undefined ? { onTidyUp } : {})}
                        {...(onToggleAbsolutePosition !== undefined
                          ? { onToggleAbsolutePosition }
                          : {})}
                        tidyUpAvailable={tidyUpAvailable}
                        {...(onAddAutoLayout !== undefined
                          ? { onAddAutoLayout }
                          : {})}
                        {...(onDisableAutoLayout !== undefined
                          ? { onDisableAutoLayout }
                          : {})}
                        {...(breakpointOverrideFieldContext !== undefined
                          ? {
                              breakpointOverrideContext:
                                breakpointOverrideFieldContext,
                            }
                          : {})}
                      />
                      {activeTool === "scale" &&
                      scaleToolControls &&
                      effectiveSelectedElements.length === 1 ? (
                        <ScaleProperties
                          key={`scale:${inspectorElementSectionKey}`}
                          element={
                            stateResolvedInspectorElement ?? inspectorElement
                          }
                          controls={scaleToolControls}
                        />
                      ) : null}
                      {interactionStatePinned ? null : interactionStatePanel}
                      <AppearanceProperties
                        key={`appearance:${inspectorElementSectionKey}`}
                        element={
                          stateResolvedInspectorElement ?? inspectorElement
                        }
                        onStyleChange={onStyleChange}
                        {...(onStylesChangeProp !== undefined
                          ? { onStylesChange }
                          : {})}
                        hidden={selectionHidden}
                        {...(onToggleSelectionHidden !== undefined
                          ? { onToggleHidden: onToggleSelectionHidden }
                          : {})}
                        {...(breakpointOverrideFieldContext !== undefined
                          ? {
                              breakpointOverrideContext:
                                breakpointOverrideFieldContext,
                            }
                          : {})}
                        {...(vectorPointRadius !== undefined
                          ? { vectorPointRadius }
                          : {})}
                        {...(vectorPointSelected !== undefined
                          ? { vectorPointSelected }
                          : {})}
                        showCornerRadius={!selectionHidesCornerRadius}
                        {...(onVectorPointRadiusChange !== undefined
                          ? { onVectorPointRadiusChange }
                          : {})}
                      />
                      {selectionHasTextElement ? (
                        <TypographyProperties
                          key={`typography:${inspectorElementSectionKey}`}
                          element={
                            stateResolvedInspectorElement ?? inspectorElement
                          }
                          isMultiSelection={
                            effectiveSelectedElements.length > 1
                          }
                          onStyleChange={onStyleChange}
                          {...(onStylesChangeProp !== undefined
                            ? { onStylesChange }
                            : {})}
                        />
                      ) : null}
                      {selectionIsGroup || selectionIsLineOnly ? null : (
                        <ShaderAwareFillProperties
                          key={`fill:${inspectorElementSectionKey}`}
                          element={
                            stateResolvedInspectorElement ?? inspectorElement
                          }
                          onStyleChange={onStyleChange}
                          onStylesChange={onStylesChange}
                          capturedStyleTargets={capturedStyleTargets}
                          {...(shaderContext !== undefined
                            ? { shaderContext }
                            : {})}
                          {...(textContrastContext !== undefined
                            ? { contrastContext: textContrastContext }
                            : {})}
                          {...(breakpointOverrideFieldContext !== undefined
                            ? {
                                breakpointOverrideContext:
                                  breakpointOverrideFieldContext,
                              }
                            : {})}
                          hideAddFill={selectionIsTextOnly}
                        />
                      )}
                      {selectionIsGroup ? null : (
                        <StrokeProperties
                          key={`stroke:${inspectorElementSectionKey}`}
                          element={
                            stateResolvedInspectorElement ?? inspectorElement
                          }
                          onStyleChange={onStyleChange}
                          onStylesChange={onStylesChange}
                          {...(breakpointOverrideFieldContext !== undefined
                            ? {
                                breakpointOverrideContext:
                                  breakpointOverrideFieldContext,
                              }
                            : {})}
                        />
                      )}
                      <EffectsProperties
                        key={`effects:${inspectorElementSectionKey}`}
                        element={
                          stateResolvedInspectorElement ?? inspectorElement
                        }
                        onStyleChange={onStyleChange}
                        onStylesChange={onStylesChange}
                        {...(shaderContext !== undefined
                          ? { shaderContext }
                          : {})}
                      />
                      <SelectionColorsProperties
                        elements={effectiveSelectedElements}
                        scopes={selectionColorScopes}
                        {...(readSubtreeColorStyles !== undefined
                          ? { readSubtreeColorStyles }
                          : {})}
                        {...(onSelectionColorTarget !== undefined
                          ? { onColorTarget: onSelectionColorTarget }
                          : {})}
                        {...(canSelectSelectionColorTarget !== undefined
                          ? {
                              canSelectColorTarget:
                                canSelectSelectionColorTarget,
                            }
                          : {})}
                        {...(onSelectionColorPickerOpenChange !== undefined
                          ? {
                              onColorPickerOpenChange:
                                onSelectionColorPickerOpenChange,
                            }
                          : {})}
                        {...(!readOnly && !interactionState
                          ? { onColorChange: onSelectionColorChange }
                          : {})}
                      />

                      {selectionHasContainerElement ? (
                        <LayoutGuideProperties
                          element={
                            stateResolvedInspectorElement ?? inspectorElement
                          }
                          onStylesChange={(patch, meta) =>
                            commitStylePatch(
                              patch,
                              onStyleChange,
                              onStylesChangeProp ? onStylesChange : undefined,
                              meta,
                            )
                          }
                        />
                      ) : null}
                    </>
                  )}
                  {/* Export acts on a selection. With nothing selected there is
                  nothing to export, so the section was pure chrome on the
                  empty-canvas panel. */}
                  {onExport && (inspectorElement || selectedScreenGeometry) ? (
                    <PanelSection
                      title={t("editPanel.sections.export")}
                      actions={
                        <span ref={exportAddRef} className="flex">
                          <SectionIconButton
                            label={t("editPanel.export.addExport")}
                            disabled={exporting}
                            onClick={exportRows.addRow}
                          >
                            <IconPlus />
                          </SectionIconButton>
                        </span>
                      }
                    >
                      {exportRows.rows.length > 0 ? (
                        <ExportSettingsPanel
                          rows={exportRows.rows}
                          onPatchRow={exportRows.patchRow}
                          onRemoveRow={exportRows.removeRow}
                          onEmptied={() =>
                            exportAddRef.current
                              ?.querySelector("button")
                              ?.focus()
                          }
                          layerName={
                            selectedLayerName?.trim() ||
                            (inspectorElement
                              ? inspectorObjectTitle(inspectorElement)
                              : "")
                          }
                          selectionCount={selectedCount}
                          formats={["png", "jpg", "webp", "svg", "pdf"]}
                          exporting={exporting}
                          onExport={onExport}
                          preview={
                            <ExportPreviewDisclosure
                              key={`${selectedElementKey}:preview`}
                              element={inspectorElement}
                              {...(onRenderExportPreview !== undefined
                                ? { onRender: onRenderExportPreview }
                                : {})}
                            />
                          }
                        />
                      ) : null}
                    </PanelSection>
                  ) : null}
                </>
              </DesignPropertyInspector>
            </>
          )}
        </div>
      </InspectorProviders>
    </TooltipProvider>
  );
});
