import type { Declaration, Root, Rule } from "postcss";
import CssSyntaxError from "postcss/lib/css-syntax-error";
import parseCss from "postcss/lib/parse";

import {
  BORDER_AREA_FALLBACK_PROPERTIES,
  borderAreaFallback,
  borderAreaLayerIndex,
  borderAreaSupportedBranch,
} from "./border-area-fallback.js";
import {
  isSafeCssUrlReference,
  removeBreakpointMediaDeclaration,
  setBreakpointMediaDeclaration,
} from "./breakpoint-media.js";
import { parseCssColorExtended } from "./color-utils";
import {
  linkedComponentRootForNode,
  COMPONENT_ID_ATTR,
  COMPONENT_NAME_ATTR,
  COMPONENT_REF_ATTR,
  COMPONENT_PROP_PREFIX,
  componentSelectionTone,
  isComponentInstance,
  instanceFromNode,
  type ComponentInstance,
  type ComponentSelectionTone,
} from "./component-model";
import type { TailwindBreakpointPrefix } from "./design-state.js";
import {
  buildLinearGradientDef,
  buildRadialGradientDef,
  parseComputedLinearGradient,
  parseComputedRadialGradient,
  resolveRadialGradientGeometry,
  type FigmaSvgColorStop,
} from "./figma-svg-scene";
import {
  ensureGroupRuntime,
  MEASURED_FLOW_GROUP_ATTR,
} from "./group-runtime.js";
import { isStandaloneHttpUrl } from "./html-content.js";
import { resolveLayerNameAttribute } from "./layer-name.js";
import {
  joinFlowPatch,
  readLayoutModel,
  writeLayoutChange,
  type LayoutBoxModel,
  type LayoutNodeInput,
  type LayoutRect,
  type LayoutStylePatch,
} from "./layout-model";
import {
  LINE_SEGMENT_PROPERTY,
  lineSegmentPathData,
  lineSegmentViewBox,
  parseLineSegment,
} from "./line-segment";
import { pruneDeletedNativeEffects } from "./native-effect-pruning";
import {
  parsePenNodes,
  serializePenNodes,
  serializeRoundedPenPath,
  withoutVertexRadii,
} from "./pen-path";
import {
  getPropertyClasses,
  migrateMaxWidthClassBounds,
  parseClassGroups,
  parseClassToken,
  removeMaxWidthPropertyClass,
  setMaxWidthPropertyClass,
  setPropertyClass,
  removePropertyClass,
  utilityStem,
} from "./responsive-classes.js";
import { sourceEquivalentSelectorPath } from "./source-equivalent-selector";
import type { DesignSourceType } from "./source-mode";
import { commonPrefixLength, commonSuffixLength } from "./string-diff";
import { parseSvgPathData } from "./svg-path-data";
import {
  bareClassToken,
  EMPTY_STYLE_LENGTH,
  INLINE_TEXT_TAGS,
  padsBox,
  paintsBox,
  styleValueIsPresent,
  TEXT_LAYER_TAGS,
} from "./text-layer-rule";
import {
  isVectorEndpointProperty,
  isVectorEndpointStyle,
  vectorEndpointPairForPrimitive,
  vectorEndpointMarkerId,
  vectorEndpointDefsMarkup,
  VECTOR_END_ENDPOINT_PROPERTY,
  VECTOR_START_ENDPOINT_PROPERTY,
} from "./vector-endpoints.js";

export const LINKED_COMPONENT_STRUCTURE_REFUSAL =
  "Changing linked component layer structure is not supported yet.";

export const URL_BACKED_SCREEN_EDIT_REFUSAL =
  "This screen is backed by a live route URL, not editable markup — layers cannot be moved into or out of it. Edit the running app's source instead.";

export type CodeLayerSourceKind =
  | "design-file"
  | "inline-html"
  | "local-file"
  | "remote-url";

export interface CodeLayerSource {
  kind: CodeLayerSourceKind;
  sourceType?: DesignSourceType;
  designId?: string;
  fileId?: string;
  filename?: string;
  path?: string;
  url?: string;
  connectionId?: string;
  routeId?: string;
  artboardId?: string;
  bridgeUrl?: string;
  revision?: string;
}

export interface CodeLayerSourceEdit {
  start: number;
  end: number;
  insertedLength: number;
}

export function mapCodeLayerSourceOffsetThroughEdits(
  sourceOffset: number,
  edits: readonly CodeLayerSourceEdit[],
): number | null {
  let offset = sourceOffset;
  for (const edit of edits) {
    if (edit.start <= offset && offset < edit.end) return null;
    if (edit.end <= offset) {
      offset += edit.insertedLength - (edit.end - edit.start);
    }
  }
  return offset;
}

export interface CodeLayerSourceSpan {
  start: number;
  end: number;
  openStart: number;
  openEnd: number;
  contentStart?: number;
  contentEnd?: number;
  closeStart?: number;
  closeEnd?: number;
}

export type VisualStyleProperty =
  | "width"
  | "height"
  | "min-width"
  | "max-width"
  | "min-height"
  | "max-height"
  | "left"
  | "top"
  | "right"
  | "bottom"
  | "inset"
  | "position"
  | "display"
  | "color"
  | "background"
  | "background-clip"
  | "background-color"
  | "background-image"
  | "background-size"
  | "background-repeat"
  | "background-position"
  | "-webkit-background-clip"
  | "-webkit-box-orient"
  | "-webkit-line-clamp"
  | "background-blend-mode"
  | "-webkit-text-fill-color"
  | "fill"
  | "fill-opacity"
  | "opacity"
  | "mix-blend-mode"
  | "font-size"
  | "font-weight"
  | "font-family"
  | "font-style"
  | "object-fit"
  | "letter-spacing"
  | "word-spacing"
  | "line-height"
  | "--agent-native-truncate-original-display"
  | "--agent-native-truncate-original-overflow"
  | "text-align"
  | "text-decoration"
  | "text-transform"
  | "white-space"
  | "overflow"
  | "overflow-x"
  | "overflow-y"
  | "text-overflow"
  | "border"
  | "border-width"
  | "border-style"
  | "border-color"
  | "--an-css-border-gradient"
  | "border-radius"
  | "border-top-left-radius"
  | "border-top-right-radius"
  | "border-bottom-left-radius"
  | "border-bottom-right-radius"
  | "stroke"
  | "stroke-width"
  | "stroke-opacity"
  | "stroke-dasharray"
  | "stroke-dashoffset"
  | "stroke-linecap"
  | "stroke-linejoin"
  | "stroke-miterlimit"
  | "--an-vector-stroke-position"
  | "--an-vector-start-point"
  | "--an-vector-end-point"
  | "--an-line-segment"
  | "outline"
  | "outline-width"
  | "outline-style"
  | "outline-color"
  | "outline-offset"
  | "-webkit-text-stroke-width"
  | "-webkit-text-stroke-color"
  | "box-shadow"
  | "text-shadow"
  | "filter"
  | "backdrop-filter"
  | "transform"
  | "transform-origin"
  | "transform-box"
  | "rotate"
  | "scale"
  | "translate"
  | "padding"
  | "padding-top"
  | "padding-right"
  | "padding-bottom"
  | "padding-left"
  | "margin"
  | "margin-top"
  | "margin-right"
  | "margin-bottom"
  | "margin-left"
  | "gap"
  | "row-gap"
  | "column-gap"
  | "flex"
  | "flex-direction"
  | "flex-wrap"
  | "flex-grow"
  | "flex-shrink"
  | "flex-basis"
  | "order"
  | "align-self"
  | "align-items"
  | "place-items"
  | "align-content"
  | "justify-content"
  | "justify-items"
  | "justify-self"
  | "grid-column"
  | "grid-row"
  | "grid-template-columns"
  | "grid-template-rows"
  | "grid-auto-flow"
  | "grid-auto-columns"
  | "grid-auto-rows"
  | "box-sizing"
  | "aspect-ratio"
  | "isolation"
  | "z-index";

export interface StyleToken {
  property: VisualStyleProperty;
  value: string;
  token: string;
  source: "inline-style" | "class";
  confidence: number;
  breakpointValues?: Partial<Record<TailwindBreakpointPrefix, string>>;
  overriddenAtPrefixes?: TailwindBreakpointPrefix[];
}

export interface LayoutContext {
  parentId?: string;
  parentSelector?: string;
  siblingIndex: number;
  nthOfType: number;
  display?: string;
  position?: string;
  width?: string;
  height?: string;
  flexDirection?: string;
  alignItems?: string;
  justifyContent?: string;
  gap?: string;
  padding?: string;
  parentDisplay?: string;
  parentFlexDirection?: string;
  parentGap?: string;
  isFlexContainer: boolean;
  isGridContainer: boolean;
}

export type EditCapability =
  | {
      kind: "style";
      properties: VisualStyleProperty[];
      confidence: number;
      reason?: string;
    }
  | {
      kind: "class";
      operations: Array<"add" | "remove" | "replace" | "set">;
      confidence: number;
      reason?: string;
    }
  | {
      kind: "responsive-class";
      prefix: TailwindBreakpointPrefix;
      operations: Array<"add" | "remove" | "replace">;
      overriddenProperties: string[];
      confidence: number;
      reason?: string;
    }
  | {
      kind: "breakpoint-style";
      maxWidthPx: number;
      operations: Array<"set" | "remove">;
      properties: string[];
      confidence: number;
      reason?: string;
    }
  | {
      kind: "text";
      operations: Array<"setTextContent">;
      confidence: number;
      reason?: string;
    }
  | {
      kind: "structure";
      operations: Array<"moveNode" | "deleteNode">;
      confidence: number;
      reason?: string;
    }
  | {
      kind: "attribute";
      operations: Array<"set">;
      confidence: number;
      reason?: string;
    };

export interface CodeLayerNode {
  id: string;
  tag: string;
  layerName: string;
  layerNameSource: "attribute" | "semantic" | "text" | "selector" | "tag";
  layerNameAttribute?: string;
  selector: string;
  selectors: string[];
  path: string;
  attributes: Record<string, string | true>;
  dataAttributes: Record<string, string>;
  classes: string[];
  textSnippet: string | null;
  paintsOwnText: boolean;
  wholeTextStyleRoot?: boolean;
  repeatXFor: string | null;
  style: Partial<Record<VisualStyleProperty | (string & {}), string>>;
  styleTokens: StyleToken[];
  parentId?: string;
  children: string[];
  layout: LayoutContext;
  capabilities: EditCapability[];
  confidence: number;
  source: CodeLayerSourceSpan | null;
  componentInstance?: ComponentInstance;
}

export interface ProjectionDiagnostic {
  severity: "info" | "warning";
  code: string;
  message: string;
  span?: { start: number; end: number };
}

export interface CodeLayerProjection {
  version: 1;
  projectionId: string;
  source: CodeLayerSource;
  rootNodeIds: string[];
  nodes: CodeLayerNode[];
  diagnostics: ProjectionDiagnostic[];
}

export type CodeLayerTreeNodeType =
  | "frame"
  | "group"
  | "component"
  | "shape"
  | "ellipse"
  | "vector"
  | "line"
  | "arrow"
  | "polygon"
  | "star"
  | "text"
  | "image"
  | "element";

export interface CodeLayerTreeNode {
  id: string;
  name: string;
  type: CodeLayerTreeNodeType;
  isNativeTextPrimitive?: boolean;
  isComponent?: boolean;
  selectionTone?: ComponentSelectionTone;
  tag: string;
  selector: string;
  detail: string;
  layout?: Pick<
    LayoutContext,
    | "display"
    | "flexDirection"
    | "alignItems"
    | "justifyContent"
    | "isFlexContainer"
    | "isGridContainer"
    | "parentDisplay"
  >;
  badge?: string;
  renamable: boolean;
  children: CodeLayerTreeNode[];
}

export interface PreviewBridgeProjectionPayload {
  type: "code-layer-projection";
  projection: CodeLayerProjection;
}

export interface PreviewBridgeSelectionPayload {
  type: "code-layer-selection";
  source: CodeLayerSource;
  nodeId?: string;
  selector?: string;
  bounds?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface PreviewBridgeEditPayload {
  type: "code-layer-edit-intent";
  source: CodeLayerSource;
  intent: EditIntent;
}

export type PreviewBridgePayload =
  | PreviewBridgeProjectionPayload
  | PreviewBridgeSelectionPayload
  | PreviewBridgeEditPayload;

export interface EditIntentTarget {
  nodeId?: string;
  selector?: string;
}

export interface StyleEditIntent {
  kind: "style";
  operation?: "set";
  target: EditIntentTarget;
  property: VisualStyleProperty | (string & {});
  value: string;
  opacity?: string;
  stroke?: string;
  strokeWidth?: string;
  strokeOpacity?: string;
  strokeDasharray?: string;
  strokeDashoffset?: string;
  strokeLinecap?: string;
  strokeLinejoin?: string;
  strokeMiterlimit?: string;
  transform?: string;
  transformOrigin?: string;
  transformBox?: string;
}

export interface StyleRemoveEditIntent {
  kind: "style";
  operation: "remove";
  target: EditIntentTarget;
  property: VisualStyleProperty | (string & {});
}

export interface ClassEditIntent {
  kind: "class";
  target: EditIntentTarget;
  operation: "add" | "remove" | "replace" | "set";
  className?: string;
  classNames?: string[];
  from?: string;
  to?: string;
}

export interface TextEditIntent {
  kind: "textContent";
  target: EditIntentTarget;
  value: string;
  html?: string;
}

export interface AttributeEditIntent {
  kind: "attribute";
  operation?: "remove";
  target: EditIntentTarget;
  name: string;
  value: string;
}

export interface DeleteNodeEditIntent {
  kind: "deleteNode";
  target: EditIntentTarget;
}

export interface MoveNodeEditIntent {
  kind: "moveNode";
  target: EditIntentTarget;
  anchor: EditIntentTarget;
  placement: "before" | "after" | "inside";
}

export interface WrapNodeSizeHint {
  width: number;
  height: number;
  left?: number;
  top?: number;
  outOfFlow?: true;
}

export interface WrapNodesEditIntent {
  kind: "wrapNodes";
  targetIds: string[];
  autoLayout?: boolean;
  wrapperKind?: "group" | "frame";
  sizeHints?: Record<string, WrapNodeSizeHint>;
}

export interface BooleanSubtractEditIntent {
  kind: "booleanSubtract";
  targetIds: string[];
}

export interface UnwrapEditIntent {
  kind: "unwrap";
  targetId: string;
}

export interface AutoLayoutEditIntent {
  kind: "autoLayout";
  targetId: string;
  enabled: boolean;
  containerStyles?: Record<string, string>;
  direction?: "row" | "column";
  gap?: string;
  childRects?: Record<
    string,
    {
      x: number;
      y: number;
      width: number;
      height: number;
      box?: LayoutBoxModel;
    }
  >;
  containerRect?: { width: number; height: number };
}

export interface ResponsiveClassEditIntent {
  kind: "responsive-class";
  target: EditIntentTarget;
  prefix: TailwindBreakpointPrefix;
  operation: "add" | "remove" | "replace";
  utility?: string;
  stem?: string;
  from?: string;
  maxWidthPx?: number;
}

export interface BreakpointStyleEditIntent {
  kind: "breakpoint-style";
  target: EditIntentTarget;
  maxWidthPx: number;
  property: string;
  value?: string;
  operation?: "set" | "remove";
}

export type EditIntent =
  | StyleEditIntent
  | StyleRemoveEditIntent
  | ClassEditIntent
  | TextEditIntent
  | AttributeEditIntent
  | DeleteNodeEditIntent
  | MoveNodeEditIntent
  | WrapNodesEditIntent
  | BooleanSubtractEditIntent
  | UnwrapEditIntent
  | AutoLayoutEditIntent
  | ResponsiveClassEditIntent
  | BreakpointStyleEditIntent;

export interface EditIntentResolution {
  status: "resolved" | "conflict" | "unsupported";
  node?: CodeLayerNode;
  message?: string;
}

export interface EditIntentResolver {
  resolve(
    intent: EditIntent,
    projection: CodeLayerProjection,
  ): EditIntentResolution | Promise<EditIntentResolution>;
}

export type PatchResultStatus =
  | "applied"
  | "needsAgent"
  | "conflict"
  | "unsupported";

export interface PatchNodeSummary {
  nodeId: string;
  selector: string;
  tag: string;
  classes: string[];
  style: Partial<Record<VisualStyleProperty | (string & {}), string>>;
  textSnippet: string | null;
  paintsOwnText: boolean;
  repeatXFor: string | null;
}

export interface PatchResult {
  status: PatchResultStatus;
  source: CodeLayerSource;
  intent: EditIntent;
  target?: {
    nodeId: string;
    selector: string;
    tag: string;
  };
  capability?: EditCapability;
  before?: PatchNodeSummary;
  after?: PatchNodeSummary;
  changed: boolean;
  message?: string;
  wrapperNodeId?: string;
}

export interface ApplyVisualEditResult {
  content: string;
  projection: CodeLayerProjection;
  result: PatchResult;
}

interface ParsedAttribute {
  name: string;
  lowerName: string;
  value: string | true;
  start: number;
  end: number;
}

interface ParsedElement {
  sourceFingerprint: string;
  index: number;
  tag: string;
  start: number;
  openEnd: number;
  end: number;
  contentStart: number;
  contentEnd: number;
  closeStart?: number;
  closeEnd?: number;
  selfClosing: boolean;
  attributes: ParsedAttribute[];
  parentIndex?: number;
  childIndexes: number[];
  siblingIndex: number;
  nthOfType: number;
}

interface ProjectionBuild {
  projection: CodeLayerProjection;
  elementByNodeId: Map<string, ParsedElement>;
  elements: ParsedElement[];
  html: string;
}

const STYLE_PROPERTIES = [
  "width",
  "height",
  "min-width",
  "max-width",
  "min-height",
  "max-height",
  "left",
  "top",
  "right",
  "bottom",
  "inset",
  "position",
  "display",
  "color",
  "background",
  "background-clip",
  "background-color",
  "background-image",
  "background-size",
  "background-repeat",
  "background-position",
  "background-clip",
  "-webkit-background-clip",
  "-webkit-box-orient",
  "-webkit-line-clamp",
  "background-blend-mode",
  "fill",
  "fill-opacity",
  "opacity",
  "mix-blend-mode",
  "font-size",
  "font-weight",
  "font-family",
  "font-style",
  "letter-spacing",
  "word-spacing",
  "line-height",
  "--agent-native-truncate-original-display",
  "--agent-native-truncate-original-overflow",
  "text-align",
  "text-decoration",
  "text-transform",
  "white-space",
  "overflow",
  "overflow-x",
  "overflow-y",
  "text-overflow",
  "border",
  "border-width",
  "border-style",
  "border-color",
  "--an-css-border-gradient",
  "border-radius",
  "border-top-left-radius",
  "border-top-right-radius",
  "border-bottom-left-radius",
  "border-bottom-right-radius",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "--an-vector-stroke-position",
  "--an-vector-start-point",
  "--an-vector-end-point",
  "--an-line-segment",
  "outline",
  "outline-width",
  "outline-style",
  "outline-color",
  "outline-offset",
  "-webkit-text-stroke-width",
  "-webkit-text-stroke-color",
  "-webkit-text-fill-color",
  "box-shadow",
  "text-shadow",
  "filter",
  "backdrop-filter",
  "transform",
  "transform-origin",
  "transform-box",
  "rotate",
  "scale",
  "translate",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "gap",
  "row-gap",
  "column-gap",
  "flex",
  "flex-direction",
  "flex-wrap",
  "flex-grow",
  "flex-shrink",
  "flex-basis",
  "order",
  "align-self",
  "align-items",
  "place-items",
  "align-content",
  "justify-content",
  "justify-items",
  "justify-self",
  "grid-column",
  "grid-row",
  "grid-template-columns",
  "grid-template-rows",
  "grid-auto-flow",
  "grid-auto-columns",
  "grid-auto-rows",
  "box-sizing",
  "aspect-ratio",
  "object-fit",
  "isolation",
  "z-index",
] as const satisfies readonly VisualStyleProperty[];

const STYLE_PROPERTY_SET = new Set<string>(STYLE_PROPERTIES);

const STYLE_PROPERTY_ALIASES: Record<string, VisualStyleProperty> = {
  backgroundColor: "background-color",
  bg: "background",
  cornerRadius: "border-radius",
  dropShadow: "box-shadow",
  radius: "border-radius",
  rotation: "rotate",
  shadow: "box-shadow",
  webkitTextStrokeColor: "-webkit-text-stroke-color",
  webkitTextStrokeWidth: "-webkit-text-stroke-width",
  webkitBoxOrient: "-webkit-box-orient",
  webkitLineClamp: "-webkit-line-clamp",
};

const URL_IN_VALUE_RE =
  /\burl\s*\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]*?))\s*\)/gi;

const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const NON_VISUAL_TAGS = new Set([
  "head",
  "script",
  "style",
  "meta",
  "link",
  "source",
  "track",
  "title",
  "noscript",
]);

const UNPAINTED_SOURCE_RE =
  /<!--[\s\S]*?-->|<(script|style|noscript|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;

const SVG_RESOURCE_TAGS = new Set([
  "clippath",
  "defs",
  "filter",
  "lineargradient",
  "mask",
  "pattern",
  "radialgradient",
  "stop",
]);

const TRANSPARENT_TAGS = new Set(["template"]);

const RAW_TEXT_VISUAL_TAGS = new Set(["textarea"]);

const IMPLICIT_CLOSE_TAGS: Map<string, Set<string>> = new Map([
  ["li", new Set(["li"])],
  ["p", new Set(["p"])],
  ["td", new Set(["td", "th"])],
  ["th", new Set(["td", "th"])],
  ["tr", new Set(["tr"])],
  ["dt", new Set(["dt", "dd"])],
  ["dd", new Set(["dt", "dd"])],
  ["option", new Set(["option"])],
  ["optgroup", new Set(["optgroup"])],
]);

const DATA_SELECTOR_PRIORITY = [
  "data-agent-native-node-id",
  "data-code-layer-id",
  "data-layer-id",
  "data-builder-id",
  "data-loc",
  "data-testid",
  "data-test-id",
  "data-component",
  "data-name",
  "data-screen",
];

const STABLE_NODE_ID_ATTRIBUTES = [
  "data-agent-native-node-id",
  "data-code-layer-id",
  "data-layer-id",
  "data-builder-id",
  "data-loc",
] as const;

const SEMANTIC_LABEL_ATTRIBUTE_PRIORITY = [
  "aria-label",
  "title",
  "data-code-layer-id",
  "data-layer-id",
  "data-name",
  "data-component",
  "data-screen",
  "data-testid",
  "data-test-id",
] as const;

const IMAGE_LAYER_TAGS = new Set(["canvas", "figure", "img", "picture"]);
const SHAPE_LAYER_TAGS = new Set([
  "circle",
  "line",
  "path",
  "polygon",
  "rect",
  "svg",
]);
const COMPONENT_LAYER_TAGS = new Set(["button", "input", "select", "textarea"]);

const INLINE_TEXT_STYLE_ROOT_TAGS = new Set([
  "a",
  "abbr",
  "b",
  "br",
  "cite",
  "code",
  "em",
  "i",
  "mark",
  "small",
  "span",
  "strong",
  "sub",
  "sup",
  "time",
  "u",
  "wbr",
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "li",
  "ul",
  "ol",
  "dl",
  "dt",
  "dd",
  "label",
  "caption",
  "td",
  "th",
]);

const UTILITY_CLASS_STEMS = new Set([
  "absolute",
  "accent",
  "align",
  "animate",
  "antialiased",
  "appearance",
  "aspect",
  "auto",
  "backdrop",
  "backface",
  "basis",
  "before",
  "after",
  "bg",
  "blend",
  "block",
  "blur",
  "border",
  "bottom",
  "box",
  "break",
  "brightness",
  "capitalize",
  "caption",
  "caret",
  "clear",
  "col",
  "collapse",
  "columns",
  "contain",
  "container",
  "content",
  "contents",
  "contrast",
  "cursor",
  "dark",
  "data",
  "decoration",
  "delay",
  "diagonal",
  "divide",
  "drop",
  "duration",
  "ease",
  "empty",
  "end",
  "even",
  "fill",
  "filter",
  "first",
  "fixed",
  "flex",
  "float",
  "flow",
  "font",
  "forced",
  "from",
  "gap",
  "gradient",
  "grayscale",
  "grid",
  "group",
  "grow",
  "h",
  "hidden",
  "hue",
  "hyphens",
  "indent",
  "inline",
  "inset",
  "invert",
  "invisible",
  "isolate",
  "isolation",
  "italic",
  "items",
  "justify",
  "last",
  "leading",
  "left",
  "light",
  "line",
  "lining",
  "list",
  "lowercase",
  "ltr",
  "m",
  "marker",
  "max",
  "mb",
  "me",
  "min",
  "mix",
  "ml",
  "motion",
  "mr",
  "ms",
  "mt",
  "mx",
  "my",
  "no",
  "normal",
  "not",
  "object",
  "odd",
  "oldstyle",
  "only",
  "opacity",
  "open",
  "order",
  "ordinal",
  "origin",
  "outline",
  "overflow",
  "overline",
  "overscroll",
  "p",
  "pb",
  "pe",
  "peer",
  "perspective",
  "pl",
  "place",
  "placeholder",
  "pointer",
  "pr",
  "print",
  "proportional",
  "ps",
  "pt",
  "px",
  "py",
  "relative",
  "resize",
  "right",
  "ring",
  "rotate",
  "rounded",
  "row",
  "rtl",
  "s",
  "saturate",
  "scale",
  "scroll",
  "select",
  "selection",
  "self",
  "sepia",
  "shadow",
  "shrink",
  "size",
  "skew",
  "slashed",
  "snap",
  "space",
  "sr",
  "stacked",
  "start",
  "static",
  "sticky",
  "stroke",
  "subpixel",
  "table",
  "tabular",
  "text",
  "to",
  "top",
  "touch",
  "tracking",
  "transform",
  "transition",
  "translate",
  "truncate",
  "underline",
  "uppercase",
  "via",
  "visible",
  "visited",
  "w",
  "whitespace",
  "will",
  "z",
]);

function looksLikeUtilityClass(token: string): boolean {
  const bare = bareClassToken(token);
  if (!bare) return true;
  if (bare.includes("[") || bare.includes("/")) return true;
  return UTILITY_CLASS_STEMS.has(bare.split("-")[0] ?? "");
}

interface NodeVisualFacts {
  painted: boolean;
  padded: boolean;
  sized: boolean;
  circular: boolean;
}

function classDimension(
  classes: readonly string[],
  axis: "w" | "h",
): string | null {
  for (const token of classes) {
    const bare = bareClassToken(token);
    if (bare.startsWith(`${axis}-`)) return bare.slice(axis.length + 1);
  }
  return null;
}

function isSquare(
  classes: readonly string[],
  style: Record<string, string | undefined>,
): boolean {
  if (
    classes.some((token) => {
      const bare = bareClassToken(token);
      return bare.startsWith("size-") || bare === "aspect-square";
    })
  ) {
    return true;
  }
  const width = classDimension(classes, "w") ?? style["width"]?.trim();
  const height = classDimension(classes, "h") ?? style["height"]?.trim();
  return Boolean(width && height && width === height);
}

function classSizes(token: string): boolean {
  const bare = bareClassToken(token);
  if (/^inset(-[xy])?-/.test(bare)) return !bare.endsWith("-auto");
  const match = /^(w|h|size|min-w|min-h)-(.+)$/.exec(bare);
  if (!match) return false;
  return !["auto", "fit", "min", "max"].includes(match[2]!);
}

function visualFactsFor(node: CodeLayerNode): NodeVisualFacts {
  return visualFactsOf(node.classes, node.style);
}

function visualFactsOfElement(element: ParsedElement): NodeVisualFacts {
  return visualFactsOf(
    classList(element),
    parseStyle(attributeValue(element, "style")),
  );
}

function visualFactsOf(
  classes: readonly string[],
  rawStyle: Record<string, string | undefined> | object,
): NodeVisualFacts {
  const style = rawStyle as Record<string, string | undefined>;
  const styleValue = (property: string) => style[property];
  const painted = paintsBox(classes, styleValue);
  const padded = padsBox(classes, styleValue);
  const sized =
    classes.some(classSizes) ||
    styleValueIsPresent(style["width"], EMPTY_STYLE_LENGTH) ||
    styleValueIsPresent(style["height"], EMPTY_STYLE_LENGTH);

  const roundedFull =
    classes.some((token) => bareClassToken(token) === "rounded-full") ||
    /^(50%|9999px|9999rem)$/.test((style["border-radius"] ?? "").trim());

  return {
    painted,
    padded,
    sized,
    circular: roundedFull && isSquare(classes, style),
  };
}

function treeNodeIsComponent(node: CodeLayerNode): boolean {
  return Boolean(node.componentInstance) || COMPONENT_LAYER_TAGS.has(node.tag);
}

function hashStable(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function stableAttributeValueForNode(node: CodeLayerNode): string {
  const basis = [
    node.id,
    node.tag,
    node.path,
    node.source?.openStart ?? 0,
    node.source?.openEnd ?? 0,
  ].join(":");
  return `an-${hashStable(basis)}`;
}

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function cssEscape(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function cssIdent(value: string): string | null {
  if (/^-?[A-Za-z_][A-Za-z0-9_-]*$/.test(value)) return value;
  return null;
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function decodeBasicHtmlEntities(value: string): string {
  if (!value.includes("&")) return value;
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const codePoint = Number.parseInt(hex, 16);
      return Number.isSafeInteger(codePoint) && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : _;
    })
    .replace(/&#([0-9]+);?/g, (_, decimal: string) => {
      const codePoint = Number.parseInt(decimal, 10);
      return Number.isSafeInteger(codePoint) && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : _;
    })
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function truncateLayerName(value: string): string {
  const normalized = collapseWhitespace(decodeBasicHtmlEntities(value));
  if (normalized.length <= 72) return normalized;
  return `${normalized.slice(0, 69)}...`;
}

function prettifyIdentifier(value: string): string {
  return collapseWhitespace(
    value
      .replace(/[_-]+/g, " ")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .replace(/\b\w/g, (char) => char.toUpperCase()),
  );
}

function getAttribute(
  element: ParsedElement,
  name: string,
): ParsedAttribute | undefined {
  const lowerName = name.toLowerCase();
  return element.attributes.find((attr) => attr.lowerName === lowerName);
}

function attributeValue(element: ParsedElement, name: string): string | null {
  const value = getAttribute(element, name)?.value;
  if (typeof value === "string") return decodeBasicHtmlEntities(value);
  if (value === true) return "";
  return null;
}

function explicitLayerNameFor(element: ParsedElement): {
  name: string;
  source: CodeLayerNode["layerNameSource"];
  attribute?: string;
} | null {
  const explicit = resolveLayerNameAttribute((attribute) =>
    attributeValue(element, attribute),
  );
  return explicit
    ? {
        name: truncateLayerName(explicit.value),
        source: "attribute",
        attribute: explicit.attribute,
      }
    : null;
}

function semanticLayerNameFor(element: ParsedElement): {
  name: string;
  source: CodeLayerNode["layerNameSource"];
  attribute?: string;
} | null {
  for (const attribute of SEMANTIC_LABEL_ATTRIBUTE_PRIORITY) {
    const value = attributeValue(element, attribute);
    if (value) {
      const name =
        attribute === "aria-label" || attribute === "title"
          ? truncateLayerName(value)
          : prettifyIdentifier(value);
      if (name) return { name, source: "semantic", attribute };
    }
  }

  return null;
}

function identifierLayerNameFor(element: ParsedElement): {
  name: string;
  source: CodeLayerNode["layerNameSource"];
  attribute?: string;
} | null {
  const id = attributeValue(element, "id");
  if (id) {
    return {
      name: prettifyIdentifier(id),
      source: "selector",
      attribute: "id",
    };
  }

  const meaningfulClass = classList(element).find(
    (token) => !looksLikeUtilityClass(token),
  );
  if (meaningfulClass) {
    return { name: prettifyIdentifier(meaningfulClass), source: "selector" };
  }

  return null;
}

function fallbackTagLayerName(tag: string): string {
  switch (tag) {
    case "article":
      return "Article";
    case "aside":
      return "Aside";
    case "body":
      return "Body";
    case "button":
      return "Button";
    case "div":
      return "Frame";
    case "footer":
      return "Footer";
    case "form":
      return "Form";
    case "header":
      return "Header";
    case "a":
      return "Link";
    case "img":
    case "picture":
      return "Image";
    case "input":
      return "Input";
    case "label":
      return "Label";
    case "main":
      return "Main";
    case "select":
      return "Select";
    case "textarea":
      return "Text area";
    case "nav":
      return "Navigation";
    case "section":
      return "Section";
    case "svg":
      return "Vector";
    case "ul":
    case "ol":
      return "List";
    case "li":
      return "List item";
    default:
      if (TEXT_LAYER_TAGS.has(tag)) return "Text";
      return tag.toUpperCase();
  }
}

function attributeRecord(
  element: ParsedElement,
): Record<string, string | true> {
  const record: Record<string, string | true> = {};
  for (const attr of element.attributes) {
    record[attr.lowerName] =
      typeof attr.value === "string"
        ? decodeBasicHtmlEntities(attr.value)
        : attr.value;
  }
  return record;
}

function dataAttributeRecord(element: ParsedElement): Record<string, string> {
  const record: Record<string, string> = {};
  for (const attr of element.attributes) {
    if (attr.lowerName.startsWith("data-") && typeof attr.value === "string") {
      record[attr.lowerName] = decodeBasicHtmlEntities(attr.value);
    }
  }
  return record;
}

function classList(element: ParsedElement): string[] {
  const classes = collapseWhitespace(attributeValue(element, "class") ?? "");
  return classes ? classes.split(" ") : [];
}

function parseStyle(value: string | null): Record<string, string> {
  const style: Record<string, string> = {};
  if (!value) return style;
  const parsed = readStyleDeclarations(value);
  if ("invalid" in parsed) return style;
  const importantByProperty = new Map<string, boolean>();
  for (const declaration of parsed.declarations) {
    const property = cssPropertyKey(declaration.prop);
    if (importantByProperty.get(property) && !declaration.important) continue;
    style[property] = styleDeclarationValue(declaration);
    importantByProperty.set(property, declaration.important);
  }
  return style;
}

interface ParsedStyleDeclarations {
  root: Root;
  declarations: Declaration[];
}

class InvalidInlineStyleError extends Error {
  constructor(
    readonly offset: number | undefined,
    reason: string,
  ) {
    super(`The existing inline style is malformed: ${reason}`);
    this.name = "InvalidInlineStyleError";
  }
}

function parseStyleDeclarations(value: string | null): ParsedStyleDeclarations {
  try {
    const parsedCss = parseCss(value ?? "", { map: false });
    if (parsedCss.type !== "root") {
      throw new Error("Expected an inline style root");
    }
    const root = parsedCss;
    const unsupportedNode = (root.nodes ?? []).find(
      (node) => node.type !== "decl" && node.type !== "comment",
    );
    if (unsupportedNode) {
      throw new InvalidInlineStyleError(
        unsupportedNode.source?.start?.offset,
        `unexpected ${unsupportedNode.type} in inline styles`,
      );
    }
    return {
      root,
      declarations: (root.nodes ?? []).filter(
        (node): node is Declaration => node.type === "decl",
      ),
    };
  } catch (error) {
    if (!(error instanceof CssSyntaxError)) throw error;
    throw new InvalidInlineStyleError(error.input?.offset, error.reason);
  }
}

type StyleDeclarationRead = Pick<Declaration, "prop" | "value" | "important">;

type StyleDeclarationsRead =
  | { declarations: readonly StyleDeclarationRead[] }
  | { invalid: string };

const STYLE_READ_CACHE_MAX_CHARS = 4_000_000;
const styleReadCache = new Map<string, StyleDeclarationsRead>();
let styleReadCacheChars = 0;

function readStyleDeclarations(value: string): StyleDeclarationsRead {
  const cached = styleReadCache.get(value);
  if (cached) return cached;
  value = (" " + value).slice(1);
  let parsed: StyleDeclarationsRead;
  try {
    parsed = {
      declarations: parseStyleDeclarations(value).declarations.map(
        (declaration) => ({
          prop: declaration.prop,
          value: declaration.value,
          important: declaration.important,
        }),
      ),
    };
  } catch (error) {
    if (!(error instanceof InvalidInlineStyleError)) throw error;
    parsed = { invalid: error.message };
  }
  if (styleReadCacheChars + value.length > STYLE_READ_CACHE_MAX_CHARS) {
    styleReadCache.clear();
    styleReadCacheChars = 0;
  }
  styleReadCache.set(value, parsed);
  styleReadCacheChars += value.length;
  return parsed;
}

function cssPropertyKey(property: string): string {
  return property.startsWith("--") ? property : property.toLowerCase();
}

function styleDeclarationValue(declaration: StyleDeclarationRead): string {
  return declaration.important
    ? `${declaration.value} !important`
    : declaration.value;
}

function effectiveStyleDeclarations<T extends StyleDeclarationRead>(parsed: {
  declarations: readonly T[];
}): T[] {
  const winners = new Map<string, T>();
  for (const declaration of parsed.declarations) {
    const key = cssPropertyKey(declaration.prop);
    const current = winners.get(key);
    if (!current || declaration.important || !current.important) {
      winners.set(key, declaration);
    }
  }
  return Array.from(winners.values());
}

function serializeStyleDeclarations(
  parsed: ParsedStyleDeclarations | Array<{ property: string; value: string }>,
): string {
  return Array.isArray(parsed)
    ? createStyleDeclarations(parsed).root.toString()
    : parsed.root.toString();
}

function createStyleDeclarations(
  declarations: Array<{ property: string; value: string }>,
): ParsedStyleDeclarations {
  const parsed = parseStyleDeclarations(null);
  for (const [index, declaration] of declarations.entries()) {
    parsed.root.append({
      prop: declaration.property,
      value: declaration.value,
    });
    const appended = parsed.root.nodes?.[parsed.root.nodes.length - 1];
    if (appended?.type === "decl") {
      appended.raws.before = index === 0 ? "" : " ";
      appended.raws.between = ": ";
    }
  }
  parsed.declarations = (parsed.root.nodes ?? []).filter(
    (node): node is Declaration => node.type === "decl",
  );
  return parsed;
}

function setStyleDeclaration(
  parsed: ParsedStyleDeclarations,
  property: string,
  value: string,
): void {
  const requestedDeclarations = parseStyleDeclarations(
    `${property}: ${value}`,
  ).declarations;
  const requested = requestedDeclarations[0];
  if (
    requestedDeclarations.length !== 1 ||
    !requested ||
    cssPropertyKey(requested.prop) !== cssPropertyKey(property)
  ) {
    throw new InvalidInlineStyleError(
      0,
      `expected one declaration for ${property}`,
    );
  }
  const key = cssPropertyKey(property);
  if (key === "grid-column") {
    removeStyleDeclarations(parsed, ["grid-column-start", "grid-column-end"]);
  } else if (key === "grid-row") {
    removeStyleDeclarations(parsed, ["grid-row-start", "grid-row-end"]);
  }
  const matches = parsed.declarations.filter(
    (declaration) => cssPropertyKey(declaration.prop) === key,
  );
  const existing = matches.reduce<Declaration | undefined>(
    (winner, declaration) =>
      !winner || declaration.important || !winner.important
        ? declaration
        : winner,
    undefined,
  );
  if (existing) {
    existing.value = requested.value;
    existing.important = existing.important || requested.important;
    existing.raws.value = undefined;
    existing.raws.between = ": ";
    if (existing.important) existing.raws.important = " !important";
    return;
  }
  parsed.root.append({
    prop: property,
    value: requested.value,
    important: requested.important,
  });
  const appended = parsed.root.nodes?.[parsed.root.nodes.length - 1];
  if (appended?.type === "decl") {
    appended.raws.before = parsed.declarations.length === 0 ? "" : " ";
    appended.raws.between = ": ";
    if (appended.important) appended.raws.important = " !important";
    parsed.declarations.push(appended);
  }
}

function removeStyleDeclarations(
  parsed: ParsedStyleDeclarations,
  properties: readonly string[],
): void {
  const toRemove = new Set(properties.map(cssPropertyKey));
  parsed.declarations = parsed.declarations.filter((declaration) => {
    if (!toRemove.has(cssPropertyKey(declaration.prop))) return true;
    declaration.remove();
    return false;
  });
}

function normalizeStyleProperty(property: string): VisualStyleProperty | null {
  const normalized =
    STYLE_PROPERTY_ALIASES[property] ??
    (property.startsWith("--")
      ? property
      : property
          .replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)
          .toLowerCase());
  if (!STYLE_PROPERTY_SET.has(normalized)) return null;
  return normalized as VisualStyleProperty;
}

function isSafeBackgroundImageValue(value: string): string | false {
  URL_IN_VALUE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  let lastIndex = 0;
  let withoutValidatedParts = "";
  while ((match = URL_IN_VALUE_RE.exec(value))) {
    const raw = match[1] ?? match[2] ?? match[3] ?? "";
    if (!isSafeCssUrlReference(raw)) return false;
    withoutValidatedParts += value.slice(lastIndex, match.index);
    lastIndex = URL_IN_VALUE_RE.lastIndex;
  }
  withoutValidatedParts += value.slice(lastIndex);
  if (/url\s*\(/i.test(withoutValidatedParts)) return false;
  return withoutValidatedParts;
}

function isSafeStyleValue(
  property: VisualStyleProperty,
  value: string,
): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (property === "--an-vector-stroke-position") {
    return ["inside", "center", "outside"].includes(trimmed);
  }
  if (isVectorEndpointProperty(property)) {
    return isVectorEndpointStyle(trimmed);
  }
  if (property === LINE_SEGMENT_PROPERTY) {
    return parseLineSegment(trimmed) !== null;
  }
  if (/expression\s*\(/i.test(trimmed)) return false;
  if (/javascript\s*:/i.test(trimmed)) return false;
  if (/url\s*\(/i.test(trimmed)) {
    if (property !== "background-image") return false;
    const withoutValidatedUrls = isSafeBackgroundImageValue(trimmed);
    if (withoutValidatedUrls === false) return false;
    if (/[<>{};]/.test(withoutValidatedUrls)) return false;
  } else if (/[<>{};]/.test(trimmed)) {
    return false;
  }
  if (property === "display") {
    return [
      "block",
      "inline",
      "inline-block",
      "flex",
      "inline-flex",
      "grid",
      "inline-grid",
      "none",
      "contents",
      "-webkit-box",
      "-webkit-inline-box",
      "initial",
      "inherit",
      "unset",
      "revert",
      "revert-layer",
    ].includes(trimmed);
  }
  return true;
}

function isSafeClassToken(value: string): boolean {
  return value.length > 0 && !/[\s"'<>`=]/.test(value);
}

function classTokensFromIntent(intent: ClassEditIntent): string[] {
  if (intent.classNames) return intent.classNames;
  if (intent.className) return [intent.className];
  return [];
}

function parseAttributes(rawTag: string, tagStart: number): ParsedAttribute[] {
  const nameMatch = rawTag.match(/^<\s*\/?\s*([A-Za-z][A-Za-z0-9:-]*)/);
  if (!nameMatch?.[0]) return [];
  const attrTextStart = nameMatch[0].length;
  const attrTextEnd = rawTag.endsWith(">") ? rawTag.length - 1 : rawTag.length;
  const attrText = rawTag.slice(attrTextStart, attrTextEnd);
  const attrOffset = tagStart + attrTextStart;
  const attrs: ParsedAttribute[] = [];
  const attrRe =
    /([:@A-Za-z_][A-Za-z0-9_:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(attrText))) {
    const name = match[1];
    if (!name || name === "/") continue;
    const value = match[2] ?? match[3] ?? match[4] ?? true;
    attrs.push({
      name,
      lowerName: name.toLowerCase(),
      value,
      start: attrOffset + match.index,
      end: attrOffset + match.index + match[0].length,
    });
  }
  return attrs;
}

function findHtmlTagEnd(
  html: string,
  start: number,
  end = html.length,
): number {
  let quote = 0;
  for (let index = start; index < end; index += 1) {
    const code = html.charCodeAt(index);
    if (quote) {
      if (code === quote) quote = 0;
      continue;
    }
    if (code === 34 || code === 39) {
      quote = code;
      continue;
    }
    if (code === 62) return index + 1;
  }
  return -1;
}

function findClosingTag(
  html: string,
  tag: string,
  from: number,
): { closeStart: number; closeEnd: number } | null {
  const tagRe = new RegExp(`<(\\/?)\\s*${tag}\\b[^>]*>`, "gi");
  tagRe.lastIndex = from;
  let depth = 0;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(html))) {
    const isClose = match[1] === "/";
    const selfClosing = !isClose && /\/\s*>$/.test(match[0]);
    if (isClose) {
      if (depth === 0) {
        return {
          closeStart: match.index,
          closeEnd: match.index + match[0].length,
        };
      }
      depth -= 1;
    } else if (!selfClosing) {
      depth += 1;
    }
    if (tagRe.lastIndex === match.index) {
      tagRe.lastIndex += 1;
    }
  }
  return null;
}

function isOffsetInsideTemplateInterior(html: string, offset: number): boolean {
  return findEnclosingTemplateClose(html, offset) !== null;
}

export function findEnclosingTemplateClose(
  html: string,
  offset: number,
): { closeEnd: number } | null {
  const templateOpenRe = /<template\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = templateOpenRe.exec(html))) {
    const openEnd = match.index + match[0].length;
    if (openEnd > offset) break;
    const close = findClosingTag(html, "template", openEnd);
    const contentEnd = close ? close.closeStart : html.length;
    if (offset >= openEnd && offset <= contentEnd) {
      return { closeEnd: close ? close.closeEnd : html.length };
    }
    templateOpenRe.lastIndex = close ? close.closeEnd : html.length;
  }
  return null;
}

const PARSED_ELEMENTS_CACHE_MAX_CHARS = 12_000_000;
const parsedElementsCache = new Map<string, ParsedElement[]>();
let parsedElementsCacheChars = 0;

// Callers share the cached result, so parsed elements are read-only.
function parseHtmlElements(html: string): ParsedElement[] {
  const cached = parsedElementsCache.get(html);
  if (cached) {
    parsedElementsCache.delete(html);
    parsedElementsCache.set(html, cached);
    return cached;
  }
  const elements = parseHtmlElementsUncached(html);
  parsedElementsCache.set(html, elements);
  parsedElementsCacheChars += html.length;
  for (const [cachedHtml] of parsedElementsCache) {
    if (parsedElementsCacheChars <= PARSED_ELEMENTS_CACHE_MAX_CHARS) break;
    if (cachedHtml === html) continue;
    parsedElementsCache.delete(cachedHtml);
    parsedElementsCacheChars -= cachedHtml.length;
  }
  return elements;
}

function parseHtmlElementsUncached(html: string): ParsedElement[] {
  const elements: ParsedElement[] = [];
  const elementsByIndex: ReadonlyArray<ParsedElement | undefined> = elements;
  let rootSiblingCount = 0;
  const stack: number[] = [];
  const sameTypeCounts = new Map<string, number>();
  const tagRe =
    /<!--[\s\S]*?-->|<![A-Za-z][^>]*>|<\/?\s*([A-Za-z][A-Za-z0-9:-]*)\b/g;
  let match: RegExpExecArray | null;

  while ((match = tagRe.exec(html))) {
    let raw = match[0];
    if (!raw.startsWith("<!")) {
      const tagEnd = findHtmlTagEnd(html, match.index);
      raw = html.slice(match.index, tagEnd === -1 ? html.length : tagEnd);
    }
    tagRe.lastIndex = match.index + raw.length;
    const tag = match[1]?.toLowerCase();
    if (!tag || raw.startsWith("<!--") || raw.startsWith("<!")) continue;

    if (raw.startsWith("</")) {
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        const element = elements[stack[i]];
        if (!element) continue;
        stack.pop();
        if (element.tag === tag) {
          element.closeStart = match.index;
          element.closeEnd = match.index + raw.length;
          element.contentEnd = match.index;
          element.end = match.index + raw.length;
          break;
        } else {
          element.contentEnd = match.index;
          element.end = match.index;
        }
      }
      continue;
    }

    const stackTopTag =
      stack.length > 0 ? elements[stack[stack.length - 1]]?.tag : undefined;
    if (stackTopTag && IMPLICIT_CLOSE_TAGS.get(tag)?.has(stackTopTag)) {
      const popped = stack.pop()!;
      const poppedElement = elements[popped];
      if (poppedElement) {
        poppedElement.contentEnd = match.index;
        poppedElement.end = match.index;
      }
    }

    const parentIndex = stack.length > 0 ? stack[stack.length - 1] : undefined;
    const parentKey = `${parentIndex ?? "root"}:${tag}`;
    const nthOfType = (sameTypeCounts.get(parentKey) ?? 0) + 1;
    sameTypeCounts.set(parentKey, nthOfType);
    const selfClosing = raw.endsWith("/>") || VOID_TAGS.has(tag);

    if (NON_VISUAL_TAGS.has(tag)) {
      if (!selfClosing) {
        const close = findClosingTag(html, tag, match.index + raw.length);
        tagRe.lastIndex = close ? close.closeEnd : html.length;
      }
      continue;
    }

    const index = elements.length;
    const rawTextClose =
      !selfClosing && RAW_TEXT_VISUAL_TAGS.has(tag)
        ? findClosingTag(html, tag, match.index + raw.length)
        : null;
    const element: ParsedElement = {
      sourceFingerprint: "",
      index,
      tag,
      start: match.index,
      openEnd: match.index + raw.length,
      end: rawTextClose
        ? rawTextClose.closeEnd
        : selfClosing
          ? match.index + raw.length
          : html.length,
      contentStart: match.index + raw.length,
      contentEnd: rawTextClose
        ? rawTextClose.closeStart
        : selfClosing
          ? match.index + raw.length
          : html.length,
      selfClosing,
      attributes: parseAttributes(raw, match.index),
      parentIndex,
      childIndexes: EMPTY_LAYER_VALUES,
      siblingIndex:
        parentIndex === undefined
          ? rootSiblingCount++
          : (elements[parentIndex]?.childIndexes.length ?? 0),
      nthOfType,
    };
    elements.push(element);
    if (parentIndex !== undefined) {
      const parent = elementsByIndex[parentIndex];
      if (parent) {
        if (parent.childIndexes === EMPTY_LAYER_VALUES)
          parent.childIndexes = [];
        parent.childIndexes.push(index);
      }
    }
    if (rawTextClose) {
      element.closeStart = rawTextClose.closeStart;
      element.closeEnd = rawTextClose.closeEnd;
      tagRe.lastIndex = rawTextClose.closeEnd;
      continue;
    }
    if (!selfClosing) stack.push(index);
  }

  return elements;
}

function candidateDataSelector(
  element: ParsedElement,
): { selector: string; confidence: number } | null {
  const data = dataAttributeRecord(element);
  for (const name of DATA_SELECTOR_PRIORITY) {
    const value = data[name];
    if (value) {
      return {
        selector: `[${name}="${cssEscape(value)}"]`,
        confidence: name === "data-code-layer-id" ? 0.95 : 0.86,
      };
    }
  }
  const [firstName, firstValue] = Object.entries(data)[0] ?? [];
  if (firstName && firstValue) {
    return {
      selector: `[${firstName}="${cssEscape(firstValue)}"]`,
      confidence: 0.78,
    };
  }
  return null;
}

function selectorPart(
  element: ParsedElement,
  elements: ParsedElement[],
): string {
  const dataSelector = candidateDataSelector(element);
  if (dataSelector) {
    const siblingIndexes =
      element.parentIndex === undefined
        ? undefined
        : elements[element.parentIndex]?.childIndexes;
    const sameTypeSibling = siblingIndexes
      ? siblingIndexes.some(
          (index) =>
            index !== element.index && elements[index]?.tag === element.tag,
        )
      : elements.some(
          (sibling) =>
            sibling.index !== element.index &&
            sibling.parentIndex === undefined &&
            sibling.tag === element.tag,
        );
    const nth = sameTypeSibling ? `:nth-of-type(${element.nthOfType})` : "";
    return `${element.tag}${dataSelector.selector}${nth}`;
  }

  const id = attributeValue(element, "id");
  const escapedId = id ? cssIdent(id) : null;
  if (escapedId) {
    const duplicateId = elementIdCounts(elements).get(id!)! > 1;
    return duplicateId
      ? `${element.tag}#${escapedId}:nth-of-type(${element.nthOfType})`
      : `#${escapedId}`;
  }

  const safeClasses = classList(element)
    .map(cssIdent)
    .filter((value): value is string => Boolean(value))
    .slice(0, 2);
  const classes = safeClasses.map((value) => `.${value}`).join("");
  const nth = element.nthOfType > 1 ? `:nth-of-type(${element.nthOfType})` : "";
  return `${element.tag}${classes}${nth}`;
}

const pathSelectors = new WeakMap<ParsedElement, string>();
const idCountsByElements = new WeakMap<
  readonly ParsedElement[],
  Map<string, number>
>();

function elementIdCounts(
  elements: readonly ParsedElement[],
): Map<string, number> {
  let counts = idCountsByElements.get(elements);
  if (!counts) {
    counts = new Map();
    for (const element of elements) {
      const id = attributeValue(element, "id");
      if (id !== null) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    idCountsByElements.set(elements, counts);
  }
  return counts;
}

function pathSelector(
  element: ParsedElement,
  elements: ParsedElement[],
): string {
  const uncached: ParsedElement[] = [];
  let path = "";
  let current: ParsedElement | undefined = element;
  while (current) {
    const cached = pathSelectors.get(current);
    if (cached !== undefined) {
      path = cached;
      break;
    }
    uncached.push(current);
    current =
      current.parentIndex === undefined
        ? undefined
        : elements[current.parentIndex];
  }
  for (let index = uncached.length - 1; index >= 0; index -= 1) {
    const part = selectorPart(uncached[index]!, elements);
    path = path ? `${path} > ${part}` : part;
    pathSelectors.set(uncached[index]!, path);
  }
  return path;
}

function primarySelector(
  element: ParsedElement,
  elements: ParsedElement[],
): { selector: string; confidence: number } {
  const dataSelector = candidateDataSelector(element);
  if (dataSelector) return dataSelector;

  const id = attributeValue(element, "id");
  const escapedId = id ? cssIdent(id) : null;
  if (escapedId) return { selector: `#${escapedId}`, confidence: 0.96 };

  const safeClasses = classList(element)
    .map(cssIdent)
    .filter((value): value is string => Boolean(value))
    .slice(0, 3);
  if (safeClasses.length > 0) {
    return {
      selector: `${element.tag}${safeClasses.map((item) => `.${item}`).join("")}`,
      confidence: 0.72,
    };
  }

  return { selector: pathSelector(element, elements), confidence: 0.58 };
}

function nodeIdentityKey(source: CodeLayerSource): string {
  return (
    source.fileId ?? source.filename ?? source.path ?? source.url ?? source.kind
  );
}

function parsedElementAt(
  elements: readonly (ParsedElement | undefined)[],
  index: number,
): ParsedElement {
  const element = elements[index];
  if (!element)
    throw new Error(`Projection references missing source element ${index}.`);
  return element;
}

function fingerprintElements(html: string, elements: ParsedElement[]): void {
  for (let index = elements.length - 1; index >= 0; index--) {
    const element = parsedElementAt(elements, index);
    if (element.sourceFingerprint) continue;
    if (element.childIndexes.length === 0) {
      element.sourceFingerprint = hashStable(
        html.slice(element.start, element.end),
      );
      continue;
    }
    const parts: string[] = [];
    let start = element.start;
    for (const childIndex of element.childIndexes) {
      const child = parsedElementAt(elements, childIndex);
      parts.push(
        hashStable(html.slice(start, child.start)),
        child.sourceFingerprint,
      );
      start = child.end;
    }
    parts.push(hashStable(html.slice(start, element.end)));
    element.sourceFingerprint = hashStable(parts.join("/"));
  }
}

function nodeIdFor(
  element: ParsedElement,
  elements: ParsedElement[],
  source: CodeLayerSource,
  structure: () => string,
): string {
  const sourceKey = nodeIdentityKey(source);
  const codeLayerId = stableSourceIdForElement(element);
  if (codeLayerId) {
    return `html:${hashStable(`${sourceKey}:data:${codeLayerId}`)}`;
  }
  const id = attributeValue(element, "id");
  if (id) return `html:${hashStable(`${sourceKey}:id:${id}`)}`;
  const path = pathSelector(element, elements);
  if (element.tag === "html" || element.tag === "body")
    return `html:shell:${hashStable(`${sourceKey}:${path}`)}`;
  return `html:path:${structure()}:${hashStable(`${sourceKey}:${path}`)}:${element.sourceFingerprint}`;
}

function stableSourceIdForElement(element: ParsedElement): string | null {
  for (const attribute of STABLE_NODE_ID_ATTRIBUTES) {
    const value = attributeValue(element, attribute);
    if (value) return value;
  }
  return null;
}

// Projection nodes share identical tokens and capability lists, so neither may
// be mutated once built.
const SHARED_NODE_PART_MAX = 50_000;
const sharedStyleTokens = new Map<string, StyleToken>();
const sharedInlineStyleTokenLists = new WeakMap<
  StyleDeclarationsRead,
  StyleToken[]
>();
const sharedCapabilityLists = new Map<string, EditCapability[]>();

function sharedNodePart<T>(
  shared: Map<string, T>,
  key: string,
  create: () => T,
): T {
  let part = shared.get(key);
  if (part === undefined) {
    if (shared.size >= SHARED_NODE_PART_MAX) shared.clear();
    part = create();
    shared.set(key, part);
  }
  return part;
}

function inlineStyleTokensFor(style: string): StyleToken[] {
  const parsedInlineStyle = readStyleDeclarations(style);
  const cached = sharedInlineStyleTokenLists.get(parsedInlineStyle);
  if (cached) return cached;
  const tokens: StyleToken[] = [];
  for (const declaration of "invalid" in parsedInlineStyle
    ? []
    : effectiveStyleDeclarations(parsedInlineStyle)) {
    const property = normalizeStyleProperty(declaration.prop);
    if (!property) continue;
    const value = styleDeclarationValue(declaration);
    const token = `${declaration.prop}: ${value}`;
    tokens.push(
      sharedNodePart(sharedStyleTokens, `inline\n${token}`, () => ({
        property,
        value,
        token,
        source: "inline-style",
        confidence: 0.95,
      })),
    );
  }
  sharedInlineStyleTokenLists.set(parsedInlineStyle, tokens);
  return tokens;
}

interface ProjectedClassData {
  classes: string[];
  tokens: StyleToken[];
}

function projectedClassData(
  element: ParsedElement,
  byClass?: Map<string, ProjectedClassData>,
): ProjectedClassData {
  const value = attributeValue(element, "class") ?? "";
  const cached = byClass?.get(value);
  if (cached) return cached;
  const data = {
    classes: value ? classList(element) : EMPTY_LAYER_VALUES,
    tokens: value ? classStyleTokensFor(value) : EMPTY_LAYER_VALUES,
  };
  byClass?.set(value, data);
  return data;
}

function styleTokensFor(
  element: ParsedElement,
  classTokens: StyleToken[],
): StyleToken[] {
  const inline = inlineStyleTokensFor(attributeValue(element, "style") ?? "");
  if (!classTokens.length) return inline;
  return inline.length ? [...inline, ...classTokens] : classTokens;
}

function classStyleTokensFor(classValue: string): StyleToken[] {
  const tokens: StyleToken[] = [];
  const groups = parseClassGroups(classValue);

  const propertyMap = new Map<
    VisualStyleProperty,
    {
      property: VisualStyleProperty;
      confidence: number;
      breakpointValues: Partial<Record<TailwindBreakpointPrefix, string>>;
      baseToken: string;
    }
  >();

  const allPrefixes: ReadonlyArray<TailwindBreakpointPrefix> = [
    "base",
    "sm",
    "md",
    "lg",
    "xl",
    "2xl",
  ];

  for (const prefix of allPrefixes) {
    for (const rawToken of groups[prefix]) {
      const parsed = parseClassToken(rawToken);
      const mapped = utilityToStyleProperty(parsed.utility);
      if (!mapped) continue;
      const { property, confidence } = mapped;

      const resolvedValue =
        property === "display"
          ? parsed.utility === "hidden"
            ? "none"
            : parsed.utility
          : parsed.utility;

      const existing = propertyMap.get(property);
      if (existing) {
        existing.breakpointValues[prefix] = resolvedValue;
        if (existing.confidence < confidence) existing.confidence = confidence;
      } else {
        propertyMap.set(property, {
          property,
          confidence,
          breakpointValues: { [prefix]: resolvedValue },
          baseToken: rawToken,
        });
      }
    }
  }

  for (const entry of propertyMap.values()) {
    const baseValue = entry.breakpointValues["base"] ?? "";
    const rawBaseToken = entry.baseToken;
    const overriddenAt = Object.keys(entry.breakpointValues).filter(
      (p) => p !== "base",
    ) as TailwindBreakpointPrefix[];

    const key = [
      "class",
      entry.property,
      rawBaseToken,
      entry.confidence,
      ...allPrefixes.map((prefix) => entry.breakpointValues[prefix] ?? "\0"),
    ].join("\n");
    tokens.push(
      sharedNodePart(sharedStyleTokens, key, () => ({
        property: entry.property,
        value: baseValue || rawBaseToken,
        token: rawBaseToken,
        source: "class",
        confidence: entry.confidence,
        breakpointValues: { ...entry.breakpointValues },
        overriddenAtPrefixes:
          overriddenAt.length > 0 ? overriddenAt : undefined,
      })),
    );
  }

  return tokens;
}

function utilityToStyleProperty(
  utility: string,
): { property: VisualStyleProperty; confidence: number } | null {
  if (/^w-/.test(utility)) return { property: "width", confidence: 0.64 };
  if (/^h-/.test(utility)) return { property: "height", confidence: 0.64 };
  if (/^bg-/.test(utility)) return { property: "background", confidence: 0.6 };
  if (/^(p|px|py|pt|pr|pb|pl)-/.test(utility))
    return { property: "padding", confidence: 0.62 };
  if (/^gap-/.test(utility)) return { property: "gap", confidence: 0.62 };
  if (
    [
      "block",
      "inline",
      "inline-block",
      "flex",
      "inline-flex",
      "grid",
      "inline-grid",
      "hidden",
    ].includes(utility)
  ) {
    return { property: "display", confidence: 0.68 };
  }
  if (/^text-/.test(utility)) return { property: "color", confidence: 0.45 };
  return null;
}

function layoutFor(
  element: ParsedElement,
  parent: ParsedElement | undefined,
): Omit<LayoutContext, "parentId" | "parentSelector"> {
  const style = parseStyle(attributeValue(element, "style"));
  const parentStyle = parent
    ? parseStyle(attributeValue(parent, "style"))
    : undefined;
  const classes = new Set(classList(element));
  const parentClasses = parent ? new Set(classList(parent)) : undefined;
  const display =
    style.display ??
    (classes.has("flex")
      ? "flex"
      : classes.has("inline-flex")
        ? "inline-flex"
        : classes.has("grid")
          ? "grid"
          : classes.has("inline-grid")
            ? "inline-grid"
            : classes.has("hidden")
              ? "none"
              : classes.has("block")
                ? "block"
                : classes.has("inline-block")
                  ? "inline-block"
                  : undefined);
  const parentDisplay =
    parentStyle?.display ??
    (parentClasses?.has("flex")
      ? "flex"
      : parentClasses?.has("inline-flex")
        ? "inline-flex"
        : parentClasses?.has("grid")
          ? "grid"
          : parentClasses?.has("inline-grid")
            ? "inline-grid"
            : parentClasses?.has("hidden")
              ? "none"
              : undefined);
  const flexDirection =
    style["flex-direction"] ??
    (classes.has("flex-col")
      ? "column"
      : classes.has("flex-row")
        ? "row"
        : undefined);
  const alignItems =
    style["align-items"] ??
    (classes.has("items-start")
      ? "flex-start"
      : classes.has("items-center")
        ? "center"
        : classes.has("items-end")
          ? "flex-end"
          : classes.has("items-stretch")
            ? "stretch"
            : classes.has("items-baseline")
              ? "baseline"
              : classes.has("place-items-start")
                ? "start"
                : classes.has("place-items-center")
                  ? "center"
                  : classes.has("place-items-end")
                    ? "end"
                    : classes.has("place-items-stretch")
                      ? "stretch"
                      : classes.has("place-items-baseline")
                        ? "baseline"
                        : classes.has("place-items-normal")
                          ? "normal"
                          : undefined);
  const justifyContent =
    style["justify-content"] ??
    (classes.has("justify-start")
      ? "flex-start"
      : classes.has("justify-center")
        ? "center"
        : classes.has("justify-end")
          ? "flex-end"
          : classes.has("justify-between")
            ? "space-between"
            : classes.has("justify-around")
              ? "space-around"
              : classes.has("justify-evenly")
                ? "space-evenly"
                : undefined);
  const parentFlexDirection =
    parentStyle?.["flex-direction"] ??
    (parentClasses?.has("flex-col")
      ? "column"
      : parentClasses?.has("flex-row")
        ? "row"
        : undefined);

  return {
    siblingIndex: element.siblingIndex,
    nthOfType: element.nthOfType,
    display,
    position: style.position,
    width: style.width,
    height: style.height,
    flexDirection,
    alignItems,
    justifyContent,
    gap: style.gap,
    padding: style.padding,
    parentDisplay,
    parentFlexDirection,
    parentGap: parentStyle?.gap,
    isFlexContainer: display === "flex" || display === "inline-flex",
    isGridContainer: display === "grid" || display === "inline-grid",
  };
}

interface ElementTextRead {
  text: string;
  pendingSpace: boolean;
  reusable: boolean;
}

const elementTextReads = new WeakMap<ParsedElement, ElementTextRead>();

function readElementText(
  html: string,
  element: ParsedElement,
  elements: readonly ParsedElement[],
): ElementTextRead {
  const cached = elementTextReads.get(element);
  if (cached) return cached;
  let text = "";
  let pendingSpace = false;
  let reusable = true;
  const append = (run: string) => {
    const collapsed = decodeBasicHtmlEntities(run).replace(/\s+/g, " ");
    const trimmed = collapsed.trim();
    if (!trimmed) {
      if (collapsed) pendingSpace = true;
      return;
    }
    if (text && (pendingSpace || collapsed.startsWith(" "))) text += " ";
    text += trimmed;
    pendingSpace = collapsed.endsWith(" ");
  };
  const end = element.contentEnd;
  let index = element.contentStart;
  let childAt = 0;
  while (index < end && text.length <= 160) {
    const open = html.indexOf("<", index);
    if (open === -1 || open >= end) {
      append(html.slice(index, end));
      break;
    }
    append(html.slice(index, open));
    pendingSpace = true;
    let child: ParsedElement | undefined;
    while (childAt < element.childIndexes.length) {
      child = elements[element.childIndexes[childAt]!];
      if (!child || child.start >= open) break;
      childAt += 1;
    }
    if (child?.start === open && child.openEnd < end) {
      childAt += 1;
      const inner = child.selfClosing
        ? null
        : readElementText(html, child, elements);
      if (inner?.reusable && child.contentEnd <= end) {
        if (inner.text) {
          text = text ? `${text} ${inner.text}` : inner.text;
          pendingSpace = inner.pendingSpace;
        }
        index = child.contentEnd;
      } else {
        index = child.openEnd;
      }
      continue;
    }
    const tagEnd = findHtmlTagEnd(html, open, end);
    if (tagEnd === -1) {
      reusable = false;
      break;
    }
    index = tagEnd;
  }
  const read = { text, pendingSpace, reusable };
  elementTextReads.set(element, read);
  return read;
}

function textSnippetFor(
  html: string,
  element: ParsedElement,
  elements: readonly ParsedElement[],
): string | null {
  if (element.selfClosing) return null;
  const { text } = readElementText(html, element, elements);
  if (!text) return null;
  return text.length > 160 ? `${text.slice(0, 157)}...` : text;
}

function paintsOwnTextFor(
  html: string,
  element: ParsedElement,
  elements: readonly ParsedElement[],
): boolean {
  if (element.selfClosing) return false;
  const paintsText = (from: number, to: number) =>
    Boolean(html.slice(from, to).replace(UNPAINTED_SOURCE_RE, "").trim());
  let at = element.contentStart;
  for (const childIndex of element.childIndexes) {
    const child = elements[childIndex];
    if (!child) continue;
    if (paintsText(at, child.start)) return true;
    at = Math.max(at, child.end);
  }
  return paintsText(at, element.contentEnd);
}

function wholeTextStyleRootFor(
  html: string,
  element: ParsedElement,
  elements: readonly ParsedElement[],
): boolean {
  if (
    element.tag === "html" ||
    element.tag === "body" ||
    attributeValue(element, "data-agent-native-group") === "true" ||
    attributeValue(element, "data-an-primitive") === "frame"
  ) {
    return false;
  }
  if (attributeValue(element, "data-an-primitive") === "text") {
    return Boolean(textSnippetFor(html, element, elements));
  }
  if (
    !paintsOwnTextFor(html, element, elements) &&
    !INLINE_TEXT_STYLE_ROOT_TAGS.has(element.tag)
  ) {
    return false;
  }
  if (!textSnippetFor(html, element, elements)) return false;

  const stack = [...element.childIndexes];
  while (stack.length > 0) {
    const child = elements[stack.pop()!];
    if (!child || !INLINE_TEXT_STYLE_ROOT_TAGS.has(child.tag)) return false;
    stack.push(...child.childIndexes);
  }
  return true;
}

function repeatXForFor(
  element: ParsedElement,
  elements: readonly ParsedElement[],
): string | null {
  let at = element.parentIndex;
  while (at !== undefined) {
    const ancestor = elements[at];
    if (!ancestor) return null;
    if (ancestor.tag === "template") {
      const xFor = ancestor.attributes.find(
        (attribute) => attribute.name === "x-for",
      );
      if (xFor && typeof xFor.value === "string") return xFor.value;
    }
    at = ancestor.parentIndex;
  }
  return null;
}

function layerNameFor(
  html: string,
  element: ParsedElement,
  elements: readonly ParsedElement[],
): {
  name: string;
  source: CodeLayerNode["layerNameSource"];
  attribute?: string;
} {
  const explicit = explicitLayerNameFor(element);
  if (explicit) return explicit;

  const semantic = semanticLayerNameFor(element);
  if (semantic) return semantic;

  const textName = () => {
    const text = textSnippetFor(html, element, elements);
    return text
      ? { name: truncateLayerName(text), source: "text" as const }
      : null;
  };

  if (element.childIndexes.length === 0) {
    const leafName = textName();
    if (leafName) return leafName;
  }

  const identifier = identifierLayerNameFor(element);
  if (identifier) return identifier;

  const inlineOnly = element.childIndexes.every((index) => {
    const child = elements[index];
    return Boolean(
      child &&
      INLINE_TEXT_TAGS.has(child.tag) &&
      child.childIndexes.length === 0,
    );
  });
  const facts = visualFactsOfElement(element);
  if (
    TEXT_LAYER_TAGS.has(element.tag) &&
    inlineOnly &&
    !facts.painted &&
    !facts.padded
  ) {
    const richTextName = textName();
    if (richTextName) return richTextName;
  }

  return { name: fallbackTagLayerName(element.tag), source: "tag" };
}

function treeTypeForNode(
  node: CodeLayerNode,
  nodesById: ReadonlyMap<string, CodeLayerNode>,
): CodeLayerTreeNodeType {
  if (node.dataAttributes["data-agent-native-group"] === "true") {
    return "group";
  }
  const primitiveKind = node.dataAttributes["data-an-primitive"];
  if (primitiveKind) {
    if (primitiveKind === "text") return "text";
    if (primitiveKind === "frame") return "frame";
    if (primitiveKind === "image") return "image";
    if (primitiveKind === "boolean") return "group";
    if (primitiveKind === "boolean-operand") {
      return node.dataAttributes["data-an-boolean-shape"] === "ellipse"
        ? "ellipse"
        : "shape";
    }
    if (
      primitiveKind === "ellipse" ||
      primitiveKind === "circle" ||
      primitiveKind === "oval"
    ) {
      return "ellipse";
    }
    if (primitiveKind === "path") return "vector";
    if (primitiveKind === "line") return "line";
    if (primitiveKind === "arrow") return "arrow";
    if (primitiveKind === "polygon") return "polygon";
    if (primitiveKind === "star") return "star";
    return "shape";
  }
  if (IMAGE_LAYER_TAGS.has(node.tag)) return "image";
  if (SHAPE_LAYER_TAGS.has(node.tag)) return "shape";
  if (node.componentInstance) return "component";
  if (COMPONENT_LAYER_TAGS.has(node.tag) && node.tag !== "button") {
    return "component";
  }

  const facts = visualFactsFor(node);
  const childNodes = node.children
    .map((id) => nodesById.get(id))
    .filter((child): child is CodeLayerNode => Boolean(child));

  if (childNodes.length === 0) {
    if (node.textSnippet) {
      return facts.painted || facts.padded ? "frame" : "text";
    }
    if (facts.painted && facts.sized)
      return facts.circular ? "ellipse" : "shape";
    return "element";
  }

  // keep in sync: isCodeLayerTextBlock in editor-chrome.bridge.ts mirrors this.
  if (
    TEXT_LAYER_TAGS.has(node.tag) &&
    !facts.painted &&
    !facts.padded &&
    childNodes.every(
      (child) => INLINE_TEXT_TAGS.has(child.tag) && child.children.length === 0,
    )
  ) {
    return "text";
  }

  if (node.layout.isFlexContainer || node.layout.isGridContainer) {
    return "frame";
  }
  if (facts.painted || facts.padded) return "frame";
  return "group";
}

const GENERIC_TAG_LAYER_NAMES = new Set(["Frame", "Text"]);

const TYPE_DISPLAY_NAMES: Partial<Record<CodeLayerTreeNodeType, string>> = {
  ellipse: "Ellipse",
  frame: "Frame",
  group: "Group",
  shape: "Rectangle",
  text: "Text",
};

function unnamedLayerName(
  node: CodeLayerNode,
  type: CodeLayerTreeNodeType,
): string | null {
  if (node.layerNameSource !== "tag") return null;
  if (!GENERIC_TAG_LAYER_NAMES.has(node.layerName)) return null;
  return TYPE_DISPLAY_NAMES[type] ?? null;
}

function isCollapsibleDocumentShellNode(node: CodeLayerTreeNode): boolean {
  return node.tag === "html" || node.tag === "body";
}

function compactCodeLayerTreeNodes(
  nodes: CodeLayerTreeNode[],
  nodesById: Map<string, CodeLayerNode>,
  ancestors: Set<string> = new Set(),
): CodeLayerTreeNode[] {
  const compacted: CodeLayerTreeNode[] = [];
  const siblingIds = new Set<string>();

  for (const node of nodes) {
    if (ancestors.has(node.id)) continue;

    ancestors.add(node.id);
    const children = compactCodeLayerTreeNodes(
      node.children,
      nodesById,
      ancestors,
    );
    ancestors.delete(node.id);
    const compactedNode: CodeLayerTreeNode = { ...node, children };
    const promotedNodes = isCollapsibleDocumentShellNode(compactedNode)
      ? children
      : [compactedNode];

    for (const promotedNode of promotedNodes) {
      if (siblingIds.has(promotedNode.id)) continue;
      siblingIds.add(promotedNode.id);
      compacted.push(promotedNode);
    }
  }

  return compacted;
}

function capabilitiesFor(element: ParsedElement): EditCapability[] {
  const classValue = attributeValue(element, "class") ?? "";
  const groups = parseClassGroups(classValue);
  const overriddenProps: string[] = [];
  const responsivePrefixes: ReadonlyArray<TailwindBreakpointPrefix> = [
    "sm",
    "md",
    "lg",
    "xl",
    "2xl",
  ];
  for (const prefix of responsivePrefixes) {
    for (const rawToken of groups[prefix]) {
      const { utility } = parseClassToken(rawToken);
      const stemPart = utility.split("-")[0];
      if (stemPart && !overriddenProps.includes(stemPart)) {
        overriddenProps.push(stemPart);
      }
    }
  }
  const text = element.selfClosing
    ? "none"
    : element.childIndexes.length === 0
      ? "leaf"
      : "mixed";
  return sharedNodePart(
    sharedCapabilityLists,
    `${text}\n${overriddenProps.join("\n")}`,
    () => {
      const capabilities: EditCapability[] = [
        {
          kind: "style",
          properties: [...STYLE_PROPERTIES],
          confidence: 0.9,
        },
        {
          kind: "class",
          operations: ["add", "remove", "replace", "set"],
          confidence: 0.88,
        },
        {
          kind: "responsive-class",
          prefix: "base",
          operations: ["add", "remove", "replace"],
          overriddenProperties: overriddenProps,
          confidence: 0.87,
        },
      ];
      if (text !== "none") {
        capabilities.push({
          kind: "text",
          operations: ["setTextContent"],
          confidence: text === "leaf" ? 0.82 : 0.35,
          reason:
            text === "leaf"
              ? undefined
              : "Text edits on mixed-content elements should be escalated.",
        });
      }
      return capabilities;
    },
  );
}

function hasSvgAncestor(
  element: ParsedElement,
  elements: ParsedElement[],
): boolean {
  let insideSvgResource = SVG_RESOURCE_TAGS.has(element.tag);
  const isBooleanOperand =
    element.tag === "svg" &&
    attributeValue(element, "data-an-primitive") === "boolean-operand";
  let insideBoolean = false;
  let parentIndex = element.parentIndex;
  while (parentIndex !== undefined) {
    const parent = elements[parentIndex];
    if (!parent) break;
    if (SVG_RESOURCE_TAGS.has(parent.tag)) insideSvgResource = true;
    if (parent.tag === "svg") {
      if (attributeValue(parent, "data-an-primitive") === "pasted-svg") {
        return insideSvgResource;
      }
      if (
        isBooleanOperand &&
        attributeValue(parent, "data-an-primitive") === "boolean"
      ) {
        insideBoolean = true;
      } else {
        return true;
      }
    }
    parentIndex = parent.parentIndex;
  }
  return isBooleanOperand ? !insideBoolean : false;
}

function inlineStyleDiagnostic(
  element: ParsedElement,
): ProjectionDiagnostic | null {
  const styleAttribute = getAttribute(element, "style");
  if (!styleAttribute || typeof styleAttribute.value !== "string") return null;
  const parsed = readStyleDeclarations(
    decodeBasicHtmlEntities(styleAttribute.value),
  );
  if (!("invalid" in parsed)) return null;
  return {
    severity: "warning",
    code: "invalid-inline-style",
    message: parsed.invalid,
    span: { start: styleAttribute.start, end: styleAttribute.end },
  };
}

function projectedParentIndexFor(
  element: ParsedElement,
  elements: readonly ParsedElement[],
  nodeIdByElementIndex: ReadonlyMap<number, string>,
): number | undefined {
  let at = element.parentIndex;
  while (at !== undefined && !nodeIdByElementIndex.has(at)) {
    at = elements[at]?.parentIndex;
  }
  return at;
}

const EMPTY_LAYER_VALUES: never[] = [];
Object.freeze(EMPTY_LAYER_VALUES);
const EMPTY_PROJECTED_STYLE = Object.freeze({});
const projectedStylesByDeclarations = new WeakMap<
  StyleDeclarationsRead,
  Record<string, string>
>();

function projectedStyle(value: string | null): Record<string, string> {
  if (!value) return EMPTY_PROJECTED_STYLE;
  const declarations = readStyleDeclarations(value);
  if ("invalid" in declarations) return EMPTY_PROJECTED_STYLE;
  const reused = projectedStylesByDeclarations.get(declarations);
  if (reused) return reused;
  const style = Object.freeze(parseStyle(value));
  projectedStylesByDeclarations.set(declarations, style);
  return style;
}

function buildNodeForElement(
  html: string,
  element: ParsedElement,
  elements: ParsedElement[],
  nodeId: string,
  nodeIdByElementIndex: ReadonlyMap<number, string>,
  projectedSelectors?: readonly string[],
  classesByValue?: Map<string, ProjectedClassData>,
): CodeLayerNode {
  const parentIndex = projectedParentIndexFor(
    element,
    elements,
    nodeIdByElementIndex,
  );
  const parent = parentIndex === undefined ? undefined : elements[parentIndex];
  const parentId =
    parentIndex === undefined
      ? undefined
      : nodeIdByElementIndex.get(parentIndex);
  const selector = primarySelector(element, elements);
  const path = pathSelector(element, elements);
  const { classes, tokens } = projectedClassData(element, classesByValue);
  const style = withVectorPaintStyle(
    element,
    elements,
    projectedStyle(attributeValue(element, "style")),
  );
  const dataAttributes = dataAttributeRecord(element);
  const layerName = layerNameFor(html, element, elements);
  // Paths share their ancestors' prefix until hashed; a Set would flatten
  // every one into a full copy, so dedupe by comparison.
  const selectors =
    path === selector.selector ? [path] : [selector.selector, path];
  for (const name of STABLE_NODE_ID_ATTRIBUTES) {
    const value = dataAttributes[name];
    if (!value) continue;
    const stableSelector = `[${name}="${cssEscape(value)}"]`;
    if (!selectors.includes(stableSelector)) selectors.push(stableSelector);
  }

  const node: CodeLayerNode = {
    id: nodeId,
    tag: element.tag,
    layerName: layerName.name,
    layerNameSource: layerName.source,
    layerNameAttribute: layerName.attribute,
    selector: selector.selector,
    selectors,
    path,
    attributes: attributeRecord(element),
    dataAttributes,
    classes,
    textSnippet: textSnippetFor(html, element, elements),
    paintsOwnText: paintsOwnTextFor(html, element, elements),
    wholeTextStyleRoot: wholeTextStyleRootFor(html, element, elements),
    repeatXFor: repeatXForFor(element, elements),
    style,
    styleTokens: styleTokensFor(element, tokens),
    parentId,
    children: EMPTY_LAYER_VALUES,
    layout: {
      parentId,
      parentSelector: parent
        ? (projectedSelectors?.[parent.index] ??
          primarySelector(parent, elements).selector)
        : undefined,
      ...layoutFor(element, parent),
    },
    capabilities: capabilitiesFor(element),
    confidence: selector.confidence,
    source: sourceSpanFor(element),
  };

  if (isComponentInstance(node)) {
    const instance = instanceFromNode(node);
    if (instance) node.componentInstance = instance;
  }
  return node;
}

function sourceSpanFor(element: ParsedElement): CodeLayerSourceSpan {
  return {
    start: element.start,
    end: element.end,
    openStart: element.start,
    openEnd: element.openEnd,
    contentStart: element.selfClosing ? undefined : element.contentStart,
    contentEnd: element.selfClosing ? undefined : element.contentEnd,
    closeStart: element.closeStart,
    closeEnd: element.closeEnd,
  };
}

function buildProjection(
  html: string,
  source: CodeLayerSource,
): ProjectionBuild {
  if (typeof html !== "string") html = "";
  const elements = parseHtmlElements(html);
  const nodeIdByElementIndex = new Map<number, string>();
  const nodes: CodeLayerNode[] = [];
  const diagnostics: ProjectionDiagnostic[] = [];
  for (const element of elements) {
    const diagnostic = inlineStyleDiagnostic(element);
    if (diagnostic) diagnostics.push(diagnostic);
  }
  const candidateNodeIdByElementIndex = new Map<number, string>();
  const candidateNodeIdCounts = new Map<string, number>();
  let structure: string | undefined;
  const positionalStructure = () => {
    if (structure === undefined) {
      fingerprintElements(html, elements);
      structure = hashStable(
        elements
          .map((item) => `${item.parentIndex ?? ""}:${item.tag}`)
          .join("|"),
      );
    }
    return structure;
  };

  for (const element of elements) {
    if (NON_VISUAL_TAGS.has(element.tag)) continue;
    if (TRANSPARENT_TAGS.has(element.tag)) continue;
    if (hasSvgAncestor(element, elements)) continue;
    const nodeId = nodeIdFor(element, elements, source, positionalStructure);
    candidateNodeIdByElementIndex.set(element.index, nodeId);
    candidateNodeIdCounts.set(
      nodeId,
      (candidateNodeIdCounts.get(nodeId) ?? 0) + 1,
    );
  }

  const usedNodeIds = new Set(
    Array.from(candidateNodeIdCounts)
      .filter(([, count]) => count === 1)
      .map(([nodeId]) => nodeId),
  );
  for (const element of elements) {
    const candidateId = candidateNodeIdByElementIndex.get(element.index);
    if (!candidateId) continue;
    if (candidateNodeIdCounts.get(candidateId) === 1) {
      nodeIdByElementIndex.set(element.index, candidateId);
      continue;
    }

    const disambiguator = pathSelector(element, elements);
    const baseId = `html:path:${positionalStructure()}:${hashStable(`${candidateId}:duplicate:${disambiguator}`)}`;
    let nodeId = `${baseId}:${element.sourceFingerprint}`;
    let suffix = 1;
    while (usedNodeIds.has(nodeId)) {
      nodeId = `${baseId}:${suffix}:${element.sourceFingerprint}`;
      suffix += 1;
    }
    usedNodeIds.add(nodeId);
    nodeIdByElementIndex.set(element.index, nodeId);
  }

  const elementByNodeId = new Map<string, ParsedElement>();
  const projectedSelectors: string[] = [];
  const classesByValue = new Map<string, ProjectedClassData>();

  for (const element of elements) {
    const nodeId = nodeIdByElementIndex.get(element.index);
    if (!nodeId) continue;
    const node = buildNodeForElement(
      html,
      element,
      elements,
      nodeId,
      nodeIdByElementIndex,
      projectedSelectors,
      classesByValue,
    );
    nodes.push(node);
    projectedSelectors[element.index] = node.selector;
    elementByNodeId.set(nodeId, element);
  }

  const childIdsByParentId = new Map<string, string[]>();
  for (const node of nodes) {
    if (!node.parentId) continue;
    const childIds = childIdsByParentId.get(node.parentId) ?? [];
    childIds.push(node.id);
    childIdsByParentId.set(node.parentId, childIds);
  }
  for (const node of nodes) {
    node.children = childIdsByParentId.get(node.id) ?? EMPTY_LAYER_VALUES;
  }

  if (nodes.length === 0 && html.trim()) {
    diagnostics.push({
      severity: "warning",
      code: "no-projectable-elements",
      message: "No visual HTML elements were found in this source.",
    });
  }

  return {
    projection: {
      version: 1,
      projectionId: projectionIdFor(html, source),
      source,
      rootNodeIds: nodes
        .filter((node) => !node.parentId)
        .map((node) => node.id),
      nodes,
      diagnostics,
    },
    elementByNodeId,
    elements,
    html,
  };
}

function lastIndexStartingBefore(
  elements: readonly ParsedElement[],
  offset: number,
): number {
  let low = 0;
  let high = elements.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (elements[mid]!.start < offset) {
      found = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return found;
}

function sameAttributesIgnoringStyle(
  previous: readonly ParsedAttribute[],
  next: readonly ParsedAttribute[],
): boolean {
  const kept = (attributes: readonly ParsedAttribute[]) =>
    attributes.filter((attribute) => attribute.lowerName !== "style");
  const a = kept(previous);
  const b = kept(next);
  return (
    a.length === b.length &&
    a.every(
      (attribute, index) =>
        attribute.name === b[index]!.name &&
        attribute.value === b[index]!.value,
    )
  );
}

// An edit inside one element's style attribute or one plain text run keeps the
// element tree, so only the nodes it can reach are re-derived and every later
// offset shifts by one delta. Anything else returns null for a full parse.
interface StructurePreservingEdit {
  prefix: number;
  removedEnd: number;
  delta: number;
  target: ParsedElement;
  nextAttributes?: ParsedAttribute[];
}

function classifyStructurePreservingEdit(
  previous: Pick<ProjectionBuild, "html" | "elements">,
  html: string,
): StructurePreservingEdit | null {
  const before = previous.html;
  if (before === html) return null;
  const prefix = commonPrefixLength(before, html);
  const suffix = commonSuffixLength(
    before,
    html,
    Math.min(before.length, html.length) - prefix,
  );
  const removedEnd = before.length - suffix;
  const inserted = html.slice(prefix, html.length - suffix);
  const removed = before.slice(prefix, removedEnd);
  if (/[<>]/.test(removed) || /[<>]/.test(inserted)) return null;
  const delta = inserted.length - removed.length;
  const elements = previous.elements;

  const candidate = lastIndexStartingBefore(elements, prefix);
  if (candidate < 0) return null;
  const opening = elements[candidate]!;
  // Their text is code, which only a full parse and validation can judge.
  if (opening.tag === "script" || opening.tag === "style") return null;
  let target: ParsedElement | undefined;
  let nextAttributes: ParsedAttribute[] | undefined;
  if (removedEnd <= opening.openEnd - 1) {
    const nextOpenEnd = findHtmlTagEnd(html, opening.start);
    if (nextOpenEnd !== opening.openEnd + delta) return null;
    const nextRaw = html.slice(opening.start, nextOpenEnd);
    const previousRaw = before.slice(opening.start, opening.openEnd);
    const tagName = (raw: string) =>
      raw.match(/^<\s*([A-Za-z][A-Za-z0-9:-]*)/)?.[1]?.toLowerCase();
    if (
      tagName(nextRaw) !== opening.tag ||
      tagName(previousRaw) !== opening.tag ||
      nextRaw.endsWith("/>") !== previousRaw.endsWith("/>") ||
      opening.tag === "svg" ||
      hasSvgAncestor(opening, elements)
    ) {
      return null;
    }
    nextAttributes = parseAttributes(nextRaw, opening.start);
    if (!sameAttributesIgnoringStyle(opening.attributes, nextAttributes)) {
      return null;
    }
    target = opening;
  } else {
    let container: ParsedElement | undefined = opening;
    while (
      container &&
      (container.selfClosing ||
        container.contentStart > prefix ||
        container.contentEnd < removedEnd)
    ) {
      container =
        container.parentIndex === undefined
          ? undefined
          : elements[container.parentIndex];
    }
    if (!container || RAW_TEXT_VISUAL_TAGS.has(container.tag)) return null;
    let runStart = container.contentStart;
    let runEnd = container.contentEnd;
    for (const childIndex of container.childIndexes) {
      const child = elements[childIndex]!;
      if (child.end <= prefix) runStart = Math.max(runStart, child.end);
      else if (child.start >= removedEnd)
        runEnd = Math.min(runEnd, child.start);
      else return null;
    }
    if (before.slice(runStart, runEnd).includes("<")) return null;
    target = container;
  }
  return { prefix, removedEnd, delta, target, nextAttributes };
}

function incrementalProjectionBuild(
  previous: ProjectionBuild,
  html: string,
  source: CodeLayerSource,
): ProjectionBuild | null {
  const edit = classifyStructurePreservingEdit(previous, html);
  if (!edit) return null;
  const { prefix, removedEnd, delta, target, nextAttributes } = edit;
  const elements = previous.elements;

  const containers = new Set<number>();
  for (
    let at: number | undefined = target.index;
    at !== undefined;
    at = elements[at]!.parentIndex
  ) {
    containers.add(at);
  }
  const shift = (offset: number) =>
    offset >= removedEnd ? offset + delta : offset;
  const shiftOptional = (offset: number | undefined) =>
    offset === undefined ? undefined : shift(offset);
  const nextElements: ParsedElement[] = new Array(elements.length);
  for (const element of elements) {
    if (
      !containers.has(element.index) &&
      (element.end <= prefix || (delta === 0 && element.start >= removedEnd))
    ) {
      nextElements[element.index] = element;
      continue;
    }
    if (containers.has(element.index)) {
      const openingEdit = element === target && nextAttributes !== undefined;
      nextElements[element.index] = {
        ...element,
        sourceFingerprint: "",
        openEnd: openingEdit ? shift(element.openEnd) : element.openEnd,
        contentStart: openingEdit
          ? shift(element.contentStart)
          : element.contentStart,
        contentEnd: shift(element.contentEnd),
        end: shift(element.end),
        closeStart: shiftOptional(element.closeStart),
        closeEnd: shiftOptional(element.closeEnd),
        attributes: openingEdit ? nextAttributes! : element.attributes,
      };
      continue;
    }
    if (element.start < removedEnd) return null;
    nextElements[element.index] = {
      ...element,
      start: element.start + delta,
      openEnd: element.openEnd + delta,
      contentStart: element.contentStart + delta,
      contentEnd: element.contentEnd + delta,
      end: element.end + delta,
      closeStart: shiftOptional(element.closeStart),
      closeEnd: shiftOptional(element.closeEnd),
      attributes: element.attributes.map((attribute) => ({
        ...attribute,
        start: attribute.start + delta,
        end: attribute.end + delta,
      })),
    };
  }

  const nodeIdByElementIndex = new Map<number, string>();
  for (const [nodeId, element] of previous.elementByNodeId) {
    nodeIdByElementIndex.set(element.index, nodeId);
  }
  const renamed = new Map<string, string>();
  for (const index of containers) {
    const oldId = nodeIdByElementIndex.get(index);
    if (!oldId?.startsWith("html:path:")) continue;
    const element = parsedElementAt(nextElements, index);
    if (!element.sourceFingerprint) fingerprintElements(html, nextElements);
    const newId =
      oldId.slice(0, oldId.lastIndexOf(":") + 1) + element.sourceFingerprint;
    if (newId !== oldId) {
      renamed.set(oldId, newId);
      nodeIdByElementIndex.set(index, newId);
    }
  }
  const mapped = (id: string) => renamed.get(id) ?? id;
  // A node reads its projected parent's style for layout, so a style edit also
  // re-derives the target's projected children.
  const rebuilt = new Set(containers);
  const targetNodeId = nodeIdByElementIndex.get(target.index);
  if (nextAttributes && targetNodeId) {
    const targetNode = previous.projection.nodes.find(
      (node) => mapped(node.id) === targetNodeId,
    );
    for (const childId of targetNode?.children ?? []) {
      rebuilt.add(previous.elementByNodeId.get(childId)!.index);
    }
  }

  const elementByNodeId = new Map<string, ParsedElement>();
  const nodes = previous.projection.nodes.map((node) => {
    const index = previous.elementByNodeId.get(node.id)!.index;
    const element = nextElements[index]!;
    const id = mapped(node.id);
    const children = node.children.some((child) => renamed.has(child))
      ? node.children.map(mapped)
      : node.children;
    const parentId = node.parentId && mapped(node.parentId);
    elementByNodeId.set(id, element);
    if (rebuilt.has(index)) {
      const next = buildNodeForElement(
        html,
        element,
        nextElements,
        id,
        nodeIdByElementIndex,
      );
      next.children = children;
      return next;
    }
    return element === elements[index] &&
      parentId === node.parentId &&
      children === node.children
      ? node
      : {
          ...node,
          ...(parentId && { parentId }),
          children,
          layout:
            !parentId || parentId === node.parentId
              ? node.layout
              : { ...node.layout, parentId },
          source: sourceSpanFor(element),
        };
  });

  const targetDiagnostic = nextAttributes
    ? inlineStyleDiagnostic(nextElements[target.index]!)
    : null;
  const diagnostics: ProjectionDiagnostic[] = [];
  let placedTarget = !targetDiagnostic;
  for (const diagnostic of previous.projection.diagnostics) {
    const span = diagnostic.span;
    const belongsToTarget =
      nextAttributes !== undefined &&
      diagnostic.code === "invalid-inline-style" &&
      span !== undefined &&
      span.start >= target.start &&
      span.end <= target.openEnd;
    if (belongsToTarget) continue;
    if (!placedTarget && span && span.start > target.start) {
      diagnostics.push(targetDiagnostic!);
      placedTarget = true;
    }
    diagnostics.push(
      span && span.start >= removedEnd
        ? {
            ...diagnostic,
            span: { start: span.start + delta, end: span.end + delta },
          }
        : diagnostic,
    );
  }
  if (!placedTarget) {
    const trailing = diagnostics.findIndex(
      (diagnostic) => diagnostic.code === "no-projectable-elements",
    );
    diagnostics.splice(
      trailing === -1 ? diagnostics.length : trailing,
      0,
      targetDiagnostic!,
    );
  }

  return {
    projection: {
      ...previous.projection,
      rootNodeIds: previous.projection.rootNodeIds.map(mapped),
      projectionId: projectionIdFor(html, source),
      source,
      nodes,
      diagnostics,
    },
    elementByNodeId,
    elements: nextElements,
    html,
  };
}

/**
 * Most-recently-used projections, keyed by the exact document they came from.
 *
 * Projecting means a full HTML parse plus a tree walk, and the editor calls
 * this on nearly every selection and content change from dozens of call sites —
 * repeatedly, synchronously, on the main thread, for documents that have not
 * changed. That is the canvas "freezing while just clicking" and the sluggish
 * cursor.
 *
 * Keyed on the whole HTML string rather than a hash on purpose: a 32-bit hash
 * collision would hand a caller a confidently wrong layer tree, and every
 * id-keyed edit downstream would target the wrong node. The string is already
 * retained by the file/query cache, so the key costs a reference, not a copy.
 *
 * Bounded by source size, not entry count: the editor projects every screen of
 * a design in one pass, so any count below the screen count misses on every
 * screen of the next pass. A cached build (projection plus parsed elements)
 * retains about 8 bytes per source char, plus a few KB however small its
 * document, so each entry is also charged a floor — an empty document would
 * otherwise cost nothing and never evict.
 *
 * Callers must treat the result as read-only — it is shared now. Every consumer
 * only reads (`find`/`filter`/`map`); `applyCodeLayer*`-style writers build new
 * HTML and re-project rather than editing a projection in place.
 */
const PROJECTION_CACHE_MAX_CHARS = 12_000_000;
const PROJECTION_CACHE_ENTRY_FLOOR_CHARS = 2_048;
const projectionCache = new Map<string, Map<string, ProjectionBuild>>();
let projectionCacheChars = 0;

function projectionCacheEntryChars(html: string, sourceKey: string): number {
  return html.length + sourceKey.length + PROJECTION_CACHE_ENTRY_FLOOR_CHARS;
}

function projectionSourceKey(source: CodeLayerSource): string {
  const record = source as unknown as Record<string, unknown>;
  return Object.keys(source)
    .sort()
    .map((field) => {
      const value = record[field];
      const serialized =
        typeof value === "string" ? value : (JSON.stringify(value) ?? "");
      return `${field}=${serialized}`;
    })
    .join("\u0000");
}

export function buildCodeLayerProjection(
  html: string,
  options: { source?: CodeLayerSource } = {},
): CodeLayerProjection {
  return cachedProjectionBuild(html, options.source).projection;
}

// A cached build, one lent by a source with the same node ids, or one patched
// from a recent revision; null when only a full parse would produce it.
function reusableProjectionBuild(
  html: string,
  source: CodeLayerSource,
): ProjectionBuild | null {
  const sourceKey = projectionSourceKey(source);
  const bySource = projectionCache.get(html);
  if (bySource) {
    projectionCache.delete(html);
    projectionCache.set(html, bySource);
    const cached = bySource.get(sourceKey);
    if (cached) {
      bySource.delete(sourceKey);
      bySource.set(sourceKey, cached);
      return cached;
    }
  }
  const build =
    projectionBuildForSameNodeIds(bySource, html, source) ??
    patchedProjectionBuild(nodeIdentityKey(source), html, source);
  if (build) storeProjectionBuild(html, source, sourceKey, build);
  return build;
}

function cachedProjectionBuild(
  html: string,
  sourceOption: CodeLayerSource | undefined,
): ProjectionBuild {
  const safeHtml = typeof html === "string" ? html : "";
  const source = sourceOption ?? { kind: "inline-html" };
  const reused = reusableProjectionBuild(safeHtml, source);
  if (reused) return reused;
  const build = buildProjection(safeHtml, source);
  storeProjectionBuild(safeHtml, source, projectionSourceKey(source), build);
  return build;
}

const pinnedDocumentsByOwner = new Map<string, ReadonlyMap<string, string>>();

// An open editor re-projects its screens from dozens of call sites and already
// holds their projections, so evicting their builds frees little and costs a
// full parse on the next read. The owner replaces its set as screens change.
export function pinCodeLayerDocuments(
  owner: string,
  documents: Iterable<{ html: string; source?: CodeLayerSource }>,
): void {
  const pinned = new Map<string, string>();
  for (const { html, source } of documents) {
    pinned.set(projectionSourceKey(source ?? { kind: "inline-html" }), html);
  }
  if (pinned.size > 0) pinnedDocumentsByOwner.set(owner, pinned);
  else pinnedDocumentsByOwner.delete(owner);
}

export function releaseCodeLayerEditor(owner: string): void {
  if (!pinnedDocumentsByOwner.delete(owner) || pinnedDocumentsByOwner.size)
    return;
  queueMicrotask(() => {
    if (!pinnedDocumentsByOwner.size) clearCodeLayerProjectionCache();
  });
}

function isPinnedDocument(html: string, sourceKey: string): boolean {
  for (const pinned of pinnedDocumentsByOwner.values()) {
    if (pinned.get(sourceKey) === html) return true;
  }
  return false;
}

function isPinnedForAnySource(html: string): boolean {
  for (const pinned of pinnedDocumentsByOwner.values()) {
    for (const pinnedHtml of pinned.values()) {
      if (pinnedHtml === html) return true;
    }
  }
  return false;
}

function storeProjectionBuild(
  html: string,
  source: CodeLayerSource,
  sourceKey: string,
  build: ProjectionBuild,
): void {
  rememberRecentHtml(nodeIdentityKey(source), html);
  projectionCache.set(
    html,
    (projectionCache.get(html) ?? new Map<string, ProjectionBuild>()).set(
      sourceKey,
      build,
    ),
  );
  projectionCacheChars += projectionCacheEntryChars(html, sourceKey);
  evict: for (const [oldestHtml, oldestBySource] of projectionCache) {
    for (const oldestSourceKey of oldestBySource.keys()) {
      if (
        projectionCacheChars <= PROJECTION_CACHE_MAX_CHARS ||
        (oldestHtml === html && oldestSourceKey === sourceKey)
      ) {
        break evict;
      }
      if (isPinnedDocument(oldestHtml, oldestSourceKey)) continue;
      oldestBySource.delete(oldestSourceKey);
      projectionCacheChars -= projectionCacheEntryChars(
        oldestHtml,
        oldestSourceKey,
      );
    }
    if (oldestBySource.size === 0) {
      projectionCache.delete(oldestHtml);
      forgetRecentHtml(oldestHtml);
    }
  }
}

function structurePreservingEditOf(
  previous: string,
  next: string,
): { build: ProjectionBuild; edit: StructurePreservingEdit } | null {
  const build = projectionCache.get(previous)?.values().next().value as
    | ProjectionBuild
    | undefined;
  const edit = build && classifyStructurePreservingEdit(build, next);
  return build && edit ? { build, edit } : null;
}

// True when `next` changes one style value or one plain text run of an already
// projected `previous`: tags, every other attribute, and scripts are unchanged.
export function isStructurePreservingEdit(
  previous: string,
  next: string,
): boolean {
  return structurePreservingEditOf(previous, next) !== null;
}

// Whether the edit `isStructurePreservingEdit` accepts changed an opening tag's
// style (rather than a text run), and that element's attribute names.
export function structurePreservingEditTarget(
  previous: string,
  next: string,
): { openingTag: boolean; attributeNames: string[] } | null {
  const found = structurePreservingEditOf(previous, next);
  if (!found) return null;
  return {
    openingTag: found.edit.nextAttributes !== undefined,
    attributeNames: found.edit.target.attributes.map((attr) => attr.lowerName),
  };
}

// The nearest stable-id element around an edit the patcher accepts, with its
// markup in `next`, so a live copy of `previous` can re-sync just that subtree.
export function editedStableSourceElement(
  previous: string,
  next: string,
): { nodeId: string; html: string } | null {
  const found = structurePreservingEditOf(previous, next);
  if (!found) return null;
  const { build, edit } = found;
  let stable: ParsedElement | undefined;
  let inBody = false;
  for (
    let at: ParsedElement | undefined = edit.target;
    at;
    at =
      at.parentIndex === undefined ? undefined : build.elements[at.parentIndex]
  ) {
    if (at.tag === "svg" || at.tag === "math" || at.tag === "template") {
      return null;
    }
    if (at.tag === "body") inBody = true;
    if (!stable && !inBody && attributeValue(at, "data-agent-native-node-id")) {
      stable = at;
    }
  }
  if (!stable || !inBody) return null;
  return {
    nodeId: attributeValue(stable, "data-agent-native-node-id")!,
    html: next.slice(stable.start, stable.end + edit.delta),
  };
}

export function mergeMovedTextLeaf(
  base: string,
  mine: string,
  theirs: string,
): string | null {
  const htmlDocument = /^\s*(?:<!doctype\s+html\b|<html\b)/i;
  if (!htmlDocument.test(base) || !htmlDocument.test(mine)) return null;
  const elements = parseHtmlElements(base);
  const edit = classifyStructurePreservingEdit(
    { html: base, elements },
    theirs,
  );
  if (!edit || edit.nextAttributes || edit.target.childIndexes.length !== 0)
    return null;
  const { target } = edit;
  const key = "data-agent-native-node-id";
  const id = attributeValue(target, key);
  if (!id) return null;
  const matches = (element: ParsedElement) =>
    attributeValue(element, key) === id;
  if (elements.filter(matches).length !== 1) return null;
  const destinations = parseHtmlElements(mine).filter(matches);
  const destination = destinations.length === 1 ? destinations[0] : undefined;
  if (
    !destination ||
    base.slice(target.start, target.end) !==
      mine.slice(destination.start, destination.end)
  )
    return null;
  return (
    mine.slice(0, destination.start) +
    theirs.slice(target.start, target.end + edit.delta) +
    mine.slice(destination.end)
  );
}

// Several bases per identity, because history, snapshots, and edit
// intermediates project under one file id between two user edits.
const recentHtmlByIdentity = new Map<string, string[]>();
const RECENT_HTML_IDENTITY_LIMIT = 64;
const RECENT_HTML_PER_IDENTITY = 4;

function patchedProjectionBuild(
  identityKey: string,
  html: string,
  source: CodeLayerSource,
): ProjectionBuild | null {
  for (const recentHtml of recentHtmlByIdentity.get(identityKey) ?? []) {
    for (const build of projectionCache.get(recentHtml)?.values() ?? []) {
      if (nodeIdentityKey(build.projection.source) !== identityKey) continue;
      const patched = incrementalProjectionBuild(build, html, source);
      if (patched) return patched;
      break;
    }
  }
  return null;
}

// A recent document only helps while its build is cached; otherwise it is a
// whole screen kept alive for nothing.
function forgetRecentHtml(html: string): void {
  for (const [identityKey, recent] of recentHtmlByIdentity) {
    if (!recent.includes(html)) continue;
    const kept = recent.filter((item) => item !== html);
    if (kept.length > 0) recentHtmlByIdentity.set(identityKey, kept);
    else recentHtmlByIdentity.delete(identityKey);
  }
}

/** @internal — documents held for incremental patching, for leak tests. */
export function _recentProjectionDocumentCountForTests(): number {
  let count = 0;
  for (const recent of recentHtmlByIdentity.values()) count += recent.length;
  return count;
}

function rememberRecentHtml(identityKey: string, html: string): void {
  const recent = (recentHtmlByIdentity.get(identityKey) ?? []).filter(
    (item) => item !== html,
  );
  recent.unshift(html);
  recent.length = Math.min(recent.length, RECENT_HTML_PER_IDENTITY);
  recentHtmlByIdentity.delete(identityKey);
  recentHtmlByIdentity.set(identityKey, recent);
  if (recentHtmlByIdentity.size > RECENT_HTML_IDENTITY_LIMIT) {
    recentHtmlByIdentity.delete(
      recentHtmlByIdentity.keys().next().value as string,
    );
  }
}

function projectionIdFor(html: string, source: CodeLayerSource): string {
  return `clp_${hashStable(`${source.kind}:${source.fileId ?? ""}:${source.filename ?? ""}:${html}`)}`;
}

// Node ids depend only on the source's identity key, so a build of the same
// document under other source metadata can lend its parse instead of re-parsing.
function projectionBuildForSameNodeIds(
  bySource: Map<string, ProjectionBuild> | undefined,
  html: string,
  source: CodeLayerSource,
): ProjectionBuild | null {
  if (!bySource) return null;
  const identityKey = nodeIdentityKey(source);
  for (const build of bySource.values()) {
    if (nodeIdentityKey(build.projection.source) !== identityKey) continue;
    return {
      ...build,
      projection: {
        ...build.projection,
        projectionId: projectionIdFor(html, source),
        source,
      },
    };
  }
  return null;
}

export function releaseRetiredCodeLayerDocument(html: string): void {
  if (!html || isPinnedForAnySource(html)) return;
  const builds = projectionCache.get(html);
  if (builds) {
    for (const key of builds.keys()) {
      projectionCacheChars -= projectionCacheEntryChars(html, key);
    }
    projectionCache.delete(html);
    forgetRecentHtml(html);
  }
  if (parsedElementsCache.delete(html)) parsedElementsCacheChars -= html.length;
}

export function clearCodeLayerProjectionCache(): void {
  projectionCache.clear();
  projectionCacheChars = 0;
  recentHtmlByIdentity.clear();
  pinnedDocumentsByOwner.clear();
  parsedElementsCache.clear();
  parsedElementsCacheChars = 0;
}

const TEXT_WRAP_SKIP_TAGS = new Set([
  "option",
  "optgroup",
  "pre",
  "textarea",
  "title",
]);

export function wrapBareTextLeavesInHtml(
  html: string,
  options: {
    source?: CodeLayerSource;
    targetNodeIds?: readonly string[];
    onSourceEdit?: (edit: CodeLayerSourceEdit) => void;
  } = {},
): { content: string; changed: boolean; wrapped: number } {
  const projection = buildCodeLayerProjection(html, options);
  const targetNodeIds = options.targetNodeIds
    ? new Set(options.targetNodeIds)
    : null;
  const edits: Array<{ start: number; end: number }> = [];

  for (const node of projection.nodes) {
    if (targetNodeIds && !targetNodeIds.has(node.id)) continue;
    if (node.children.length > 0) continue;
    if (Object.prototype.hasOwnProperty.call(node.attributes, "data-an-text"))
      continue;
    if (!node.textSnippet) continue;
    if (TEXT_WRAP_SKIP_TAGS.has(node.tag)) continue;
    const span = node.source;
    if (
      !span ||
      span.contentStart === undefined ||
      span.contentEnd === undefined ||
      span.contentEnd <= span.contentStart
    ) {
      continue;
    }
    if (!targetNodeIds) {
      const facts = visualFactsFor(node);
      if (!facts.painted && !facts.padded) continue;
    }
    if (/[<>]/.test(html.slice(span.contentStart, span.contentEnd))) continue;
    edits.push({ start: span.contentStart, end: span.contentEnd });
  }

  if (edits.length === 0) return { content: html, changed: false, wrapped: 0 };

  let content = html;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    const replacement = `<span data-an-text>${content.slice(
      edit.start,
      edit.end,
    )}</span>`;
    content = `${content.slice(0, edit.start)}${replacement}${content.slice(
      edit.end,
    )}`;
    options.onSourceEdit?.({
      start: edit.start,
      end: edit.end,
      insertedLength: replacement.length,
    });
  }
  return { content, changed: true, wrapped: edits.length };
}

const FLATTENABLE_CHILD_TAGS = new Set([
  "article",
  "aside",
  "blockquote",
  "div",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "main",
  "nav",
  "ol",
  "p",
  "section",
  "table",
  "ul",
]);

/**
 * Removes `<div>` wrappers that hold exactly one block-level child and carry
 * no class, style, id, behavior, or name: they render nothing, yet each is a
 * layer the user has to dig through. Inline children stay wrapped because the
 * div is what puts them on their own line.
 */
// Selectors that match on tree shape: removing a wrapper would change what
// they select, so any of them in the page's own CSS keeps every wrapper.
const STRUCTURAL_SELECTOR = /[>+~]|:(?:nth-|first-|last-|only-|empty\b|has\()/;

export function flattenRedundantWrappersInHtml(html: string): {
  content: string;
  removed: number;
} {
  const pageCss = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)];
  if (pageCss.some((match) => STRUCTURAL_SELECTOR.test(match[1] ?? ""))) {
    return { content: html, removed: 0 };
  }
  // A linked stylesheet cannot be read here, so it may hold such selectors.
  // Font stylesheets only declare @font-face.
  const linkedStylesheets = [...html.matchAll(/<link\b[^>]*>/gi)].filter(
    (match) =>
      /\brel\s*=\s*["']?stylesheet\b/i.test(match[0]) &&
      !/\bhref\s*=\s*["']?https:\/\/fonts\.googleapis\.com\//i.test(match[0]),
  );
  if (linkedStylesheets.length > 0) return { content: html, removed: 0 };
  const elements = parseHtmlElements(html);
  const ranges: Array<{ start: number; end: number }> = [];
  for (const element of elements) {
    if (element.tag !== "div" || element.selfClosing) continue;
    if (element.parentIndex === undefined) continue;
    if (element.closeStart === undefined || element.closeEnd === undefined) {
      continue;
    }
    const bare = element.attributes.every(
      (attribute) =>
        attribute.lowerName === "data-agent-native-node-id" ||
        ((attribute.lowerName === "class" || attribute.lowerName === "style") &&
          (attribute.value === true || attribute.value.trim() === "")),
    );
    if (!bare || element.childIndexes.length !== 1) continue;
    const child = elements[element.childIndexes[0]!];
    if (!child || !FLATTENABLE_CHILD_TAGS.has(child.tag)) continue;
    if (
      html.slice(element.contentStart, child.start).trim() !== "" ||
      html.slice(child.end, element.contentEnd).trim() !== ""
    ) {
      continue;
    }
    ranges.push(
      { start: element.start, end: element.openEnd },
      { start: element.closeStart, end: element.closeEnd },
    );
  }
  if (ranges.length === 0) return { content: html, removed: 0 };
  let content = html;
  for (const range of ranges.sort((a, b) => b.start - a.start)) {
    content = `${content.slice(0, range.start)}${content.slice(range.end)}`;
  }
  return { content, removed: ranges.length / 2 };
}

const STABLE_NODE_ID_ATTRIBUTE_RE =
  /\sdata-agent-native-node-id\s*=\s*(?:"[^"]*"|'[^']*'|[^\s/>]+)/gi;

export function hasCanonicalCodeLayerNodeIds(
  html: string,
  options: { source?: CodeLayerSource } = {},
): boolean {
  const safeHtml = typeof html === "string" ? html : "";
  const elements =
    reusableProjectionBuild(safeHtml, options.source ?? { kind: "inline-html" })
      ?.elements ?? parseHtmlElements(safeHtml);
  const usedIds = new Set<string>();
  for (const element of elements) {
    if (NON_VISUAL_TAGS.has(element.tag)) continue;
    if (TRANSPARENT_TAGS.has(element.tag)) continue;
    if (hasSvgAncestor(element, elements)) continue;
    let existing: string | undefined;
    for (const attr of element.attributes) {
      if (
        attr.lowerName === "data-agent-native-node-id" &&
        typeof attr.value === "string"
      ) {
        existing = attr.value;
      }
    }
    existing = existing?.trim();
    if (!existing || usedIds.has(existing)) return false;
    const openTag = html.slice(element.start, element.openEnd);
    STABLE_NODE_ID_ATTRIBUTE_RE.lastIndex = 0;
    if (!STABLE_NODE_ID_ATTRIBUTE_RE.test(openTag)) return false;
    if (STABLE_NODE_ID_ATTRIBUTE_RE.test(openTag)) return false;
    usedIds.add(existing);
  }
  return true;
}

export function ensureCodeLayerNodeIdsInHtml(
  html: string,
  options: {
    source?: CodeLayerSource;
    onSourceEdit?: (edit: CodeLayerSourceEdit) => void;
  } = {},
): { content: string; changed: boolean; stamped: number } {
  const projection = buildCodeLayerProjection(html, options);
  const usedIds = new Set<string>();
  const edits: Array<{ start: number; end: number; value: string }> = [];

  const uniqueValueFor = (base: string) => {
    let value = base;
    let suffix = 1;
    while (usedIds.has(value)) {
      value = `an-${hashStable(`${base}:${suffix}`)}`;
      suffix += 1;
    }
    usedIds.add(value);
    return value;
  };

  for (const node of projection.nodes) {
    if (
      !node.source ||
      node.source.openEnd <= node.source.openStart ||
      !node.source
    ) {
      continue;
    }
    const source = node.source;
    const existing = node.dataAttributes["data-agent-native-node-id"]?.trim();
    const openTag = html.slice(source.openStart, source.openEnd);
    const stableIdMatches = Array.from(
      openTag.matchAll(
        /\sdata-agent-native-node-id\s*=\s*(?:"[^"]*"|'[^']*'|[^\s/>]+)/gi,
      ),
    );
    const hasSingleCleanStableId =
      existing && stableIdMatches.length === 1 && !usedIds.has(existing);
    if (hasSingleCleanStableId) {
      usedIds.add(existing);
      continue;
    }

    const nextValue = uniqueValueFor(
      existing
        ? `an-${hashStable(
            `${existing}:${node.id}:${source.openStart}:${source.openEnd}`,
          )}`
        : stableAttributeValueForNode(node),
    );
    if (stableIdMatches.length > 0) {
      const [firstMatch, ...duplicateMatches] = stableIdMatches;
      if (!firstMatch || firstMatch.index === undefined) continue;
      edits.push({
        start: source.openStart + firstMatch.index,
        end: source.openStart + firstMatch.index + firstMatch[0].length,
        value: ` data-agent-native-node-id="${escapeHtmlAttribute(nextValue)}"`,
      });
      for (const duplicate of duplicateMatches) {
        if (duplicate.index === undefined) continue;
        edits.push({
          start: source.openStart + duplicate.index,
          end: source.openStart + duplicate.index + duplicate[0].length,
          value: "",
        });
      }
      continue;
    }

    const insertAt = source.openEnd - (openTag.endsWith("/>") ? 2 : 1);
    if (insertAt <= 0 || insertAt > html.length) continue;
    edits.push({
      start: insertAt,
      end: insertAt,
      value: ` data-agent-native-node-id="${escapeHtmlAttribute(nextValue)}"`,
    });
  }

  const orderedEdits = edits.sort((a, b) => b.start - a.start);

  if (orderedEdits.length === 0) {
    return { content: html, changed: false, stamped: 0 };
  }

  const partsFromEnd: string[] = [];
  let keptFrom = html.length;
  for (const edit of orderedEdits) {
    partsFromEnd.push(html.slice(edit.end, keptFrom), edit.value);
    keptFrom = edit.start;
    options.onSourceEdit?.({
      start: edit.start,
      end: edit.end,
      insertedLength: edit.value.length,
    });
  }
  partsFromEnd.push(html.slice(0, keptFrom));
  return {
    content: partsFromEnd.reverse().join(""),
    changed: true,
    stamped: orderedEdits.length,
  };
}

interface IdHolder {
  attr: ParsedAttribute;
  element: ParsedElement;
}

function idHoldersByValue(
  elements: readonly ParsedElement[],
  name: string,
): Map<string, IdHolder[]> {
  const byValue = new Map<string, IdHolder[]>();
  for (const element of elements) {
    const attr = getAttribute(element, name);
    const value = typeof attr?.value === "string" ? attr.value.trim() : "";
    if (!attr || !value) continue;
    const holder = { attr, element };
    const holders = byValue.get(value);
    if (holders) holders.push(holder);
    else byValue.set(value, [holder]);
  }
  for (const holders of byValue.values()) {
    holders.sort((a, b) => a.attr.start - b.attr.start);
  }
  return byValue;
}

const IDENTITY_ATTRIBUTE_RE =
  /\s(?:data-agent-native-node-id|id)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s/>]+)/gi;

function identityFreeMarkup(html: string, element: ParsedElement): string {
  return html
    .slice(element.start, element.end)
    .replace(IDENTITY_ATTRIBUTE_RE, "");
}

/**
 * Which holders keep an id. A holder whose markup matches one that already had
 * the id is the original, wherever a copy was inserted. Holders that match
 * nothing (identical or edited copies) take the rest in document order.
 */
function holdersToKeep(
  previous: readonly string[],
  next: readonly string[],
  quota: number,
): Set<number> {
  const unmatched = new Map<string, number>();
  for (const markup of previous) {
    unmatched.set(markup, (unmatched.get(markup) ?? 0) + 1);
  }
  const keep = new Set<number>();
  next.forEach((markup, index) => {
    const count = unmatched.get(markup) ?? 0;
    if (keep.size >= quota || count === 0) return;
    unmatched.set(markup, count - 1);
    keep.add(index);
  });
  for (let index = 0; keep.size < quota && index < next.length; index += 1) {
    keep.add(index);
  }
  return keep;
}

const RENAMEABLE_HTML_ID_RE = /^[A-Za-z][\w:.-]*$/;
const ID_LIST_REFERENCE_ATTRIBUTES = new Set([
  "aria-activedescendant",
  "aria-controls",
  "aria-describedby",
  "aria-details",
  "aria-errormessage",
  "aria-flowto",
  "aria-labelledby",
  "aria-owns",
  "for",
  "form",
  "headers",
  "list",
]);

function rewriteIdReferences(
  name: string,
  value: string,
  oldId: string,
  newId: string,
): string {
  if (name === "href" || name === "xlink:href") {
    return value === `#${oldId}` ? `#${newId}` : value;
  }
  let next = value;
  if (ID_LIST_REFERENCE_ATTRIBUTES.has(name)) {
    next = next.replace(/\S+/g, (token) => (token === oldId ? newId : token));
  }
  if (next.includes("url(")) {
    const escaped = oldId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    next = next.replace(
      new RegExp(`url\\((['"]?)#${escaped}\\1\\)`, "g"),
      `url($1#${newId}$1)`,
    );
  }
  return next;
}

/**
 * Rewrites references to a renamed id inside the element that was renamed.
 * `current` holds values already rewritten by a more deeply nested rename, so
 * the innermost copy's references win.
 */
function rewriteReferencesInSubtree(
  html: string,
  elements: readonly ParsedElement[],
  element: ParsedElement,
  oldId: string,
  newId: string,
  current: Map<number, { start: number; end: number; value: string }>,
): void {
  for (const candidate of elements) {
    if (candidate.start < element.start || candidate.start >= element.end) {
      continue;
    }
    for (const attr of candidate.attributes) {
      if (typeof attr.value !== "string") continue;
      const raw = html.slice(attr.start, attr.end);
      const equals = raw.indexOf("=");
      const afterEquals = raw.slice(equals + 1);
      const rest = afterEquals.trimStart();
      const quote = rest.charAt(0);
      const quoted = quote === '"' || quote === "'";
      const valueStart =
        attr.start +
        equals +
        1 +
        (afterEquals.length - rest.length) +
        (quoted ? 1 : 0);
      const rawValue = quoted ? rest.slice(1, rest.indexOf(quote, 1)) : rest;
      const existing = current.get(valueStart)?.value ?? rawValue;
      const rewritten = rewriteIdReferences(
        attr.lowerName,
        existing,
        oldId,
        newId,
      );
      if (rewritten !== existing) {
        current.set(valueStart, {
          start: valueStart,
          end: valueStart + rawValue.length,
          value: rewritten,
        });
      }
    }
  }
}

/**
 * An edit that copies an element copies its ids with it. Each id keeps the
 * holders the write did not add: a holder matching a previous holder's markup
 * keeps the id, and the others get a fresh node id or, for a markup `id`, the
 * next free `-N` suffix. A markup `id` is only renamed when it existed before
 * the write, so a new id repeated across freshly authored markup is left
 * alone. References to a renamed id inside the renamed subtree follow it.
 * Copies with identical markup cannot be told apart from their text, so
 * document order decides which of them keeps the id.
 */
export function reconcileIntroducedIdsInHtml(
  previousHtml: string,
  nextHtml: string,
): { content: string; restampedNodeIds: number; renamedHtmlIds: number } {
  const unchanged = {
    content: nextHtml,
    restampedNodeIds: 0,
    renamedHtmlIds: 0,
  };
  if (
    nextHtml === previousHtml ||
    !previousHtml.trim() ||
    isStandaloneHttpUrl(previousHtml) ||
    isStandaloneHttpUrl(nextHtml)
  ) {
    return unchanged;
  }
  const previousElements = parseHtmlElements(previousHtml);
  const nextElements = parseHtmlElements(nextHtml);
  const edits: Array<{ start: number; end: number; value: string }> = [];

  const previousNodeIds = idHoldersByValue(
    previousElements,
    "data-agent-native-node-id",
  );
  const nextNodeIds = idHoldersByValue(
    nextElements,
    "data-agent-native-node-id",
  );
  const usedNodeIds = new Set(nextNodeIds.keys());
  let restampedNodeIds = 0;
  for (const [value, holders] of nextNodeIds) {
    const before = previousNodeIds.get(value) ?? [];
    const keep = holdersToKeep(
      before.map((holder) => identityFreeMarkup(previousHtml, holder.element)),
      holders.map((holder) => identityFreeMarkup(nextHtml, holder.element)),
      Math.max(before.length, 1),
    );
    holders.forEach(({ attr }, index) => {
      if (keep.has(index)) return;
      const fresh = freshNodeId(
        usedNodeIds,
        `reconciled:${value}:${attr.start}`,
      );
      edits.push({
        start: attr.start,
        end: attr.end,
        value: `data-agent-native-node-id="${escapeHtmlAttribute(fresh)}"`,
      });
      restampedNodeIds += 1;
    });
  }

  const previousHtmlIds = idHoldersByValue(previousElements, "id");
  const nextHtmlIds = idHoldersByValue(nextElements, "id");
  const usedHtmlIds = new Set(nextHtmlIds.keys());
  const renamed: Array<{
    element: ParsedElement;
    oldId: string;
    newId: string;
  }> = [];
  for (const [value, holders] of nextHtmlIds) {
    const before = previousHtmlIds.get(value) ?? [];
    if (before.length < 1 || !RENAMEABLE_HTML_ID_RE.test(value)) continue;
    const keep = holdersToKeep(
      before.map((holder) => identityFreeMarkup(previousHtml, holder.element)),
      holders.map((holder) => identityFreeMarkup(nextHtml, holder.element)),
      before.length,
    );
    holders.forEach(({ attr, element }, index) => {
      if (keep.has(index)) return;
      let suffix = 2;
      while (usedHtmlIds.has(`${value}-${suffix}`)) suffix += 1;
      const newId = `${value}-${suffix}`;
      usedHtmlIds.add(newId);
      edits.push({
        start: attr.start,
        end: attr.end,
        value: `${attr.name}="${newId}"`,
      });
      renamed.push({ element, oldId: value, newId });
    });
  }

  const referenceValues = new Map<
    number,
    { start: number; end: number; value: string }
  >();
  const innermostFirst = [...renamed].sort(
    (a, b) =>
      a.element.end - a.element.start - (b.element.end - b.element.start),
  );
  for (const { element, oldId, newId } of innermostFirst) {
    rewriteReferencesInSubtree(
      nextHtml,
      nextElements,
      element,
      oldId,
      newId,
      referenceValues,
    );
  }
  edits.push(...referenceValues.values());

  if (edits.length === 0) return unchanged;
  let content = nextHtml;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    content = `${content.slice(0, edit.start)}${edit.value}${content.slice(edit.end)}`;
  }
  return {
    content,
    restampedNodeIds,
    renamedHtmlIds: renamed.length,
  };
}

export function ensureCodeLayerNodeIdInHtml(
  html: string,
  targetNodeId: string,
  options: {
    source?: CodeLayerSource;
    preferredId?: string;
    selector?: string;
  } = {},
): { content: string; changed: boolean; nodeId?: string } {
  const build = cachedProjectionBuild(html, options.source);
  const resolution = resolveTarget(build, {
    nodeId: targetNodeId,
    ...(options.selector ? { selector: options.selector } : {}),
  });
  const node = resolution.status === "resolved" ? resolution.node : undefined;
  if (!node) return { content: html, changed: false };
  const element = node.source
    ? build.elements.find((candidate) => candidate.start === node.source?.start)
    : undefined;
  if (!element) return { content: html, changed: false };

  const existingId = attributeValue(
    element,
    "data-agent-native-node-id",
  )?.trim();
  const allElements = parseHtmlElements(html);
  const idElements = existingId
    ? allElements.filter(
        (candidate) =>
          attributeValue(candidate, "data-agent-native-node-id") === existingId,
      )
    : [];
  const openTag = html.slice(element.start, element.openEnd);
  const idAttributes = Array.from(
    openTag.matchAll(
      /\sdata-agent-native-node-id\s*=\s*(?:"[^"]*"|'[^']*'|[^\s/>]+)/gi,
    ),
  );
  if (existingId && idElements.length === 1 && idAttributes.length === 1) {
    return { content: html, changed: false, nodeId: existingId };
  }

  const usedIds = new Set(
    allElements
      .map((candidate) =>
        attributeValue(candidate, "data-agent-native-node-id")?.trim(),
      )
      .filter((value): value is string => Boolean(value)),
  );
  const baseId =
    options.preferredId?.trim() || stableAttributeValueForNode(node);
  let nodeId = baseId;
  let suffix = 1;
  while (usedIds.has(nodeId)) {
    nodeId = `an-${hashStable(`${baseId}:${suffix}`)}`;
    suffix += 1;
  }

  let nextOpenTag = openTag;
  if (idAttributes.length === 0) {
    const closeIndex = nextOpenTag.trimEnd().endsWith("/>")
      ? nextOpenTag.lastIndexOf("/")
      : nextOpenTag.length - 1;
    nextOpenTag = `${nextOpenTag.slice(0, closeIndex)} data-agent-native-node-id="${escapeHtmlAttribute(nodeId)}"${nextOpenTag.slice(closeIndex)}`;
  } else {
    for (let index = idAttributes.length - 1; index >= 0; index -= 1) {
      const match = idAttributes[index];
      if (!match || match.index === undefined) continue;
      const value =
        index === 0
          ? ` data-agent-native-node-id="${escapeHtmlAttribute(nodeId)}"`
          : "";
      nextOpenTag = `${nextOpenTag.slice(0, match.index)}${value}${nextOpenTag.slice(match.index + match[0].length)}`;
    }
  }

  return {
    content: `${html.slice(0, element.start)}${nextOpenTag}${html.slice(element.openEnd)}`,
    changed: true,
    nodeId,
  };
}

export function removeCodeLayerNodeFromHtml(
  html: string,
  node: CodeLayerNode,
): string | null {
  if (!node.source) return null;
  if (node.tag === "html" || node.tag === "body") return null;
  const start = node.source.start;
  const end = node.source.end;
  if (start < 0 || end <= start || end > html.length) return null;
  return pruneDeletedNativeEffects(
    html,
    `${html.slice(0, start)}${html.slice(end)}`,
  );
}

type CodeLayerTreeFields = Omit<CodeLayerTreeNode, "children">;

// Keyed on dataAttributes, which the projection patcher keeps only for nodes
// whose own data is unchanged; a node's type also reads its children's tags.
const treeFieldsByNodeData = new WeakMap<object, CodeLayerTreeFields>();

function treeFieldsFor(
  node: CodeLayerNode,
  nodesById: ReadonlyMap<string, CodeLayerNode>,
): CodeLayerTreeFields {
  const cached = treeFieldsByNodeData.get(node.dataAttributes);
  if (cached?.id === node.id) return cached;
  const componentName = node.componentInstance?.name;
  const explicitLayerName =
    node.layerNameSource === "attribute" ? node.layerName : undefined;
  const type = treeTypeForNode(node, nodesById);
  const selectionTone = componentSelectionTone({
    componentId: node.dataAttributes[COMPONENT_ID_ATTR],
    componentName: node.dataAttributes[COMPONENT_NAME_ATTR],
    componentRef: node.dataAttributes[COMPONENT_REF_ATTR],
    variant: node.dataAttributes[`${COMPONENT_PROP_PREFIX}variant`],
  });
  const fields: CodeLayerTreeFields = {
    id: node.id,
    name:
      explicitLayerName ??
      componentName ??
      unnamedLayerName(node, type) ??
      node.layerName,
    type,
    isNativeTextPrimitive: node.dataAttributes["data-an-primitive"] === "text",
    isComponent: treeNodeIsComponent(node),
    ...(selectionTone !== "object" || type === "component"
      ? { selectionTone }
      : {}),
    tag: node.tag,
    selector: node.selector,
    detail: `<${node.tag}>`,
    layout: {
      display: node.layout.display,
      flexDirection: node.layout.flexDirection,
      alignItems: node.layout.alignItems,
      justifyContent: node.layout.justifyContent,
      isFlexContainer: node.layout.isFlexContainer,
      isGridContainer: node.layout.isGridContainer,
      parentDisplay: node.layout.parentDisplay,
    },
    badge:
      node.layerNameSource === "attribute" && node.layerNameAttribute
        ? node.layerNameAttribute
        : undefined,
    renamable: node.source != null,
  };
  treeFieldsByNodeData.set(node.dataAttributes, fields);
  return fields;
}

const treesByProjection = new WeakMap<
  CodeLayerProjection,
  CodeLayerTreeNode[]
>();

/**
 * The tree for a projection, shared by every caller that does not mutate it.
 * Rebuilding an equal tree per render leaves a copy behind in each render a
 * closure still references.
 */
export function cachedCodeLayerTree(
  projection: CodeLayerProjection,
): CodeLayerTreeNode[] {
  let tree = treesByProjection.get(projection);
  if (!tree) {
    tree = buildCodeLayerTree(projection);
    treesByProjection.set(projection, tree);
  }
  return tree;
}

const nodesByIdByProjection = new WeakMap<
  CodeLayerProjection,
  ReadonlyMap<string, CodeLayerNode>
>();

export function cachedCodeLayerNodeById(
  projection: CodeLayerProjection,
): ReadonlyMap<string, CodeLayerNode> {
  let nodeById = nodesByIdByProjection.get(projection);
  if (!nodeById) {
    nodeById = new Map(projection.nodes.map((node) => [node.id, node]));
    nodesByIdByProjection.set(projection, nodeById);
  }
  return nodeById;
}

export function buildCodeLayerTree(
  projection: CodeLayerProjection,
): CodeLayerTreeNode[] {
  const nodesById = new Map(projection.nodes.map((node) => [node.id, node]));
  const treeById = new Map<string, CodeLayerTreeNode>();

  for (const node of projection.nodes) {
    treeById.set(node.id, { ...treeFieldsFor(node, nodesById), children: [] });
  }

  const childIdsByParentId = new Map<string, Set<string>>();
  for (const node of projection.nodes) {
    const parent =
      node.parentId && nodesById.has(node.parentId)
        ? treeById.get(node.parentId)
        : undefined;
    const treeNode = treeById.get(node.id);
    if (!parent || !treeNode || parent.id === treeNode.id) continue;
    if (
      parent.type === "text" &&
      INLINE_TEXT_TAGS.has(node.tag) &&
      node.layerNameSource !== "attribute"
    ) {
      continue;
    }
    const childIds = childIdsByParentId.get(parent.id) ?? new Set<string>();
    if (childIds.has(treeNode.id)) continue;
    childIds.add(treeNode.id);
    childIdsByParentId.set(parent.id, childIds);
    parent.children.push(treeNode);
  }

  const roots: CodeLayerTreeNode[] = [];
  const rootIds = new Set<string>();
  const appendRoot = (id: string) => {
    if (rootIds.has(id)) return;
    const treeNode = treeById.get(id);
    if (!treeNode) return;
    rootIds.add(id);
    roots.push(treeNode);
  };

  projection.rootNodeIds.forEach(appendRoot);
  for (const node of projection.nodes) {
    if (!node.parentId) appendRoot(node.id);
  }
  return compactCodeLayerTreeNodes(roots, nodesById);
}

function normalizeSelectorForMatch(selector: string): string {
  selector = sourceEquivalentSelectorPath(selector);
  let normalized = "";
  let quote: string | null = null;
  let escaped = false;
  let bracketDepth = 0;
  let parenDepth = 0;
  for (const character of selector.trim()) {
    if (quote) {
      normalized += character;
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      normalized += character;
      continue;
    }
    if (character === "[") bracketDepth += 1;
    if (character === "]") bracketDepth -= 1;
    if (character === "(") parenDepth += 1;
    if (character === ")") parenDepth -= 1;
    if (character === ">" && bracketDepth === 0 && parenDepth === 0) {
      normalized = `${normalized.trimEnd()} > `;
    } else if (/\s/.test(character) && bracketDepth === 0 && parenDepth === 0) {
      if (normalized && !normalized.endsWith(" ")) normalized += " ";
    } else {
      normalized += character;
    }
  }
  return normalized.trim();
}

function selectorPartTag(selectorPart: string): string | null {
  const match = selectorPart.trim().match(/^([A-Za-z][A-Za-z0-9:-]*)/);
  return match?.[1]?.toLowerCase() ?? null;
}

function isDocumentRootSelectorPart(selectorPart: string): boolean {
  const tag = selectorPartTag(selectorPart);
  return tag === "html" || tag === "body";
}

function positionStripKeepsEvidence(selector: string): boolean {
  return selector
    .split(">")
    .map((part) => part.trim())
    .filter((part) => /:nth-of-type\(\d+\)/.test(part))
    .every((part) => /[.#[]/.test(part.replace(/:nth-of-type\(\d+\)/g, "")));
}

function stripPositionalNthOfType(selector: string): string {
  return selector.replace(/:nth-of-type\(\d+\)/g, "");
}

function lastSelectorPart(selector: string): string {
  const parts = normalizeSelectorForMatch(selector).split(" > ");
  return parts[parts.length - 1] ?? selector;
}

function simpleSelectorMatches(node: CodeLayerNode, selector: string): boolean {
  if (!selector) return false;
  if (selector.startsWith("#")) {
    return node.attributes.id === selector.slice(1);
  }
  const tagIdMatch = selector.match(/^([A-Za-z][A-Za-z0-9:-]*)#(.+)$/);
  if (tagIdMatch?.[1]) {
    return (
      node.tag === tagIdMatch[1].toLowerCase() &&
      node.attributes.id === tagIdMatch[2]
    );
  }
  if (selector.startsWith(".")) {
    const required = selector
      .split(".")
      .map((item) => item.trim())
      .filter(Boolean);
    return required.every((item) => node.classes.includes(item));
  }
  const dataMatch = selector.match(
    /^(?:([A-Za-z][A-Za-z0-9:-]*)?)?\[([A-Za-z_][A-Za-z0-9_:.-]*)=(?:"([^"]*)"|'([^']*)')\]$/,
  );
  if (dataMatch?.[2]) {
    const tag = dataMatch[1]?.toLowerCase();
    const attribute = dataMatch[2].toLowerCase();
    const expected = dataMatch[3] ?? dataMatch[4] ?? "";
    const actual = attribute.startsWith("data-")
      ? node.dataAttributes[attribute]
      : node.attributes[attribute];
    return (!tag || node.tag === tag) && actual === expected;
  }
  const tagClassMatch = selector.match(
    /^([A-Za-z][A-Za-z0-9:-]*)(\.[A-Za-z0-9_-]+)+$/,
  );
  if (tagClassMatch?.[1]) {
    const tag = tagClassMatch[1].toLowerCase();
    const required = selector.slice(tag.length).split(".").filter(Boolean);
    return (
      node.tag === tag && required.every((item) => node.classes.includes(item))
    );
  }
  const nthMatch = selector.match(
    /^([A-Za-z][A-Za-z0-9:-]*)(?::nth-of-type\((\d+)\))$/,
  );
  if (nthMatch?.[1]) {
    return (
      node.tag === nthMatch[1].toLowerCase() &&
      lastSelectorPart(node.path).endsWith(`:nth-of-type(${nthMatch[2]})`)
    );
  }
  return node.tag === selector.toLowerCase();
}

function unescapeCssAttributeValue(value: string): string {
  return value.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
}

function splitCssListAtTopLevel(value: string): string[] | null {
  const result: string[] = [];
  let start = 0;
  let quote: string | null = null;
  let bracketDepth = 0;
  let parenDepth = 0;

  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (!character) continue;
    if (character === "\\") {
      index += 1;
      continue;
    }
    if (quote) {
      if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (character === "[") bracketDepth += 1;
    else if (character === "]") bracketDepth -= 1;
    else if (bracketDepth === 0 && character === "(") parenDepth += 1;
    else if (bracketDepth === 0 && character === ")") parenDepth -= 1;
    if (bracketDepth < 0 || parenDepth < 0) return null;
    if (character === "," && bracketDepth === 0 && parenDepth === 0) {
      result.push(value.slice(start, index).trim());
      start = index + 1;
    }
  }
  if (quote || bracketDepth !== 0 || parenDepth !== 0) return null;
  result.push(value.slice(start).trim());
  return result;
}

function extractNotPseudoSelectors(
  selector: string,
): { selector: string; negatedSelectors: string[] } | null {
  let remaining = "";
  const negatedSelectors: string[] = [];
  let quote: string | null = null;
  let bracketDepth = 0;

  for (let index = 0; index < selector.length; index += 1) {
    const character = selector[index];
    if (!character) continue;
    if (character === "\\") {
      remaining += character;
      const escaped = selector[index + 1];
      if (escaped) {
        remaining += escaped;
        index += 1;
      }
      continue;
    }
    if (quote) {
      remaining += character;
      if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      remaining += character;
      continue;
    }
    if (character === "[") bracketDepth += 1;
    else if (character === "]") bracketDepth -= 1;
    if (bracketDepth < 0) return null;

    if (
      bracketDepth === 0 &&
      selector.slice(index, index + 5).toLowerCase() === ":not("
    ) {
      let depth = 1;
      let innerQuote: string | null = null;
      let innerBracketDepth = 0;
      let end = index + 5;
      for (; end < selector.length; end += 1) {
        const innerCharacter = selector[end];
        if (!innerCharacter) continue;
        if (innerCharacter === "\\") {
          end += 1;
          continue;
        }
        if (innerQuote) {
          if (innerCharacter === innerQuote) innerQuote = null;
          continue;
        }
        if (innerCharacter === '"' || innerCharacter === "'") {
          innerQuote = innerCharacter;
          continue;
        }
        if (innerCharacter === "[") innerBracketDepth += 1;
        else if (innerCharacter === "]") innerBracketDepth -= 1;
        else if (innerBracketDepth === 0 && innerCharacter === "(") {
          depth += 1;
        } else if (innerBracketDepth === 0 && innerCharacter === ")") {
          depth -= 1;
          if (depth === 0) break;
        }
      }
      if (depth !== 0 || innerQuote || innerBracketDepth !== 0) return null;
      const argumentsList = splitCssListAtTopLevel(
        selector.slice(index + 5, end),
      );
      if (!argumentsList || argumentsList.some((value) => !value)) return null;
      negatedSelectors.push(...argumentsList);
      index = end;
      continue;
    }
    remaining += character;
  }
  if (quote || bracketDepth !== 0) return null;
  return { selector: remaining, negatedSelectors };
}

function isSupportedStaticSelector(selector: string): boolean {
  const extracted = extractNotPseudoSelectors(selector);
  if (!extracted) return false;
  if (
    extracted.negatedSelectors.some(
      (nested) => !isSupportedStaticSelector(nested),
    )
  ) {
    return false;
  }
  let base = extracted.selector.trim();
  const nthOfType = base.match(/:nth-of-type\(\d+\)$/);
  if (nthOfType?.index !== undefined) {
    base = base.slice(0, nthOfType.index);
  }
  if (!base) return true;

  if (base.startsWith("*")) {
    base = base.slice(1);
  } else {
    const tag = base.match(/^[A-Za-z][A-Za-z0-9-]*/);
    if (tag?.[0]) base = base.slice(tag[0].length);
  }

  while (base) {
    const identifier = base.match(/^[.#][A-Za-z_][A-Za-z0-9_-]*/);
    if (identifier?.[0]) {
      base = base.slice(identifier[0].length);
      continue;
    }

    const attribute = base.match(
      /^\[([A-Za-z_][A-Za-z0-9_:.-]*)=(?:"(?:\\"|[^"])*"|'(?:\\'|[^'])*')\]/,
    );
    if (attribute?.[0]) {
      base = base.slice(attribute[0].length);
      continue;
    }

    return false;
  }
  return true;
}

function simpleSelectorMatchesElement(
  element: ParsedElement,
  selector: string,
): boolean {
  let remaining = selector.trim();
  if (!remaining) return false;

  const extractedNotSelectors = extractNotPseudoSelectors(remaining);
  if (!extractedNotSelectors) return true;
  remaining = extractedNotSelectors.selector.trim() || "*";
  for (const negatedSelector of extractedNotSelectors.negatedSelectors) {
    if (
      isSupportedStaticSelector(negatedSelector) &&
      simpleSelectorMatchesElement(element, negatedSelector)
    ) {
      return false;
    }
  }

  const nthMatch = remaining.match(/:nth-of-type\((\d+)\)$/);
  if (nthMatch?.[1]) {
    if (element.nthOfType !== Number(nthMatch[1])) return false;
    remaining = remaining.slice(0, nthMatch.index).trim();
  }

  const tagMatch = remaining.match(/^([A-Za-z][A-Za-z0-9:-]*)/);
  if (tagMatch?.[1] && element.tag !== tagMatch[1].toLowerCase()) {
    return false;
  }

  const attributeSelectorPattern =
    /\[([A-Za-z_][A-Za-z0-9_:.-]*)=(?:"((?:\\"|[^"])*)"|'((?:\\'|[^'])*)')\]/g;
  const attributes = Array.from(remaining.matchAll(attributeSelectorPattern));
  for (const match of attributes) {
    const name = match[1];
    if (!name) return false;
    const expected = unescapeCssAttributeValue(match[2] ?? match[3] ?? "");
    if (attributeValue(element, name) !== expected) return false;
  }

  const outsideAttributeValues = remaining.replace(
    attributeSelectorPattern,
    " ",
  );
  const idMatch = outsideAttributeValues.match(/#([A-Za-z_][A-Za-z0-9_-]*)/);
  if (idMatch?.[1] && attributeValue(element, "id") !== idMatch[1]) {
    return false;
  }

  const classes = classList(element);
  const requiredClasses = Array.from(
    outsideAttributeValues.matchAll(/\.([A-Za-z_][A-Za-z0-9_-]*)/g),
    (match) => match[1],
  ).filter((value): value is string => Boolean(value));
  if (requiredClasses.some((className) => !classes.includes(className))) {
    return false;
  }

  return Boolean(
    tagMatch ||
    idMatch ||
    attributes.length > 0 ||
    requiredClasses.length > 0 ||
    nthMatch ||
    remaining === "*",
  );
}

function selectorPathMatchesElement(
  element: ParsedElement | undefined,
  parts: readonly string[],
  elements: readonly ParsedElement[],
): boolean {
  if (parts.length <= 1) return false;

  let current: ParsedElement | undefined = element;
  for (let index = parts.length - 1; index >= 0; index -= 1) {
    const selectorPart = parts[index];
    if (!selectorPart) return false;
    if (!current) {
      if (isDocumentRootSelectorPart(selectorPart)) continue;
      return false;
    }
    if (!simpleSelectorMatchesElement(current, selectorPart)) return false;
    current =
      current.parentIndex === undefined
        ? undefined
        : elements[current.parentIndex];
  }
  return true;
}

const stableSourceIdIndexes = new WeakMap<
  CodeLayerProjection,
  Map<string, CodeLayerNode[]>
>();

// A node the caller's own projection names by stable id, found without a
// parse; null when the id is missing or ambiguous.
export function codeLayerNodeWithStableSourceId(
  projection: CodeLayerProjection,
  sourceId: string,
): CodeLayerNode | null {
  const matches = nodesWithStableSourceId(projection, sourceId);
  return matches.length === 1 ? matches[0]! : null;
}

function nodesWithStableSourceId(
  projection: CodeLayerProjection,
  sourceId: string,
): CodeLayerNode[] {
  let index = stableSourceIdIndexes.get(projection);
  if (!index) {
    index = new Map();
    for (const node of projection.nodes) {
      const ids = new Set([
        node.id,
        ...STABLE_NODE_ID_ATTRIBUTES.map((name) => node.dataAttributes[name]),
        node.attributes.id,
      ]);
      for (const id of ids) {
        if (typeof id !== "string" || !id) continue;
        const nodes = index.get(id);
        if (nodes) nodes.push(node);
        else index.set(id, [node]);
      }
    }
    stableSourceIdIndexes.set(projection, index);
  }
  return index.get(sourceId) ?? [];
}

interface SelectorQuery {
  normalized: string;
  hasDirectPath: boolean;
  pathParts: readonly string[];
  lastPart: string;
}

function selectorQuery(selector: string): SelectorQuery {
  const normalized = normalizeSelectorForMatch(selector);
  return {
    normalized,
    hasDirectPath: normalized.includes(" > "),
    pathParts: normalizeSelectorForMatch(normalized)
      .split(" > ")
      .map((part) => part.trim())
      .filter(Boolean),
    lastPart: lastSelectorPart(normalized),
  };
}

// A selector lookup tests every node of the screen, so a node's selectors are
// normalized once per projection, not once per lookup.
const normalizedSelectorsByNode = new WeakMap<
  CodeLayerNode,
  readonly string[]
>();

function normalizedNodeSelectors(node: CodeLayerNode): readonly string[] {
  let normalized = normalizedSelectorsByNode.get(node);
  if (!normalized) {
    normalized = [node.selector, node.path, ...node.selectors].map(
      normalizeSelectorForMatch,
    );
    normalizedSelectorsByNode.set(node, normalized);
  }
  return normalized;
}

function selectorMatches(
  node: CodeLayerNode,
  query: SelectorQuery,
  element: ParsedElement | undefined,
  elements: readonly ParsedElement[],
): boolean {
  const { normalized: normalizedSelector, hasDirectPath, lastPart } = query;
  const nodeSelectors = normalizedNodeSelectors(node);
  if (nodeSelectors.includes(normalizedSelector)) return true;
  if (
    hasDirectPath &&
    nodeSelectors.some((candidate) =>
      candidate.endsWith(` > ${normalizedSelector}`),
    )
  ) {
    return true;
  }
  if (
    hasDirectPath &&
    selectorPathMatchesElement(element, query.pathParts, elements)
  ) {
    return true;
  }
  if (hasDirectPath) return false;
  if (simpleSelectorMatches(node, normalizedSelector)) return true;
  return (
    lastPart !== normalizedSelector && simpleSelectorMatches(node, lastPart)
  );
}

function resolveTarget(
  build: ProjectionBuild,
  target: EditIntentTarget,
): EditIntentResolution {
  const { projection, elementByNodeId } = build;
  const matchesForSelector = (value: string): CodeLayerNode[] => {
    const query = selectorQuery(value);
    return projection.nodes.filter((node) =>
      selectorMatches(
        node,
        query,
        elementByNodeId.get(node.id),
        build.elements,
      ),
    );
  };
  if (target.nodeId) {
    const matches = nodesWithStableSourceId(projection, target.nodeId);
    if (matches.length === 1 && matches[0]) {
      return { status: "resolved", node: matches[0] };
    }
    if (matches.length > 1) {
      const selectorMatchesById = target.selector
        ? matchesForSelector(target.selector).filter((candidate) =>
            matches.includes(candidate),
          )
        : [];
      if (selectorMatchesById.length === 1 && selectorMatchesById[0]) {
        return { status: "resolved", node: selectorMatchesById[0] };
      }
      return {
        status: "conflict",
        message: `Node id "${target.nodeId}" matched ${matches.length} code layer nodes.`,
      };
    }
    if (!target.selector || target.nodeId.startsWith("html:")) {
      return {
        status: "conflict",
        message: `No code layer node exists for nodeId "${target.nodeId}".`,
      };
    }
  }

  if (!target.selector) {
    return {
      status: "conflict",
      message:
        "Edit intent must include either target.nodeId or target.selector.",
    };
  }

  const selectorValue = target.selector ?? "";
  const matches = matchesForSelector(selectorValue);
  if (matches.length === 1 && matches[0]) {
    return { status: "resolved", node: matches[0] };
  }
  if (matches.length > 1) {
    return {
      status: "conflict",
      message: `Selector "${selectorValue}" matched ${matches.length} code layer nodes.`,
    };
  }

  const positionTolerantSelector = stripPositionalNthOfType(selectorValue);
  if (positionTolerantSelector && positionTolerantSelector !== selectorValue) {
    const tolerantMatches = matchesForSelector(positionTolerantSelector);
    if (tolerantMatches.length === 1 && tolerantMatches[0]) {
      if (!positionStripKeepsEvidence(selectorValue)) {
        return {
          status: "conflict",
          message: `Selector "${selectorValue}" identifies its target only by position, and this source has no such position. Re-select the element to refresh its id.`,
        };
      }
      return { status: "resolved", node: tolerantMatches[0] };
    }
    if (tolerantMatches.length > 1) {
      return {
        status: "conflict",
        message: `Selector "${selectorValue}" matched ${tolerantMatches.length} code layer nodes after ignoring positional :nth-of-type (the element may have been reordered or added at runtime). Re-select the element to refresh its id.`,
      };
    }
  }

  return {
    status: "conflict",
    message: `Selector "${selectorValue}" did not match a code layer node.`,
  };
}

export function resolveCodeLayerTarget(
  html: string,
  target: EditIntentTarget,
  options: { source?: CodeLayerSource } = {},
): { projection: CodeLayerProjection; resolution: EditIntentResolution } {
  const build = cachedProjectionBuild(html, options.source);
  return {
    projection: build.projection,
    resolution: resolveTarget(build, target),
  };
}

function summarizeNode(node: CodeLayerNode): PatchNodeSummary {
  return {
    nodeId: node.id,
    selector: node.selector,
    tag: node.tag,
    classes: [...node.classes],
    style: { ...node.style },
    textSnippet: node.textSnippet,
    paintsOwnText: node.paintsOwnText,
    repeatXFor: node.repeatXFor,
  };
}

function patchResult(
  status: PatchResultStatus,
  source: CodeLayerSource,
  intent: EditIntent,
  changed: boolean,
  message: string,
  node?: CodeLayerNode,
  capability?: EditCapability,
  before?: PatchNodeSummary,
  after?: PatchNodeSummary,
): PatchResult {
  return {
    status,
    source,
    intent,
    target: node
      ? { nodeId: node.id, selector: node.selector, tag: node.tag }
      : undefined,
    capability,
    before,
    after,
    changed,
    message,
  };
}

function replaceOrInsertAttribute(
  html: string,
  element: ParsedElement,
  name: string,
  value: string,
): string {
  const escaped = escapeHtmlAttribute(value);
  const existing = getAttribute(element, name);
  if (existing) {
    return `${html.slice(0, existing.start)}${existing.name}="${escaped}"${html.slice(existing.end)}`;
  }

  const rawOpen = html.slice(element.start, element.openEnd);
  const closeIndex = element.openEnd - 1;
  const slashIndex = rawOpen.trimEnd().endsWith("/>")
    ? html.lastIndexOf("/", closeIndex)
    : -1;
  const insertAt = slashIndex > element.start ? slashIndex : closeIndex;
  return `${html.slice(0, insertAt)} ${name}="${escaped}"${html.slice(insertAt)}`;
}

export function migrateMaxWidthClassBoundsInHtml(
  html: string,
  boundMap: ReadonlyMap<number, number | null>,
): string | null {
  if (boundMap.size === 0) return html;
  const updates: Array<{ element: ParsedElement; className: string }> = [];

  for (const element of parseHtmlElements(html)) {
    const currentClass = attributeValue(element, "class");
    if (currentClass === null) continue;
    const nextClass = migrateMaxWidthClassBounds(currentClass, boundMap);
    if (nextClass === null) {
      // coercion-ok: callers treat null as a typed migration refusal.
      return null;
    }
    if (nextClass !== currentClass) {
      updates.push({ element, className: nextClass });
    }
  }

  let nextHtml = html;
  for (let index = updates.length - 1; index >= 0; index -= 1) {
    const update = updates[index];
    if (!update) continue;
    nextHtml = replaceOrInsertAttribute(
      nextHtml,
      update.element,
      "class",
      update.className,
    );
  }
  return nextHtml;
}

const OLD_DRAG_TEXT_NORMAL_LINE_HEIGHT = 1.2;
const HEIGHT_ROUNDING_SLACK_PX = 1;
const OLD_DRAG_TEXT_DEFAULT_FONT_SIZE = 16;

function declaredPx(value: string | undefined): number | null {
  const match = /^(\d+(?:\.\d+)?)px$/i.exec((value ?? "").trim());
  return match?.[1] ? Number(match[1]) : null;
}

function oneLineHeightPx(parsed: ParsedStyleDeclarations): number {
  const fontSize =
    declaredPx(lastDeclarationValue(parsed, "font-size")) ??
    OLD_DRAG_TEXT_DEFAULT_FONT_SIZE;
  const lineHeight = (lastDeclarationValue(parsed, "line-height") ?? "")
    .trim()
    .toLowerCase();
  if (/^\d+(\.\d+)?$/.test(lineHeight)) return fontSize * Number(lineHeight);
  if (/^\d+(\.\d+)?%$/.test(lineHeight)) {
    return (fontSize * Number.parseFloat(lineHeight)) / 100;
  }
  return declaredPx(lineHeight) ?? fontSize * OLD_DRAG_TEXT_NORMAL_LINE_HEIGHT;
}

export function migrateOverflowingFixedTextHeightsInHtml(html: string): string {
  if (!html.includes("data-an-primitive")) return html;
  const elements = parseHtmlElements(html);
  const updates: Array<{ element: ParsedElement; style: string }> = [];
  for (const element of elements) {
    if (
      element.selfClosing ||
      attributeValue(element, "data-an-primitive") !== "text"
    ) {
      continue;
    }
    let locked = false;
    for (
      let node: ParsedElement | undefined = element;
      node;
      node =
        node.parentIndex === undefined ? undefined : elements[node.parentIndex]
    ) {
      const lock = attributeValue(node, "data-agent-native-locked");
      if (lock !== null && lock !== "false") locked = true;
    }
    if (locked) continue;
    const content = html.slice(element.contentStart, element.contentEnd);
    if (content.replace(/<[^>]*>/g, "").trim() === "") continue;
    const styleAttribute = attributeValue(element, "style");
    if (styleAttribute === null) continue;
    let parsed: ParsedStyleDeclarations;
    try {
      parsed = parseStyleDeclarations(styleAttribute);
    } catch (error) {
      if (error instanceof InvalidInlineStyleError) continue;
      throw error;
    }
    const height = declaredPx(lastDeclarationValue(parsed, "height"));
    if (height === null) continue;
    const clips = ["overflow", "overflow-y", "text-overflow", "line-clamp"]
      .concat("-webkit-line-clamp")
      .some((property) => {
        const value = (lastDeclarationValue(parsed, property) ?? "")
          .trim()
          .toLowerCase();
        return value !== "" && value !== "visible" && value !== "none";
      });
    if (clips) continue;
    const lines = 1 + (content.match(/<br\b/gi)?.length ?? 0);
    if (height + HEIGHT_ROUNDING_SLACK_PX >= lines * oneLineHeightPx(parsed)) {
      continue;
    }
    setStyleDeclaration(parsed, "height", "auto");
    if (lastDeclarationValue(parsed, "min-height") === undefined) {
      setStyleDeclaration(parsed, "min-height", "1lh");
    }
    updates.push({ element, style: serializeStyleDeclarations(parsed) });
  }
  let next = html;
  for (const update of [...updates].reverse()) {
    next = replaceOrInsertAttribute(
      next,
      update.element,
      "style",
      update.style,
    );
  }
  return next;
}

function removeAttributeFromHtml(
  html: string,
  element: ParsedElement,
  name: string,
): string {
  const attribute = getAttribute(element, name);
  return attribute
    ? `${html.slice(0, attribute.start)}${html.slice(attribute.end)}`
    : html;
}

function setStyleValue(
  currentStyle: string | null,
  property: VisualStyleProperty,
  value: string,
): string {
  const declarations = parseStyleDeclarations(currentStyle);
  setStyleDeclaration(declarations, property, value);
  return serializeStyleDeclarations(declarations);
}

function lastDeclarationValue(
  parsed: ParsedStyleDeclarations,
  property: string,
): string | undefined {
  const key = cssPropertyKey(property);
  const matches = parsed.declarations.filter(
    (declaration) => cssPropertyKey(declaration.prop) === key,
  );
  return matches[matches.length - 1]?.value;
}

function withBorderAreaFallback(style: string, editedProperty: string): string {
  const parsed = parseStyleDeclarations(style);
  const clip = lastDeclarationValue(parsed, "background-clip") ?? "";
  const plainSize = lastDeclarationValue(parsed, "background-size");
  const aliasSize = lastDeclarationValue(parsed, "-webkit-background-size");
  const hasFallback = aliasSize !== undefined;
  const realSize =
    editedProperty === "background-size"
      ? plainSize
      : (borderAreaSupportedBranch(aliasSize) ?? plainSize);
  const index = borderAreaLayerIndex(clip);
  if (index < 0 && !hasFallback) return style;
  removeStyleDeclarations(parsed, [...BORDER_AREA_FALLBACK_PROPERTIES]);
  if (index < 0) {
    if (realSize) setStyleDeclaration(parsed, "background-size", realSize);
    return serializeStyleDeclarations(parsed);
  }
  const fallback = borderAreaFallback(
    lastDeclarationValue(parsed, "background-image") ?? "",
    realSize ?? "auto",
    index,
  );
  for (const [property, value] of Object.entries(fallback)) {
    setStyleDeclaration(parsed, property, value);
  }
  return serializeStyleDeclarations(parsed);
}

const VECTOR_PAINT_PRIMITIVES = new Set([
  "pasted-svg",
  "path",
  "line",
  "arrow",
  "polygon",
  "star",
  "rect",
  "rectangle",
  "ellipse",
  "circle",
]);

const VECTOR_SHAPE_TAGS = new Set([
  "path",
  "polygon",
  "ellipse",
  "circle",
  "rect",
  "line",
  "polyline",
  "use",
]);

function vectorShapeDescendants(
  element: ParsedElement,
  elements: ParsedElement[],
): ParsedElement[] {
  const pending = [...element.childIndexes].reverse();
  const shapes: ParsedElement[] = [];
  while (pending.length) {
    const childIndex = pending.pop();
    const child = childIndex === undefined ? undefined : elements[childIndex];
    if (!child) continue;
    if (VECTOR_SHAPE_TAGS.has(child.tag)) {
      shapes.push(child);
    } else if (child.tag === "g") {
      for (let index = child.childIndexes.length - 1; index >= 0; index -= 1) {
        const nestedIndex = child.childIndexes[index];
        if (nestedIndex !== undefined) pending.push(nestedIndex);
      }
    }
  }
  return shapes;
}

function uniqueVectorShapeDescendant(
  element: ParsedElement,
  elements: ParsedElement[],
): ParsedElement | null {
  const shapes = vectorShapeDescendants(element, elements);
  return shapes.length === 1 ? (shapes[0] ?? null) : null;
}

function vectorShapeOwnerSvg(
  shape: ParsedElement,
  elements: ParsedElement[],
): ParsedElement | null {
  let parentIndex = shape.parentIndex;
  let nearestSvg: ParsedElement | null = null;
  while (parentIndex !== undefined) {
    const parent = elements[parentIndex];
    if (!parent) return null;
    if (parent.tag === "svg") {
      if (attributeValue(parent, "data-an-primitive") === "pasted-svg") {
        return parent;
      }
      nearestSvg ??= parent;
    }
    parentIndex = parent.parentIndex;
  }
  return nearestSvg;
}

const VECTOR_PAINT_PROPERTIES = [
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-opacity",
] as const;

const VECTOR_STROKE_POSITION = "data-an-vector-stroke-position";
export const PEN_CORNER_RADIUS_ATTRIBUTE = "data-an-corner-radius";
const VECTOR_STROKE_GRADIENT_PROPERTY = "--an-vector-stroke-gradient";
const CSS_BORDER_GRADIENT_PROPERTY = "--an-css-border-gradient";
const CSS_BORDER_SOLID_COLOR_PROPERTY = "--an-css-border-solid-color";

function cssBorderShorthandParts(value: string | undefined) {
  if (!value) return null;
  const width = value.match(
    /(?:^|\s)((?:thin|medium|thick|(?:\d*\.)?\d+(?:px|em|rem|pt|pc|in|cm|mm|q|ex|ch|vw|vh|vmin|vmax)?))(?=\s|$)/i,
  )?.[1];
  const style = value.match(/(?:^|\s)(solid)(?=\s|$)/i)?.[1];
  if (!width || !style) return null;
  const color = value
    .replace(new RegExp(`(?:^|\\s)${width}(?=\\s|$)`, "i"), " ")
    .replace(/(?:^|\s)solid(?=\s|$)/i, " ")
    .trim();
  return color ? { width, style, color } : null;
}
const VECTOR_STROKE_GRADIENT_MARKER = "data-an-vector-stroke-gradient";
const VECTOR_FILL_GRADIENT_PROPERTY = "--an-vector-fill-gradient";
const VECTOR_FILL_GRADIENT_MARKER = "data-an-vector-fill-gradient";
const VECTOR_STROKE_OVERLAY = "data-an-vector-stroke-overlay";
const VECTOR_STROKE_LOGICAL_WIDTH = "data-an-vector-logical-width";
const VECTOR_STROKE_GENERATED_DEFS = "data-an-vector-stroke-defs";
const VECTOR_STROKE_GEOMETRY = "data-an-vector-stroke-geometry";
const VECTOR_STROKE_ORIGINAL_OVERFLOW =
  "data-an-vector-stroke-original-overflow";
const VECTOR_STROKE_ORIGINAL_OVERFLOW_PRIORITY =
  "data-an-vector-stroke-original-overflow-priority";

function vectorStrokeOverlay(
  element: ParsedElement,
  elements: ParsedElement[],
): ParsedElement | null {
  if (element.tag !== "svg") return null;
  for (const childIndex of element.childIndexes) {
    const child = elements[childIndex];
    if (child?.tag === "use" && getAttribute(child, VECTOR_STROKE_OVERLAY)) {
      return child;
    }
  }
  return null;
}

function vectorStyleValue(
  element: ParsedElement,
  property: string,
): string | null {
  return (
    parseStyle(attributeValue(element, "style"))[property] ??
    attributeValue(element, property)
  );
}

function scaledSvgLength(value: string, scale: number): string | null {
  const match = value
    .trim()
    .match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))([a-z%]*)$/i);
  if (!match) return scale === 1 ? value : null;
  const number = Number(match[1]);
  if (!Number.isFinite(number)) return null;
  return `${number * scale}${match[2]}`;
}

function vectorStrokeGeometryMarkup(
  shape: ParsedElement,
  id: string,
  transform?: Pick<
    StyleEditIntent,
    "transform" | "transformOrigin" | "transformBox"
  >,
): string {
  const attributes = [
    `id="${escapeHtmlAttribute(id)}"`,
    `${VECTOR_STROKE_GEOMETRY}=""`,
  ];
  const hasComputedTransform = Boolean(
    transform?.transform ||
    transform?.transformOrigin ||
    transform?.transformBox,
  );
  for (const attribute of shape.attributes) {
    if (
      ![
        "d",
        "points",
        "x",
        "y",
        "width",
        "height",
        "rx",
        "ry",
        "cx",
        "cy",
        "r",
        "transform",
        "fill-rule",
        "clip-rule",
      ].includes(attribute.lowerName)
    ) {
      continue;
    }
    if (hasComputedTransform && attribute.lowerName === "transform") continue;
    const value = attribute.value === true ? "" : attribute.value;
    attributes.push(`${attribute.name}="${escapeHtmlAttribute(value)}"`);
  }
  const transformStyle = [
    ["transform", transform?.transform],
    ["transform-origin", transform?.transformOrigin],
    ["transform-box", transform?.transformBox],
  ]
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([property, value]) => `${property}: ${value}`)
    .join("; ");
  return `<${shape.tag} ${attributes.join(" ")}${
    transformStyle ? ` style="${escapeHtmlAttribute(transformStyle)}"` : ""
  }/>`;
}

function uniqueVectorStrokeId(elements: ParsedElement[], base: string): string {
  const used = new Set(
    elements
      .map((element) => attributeValue(element, "id"))
      .filter((value): value is string => Boolean(value)),
  );
  const safeBase = base.replace(/[^A-Za-z0-9_-]/g, "-") || "vector";
  let candidate = `an-vector-stroke-${safeBase}`;
  let suffix = 2;
  while (
    used.has(candidate) ||
    used.has(`${candidate}-inside`) ||
    used.has(`${candidate}-outside`)
  ) {
    candidate = `an-vector-stroke-${safeBase}-${suffix++}`;
  }
  return candidate;
}

function removeVectorStrokeGeneratedMarkup(
  html: string,
  wrapper: ParsedElement,
): string {
  const elements = parseHtmlElements(html);
  const currentWrapper = elements[wrapper.index];
  if (!currentWrapper || currentWrapper.start !== wrapper.start) return html;
  const spans = currentWrapper.childIndexes
    .map((index) => elements[index])
    .filter((child): child is ParsedElement =>
      Boolean(
        child &&
        ((child.tag === "defs" &&
          getAttribute(child, VECTOR_STROKE_GENERATED_DEFS)) ||
          (child.tag === "use" && getAttribute(child, VECTOR_STROKE_OVERLAY))),
      ),
    )
    .map(({ start, end }) => ({ start, end }))
    .sort((a, b) => b.start - a.start);
  let result = html;
  for (const { start, end } of spans) {
    result = `${result.slice(0, start)}${result.slice(end)}`;
  }
  return result;
}

function applyVectorStrokePositionEdit(
  html: string,
  wrapper: ParsedElement,
  position: string,
  intent: StyleEditIntent,
): string | PatchResultStatus {
  if (!["inside", "center", "outside"].includes(position)) {
    return "unsupported";
  }
  const computedStyles = [
    ["opacity", intent.opacity],
    ["stroke", intent.stroke],
    ["stroke-width", intent.strokeWidth],
    ["stroke-opacity", intent.strokeOpacity],
    ["stroke-dasharray", intent.strokeDasharray],
    ["stroke-dashoffset", intent.strokeDashoffset],
    ["stroke-linecap", intent.strokeLinecap],
    ["stroke-linejoin", intent.strokeLinejoin],
    ["stroke-miterlimit", intent.strokeMiterlimit],
    ["transform", intent.transform],
    ["transform-origin", intent.transformOrigin],
    ["transform-box", intent.transformBox],
  ] as const;
  if (
    computedStyles.some(([property, value]) => {
      const normalized = normalizeStyleProperty(property);
      return Boolean(
        value && (!normalized || !isSafeStyleValue(normalized, value)),
      );
    })
  ) {
    return "unsupported";
  }
  const elements = parseHtmlElements(html);
  const currentWrapper = elements[wrapper.index];
  if (
    !currentWrapper ||
    currentWrapper.start !== wrapper.start ||
    currentWrapper.tag !== "svg"
  ) {
    return "unsupported";
  }
  const shape = vectorShapeChild(currentWrapper, elements);
  const kind = attributeValue(currentWrapper, "data-an-primitive");
  if (!shape || !vectorStrokeCanAlign(kind, shape)) return "unsupported";

  const previousOverlay = vectorStrokeOverlay(currentWrapper, elements);
  const previousDefs = currentWrapper.childIndexes
    .map((childIndex) => elements[childIndex])
    .find(
      (child) =>
        child?.tag === "defs" &&
        getAttribute(child, VECTOR_STROKE_GENERATED_DEFS) !== undefined,
    );
  const previousGeometry = previousDefs?.childIndexes
    .map((childIndex) => elements[childIndex])
    .find((child) => getAttribute(child, VECTOR_STROKE_GEOMETRY) !== undefined);
  const previousGeometryStyle = previousGeometry
    ? parseStyle(attributeValue(previousGeometry, "style"))
    : {};
  const paint = previousOverlay ?? shape;
  const stroke = intent.stroke ?? vectorStyleValue(paint, "stroke") ?? "none";
  const shapeOpacity =
    intent.opacity ??
    vectorStyleValue(paint, "opacity") ??
    (previousOverlay ? vectorStyleValue(shape, "opacity") : null) ??
    undefined;
  const logicalWidth =
    intent.strokeWidth ??
    (previousOverlay
      ? attributeValue(previousOverlay, VECTOR_STROKE_LOGICAL_WIDTH)
      : null) ??
    vectorStyleValue(paint, "stroke-width") ??
    "1px";
  const strokeExtras = Object.fromEntries(
    (
      [
        ["stroke-opacity", intent.strokeOpacity],
        ["stroke-dasharray", intent.strokeDasharray],
        ["stroke-dashoffset", intent.strokeDashoffset],
        ["stroke-linecap", intent.strokeLinecap],
        ["stroke-linejoin", intent.strokeLinejoin],
        ["stroke-miterlimit", intent.strokeMiterlimit],
      ] as const
    )
      .map(([property, value]) => [
        property,
        value ?? vectorStyleValue(paint, property),
      ])
      .filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
  const actualWidth = scaledSvgLength(
    logicalWidth,
    position === "center" ? 1 : 2,
  );
  if (!actualWidth) return "unsupported";

  let result = removeVectorStrokeGeneratedMarkup(html, currentWrapper);
  let freshElements = parseHtmlElements(result);
  let freshWrapper = freshElements[wrapper.index];
  if (!freshWrapper || freshWrapper.tag !== "svg") return "unsupported";
  result = replaceOrInsertAttribute(
    result,
    freshWrapper,
    VECTOR_STROKE_POSITION,
    position,
  );
  freshElements = parseHtmlElements(result);
  freshWrapper = freshElements[wrapper.index];
  if (!freshWrapper || freshWrapper.tag !== "svg") return "unsupported";
  const savedOverflow = getAttribute(
    freshWrapper,
    VECTOR_STROKE_ORIGINAL_OVERFLOW,
  );
  if (position === "outside") {
    if (savedOverflow === undefined) {
      const overflow = effectiveStyleDeclarations(
        parseStyleDeclarations(attributeValue(freshWrapper, "style")),
      ).find((declaration) => cssPropertyKey(declaration.prop) === "overflow");
      const value = overflow?.value ?? "";
      result = replaceOrInsertAttribute(
        result,
        freshWrapper,
        VECTOR_STROKE_ORIGINAL_OVERFLOW,
        value,
      );
      freshElements = parseHtmlElements(result);
      freshWrapper = freshElements[wrapper.index];
      if (!freshWrapper || freshWrapper.tag !== "svg") return "unsupported";
      result = replaceOrInsertAttribute(
        result,
        freshWrapper,
        VECTOR_STROKE_ORIGINAL_OVERFLOW_PRIORITY,
        overflow?.important ? "important" : "",
      );
      freshElements = parseHtmlElements(result);
      freshWrapper = freshElements[wrapper.index];
      if (!freshWrapper || freshWrapper.tag !== "svg") return "unsupported";
    }
    result = replaceOrInsertAttribute(
      result,
      freshWrapper,
      "style",
      setStyleValue(
        attributeValue(freshWrapper, "style"),
        "overflow",
        "visible !important",
      ),
    );
  } else if (savedOverflow !== undefined) {
    const value = attributeValue(freshWrapper, VECTOR_STROKE_ORIGINAL_OVERFLOW);
    const priority = attributeValue(
      freshWrapper,
      VECTOR_STROKE_ORIGINAL_OVERFLOW_PRIORITY,
    );
    const declarations = parseStyleDeclarations(
      attributeValue(freshWrapper, "style"),
    );
    removeStyleDeclarations(declarations, ["overflow"]);
    if (value) {
      setStyleDeclaration(
        declarations,
        "overflow",
        `${value}${priority === "important" ? " !important" : ""}`,
      );
    }
    result = replaceOrInsertAttribute(
      result,
      freshWrapper,
      "style",
      serializeStyleDeclarations(declarations),
    );
    freshElements = parseHtmlElements(result);
    freshWrapper = freshElements[wrapper.index];
    if (!freshWrapper || freshWrapper.tag !== "svg") return "unsupported";
    result = removeAttributeFromHtml(
      result,
      freshWrapper,
      VECTOR_STROKE_ORIGINAL_OVERFLOW,
    );
    freshElements = parseHtmlElements(result);
    freshWrapper = freshElements[wrapper.index];
    if (!freshWrapper || freshWrapper.tag !== "svg") return "unsupported";
    result = removeAttributeFromHtml(
      result,
      freshWrapper,
      VECTOR_STROKE_ORIGINAL_OVERFLOW_PRIORITY,
    );
  }
  freshElements = parseHtmlElements(result);
  freshWrapper = freshElements[wrapper.index];
  if (!freshWrapper || freshWrapper.tag !== "svg") return "unsupported";
  const freshShape = freshWrapper
    ? vectorShapeChild(freshWrapper, freshElements)
    : null;
  if (!freshWrapper || !freshShape) return "unsupported";
  const shapeStyle = setStyleValue(
    attributeValue(freshShape, "style"),
    "stroke",
    "none",
  );
  result = replaceOrInsertAttribute(result, freshShape, "style", shapeStyle);
  freshElements = parseHtmlElements(result);
  freshWrapper = freshElements[wrapper.index];
  const geometry = freshWrapper
    ? vectorShapeChild(freshWrapper, freshElements)
    : null;
  if (!freshWrapper || !geometry) return "unsupported";

  const nodeId =
    attributeValue(freshWrapper, "data-agent-native-node-id") ??
    attributeValue(freshWrapper, "id") ??
    String(freshWrapper.siblingIndex);
  const geometryId = uniqueVectorStrokeId(freshElements, nodeId);
  const clipId = `${geometryId}-inside`;
  const maskId = `${geometryId}-outside`;
  const geometryMarkup = vectorStrokeGeometryMarkup(geometry, geometryId, {
    transform: intent.transform ?? previousGeometryStyle.transform,
    transformOrigin:
      intent.transformOrigin ?? previousGeometryStyle["transform-origin"],
    transformBox: intent.transformBox ?? previousGeometryStyle["transform-box"],
  });
  const viewBoxValues = (
    attributeValue(freshWrapper, "viewBox") ?? "0 0 300 150"
  )
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const [viewX, viewY, viewWidth, viewHeight] = viewBoxValues;
  if (
    viewBoxValues.length !== 4 ||
    ![viewX, viewY, viewWidth, viewHeight].every(Number.isFinite) ||
    viewWidth! <= 0 ||
    viewHeight! <= 0
  ) {
    return "unsupported";
  }
  const miterLimit = Number.parseFloat(
    strokeExtras["stroke-miterlimit"] ?? "4",
  );
  const maskPad = Math.max(
    ((Number.parseFloat(actualWidth) || 0) *
      Math.max(Number.isFinite(miterLimit) ? miterLimit : 4, 1)) /
      2,
    1,
  );
  const defs =
    `<defs ${VECTOR_STROKE_GENERATED_DEFS}="">${geometryMarkup}` +
    `<clipPath id="${clipId}" clipPathUnits="userSpaceOnUse"><use href="#${geometryId}"/></clipPath>` +
    `<mask id="${maskId}" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" mask-type="luminance" x="${viewX! - maskPad}" y="${viewY! - maskPad}" width="${viewWidth! + maskPad * 2}" height="${viewHeight! + maskPad * 2}">` +
    `<rect x="${viewX! - maskPad}" y="${viewY! - maskPad}" width="${viewWidth! + maskPad * 2}" height="${viewHeight! + maskPad * 2}" fill="white"/>` +
    `<use href="#${geometryId}" fill="black"/></mask></defs>`;
  const overlayStyle = serializeStyleDeclarations([
    { property: "fill", value: "none" },
    { property: "stroke", value: stroke },
    { property: "stroke-width", value: actualWidth },
    ...(shapeOpacity ? [{ property: "opacity", value: shapeOpacity }] : []),
    ...Object.entries(strokeExtras).map(([property, value]) => ({
      property,
      value,
    })),
    ...(position === "inside"
      ? [{ property: "clip-path", value: `url(#${clipId})` }]
      : position === "outside"
        ? [{ property: "mask", value: `url(#${maskId})` }]
        : []),
  ]);
  const overlay =
    `<use href="#${geometryId}" ${VECTOR_STROKE_OVERLAY}="" ` +
    `${VECTOR_STROKE_LOGICAL_WIDTH}="${escapeHtmlAttribute(logicalWidth)}" ` +
    `pointer-events="none" aria-hidden="true" style="${escapeHtmlAttribute(overlayStyle)}"/>`;
  const insertAt = geometry.end;
  return `${result.slice(0, insertAt)}${defs}${overlay}${result.slice(insertAt)}`;
}

function vectorShapeChild(
  element: ParsedElement,
  elements: ParsedElement[],
): ParsedElement | null {
  if (element.tag !== "svg") return null;
  const kind = attributeValue(element, "data-an-primitive");
  if (!kind) {
    const directShapes = element.childIndexes
      .map((index) => elements[index])
      .filter((child): child is ParsedElement =>
        Boolean(child && VECTOR_SHAPE_TAGS.has(child.tag)),
      );
    return directShapes.length === 1 ? (directShapes[0] ?? null) : null;
  }
  if (
    !VECTOR_PAINT_PRIMITIVES.has(kind) &&
    kind !== "boolean" &&
    kind !== "boolean-operand"
  ) {
    return null;
  }
  if (kind === "pasted-svg") {
    return uniqueVectorShapeDescendant(element, elements);
  }
  for (const childIndex of element.childIndexes) {
    const child = elements[childIndex];
    if (child && VECTOR_SHAPE_TAGS.has(child.tag)) {
      if (
        kind === "boolean" &&
        attributeValue(child, "data-an-boolean-result") !== "true"
      ) {
        continue;
      }
      return child;
    }
  }
  return null;
}

function vectorStrokeCanAlign(
  kind: string | null,
  shape: ParsedElement,
): boolean {
  if (kind === "polygon" || kind === "star") {
    return (
      shape.tag === "polygon" ||
      (shape.tag === "path" && /z/i.test(attributeValue(shape, "d") ?? ""))
    );
  }
  if (kind === "rect" || kind === "rectangle") return shape.tag === "rect";
  if (kind === "ellipse" || kind === "circle") {
    return shape.tag === "ellipse" || shape.tag === "circle";
  }
  return (
    kind === "path" &&
    shape.tag === "path" &&
    /z/i.test(attributeValue(shape, "d") ?? "")
  );
}

function withVectorPaintStyle(
  element: ParsedElement,
  elements: ParsedElement[],
  style: Record<string, string>,
): Record<string, string> {
  if (
    element.tag === "path" ||
    element.tag === "polygon" ||
    element.tag === "polyline" ||
    element.tag === "ellipse" ||
    element.tag === "circle" ||
    element.tag === "rect" ||
    element.tag === "line" ||
    element.tag === "use"
  ) {
    const merged = { ...style };
    for (const property of VECTOR_PAINT_PROPERTIES) {
      const value = style[property] ?? attributeValue(element, property);
      if (value) merged[property] = value;
    }
    return merged;
  }
  const kind = attributeValue(element, "data-an-primitive");
  const child = vectorShapeChild(element, elements);
  if (!child) return style;
  if (kind === "boolean-operand" || kind === "boolean") {
    const merged = { ...style };
    for (const [property, customProperty] of Object.entries(
      BOOLEAN_OPERAND_PAINT_PROPERTIES,
    )) {
      if (!customProperty) continue;
      const value = style[customProperty];
      if (value) merged[property] = value;
    }
    if (kind === "boolean") {
      for (const [property, customProperty] of Object.entries(
        BOOLEAN_RESULT_PAINT_PROPERTIES,
      )) {
        if (!customProperty) continue;
        const value = style[customProperty];
        if (value) merged[property] = value;
      }
    }
    return merged;
  }
  const overlay = vectorStrokeOverlay(element, elements);
  const childStyle = parseStyle(attributeValue(child, "style"));
  const overlayStyle = overlay
    ? parseStyle(attributeValue(overlay, "style"))
    : null;
  const merged = { ...style };
  for (const property of VECTOR_PAINT_PROPERTIES) {
    const value =
      property.startsWith("stroke") && overlayStyle
        ? (overlayStyle[property] ?? attributeValue(overlay!, property))
        : (childStyle[property] ?? attributeValue(child, property));
    if (value) {
      merged[property] = value;
    } else if (
      property === "fill" &&
      child.tag !== "line" &&
      child.tag !== "polyline"
    ) {
      merged[property] = "black";
    }
  }
  const vectorOpacity =
    overlayStyle?.opacity ??
    childStyle.opacity ??
    attributeValue(child, "opacity");
  if (vectorOpacity) merged.vectorOpacity = vectorOpacity;
  if (overlay) {
    merged["stroke-width"] =
      attributeValue(overlay, VECTOR_STROKE_LOGICAL_WIDTH) ??
      merged["stroke-width"] ??
      "1px";
  }
  const position = attributeValue(element, VECTOR_STROKE_POSITION);
  if (position) merged["--an-vector-stroke-position"] = position;
  if (
    vectorStrokeCanAlign(attributeValue(element, "data-an-primitive"), child)
  ) {
    merged["--an-vector-stroke-can-align"] = "true";
  }
  return merged;
}

const VECTOR_WRAPPER_BOX_PAINT = new Set([
  "background",
  "background-color",
  "background-image",
  "border",
  "border-width",
  "border-style",
  "border-color",
]);

function clearVectorWrapperPaint(html: string, wrapper: ParsedElement): string {
  const current = parseHtmlElements(html)[wrapper.index];
  if (!current || current.start !== wrapper.start) return html;
  const style = attributeValue(current, "style");
  if (!style) return html;
  const kept = parseStyleDeclarations(style);
  removeStyleDeclarations(kept, [...VECTOR_WRAPPER_BOX_PAINT]);
  const next = serializeStyleDeclarations(kept);
  if (next === style) return html;
  return replaceOrInsertAttribute(html, current, "style", next);
}

function vectorPaintChild(
  html: string,
  element: ParsedElement,
  property: string,
  parsedElements?: ParsedElement[],
): ParsedElement | null {
  if (!property.startsWith("fill") && !property.startsWith("stroke")) {
    return null;
  }
  const elements = parsedElements ?? parseHtmlElements(html);
  const parsed = elements[element.index];
  if (!parsed || parsed.start !== element.start) return null;
  if (property.startsWith("stroke")) {
    return (
      vectorStrokeOverlay(parsed, elements) ??
      vectorShapeChild(parsed, elements)
    );
  }
  return vectorShapeChild(parsed, elements);
}

function splitGradientArguments(value: string): string[] | null {
  const body = value.slice(value.indexOf("(") + 1, -1);
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < body.length; index += 1) {
    const character = body[index];
    if (character === "(") depth += 1;
    else if (character === ")") depth -= 1;
    else if (character === "," && depth === 0) {
      parts.push(body.slice(start, index).trim());
      start = index + 1;
    }
  }
  parts.push(body.slice(start).trim());
  return parts.every(Boolean) ? parts : null;
}

function vectorStrokeGradientStops(value: string): FigmaSvgColorStop[] | null {
  const normalized = value.trim();
  const gradient = normalizeVectorStrokeGradient(normalized);
  const parts = gradient ? splitGradientArguments(gradient.value) : null;
  if (!gradient || !parts || parts.length < 2) return null;
  if (gradient.kind === "radial") {
    if (/^ellipse\s+closest-side\b/i.test(parts[0] ?? "")) return null;
    return parseComputedRadialGradient(gradient.value)?.stops ?? null;
  }

  const first = parts[0] ?? "";
  const hasHeader =
    /^(?:to\s+(?:left|right|top|bottom)(?:\s+(?:left|right|top|bottom))?|[-+]?\d*\.?\d+deg)$/i.test(
      first,
    );
  const stopParts = hasHeader ? parts.slice(1) : parts;
  if (stopParts.length < 2) return null;
  return (
    parseComputedLinearGradient(
      `linear-gradient(180deg, ${stopParts.join(", ")})`,
    )?.stops ?? null
  );
}

function vectorGradientBox(wrapper: ParsedElement) {
  const style = parseStyle(attributeValue(wrapper, "style"));
  const dimension = (value: string | null | undefined) => {
    const match = value
      ?.trim()
      .match(/^([+]?(?:\d+(?:\.\d*)?|\.\d+))(?:px)?$/i);
    const parsed = match ? Number(match[1]) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  };
  const cssWidth =
    dimension(style.width) ?? dimension(attributeValue(wrapper, "width"));
  const cssHeight =
    dimension(style.height) ?? dimension(attributeValue(wrapper, "height"));
  if (!cssWidth || !cssHeight) return null;

  const rawViewBox = attributeValue(wrapper, "viewBox");
  const viewBox = rawViewBox
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  if (
    viewBox?.length === 4 &&
    viewBox.every(Number.isFinite) &&
    viewBox[2]! > 0 &&
    viewBox[3]! > 0
  ) {
    const scaleX = viewBox[2]! / cssWidth;
    const scaleY = viewBox[3]! / cssHeight;
    if (Math.abs(scaleX - scaleY) > Math.max(scaleX, scaleY) * 0.001)
      return null;
    return {
      x: viewBox[0]!,
      y: viewBox[1]!,
      width: viewBox[2]!,
      height: viewBox[3]!,
      cssWidth,
      cssHeight,
      scale: (scaleX + scaleY) / 2,
    };
  }
  if (rawViewBox) return null;
  return {
    x: 0,
    y: 0,
    width: cssWidth,
    height: cssHeight,
    cssWidth,
    cssHeight,
    scale: 1,
  };
}

function vectorStrokeGradientStopsForSvg(
  stops: FigmaSvgColorStop[],
): FigmaSvgColorStop[] | null {
  if (
    stops.some((stop) => {
      return (
        !parseCssColorExtended(stop.color) ||
        !Number.isFinite(stop.offset) ||
        stop.offset < 0 ||
        stop.offset > 1
      );
    })
  ) {
    return null;
  }
  return stops;
}

function vectorLinearGradientAngle(
  value: string,
  width: number,
  height: number,
): number | null {
  const first =
    splitGradientArguments(value)?.[0]
      ?.replace(/\bin\s+srgb\b/i, "")
      .trim()
      .toLowerCase() ?? "";
  if (!first) return 180;
  const sides = first.match(
    /^to\s+(top|bottom|left|right)(?:\s+(top|bottom|left|right))?$/,
  );
  if (sides) {
    const vertical = [sides[1], sides[2]].find(
      (side) => side === "top" || side === "bottom",
    );
    const horizontal = [sides[1], sides[2]].find(
      (side) => side === "left" || side === "right",
    );
    if (sides[2] && (!vertical || !horizontal)) return null;
    if (!sides[2] && vertical && horizontal) return null;
    if (vertical && horizontal) {
      const dx = (horizontal === "right" ? 1 : -1) * width;
      const dy = (vertical === "top" ? -1 : 1) * height;
      return ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
    }
    if (first === "to top") return 0;
    if (first === "to right") return 90;
    if (first === "to bottom") return 180;
    if (first === "to left") return 270;
  }
  const angle = first.match(/^([-+]?(?:\d+(?:\.\d*)?|\.\d+))(?:deg)?$/);
  if (angle) return Number(angle[1]);
  const firstStop = first.replace(/\s+[-+]?(?:\d+(?:\.\d*)?|\.\d+)%$/, "");
  return parseCssColorExtended(firstStop) ? 180 : null;
}

function normalizeVectorStrokeGradient(value: string) {
  const match = value.trim().match(/^(linear|radial)-gradient\((.*)\)$/is);
  const parts = match ? splitGradientArguments(value.trim()) : null;
  if (!match || !parts || parts.length < 2) return null;
  const kind = match[1]!.toLowerCase();
  const first = parts[0] ?? "";
  const interpolation = first.match(/\bin\s+([a-z][a-z0-9-]*)\b/i);
  if (interpolation && interpolation[1]?.toLowerCase() !== "srgb") {
    return null;
  }
  const header = first.replace(/\bin\s+srgb\b/i, "").trim();
  const normalizedParts = header ? [header, ...parts.slice(1)] : parts.slice(1);
  return normalizedParts.length >= 2
    ? { kind, value: `${kind}-gradient(${normalizedParts.join(", ")})` }
    : null;
}

function vectorStrokeGradientId(
  wrapper: ParsedElement,
  elements: ParsedElement[],
): string {
  const nodeId = attributeValue(wrapper, "data-agent-native-node-id");
  const baseId = `${nodeId || `vector-${wrapper.index}`}-stroke-gradient`;
  const existingIds = new Set(
    elements
      .map((element) => attributeValue(element, "id"))
      .filter((id): id is string => Boolean(id)),
  );
  if (!existingIds.has(baseId)) return baseId;
  let suffix = 2;
  while (existingIds.has(`${baseId}-${suffix}`)) suffix += 1;
  return `${baseId}-${suffix}`;
}

function removeVectorStrokeGradientMarkup(
  html: string,
  wrapper: ParsedElement,
  strokeValue: string | null,
): string {
  const elements = parseHtmlElements(html);
  const current = elements[wrapper.index];
  if (!current || current.start !== wrapper.start) return html;
  const gradientId = strokeValue?.match(
    /^url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)$/i,
  )?.[2];
  if (!gradientId) return html;
  const spans = current.childIndexes
    .map((index) => elements[index])
    .filter((child): child is ParsedElement => {
      if (
        !child ||
        child.tag !== "defs" ||
        getAttribute(child, VECTOR_STROKE_GRADIENT_MARKER) === undefined
      ) {
        return false;
      }
      return child.childIndexes.some((childIndex) => {
        const definition = elements[childIndex];
        return definition && attributeValue(definition, "id") === gradientId;
      });
    })
    .map((child) => ({ start: child.start, end: child.end }));
  let result = html;
  for (const span of spans.sort((a, b) => b.start - a.start)) {
    result = `${result.slice(0, span.start)}${result.slice(span.end)}`;
  }
  return result;
}

function applyVectorStrokeGradient(
  html: string,
  shape: ParsedElement,
  value: string,
): string | PatchResultStatus {
  const elements = parseHtmlElements(html);
  const currentShape = elements[shape.index];
  const wrapper = currentShape
    ? vectorShapeOwnerSvg(currentShape, elements)
    : null;
  const gradient = normalizeVectorStrokeGradient(value);
  const stops = gradient ? vectorStrokeGradientStops(gradient.value) : null;
  const svgStops = stops ? vectorStrokeGradientStopsForSvg(stops) : null;
  if (
    !currentShape ||
    currentShape.start !== shape.start ||
    !wrapper ||
    wrapper.tag !== "svg" ||
    !gradient ||
    !svgStops
  ) {
    return "unsupported";
  }
  const initialShapes = vectorShapeDescendants(wrapper, elements);
  const shapeIndex = initialShapes.indexOf(currentShape);
  const isOverlay =
    getAttribute(currentShape, VECTOR_STROKE_OVERLAY) !== undefined;
  if (shapeIndex < 0) return "unsupported";
  const nodeId = attributeValue(wrapper, "data-agent-native-node-id");
  const kind = attributeValue(wrapper, "data-an-primitive");
  if (!nodeId || (!kind && !vectorShapeChild(wrapper, elements))) {
    return "unsupported";
  }
  let content = removeVectorStrokeGradientMarkup(
    html,
    wrapper,
    vectorStyleValue(currentShape, "stroke"),
  );
  const refreshed = parseHtmlElements(content);
  const nextWrapper = refreshed.find(
    (candidate) => candidate.start === wrapper.start,
  );
  const nextShapes = nextWrapper
    ? vectorShapeDescendants(nextWrapper, refreshed)
    : [];
  const target = nextWrapper
    ? isOverlay
      ? vectorStrokeOverlay(nextWrapper, refreshed)
      : (nextShapes[shapeIndex] ?? null)
    : null;
  if (!nextWrapper || !target) return "unsupported";
  const id = vectorStrokeGradientId(nextWrapper, refreshed);
  const box = vectorGradientBox(nextWrapper);
  if (!box) return "unsupported";
  let gradientMarkup: string | null = null;
  if (gradient.kind === "linear") {
    const angle = vectorLinearGradientAngle(
      gradient.value,
      box.cssWidth,
      box.cssHeight,
    );
    if (angle === null) return "unsupported";
    gradientMarkup = buildLinearGradientDef(
      escapeHtmlAttribute(id),
      angle,
      svgStops,
      {
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
      },
    );
  } else {
    const radial = parseComputedRadialGradient(gradient.value);
    if (!radial) return "unsupported";
    const geometry = resolveRadialGradientGeometry(
      radial,
      box.cssWidth,
      box.cssHeight,
    );
    const cx = box.x + geometry.cx * box.scale;
    const cy = box.y + geometry.cy * box.scale;
    const rx = geometry.rx * box.scale;
    const ry = geometry.ry * box.scale;
    gradientMarkup =
      Math.abs(rx - ry) < 0.01
        ? buildRadialGradientDef(escapeHtmlAttribute(id), svgStops, {
            cx,
            cy,
            r: rx,
          })
        : buildRadialGradientDef(escapeHtmlAttribute(id), svgStops, {
            cx,
            cy,
            rx,
            ry,
          });
  }
  if (!gradientMarkup) return "unsupported";
  const defs = `<defs ${VECTOR_STROKE_GRADIENT_MARKER}="">${gradientMarkup}</defs>`;
  content = `${content.slice(0, nextWrapper.openEnd)}${defs}${content.slice(nextWrapper.openEnd)}`;
  const finalElements = parseHtmlElements(content);
  const finalWrapper = finalElements.find(
    (candidate) => candidate.start === wrapper.start,
  );
  const finalShapes = finalWrapper
    ? vectorShapeDescendants(finalWrapper, finalElements)
    : [];
  const finalTarget = finalWrapper
    ? isOverlay
      ? vectorStrokeOverlay(finalWrapper, finalElements)
      : (finalShapes[shapeIndex] ?? null)
    : null;
  if (!finalWrapper || !finalTarget) return "unsupported";
  const authoredShapes = finalShapes.filter(
    (candidate) => getAttribute(candidate, VECTOR_STROKE_OVERLAY) === undefined,
  );
  const gradientMetadataElement =
    authoredShapes.length === 1 ? finalWrapper : finalTarget;
  const strokeStyle = setStyleValue(
    attributeValue(finalTarget, "style"),
    "stroke",
    `url(#${id})`,
  );
  const metadataStyle = setStyleValue(
    gradientMetadataElement === finalTarget
      ? strokeStyle
      : attributeValue(gradientMetadataElement, "style"),
    VECTOR_STROKE_GRADIENT_PROPERTY as VisualStyleProperty,
    value.trim(),
  );
  if (gradientMetadataElement === finalTarget) {
    return patchElementAttributes(content, [
      {
        element: finalTarget,
        attributes: { style: metadataStyle },
      },
    ]);
  }
  return patchElementAttributes(content, [
    {
      element: finalTarget,
      attributes: {
        style: strokeStyle,
      },
    },
    {
      element: gradientMetadataElement,
      attributes: { style: metadataStyle },
    },
  ]);
}

function removeVectorFillGradientMarkup(
  html: string,
  wrapper: ParsedElement,
  fillValue: string | null,
): string {
  const elements = parseHtmlElements(html);
  const current = elements[wrapper.index];
  if (!current || current.start !== wrapper.start) return html;
  const gradientId = fillValue?.match(
    /^url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)$/i,
  )?.[2];
  if (!gradientId) return html;
  const spans = current.childIndexes
    .map((index) => elements[index])
    .filter((child): child is ParsedElement => {
      if (
        !child ||
        child.tag !== "defs" ||
        getAttribute(child, VECTOR_FILL_GRADIENT_MARKER) === undefined
      ) {
        return false;
      }
      return child.childIndexes.some((childIndex) => {
        const definition = elements[childIndex];
        return definition && attributeValue(definition, "id") === gradientId;
      });
    })
    .map((child) => ({ start: child.start, end: child.end }));
  let result = html;
  for (const span of spans.sort((a, b) => b.start - a.start)) {
    result = `${result.slice(0, span.start)}${result.slice(span.end)}`;
  }
  return result;
}

function vectorFillGradientId(
  wrapper: ParsedElement,
  elements: ParsedElement[],
): string {
  const nodeId = attributeValue(wrapper, "data-agent-native-node-id");
  const baseId = `${nodeId || `vector-${wrapper.index}`}-fill-gradient`;
  const existingIds = new Set(
    elements
      .map((element) => attributeValue(element, "id"))
      .filter((id): id is string => Boolean(id)),
  );
  if (!existingIds.has(baseId)) return baseId;
  let suffix = 2;
  while (existingIds.has(`${baseId}-${suffix}`)) suffix += 1;
  return `${baseId}-${suffix}`;
}

function applyVectorFillGradient(
  html: string,
  shape: ParsedElement,
  value: string,
): string | PatchResultStatus {
  const elements = parseHtmlElements(html);
  const currentShape = elements[shape.index];
  const wrapper = currentShape
    ? vectorShapeOwnerSvg(currentShape, elements)
    : null;
  const gradient = normalizeVectorStrokeGradient(value);
  const stops = gradient ? vectorStrokeGradientStops(gradient.value) : null;
  const svgStops = stops ? vectorStrokeGradientStopsForSvg(stops) : null;
  if (
    !currentShape ||
    currentShape.start !== shape.start ||
    !wrapper ||
    wrapper.tag !== "svg" ||
    !gradient ||
    !svgStops
  ) {
    return "unsupported";
  }
  const shapes = vectorShapeDescendants(wrapper, elements);
  const shapeIndex = shapes.indexOf(currentShape);
  const nodeId = attributeValue(wrapper, "data-agent-native-node-id");
  const kind = attributeValue(wrapper, "data-an-primitive");
  if (
    shapeIndex < 0 ||
    !nodeId ||
    (!kind && !vectorShapeChild(wrapper, elements))
  ) {
    return "unsupported";
  }

  let content = clearVectorFillGradientState(
    html,
    currentShape,
    vectorStyleValue(currentShape, "fill"),
  );
  const refreshed = parseHtmlElements(content);
  const nextWrapper = refreshed.find(
    (candidate) => candidate.start === wrapper.start,
  );
  const nextShapes = nextWrapper
    ? vectorShapeDescendants(nextWrapper, refreshed)
    : [];
  const target = nextShapes[shapeIndex] ?? null;
  if (!nextWrapper || !target) return "unsupported";
  const id = vectorFillGradientId(nextWrapper, refreshed);
  const box = vectorGradientBox(nextWrapper);
  if (!box) return "unsupported";
  let gradientMarkup: string | null = null;
  if (gradient.kind === "linear") {
    const angle = vectorLinearGradientAngle(
      gradient.value,
      box.cssWidth,
      box.cssHeight,
    );
    if (angle === null) return "unsupported";
    gradientMarkup = buildLinearGradientDef(
      escapeHtmlAttribute(id),
      angle,
      svgStops,
      {
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
      },
    );
  } else {
    const radial = parseComputedRadialGradient(gradient.value);
    if (!radial) return "unsupported";
    const geometry = resolveRadialGradientGeometry(
      radial,
      box.cssWidth,
      box.cssHeight,
    );
    const cx = box.x + geometry.cx * box.scale;
    const cy = box.y + geometry.cy * box.scale;
    const rx = geometry.rx * box.scale;
    const ry = geometry.ry * box.scale;
    gradientMarkup =
      Math.abs(rx - ry) < 0.01
        ? buildRadialGradientDef(escapeHtmlAttribute(id), svgStops, {
            cx,
            cy,
            r: rx,
          })
        : buildRadialGradientDef(escapeHtmlAttribute(id), svgStops, {
            cx,
            cy,
            rx,
            ry,
          });
  }
  if (!gradientMarkup) return "unsupported";
  const fillDefs = nextWrapper.childIndexes
    .map((index) => refreshed[index])
    .find(
      (child) =>
        child?.tag === "defs" &&
        getAttribute(child, VECTOR_FILL_GRADIENT_MARKER) !== undefined,
    );
  if (fillDefs?.closeStart !== undefined) {
    content = `${content.slice(0, fillDefs.closeStart)}${gradientMarkup}${content.slice(fillDefs.closeStart)}`;
  } else {
    const defs = `<defs ${VECTOR_FILL_GRADIENT_MARKER}="">${gradientMarkup}</defs>`;
    content = `${content.slice(0, nextWrapper.openEnd)}${defs}${content.slice(nextWrapper.openEnd)}`;
  }
  const finalElements = parseHtmlElements(content);
  const finalWrapper = finalElements.find(
    (candidate) => candidate.start === wrapper.start,
  );
  const finalTarget = finalWrapper
    ? (vectorShapeDescendants(finalWrapper, finalElements)[shapeIndex] ?? null)
    : null;
  if (!finalWrapper || !finalTarget) return "unsupported";
  const authoredShapes = vectorShapeDescendants(finalWrapper, finalElements);
  const metadataElement =
    authoredShapes.length === 1 ? finalWrapper : finalTarget;
  const fillStyle = setStyleValue(
    attributeValue(finalTarget, "style"),
    "fill",
    `url(#${id})`,
  );
  const metadataStyle = setStyleValue(
    metadataElement === finalTarget
      ? fillStyle
      : attributeValue(metadataElement, "style"),
    VECTOR_FILL_GRADIENT_PROPERTY as VisualStyleProperty,
    value.trim(),
  );
  return patchElementAttributes(content, [
    {
      element: finalTarget,
      attributes: { style: fillStyle },
    },
    {
      element: metadataElement,
      attributes: { style: metadataStyle },
    },
  ]);
}

function clearVectorFillGradientState(
  html: string,
  shape: ParsedElement,
  previousFill: string | null,
): string {
  const elements = parseHtmlElements(html);
  const currentShape = elements[shape.index];
  const wrapper = currentShape
    ? vectorShapeOwnerSvg(currentShape, elements)
    : null;
  if (!currentShape || currentShape.start !== shape.start || !wrapper) {
    return html;
  }
  const shapes = vectorShapeDescendants(wrapper, elements);
  const shapeIndex = shapes.indexOf(currentShape);
  if (shapeIndex < 0) return html;
  const withoutDefs = removeVectorFillGradientMarkup(
    html,
    wrapper,
    previousFill,
  );
  const refreshed = parseHtmlElements(withoutDefs);
  const nextWrapper = refreshed.find(
    (candidate) => candidate.start === wrapper.start,
  );
  const nextShapes = nextWrapper
    ? vectorShapeDescendants(nextWrapper, refreshed)
    : [];
  const selectedShape = nextShapes[shapeIndex];
  if (!nextWrapper || !selectedShape) return withoutDefs;
  const gradientId = previousFill?.match(
    /^url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)$/i,
  )?.[2];
  const metadataOwners = [nextWrapper, selectedShape];
  if (gradientId) {
    for (const candidate of nextShapes) {
      if (
        vectorStyleValue(candidate, "fill") === `url(#${gradientId})` &&
        !metadataOwners.includes(candidate)
      ) {
        metadataOwners.push(candidate);
      }
    }
  }
  return patchElementAttributes(
    withoutDefs,
    metadataOwners.map((owner) => {
      const style = parseStyle(attributeValue(owner, "style"));
      delete style[VECTOR_FILL_GRADIENT_PROPERTY];
      const nextStyle = serializeStyleDeclarations(
        Object.entries(style).map(([property, value]) => ({ property, value })),
      );
      return {
        element: owner,
        attributes: { style: nextStyle || null },
      };
    }),
  );
}

function clearVectorStrokeGradientState(
  html: string,
  shape: ParsedElement,
  previousStroke: string | null,
): string {
  const elements = parseHtmlElements(html);
  const currentShape = elements[shape.index];
  const wrapper = currentShape
    ? vectorShapeOwnerSvg(currentShape, elements)
    : null;
  if (!currentShape || currentShape.start !== shape.start || !wrapper) {
    return html;
  }
  const shapes = vectorShapeDescendants(wrapper, elements);
  const authoredShapes = shapes.filter(
    (candidate) => getAttribute(candidate, VECTOR_STROKE_OVERLAY) === undefined,
  );
  const metadataOnWrapper = authoredShapes.length === 1;
  const shapeIndex = shapes.indexOf(currentShape);
  if (shapeIndex < 0) return html;
  const withoutDefs = removeVectorStrokeGradientMarkup(
    html,
    wrapper,
    previousStroke,
  );
  const refreshed = parseHtmlElements(withoutDefs);
  const nextWrapper = refreshed.find(
    (candidate) => candidate.start === wrapper.start,
  );
  const nextShapes = nextWrapper
    ? vectorShapeDescendants(nextWrapper, refreshed)
    : [];
  const nextMetadataElement = metadataOnWrapper
    ? nextWrapper
    : (nextShapes[shapeIndex] ?? null);
  if (!nextWrapper || !nextMetadataElement) return withoutDefs;
  const style = parseStyle(attributeValue(nextMetadataElement, "style"));
  delete style[VECTOR_STROKE_GRADIENT_PROPERTY];
  const nextStyle = serializeStyleDeclarations(
    Object.entries(style).map(([property, value]) => ({ property, value })),
  );
  return nextStyle
    ? replaceOrInsertAttribute(
        withoutDefs,
        nextMetadataElement,
        "style",
        nextStyle,
      )
    : removeAttributeFromHtml(withoutDefs, nextMetadataElement, "style");
}

type StyleEditTargetRoute =
  | { kind: "unsupported" }
  | { kind: "boolean-operand" }
  | { kind: "boolean-result" }
  | { kind: "released-svg" }
  | { kind: "vector-paint"; element: ParsedElement }
  | { kind: "ordinary"; element: ParsedElement };

type StyleEditTargetIntent = Pick<
  StyleEditIntent | StyleRemoveEditIntent,
  "property" | "operation"
>;

function resolveStyleEditTargetRoute(
  html: string,
  node: CodeLayerNode,
  element: ParsedElement,
  intent: StyleEditTargetIntent,
  elements: ParsedElement[],
): StyleEditTargetRoute {
  if (booleanOperandFor(element)) return { kind: "boolean-operand" };
  if (node.dataAttributes["data-an-primitive"] === "boolean") {
    return { kind: "boolean-result" };
  }
  if (
    element.tag === "svg" &&
    ["rectangle", "ellipse"].includes(
      node.dataAttributes["data-an-primitive"] ?? "",
    )
  ) {
    return { kind: "released-svg" };
  }
  const paintChild = vectorPaintChild(html, element, intent.property, elements);
  const isPaintProperty =
    intent.property.startsWith("fill") || intent.property.startsWith("stroke");
  const useTarget =
    element.tag === "use" && isPaintProperty
      ? element
      : paintChild?.tag === "use"
        ? paintChild
        : null;
  const isGeneratedStrokeOverlay =
    intent.property.startsWith("stroke") &&
    paintChild?.tag === "use" &&
    getAttribute(paintChild, VECTOR_STROKE_OVERLAY) !== undefined;
  if (useTarget && !isGeneratedStrokeOverlay) {
    return { kind: "unsupported" };
  }
  if (
    node.dataAttributes["data-an-primitive"] === "pasted-svg" &&
    isPaintProperty &&
    !paintChild
  ) {
    return { kind: "unsupported" };
  }
  return paintChild
    ? { kind: "vector-paint", element: paintChild }
    : { kind: "ordinary", element };
}

function removeVectorEndpointMarkup(
  html: string,
  wrapper: ParsedElement,
  nodeId: string,
): string {
  const elements = parseHtmlElements(html);
  const currentWrapper = elements[wrapper.index];
  if (!currentWrapper || currentWrapper.start !== wrapper.start) return html;
  const markerIds = new Set([
    vectorEndpointMarkerId(nodeId, "start"),
    vectorEndpointMarkerId(nodeId, "end"),
    `${nodeId}-arrow`,
  ]);
  const spans: Array<{ start: number; end: number }> = [];
  for (const childIndex of currentWrapper.childIndexes) {
    const child = elements[childIndex];
    if (!child || child.tag !== "defs") continue;
    if (getAttribute(child, "data-an-vector-endpoints")) {
      spans.push({ start: child.start, end: child.end });
      continue;
    }
    for (const markerIndex of child.childIndexes) {
      const marker = elements[markerIndex];
      const markerId = marker ? attributeValue(marker, "id") : null;
      if (marker?.tag === "marker" && markerId && markerIds.has(markerId)) {
        spans.push({ start: marker.start, end: marker.end });
      }
    }
  }
  let result = html;
  for (const span of spans.sort((a, b) => b.start - a.start)) {
    result = `${result.slice(0, span.start)}${result.slice(span.end)}`;
  }
  return result;
}

function applyLineSegmentEdit(
  html: string,
  wrapper: ParsedElement,
  value: string,
): string | PatchResultStatus {
  const segment = parseLineSegment(value);
  const elements = parseHtmlElements(html);
  const current = elements[wrapper.index];
  if (
    !segment ||
    !current ||
    current.start !== wrapper.start ||
    current.tag !== "svg"
  ) {
    return "unsupported";
  }
  const kind = attributeValue(current, "data-an-primitive");
  if (kind !== "line" && kind !== "arrow") return "unsupported";
  const path = vectorShapeChild(current, elements);
  if (!path || path.tag !== "path") return "unsupported";
  return patchElementAttributes(html, [
    { element: current, attributes: { viewBox: lineSegmentViewBox(segment) } },
    { element: path, attributes: { d: lineSegmentPathData(segment) } },
  ]);
}

function applyVectorEndpointEdit(
  html: string,
  wrapper: ParsedElement,
  property: string,
  value: string,
): string | PatchResultStatus {
  if (!isVectorEndpointProperty(property) || !isVectorEndpointStyle(value)) {
    return "unsupported";
  }
  const elements = parseHtmlElements(html);
  const currentWrapper = elements[wrapper.index];
  if (
    !currentWrapper ||
    currentWrapper.start !== wrapper.start ||
    currentWrapper.tag !== "svg"
  ) {
    return "unsupported";
  }
  const kind = attributeValue(currentWrapper, "data-an-primitive");
  if (!VECTOR_PAINT_PRIMITIVES.has(kind ?? "")) return "unsupported";
  const nodeId = attributeValue(currentWrapper, "data-agent-native-node-id");
  const shape = vectorShapeChild(currentWrapper, elements);
  if (!nodeId || !shape) return "unsupported";

  const currentStyle = parseStyle(attributeValue(currentWrapper, "style"));
  const endpoints = vectorEndpointPairForPrimitive(
    kind ?? undefined,
    currentStyle[VECTOR_START_ENDPOINT_PROPERTY],
    currentStyle[VECTOR_END_ENDPOINT_PROPERTY],
  );
  const nextEndpoints =
    property === VECTOR_START_ENDPOINT_PROPERTY
      ? { ...endpoints, startPoint: value }
      : { ...endpoints, endPoint: value };

  let content = removeVectorEndpointMarkup(html, currentWrapper, nodeId);
  const afterRemoval = parseHtmlElements(content);
  const nextWrapper = afterRemoval.find(
    (candidate) =>
      candidate.tag === "svg" &&
      attributeValue(candidate, "data-agent-native-node-id") === nodeId,
  );
  if (!nextWrapper) return "unsupported";
  const nextShape = vectorShapeChild(nextWrapper, afterRemoval);
  if (!nextShape) return "unsupported";
  const defsMarkup = vectorEndpointDefsMarkup(nodeId, nextEndpoints);
  if (defsMarkup) {
    content = `${content.slice(0, nextShape.start)}${defsMarkup}${content.slice(nextShape.start)}`;
  }

  const finalElements = parseHtmlElements(content);
  const finalWrapper = finalElements.find(
    (candidate) =>
      candidate.tag === "svg" &&
      attributeValue(candidate, "data-agent-native-node-id") === nodeId,
  );
  if (!finalWrapper) return "unsupported";
  const finalShape = vectorShapeChild(finalWrapper, finalElements);
  if (!finalShape) return "unsupported";
  const finalStyle = setStyleValue(
    setStyleValue(
      attributeValue(finalWrapper, "style"),
      VECTOR_START_ENDPOINT_PROPERTY,
      nextEndpoints.startPoint,
    ),
    VECTOR_END_ENDPOINT_PROPERTY,
    nextEndpoints.endPoint,
  );
  return patchElementAttributes(content, [
    {
      element: finalWrapper,
      attributes: { style: finalStyle },
    },
    {
      element: finalShape,
      attributes: {
        "marker-start":
          nextEndpoints.startPoint === "none"
            ? null
            : `url(#${vectorEndpointMarkerId(nodeId, "start")})`,
        "marker-end":
          nextEndpoints.endPoint === "none"
            ? null
            : `url(#${vectorEndpointMarkerId(nodeId, "end")})`,
      },
    },
  ]);
}

function applyStyleEdit(
  html: string,
  element: ParsedElement,
  intent: StyleEditIntent,
): { content: string; capability: EditCapability } | PatchResultStatus {
  const normalized = normalizedSafeStyleValue(intent.property, intent.value);
  if (!normalized) return "unsupported";
  const { property, value } = normalized;
  if (property === "fill-opacity") {
    const opacityUpdate = updateOpenPenPathFillOpacity(html, element, value);
    if (opacityUpdate.kind === "invalid") return "unsupported";
    if (opacityUpdate.kind === "updated") {
      return {
        content: opacityUpdate.content,
        capability: { kind: "style", properties: [property], confidence: 0.9 },
      };
    }
  }
  if (property === "border-color") {
    const isGradient =
      /^(?:repeating-)?(?:linear|radial|conic)-gradient\(/i.test(value);
    if (isGradient) {
      const gradient = normalizeVectorStrokeGradient(value);
      const stops =
        gradient?.kind === "linear"
          ? vectorStrokeGradientStops(gradient.value)
          : null;
      const style = parseStyle(attributeValue(element, "style"));
      const shorthand = cssBorderShorthandParts(style.border);
      const radiusProperties = [
        "border-radius",
        "border-top-left-radius",
        "border-top-right-radius",
        "border-bottom-right-radius",
        "border-bottom-left-radius",
      ];
      const hasSquareCorners = radiusProperties.every(
        (property) =>
          !style[property] ||
          style[property] === "0" ||
          style[property] === "0px",
      );
      const hasExistingGradient = Boolean(style[CSS_BORDER_GRADIENT_PROPERTY]);
      const hasUniformBorder =
        (style["border-width"] ?? shorthand?.width) &&
        (style["border-style"] ?? shorthand?.style) === "solid" &&
        (style[CSS_BORDER_SOLID_COLOR_PROPERTY] ||
          style["border-color"] ||
          shorthand?.color) &&
        !Object.keys(style).some((name) =>
          /^border-(?:top|right|bottom|left)(?:-(?:width|style|color))?$/.test(
            name,
          ),
        );
      if (
        element.tag !== "div" ||
        classList(element).length > 0 ||
        !hasSquareCorners ||
        !hasUniformBorder ||
        !gradient ||
        !stops ||
        (style["border-image"] && !hasExistingGradient) ||
        (style["border-image-source"] && !hasExistingGradient)
      ) {
        return "unsupported";
      }
      const originalColor =
        style[CSS_BORDER_SOLID_COLOR_PROPERTY] ??
        style["border-color"] ??
        shorthand?.color;
      let nextStyle = setStyleValue(
        attributeValue(element, "style"),
        CSS_BORDER_GRADIENT_PROPERTY as VisualStyleProperty,
        gradient.value,
      );
      nextStyle = setStyleValue(
        nextStyle,
        CSS_BORDER_SOLID_COLOR_PROPERTY as VisualStyleProperty,
        originalColor,
      );
      nextStyle = setStyleValue(
        nextStyle,
        "border-image-source" as VisualStyleProperty,
        `var(${CSS_BORDER_GRADIENT_PROPERTY})`,
      );
      nextStyle = setStyleValue(
        nextStyle,
        "border-image-slice" as VisualStyleProperty,
        "1",
      );
      nextStyle = setStyleValue(nextStyle, "border-color", "transparent");
      return {
        content: replaceOrInsertAttribute(html, element, "style", nextStyle),
        capability: { kind: "style", properties: [property], confidence: 0.9 },
      };
    }
    const style = parseStyle(attributeValue(element, "style"));
    if (style[CSS_BORDER_GRADIENT_PROPERTY]) {
      if (value.trim().toLowerCase() === "transparent") {
        const nextStyle = setStyleValue(
          attributeValue(element, "style"),
          "border-image-source" as VisualStyleProperty,
          "none",
        );
        return {
          content: replaceOrInsertAttribute(html, element, "style", nextStyle),
          capability: {
            kind: "style",
            properties: [property],
            confidence: 0.9,
          },
        };
      }
      if (/^(?:repeating-)?(?:linear|radial|conic)-gradient\(/i.test(value)) {
        return "unsupported";
      }
      const declarations = parseStyleDeclarations(
        attributeValue(element, "style"),
      );
      removeStyleDeclarations(declarations, [
        CSS_BORDER_GRADIENT_PROPERTY,
        "border-image-source",
        "border-image-slice",
      ]);
      let nextStyle = serializeStyleDeclarations(declarations);
      const solidColor =
        value.trim().toLowerCase() !== "transparent" &&
        parseCssColorExtended(value)
          ? value
          : (style[CSS_BORDER_SOLID_COLOR_PROPERTY] ?? value);
      nextStyle = setStyleValue(nextStyle, "border-color", solidColor);
      const cleaned = parseStyleDeclarations(nextStyle);
      removeStyleDeclarations(cleaned, [CSS_BORDER_SOLID_COLOR_PROPERTY]);
      nextStyle = serializeStyleDeclarations(cleaned);
      return {
        content: replaceOrInsertAttribute(html, element, "style", nextStyle),
        capability: { kind: "style", properties: [property], confidence: 0.9 },
      };
    }
  }
  if (property === "stroke") {
    const gradient = applyVectorStrokeGradient(html, element, value);
    if (gradient !== "unsupported") {
      return {
        content: gradient,
        capability: { kind: "style", properties: [property], confidence: 0.9 },
      };
    }
    if (/^(?:repeating-)?(?:linear|radial|conic)-gradient\(/i.test(value)) {
      return "unsupported";
    }
  }
  if (property === "fill") {
    const gradient = applyVectorFillGradient(html, element, value);
    if (gradient !== "unsupported") {
      return {
        content: gradient,
        capability: { kind: "style", properties: [property], confidence: 0.9 },
      };
    }
    if (/^(?:repeating-)?(?:linear|radial|conic)-gradient\(/i.test(value)) {
      return "unsupported";
    }
  }
  if (isVectorEndpointProperty(property)) {
    const content = applyVectorEndpointEdit(html, element, property, value);
    if (content === "unsupported") return content;
    return {
      content,
      capability: {
        kind: "style",
        properties: [property],
        confidence: 0.9,
      },
    };
  }
  if (property === LINE_SEGMENT_PROPERTY) {
    const content = applyLineSegmentEdit(html, element, value);
    if (content === "unsupported") return content;
    return {
      content,
      capability: { kind: "style", properties: [property], confidence: 0.9 },
    };
  }
  if (property === "--an-vector-stroke-position") {
    const content = applyVectorStrokePositionEdit(html, element, value, intent);
    if (content === "unsupported") return content;
    return {
      content,
      capability: {
        kind: "style",
        properties: [property],
        confidence: 0.9,
      },
    };
  }
  if (
    element.tag === "svg" &&
    (property === "width" || property === "height") &&
    importedVectorLetterboxes(element)
  ) {
    const stretched = replaceOrInsertAttribute(
      html,
      element,
      "preserveAspectRatio",
      "none",
    );
    const resized = applyStyleEdit(
      stretched,
      parseHtmlElements(stretched)[element.index]!,
      intent,
    );
    return resized;
  }
  if (element.tag === "svg" && BORDER_RADIUS_PROPERTY.test(property)) {
    const content = roundSvgVectorCorners(
      html,
      element.index,
      property === "border-radius" ? value : null,
    );
    if (content === "unsupported") return content;
    return {
      content,
      capability: { kind: "style", properties: [property], confidence: 0.9 },
    };
  }
  const alignedOverlay =
    getAttribute(element, VECTOR_STROKE_OVERLAY) !== undefined;
  const parent =
    element.parentIndex === undefined
      ? undefined
      : parseHtmlElements(html)[element.parentIndex];
  const position = parent
    ? (attributeValue(parent, VECTOR_STROKE_POSITION) ?? "center")
    : "center";
  const logicalWidth = value;
  const storedValue =
    alignedOverlay && property === "stroke-width"
      ? scaledSvgLength(logicalWidth, position === "center" ? 1 : 2)
      : logicalWidth;
  if (storedValue === null) return "unsupported";
  const previousStroke =
    property === "stroke" ? vectorStyleValue(element, "stroke") : null;
  const previousFill =
    property === "fill" ? vectorStyleValue(element, "fill") : null;
  const nextStyle = withBorderAreaFallback(
    setStyleValue(attributeValue(element, "style"), property, storedValue),
    property,
  );
  let content = replaceOrInsertAttribute(html, element, "style", nextStyle);
  if (isCrossAxisAlignmentProperty(property)) {
    content = reconcileGeneratedFlexAlignment(
      content,
      element,
      cssPropertyKey(property) === "place-items"
        ? "place-items-set"
        : undefined,
    );
  }
  if (property === "fill" || property === "stroke") {
    content = removeAttributeFromHtml(
      content,
      parseHtmlElements(content)[element.index]!,
      property,
    );
  }
  if (property === "stroke" && value.trim().toLowerCase() !== "transparent") {
    content = clearVectorStrokeGradientState(content, element, previousStroke);
  }
  if (property === "fill") {
    content = clearVectorFillGradientState(content, element, previousFill);
  }
  if (alignedOverlay && property === "stroke-width") {
    const current = parseHtmlElements(content)[element.index];
    if (!current) return "unsupported";
    content = replaceOrInsertAttribute(
      content,
      current,
      VECTOR_STROKE_LOGICAL_WIDTH,
      logicalWidth,
    );
  }
  if (
    alignedOverlay &&
    (property === "stroke-width" || property === "stroke-miterlimit")
  ) {
    const updatedElements = parseHtmlElements(content);
    const updatedOverlay = updatedElements[element.index];
    const wrapper =
      updatedOverlay?.parentIndex === undefined
        ? undefined
        : updatedElements[updatedOverlay.parentIndex];
    const updatedPosition = wrapper
      ? attributeValue(wrapper, VECTOR_STROKE_POSITION)
      : null;
    if (!wrapper || !updatedPosition) return "unsupported";
    const rebuilt = applyVectorStrokePositionEdit(
      content,
      wrapper,
      updatedPosition,
      {
        kind: "style",
        target: intent.target,
        property: "--an-vector-stroke-position",
        value: updatedPosition,
      },
    );
    if (rebuilt === "unsupported") return rebuilt;
    content = rebuilt;
  }
  return {
    content,
    capability: {
      kind: "style",
      properties: [property],
      confidence: 0.9,
    },
  };
}

const OPEN_PEN_PATH_FILL_OPACITY = "data-an-open-fill-opacity";

type OpenPenPathFillOpacitySnapshot = {
  version: 2;
  attributeValue: string | null;
  restoreAttribute: boolean;
  styleValue: string | null;
  stylePriority: string;
};

type OpenPenPathFillOpacityUpdate =
  | { kind: "unmarked" }
  | { kind: "invalid" }
  | { kind: "updated"; content: string };

function readOpenPenPathFillOpacitySnapshot(
  marker: string,
  element: ParsedElement,
): OpenPenPathFillOpacitySnapshot | null {
  if (marker === "absent" || marker.startsWith("value:")) {
    const opacity = parseStyleDeclarations(
      attributeValue(element, "style") ?? "",
    ).declarations.find(
      (declaration) => cssPropertyKey(declaration.prop) === "fill-opacity",
    );
    return {
      version: 2,
      attributeValue:
        marker === "absent" ? null : marker.slice("value:".length),
      restoreAttribute: true,
      styleValue: opacity?.value ?? null,
      stylePriority: opacity?.important ? "important" : "",
    };
  }

  let snapshot: unknown;
  try {
    snapshot = JSON.parse(marker);
  } catch {
    // coercion-ok: malformed persisted metadata is returned as invalid and rejected by the caller.
    return null;
  }
  if (
    typeof snapshot === "object" &&
    snapshot !== null &&
    "version" in snapshot &&
    snapshot.version === 2 &&
    "restoreAttribute" in snapshot &&
    typeof snapshot.restoreAttribute === "boolean" &&
    "attributeValue" in snapshot &&
    (snapshot.attributeValue === null ||
      typeof snapshot.attributeValue === "string") &&
    "styleValue" in snapshot &&
    (snapshot.styleValue === null || typeof snapshot.styleValue === "string") &&
    "stylePriority" in snapshot &&
    typeof snapshot.stylePriority === "string"
  ) {
    return snapshot as OpenPenPathFillOpacitySnapshot;
  }
  return null;
}

function updateOpenPenPathFillOpacity(
  html: string,
  element: ParsedElement,
  value: string | null,
): OpenPenPathFillOpacityUpdate {
  if (element.tag !== "path") return { kind: "unmarked" };
  const marker = attributeValue(element, OPEN_PEN_PATH_FILL_OPACITY);
  if (marker === null) return { kind: "unmarked" };

  const snapshot = readOpenPenPathFillOpacitySnapshot(marker, element);
  if (!snapshot) return { kind: "invalid" };

  const declaration = value
    ? parseStyleDeclarations(`fill-opacity: ${value}`).declarations[0]
    : undefined;
  if (value && !declaration) return { kind: "invalid" };
  return {
    kind: "updated",
    content: replaceOrInsertAttribute(
      html,
      element,
      OPEN_PEN_PATH_FILL_OPACITY,
      JSON.stringify({
        ...snapshot,
        styleValue: declaration?.value ?? null,
        stylePriority: declaration?.important ? "important" : "",
      }),
    ),
  };
}

function updateOpenPenPathFillOpacityAttribute(
  element: ParsedElement,
  value: string,
): string | null | undefined {
  if (element.tag !== "path") return undefined;
  const marker = attributeValue(element, OPEN_PEN_PATH_FILL_OPACITY);
  if (marker === null) return undefined;
  const snapshot = readOpenPenPathFillOpacitySnapshot(marker, element);
  if (!snapshot) return null;
  return JSON.stringify({
    ...snapshot,
    attributeValue: value,
    restoreAttribute: false,
  });
}

const BORDER_RADIUS_PROPERTY = /^border(-[a-z]+)*-radius$/;
const SOURCE_PATH_DATA_ATTRIBUTE = "data-an-source-d";

function importedVectorLetterboxes(element: ParsedElement): boolean {
  const has = (name: string) =>
    element.attributes.some((attribute) => attribute.lowerName === name);
  return (
    has("data-figma-node-id") && has("viewbox") && !has("preserveaspectratio")
  );
}

function roundSvgVectorCorners(
  html: string,
  svgIndex: number,
  radiusValue: string | null,
): string | "unsupported" {
  const svg = parseHtmlElements(html)[svgIndex];
  if (!svg) return "unsupported";
  const style = parseStyleDeclarations(attributeValue(svg, "style"));
  removeStyleDeclarations(style, [
    "border-radius",
    "border-top-left-radius",
    "border-top-right-radius",
    "border-bottom-right-radius",
    "border-bottom-left-radius",
  ]);
  let content = replaceOrInsertAttribute(
    html,
    svg,
    "style",
    serializeStyleDeclarations(style),
  );
  if (radiusValue === null) return content;
  const radius = /^\d+(\.\d+)?(px)?$/.test(radiusValue.trim())
    ? Number.parseFloat(radiusValue)
    : Number.NaN;
  if (!Number.isFinite(radius)) return "unsupported";
  const rounded =
    attributeValue(
      parseHtmlElements(content)[svgIndex]!,
      "data-an-pen-nodes",
    ) !== null
      ? roundPenVectorPath(content, svgIndex, radius)
      : roundImportedSvgPaths(content, svgIndex, radius);
  if (rounded === "unsupported") return rounded;
  return replaceOrInsertAttribute(
    rounded,
    parseHtmlElements(rounded)[svgIndex]!,
    PEN_CORNER_RADIUS_ATTRIBUTE,
    String(radius),
  );
}

function roundPenVectorPath(
  html: string,
  svgIndex: number,
  radius: number,
): string | "unsupported" {
  const elements = parseHtmlElements(html);
  const svg = elements[svgIndex]!;
  const penPath = parsePenNodes(attributeValue(svg, "data-an-pen-nodes")!);
  const pathElement = svg.childIndexes
    .map((index) => elements[index])
    .find((child) => child?.tag === "path");
  if (!penPath || !pathElement) return "unsupported";
  const uniform = withoutVertexRadii(penPath);
  const withPath = replaceOrInsertAttribute(
    html,
    pathElement,
    "d",
    serializeRoundedPenPath(uniform, radius),
  );
  return replaceOrInsertAttribute(
    withPath,
    parseHtmlElements(withPath)[svgIndex]!,
    "data-an-pen-nodes",
    serializePenNodes(uniform),
  );
}

function roundImportedSvgPaths(
  html: string,
  svgIndex: number,
  radius: number,
): string | "unsupported" {
  const elements = parseHtmlElements(html);
  const svg = elements[svgIndex]!;
  const viewBox = attributeValue(svg, "viewBox")
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  const style = parseStyleDeclarations(attributeValue(svg, "style"));
  const cssSize = (prop: string) => {
    const value = style.declarations.find(
      (declaration) => cssPropertyKey(declaration.prop) === prop,
    )?.value;
    return value && /^[\d.]+px$/.test(value.trim())
      ? Number.parseFloat(value)
      : null;
  };
  let viewBoxScale = 1;
  if (viewBox?.length === 4 && viewBox[2]! > 0 && viewBox[3]! > 0) {
    const width = cssSize("width");
    const height = cssSize("height");
    if (width === null || height === null) return "unsupported";
    viewBoxScale = Math.sqrt((width / viewBox[2]!) * (height / viewBox[3]!));
  }
  const paths: ParsedElement[] = [];
  const collect = (element: ParsedElement) => {
    for (const childIndex of element.childIndexes) {
      const child = elements[childIndex]!;
      if (child.tag === "path") paths.push(child);
      else if (child.tag === "g") collect(child);
    }
  };
  collect(svg);
  if (paths.length === 0) return "unsupported";

  let content = html;
  for (const { index } of paths) {
    const current = parseHtmlElements(content);
    const path = current[index]!;
    let scale = viewBoxScale;
    for (
      let node: ParsedElement | undefined = path;
      node && node.index !== svgIndex;
      node =
        node.parentIndex === undefined ? undefined : current[node.parentIndex]
    ) {
      const transformScale = svgTransformScale(
        attributeValue(node, "transform"),
      );
      if (transformScale === null) return "unsupported";
      scale *= transformScale;
    }
    const sourceD =
      attributeValue(path, SOURCE_PATH_DATA_ATTRIBUTE) ??
      attributeValue(path, "d");
    const subpaths = sourceD ? parseSvgPathData(sourceD) : null;
    if (!sourceD || !subpaths || !(scale > 0)) return "unsupported";
    const d =
      radius > 0
        ? subpaths
            .map((subpath) =>
              serializeRoundedPenPath(subpath, radius / scale, 3),
            )
            .join(" ")
        : sourceD;
    content = replaceOrInsertAttribute(content, path, "d", d);
    content = replaceOrInsertAttribute(
      content,
      parseHtmlElements(content)[index]!,
      SOURCE_PATH_DATA_ATTRIBUTE,
      sourceD,
    );
  }
  return content;
}

function svgTransformScale(transform: string | null): number | null {
  if (!transform?.trim()) return 1;
  let scale = 1;
  const functions = transform.matchAll(/([a-zA-Z]+)\s*\(([^)]*)\)/g);
  for (const [, name, rawArgs] of functions) {
    const args = rawArgs!
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (args.some((arg) => !Number.isFinite(arg))) return null;
    if (name === "scale") {
      scale *= Math.sqrt(Math.abs(args[0]! * (args[1] ?? args[0]!)));
    } else if (name === "matrix" && args.length === 6) {
      scale *= Math.sqrt(Math.abs(args[0]! * args[3]! - args[1]! * args[2]!));
    } else if (name !== "translate" && name !== "rotate") {
      return null;
    }
  }
  return scale;
}

function applyStyleRemoveEdit(
  html: string,
  element: ParsedElement,
  intent: StyleRemoveEditIntent,
  route: StyleEditTargetRoute,
): { content: string; capability: EditCapability } | PatchResultStatus {
  const property = normalizeStyleProperty(intent.property);
  if (
    !property ||
    property === "--an-vector-stroke-position" ||
    property === LINE_SEGMENT_PROPERTY
  ) {
    return "unsupported";
  }
  if (isVectorEndpointProperty(property)) {
    const content = applyVectorEndpointEdit(html, element, property, "none");
    if (content === "unsupported") return content;
    return {
      content,
      capability: {
        kind: "style",
        properties: [property],
        confidence: 0.9,
      },
    };
  }
  if (route.kind !== "ordinary" && route.kind !== "vector-paint") {
    return "unsupported";
  }

  const styleElement = route.kind === "vector-paint" ? route.element : element;
  if (
    attributeValue(styleElement, VECTOR_STROKE_OVERLAY) !== null ||
    attributeValue(styleElement, VECTOR_STROKE_GEOMETRY) !== null
  ) {
    return "unsupported";
  }
  const currentStyle = attributeValue(styleElement, "style");
  if (property === "fill-opacity") {
    const opacityUpdate = updateOpenPenPathFillOpacity(
      html,
      styleElement,
      null,
    );
    if (opacityUpdate.kind === "invalid") return "unsupported";
    if (opacityUpdate.kind === "updated") {
      return {
        content: opacityUpdate.content,
        capability: { kind: "style", properties: [property], confidence: 0.9 },
      };
    }
  }
  const previousStroke =
    property === "stroke" ? vectorStyleValue(styleElement, "stroke") : null;
  const previousFill =
    property === "fill" ? vectorStyleValue(styleElement, "fill") : null;
  if (currentStyle === null) {
    return {
      content: html,
      capability: { kind: "style", properties: [property], confidence: 0.9 },
    };
  }

  const declarations = parseStyleDeclarations(currentStyle);
  removeStyleDeclarations(declarations, [property]);
  const nextStyle = serializeStyleDeclarations(declarations);
  if (nextStyle === currentStyle) {
    return {
      content: html,
      capability: { kind: "style", properties: [property], confidence: 0.9 },
    };
  }
  let content = nextStyle.trim()
    ? replaceOrInsertAttribute(html, styleElement, "style", nextStyle)
    : removeAttributeFromHtml(html, styleElement, "style");
  if (isCrossAxisAlignmentProperty(property)) {
    content = reconcileGeneratedFlexAlignment(
      content,
      styleElement,
      cssPropertyKey(property) === "place-items"
        ? "place-items-remove"
        : undefined,
    );
  }
  if (route.kind === "vector-paint") {
    if (property === "stroke") {
      content = clearVectorStrokeGradientState(
        content,
        styleElement,
        previousStroke,
      );
    }
    if (property === "fill") {
      content = clearVectorFillGradientState(
        content,
        styleElement,
        previousFill,
      );
    }
    content = clearVectorWrapperPaint(content, element);
  }
  return {
    content,
    capability: { kind: "style", properties: [property], confidence: 0.9 },
  };
}

function normalizedSafeStyleValue(
  property: string,
  value: string,
): { property: VisualStyleProperty; value: string } | null {
  const normalizedProperty = normalizeStyleProperty(property);
  if (!normalizedProperty || !isSafeStyleValue(normalizedProperty, value)) {
    return null;
  }
  return { property: normalizedProperty, value: value.trim() };
}

function booleanOperandFor(element: ParsedElement): boolean {
  return (
    element.tag === "svg" &&
    attributeValue(element, "data-an-primitive") === "boolean-operand"
  );
}

const BOOLEAN_OPERAND_PAINT_PROPERTIES: Partial<Record<string, string>> = {
  fill: "--operand-fill",
  "fill-opacity": "--operand-fill-opacity",
  opacity: "--operand-opacity",
  stroke: "--operand-stroke",
  "stroke-width": "--operand-stroke-width",
  "stroke-opacity": "--operand-stroke-opacity",
};

const BOOLEAN_RESULT_PAINT_PROPERTIES: Partial<Record<string, string>> = {
  fill: "--boolean-mask-fill",
  "fill-opacity": "--boolean-mask-fill-opacity",
  stroke: "--boolean-mask-stroke",
  "stroke-width": "--boolean-mask-stroke-width",
  "stroke-opacity": "--boolean-mask-stroke-opacity",
};

function applyReleasedSvgShapeStyleEdit(
  html: string,
  element: ParsedElement,
  intent: StyleEditIntent,
  elements: ParsedElement[],
): { content: string; capability: EditCapability } | PatchResultStatus {
  const property = normalizeStyleProperty(intent.property);
  if (property !== "border-radius") {
    const paintChild = vectorPaintChild(
      html,
      element,
      intent.property,
      elements,
    );
    return applyStyleEdit(html, paintChild ?? element, intent);
  }
  if (!isSafeStyleValue(property, intent.value)) return "unsupported";
  if (attributeValue(element, "data-an-primitive") !== "rectangle") {
    return "unsupported";
  }
  const rect = vectorShapeChild(element, elements);
  const width = Number(attributeValue(element, "width"));
  const height = Number(attributeValue(element, "height"));
  const radius = booleanShapeRadius(intent.value, width, height);
  if (
    !rect ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    !radius
  ) {
    return "unsupported";
  }
  let rectStyle = setStyleValue(
    attributeValue(rect, "style"),
    "rx" as VisualStyleProperty,
    `${radius.x}px`,
  );
  rectStyle = setStyleValue(
    rectStyle,
    "ry" as VisualStyleProperty,
    `${radius.y}px`,
  );
  return {
    content: patchElementAttributes(html, [
      {
        element,
        attributes: {
          style: setStyleValue(
            attributeValue(element, "style"),
            "border-radius",
            intent.value.trim(),
          ),
        },
      },
      {
        element: rect,
        attributes: {
          rx: String(radius.x),
          ry: String(radius.y),
          style: rectStyle,
        },
      },
    ]),
    capability: { kind: "style", properties: [property], confidence: 0.9 },
  };
}

function patchElementAttributes(
  html: string,
  updates: Array<{
    element: ParsedElement;
    attributes: Record<string, string | null>;
  }>,
): string {
  const replacements: Array<{ start: number; end: number; value: string }> = [];
  const insertions = new Map<number, string[]>();
  for (const { element, attributes } of updates) {
    const missing: string[] = [];
    for (const [name, value] of Object.entries(attributes)) {
      if (value === null) {
        for (const attribute of element.attributes.filter(
          (candidate) => candidate.lowerName === name.toLowerCase(),
        )) {
          replacements.push({
            start: attribute.start,
            end: attribute.end,
            value: "",
          });
        }
        continue;
      }
      const existing = getAttribute(element, name);
      const serialized = `${name}="${escapeHtmlAttribute(value)}"`;
      if (existing) {
        replacements.push({
          start: existing.start,
          end: existing.end,
          value: serialized,
        });
      } else {
        missing.push(serialized);
      }
    }
    if (missing.length > 0) {
      const rawOpen = html.slice(element.start, element.openEnd);
      const closeIndex = element.openEnd - 1;
      const slashIndex = rawOpen.trimEnd().endsWith("/>")
        ? html.lastIndexOf("/", closeIndex)
        : -1;
      const insertAt = slashIndex > element.start ? slashIndex : closeIndex;
      insertions.set(insertAt, [
        ...(insertions.get(insertAt) ?? []),
        ...missing,
      ]);
    }
  }
  for (const [start, attributes] of insertions) {
    replacements.push({
      start,
      end: start,
      value: ` ${attributes.join(" ")}`,
    });
  }
  let result = html;
  for (const replacement of replacements.sort((a, b) => b.start - a.start)) {
    result = `${result.slice(0, replacement.start)}${replacement.value}${result.slice(replacement.end)}`;
  }
  return result;
}

export function patchCodeLayerNodeAttributes(
  html: string,
  updates: Array<{
    node: CodeLayerNode;
    attributes: Record<string, string | null>;
  }>,
): string | null {
  const elementsByStart = new Map(
    parseHtmlElements(html).map((element) => [element.start, element] as const),
  );
  const parsedUpdates: Array<{
    element: ParsedElement;
    attributes: Record<string, string | null>;
  }> = [];
  for (const update of updates) {
    const openStart = update.node.source?.openStart;
    const element =
      openStart === undefined ? undefined : elementsByStart.get(openStart);
    if (!element) return null;
    parsedUpdates.push({ element, attributes: update.attributes });
  }
  return patchElementAttributes(html, parsedUpdates);
}

export function readCodeLayerNodeTextContent(
  html: string,
  node: CodeLayerNode,
): string | null {
  const openStart = node.source?.openStart;
  const element =
    openStart === undefined
      ? undefined
      : parseHtmlElements(html).find(
          (candidate) => candidate.start === openStart,
        );
  if (
    !element ||
    element.selfClosing ||
    element.childIndexes.length > 0 ||
    element.contentStart > element.contentEnd
  ) {
    return null;
  }
  return decodeBasicHtmlEntities(
    html.slice(element.contentStart, element.contentEnd),
  );
}

function isWithinParsedElement(
  element: ParsedElement,
  ancestor: ParsedElement,
  elements: readonly ParsedElement[],
): boolean {
  let current: ParsedElement | undefined = element;
  while (current) {
    if (current.index === ancestor.index) return true;
    current =
      current.parentIndex === undefined
        ? undefined
        : elements[current.parentIndex];
  }
  return false;
}

function applyBooleanOperandStyleEdit(
  html: string,
  element: ParsedElement,
  intent: StyleEditIntent,
  elements: ParsedElement[],
): { content: string; capability: EditCapability } | PatchResultStatus {
  const property = normalizeStyleProperty(intent.property);
  if (!property || !isSafeStyleValue(property, intent.value)) {
    return "unsupported";
  }
  if (
    [
      "border-top-left-radius",
      "border-top-right-radius",
      "border-bottom-right-radius",
      "border-bottom-left-radius",
    ].includes(property)
  ) {
    return "unsupported";
  }
  if (
    !BOOLEAN_OPERAND_PAINT_PROPERTIES[property] &&
    ![
      "left",
      "top",
      "width",
      "height",
      "border-radius",
      "transform",
      "position",
    ].includes(property)
  ) {
    return "unsupported";
  }
  if (property === "position" && intent.value.trim() !== "absolute") {
    return "unsupported";
  }
  const svg = elements[element.index];
  const rect = svg?.childIndexes
    .map((index) => elements[index])
    .find((child) => child?.tag === "rect");
  if (!svg || !rect) return "conflict";
  const nextStyle = setStyleValue(
    attributeValue(svg, "style"),
    (BOOLEAN_OPERAND_PAINT_PROPERTIES[property] ??
      property) as VisualStyleProperty,
    intent.value.trim(),
  );
  const svgAttributes: Record<string, string> = { style: nextStyle };
  const rectAttributes: Record<string, string> = {};
  const changesGeometry = [
    "left",
    "top",
    "width",
    "height",
    "border-radius",
    "stroke-width",
  ].includes(property);
  if (!changesGeometry) {
    return {
      content: patchElementAttributes(html, [
        { element: svg, attributes: svgAttributes },
      ]),
      capability: { kind: "style", properties: [property], confidence: 0.9 },
    };
  }
  const currentWidth = Number(attributeValue(svg, "width"));
  const currentHeight = Number(attributeValue(svg, "height"));
  const width =
    property === "width" ? parsePixelLength(intent.value) : currentWidth;
  const height =
    property === "height" ? parsePixelLength(intent.value) : currentHeight;
  if (
    (property === "width" || property === "height") &&
    (width === null || height === null || width <= 0 || height <= 0)
  ) {
    return "unsupported";
  }
  if (property === "left" || property === "top") {
    const position = parsePixelLength(intent.value);
    if (position === null) return "unsupported";
    svgAttributes[property === "left" ? "x" : "y"] = String(position);
  }
  if (width !== null && height !== null) {
    const shape = attributeValue(svg, "data-an-boolean-shape");
    const oldStrokeWidthValue =
      parseStyle(attributeValue(svg, "style"))["--operand-stroke-width"] ?? "0";
    const oldStrokeWidth =
      parsePixelLength(oldStrokeWidthValue) ?? Number(oldStrokeWidthValue);
    const strokeWidth =
      property === "stroke-width"
        ? (parsePixelLength(intent.value) ?? Number(intent.value))
        : oldStrokeWidth;
    if (!Number.isFinite(strokeWidth) || strokeWidth < 0) return "unsupported";
    const inset = strokeWidth / 2;
    const innerWidth = Math.max(0, width - strokeWidth);
    const innerHeight = Math.max(0, height - strokeWidth);
    const radius = booleanShapeRadius(
      property === "border-radius"
        ? intent.value
        : parseStyle(attributeValue(svg, "style"))["border-radius"],
      width,
      height,
    );
    if (!radius) return "unsupported";
    rectAttributes.x = String(inset);
    rectAttributes.y = String(inset);
    rectAttributes.width = String(innerWidth);
    rectAttributes.height = String(innerHeight);
    rectAttributes.rx = String(
      shape === "ellipse" ? innerWidth / 2 : Math.max(0, radius.x - inset),
    );
    rectAttributes.ry = String(
      shape === "ellipse" ? innerHeight / 2 : Math.max(0, radius.y - inset),
    );
    svgAttributes.width = String(width);
    svgAttributes.height = String(height);
    svgAttributes.viewBox = `0 0 ${width} ${height}`;
  }
  const content = patchElementAttributes(html, [
    { element: svg, attributes: svgAttributes },
    { element: rect, attributes: rectAttributes },
  ]);
  return {
    content,
    capability: { kind: "style", properties: [property], confidence: 0.9 },
  };
}

function applyBooleanResultStyleEdit(
  html: string,
  element: ParsedElement,
  intent: StyleEditIntent,
  elements: ParsedElement[],
): { content: string; capability: EditCapability } | PatchResultStatus {
  const property = normalizeStyleProperty(intent.property);
  const customProperty = property && BOOLEAN_RESULT_PAINT_PROPERTIES[property];
  const use = vectorShapeChild(element, elements);
  if (!property) return "unsupported";
  if (
    property === "border-radius" ||
    [
      "border-top-left-radius",
      "border-top-right-radius",
      "border-bottom-right-radius",
      "border-bottom-left-radius",
    ].includes(property)
  ) {
    if (!use || !isSafeStyleValue(property, intent.value)) return "unsupported";
    const rootStyle = parseStyle(attributeValue(element, "style"));
    const dimensions = attributeValue(element, "viewBox")
      ?.trim()
      .split(/\s+/)
      .slice(2)
      .map(Number);
    const [width, height] = dimensions ?? [];
    const requestedRadius =
      width && height ? booleanShapeRadius(intent.value, width, height) : null;
    if (!requestedRadius) return "unsupported";
    if (property !== "border-radius") {
      const existingRadius =
        width && height
          ? booleanShapeRadius(rootStyle["border-radius"], width, height)
          : null;
      if (
        !existingRadius ||
        existingRadius.x !== requestedRadius.x ||
        existingRadius.y !== requestedRadius.y
      ) {
        return "unsupported";
      }
      return {
        content: html,
        capability: { kind: "style", properties: [property], confidence: 0.9 },
      };
    }

    const baseHref = attributeValue(use, "href");
    const baseGeometryId = baseHref?.startsWith("#")
      ? baseHref.slice(1)
      : undefined;
    const baseGeometry = elements.find(
      (candidate) =>
        candidate.tag === "svg" &&
        attributeValue(candidate, "id") === baseGeometryId &&
        attributeValue(candidate, "data-an-boolean-operand") === "base",
    );
    if (
      !baseGeometry ||
      attributeValue(baseGeometry, "data-an-boolean-shape") !== "rectangle"
    ) {
      return "unsupported";
    }
    const maskId = attributeValue(use, "mask")?.match(
      /^url\(#([^\s)]+)\)$/,
    )?.[1];
    const mask = elements.find(
      (candidate) =>
        candidate.tag === "mask" && attributeValue(candidate, "id") === maskId,
    );
    const whiteMaskUse = mask?.childIndexes
      .map((index) => elements[index])
      .find(
        (candidate) =>
          candidate?.tag === "use" &&
          attributeValue(candidate, "href") === baseHref,
      );
    if (!mask || !whiteMaskUse) return "conflict";

    const radiusProperties = [
      ["--boolean-result-radius-x", `${requestedRadius.x}px`],
      ["--boolean-result-radius-y", `${requestedRadius.y}px`],
    ] as const;
    const setRadiusProperties = (style: string | null) => {
      let nextStyle = style ?? "";
      for (const [name, value] of radiusProperties) {
        nextStyle = setStyleValue(
          nextStyle,
          name as VisualStyleProperty,
          value,
        );
      }
      return nextStyle;
    };
    return {
      content: patchElementAttributes(html, [
        {
          element,
          attributes: {
            style: setStyleValue(
              attributeValue(element, "style"),
              "border-radius",
              intent.value.trim(),
            ),
          },
        },
        {
          element: use,
          attributes: {
            style: setRadiusProperties(attributeValue(use, "style")),
          },
        },
        {
          element: whiteMaskUse,
          attributes: {
            style: setRadiusProperties(attributeValue(whiteMaskUse, "style")),
          },
        },
      ]),
      capability: { kind: "style", properties: [property], confidence: 0.9 },
    };
  }
  if (!customProperty) {
    if (
      VECTOR_WRAPPER_BOX_PAINT.has(property) ||
      property.startsWith("border-")
    ) {
      return "unsupported";
    }
    return applyStyleEdit(html, element, intent);
  }
  if (!use) return "conflict";
  if (!isSafeStyleValue(property, intent.value)) return "unsupported";
  const nextStyle = setStyleValue(
    attributeValue(element, "style"),
    customProperty as VisualStyleProperty,
    intent.value.trim(),
  );
  const styleUpdates = [
    { element, attributes: { style: nextStyle } },
    {
      element: use,
      attributes: {
        style: setStyleValue(
          attributeValue(use, "style"),
          customProperty as VisualStyleProperty,
          intent.value.trim(),
        ),
      },
    },
  ];
  if (property.startsWith("stroke")) {
    for (const cutterStrokeUse of elements.filter(
      (candidate) =>
        candidate.tag === "use" &&
        attributeValue(candidate, "data-an-boolean-cutter-stroke") === "true" &&
        isWithinParsedElement(candidate, element, elements),
    )) {
      styleUpdates.push({
        element: cutterStrokeUse,
        attributes: {
          style: setStyleValue(
            attributeValue(cutterStrokeUse, "style"),
            customProperty as VisualStyleProperty,
            intent.value.trim(),
          ),
        },
      });
    }
  }
  return {
    content: patchElementAttributes(html, styleUpdates),
    capability: { kind: "style", properties: [property], confidence: 0.9 },
  };
}

function applyClassEdit(
  html: string,
  element: ParsedElement,
  intent: ClassEditIntent,
): { content: string; capability: EditCapability } | PatchResultStatus {
  const classes = classList(element);
  let nextClasses = [...classes];

  if (intent.operation === "add") {
    const additions = classTokensFromIntent(intent);
    if (
      additions.length === 0 ||
      additions.some((token) => !isSafeClassToken(token))
    ) {
      return "unsupported";
    }
    nextClasses = Array.from(new Set([...classes, ...additions]));
  } else if (intent.operation === "remove") {
    const removals = classTokensFromIntent(intent);
    if (
      removals.length === 0 ||
      removals.some((token) => !isSafeClassToken(token))
    ) {
      return "unsupported";
    }
    nextClasses = classes.filter((token) => !removals.includes(token));
  } else if (intent.operation === "replace") {
    if (
      !intent.from ||
      !intent.to ||
      !isSafeClassToken(intent.from) ||
      !isSafeClassToken(intent.to)
    ) {
      return "unsupported";
    }
    if (!classes.includes(intent.from)) return "conflict";
    nextClasses = classes.map((token) =>
      token === intent.from ? (intent.to ?? token) : token,
    );
  } else {
    const replacement = classTokensFromIntent(intent);
    if (
      replacement.length === 0 ||
      replacement.some((token) => !isSafeClassToken(token))
    ) {
      return "unsupported";
    }
    nextClasses = replacement;
  }

  return {
    content: replaceOrInsertAttribute(
      html,
      element,
      "class",
      nextClasses.join(" "),
    ),
    capability: {
      kind: "class",
      operations: [intent.operation],
      confidence: 0.88,
    },
  };
}

const SAFE_ATTRIBUTE_NAME = /^(?!on)[a-zA-Z][a-zA-Z0-9:_.-]*$/;
const URL_ATTRIBUTE_NAMES = new Set([
  "action",
  "background",
  "cite",
  "data",
  "formaction",
  "href",
  "poster",
  "src",
  "srcset",
  "xlink:href",
]);

function isSafeAttributeValue(name: string, value: string): boolean {
  const lowerName = name.toLowerCase();
  if (lowerName === "style" || lowerName === "srcdoc") return false;
  if (!URL_ATTRIBUTE_NAMES.has(lowerName)) return true;

  const decoded = decodeBasicHtmlEntities(value);
  if (/[\u0000-\u001f\u007f]/.test(decoded)) return false;
  const candidates =
    lowerName === "srcset"
      ? decoded
          .split(",")
          .map((candidate) => candidate.trim().split(/\s+/, 1)[0] ?? "")
      : [decoded.trim()];
  return candidates.every((candidate) => {
    if (!candidate) return true;
    const compact = candidate.replace(/[\u0000-\u0020]+/g, "");
    if (/^(?:javascript|vbscript):/i.test(compact)) return false;
    if (/^data:/i.test(compact)) {
      return /^data:image\/(?:png|jpe?g|gif|webp);/i.test(compact);
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(compact)) {
      return /^(?:https?|mailto|tel):/i.test(compact);
    }
    return true;
  });
}

function applyAttributeEdit(
  html: string,
  element: ParsedElement,
  intent: AttributeEditIntent,
): { content: string; capability: EditCapability } | PatchResultStatus {
  if (!intent.name || !SAFE_ATTRIBUTE_NAME.test(intent.name)) {
    return "unsupported";
  }
  if (
    intent.operation !== "remove" &&
    !isSafeAttributeValue(intent.name, intent.value)
  ) {
    return "unsupported";
  }
  const attributes: Record<string, string | null> = {
    [intent.name]: intent.operation === "remove" ? null : intent.value,
  };
  if (intent.name.toLowerCase() === "fill-opacity") {
    const marker = updateOpenPenPathFillOpacityAttribute(element, intent.value);
    if (marker === null) return "unsupported";
    if (marker !== undefined) attributes[OPEN_PEN_PATH_FILL_OPACITY] = marker;
  }
  return {
    content: patchElementAttributes(html, [{ element, attributes }]),
    capability: {
      kind: "attribute",
      operations: ["set"],
      confidence: 0.95,
    },
  };
}

function sanitizeTextEditHtml(html: string): string {
  return html
    .replace(
      /<\s*(script|style|iframe|object|embed|link|meta|base)\b[\s\S]*?<\s*\/\s*\1\s*>/gi,
      "",
    )
    .replace(
      /<\s*(script|style|iframe|object|embed|link|meta|base)\b[^>]*\/?\s*>/gi,
      "",
    )
    .replace(/\s+on[A-Za-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/g, "")
    .replace(
      /\s+(href|src|xlink:href)\s*=\s*(?:(["'])\s*(?:javascript|vbscript|data):[\s\S]*?\2|(?:javascript|vbscript|data):[^\s>]*)/gi,
      "",
    );
}

function applyTextEdit(
  html: string,
  element: ParsedElement,
  intent: TextEditIntent,
): { content: string; capability: EditCapability } | PatchResultStatus {
  if (element.selfClosing || element.contentStart > element.contentEnd) {
    return "unsupported";
  }
  if (element.childIndexes.length > 0 && intent.html === undefined) {
    return "needsAgent";
  }
  const replacement =
    intent.html !== undefined
      ? sanitizeTextEditHtml(intent.html)
      : escapeHtmlText(intent.value);
  return {
    content: `${html.slice(0, element.contentStart)}${replacement}${html.slice(element.contentEnd)}`,
    capability: {
      kind: "text",
      operations: ["setTextContent"],
      confidence: 0.82,
    },
  };
}

/**
 * Apply a responsive-class edit intent to the HTML source.
 *
 * - `"add"`:     calls `setPropertyClass(className, prefix, utility)` — adds a
 *               new token at the target prefix (or replaces the existing one for
 *               the same stem).
 * - `"replace"`: same as `"add"` — `setPropertyClass` already handles the
 *               replace-if-same-stem semantics. When `intent.from` is set, the
 *               EFFECTIVE utility at `prefix` must match it exactly or the edit
 *               is rejected as `"conflict"` (guards against a stale selection
 *               silently rewriting the wrong element/breakpoint). "Effective"
 *               follows the Tailwind mobile-first cascade: an explicit override
 *               at `prefix` wins; otherwise the nearest smaller breakpoint's
 *               utility (down to base) is what the caller would have seen.
 * - `"remove"`:  calls `removePropertyClass(className, prefix, stem)` — strips
 *               all tokens with the given property stem at the target prefix,
 *               falling back to the base value (Tailwind cascade).
 *
 * Uses the helpers from `responsive-classes.ts` so the logic is shared with
 * the StatesPanel / inspector UI.
 */
/** Mobile-first breakpoint order used to resolve the effective utility at a prefix. */
const BREAKPOINT_CASCADE: ReadonlyArray<TailwindBreakpointPrefix> = [
  "base",
  "sm",
  "md",
  "lg",
  "xl",
  "2xl",
];

function effectivePropertyUtilities(
  className: string,
  prefix: TailwindBreakpointPrefix,
  stem: string,
): string[] {
  for (let i = BREAKPOINT_CASCADE.indexOf(prefix); i >= 0; i--) {
    const tokens = getPropertyClasses(className, BREAKPOINT_CASCADE[i], stem);
    if (tokens.length > 0) {
      return tokens.map((token) => parseClassToken(token).utility);
    }
  }
  return [];
}

function applyResponsiveClassEdit(
  html: string,
  element: ParsedElement,
  intent: ResponsiveClassEditIntent,
): { content: string; capability: EditCapability } | PatchResultStatus {
  const currentClass = attributeValue(element, "class") ?? "";
  const maxWidthPx =
    intent.maxWidthPx !== undefined &&
    Number.isFinite(intent.maxWidthPx) &&
    intent.maxWidthPx > 0
      ? Math.round(intent.maxWidthPx)
      : undefined;

  let nextClass: string;
  if (intent.operation === "remove") {
    if (!intent.stem) {
      return "unsupported";
    }
    if (!isSafeClassToken(intent.stem)) return "unsupported";
    nextClass =
      maxWidthPx !== undefined
        ? removeMaxWidthPropertyClass(currentClass, maxWidthPx, intent.stem)
        : removePropertyClass(currentClass, intent.prefix, intent.stem);
  } else {
    if (!intent.utility) return "unsupported";
    if (!isSafeClassToken(intent.utility)) return "unsupported";
    if (intent.from && maxWidthPx === undefined) {
      if (!isSafeClassToken(intent.from)) return "unsupported";
      const effective = effectivePropertyUtilities(
        currentClass,
        intent.prefix,
        utilityStem(intent.from),
      );
      if (!effective.includes(intent.from)) return "conflict";
    }
    nextClass =
      maxWidthPx !== undefined
        ? setMaxWidthPropertyClass(currentClass, maxWidthPx, intent.utility)
        : setPropertyClass(currentClass, intent.prefix, intent.utility);
  }

  if (nextClass === currentClass) {
    return {
      content: html,
      capability: {
        kind: "responsive-class",
        prefix: intent.prefix,
        operations: [intent.operation],
        overriddenProperties: [],
        confidence: 0.87,
      },
    };
  }

  return {
    content: replaceOrInsertAttribute(html, element, "class", nextClass),
    capability: {
      kind: "responsive-class",
      prefix: intent.prefix,
      operations: [intent.operation],
      overriddenProperties: intent.utility
        ? [intent.utility.split("-")[0] ?? ""]
        : [],
      confidence: 0.87,
    },
  };
}

function applyBreakpointStyleEdit(
  html: string,
  element: ParsedElement,
  node: CodeLayerNode,
  intent: BreakpointStyleEditIntent,
): { content: string; capability: EditCapability } | PatchResultStatus {
  const property = normalizeStyleProperty(intent.property);
  if (!property) return "unsupported";
  if (isVectorEndpointProperty(property)) return "unsupported";
  if (property === LINE_SEGMENT_PROPERTY) return "unsupported";
  if (element.tag === "svg" && BORDER_RADIUS_PROPERTY.test(property)) {
    return "unsupported";
  }
  if (!Number.isFinite(intent.maxWidthPx) || intent.maxWidthPx <= 0) {
    return "unsupported";
  }
  const maxWidthPx = Math.round(intent.maxWidthPx);
  const operation = intent.operation ?? "set";

  const existingId = attributeValue(
    element,
    "data-agent-native-node-id",
  )?.trim();
  let nodeId = existingId || stableAttributeValueForNode(node);
  let content = html;
  if (!existingId) {
    if (content.includes(`data-agent-native-node-id="${nodeId}"`)) {
      nodeId = `an-${hashStable(`${nodeId}:${element.start}:${element.end}`)}`;
    }
    content = replaceOrInsertAttribute(
      content,
      element,
      "data-agent-native-node-id",
      nodeId,
    );
  }

  if (operation === "remove") {
    const next = removeBreakpointMediaDeclaration(content, {
      nodeId,
      maxWidthPx,
      property,
    });
    return {
      content: next,
      capability: {
        kind: "breakpoint-style",
        maxWidthPx,
        operations: ["remove"],
        properties: [property],
        confidence: 0.9,
      },
    };
  }

  if (intent.value === undefined || !isSafeStyleValue(property, intent.value)) {
    return "unsupported";
  }
  try {
    const next = setBreakpointMediaDeclaration(content, {
      nodeId,
      maxWidthPx,
      property,
      value: intent.value.trim(),
    });
    return {
      content: next,
      capability: {
        kind: "breakpoint-style",
        maxWidthPx,
        operations: ["set"],
        properties: [property],
        confidence: 0.9,
      },
    };
  } catch {
    return "unsupported";
  }
}

function applyMoveNodeEdit(
  html: string,
  element: ParsedElement,
  anchor: ParsedElement,
  intent: MoveNodeEditIntent,
  sourceParent: ParsedElement | undefined,
  destinationParent?: ParsedElement,
  moveLayout?: {
    destinationIsFlow?: boolean;
    sourceWasIgnoredInFlow?: boolean;
    forceRootIntoFlow?: boolean;
  },
): { content: string; capability: EditCapability } | PatchResultStatus {
  if (
    booleanOperandFor(element) ||
    (intent.placement === "inside" &&
      (attributeValue(anchor, "data-an-primitive") === "boolean" ||
        booleanOperandFor(anchor) ||
        (destinationParent !== undefined &&
          (attributeValue(destinationParent, "data-an-primitive") ===
            "boolean" ||
            booleanOperandFor(destinationParent)))))
  ) {
    return "unsupported";
  }
  if (element.index === anchor.index) return "conflict";
  if (anchor.start >= element.start && anchor.end <= element.end) {
    return "conflict";
  }
  if (intent.placement === "inside" && anchor.selfClosing) {
    return "unsupported";
  }

  const sourceParentIndex = element.parentIndex;
  const entersNewParent =
    destinationParent !== undefined &&
    sourceParentIndex !== destinationParent.index;
  const rawFragment = html.slice(element.start, element.end);
  const fragment = entersNewParent
    ? prepareMovedFragmentForParent(
        rawFragment,
        sourceParent,
        destinationParent,
        moveLayout,
      )
    : rawFragment;
  const withoutTarget = `${html.slice(0, element.start)}${html.slice(
    element.end,
  )}`;
  const removedLength = element.end - element.start;
  const rawInsertAt =
    intent.placement === "before"
      ? anchor.start
      : intent.placement === "after"
        ? anchor.end
        : anchor.contentEnd;
  const insertAt =
    element.start < rawInsertAt ? rawInsertAt - removedLength : rawInsertAt;

  if (insertAt < 0 || insertAt > withoutTarget.length) return "conflict";
  if (isOffsetInsideTemplateInterior(withoutTarget, insertAt)) {
    return "unsupported";
  }

  const content = `${withoutTarget.slice(0, insertAt)}${fragment}${withoutTarget.slice(insertAt)}`;
  return {
    content: entersNewParent
      ? pinFixedFlexSiblingsOnOverflow(
          content,
          (candidate) => candidate.start === insertAt,
        )
      : content,
    capability: {
      kind: "structure",
      operations: ["moveNode"],
      confidence: 0.78,
    },
  };
}

function isFlowLayoutContainer(element: ParsedElement | undefined): boolean {
  if (!element) return false;
  const display = parseStyle(attributeValue(element, "style")).display;
  if (display !== undefined) {
    return ["flex", "inline-flex", "grid", "inline-grid"].includes(display);
  }
  const classes = new Set(classList(element));
  return (
    classes.has("flex") ||
    classes.has("inline-flex") ||
    classes.has("grid") ||
    classes.has("inline-grid")
  );
}

function isOutOfFlowElement(element: ParsedElement): boolean {
  const position = parseStyle(attributeValue(element, "style")).position;
  if (position !== undefined) {
    return position === "absolute" || position === "fixed";
  }
  return classList(element).some((token) => {
    const variants = token.split(":");
    const utility = variants[variants.length - 1]?.replace(/^!/, "");
    return utility === "absolute" || utility === "fixed";
  });
}

function prepareMovedFragmentForParent(
  fragment: string,
  sourceParent: ParsedElement | undefined,
  destinationParent: ParsedElement | undefined,
  moveLayout?: {
    destinationIsFlow?: boolean;
    sourceWasIgnoredInFlow?: boolean;
    forceRootIntoFlow?: boolean;
  },
): string {
  const fragmentRoot = parseHtmlElements(fragment).find(
    (element) => element.parentIndex === undefined,
  );
  if (!fragmentRoot) return fragment;
  const destinationIsFlow =
    moveLayout?.destinationIsFlow ?? isFlowLayoutContainer(destinationParent);
  if (destinationIsFlow) {
    if (moveLayout?.sourceWasIgnoredInFlow) return fragment;
    const inFlow = stripAbsolutePositioningFromChild(
      fragment,
      fragmentRoot,
      moveLayout?.forceRootIntoFlow ?? false,
    );
    return keepFlexItemSizeInNewParent(
      inFlow,
      flexAxisOf(sourceParent),
      flexAxisOf(destinationParent),
    );
  }
  return stripFlexItemStylingFromChild(fragment, fragmentRoot);
}

type FlexAxis = "row" | "column";

function flexAxisOf(element: ParsedElement | undefined): FlexAxis | null {
  if (!element) return null;
  const style = parseStyle(attributeValue(element, "style"));
  const classes = new Set(classList(element));
  const display =
    style.display ??
    (classes.has("flex") || classes.has("inline-flex") ? "flex" : undefined);
  if (display !== "flex" && display !== "inline-flex") return null;
  const direction =
    style["flex-direction"] ??
    (classes.has("flex-col") || classes.has("flex-col-reverse")
      ? "column"
      : "row");
  return direction.startsWith("column") ? "column" : "row";
}

interface FlexItemSizing {
  grow: number;
  shrink: number;
  basis: string;
}

function parseFlexShorthand(value: string): FlexItemSizing | null {
  const tokens = value.trim().toLowerCase().split(/\s+/);
  if (tokens.length === 1 && tokens[0] === "none") {
    return { grow: 0, shrink: 0, basis: "auto" };
  }
  if (tokens.length === 1 && tokens[0] === "auto") {
    return { grow: 1, shrink: 1, basis: "auto" };
  }
  if (tokens.length === 1 && tokens[0] === "initial") {
    return { grow: 0, shrink: 1, basis: "auto" };
  }
  const numbers: number[] = [];
  let basis: string | undefined;
  for (const token of tokens) {
    if (basis !== undefined) return null;
    if (numbers.length < 2 && /^\d*\.?\d+$/.test(token)) {
      numbers.push(Number(token));
    } else if (/^(?:auto|content|\d*\.?\d+[a-z%]*)$/.test(token)) {
      basis = token;
    } else {
      return null;
    }
  }
  if (numbers.length === 0) return { grow: 1, shrink: 1, basis: basis! };
  return {
    grow: numbers[0]!,
    shrink: numbers[1] ?? 1,
    basis: basis ?? "0%",
  };
}

// Matches the inspector's Fixed mode: a px main-axis size never shrinks, and a
// px basis carried from another main axis would size the wrong dimension.
function keepFlexItemSizeInNewParent(
  fragment: string,
  sourceAxis: FlexAxis | null,
  destinationAxis: FlexAxis | null,
): string {
  if (!destinationAxis) return fragment;
  const root = parseHtmlElements(fragment).find(
    (element) => element.parentIndex === undefined,
  );
  if (!root) return fragment;
  const declarations = parseStyleDeclarations(attributeValue(root, "style"));
  const sizing: FlexItemSizing = { grow: 0, shrink: 1, basis: "auto" };
  let usesShorthand = false;
  for (const declaration of declarations.declarations) {
    const property = cssPropertyKey(declaration.prop);
    if (property === "flex") {
      const parsed = parseFlexShorthand(declaration.value);
      if (!parsed) return fragment;
      Object.assign(sizing, parsed);
      usesShorthand = true;
    } else if (property === "flex-grow" || property === "flex-shrink") {
      const value = Number(declaration.value);
      if (!Number.isFinite(value)) return fragment;
      sizing[property === "flex-grow" ? "grow" : "shrink"] = value;
    } else if (property === "flex-basis") {
      sizing.basis = declaration.value.trim().toLowerCase();
    }
  }
  if (sizing.grow > 0) return fragment;

  const style = parseStyle(attributeValue(root, "style"));
  const sizeProperty = (axis: FlexAxis) =>
    axis === "row" ? "width" : "height";
  const basisPx = parsePixelLength(sizing.basis);
  let changed = false;
  if (basisPx !== null && sourceAxis !== destinationAxis) {
    const sourceSize = sourceAxis ? sizeProperty(sourceAxis) : null;
    if (sourceSize && (!style[sourceSize] || style[sourceSize] === "auto")) {
      setStyleDeclaration(declarations, sourceSize, sizing.basis);
    }
    sizing.basis = "auto";
    changed = true;
  }
  const fixedMainSize =
    parsePixelLength(style[sizeProperty(destinationAxis)]) !== null ||
    parsePixelLength(sizing.basis) !== null;
  if (fixedMainSize && sizing.shrink !== 0) {
    sizing.shrink = 0;
    changed = true;
  }
  if (!changed) return fragment;

  if (usesShorthand) {
    removeStyleDeclarations(declarations, [
      "flex-grow",
      "flex-shrink",
      "flex-basis",
    ]);
    setStyleDeclaration(
      declarations,
      "flex",
      `${sizing.grow} ${sizing.shrink} ${sizing.basis}`,
    );
  } else {
    if (sizing.basis === "auto" && style["flex-basis"]) {
      setStyleDeclaration(declarations, "flex-basis", "auto");
    }
    if (sizing.shrink === 0)
      setStyleDeclaration(declarations, "flex-shrink", "0");
  }
  return replaceOrInsertAttribute(
    fragment,
    root,
    "style",
    serializeStyleDeclarations(declarations),
  );
}

const NON_LAYOUT_TAGS = new Set([
  "script",
  "style",
  "template",
  "link",
  "meta",
]);

function authoredFlexMainSize(
  element: ParsedElement,
  axis: FlexAxis,
): number | null {
  const style = parseStyle(attributeValue(element, "style"));
  const basis =
    style["flex-basis"] ??
    (style.flex ? parseFlexShorthand(style.flex)?.basis : undefined);
  return (
    parsePixelLength(basis) ??
    parsePixelLength(style[axis === "row" ? "width" : "height"])
  );
}

function flexMainAxisInset(style: Record<string, string>, axis: FlexAxis) {
  const [top = "0", right = top, bottom = top, left = right] = (
    style.padding ?? ""
  )
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const start =
    axis === "row"
      ? (style["padding-left"] ?? left)
      : (style["padding-top"] ?? top);
  const end =
    axis === "row"
      ? (style["padding-right"] ?? right)
      : (style["padding-bottom"] ?? bottom);
  return (parsePixelLength(start) ?? 0) + (parsePixelLength(end) ?? 0);
}

function flexMainAxisGap(style: Record<string, string>, axis: FlexAxis) {
  const [rowGap, columnGap = rowGap] = (style.gap ?? "").trim().split(/\s+/);
  const gap =
    axis === "row"
      ? (style["column-gap"] ?? columnGap)
      : (style["row-gap"] ?? rowGap);
  return parsePixelLength(gap) ?? 0;
}

// A fixed size never shrinks, so once a flex parent's authored main size can
// no longer hold its in-flow children, every px-sized sibling is pinned too.
function pinFixedFlexSiblingsOnOverflow(
  html: string,
  isChanged: (element: ParsedElement) => boolean,
): string {
  const elements = parseHtmlElements(html);
  const changed = elements.find(isChanged);
  if (!changed || changed.parentIndex === undefined) return html;
  if (isOutOfFlowElement(changed)) return html;
  const parent = elements[changed.parentIndex]!;
  const axis = flexAxisOf(parent);
  if (!axis) return html;
  const parentStyle = parseStyle(attributeValue(parent, "style"));
  const mainSize = parsePixelLength(
    parentStyle[axis === "row" ? "width" : "height"],
  );
  if (mainSize === null) return html;
  const available =
    parentStyle["box-sizing"] === "border-box"
      ? mainSize - flexMainAxisInset(parentStyle, axis)
      : mainSize;
  const items = parent.childIndexes
    .map((index) => elements[index]!)
    .filter(
      (item) =>
        !NON_LAYOUT_TAGS.has(item.tag) &&
        !isOutOfFlowElement(item) &&
        parseStyle(attributeValue(item, "style")).display !== "none",
    );
  const needed =
    items.reduce(
      (sum, item) => sum + (authoredFlexMainSize(item, axis) ?? 0),
      0,
    ) +
    flexMainAxisGap(parentStyle, axis) * Math.max(0, items.length - 1);
  if (needed <= available) return html;

  let next = html;
  for (const item of [...items].sort((a, b) => b.start - a.start)) {
    if (item.index === changed.index) continue;
    const fragment = keepFlexItemSizeInNewParent(
      next.slice(item.start, item.end),
      axis,
      axis,
    );
    next = `${next.slice(0, item.start)}${fragment}${next.slice(item.end)}`;
  }
  return next;
}

export function pinFixedFlexSiblingsOfNode(
  html: string,
  nodeId: string,
): string {
  return pinFixedFlexSiblingsOnOverflow(
    html,
    (element) =>
      attributeValue(element, "data-agent-native-node-id") === nodeId,
  );
}

function freshNodeId(usedIds: Set<string>, basis: string): string {
  const base = `an-${hashStable(basis)}`;
  let value = base;
  let suffix = 1;
  while (usedIds.has(value)) {
    value = `an-${hashStable(`${base}:${suffix}`)}`;
    suffix += 1;
  }
  usedIds.add(value);
  return value;
}

function stripStyleProperties(
  styleValue: string | null,
  propertiesToRemove: string[],
): string {
  if (!styleValue) return "";
  const parsed = parseStyleDeclarations(styleValue);
  removeStyleDeclarations(parsed, propertiesToRemove);
  return serializeStyleDeclarations(parsed);
}

const FLEX_ITEM_STRIP_PROPS = [
  "flex",
  "flex-grow",
  "flex-shrink",
  "flex-basis",
  "align-self",
  "order",
] as const;

const MEASURED_FLOW_STYLE_ATTR = "data-agent-native-group-flow-style";

const MEASURED_FLOW_REBASE_STRIP_PROPS = [
  "position",
  "left",
  "top",
  "right",
  "bottom",
  "inset",
  "inset-block",
  "inset-block-start",
  "inset-block-end",
  "inset-inline",
  "inset-inline-start",
  "inset-inline-end",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "margin-block",
  "margin-block-start",
  "margin-block-end",
  "margin-inline",
  "margin-inline-start",
  "margin-inline-end",
] as const;

function layoutNodeFromParsed(
  element: ParsedElement,
  rect: LayoutRect | null = null,
  box: LayoutBoxModel | null = null,
): LayoutNodeInput {
  const styles: Record<string, string> = {};
  for (const [property, value] of Object.entries(
    parseStyle(attributeValue(element, "style")),
  )) {
    styles[camelCssProperty(property)] = value
      .replace(/\s*!important\s*$/i, "")
      .trim();
  }
  return {
    id: attributeValue(element, "data-agent-native-node-id"),
    tagName: element.tag,
    primitiveKind:
      attributeValue(element, "data-an-primitive") ??
      attributeValue(element, "data-agent-native-primitive") ??
      undefined,
    styles,
    classes: classList(element),
    rect,
    box,
  };
}

function camelCssProperty(property: string): string {
  return property.startsWith("--")
    ? property
    : property.replace(/-([a-z])/g, (_, letter: string) =>
        letter.toUpperCase(),
      );
}

function kebabCssProperty(property: string): string {
  return property.startsWith("--")
    ? property
    : property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function applyLayoutStylePatch(
  declarations: ParsedStyleDeclarations,
  patch: LayoutStylePatch,
): void {
  const removals = Object.keys(patch)
    .filter((property) => patch[property] === null)
    .map(kebabCssProperty);
  if (removals.length > 0) removeStyleDeclarations(declarations, removals);
  for (const [property, value] of Object.entries(patch)) {
    if (value !== null) {
      setStyleDeclaration(declarations, kebabCssProperty(property), value);
    }
  }
}

function stripAbsolutePositioningFromChild(
  html: string,
  child: ParsedElement,
  forceRootIntoFlow = false,
  renderedSize?: { width: number; height: number; box?: LayoutBoxModel },
): string {
  const currentStyle = attributeValue(child, "style");
  const declarations = parseStyleDeclarations(currentStyle ?? "");
  const joinPatch = joinFlowPatch(
    layoutNodeFromParsed(
      child,
      renderedSize
        ? {
            x: 0,
            y: 0,
            width: renderedSize.width,
            height: renderedSize.height,
          }
        : null,
      renderedSize?.box ?? null,
    ),
  );
  // Without a measurement an inset-sized child cannot keep its size in flow;
  // it stays absolute inside the frame rather than collapsing.
  if (joinPatch === null) return html;
  applyLayoutStylePatch(declarations, joinPatch);
  const isFrame =
    (
      attributeValue(child, "data-an-primitive") ||
      attributeValue(child, "data-agent-native-primitive")
    )?.toLowerCase() === "frame";
  if (isFrame || forceRootIntoFlow) {
    for (const [property, value] of [
      ["position", "relative !important"],
      ["left", "auto !important"],
      ["top", "auto !important"],
      ["right", "auto !important"],
      ["bottom", "auto !important"],
    ]) {
      setStyleDeclaration(declarations, property, value);
    }
  }
  let nextHtml =
    currentStyle || isFrame || forceRootIntoFlow
      ? replaceOrInsertAttribute(
          html,
          child,
          "style",
          serializeStyleDeclarations(declarations),
        )
      : html;

  const reparsed = parseHtmlElements(nextHtml);
  const childNodeId = attributeValue(child, "data-agent-native-node-id");
  const reparsedChild =
    (childNodeId
      ? reparsed.find(
          (element) =>
            attributeValue(element, "data-agent-native-node-id") ===
            childNodeId,
        )
      : undefined) ?? reparsed.find((element) => element.start === child.start);
  if (!reparsedChild) return nextHtml;
  const classes = classList(reparsedChild);
  const flowClasses = classes.filter((token) => {
    const variants = token.split(":");
    const utility = variants[variants.length - 1]?.replace(/^!/, "");
    return (
      utility !== "absolute" && utility !== "fixed" && utility !== "sticky"
    );
  });
  if (flowClasses.length === classes.length) return nextHtml;
  nextHtml = replaceOrInsertAttribute(
    nextHtml,
    reparsedChild,
    "class",
    flowClasses.join(" "),
  );
  return nextHtml;
}

function stripFlexItemStylingFromChild(
  html: string,
  child: ParsedElement,
): string {
  const currentStyle = attributeValue(child, "style");
  if (!currentStyle) return html;
  const declarations = parseStyleDeclarations(currentStyle);
  const hasFlexItemProp = declarations.declarations.some((decl) =>
    (FLEX_ITEM_STRIP_PROPS as readonly string[]).includes(
      cssPropertyKey(decl.prop),
    ),
  );
  if (!hasFlexItemProp) return html;
  return replaceOrInsertAttribute(
    html,
    child,
    "style",
    stripStyleProperties(currentStyle, [...FLEX_ITEM_STRIP_PROPS]),
  );
}

function rebaseMeasuredFlowChild(
  html: string,
  child: ParsedElement,
  left: number,
  top: number,
): string {
  const declarations = parseStyleDeclarations(attributeValue(child, "style"));
  const authored = declarations.declarations
    .filter((declaration) =>
      isMeasuredFlowStrippedProp(cssPropertyKey(declaration.prop)),
    )
    .map(
      (declaration) =>
        `${declaration.prop}: ${styleDeclarationValue(declaration)}`,
    );
  removeStyleDeclarations(declarations, MEASURED_FLOW_REBASE_STRIP_PROPS);
  setStyleDeclaration(declarations, "position", "absolute");
  setStyleDeclaration(declarations, "left", formatMeasuredPixel(left));
  setStyleDeclaration(declarations, "top", formatMeasuredPixel(top));
  return patchElementAttributes(html, [
    {
      element: child,
      attributes: {
        style: serializeStyleDeclarations(declarations),
        [MEASURED_FLOW_STYLE_ATTR]:
          authored.length > 0 ? authored.join("; ") : null,
      },
    },
  ]);
}

function releaseMeasuredFlowChild(html: string, child: ParsedElement): string {
  if (parseStyle(attributeValue(child, "style")).position !== "absolute") {
    return html;
  }
  const declarations = parseStyleDeclarations(attributeValue(child, "style"));
  removeStyleDeclarations(declarations, ["position", "left", "top"]);
  // A family the user set again while grouped keeps their value: appending the
  // snapshot's shorthand after a newer longhand would silently override it.
  const keys = declarations.declarations.map((declaration) =>
    cssPropertyKey(declaration.prop),
  );
  const editedMargin = keys.some((key) => key.startsWith("margin"));
  const editedOffset = keys.some(
    (key) => isMeasuredFlowStrippedProp(key) && !key.startsWith("margin"),
  );
  const saved = parseStyleDeclarations(
    attributeValue(child, MEASURED_FLOW_STYLE_ATTR),
  ).declarations;
  for (const declaration of saved) {
    const isMargin = cssPropertyKey(declaration.prop).startsWith("margin");
    if (isMargin ? editedMargin : editedOffset) continue;
    setStyleDeclaration(
      declarations,
      declaration.prop,
      styleDeclarationValue(declaration),
    );
  }
  return patchElementAttributes(html, [
    {
      element: child,
      attributes: {
        style: serializeStyleDeclarations(declarations),
        [MEASURED_FLOW_STYLE_ATTR]: null,
      },
    },
  ]);
}

function isMeasuredFlowStrippedProp(key: string): boolean {
  return (MEASURED_FLOW_REBASE_STRIP_PROPS as readonly string[]).includes(key);
}

function nextSequentialWrapperName(
  nodes: CodeLayerNode[],
  baseName: string,
): string {
  const namePattern = new RegExp(`^${baseName}(?: (\\d+))?$`);
  let highestNumbered = 0;
  let hasBareName = false;
  for (const node of nodes) {
    const match = namePattern.exec(node.layerName.trim());
    if (!match) continue;
    if (match[1]) {
      highestNumbered = Math.max(highestNumbered, Number(match[1]));
    } else {
      hasBareName = true;
    }
  }
  if (!hasBareName && highestNumbered === 0) return baseName;
  return `${baseName} ${Math.max(highestNumbered, hasBareName ? 1 : 0) + 1}`;
}

function nextSequentialFrameName(nodes: CodeLayerNode[]): string {
  const used = new Set(
    nodes
      .filter((node) => node.dataAttributes["data-an-primitive"] === "frame")
      .map((node) => node.layerName.trim()),
  );
  let index = 1;
  while (used.has(`Frame ${index}`)) index += 1;
  return `Frame ${index}`;
}

interface AbsoluteUnionBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface AbsoluteUnionGeometry extends AbsoluteUnionBounds {
  /**
   * Members anchored by right/bottom, %, calc() or utility classes. Their
   * authored offsets mean nothing inside the new wrapper, so they are pinned
   * at their measured box instead of rebased.
   */
  measuredMembers: Map<ParsedElement, AbsoluteUnionBounds>;
}

function computeAbsoluteUnionBounds(
  elements: ParsedElement[],
  sizeHints?: ReadonlyMap<ParsedElement, WrapNodeSizeHint>,
): AbsoluteUnionGeometry | null {
  let minLeft = Infinity;
  let minTop = Infinity;
  let maxRight = -Infinity;
  let maxBottom = -Infinity;
  const measuredMembers = new Map<ParsedElement, AbsoluteUnionBounds>();

  for (const element of elements) {
    const style = parseStyle(attributeValue(element, "style"));
    const hint = sizeHints?.get(element);
    if (style.position !== "absolute" && !hint?.outOfFlow) return null;
    const authoredLeft = parsePixelLength(style.left);
    const authoredTop = parsePixelLength(style.top);
    const width = parsePixelLength(style.width) ?? hint?.width ?? null;
    const height = parsePixelLength(style.height) ?? hint?.height ?? null;
    if (width === null || height === null) return null;
    let left = authoredLeft;
    let top = authoredTop;
    if (
      (left === null || top === null) &&
      hint &&
      Number.isFinite(hint.left) &&
      Number.isFinite(hint.top)
    ) {
      left = hint.left!;
      top = hint.top!;
      measuredMembers.set(element, {
        left,
        top,
        width: hint.width,
        height: hint.height,
      });
    }
    if (left === null || top === null) return null;
    minLeft = Math.min(minLeft, left);
    minTop = Math.min(minTop, top);
    maxRight = Math.max(maxRight, left + width);
    maxBottom = Math.max(maxBottom, top + height);
  }

  if (
    !Number.isFinite(minLeft) ||
    !Number.isFinite(minTop) ||
    !Number.isFinite(maxRight) ||
    !Number.isFinite(maxBottom)
  ) {
    return null;
  }

  return {
    ...wholePixelBounds(minLeft, minTop, maxRight, maxBottom),
    measuredMembers,
  };
}

function wholePixelBounds(
  minLeft: number,
  minTop: number,
  maxRight: number,
  maxBottom: number,
): AbsoluteUnionBounds {
  const left = Math.round(minLeft);
  const top = Math.round(minTop);
  return {
    left,
    top,
    width: Math.round(maxRight) - left,
    height: Math.round(maxBottom) - top,
  };
}

interface SelectionBackgroundRectangle {
  element: ParsedElement;
  node: CodeLayerNode;
  bounds: AbsoluteUnionBounds;
  padding: { top: number; right: number; bottom: number; left: number };
}

function findSelectionBackgroundRectangle(
  targetElements: ParsedElement[],
  nodeByElement: ReadonlyMap<ParsedElement, CodeLayerNode>,
  sizeHintsByElement: ReadonlyMap<ParsedElement, WrapNodeSizeHint>,
): SelectionBackgroundRectangle | null {
  if (targetElements.length < 2) return null;

  const background = targetElements[0]!;
  const backgroundNode = nodeByElement.get(background);
  if (
    !backgroundNode ||
    background.tag !== "div" ||
    attributeValue(background, "data-an-primitive") !== "rectangle" ||
    background.childIndexes.length > 0 ||
    backgroundNode.paintsOwnText ||
    backgroundNode.componentInstance ||
    Object.prototype.hasOwnProperty.call(
      backgroundNode.dataAttributes,
      "data-agent-native-component",
    ) ||
    Object.prototype.hasOwnProperty.call(
      backgroundNode.dataAttributes,
      "data-agent-native-component-id",
    ) ||
    Object.prototype.hasOwnProperty.call(
      backgroundNode.dataAttributes,
      "data-agent-native-component-ref",
    ) ||
    Object.prototype.hasOwnProperty.call(
      backgroundNode.dataAttributes,
      "data-agent-native-group-wrapper",
    ) ||
    Object.prototype.hasOwnProperty.call(
      backgroundNode.dataAttributes,
      "data-agent-native-group",
    )
  ) {
    return null;
  }
  const backgroundStyle = parseStyle(attributeValue(background, "style"));
  const fill =
    backgroundStyle["background-color"] ?? backgroundStyle.background;
  const parsedFill = fill ? parseCssColorExtended(fill) : null;
  if (!parsedFill || parsedFill.a <= 0) return null;
  if (backgroundStyle.transform && backgroundStyle.transform !== "none") {
    return null;
  }
  if (
    backgroundStyle.rotate &&
    backgroundStyle.rotate !== "none" &&
    backgroundStyle.rotate !== "0deg" &&
    backgroundStyle.rotate !== "0"
  ) {
    return null;
  }
  if (
    backgroundStyle.scale &&
    backgroundStyle.scale !== "none" &&
    backgroundStyle.scale !== "1"
  ) {
    return null;
  }

  const origin = {
    left: parsePixelLength(backgroundStyle.left),
    top: parsePixelLength(backgroundStyle.top),
  };
  const backgroundHint = sizeHintsByElement.get(background);
  const left = origin.left ?? backgroundHint?.left ?? null;
  const top = origin.top ?? backgroundHint?.top ?? null;
  const width =
    parsePixelLength(backgroundStyle.width) ?? backgroundHint?.width ?? null;
  const height =
    parsePixelLength(backgroundStyle.height) ?? backgroundHint?.height ?? null;
  if (
    backgroundStyle.position !== "absolute" ||
    left === null ||
    top === null ||
    width === null ||
    height === null ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }
  const bounds = { left, top, width, height };

  const childBounds = targetElements.slice(1).map((element) => {
    const style = parseStyle(attributeValue(element, "style"));
    const hint = sizeHintsByElement.get(element);
    const childLeft = parsePixelLength(style.left) ?? hint?.left ?? null;
    const childTop = parsePixelLength(style.top) ?? hint?.top ?? null;
    const childWidth = parsePixelLength(style.width) ?? hint?.width ?? null;
    const childHeight = parsePixelLength(style.height) ?? hint?.height ?? null;
    return childLeft === null ||
      childTop === null ||
      childWidth === null ||
      childHeight === null ||
      childWidth <= 0 ||
      childHeight <= 0
      ? null
      : {
          left: childLeft,
          top: childTop,
          width: childWidth,
          height: childHeight,
        };
  });
  if (
    childBounds.some(
      (child) =>
        child === null ||
        child.left < bounds.left ||
        child.top < bounds.top ||
        child.left + child.width > bounds.left + bounds.width ||
        child.top + child.height > bounds.top + bounds.height,
    )
  ) {
    return null;
  }

  const minLeft = Math.min(...childBounds.map((child) => child!.left));
  const minTop = Math.min(...childBounds.map((child) => child!.top));
  const maxRight = Math.max(
    ...childBounds.map((child) => child!.left + child!.width),
  );
  const maxBottom = Math.max(
    ...childBounds.map((child) => child!.top + child!.height),
  );
  return {
    element: background,
    node: backgroundNode,
    bounds,
    padding: {
      left: minLeft - bounds.left,
      top: minTop - bounds.top,
      right: bounds.left + bounds.width - maxRight,
      bottom: bounds.top + bounds.height - maxBottom,
    },
  };
}

function promoteSelectionBackgroundRectangle(
  html: string,
  promotion: SelectionBackgroundRectangle,
  targetElements: ParsedElement[],
  wrapperNodeId: string,
  wrapperLayerName: string,
): string {
  const backgroundMarkup = html.slice(
    promotion.element.start,
    promotion.element.end,
  );
  const backgroundRoot = parseHtmlElements(backgroundMarkup).find(
    (element) => element.parentIndex === undefined,
  );
  if (!backgroundRoot) return html;

  const centered =
    Math.abs(promotion.padding.left - promotion.padding.right) <= 8 &&
    Math.abs(promotion.padding.top - promotion.padding.bottom) <= 8;
  let style = attributeValue(backgroundRoot, "style") ?? "";
  for (const [property, value] of [
    ["display", "flex"],
    ["flex-direction", centered ? "row" : "column"],
    ["gap", "10px"],
    ["align-items", centered ? "center" : "flex-start"],
    ["justify-content", centered ? "center" : "flex-start"],
    ["box-sizing", "border-box"],
    [
      "padding",
      `${formatMeasuredPixel(promotion.padding.top)} ${formatMeasuredPixel(promotion.padding.right)} ${formatMeasuredPixel(promotion.padding.bottom)} ${formatMeasuredPixel(promotion.padding.left)}`,
    ],
  ] as const) {
    style = setStyleValue(style, property, value);
  }

  let promoted = patchElementAttributes(backgroundMarkup, [
    {
      element: backgroundRoot,
      attributes: {
        "data-agent-native-node-id": wrapperNodeId,
        "data-agent-native-layer-name": wrapperLayerName,
        "data-an-primitive": "frame",
        "data-agent-native-group-wrapper": "true",
        "data-agent-native-preserve-styles": "true",
        style,
      },
    },
  ]);

  const promotedRoot = parseHtmlElements(promoted).find(
    (element) => element.parentIndex === undefined,
  );
  if (!promotedRoot) return html;
  const childFragments = targetElements.slice(1).map((element) => {
    const fragment = html.slice(element.start, element.end);
    const root = parseHtmlElements(fragment).find(
      (candidate) => candidate.parentIndex === undefined,
    );
    return root ? stripAbsolutePositioningFromChild(fragment, root) : fragment;
  });
  const children = childFragments.join("");
  if (promotedRoot.selfClosing) {
    const opening = promoted.slice(promotedRoot.start, promotedRoot.openEnd);
    promoted = `${opening.replace(/\/>\s*$/, ">")}${children}</${promotedRoot.tag}>`;
  } else {
    promoted = `${promoted.slice(0, promotedRoot.contentStart)}${children}${promoted.slice(promotedRoot.contentEnd)}`;
  }

  const topmostStart = targetElements[targetElements.length - 1]!.start;
  let removedBefore = 0;
  let result = html;
  for (const element of [...targetElements].sort(
    (left, right) => right.start - left.start,
  )) {
    result = `${result.slice(0, element.start)}${result.slice(element.end)}`;
    if (element.start < topmostStart)
      removedBefore += element.end - element.start;
  }
  const insertAt = topmostStart - removedBefore;
  return `${result.slice(0, insertAt)}${promoted}${result.slice(insertAt)}`;
}

function computeMeasuredFlowBounds(
  elements: ParsedElement[],
  sizeHints?: ReadonlyMap<ParsedElement, WrapNodeSizeHint>,
): AbsoluteUnionBounds | null {
  let minLeft = Infinity;
  let minTop = Infinity;
  let maxRight = -Infinity;
  let maxBottom = -Infinity;

  for (const element of elements) {
    if (isOutOfFlowElement(element)) return null;
    const hint = sizeHints?.get(element);
    if (
      !hint ||
      hint.outOfFlow ||
      !Number.isFinite(hint.left) ||
      !Number.isFinite(hint.top) ||
      !Number.isFinite(hint.width) ||
      !Number.isFinite(hint.height) ||
      hint.width < 0 ||
      hint.height < 0
    ) {
      return null;
    }
    minLeft = Math.min(minLeft, hint.left!);
    minTop = Math.min(minTop, hint.top!);
    maxRight = Math.max(maxRight, hint.left! + hint.width);
    maxBottom = Math.max(maxBottom, hint.top! + hint.height);
  }

  if (
    !Number.isFinite(minLeft) ||
    !Number.isFinite(minTop) ||
    !Number.isFinite(maxRight) ||
    !Number.isFinite(maxBottom)
  ) {
    return null;
  }

  return wholePixelBounds(minLeft, minTop, maxRight, maxBottom);
}

function computeAbsoluteUnionOrigin(
  elements: ParsedElement[],
): { left: number; top: number } | null {
  let minLeft = Infinity;
  let minTop = Infinity;
  for (const element of elements) {
    const style = parseStyle(attributeValue(element, "style"));
    if (style.position !== "absolute") return null;
    const left = parsePixelLength(style.left);
    const top = parsePixelLength(style.top);
    if (left === null || top === null) return null;
    minLeft = Math.min(minLeft, left);
    minTop = Math.min(minTop, top);
  }
  if (!Number.isFinite(minLeft) || !Number.isFinite(minTop)) return null;
  return { left: Math.round(minLeft), top: Math.round(minTop) };
}

function applyWrapNodes(
  html: string,
  build: ProjectionBuild,
  intent: WrapNodesEditIntent,
):
  | { content: string; capability: EditCapability; wrapperNodeId: string }
  | PatchResultStatus {
  const { autoLayout = false } = intent;
  const wrapperIsFrame = autoLayout || intent.wrapperKind === "frame";
  const targetIds = Array.from(new Set(intent.targetIds));
  if (targetIds.length === 0) return "unsupported";

  const targetElements: ParsedElement[] = [];
  const nodeByElement = new Map<ParsedElement, CodeLayerNode>();
  const sizeHintsByElement = new Map<ParsedElement, WrapNodeSizeHint>();
  const authoredNodeIdCounts = new Map<string, number>();
  for (const node of build.projection.nodes) {
    const authoredNodeId = node.dataAttributes["data-agent-native-node-id"];
    if (authoredNodeId) {
      authoredNodeIdCounts.set(
        authoredNodeId,
        (authoredNodeIdCounts.get(authoredNodeId) ?? 0) + 1,
      );
    }
  }
  for (const id of targetIds) {
    const node =
      build.projection.nodes.find((candidate) => candidate.id === id) ??
      build.projection.nodes.find(
        (candidate) =>
          candidate.dataAttributes["data-agent-native-node-id"] === id &&
          authoredNodeIdCounts.get(id) === 1,
      );
    if (!node) return "conflict";
    const el = build.elementByNodeId.get(node.id);
    if (!el) return "conflict";
    targetElements.push(el);
    nodeByElement.set(el, node);
    const authoredNodeId = node.dataAttributes["data-agent-native-node-id"];
    const hint =
      intent.sizeHints?.[node.id] ??
      (authoredNodeId && authoredNodeIdCounts.get(authoredNodeId) === 1
        ? intent.sizeHints?.[authoredNodeId]
        : undefined);
    if (hint) sizeHintsByElement.set(el, hint);
  }

  const parentIndexes = new Set(targetElements.map((el) => el.parentIndex));
  if (parentIndexes.size !== 1) return "unsupported";

  targetElements.sort((a, b) => a.start - b.start);

  const backgroundPromotion = autoLayout
    ? findSelectionBackgroundRectangle(
        targetElements,
        nodeByElement,
        sizeHintsByElement,
      )
    : null;
  if (backgroundPromotion) {
    const usedIds = new Set(
      build.projection.nodes.flatMap((node) => {
        const id = node.dataAttributes["data-agent-native-node-id"];
        return id ? [id] : [];
      }),
    );
    const authoredNodeId =
      backgroundPromotion.node.dataAttributes["data-agent-native-node-id"];
    const wrapperNodeId =
      authoredNodeId && authoredNodeIdCounts.get(authoredNodeId) === 1
        ? authoredNodeId
        : freshNodeId(usedIds, `promote:${backgroundPromotion.element.start}`);
    const wrapperLayerName = nextSequentialFrameName(
      build.projection.nodes.filter(
        (node) => node.id !== backgroundPromotion.node.id,
      ),
    );
    const content = promoteSelectionBackgroundRectangle(
      html,
      backgroundPromotion,
      targetElements,
      wrapperNodeId,
      wrapperLayerName,
    );
    if (content !== html) {
      return {
        content,
        capability: {
          kind: "structure",
          operations: ["moveNode"],
          confidence: 0.92,
        },
        wrapperNodeId,
      };
    }
  }

  const usedIds = new Set(
    build.projection.nodes.flatMap((n) => {
      const id = n.dataAttributes["data-agent-native-node-id"];
      return id ? [id] : [];
    }),
  );

  const wrapperNodeId = freshNodeId(
    usedIds,
    `wrap:${targetElements.map((el) => el.start).join(":")}`,
  );

  const wrapperLayerName = nextSequentialWrapperName(
    build.projection.nodes,
    wrapperIsFrame ? "Frame" : "Group",
  );

  const targetGeometry = computeAbsoluteUnionBounds(
    targetElements,
    sizeHintsByElement,
  );
  if (
    !targetGeometry &&
    targetElements.some((element) => sizeHintsByElement.get(element)?.outOfFlow)
  ) {
    return "unsupported";
  }
  const measuredFlowGeometry =
    !autoLayout && !targetGeometry
      ? computeMeasuredFlowBounds(targetElements, sizeHintsByElement)
      : null;

  const fragments = targetElements.map((el) => {
    let frag = html.slice(el.start, el.end);
    if (autoLayout) {
      const fragElements = parseHtmlElements(frag);
      const root = fragElements.find((fe) => fe.parentIndex === undefined);
      if (root) {
        frag = stripAbsolutePositioningFromChild(
          frag,
          root,
          false,
          sizeHintsByElement.get(el),
        );
      }
    } else if (targetGeometry) {
      const fragElements = parseHtmlElements(frag);
      const root = fragElements.find((fe) => fe.parentIndex === undefined);
      const measured = targetGeometry.measuredMembers.get(el);
      if (root && measured) {
        frag = pinMeasuredAbsoluteChild(frag, root, {
          ...measured,
          left: measured.left - targetGeometry.left,
          top: measured.top - targetGeometry.top,
        });
      } else if (root) {
        frag = rebaseChildOffset(
          frag,
          root,
          -targetGeometry.left,
          -targetGeometry.top,
        );
      }
    } else if (measuredFlowGeometry) {
      const hint = sizeHintsByElement.get(el);
      const fragElements = parseHtmlElements(frag);
      const root = fragElements.find((fe) => fe.parentIndex === undefined);
      if (hint && root) {
        frag = rebaseMeasuredFlowChild(
          frag,
          root,
          hint.left! - measuredFlowGeometry.left,
          hint.top! - measuredFlowGeometry.top,
        );
      }
    }
    return frag;
  });

  const autoLayoutStyle =
    "display: flex; flex-direction: column; align-items: flex-start; gap: 8px";
  const autoLayoutOrigin = autoLayout
    ? (targetGeometry ?? computeAbsoluteUnionOrigin(targetElements))
    : null;
  const wrapperStyle = autoLayout
    ? autoLayoutOrigin
      ? `position: absolute; left: ${autoLayoutOrigin.left}px; top: ${autoLayoutOrigin.top}px; ${autoLayoutStyle}`
      : autoLayoutStyle
    : targetGeometry
      ? `position: absolute; left: ${targetGeometry.left}px; top: ${targetGeometry.top}px; width: ${targetGeometry.width}px; height: ${targetGeometry.height}px;`
      : measuredFlowGeometry
        ? `position: relative; width: ${formatMeasuredPixel(measuredFlowGeometry.width)}; height: ${formatMeasuredPixel(measuredFlowGeometry.height)};`
        : null;
  const wrapperStyleAttr = wrapperStyle ? ` style="${wrapperStyle}"` : "";
  const wrapperKindAttr = wrapperIsFrame
    ? ' data-an-primitive="frame"'
    : ' data-agent-native-group="true"';
  const hasMeasuredGroupRuntime = Boolean(
    measuredFlowGeometry && !wrapperIsFrame,
  );
  const measuredFlowAttr = hasMeasuredGroupRuntime
    ? ` ${MEASURED_FLOW_GROUP_ATTR}="true"`
    : "";
  const measuredFlowOriginAttr = measuredFlowGeometry
    ? ` data-agent-native-group-origin-left="${formatMeasuredPixel(measuredFlowGeometry!.left)}" data-agent-native-group-origin-top="${formatMeasuredPixel(measuredFlowGeometry!.top)}"`
    : "";
  const wrapperOpen = `<div data-agent-native-node-id="${escapeHtmlAttribute(wrapperNodeId)}" data-agent-native-layer-name="${escapeHtmlAttribute(wrapperLayerName)}" data-agent-native-group-wrapper="true" data-agent-native-preserve-styles="true"${wrapperKindAttr}${measuredFlowAttr}${measuredFlowOriginAttr}${wrapperStyleAttr}>`;
  const wrapperClose = `</div>`;
  const wrapperContent = `${wrapperOpen}${fragments.join("")}${wrapperClose}`;

  const sorted = [...targetElements].sort((a, b) => b.start - a.start);
  const lastTargetStart = targetElements[targetElements.length - 1]!.start;

  let result = html;
  for (const el of sorted) {
    result = `${result.slice(0, el.start)}${result.slice(el.end)}`;
  }

  let bytesRemovedBefore = 0;
  for (const el of targetElements) {
    if (el.start < lastTargetStart) {
      bytesRemovedBefore += el.end - el.start;
    }
  }
  const insertAt = lastTargetStart - bytesRemovedBefore;

  result = `${result.slice(0, insertAt)}${wrapperContent}${result.slice(insertAt)}`;

  return {
    content: result,
    capability: {
      kind: "structure",
      operations: ["moveNode"],
      confidence: 0.82,
    },
    wrapperNodeId,
  };
}

interface BooleanOperandGeometry {
  element: ParsedElement;
  sourceNode: CodeLayerNode;
  kind: "rectangle" | "ellipse";
  left: number;
  top: number;
  width: number;
  height: number;
  radiusX: number;
  radiusY: number;
  radiusCss: string;
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;
}

type BooleanSubtractEditResult =
  | {
      content: string;
      capability: EditCapability;
      wrapperNodeId: string;
    }
  | { status: "unsupported" | "conflict"; message: string };

function booleanShapeRadius(
  value: string | undefined,
  width: number,
  height: number,
): { x: number; y: number } | null {
  if (!value || value === "0" || value === "0px") return { x: 0, y: 0 };
  const radii = value.trim().split("/");
  if (radii.length > 2) return null;
  const [horizontal, vertical] = radii.map((part) => {
    const parts = part.trim().split(/\s+/);
    return parts.length === 1 ? parts[0] : undefined;
  });
  if (!horizontal || (value.includes("/") && !vertical)) return null;
  const resolve = (part: string, dimension: number) => {
    if (part.endsWith("%")) {
      const percentage = Number(part.slice(0, -1));
      return Number.isFinite(percentage) && percentage >= 0
        ? (dimension * percentage) / 100
        : null;
    }
    return parsePixelLength(part);
  };
  const x = resolve(horizontal, width);
  const y = resolve(vertical ?? horizontal, height);
  if (x === null || y === null || x < 0 || y < 0) return null;
  return { x: Math.min(x, width / 2), y: Math.min(y, height / 2) };
}

function borderPaint(style: Record<string, string>): {
  color: string;
  width: number;
} | null {
  const shorthand = style.border?.trim();
  if (shorthand && shorthand !== "none") {
    const match = /^([\d.]+)px\s+solid\s+(.+)$/i.exec(shorthand);
    if (!match) return null;
    const width = Number(match[1]);
    const color = match[2]!.trim();
    if (!Number.isFinite(width) || width < 0 || !parseCssColorExtended(color)) {
      return null;
    }
    return { color, width };
  }
  const widthValue = style["border-width"] ?? "0px";
  const borderStyle = style["border-style"] ?? "none";
  if (borderStyle === "none" || widthValue === "0" || widthValue === "0px") {
    return { color: "none", width: 0 };
  }
  const width = parsePixelLength(widthValue);
  const color = style["border-color"];
  if (
    width === null ||
    width < 0 ||
    borderStyle !== "solid" ||
    !color ||
    !parseCssColorExtended(color)
  ) {
    return null;
  }
  return { color, width };
}

function booleanOperandGeometry(
  html: string,
  build: ProjectionBuild,
  targetIds: readonly string[],
):
  | { operands: BooleanOperandGeometry[]; parentIndex: number }
  | { status: "unsupported" | "conflict"; message: string } {
  const uniqueIds = Array.from(new Set(targetIds));
  if (uniqueIds.length < 2) {
    return {
      status: "unsupported",
      message: "Subtract needs at least two selected shapes.",
    };
  }

  const operands: BooleanOperandGeometry[] = [];
  for (const id of uniqueIds) {
    const sourceNode = build.projection.nodes.find(
      (node) =>
        node.dataAttributes["data-agent-native-node-id"] === id ||
        node.id === id,
    );
    const element = sourceNode && build.elementByNodeId.get(sourceNode.id);
    if (!sourceNode || !element) {
      return {
        status: "conflict",
        message: "A selected shape could not be resolved in the source.",
      };
    }
    const primitiveKind = sourceNode.dataAttributes["data-an-primitive"];
    const shapeKind =
      primitiveKind === "ellipse" ||
      primitiveKind === "circle" ||
      primitiveKind === "oval"
        ? "ellipse"
        : primitiveKind === "rectangle" || primitiveKind === "rect"
          ? "rectangle"
          : null;
    const style = parseStyle(attributeValue(element, "style"));
    const fill = style["background-color"] ?? style.background;
    const left = parsePixelLength(style.left);
    const top = parsePixelLength(style.top);
    const width = parsePixelLength(style.width);
    const height = parsePixelLength(style.height);
    const radius = booleanShapeRadius(
      style["border-radius"],
      width ?? 0,
      height ?? 0,
    );
    const border = borderPaint(style);
    const opacity = style.opacity === undefined ? 1 : Number(style.opacity);
    const allowedProperties = new Set([
      "position",
      "left",
      "top",
      "width",
      "height",
      "background",
      "background-color",
      "border",
      "border-width",
      "border-style",
      "border-color",
      "border-radius",
      "background-image",
      "opacity",
      "transform",
    ]);
    const unsupportedStyle = Object.keys(style).some(
      (property) =>
        !allowedProperties.has(property) ||
        (property === "transform" && style[property] !== "none"),
    );
    if (
      !shapeKind ||
      element.tag !== "div" ||
      element.childIndexes.length > 0 ||
      html.slice(element.contentStart, element.contentEnd).trim() ||
      sourceNode.classes.length > 0 ||
      Boolean(attributeValue(element, "id")) ||
      style.position !== "absolute" ||
      left === null ||
      top === null ||
      width === null ||
      height === null ||
      width <= 0 ||
      height <= 0 ||
      !fill ||
      !parseCssColorExtended(fill) ||
      (style["background-image"] && style["background-image"] !== "none") ||
      unsupportedStyle ||
      !radius ||
      !border ||
      !Number.isFinite(opacity) ||
      opacity < 0 ||
      opacity > 1 ||
      (style["z-index"] !== undefined && style["z-index"] !== "auto")
    ) {
      return {
        status: "unsupported",
        message:
          "Subtract supports positioned rectangle and ellipse layers with a solid fill and no children.",
      };
    }

    if (
      element.attributes.some(
        (attribute) =>
          attribute.lowerName.startsWith("on") ||
          ["class", "id"].includes(attribute.lowerName) ||
          (!attribute.lowerName.startsWith("data-") &&
            !attribute.lowerName.startsWith("aria-") &&
            attribute.lowerName !== "style" &&
            attribute.lowerName !== "title" &&
            attribute.lowerName !== "role"),
      )
    ) {
      return {
        status: "unsupported",
        message:
          "Subtract cannot preserve custom markup on these shape layers.",
      };
    }

    operands.push({
      element,
      sourceNode,
      kind: shapeKind,
      left,
      top,
      width,
      height,
      radiusX: shapeKind === "ellipse" ? width / 2 : radius.x,
      radiusY: shapeKind === "ellipse" ? height / 2 : radius.y,
      radiusCss: style["border-radius"] ?? "0px",
      fill,
      stroke: border.color,
      strokeWidth: border.width,
      opacity,
    });
  }

  const parentIndexes = new Set(
    operands.map(({ element }) => element.parentIndex),
  );
  if (
    parentIndexes.size !== 1 ||
    operands.some(({ element }) => element.parentIndex === undefined)
  ) {
    return {
      status: "unsupported",
      message: "Subtract requires shapes with the same parent.",
    };
  }
  operands.sort((a, b) => a.element.start - b.element.start);
  const parentIndex = operands[0]!.element.parentIndex!;
  const parentElement = build.elements[parentIndex];
  if (!parentElement) {
    return {
      status: "conflict",
      message: "The selected shapes no longer share a source parent.",
    };
  }
  const siblingIndexes = parentElement.childIndexes;
  const firstSiblingIndex = siblingIndexes.indexOf(operands[0]!.element.index);
  if (
    firstSiblingIndex < 0 ||
    operands.some(
      ({ element }, offset) =>
        siblingIndexes[firstSiblingIndex + offset] !== element.index,
    )
  ) {
    return {
      status: "unsupported",
      message: "Subtract requires consecutive sibling shape layers.",
    };
  }
  return { operands, parentIndex };
}

function applyBooleanSubtract(
  html: string,
  build: ProjectionBuild,
  intent: BooleanSubtractEditIntent,
): BooleanSubtractEditResult {
  const validation = booleanOperandGeometry(html, build, intent.targetIds);
  if ("status" in validation) return validation;
  const { operands } = validation;
  const minLeft = Math.min(...operands.map((operand) => operand.left));
  const minTop = Math.min(...operands.map((operand) => operand.top));
  const maxRight = Math.max(
    ...operands.map((operand) => operand.left + operand.width),
  );
  const maxBottom = Math.max(
    ...operands.map((operand) => operand.top + operand.height),
  );
  const width = maxRight - minLeft;
  const height = maxBottom - minTop;
  const usedIds = new Set<string>();
  for (const node of build.projection.nodes) {
    for (const id of [
      node.dataAttributes["data-agent-native-node-id"],
      typeof node.attributes.id === "string" ? node.attributes.id : undefined,
    ]) {
      if (id) usedIds.add(id);
    }
  }
  const wrapperNodeId = freshNodeId(
    usedIds,
    `boolean-subtract:${operands.map((operand) => operand.element.start).join(":")}`,
  );
  const geometryIds = operands.map((operand) =>
    freshNodeId(usedIds, `boolean-geometry:${operand.sourceNode.id}`),
  );
  const maskId = freshNodeId(usedIds, `boolean-mask:${wrapperNodeId}`);
  const operandFragments = operands.map((operand, index) => {
    const nodeId =
      operand.sourceNode.dataAttributes["data-agent-native-node-id"] ??
      operand.sourceNode.id;
    const name =
      resolveLayerNameAttribute((attribute) =>
        attributeValue(operand.element, attribute),
      )?.value ?? operand.sourceNode.layerName;
    const localLeft = operand.left - minLeft;
    const localTop = operand.top - minTop;
    const strokeInset = operand.strokeWidth / 2;
    const rectWidth = Math.max(0, operand.width - operand.strokeWidth);
    const rectHeight = Math.max(0, operand.height - operand.strokeWidth);
    const radiusX =
      operand.kind === "ellipse"
        ? rectWidth / 2
        : Math.max(0, operand.radiusX - strokeInset);
    const radiusY =
      operand.kind === "ellipse"
        ? rectHeight / 2
        : Math.max(0, operand.radiusY - strokeInset);
    const resultRadiusStyle =
      index === 0
        ? `rx:var(--boolean-result-radius-x,${radiusX}px);ry:var(--boolean-result-radius-y,${radiusY}px);`
        : "";
    const attributes = operand.element.attributes
      .filter((attribute) => {
        const name = attribute.lowerName;
        return (
          name.startsWith("data-") ||
          name.startsWith("aria-") ||
          name === "title" ||
          name === "role"
        );
      })
      .map((attribute) =>
        attribute.value === true
          ? ` ${attribute.name}`
          : ` ${attribute.name}="${escapeHtmlAttribute(String(attribute.value))}"`,
      )
      .filter(
        (attribute) =>
          !/^ data-agent-native-(?:node-id|layer-name)(?:=|$)/i.test(
            attribute,
          ) &&
          !/^ data-an-primitive(?:=|$)/i.test(attribute) &&
          !/^ data-an-boolean-(?:operand|shape)(?:=|$)/i.test(attribute),
      )
      .join("");
    const operandTag = index === 0 ? "base" : "subtract";
    return `<svg id="${escapeHtmlAttribute(geometryIds[index]!)}" data-agent-native-node-id="${escapeHtmlAttribute(nodeId)}" data-agent-native-layer-name="${escapeHtmlAttribute(name)}" data-an-primitive="boolean-operand" data-an-boolean-shape="${operand.kind}" data-an-boolean-operand="${operandTag}"${attributes} x="${localLeft}" y="${localTop}" width="${operand.width}" height="${operand.height}" viewBox="0 0 ${operand.width} ${operand.height}" preserveAspectRatio="none" style="position:absolute;left:${localLeft}px;top:${localTop}px;width:${operand.width}px;height:${operand.height}px;border-radius:${escapeHtmlAttribute(operand.radiusCss)};--operand-fill:${escapeHtmlAttribute(operand.fill)};--operand-fill-opacity:1;--operand-opacity:${operand.opacity};--operand-stroke:${escapeHtmlAttribute(operand.stroke)};--operand-stroke-width:${operand.strokeWidth};--operand-stroke-opacity:1"><rect x="${strokeInset}" y="${strokeInset}" width="${rectWidth}" height="${rectHeight}" rx="${radiusX}" ry="${radiusY}" style="${resultRadiusStyle}fill:var(--boolean-mask-fill,var(--operand-fill));fill-opacity:var(--boolean-mask-fill-opacity,var(--operand-fill-opacity));opacity:var(--boolean-mask-opacity,var(--operand-opacity));stroke:var(--boolean-mask-stroke,var(--operand-stroke));stroke-width:var(--boolean-mask-stroke-width,var(--operand-stroke-width));stroke-opacity:var(--boolean-mask-stroke-opacity,var(--operand-stroke-opacity))"/></svg>`;
  });
  const cutterUses = geometryIds
    .slice(1)
    .map(
      (geometryId) =>
        `<use href="#${escapeHtmlAttribute(geometryId)}" data-an-boolean-cutter="true" style="--boolean-mask-fill:black;--boolean-mask-fill-opacity:1;--boolean-mask-opacity:1;--boolean-mask-stroke:none;--boolean-mask-stroke-width:0;--boolean-mask-stroke-opacity:1;fill:black;fill-opacity:1;opacity:1;stroke:none;stroke-width:0"/>`,
    )
    .join("");
  const cutterStrokeUses = geometryIds
    .slice(1)
    .map(
      (geometryId, cutterOffset) =>
        `<use href="#${escapeHtmlAttribute(geometryId)}" data-an-boolean-cutter-stroke="true" mask="url(#${escapeHtmlAttribute(maskId)})" style="--boolean-mask-fill:none;--boolean-mask-fill-opacity:0;--boolean-mask-opacity:1;--boolean-mask-stroke:${escapeHtmlAttribute(operands[0]!.stroke)};--boolean-mask-stroke-width:${operands[0]!.strokeWidth}px;--boolean-mask-stroke-opacity:1;fill:none;fill-opacity:0;opacity:1;stroke:var(--boolean-mask-stroke);stroke-width:calc(var(--boolean-mask-stroke-width) * 2);stroke-opacity:var(--boolean-mask-stroke-opacity)"/>`,
    )
    .join("");
  const baseRadius = `--boolean-result-radius-x:${operands[0]!.radiusX}px;--boolean-result-radius-y:${operands[0]!.radiusY}px`;
  const resultUseStyle = `--boolean-mask-opacity:1;--boolean-mask-fill:${escapeHtmlAttribute(operands[0]!.fill)};--boolean-mask-fill-opacity:1;--boolean-mask-stroke:${escapeHtmlAttribute(operands[0]!.stroke)};--boolean-mask-stroke-width:${operands[0]!.strokeWidth}px;--boolean-mask-stroke-opacity:1;${baseRadius};fill:var(--boolean-mask-fill);fill-opacity:var(--boolean-mask-fill-opacity);opacity:1;stroke:var(--boolean-mask-stroke);stroke-width:calc(var(--boolean-mask-stroke-width) * 2);stroke-opacity:var(--boolean-mask-stroke-opacity)`;
  const whiteMaskUseStyle = `--boolean-mask-fill:white;--boolean-mask-fill-opacity:1;--boolean-mask-opacity:1;--boolean-mask-stroke:none;--boolean-mask-stroke-width:0;--boolean-mask-stroke-opacity:1;${baseRadius};fill:white;fill-opacity:1;opacity:1;stroke:none;stroke-width:0`;
  const rootStyle = `position:absolute;left:${minLeft}px;top:${minTop}px;width:${width}px;height:${height}px;overflow:visible;opacity:${operands[0]!.opacity};--boolean-mask-opacity:1;--boolean-mask-fill:${escapeHtmlAttribute(operands[0]!.fill)};--boolean-mask-fill-opacity:1;--boolean-mask-stroke:${escapeHtmlAttribute(operands[0]!.stroke)};--boolean-mask-stroke-width:${operands[0]!.strokeWidth}px;--boolean-mask-stroke-opacity:1`;
  const wrapper = `<svg data-agent-native-node-id="${escapeHtmlAttribute(wrapperNodeId)}" data-agent-native-layer-name="Subtract" data-an-primitive="boolean" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" style="${rootStyle}"><defs><mask id="${escapeHtmlAttribute(maskId)}" maskUnits="objectBoundingBox" maskContentUnits="userSpaceOnUse" x="-10%" y="-10%" width="120%" height="120%"><use href="#${escapeHtmlAttribute(geometryIds[0]!)}" style="${whiteMaskUseStyle}"/>${cutterUses}</mask>${operandFragments.join("")}</defs><use data-an-boolean-result="true" href="#${escapeHtmlAttribute(geometryIds[0]!)}" mask="url(#${escapeHtmlAttribute(maskId)})" style="${resultUseStyle}"/>${cutterStrokeUses}</svg>`;

  const targets = operands.map((operand) => operand.element);
  const insertAt = targets[0]!.start;
  let result = html;
  for (const target of [...targets].sort((a, b) => b.start - a.start)) {
    result = `${result.slice(0, target.start)}${result.slice(target.end)}`;
  }
  result = `${result.slice(0, insertAt)}${wrapper}${result.slice(insertAt)}`;
  return {
    content: result,
    capability: {
      kind: "structure",
      operations: ["moveNode"],
      confidence: 0.9,
    },
    wrapperNodeId,
  };
}

function parsePixelLength(value: string | undefined): number | null {
  if (!value) return null;
  const match = /^(-?[\d.]+)px$|^([-+]?0*\.?0+)$/.exec(value.trim());
  if (!match) return null;
  const parsed = Number(match[1] ?? match[2]);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatMeasuredPixel(value: number): string {
  return `${Math.round(value)}px`;
}

function pinMeasuredAbsoluteChild(
  html: string,
  child: ParsedElement,
  box: AbsoluteUnionBounds,
): string {
  const declarations = parseStyleDeclarations(attributeValue(child, "style"));
  const authored = parseStyle(attributeValue(child, "style"));
  removeStyleDeclarations(declarations, ["inset"]);
  setStyleDeclaration(declarations, "position", "absolute");
  setStyleDeclaration(declarations, "margin", "0");
  setStyleDeclaration(declarations, "left", formatMeasuredPixel(box.left));
  setStyleDeclaration(declarations, "top", formatMeasuredPixel(box.top));
  setStyleDeclaration(declarations, "right", "auto");
  setStyleDeclaration(declarations, "bottom", "auto");
  if (parsePixelLength(authored.width) === null) {
    setStyleDeclaration(declarations, "width", formatMeasuredPixel(box.width));
  }
  if (parsePixelLength(authored.height) === null) {
    setStyleDeclaration(
      declarations,
      "height",
      formatMeasuredPixel(box.height),
    );
  }
  return replaceOrInsertAttribute(
    html,
    child,
    "style",
    serializeStyleDeclarations(declarations),
  );
}

function rebaseChildOffset(
  html: string,
  child: ParsedElement,
  deltaLeftPx: number,
  deltaTopPx: number,
): string {
  const currentStyle = attributeValue(child, "style");
  const style = parseStyle(currentStyle);
  if (style.position !== "absolute") return html;

  let nextStyle = currentStyle ?? "";
  const currentLeft = parsePixelLength(style.left);
  if (currentLeft !== null && deltaLeftPx !== 0) {
    nextStyle = setStyleValue(
      nextStyle,
      "left",
      `${Math.round(currentLeft + deltaLeftPx)}px`,
    );
  }
  const currentTop = parsePixelLength(style.top);
  if (currentTop !== null && deltaTopPx !== 0) {
    nextStyle = setStyleValue(
      nextStyle,
      "top",
      `${Math.round(currentTop + deltaTopPx)}px`,
    );
  }
  if (nextStyle === (currentStyle ?? "")) return html;
  return replaceOrInsertAttribute(html, child, "style", nextStyle);
}

interface BooleanLinearTransform {
  a: number;
  b: number;
  c: number;
  d: number;
}

const IDENTITY_BOOLEAN_TRANSFORM: BooleanLinearTransform = {
  a: 1,
  b: 0,
  c: 0,
  d: 1,
};

function multiplyBooleanTransforms(
  left: BooleanLinearTransform,
  right: BooleanLinearTransform,
): BooleanLinearTransform {
  return {
    a: left.a * right.a + left.c * right.b,
    b: left.b * right.a + left.d * right.b,
    c: left.a * right.c + left.c * right.d,
    d: left.b * right.c + left.d * right.d,
  };
}

function parseBooleanAngle(value: string): number | null {
  const match = /^([+-]?[\d.]+(?:e[+-]?\d+)?)(deg|rad|turn|grad)$/i.exec(
    value.trim(),
  );
  if (!match) return null;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount)) return null;
  const unit = match[2]!.toLowerCase();
  const degrees =
    unit === "rad"
      ? amount * (180 / Math.PI)
      : unit === "turn"
        ? amount * 360
        : unit === "grad"
          ? amount * 0.9
          : amount;
  return (degrees * Math.PI) / 180;
}

function parseBooleanScale(value: string): [number, number] | null {
  if (value.trim() === "none") return [1, 1];
  const values = value.trim().split(/\s+/);
  if (values.length < 1 || values.length > 2) return null;
  const x = Number(values[0]);
  const y = values.length === 2 ? Number(values[1]) : x;
  return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
}

function booleanRotationTransform(radians: number): BooleanLinearTransform {
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  return { a: cosine, b: sine, c: -sine, d: cosine };
}

function parseBooleanTransformList(
  value: string | undefined,
): BooleanLinearTransform | null {
  if (!value || value.trim() === "none") return IDENTITY_BOOLEAN_TRANSFORM;
  const functions = [...value.matchAll(/([a-z][a-z0-9]*)\(([^()]*)\)/gi)];
  if (functions.length === 0) return null;
  const remainder = value.replace(/([a-z][a-z0-9]*)\(([^()]*)\)/gi, "");
  if (remainder.trim()) return null;

  let result = IDENTITY_BOOLEAN_TRANSFORM;
  for (const match of functions) {
    const name = match[1]!.toLowerCase();
    const args = match[2]!.trim();
    let next: BooleanLinearTransform;
    if (name === "rotate" || name === "rotatez") {
      const angle = parseBooleanAngle(args);
      if (angle === null) return null;
      next = booleanRotationTransform(angle);
    } else if (name === "scale") {
      const scale = parseBooleanScale(args);
      if (!scale) return null;
      next = { a: scale[0], b: 0, c: 0, d: scale[1] };
    } else if (name === "scalex" || name === "scaley") {
      const amount = Number(args);
      if (!Number.isFinite(amount)) return null;
      next =
        name === "scalex"
          ? { a: amount, b: 0, c: 0, d: 1 }
          : { a: 1, b: 0, c: 0, d: amount };
    } else if (
      name === "translate" ||
      name === "translatex" ||
      name === "translatey"
    ) {
      if (args.includes("%") || /calc\s*\(/i.test(args)) return null;
      if (
        !/^[+-]?(?:[\d.]+(?:e[+-]?\d+)?(?:px)?)(?:\s+[+-]?(?:[\d.]+(?:e[+-]?\d+)?(?:px)?))?$/i.test(
          args,
        )
      ) {
        return null;
      }
      next = IDENTITY_BOOLEAN_TRANSFORM;
    } else {
      return null;
    }
    result = multiplyBooleanTransforms(result, next);
  }
  return result;
}

function booleanTransformOrigin(
  value: string | undefined,
  width: number,
  height: number,
): { x: number; y: number } | null {
  const parts = (value ?? "50% 50%").trim().split(/\s+/);
  if (parts.length < 1 || parts.length > 3) return null;
  const resolve = (
    token: string | undefined,
    extent: number,
    start: "left" | "top",
    end: "right" | "bottom",
  ): number | null => {
    if (!token || token === "center") return extent / 2;
    if (token === start) return 0;
    if (token === end) return extent;
    if (token.endsWith("%")) {
      const amount = Number(token.slice(0, -1));
      return Number.isFinite(amount) ? (extent * amount) / 100 : null;
    }
    if (token.endsWith("px")) return parsePixelLength(token);
    if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(token) && Number(token) === 0) {
      return 0;
    }
    return null;
  };
  if (parts.length === 3 && !/^0(?:px)?$/.test(parts[2]!)) return null;
  const x = resolve(parts[0], width, "left", "right");
  const y = resolve(parts[1], height, "top", "bottom");
  return x === null || y === null ? null : { x, y };
}

function removeElementAttributes(
  html: string,
  element: ParsedElement,
  names: readonly string[],
): string {
  const remove = new Set(names.map((name) => name.toLowerCase()));
  const attributes = element.attributes
    .filter((attribute) => remove.has(attribute.lowerName))
    .sort((left, right) => right.start - left.start);
  let result = html;
  for (const attribute of attributes) {
    result = `${result.slice(0, attribute.start)}${result.slice(attribute.end)}`;
  }
  return result;
}

function releaseBooleanRoot(
  html: string,
  element: ParsedElement,
): { content: string; capability: EditCapability } | PatchResultStatus {
  const rootStyle = parseStyle(attributeValue(element, "style"));
  const viewBox = (attributeValue(element, "viewBox") ?? "")
    .trim()
    .split(/\s+/)
    .map(Number);
  const rootWidth =
    parsePixelLength(rootStyle.width) ??
    Number(attributeValue(element, "width"));
  const rootHeight =
    parsePixelLength(rootStyle.height) ??
    Number(attributeValue(element, "height"));
  const rootLeft = parsePixelLength(rootStyle.left);
  const rootTop = parsePixelLength(rootStyle.top);
  if (
    element.tag !== "svg" ||
    rootStyle.position !== "absolute" ||
    rootLeft === null ||
    rootTop === null ||
    !Number.isFinite(rootWidth) ||
    !Number.isFinite(rootHeight) ||
    rootWidth <= 0 ||
    rootHeight <= 0 ||
    viewBox.length !== 4 ||
    viewBox[0] !== 0 ||
    viewBox[1] !== 0 ||
    viewBox[2] !== rootWidth ||
    viewBox[3] !== rootHeight
  ) {
    return "unsupported";
  }
  const transform = parseBooleanTransformList(rootStyle.transform);
  const independentRotation =
    !rootStyle.rotate || rootStyle.rotate === "none"
      ? 0
      : parseBooleanAngle(rootStyle.rotate);
  const scale = parseBooleanScale(rootStyle.scale ?? "none");
  const origin = booleanTransformOrigin(
    rootStyle["transform-origin"],
    rootWidth,
    rootHeight,
  );
  const translate = rootStyle.translate;
  if (
    !transform ||
    independentRotation === null ||
    !scale ||
    !origin ||
    (translate && translate !== "none" && translate.includes("%"))
  ) {
    return "unsupported";
  }
  const combined = multiplyBooleanTransforms(
    multiplyBooleanTransforms(booleanRotationTransform(independentRotation), {
      a: scale[0],
      b: 0,
      c: 0,
      d: scale[1],
    }),
    transform,
  );

  const innerContent = html.slice(element.contentStart, element.contentEnd);
  const innerElements = parseHtmlElements(innerContent);
  const operands = innerElements.filter(booleanOperandFor);
  const baseIndex = operands.findIndex(
    (operand) => attributeValue(operand, "data-an-boolean-operand") === "base",
  );
  const cutterCount = operands.filter(
    (operand) =>
      attributeValue(operand, "data-an-boolean-operand") === "subtract",
  ).length;
  const baseShape =
    baseIndex === -1
      ? undefined
      : attributeValue(operands[baseIndex]!, "data-an-boolean-shape");
  if (
    baseIndex === -1 ||
    cutterCount === 0 ||
    (baseShape !== "rectangle" && baseShape !== "ellipse")
  ) {
    return "unsupported";
  }

  const groupRadius = rootStyle["border-radius"]
    ? booleanShapeRadius(rootStyle["border-radius"], rootWidth, rootHeight)
    : null;
  if (rootStyle["border-radius"] && !groupRadius) return "unsupported";

  const releasedOperands = operands.map((operand) => {
    const shape = attributeValue(operand, "data-an-boolean-shape");
    if (shape !== "rectangle" && shape !== "ellipse") return null;
    const rect = operand.childIndexes
      .map((index) => innerElements[index])
      .find((child) => child?.tag === "rect");
    if (!rect || operand.childIndexes.length !== 1) return null;
    const operandStyle = parseStyle(attributeValue(operand, "style"));
    const localLeft = parsePixelLength(operandStyle.left);
    const localTop = parsePixelLength(operandStyle.top);
    const width = Number(attributeValue(operand, "width"));
    const height = Number(attributeValue(operand, "height"));
    const operandTransform = operandStyle.transform;
    if (
      operandStyle.position !== "absolute" ||
      localLeft === null ||
      localTop === null ||
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width <= 0 ||
      height <= 0 ||
      (operandTransform && operandTransform !== "none") ||
      (operandStyle.rotate && operandStyle.rotate !== "none") ||
      (operandStyle.scale && operandStyle.scale !== "none") ||
      (operandStyle.translate && operandStyle.translate !== "none")
    ) {
      return null;
    }
    const centerX = localLeft + width / 2;
    const centerY = localTop + height / 2;
    const transformedCenterX =
      origin.x +
      combined.a * (centerX - origin.x) +
      combined.c * (centerY - origin.y);
    const transformedCenterY =
      origin.y +
      combined.b * (centerX - origin.x) +
      combined.d * (centerY - origin.y);
    const fill = operandStyle["--operand-fill"];
    const stroke = operandStyle["--operand-stroke"];
    const fillOpacity = operandStyle["--operand-fill-opacity"] ?? "1";
    const strokeOpacity = operandStyle["--operand-stroke-opacity"] ?? "1";
    const ownOpacity = Number(operandStyle["--operand-opacity"] ?? "1");
    const strokeWidth = operandStyle["--operand-stroke-width"] ?? "0";
    const strokeWidthNumber =
      parsePixelLength(strokeWidth) ?? Number(strokeWidth);
    if (
      !fill ||
      !stroke ||
      !Number.isFinite(ownOpacity) ||
      ownOpacity < 0 ||
      ownOpacity > 1 ||
      !Number.isFinite(Number(fillOpacity)) ||
      !Number.isFinite(Number(strokeOpacity)) ||
      !Number.isFinite(strokeWidthNumber) ||
      strokeWidthNumber < 0
    ) {
      return null;
    }

    let released = innerContent.slice(operand.start, operand.end);
    let localElements = parseHtmlElements(released);
    const localOperand = localElements[0];
    const localRect = localOperand?.childIndexes
      .map((index) => localElements[index])
      .find((child) => child?.tag === "rect");
    if (!localOperand || !localRect) return null;
    let nextOperandStyle = stripStyleProperties(
      attributeValue(localOperand, "style"),
      [
        "--operand-fill",
        "--operand-fill-opacity",
        "--operand-opacity",
        "--operand-stroke",
        "--operand-stroke-width",
        "--operand-stroke-opacity",
        "border-radius",
      ],
    );
    for (const property of [
      "transform",
      "rotate",
      "scale",
      "translate",
    ] as const) {
      const value = rootStyle[property];
      if (value && value !== "none") {
        nextOperandStyle = setStyleValue(nextOperandStyle, property, value);
      }
    }
    nextOperandStyle = setStyleValue(nextOperandStyle, "position", "absolute");
    nextOperandStyle = setStyleValue(
      nextOperandStyle,
      "left",
      `${rootLeft + transformedCenterX - width / 2}px`,
    );
    nextOperandStyle = setStyleValue(
      nextOperandStyle,
      "top",
      `${rootTop + transformedCenterY - height / 2}px`,
    );
    nextOperandStyle = setStyleValue(nextOperandStyle, "width", `${width}px`);
    nextOperandStyle = setStyleValue(nextOperandStyle, "height", `${height}px`);
    nextOperandStyle = setStyleValue(
      nextOperandStyle,
      "transform-origin",
      "center center",
    );
    nextOperandStyle = setStyleValue(
      nextOperandStyle,
      "opacity",
      String(ownOpacity),
    );

    let nextRectStyle = stripStyleProperties(
      attributeValue(localRect, "style"),
      [
        "rx",
        "ry",
        "fill",
        "fill-opacity",
        "opacity",
        "stroke",
        "stroke-width",
        "stroke-opacity",
      ],
    );
    nextRectStyle = setStyleValue(nextRectStyle, "fill", fill);
    nextRectStyle = setStyleValue(nextRectStyle, "fill-opacity", fillOpacity);
    nextRectStyle = setStyleValue(nextRectStyle, "stroke", stroke);
    nextRectStyle = setStyleValue(
      nextRectStyle,
      "stroke-width",
      `${strokeWidthNumber}px`,
    );
    nextRectStyle = setStyleValue(
      nextRectStyle,
      "stroke-opacity",
      strokeOpacity,
    );
    const rectAttributes: Record<string, string> = {};
    if (
      attributeValue(operand, "data-an-boolean-operand") === "base" &&
      groupRadius
    ) {
      rectAttributes.rx = String(groupRadius.x);
      rectAttributes.ry = String(groupRadius.y);
      nextRectStyle = setStyleValue(
        nextRectStyle,
        "rx" as VisualStyleProperty,
        `${groupRadius.x}px`,
      );
      nextRectStyle = setStyleValue(
        nextRectStyle,
        "ry" as VisualStyleProperty,
        `${groupRadius.y}px`,
      );
      nextOperandStyle = setStyleValue(
        nextOperandStyle,
        "border-radius",
        groupRadius.x === groupRadius.y
          ? `${groupRadius.x}px`
          : `${groupRadius.x}px / ${groupRadius.y}px`,
      );
    }
    rectAttributes.style = nextRectStyle;

    released = patchElementAttributes(released, [
      {
        element: localOperand,
        attributes: {
          "data-an-primitive": shape,
          x: "0",
          y: "0",
          style: nextOperandStyle,
        },
      },
      { element: localRect, attributes: rectAttributes },
    ]);
    localElements = parseHtmlElements(released);
    const patchedOperand = localElements[0];
    if (!patchedOperand) return null;
    released = removeElementAttributes(released, patchedOperand, [
      "data-an-boolean-shape",
      "data-an-boolean-operand",
    ]);
    return released;
  });
  const releasedMarkup = releasedOperands.filter(
    (operand): operand is string => operand !== null,
  );
  if (releasedMarkup.length !== operands.length) return "unsupported";
  return {
    content: `${html.slice(0, element.start)}${releasedMarkup.join("")}${html.slice(element.end)}`,
    capability: {
      kind: "structure",
      operations: ["moveNode"],
      confidence: 0.85,
    },
  };
}

/**
 * UNGROUP: replace the wrapper node with its children, spliced into the
 * wrapper's parent at the wrapper's position, then remove the wrapper.
 *
 * L3 safety: only containers (elements with at least one direct element
 * child) can be ungrouped. A leaf node (text-only element like <p>Hello</p>
 * or a void/self-closing element) has no children to "release" — splicing
 * its inner text/content directly into the parent would silently destroy
 * the element's own tag, attributes, and styles. Callers (canUngroup gate)
 * are expected to also pre-filter to containers, but this is the
 * authoritative, safety-critical check since applyUnwrap can be invoked
 * directly.
 *
 * L3 coordinate rebase: when the wrapper being removed is itself absolutely
 * positioned with pixel left/top offsets, its direct children were
 * positioned relative to IT. Splicing them into the wrapper's parent without
 * adjustment would silently shift every absolutely-positioned child by the
 * wrapper's former offset. Rebase each such child's left/top by adding the
 * wrapper's offset so it keeps the same absolute screen position under the
 * new parent.
 */
function applyUnwrap(
  html: string,
  build: ProjectionBuild,
  intent: UnwrapEditIntent,
): { content: string; capability: EditCapability } | PatchResultStatus {
  const { targetId } = intent;
  const node = build.projection.nodes.find(
    (n) =>
      n.dataAttributes["data-agent-native-node-id"] === targetId ||
      n.id === targetId,
  );
  if (!node) return "conflict";
  if (!node.source) return "needsAgent";

  const element = build.elementByNodeId.get(node.id);
  if (!element) return "conflict";
  if (attributeValue(element, "data-an-primitive") === "boolean") {
    return releaseBooleanRoot(html, element);
  }
  if (booleanOperandFor(element)) return "unsupported";
  if (element.selfClosing || element.contentStart >= element.contentEnd) {
    return "unsupported";
  }
  if (element.childIndexes.length === 0) {
    return "unsupported";
  }

  const wrapperStyle = parseStyle(attributeValue(element, "style"));
  const wrapperLeft = parsePixelLength(wrapperStyle.left);
  const wrapperTop = parsePixelLength(wrapperStyle.top);
  const measuredGroupLeft = parsePixelLength(
    attributeValue(element, "data-agent-native-group-origin-left") ?? undefined,
  );
  const measuredGroupTop = parsePixelLength(
    attributeValue(element, "data-agent-native-group-origin-top") ?? undefined,
  );
  const hasPositionedOffset =
    (wrapperStyle.position === "absolute" ||
      wrapperStyle.position === "relative") &&
    (wrapperLeft !== null || wrapperTop !== null);
  const hasMeasuredFlowOrigin =
    measuredGroupLeft !== null || measuredGroupTop !== null;
  const shouldRebase = hasPositionedOffset || hasMeasuredFlowOrigin;
  // A measured-flow group only exists around children that were in flow, and
  // a pinned child is out of flow, so its siblings would reflow around the gap.
  const releaseIntoFlow = hasMeasuredFlowOrigin && !hasPositionedOffset;

  let innerContent = html.slice(element.contentStart, element.contentEnd);
  if (releaseIntoFlow) {
    const fragmentElements = parseHtmlElements(innerContent);
    const directChildren = fragmentElements.filter(
      (fe) => fe.parentIndex === undefined,
    );
    for (const child of [...directChildren].sort((a, b) => b.start - a.start)) {
      innerContent = releaseMeasuredFlowChild(innerContent, child);
    }
  } else if (shouldRebase) {
    const deltaLeftPx =
      (measuredGroupLeft ?? 0) + (hasPositionedOffset ? (wrapperLeft ?? 0) : 0);
    const deltaTopPx =
      (measuredGroupTop ?? 0) + (hasPositionedOffset ? (wrapperTop ?? 0) : 0);
    const fragmentElements = parseHtmlElements(innerContent);
    const directChildren = fragmentElements.filter(
      (fe) => fe.parentIndex === undefined,
    );
    for (const child of [...directChildren].sort((a, b) => b.start - a.start)) {
      innerContent = rebaseChildOffset(
        innerContent,
        child,
        deltaLeftPx,
        deltaTopPx,
      );
    }
  }

  const result = `${html.slice(0, element.start)}${innerContent}${html.slice(element.end)}`;

  return {
    content: result,
    capability: {
      kind: "structure",
      operations: ["moveNode"],
      confidence: 0.82,
    },
  };
}

const GENERATED_FLEX_ALIGNMENT_ATTRIBUTE =
  "data-agent-native-generated-flex-align-items";

function applyAutoLayout(
  html: string,
  build: ProjectionBuild,
  intent: AutoLayoutEditIntent,
): { content: string; capability: EditCapability } | PatchResultStatus {
  const { targetId, enabled, direction = "column", gap = "8px" } = intent;
  const node = build.projection.nodes.find(
    (n) =>
      n.dataAttributes["data-agent-native-node-id"] === targetId ||
      n.id === targetId,
  );
  if (!node) return "conflict";
  if (!node.source) return "needsAgent";

  const element = build.elementByNodeId.get(node.id);
  if (!element) return "conflict";

  const childRects = intent.childRects ?? {};
  const frameNode = layoutNodeFromParsed(element);
  // The projection, not the inline style alone, knows whether a class or
  // stylesheet already lays this frame out.
  const model = readLayoutModel({
    node: {
      ...frameNode,
      styles: {
        ...frameNode.styles,
        display: node.layout.isGridContainer
          ? "grid"
          : node.layout.isFlexContainer
            ? "flex"
            : "block",
      },
      resolvedSize: {
        horizontal: intent.containerRect?.width ?? null,
        vertical: intent.containerRect?.height ?? null,
      },
    },
    // Without the parent, a full-width section reads as Hug and would be
    // pinned to a px width when auto layout is removed.
    parent:
      element.parentIndex === undefined
        ? null
        : {
            display: node.layout.parentDisplay || "block",
            ...(node.layout.parentFlexDirection
              ? { flexDirection: node.layout.parentFlexDirection }
              : {}),
          },
    children: {
      status: "read",
      looseText: false,
      complete: true,
      children: element.childIndexes.flatMap((index) => {
        const child = build.elements[index];
        if (!child) return [];
        const id = attributeValue(child, "data-agent-native-node-id");
        const measured = id ? childRects[id] : undefined;
        return [
          layoutNodeFromParsed(child, measured ?? null, measured?.box ?? null),
        ];
      }),
    },
  });

  if (!enabled) {
    const write = writeLayoutChange(model, { kind: "disable-auto-layout" });
    if (write.status !== "ok") return "needsAgent";
    const declarations = parseStyleDeclarations(
      attributeValue(element, "style"),
    );
    applyLayoutStylePatch(declarations, write.frame);
    let result = replaceOrInsertAttribute(
      html,
      element,
      "style",
      serializeStyleDeclarations(declarations),
    );
    const updatedElements = parseHtmlElements(result);
    const targetAttr = attributeValue(element, "data-agent-native-node-id");
    const updatedTarget =
      (targetAttr
        ? updatedElements.find(
            (fe) =>
              attributeValue(fe, "data-agent-native-node-id") === targetAttr,
          )
        : undefined) ??
      updatedElements.find((fe) => fe.start === element.start);
    if (updatedTarget) {
      for (const childIndex of [...updatedTarget.childIndexes].reverse()) {
        const child = updatedElements[childIndex];
        const childId = child
          ? attributeValue(child, "data-agent-native-node-id")
          : null;
        const childPatch = childId ? write.children.get(childId) : undefined;
        if (!child || !childPatch) continue;
        const childDecls = parseStyleDeclarations(
          attributeValue(child, "style"),
        );
        applyLayoutStylePatch(childDecls, childPatch);
        result = replaceOrInsertAttribute(
          result,
          child,
          "style",
          serializeStyleDeclarations(childDecls),
        );
      }
    }
    return {
      content: result,
      capability: {
        kind: "style",
        properties: [
          "display",
          "position",
          "min-width",
          "min-height",
          "left",
          "top",
          "width",
          "height",
        ],
        confidence: 0.9,
      },
    };
  }

  const currentStyle = attributeValue(element, "style");
  let declarations = parseStyleDeclarations(currentStyle);
  const setOrReplace = (prop: string, val: string) => {
    setStyleDeclaration(declarations, prop, val);
  };
  const containerStyles = intent.containerStyles;
  const writtenProperties: VisualStyleProperty[] = [];
  const declared: Array<[VisualStyleProperty, string]> = [];
  if (containerStyles) {
    for (const [rawProperty, rawValue] of Object.entries(containerStyles)) {
      const property = normalizeStyleProperty(rawProperty);
      if (!property || !isSafeStyleValue(property, rawValue)) {
        return "needsAgent";
      }
      declared.push([property, rawValue.trim()]);
    }
    if (declared.length === 0) return "needsAgent";
  }

  const declaresAlignItems = declared.some(
    ([property]) => cssPropertyKey(property) === "align-items",
  );
  const generatedFlexAlignment = attributeValue(
    element,
    GENERATED_FLEX_ALIGNMENT_ATTRIBUTE,
  );
  const currentAlignItems = effectiveStyleDeclarations(declarations).find(
    (declaration) => cssPropertyKey(declaration.prop) === "align-items",
  );
  const generatedFlexAlignmentWasPresent =
    generatedFlexAlignment !== null &&
    currentAlignItems !== undefined &&
    !currentAlignItems.important &&
    currentAlignItems.value
      .replace(/\s*!important\s*$/i, "")
      .trim()
      .toLowerCase() === generatedFlexAlignment.trim().toLowerCase();
  let nextGeneratedFlexAlignment: string | null = null;
  let removedGeneratedFlexAlignment = false;
  if (generatedFlexAlignmentWasPresent && !declaresAlignItems) {
    removeStyleDeclarations(declarations, ["align-items"]);
    removedGeneratedFlexAlignment = true;
  }

  if (containerStyles) {
    for (const [property, value] of declared) {
      setOrReplace(property, value);
      writtenProperties.push(property);
    }
  } else {
    setOrReplace("display", "flex");
    setOrReplace("flex-direction", direction);
    setOrReplace("gap", gap);
    writtenProperties.push("display", "flex-direction", "gap");
  }
  if (
    removedGeneratedFlexAlignment &&
    nextGeneratedFlexAlignment === null &&
    !writtenProperties.includes("align-items")
  ) {
    writtenProperties.push("align-items");
  }
  const effectiveDeclarations = effectiveStyleDeclarations(declarations);
  const hasAuthoredCrossAxisAlignment =
    effectiveDeclarations.some((declaration) =>
      isCrossAxisAlignmentProperty(declaration.prop),
    ) ||
    (!generatedFlexAlignmentWasPresent &&
      node.layout.alignItems !== undefined) ||
    hasCrossAxisAlignmentUtilityClass(element) ||
    stylesheetMaySetAlignItems(html, element, build.elements);
  const displayValue = effectiveDeclarations
    .find((declaration) => cssPropertyKey(declaration.prop) === "display")
    ?.value.replace(/\s*!important\s*$/i, "")
    .trim()
    .toLowerCase();
  const isFlexContainer = displayValue
    ? displayValue === "flex" || displayValue === "inline-flex"
    : node.layout.isFlexContainer;
  if (isFlexContainer && !hasAuthoredCrossAxisAlignment) {
    setOrReplace("align-items", "flex-start");
    nextGeneratedFlexAlignment = "flex-start";
    writtenProperties.push("align-items");
  }
  let result = patchElementAttributes(html, [
    {
      element,
      attributes: {
        style: serializeStyleDeclarations(declarations),
        [GENERATED_FLEX_ALIGNMENT_ATTRIBUTE]: nextGeneratedFlexAlignment,
      },
    },
  ]);

  const updatedElements = parseHtmlElements(result);
  const stableAttrPairs: Array<[string, string]> = [];
  for (const attrName of STABLE_NODE_ID_ATTRIBUTES) {
    const v = attributeValue(element, attrName);
    if (v) stableAttrPairs.push([attrName, v]);
  }
  const htmlIdValue = attributeValue(element, "id");
  const findElementInParsed = (
    elements: ParsedElement[],
  ): ParsedElement | undefined => {
    for (const attrPair of stableAttrPairs) {
      const found = elements.find(
        (fe) => attributeValue(fe, attrPair[0]) === attrPair[1],
      );
      if (found) return found;
    }
    if (htmlIdValue) {
      return elements.find((fe) => attributeValue(fe, "id") === htmlIdValue);
    }
    return elements.find((fe) => fe.start === element.start);
  };
  const updatedTarget = findElementInParsed(updatedElements);

  // Changing direction, gap or alignment on a frame that already lays out
  // must not drag its intentionally absolute children (badges, overlays)
  // into flow; only the freeform → auto layout transition does that.
  if (updatedTarget && model.frame.mode === "none") {
    const childIndexes = [...updatedTarget.childIndexes].reverse();
    for (const childIndex of childIndexes) {
      const child = updatedElements[childIndex];
      if (!child) continue;
      const childId = attributeValue(child, "data-agent-native-node-id");
      const rect = childId ? childRects[childId] : undefined;
      result = stripAbsolutePositioningFromChild(result, child, false, rect);
    }
  }
  if (!isFlowLayoutContainer(element)) {
    const columnElements = parseHtmlElements(result);
    const columnTarget = findElementInParsed(columnElements);
    if (columnTarget && flexAxisOf(columnTarget) === "column") {
      for (const childIndex of [...columnTarget.childIndexes].reverse()) {
        result = keepBlockChildFillingWidth(
          result,
          columnElements[childIndex]!,
        );
      }
    }
  }

  const frameElements = parseHtmlElements(result);
  const frameTarget = frameElements.find(
    (candidate) =>
      attributeValue(candidate, "data-agent-native-node-id") === targetId ||
      candidate.start === element.start,
  );
  if (frameTarget) {
    const convertGroupName =
      enabled && node.dataAttributes["data-agent-native-group"] === "true";
    result = removeElementAttributes(result, frameTarget, [
      "data-agent-native-group",
    ]);
    const retaggedElements = parseHtmlElements(result);
    const retaggedTarget = retaggedElements.find(
      (candidate) =>
        attributeValue(candidate, "data-agent-native-node-id") === targetId ||
        candidate.start === element.start,
    );
    if (retaggedTarget) {
      result = replaceOrInsertAttribute(
        result,
        retaggedTarget,
        "data-an-primitive",
        "frame",
      );
      if (convertGroupName) {
        const renamedElements = parseHtmlElements(result);
        const renamedTarget = renamedElements.find(
          (candidate) =>
            attributeValue(candidate, "data-agent-native-node-id") ===
              targetId || candidate.start === element.start,
        );
        if (renamedTarget) {
          result = replaceOrInsertAttribute(
            result,
            renamedTarget,
            "data-agent-native-layer-name",
            nextSequentialFrameName(
              build.projection.nodes.filter(
                (candidate) => candidate.id !== node.id,
              ),
            ),
          );
        }
      }
    }
  }

  return {
    content: result,
    capability: {
      kind: "style",
      properties: writtenProperties,
      confidence: 0.88,
    },
  };
}

function isCrossAxisAlignmentProperty(property: string): boolean {
  const key = cssPropertyKey(property);
  return key === "align-items" || key === "place-items";
}

function reconcileGeneratedFlexAlignment(
  html: string,
  element: ParsedElement,
  placeItemsAction?: "place-items-set" | "place-items-remove",
): string {
  let updatedElement = parseHtmlElements(html)[element.index];
  if (!updatedElement) return html;
  const generatedValue = attributeValue(
    updatedElement,
    GENERATED_FLEX_ALIGNMENT_ATTRIBUTE,
  );
  if (placeItemsAction && generatedValue !== null) {
    const declarations = parseStyleDeclarations(
      attributeValue(updatedElement, "style"),
    );
    const alignItems = declarations.declarations.filter(
      (declaration) => cssPropertyKey(declaration.prop) === "align-items",
    );
    const currentAlignItems = effectiveStyleDeclarations(declarations).find(
      (declaration) => cssPropertyKey(declaration.prop) === "align-items",
    );
    const isGeneratedAlignment =
      currentAlignItems !== undefined &&
      !currentAlignItems.important &&
      currentAlignItems.value.trim().toLowerCase() ===
        generatedValue.trim().toLowerCase();
    let updateStyle = false;
    let keepMarker = true;

    if (placeItemsAction === "place-items-set") {
      if (isGeneratedAlignment) {
        currentAlignItems.remove();
        updateStyle = true;
      }
    } else if (isGeneratedAlignment && currentAlignItems) {
      if (alignItems.some((declaration) => declaration !== currentAlignItems)) {
        currentAlignItems.remove();
        updateStyle = true;
        keepMarker = false;
      }
    } else if (!currentAlignItems) {
      const elements = parseHtmlElements(html);
      const displayMode = effectiveDisplayMode(
        html,
        updatedElement,
        elements,
        declarations,
      );
      const hasAuthoredAlignment =
        hasCrossAxisAlignmentUtilityClass(updatedElement) ||
        stylesheetMaySetAlignItems(html, updatedElement, elements);
      if (displayMode === "non-flex") {
        keepMarker = false;
      } else if (displayMode === "flex" && !hasAuthoredAlignment) {
        setStyleDeclaration(declarations, "align-items", generatedValue);
        updateStyle = true;
      } else if (displayMode === "flex") {
        keepMarker = false;
      }
    } else {
      keepMarker = false;
    }

    if (updateStyle) {
      const nextStyle = serializeStyleDeclarations(declarations);
      html = nextStyle.trim()
        ? replaceOrInsertAttribute(html, updatedElement, "style", nextStyle)
        : removeAttributeFromHtml(html, updatedElement, "style");
      updatedElement = parseHtmlElements(html)[element.index];
    }
    if (keepMarker) return html;
  }
  return updatedElement
    ? removeAttributeFromHtml(
        html,
        updatedElement,
        GENERATED_FLEX_ALIGNMENT_ATTRIBUTE,
      )
    : html;
}

function hasCrossAxisAlignmentUtilityClass(element: ParsedElement): boolean {
  return classList(element).some((className) => {
    if (/(?:^|:)!?\[(?:align-items|place-items):/i.test(className)) {
      return true;
    }
    const variants = className.split(":");
    const utility = variants[variants.length - 1]?.replace(/^!/, "");
    return utility?.startsWith("items-") || utility?.startsWith("place-items-");
  });
}

type CssSpecificity = readonly [number, number, number, number];

type DisplayCascadeCandidate = {
  value: string;
  important: boolean;
  specificity: CssSpecificity;
  sourceOrder: number;
  source: "inline" | "stylesheet" | "utility";
};

type DisplayMode = "flex" | "non-flex" | "unknown";

const DISPLAY_UTILITY_VALUES: Readonly<Record<string, string>> = {
  block: "block",
  contents: "contents",
  flex: "flex",
  "flow-root": "flow-root",
  grid: "grid",
  hidden: "none",
  inline: "inline",
  "inline-block": "inline-block",
  "inline-flex": "inline-flex",
  "inline-grid": "inline-grid",
  "list-item": "list-item",
  table: "table",
};

function effectiveDisplayMode(
  html: string,
  target: ParsedElement,
  elements: readonly ParsedElement[],
  inlineStyle: ParsedStyleDeclarations,
): DisplayMode {
  const candidates: DisplayCascadeCandidate[] = effectiveStyleDeclarations(
    inlineStyle,
  )
    .filter((declaration) => cssPropertyKey(declaration.prop) === "display")
    .map((declaration, sourceOrder) => ({
      value: declaration.value,
      important: declaration.important,
      specificity: [1, 0, 0, 0] as const,
      sourceOrder,
      source: "inline",
    }));
  const stylesheet = stylesheetPropertyValues(html, target, elements, [
    "display",
  ]);
  const hasInlineImportantDisplay = candidates.some(
    (candidate) => candidate.important,
  );
  if (stylesheet.unknown && !hasInlineImportantDisplay) return "unknown";
  candidates.push(...stylesheet.declarations);

  const classCandidates: DisplayCascadeCandidate[] = [];
  for (const token of classList(target)) {
    const parsed = parseClassToken(token);
    const variantUtility = parsed.utility.slice(
      parsed.utility.lastIndexOf(":") + 1,
    );
    const important = variantUtility.startsWith("!");
    const utility = important ? variantUtility.slice(1) : variantUtility;
    const value = DISPLAY_UTILITY_VALUES[utility];
    if (!value) {
      if (/^\[display\s*:/i.test(utility)) {
        return "unknown";
      }
      continue;
    }
    if (parsed.prefix !== "base" || parsed.utility.includes(":")) {
      return "unknown";
    }
    classCandidates.push({
      value,
      important,
      specificity: [0, 0, 1, 0],
      sourceOrder: classCandidates.length,
      source: "utility",
    });
  }
  candidates.push(...classCandidates);

  for (let leftIndex = 0; leftIndex < candidates.length; leftIndex += 1) {
    const left = candidates[leftIndex];
    if (!left) continue;
    for (
      let rightIndex = leftIndex + 1;
      rightIndex < candidates.length;
      rightIndex += 1
    ) {
      const right = candidates[rightIndex];
      if (
        !right ||
        left.value.trim().toLowerCase() === right.value.trim().toLowerCase()
      ) {
        continue;
      }
      if (
        left.important === right.important &&
        compareCssSpecificity(left.specificity, right.specificity) === 0 &&
        (left.source === "utility" || right.source === "utility")
      ) {
        return "unknown";
      }
    }
  }

  let winner: DisplayCascadeCandidate | undefined;
  for (const candidate of candidates) {
    if (!winner) {
      winner = candidate;
      continue;
    }
    if (candidate.important !== winner.important) {
      if (candidate.important) winner = candidate;
      continue;
    }
    const specificity = compareCssSpecificity(
      candidate.specificity,
      winner.specificity,
    );
    if (
      specificity > 0 ||
      (specificity === 0 && candidate.sourceOrder > winner.sourceOrder)
    ) {
      winner = candidate;
    }
  }

  if (!winner) return "non-flex";
  const value = normalizeDisplayValue(winner.value);
  if (value === null) return "unknown";
  return value === "flex" || value === "inline-flex" ? "flex" : "non-flex";
}

function compareCssSpecificity(
  left: CssSpecificity,
  right: CssSpecificity,
): number {
  for (let index = 0; index < left.length; index += 1) {
    const difference = left[index]! - right[index]!;
    if (difference !== 0) return difference;
  }
  return 0;
}

function normalizeDisplayValue(value: string): string | null {
  const normalized = value.trim().toLowerCase();
  if (!normalized || /\b(?:var|env|attr)\s*\(/.test(normalized)) return null;
  if (
    ["flex", "inline-flex", "block flex", "inline flex"].includes(normalized)
  ) {
    return "flex";
  }
  if (
    [
      "block flow",
      "block flow-root",
      "block grid",
      "block list-item",
      "block math",
      "block table",
      "block",
      "contents",
      "flow-root",
      "grid",
      "inline",
      "inline flow",
      "inline flow-root",
      "inline grid",
      "inline-block",
      "inline-grid",
      "inline list-item",
      "inline math",
      "inline table",
      "inline-table",
      "list-item",
      "math",
      "none",
      "ruby",
      "ruby-base",
      "ruby-base-container",
      "ruby-text",
      "ruby-text-container",
      "run-in",
      "table",
      "table-caption",
      "table-cell",
      "table-column",
      "table-column-group",
      "table-footer-group",
      "table-header-group",
      "table-row",
      "table-row-group",
    ].includes(normalized)
  ) {
    return normalized;
  }
  return null;
}

function stylesheetMaySetAlignItems(
  html: string,
  target: ParsedElement,
  elements: readonly ParsedElement[],
): boolean {
  const result = stylesheetPropertyValues(html, target, elements, [
    "align-items",
    "place-items",
  ]);
  return result.unknown || result.values.length > 0;
}

function stylesheetPropertyValues(
  html: string,
  target: ParsedElement,
  elements: readonly ParsedElement[],
  properties: readonly string[],
): {
  unknown: boolean;
  values: string[];
  declarations: DisplayCascadeCandidate[];
} {
  const values: string[] = [];
  const declarations: DisplayCascadeCandidate[] = [];
  let unknown = false;
  let sourceOrder = 0;
  const tagRe =
    /<!--[\s\S]*?-->|<![A-Za-z][^>]*>|<\/?\s*([A-Za-z][A-Za-z0-9:-]*)\b/g;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(html))) {
    let raw = match[0];
    if (raw.startsWith("<!")) continue;
    const tagEnd = findHtmlTagEnd(html, match.index);
    raw = html.slice(match.index, tagEnd === -1 ? html.length : tagEnd);
    tagRe.lastIndex = match.index + raw.length;
    const tag = match[1]?.toLowerCase();
    if (!tag || raw.startsWith("</")) continue;

    const inTemplate =
      (tag === "style" || tag === "link") &&
      isOffsetInsideTemplateInterior(html, match.index);
    if (tag === "link") {
      if (inTemplate) continue;
      const attributes = parseAttributes(raw, match.index);
      const rel = attributes.find((attribute) => attribute.lowerName === "rel");
      const href = attributes.find(
        (attribute) => attribute.lowerName === "href",
      );
      const media = attributes.find(
        (attribute) => attribute.lowerName === "media",
      );
      const relValue =
        rel && typeof rel.value === "string"
          ? decodeBasicHtmlEntities(rel.value).toLowerCase()
          : "";
      const mediaValue = media
        ? typeof media.value === "string"
          ? decodeBasicHtmlEntities(media.value)
          : ""
        : null;
      const hrefValue =
        typeof href?.value === "string"
          ? decodeBasicHtmlEntities(href.value).trim()
          : "";
      if (
        relValue.split(/\s+/).includes("stylesheet") &&
        hrefValue !== "" &&
        stylesheetHrefCanLoad(hrefValue) &&
        !isGoogleFontsStylesheet(hrefValue) &&
        !attributes.some((attribute) => attribute.lowerName === "disabled") &&
        (mediaValue === null || mediaQueryListMayMatchScreen(mediaValue))
      ) {
        return { unknown: true, values, declarations };
      }
      continue;
    }

    if (tag === "style") {
      const close = findClosingTag(html, "style", match.index + raw.length);
      const mediaAttribute = parseAttributes(raw, match.index).find(
        (attribute) => attribute.lowerName === "media",
      );
      const mediaValue = mediaAttribute
        ? typeof mediaAttribute.value === "string"
          ? decodeBasicHtmlEntities(mediaAttribute.value)
          : ""
        : null;
      const mediaCanApply =
        mediaValue === null || mediaQueryListMayMatchScreen(mediaValue);
      const mediaIsUnconditionallyActive =
        mediaValue === null ||
        mediaQueryListDefinitelyMatchesScreen(mediaValue);
      if (!inTemplate && mediaCanApply) {
        const css = html.slice(
          match.index + raw.length,
          close?.closeStart ?? html.length,
        );
        try {
          const stylesheet = parseCss(css, { map: false });
          let importedStylesheet = false;
          stylesheet.walkAtRules("import", () => {
            importedStylesheet = true;
          });
          if (importedStylesheet) {
            return { unknown: true, values, declarations };
          }
          stylesheet.walkRules((rule) => {
            if (!stylesheetRuleMayApplyOnScreen(rule)) return;
            let winningSpecificity: CssSpecificity | undefined;
            let uncertainSelector = false;
            for (const selector of rule.selectors) {
              const specificity = stylesheetSelectorSpecificity(selector);
              if (!specificity) {
                if (
                  stylesheetSelectorMayMatchElement(selector, target, elements)
                ) {
                  uncertainSelector = true;
                }
                continue;
              }
              if (
                stylesheetSelectorMayMatchElement(selector, target, elements) &&
                (!winningSpecificity ||
                  compareCssSpecificity(specificity, winningSpecificity) > 0)
              ) {
                winningSpecificity = specificity;
              }
            }
            for (const declaration of rule.nodes ?? []) {
              const declarationOrder = sourceOrder;
              sourceOrder += 1;
              if (
                declaration.type !== "decl" ||
                !properties.includes(cssPropertyKey(declaration.prop))
              ) {
                continue;
              }
              if (!uncertainSelector && !winningSpecificity) continue;
              values.push(declaration.value);
              if (
                uncertainSelector ||
                stylesheetRuleHasUnknownCascade(rule) ||
                !mediaIsUnconditionallyActive
              ) {
                unknown = true;
                continue;
              }
              if (winningSpecificity) {
                declarations.push({
                  value: declaration.value,
                  important: declaration.important,
                  specificity: winningSpecificity,
                  sourceOrder: declarationOrder,
                  source: "stylesheet",
                });
              }
            }
          });
        } catch (error) {
          if (!(error instanceof CssSyntaxError)) throw error;
          const propertyPattern = properties.join("|");
          if (
            new RegExp(`@import\\b|\\b(?:${propertyPattern})\\s*:`, "i").test(
              css,
            )
          ) {
            unknown = true;
          }
        }
      }
      tagRe.lastIndex = close?.closeEnd ?? html.length;
      continue;
    }

    if (["script", "textarea", "title", "noscript"].includes(tag)) {
      const close = findClosingTag(html, tag, match.index + raw.length);
      tagRe.lastIndex = close?.closeEnd ?? html.length;
    }
  }
  return { unknown, values, declarations };
}

function stylesheetSelectorSpecificity(
  selector: string,
): CssSpecificity | null {
  const normalized = normalizeSelectorForMatch(selector);
  if (!normalized) return null;
  let ids = 0;
  let classes = 0;
  let elements = 0;
  let canStartType = true;

  for (let index = 0; index < normalized.length; ) {
    const character = normalized[index];
    if (!character) return null;
    if (character === ">" || /\s/.test(character)) {
      canStartType = true;
      index += 1;
      continue;
    }
    if (character === "[") {
      const attribute = normalized
        .slice(index)
        .match(
          /^\[[A-Za-z_][A-Za-z0-9_:.-]*=(?:"(?:\\.|[^"])*"|'(?:\\.|[^'])*')\]/,
        );
      if (!attribute) return null;
      classes += 1;
      canStartType = false;
      index += attribute[0].length;
      continue;
    }
    if (character === "#" || character === ".") {
      const identifier = normalized
        .slice(index + 1)
        .match(/^[A-Za-z_][A-Za-z0-9_-]*/)?.[0];
      if (!identifier) return null;
      if (character === "#") ids += 1;
      else classes += 1;
      canStartType = false;
      index += identifier.length + 1;
      continue;
    }
    if (character === "*") {
      if (!canStartType) return null;
      canStartType = false;
      index += 1;
      continue;
    }
    if (character === ":") return null;
    if (canStartType && /[A-Za-z]/.test(character)) {
      const tag = normalized.slice(index).match(/^[A-Za-z][A-Za-z0-9:-]*/)?.[0];
      if (!tag) return null;
      elements += 1;
      canStartType = false;
      index += tag.length;
      continue;
    }
    return null;
  }
  return [0, ids, classes, elements];
}

function stylesheetRuleHasUnknownCascade(rule: Rule): boolean {
  let parent = rule.parent;
  while (parent) {
    if (parent.type === "atrule") {
      if (parent.name.toLowerCase() !== "media") return true;
      const media = parent.params.trim().toLowerCase();
      if (!["all", "screen", "not print"].includes(media)) return true;
    }
    const ancestor = parent.parent;
    parent = ancestor && ancestor.type !== "document" ? ancestor : undefined;
  }
  return false;
}

function stylesheetHrefCanLoad(href: string): boolean {
  try {
    return new URL(href, "https://design.invalid").protocol !== "javascript:";
  } catch {
    // coercion-ok: Invalid hrefs cannot identify a loadable stylesheet.
    return false;
  }
}

function isGoogleFontsStylesheet(href: string): boolean {
  try {
    const url = new URL(href, "https://design.invalid");
    return (
      url.hostname.toLowerCase() === "fonts.googleapis.com" &&
      (url.pathname === "/css" || url.pathname === "/css2")
    );
  } catch {
    // coercion-ok: Invalid hrefs are non-matches in this predicate.
    return false;
  }
}

function stylesheetRuleMayApplyOnScreen(rule: Rule): boolean {
  let parent = rule.parent;
  while (parent) {
    if (
      parent.type === "atrule" &&
      parent.name.toLowerCase() === "media" &&
      !mediaQueryListMayMatchScreen(parent.params)
    ) {
      return false;
    }
    const ancestor = parent.parent;
    parent = ancestor && ancestor.type !== "document" ? ancestor : undefined;
  }
  return true;
}

function mediaQueryListMayMatchScreen(params: string): boolean {
  const queries = splitCssListAtTopLevel(params);
  if (!queries) return true;
  return queries.some((query) => {
    let remaining = query.trim();
    if (!remaining) return true;

    const negated = /^not\b/i.test(remaining);
    if (negated) remaining = remaining.replace(/^not\b\s*/i, "");
    else remaining = remaining.replace(/^only\b\s*/i, "");

    const mediaTypeMatch = remaining.match(/^([A-Za-z][A-Za-z0-9-]*)\b/);
    if (!mediaTypeMatch) return true;
    const mediaType = mediaTypeMatch[1]?.toLowerCase();
    if (!mediaType) return true;
    const hasCondition =
      remaining.slice(mediaTypeMatch[0].length).trim() !== "";
    if (negated && hasCondition) return true;
    if (mediaType === "print" || mediaType === "speech") return negated;
    if (mediaType === "screen" || mediaType === "all") return !negated;
    return true;
  });
}

function mediaQueryListDefinitelyMatchesScreen(params: string): boolean {
  const queries = splitCssListAtTopLevel(params);
  if (!queries) return false;
  return queries.some((query) => {
    let remaining = query.trim().toLowerCase();
    if (!remaining) return false;

    const negated = /^not\b/.test(remaining);
    if (negated) remaining = remaining.replace(/^not\b\s*/, "");
    else remaining = remaining.replace(/^only\b\s*/, "");

    const mediaType = remaining.match(/^([a-z][a-z0-9-]*)\b/)?.[1];
    if (!mediaType || remaining.slice(mediaType.length).trim() !== "") {
      return false;
    }
    if (mediaType === "all" || mediaType === "screen") return !negated;
    if (mediaType === "print" || mediaType === "speech") return negated;
    return false;
  });
}

function stylesheetSelectorMayMatchElement(
  selector: string,
  target: ParsedElement,
  elements: readonly ParsedElement[],
): boolean {
  const normalized = normalizeSelectorForMatch(selector);
  if (!normalized) return false;

  const parts: Array<{
    selector: string;
    relation: "child" | "descendant" | null;
  }> = [];
  let current = "";
  let relation: "child" | "descendant" | null = null;
  let quote: string | null = null;
  let bracketDepth = 0;
  let parenDepth = 0;

  const pushPart = (): boolean => {
    const value = current.trim();
    if (!value) return false;
    parts.push({ selector: value, relation });
    current = "";
    relation = null;
    return true;
  };

  for (const character of normalized) {
    if (quote) {
      current += character;
      if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      current += character;
      continue;
    }
    if (character === "[") bracketDepth += 1;
    if (character === "]") bracketDepth -= 1;
    if (character === "(") parenDepth += 1;
    if (character === ")") parenDepth -= 1;
    if (bracketDepth < 0 || parenDepth < 0) return true;

    if (bracketDepth === 0 && parenDepth === 0) {
      if (character === ">") {
        if (current.trim() && !pushPart()) return true;
        if (relation === "child") return true;
        relation = "child";
        continue;
      }
      if (character === "+" || character === "~") return true;
      if (/\s/.test(character)) {
        if (current.trim()) {
          pushPart();
          relation ??= "descendant";
        }
        continue;
      }
    }
    current += character;
  }
  if (quote || bracketDepth !== 0 || parenDepth !== 0) return true;
  if (current.trim()) pushPart();
  if (relation !== null || parts.length === 0) return true;
  if (parts.some((part) => !isSupportedStaticSelector(part.selector))) {
    return true;
  }

  const matchesAt = (element: ParsedElement, index: number): boolean => {
    const part = parts[index];
    if (
      !part ||
      (part.selector !== "*" &&
        !simpleSelectorMatchesElement(element, part.selector))
    ) {
      return false;
    }
    if (index === 0) return true;

    const previousIndex = index - 1;
    if (part.relation === "child") {
      const parent =
        element.parentIndex === undefined
          ? undefined
          : elements[element.parentIndex];
      return parent ? matchesAt(parent, previousIndex) : false;
    }

    let parentIndex = element.parentIndex;
    while (parentIndex !== undefined) {
      const parent = elements[parentIndex];
      if (!parent) break;
      if (matchesAt(parent, previousIndex)) return true;
      parentIndex = parent.parentIndex;
    }
    return false;
  };

  const lastPart = parts[parts.length - 1];
  if (!lastPart) return false;
  if (
    lastPart.selector !== "*" &&
    !simpleSelectorMatchesElement(target, lastPart.selector)
  ) {
    return false;
  }
  return matchesAt(target, parts.length - 1);
}

const BLOCK_LEVEL_TAGS = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "div",
  "dl",
  "fieldset",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "main",
  "nav",
  "ol",
  "p",
  "pre",
  "section",
  "table",
  "ul",
]);

// In block flow an auto-width child with an auto inline margin still fills the
// line; in a flex column the auto margin shrinks it to fit-content instead.
function keepBlockChildFillingWidth(
  html: string,
  child: ParsedElement,
): string {
  const style = parseStyle(attributeValue(child, "style"));
  const display =
    style.display ?? (BLOCK_LEVEL_TAGS.has(child.tag) ? "block" : "inline");
  if (!["block", "flex", "grid", "flow-root"].includes(display)) return html;
  if (style.width && style.width !== "auto") return html;
  if (isOutOfFlowElement(child)) return html;
  const [top = "0", right = top, , left = right] = (style.margin ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const marginLeft = style["margin-left"] ?? left;
  const marginRight = style["margin-right"] ?? right;
  if (marginLeft !== "auto" && marginRight !== "auto") return html;
  const declarations = parseStyleDeclarations(attributeValue(child, "style"));
  setStyleDeclaration(declarations, "width", "100%");
  return replaceOrInsertAttribute(
    html,
    child,
    "style",
    serializeStyleDeclarations(declarations),
  );
}

function findAfterNode(
  projection: CodeLayerProjection,
  before: CodeLayerNode,
  insertAt?: number,
): CodeLayerNode | undefined {
  return (
    projection.nodes.find((node) => node.id === before.id) ??
    projection.nodes.find(
      (node) =>
        node.tag === before.tag &&
        node.source?.openStart === before.source?.openStart,
    ) ??
    (insertAt !== undefined
      ? projection.nodes.find(
          (node) =>
            node.tag === before.tag && node.source?.openStart === insertAt,
        )
      : undefined)
  );
}

function applyVisualEditUnsafe(
  html: string,
  intent: EditIntent,
  options: {
    source?: CodeLayerSource;
    allowMainComponentStructure?: boolean;
    moveNode?: {
      destinationIsFlow?: boolean;
      sourceWasIgnoredInFlow?: boolean;
      forceRootIntoFlow?: boolean;
    };
  } = {},
): ApplyVisualEditResult {
  const source = options.source ?? { kind: "inline-html" };
  if (source.kind !== "inline-html" && source.kind !== "design-file") {
    const projection = buildCodeLayerProjection(html, { source });
    return {
      content: html,
      projection,
      result: patchResult(
        "unsupported",
        source,
        intent,
        false,
        `Source kind "${source.kind}" is not supported by the deterministic HTML editor yet.`,
      ),
    };
  }
  if (isStandaloneHttpUrl(html)) {
    return {
      content: html,
      projection: buildCodeLayerProjection(html, { source }),
      result: patchResult(
        "unsupported",
        source,
        intent,
        false,
        URL_BACKED_SCREEN_EDIT_REFUSAL,
      ),
    };
  }

  const initial = cachedProjectionBuild(html, source);

  const structureTargets =
    intent.kind === "wrapNodes" || intent.kind === "booleanSubtract"
      ? intent.targetIds.map(
          (nodeId) => resolveTarget(initial, { nodeId }).node,
        )
      : intent.kind === "unwrap"
        ? [resolveTarget(initial, { nodeId: intent.targetId }).node]
        : intent.kind === "deleteNode"
          ? [resolveTarget(initial, intent.target).node]
          : [];
  if (
    structureTargets.some((node) => {
      if (!node) return false;
      if (
        (intent.kind === "deleteNode" || intent.kind === "unwrap") &&
        initial.projection.nodes.some(
          (candidate) =>
            Object.prototype.hasOwnProperty.call(
              candidate.dataAttributes,
              COMPONENT_ID_ATTR,
            ) &&
            candidate.source &&
            node.source &&
            candidate.source.start >= node.source.start &&
            candidate.source.end <= node.source.end,
        )
      )
        return true;
      const affectedParent =
        intent.kind === "unwrap"
          ? node
          : initial.projection.nodes.find(
              (parent) => parent.id === node.parentId,
            );
      const linkedRoot = affectedParent
        ? linkedComponentRootForNode(affectedParent, initial.projection)
        : null;
      return (
        linkedRoot &&
        (!options.allowMainComponentStructure ||
          !linkedRoot.dataAttributes[COMPONENT_ID_ATTR])
      );
    })
  ) {
    return {
      content: html,
      projection: initial.projection,
      result: patchResult(
        "unsupported",
        source,
        intent,
        false,
        LINKED_COMPONENT_STRUCTURE_REFUSAL,
      ),
    };
  }

  if (intent.kind === "wrapNodes") {
    const wrapEdit = applyWrapNodes(html, initial, intent);
    if (typeof wrapEdit === "string") {
      const message =
        wrapEdit === "unsupported"
          ? intent.targetIds.length === 0
            ? "Select at least one layer to group."
            : "Group requires all selected layers to share the same parent."
          : "Could not find one or more selected layers to group — the selection may be stale.";
      return {
        content: html,
        projection: initial.projection,
        result: {
          ...patchResult(wrapEdit, source, intent, false, message),
        },
      };
    }
    const nextContent = options.allowMainComponentStructure
      ? wrapEdit.content
      : ensureGroupRuntime(wrapEdit.content);
    const nextProjection = buildCodeLayerProjection(nextContent, {
      source,
    });
    return {
      content: nextContent,
      projection: nextProjection,
      result: {
        ...patchResult(
          "applied",
          source,
          intent,
          wrapEdit.content !== html,
          wrapEdit.content === html
            ? "No source change was needed."
            : "Nodes wrapped.",
        ),
        wrapperNodeId: wrapEdit.wrapperNodeId,
      },
    };
  }

  if (intent.kind === "booleanSubtract") {
    const subtractEdit = applyBooleanSubtract(html, initial, intent);
    if ("status" in subtractEdit) {
      return {
        content: html,
        projection: initial.projection,
        result: patchResult(
          subtractEdit.status,
          source,
          intent,
          false,
          subtractEdit.message,
        ),
      };
    }
    const nextProjection = buildCodeLayerProjection(subtractEdit.content, {
      source,
    });
    return {
      content: subtractEdit.content,
      projection: nextProjection,
      result: {
        ...patchResult(
          "applied",
          source,
          intent,
          subtractEdit.content !== html,
          "Boolean subtraction created.",
          undefined,
          subtractEdit.capability,
        ),
        wrapperNodeId: subtractEdit.wrapperNodeId,
      },
    };
  }

  if (intent.kind === "unwrap") {
    const unwrapEdit = applyUnwrap(html, initial, intent);
    if (typeof unwrapEdit === "string") {
      return {
        content: html,
        projection: initial.projection,
        result: patchResult(
          unwrapEdit,
          source,
          intent,
          false,
          unwrapEdit === "conflict"
            ? `Could not resolve unwrap target "${intent.targetId}".`
            : "Cannot unwrap a self-closing or empty element.",
        ),
      };
    }
    const nextProjection = buildCodeLayerProjection(unwrapEdit.content, {
      source,
    });
    return {
      content: unwrapEdit.content,
      projection: nextProjection,
      result: patchResult(
        "applied",
        source,
        intent,
        unwrapEdit.content !== html,
        unwrapEdit.content === html
          ? "No source change was needed."
          : "Node unwrapped.",
      ),
    };
  }

  if (intent.kind === "autoLayout") {
    const alEdit = applyAutoLayout(html, initial, intent);
    if (typeof alEdit === "string") {
      return {
        content: html,
        projection: initial.projection,
        result: patchResult(
          alEdit,
          source,
          intent,
          false,
          alEdit === "conflict"
            ? `Could not resolve autoLayout target "${intent.targetId}".`
            : "Cannot apply autoLayout to this element.",
        ),
      };
    }
    const nextProjection = buildCodeLayerProjection(alEdit.content, { source });
    return {
      content: alEdit.content,
      projection: nextProjection,
      result: patchResult(
        "applied",
        source,
        intent,
        alEdit.content !== html,
        alEdit.content === html
          ? "No source change was needed."
          : intent.enabled
            ? "Auto-layout enabled."
            : "Auto-layout disabled.",
      ),
    };
  }

  const resolution = resolveTarget(initial, intent.target);
  if (resolution.status !== "resolved" || !resolution.node) {
    return {
      content: html,
      projection: initial.projection,
      result: patchResult(
        "conflict",
        source,
        intent,
        false,
        resolution.message ?? "Could not resolve the edit target.",
      ),
    };
  }

  const beforeNode = resolution.node;
  const before = summarizeNode(beforeNode);
  const element = initial.elementByNodeId.get(beforeNode.id);
  if (!element || !beforeNode.source) {
    return {
      content: html,
      projection: initial.projection,
      result: patchResult(
        "needsAgent",
        source,
        intent,
        false,
        "The target node does not have editable source spans.",
        beforeNode,
        undefined,
        before,
      ),
    };
  }

  if (intent.kind === "deleteNode") {
    if (booleanOperandFor(element)) {
      return {
        content: html,
        projection: initial.projection,
        result: patchResult(
          "unsupported",
          source,
          intent,
          false,
          "A Boolean operand cannot be deleted while its mask references it.",
          beforeNode,
          undefined,
          before,
        ),
      };
    }
    const deleted = removeCodeLayerNodeFromHtml(html, beforeNode);
    if (deleted === null) {
      return {
        content: html,
        projection: initial.projection,
        result: patchResult(
          "unsupported",
          source,
          intent,
          false,
          "This node cannot be deleted from the editable source.",
          beforeNode,
          undefined,
          before,
        ),
      };
    }
    return {
      content: deleted,
      projection: buildCodeLayerProjection(deleted, { source }),
      result: patchResult(
        "applied",
        source,
        intent,
        deleted !== html,
        "Node deleted.",
        beforeNode,
        {
          kind: "structure",
          operations: ["deleteNode"],
          confidence: 0.95,
        },
        before,
      ),
    };
  }

  let edit: { content: string; capability: EditCapability } | PatchResultStatus;
  let moveInsertAt: number | undefined;
  if (intent.kind === "style") {
    const route = resolveStyleEditTargetRoute(
      html,
      beforeNode,
      element,
      intent,
      initial.elements,
    );
    if (route.kind === "unsupported") {
      edit = "unsupported";
    } else if (intent.operation === "remove") {
      edit = applyStyleRemoveEdit(html, element, intent, route);
    } else if (route.kind === "boolean-operand") {
      edit = applyBooleanOperandStyleEdit(
        html,
        element,
        intent,
        initial.elements,
      );
    } else if (route.kind === "boolean-result") {
      edit = applyBooleanResultStyleEdit(
        html,
        element,
        intent,
        initial.elements,
      );
    } else if (route.kind === "released-svg") {
      edit = applyReleasedSvgShapeStyleEdit(
        html,
        element,
        intent,
        initial.elements,
      );
    } else if (route.kind === "vector-paint") {
      edit = applyStyleEdit(html, route.element, intent);
      if (typeof edit !== "string") {
        edit = {
          ...edit,
          content: clearVectorWrapperPaint(edit.content, element),
        };
      }
    } else {
      edit = applyStyleEdit(html, route.element, intent);
    }
  } else if (intent.kind === "class") {
    edit = applyClassEdit(html, element, intent);
  } else if (intent.kind === "textContent") {
    edit = applyTextEdit(html, element, intent);
  } else if (intent.kind === "attribute") {
    edit = applyAttributeEdit(html, element, intent);
  } else if (intent.kind === "responsive-class") {
    edit = applyResponsiveClassEdit(html, element, intent);
  } else if (intent.kind === "breakpoint-style") {
    edit = applyBreakpointStyleEdit(html, element, beforeNode, intent);
  } else {
    const anchorResolution = resolveTarget(initial, intent.anchor);
    if (anchorResolution.status !== "resolved" || !anchorResolution.node) {
      return {
        content: html,
        projection: initial.projection,
        result: patchResult(
          "conflict",
          source,
          intent,
          false,
          anchorResolution.message ?? "Could not resolve the move anchor.",
          beforeNode,
          undefined,
          before,
        ),
      };
    }
    const sourceParent = initial.projection.nodes.find(
      (node) => node.id === beforeNode.parentId,
    );
    const destinationParentNode =
      intent.placement === "inside"
        ? anchorResolution.node
        : initial.projection.nodes.find(
            (node) => node.id === anchorResolution.node!.parentId,
          );
    if (
      [sourceParent, destinationParentNode].some((node) => {
        const linkedRoot = node
          ? linkedComponentRootForNode(node, initial.projection)
          : null;
        return (
          linkedRoot &&
          (!options.allowMainComponentStructure ||
            !linkedRoot.dataAttributes[COMPONENT_ID_ATTR])
        );
      })
    ) {
      return {
        content: html,
        projection: initial.projection,
        result: patchResult(
          "unsupported",
          source,
          intent,
          false,
          LINKED_COMPONENT_STRUCTURE_REFUSAL,
          beforeNode,
        ),
      };
    }
    const anchorElement = initial.elementByNodeId.get(anchorResolution.node.id);
    if (!anchorElement || !anchorResolution.node.source) {
      return {
        content: html,
        projection: initial.projection,
        result: patchResult(
          "needsAgent",
          source,
          intent,
          false,
          "The move anchor does not have editable source spans.",
          beforeNode,
          undefined,
          before,
        ),
      };
    }
    const rawInsertAt =
      intent.placement === "before"
        ? anchorElement.start
        : intent.placement === "after"
          ? anchorElement.end
          : anchorElement.contentEnd;
    const removedLength = element.end - element.start;
    moveInsertAt =
      element.start < rawInsertAt ? rawInsertAt - removedLength : rawInsertAt;
    const destinationParent =
      intent.placement === "inside"
        ? anchorElement
        : anchorResolution.node.parentId
          ? initial.elementByNodeId.get(anchorResolution.node.parentId)
          : undefined;
    edit = applyMoveNodeEdit(
      html,
      element,
      anchorElement,
      intent,
      element.parentIndex === undefined
        ? undefined
        : initial.elements[element.parentIndex],
      destinationParent,
      options.moveNode,
    );
  }

  if (typeof edit === "string") {
    const status = edit;
    return {
      content: html,
      projection: initial.projection,
      result: patchResult(
        status,
        source,
        intent,
        false,
        status === "conflict"
          ? "The requested edit conflicts with the current source."
          : status === "needsAgent"
            ? "The requested edit needs agent-level source rewriting."
            : "The requested edit is not supported by the deterministic editor.",
        beforeNode,
        undefined,
        before,
      ),
    };
  }

  const nextProjection = buildCodeLayerProjection(edit.content, { source });
  const afterNode = findAfterNode(nextProjection, beforeNode, moveInsertAt);
  const after = afterNode ? summarizeNode(afterNode) : undefined;

  return {
    content: edit.content,
    projection: nextProjection,
    result: patchResult(
      "applied",
      source,
      intent,
      edit.content !== html,
      edit.content === html
        ? "No source change was needed."
        : "Visual edit applied.",
      beforeNode,
      edit.capability,
      before,
      after,
    ),
  };
}

export function applyVisualEdit(
  html: string,
  intent: EditIntent,
  options: {
    source?: CodeLayerSource;
    allowMainComponentStructure?: boolean;
    moveNode?: {
      destinationIsFlow?: boolean;
      sourceWasIgnoredInFlow?: boolean;
      forceRootIntoFlow?: boolean;
    };
  } = {},
): ApplyVisualEditResult {
  try {
    return applyVisualEditUnsafe(html, intent, options);
  } catch (error) {
    if (!(error instanceof InvalidInlineStyleError)) throw error;
    const source = options.source ?? { kind: "inline-html" };
    return {
      content: html,
      projection: buildCodeLayerProjection(html, { source }),
      result: patchResult("unsupported", source, intent, false, error.message),
    };
  }
}

export type VisualStyleBatchResult =
  | { status: "applied"; content: string }
  | { status: "fallback" }
  | { status: "failed"; editIndex: number; reason: string };

export function applyOrdinaryVisualStyleBatch(
  html: string,
  edits: readonly {
    target: EditIntentTarget;
    property: string;
    value: string;
  }[],
  options: { source?: CodeLayerSource } = {},
): VisualStyleBatchResult {
  if (edits.length === 0) return { status: "applied", content: html };
  const source = options.source ?? { kind: "inline-html" };
  if (
    (source.kind !== "inline-html" && source.kind !== "design-file") ||
    isStandaloneHttpUrl(html)
  ) {
    return { status: "fallback" };
  }

  const initial = cachedProjectionBuild(html, source);
  const updatesByElement = new Map<
    number,
    { element: ParsedElement; style: string; values: Map<string, string> }
  >();

  for (const [editIndex, edit] of edits.entries()) {
    const resolution = resolveTarget(initial, edit.target);
    if (resolution.status !== "resolved" || !resolution.node) {
      return {
        status: "failed",
        editIndex,
        reason: resolution.message ?? "Could not resolve the edit target.",
      };
    }
    const element = initial.elementByNodeId.get(resolution.node.id);
    if (!element || !resolution.node.source) {
      return {
        status: "failed",
        editIndex,
        reason: "The target node does not have editable source spans.",
      };
    }

    const intent: StyleEditIntent = {
      kind: "style",
      target: edit.target,
      property: edit.property,
      value: edit.value,
    };
    const route = resolveStyleEditTargetRoute(
      html,
      resolution.node,
      element,
      intent,
      initial.elements,
    );
    if (route.kind !== "ordinary") return { status: "fallback" };

    const normalized = normalizedSafeStyleValue(edit.property, edit.value);
    if (!normalized) {
      return {
        status: "failed",
        editIndex,
        reason:
          "The requested edit is not supported by the deterministic editor.",
      };
    }

    const existingUpdate = updatesByElement.get(route.element.index);
    const update = existingUpdate ?? {
      element: route.element,
      style: attributeValue(route.element, "style") ?? "",
      values: new Map<string, string>(),
    };
    if (!existingUpdate) {
      updatesByElement.set(route.element.index, update);
    }
    const previousValue = update.values.get(normalized.property);
    if (previousValue !== undefined && previousValue !== normalized.value) {
      return {
        status: "failed",
        editIndex,
        reason: `Conflicting values for ${normalized.property} on the same target.`,
      };
    }
    if (previousValue === undefined) {
      update.values.set(normalized.property, normalized.value);
      try {
        update.style = setStyleValue(
          update.style,
          normalized.property,
          normalized.value,
        );
      } catch (error) {
        if (!(error instanceof InvalidInlineStyleError)) throw error;
        return { status: "failed", editIndex, reason: error.message };
      }
    }
  }

  return {
    status: "applied",
    content: patchElementAttributes(
      html,
      [...updatesByElement.values()].map((update) => {
        const editsAlignment = [...update.values.keys()].some(
          isCrossAxisAlignmentProperty,
        );
        return {
          element: update.element,
          attributes: {
            style: update.style,
            ...(editsAlignment
              ? { [GENERATED_FLEX_ALIGNMENT_ATTRIBUTE]: null }
              : {}),
          },
        };
      }),
    ),
  };
}

export const JUST_THIS_ONE_ATTRIBUTE = "data-agent-native-just-this-one";

const EDITOR_ONLY_ATTRIBUTES: readonly string[] = [
  "data-agent-native-node-id",
  JUST_THIS_ONE_ATTRIBUTE,
  GENERATED_FLEX_ALIGNMENT_ATTRIBUTE,
];

export function stripEditorOnlyAttributes(html: string): string {
  if (!html || typeof html !== "string") return html ?? "";
  let result = html;
  for (const attr of EDITOR_ONLY_ATTRIBUTES) {
    const re = new RegExp(
      `\\s+${attr.replace(/-/g, "\\-")}\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s"'=><\`]+)`,
      "gi",
    );
    result = result.replace(re, "");
  }
  return result;
}

export interface MoveNodeBetweenDocumentsOptions {
  nodeId?: string;
  sourceSelector?: string;
  anchorNodeId?: string;
  anchorSelector?: string;
  placement?: "before" | "after" | "inside";
  moveLayout?: {
    destinationIsFlow?: boolean;
    sourceWasIgnoredInFlow?: boolean;
    forceRootIntoFlow?: boolean;
  };
}

export interface MoveNodeBetweenDocumentsResult {
  sourceHtml: string;
  destHtml: string;
  status: "applied" | "unsupported";
  message?: string;
  movedNodeId?: string;
  anchorRedirected?: boolean;
}

export function moveNodeBetweenDocuments(
  sourceHtml: string,
  destHtml: string,
  opts: MoveNodeBetweenDocumentsOptions,
): MoveNodeBetweenDocumentsResult {
  const {
    nodeId,
    sourceSelector,
    anchorNodeId,
    anchorSelector,
    placement = "inside",
    moveLayout,
  } = opts;
  const originalSourceHtml = sourceHtml;
  const originalDestHtml = destHtml;

  if (isStandaloneHttpUrl(destHtml) || isStandaloneHttpUrl(sourceHtml)) {
    return {
      sourceHtml,
      destHtml,
      status: "unsupported",
      message: URL_BACKED_SCREEN_EDIT_REFUSAL,
    };
  }

  const sourceBuild = cachedProjectionBuild(sourceHtml, {
    kind: "inline-html",
  });
  const sourceResolution = resolveTarget(sourceBuild, {
    ...(nodeId ? { nodeId } : {}),
    ...(sourceSelector ? { selector: sourceSelector } : {}),
  });
  if (sourceResolution.status !== "resolved" || !sourceResolution.node) {
    return {
      sourceHtml,
      destHtml,
      status: "unsupported",
      message:
        sourceResolution.message ??
        "The moved layer did not resolve uniquely in sourceHtml.",
    };
  }

  const hasRequestedAnchor = Boolean(anchorNodeId || anchorSelector);
  const destBuild = hasRequestedAnchor
    ? cachedProjectionBuild(destHtml, { kind: "inline-html" })
    : null;
  const anchorResolution =
    hasRequestedAnchor && destBuild
      ? resolveTarget(destBuild, {
          ...(anchorNodeId ? { nodeId: anchorNodeId } : {}),
          ...(anchorSelector ? { selector: anchorSelector } : {}),
        })
      : null;
  if (
    hasRequestedAnchor &&
    (anchorResolution?.status !== "resolved" || !anchorResolution.node)
  ) {
    return {
      sourceHtml,
      destHtml,
      status: "unsupported",
      message:
        anchorResolution?.message ??
        "The requested destination anchor did not resolve uniquely in destHtml.",
    };
  }

  const sourceParentNode = sourceBuild.projection.nodes.find(
    (node) => node.id === sourceResolution.node!.parentId,
  );
  const destinationParent =
    anchorResolution?.node && destBuild
      ? placement === "inside"
        ? anchorResolution.node
        : destBuild.projection.nodes.find(
            (node) => node.id === anchorResolution.node!.parentId,
          )
      : undefined;
  if (
    (sourceParentNode &&
      linkedComponentRootForNode(sourceParentNode, sourceBuild.projection)) ||
    (destinationParent &&
      destBuild &&
      linkedComponentRootForNode(destinationParent, destBuild.projection))
  )
    return {
      sourceHtml,
      destHtml,
      status: "unsupported",
      message: LINKED_COMPONENT_STRUCTURE_REFUSAL,
    };

  const sourceIdentity = ensureCodeLayerNodeIdInHtml(
    sourceHtml,
    sourceResolution.node.id,
    { selector: sourceResolution.node.path },
  );
  if (!sourceIdentity.nodeId) {
    return {
      sourceHtml,
      destHtml,
      status: "unsupported",
      message: "The moved layer could not receive a durable source identity.",
    };
  }
  const destIdentity =
    anchorResolution?.status === "resolved" && anchorResolution.node
      ? ensureCodeLayerNodeIdInHtml(destHtml, anchorResolution.node.id, {
          selector: anchorResolution.node.path,
        })
      : null;
  if (hasRequestedAnchor && !destIdentity?.nodeId) {
    return {
      sourceHtml,
      destHtml,
      status: "unsupported",
      message: "The destination anchor could not receive a durable identity.",
    };
  }
  sourceHtml = sourceIdentity.content;
  destHtml = destIdentity?.content ?? destHtml;
  const resolvedNodeId = sourceIdentity.nodeId;
  const resolvedAnchorNodeId = destIdentity?.nodeId;

  const sourceElements = parseHtmlElements(sourceHtml);
  const sourceTarget = sourceElements.find(
    (el) => attributeValue(el, "data-agent-native-node-id") === resolvedNodeId,
  );
  if (!sourceTarget) {
    return {
      sourceHtml: originalSourceHtml,
      destHtml: originalDestHtml,
      status: "unsupported",
      message: "The moved layer identity was lost before extraction.",
    };
  }
  const sourceParent =
    sourceTarget.parentIndex === undefined
      ? undefined
      : sourceElements[sourceTarget.parentIndex];
  const sourceWasIgnoredInFlow =
    moveLayout?.sourceWasIgnoredInFlow ??
    (isFlowLayoutContainer(sourceParent) && isOutOfFlowElement(sourceTarget));
  const fragmentMoveLayout = {
    ...moveLayout,
    sourceWasIgnoredInFlow,
  };

  let fragment = sourceHtml.slice(sourceTarget.start, sourceTarget.end);

  const destElements = parseHtmlElements(destHtml);
  const destUsedIds = new Set<string>(
    destElements
      .map((el) => attributeValue(el, "data-agent-native-node-id"))
      .filter((v): v is string => v !== null),
  );

  const fragElements = parseHtmlElements(fragment);
  const remapEdits: Array<{ start: number; end: number; value: string }> = [];
  let movedNodeId = resolvedNodeId;
  for (const fragEl of fragElements) {
    const attr = getAttribute(fragEl, "data-agent-native-node-id");
    if (!attr || typeof attr.value !== "string") continue;
    const existingId = attr.value;
    let nextId = existingId;
    if (destUsedIds.has(existingId)) {
      const newId = freshNodeId(
        destUsedIds,
        `moved:${existingId}:${fragEl.start}`,
      );
      nextId = newId;
      remapEdits.push({
        start: attr.start,
        end: attr.end,
        value: `data-agent-native-node-id="${escapeHtmlAttribute(newId)}"`,
      });
    } else {
      destUsedIds.add(existingId);
    }
    if (fragEl.parentIndex === undefined) movedNodeId = nextId;
  }

  if (remapEdits.length > 0) {
    remapEdits.sort((a, b) => b.start - a.start);
    for (const edit of remapEdits) {
      fragment = `${fragment.slice(0, edit.start)}${edit.value}${fragment.slice(edit.end)}`;
    }
  }

  const nextSourceHtml = `${sourceHtml.slice(0, sourceTarget.start)}${sourceHtml.slice(sourceTarget.end)}`;

  let nextDestHtml: string;
  let anchorRedirected = false;

  if (resolvedAnchorNodeId) {
    const anchor = destElements.find(
      (el) =>
        attributeValue(el, "data-agent-native-node-id") ===
        resolvedAnchorNodeId,
    );
    if (!anchor) {
      return {
        sourceHtml: originalSourceHtml,
        destHtml: originalDestHtml,
        status: "unsupported",
        message: "The requested destination anchor was lost before insertion.",
      };
    }
    let insertAt =
      placement === "before"
        ? anchor.start
        : placement === "after"
          ? anchor.end
          : anchor.selfClosing
            ? anchor.end
            : anchor.contentEnd;
    const enclosingTemplate = findEnclosingTemplateClose(destHtml, insertAt);
    if (enclosingTemplate) {
      insertAt = enclosingTemplate.closeEnd;
      anchorRedirected = true;
    } else if (isOffsetInsideTemplateInterior(destHtml, insertAt)) {
      const bodyEl = destElements.find((el) => el.tag === "body");
      insertAt = bodyEl
        ? bodyEl.selfClosing
          ? bodyEl.end
          : bodyEl.contentEnd
        : destHtml.length;
      anchorRedirected = true;
    }
    const destinationParent =
      placement === "inside"
        ? anchor
        : anchor.parentIndex === undefined
          ? undefined
          : destElements[anchor.parentIndex];
    fragment = prepareMovedFragmentForParent(
      fragment,
      sourceParent,
      destinationParent,
      fragmentMoveLayout,
    );
    nextDestHtml = pinFixedFlexSiblingsOnOverflow(
      `${destHtml.slice(0, insertAt)}${fragment}${destHtml.slice(insertAt)}`,
      (candidate) => candidate.start === insertAt,
    );
  } else {
    const bodyEl = destElements.find((el) => el.tag === "body");
    let insertAt = bodyEl
      ? bodyEl.selfClosing
        ? bodyEl.end
        : bodyEl.contentEnd
      : destHtml.length;
    if (isOffsetInsideTemplateInterior(destHtml, insertAt)) {
      insertAt = destHtml.length;
    }
    fragment = prepareMovedFragmentForParent(
      fragment,
      sourceParent,
      bodyEl,
      fragmentMoveLayout,
    );
    nextDestHtml = pinFixedFlexSiblingsOnOverflow(
      `${destHtml.slice(0, insertAt)}${fragment}${destHtml.slice(insertAt)}`,
      (candidate) => candidate.start === insertAt,
    );
  }

  return {
    sourceHtml: nextSourceHtml,
    destHtml: nextDestHtml,
    status: "applied",
    movedNodeId,
    ...(anchorRedirected ? { anchorRedirected: true } : {}),
  };
}
