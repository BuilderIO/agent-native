import type {
  ElementProvenance,
  RuntimeComponentIdentity,
} from "@shared/source-mode";
import type { SvgShapeOffset } from "@shared/svg-shape-offset";
import type {
  VisualLayerKind,
  VisualLayerRelation,
} from "@shared/visual-layers";

export interface PortableStyleSnapshotNode {
  sourceId?: string;
  path: number[];
  styles: Record<string, string>;
}

export interface PortableStyleSnapshot {
  version: 1;
  rootSourceId?: string;
  nodes: PortableStyleSnapshotNode[];
}

export interface RuntimeStructureMove {
  subject: { selector: string; sourceId?: string | null };
  anchor: { selector: string; sourceId?: string | null };
  placement: "before" | "after" | "inside";
  transactionId?: string;
  gridPlacement?: {
    column: number;
    columnEnd: number;
    row: number;
    rowEnd: number;
  };
  gridDisplacements?: Array<{
    sourceId?: string;
    selector?: string;
    placement: {
      column: number;
      columnEnd: number;
      row: number;
      rowEnd: number;
    };
  }>;
}

export interface RuntimeStructureMoveRequest extends RuntimeStructureMove {
  requestId: number;
  moves?: RuntimeStructureMove[];
}

export interface GridGroupStructureMove {
  requestId: string;
  transactionId?: string;
  selector: string;
  sourceId: string;
  anchorSelector: string;
  anchorSourceId: string;
  placement?: "before" | "after" | "inside";
  persistenceAnchorSelector?: string;
  persistenceAnchorSourceId?: string;
  persistencePlacement?: "before" | "after" | "inside";
  gridPlacement: {
    column: number;
    columnEnd: number;
    row: number;
    rowEnd: number;
  };
  gridDisplacements: Array<{
    sourceId: string;
    selector: string;
    placement: {
      column: number;
      columnEnd: number;
      row: number;
      rowEnd: number;
    };
  }>;
}

export interface RuntimeStructureInsertRequest {
  requestId: number;
  transactionId?: string;
  screenId?: string;
  sourceScreenId?: string;
  remintCollidingNodeIds?: boolean;
  html: string;
  additionalHtml?: string[];
  replaceAnchor?: boolean;
  anchor: {
    selector: string;
    sourceId?: string | null;
    pendingNodeId?: string | null;
  };
  placement: "before" | "after" | "inside";
  dropMode?: "flow-insert" | "absolute-container";
  gridPlacement?: {
    column: number;
    columnEnd: number;
    row: number;
    rowEnd: number;
  };
}

export interface RuntimeStructureDeleteRequest {
  requestId: string;
  transactionId?: string;
  selector: string;
  selectorCandidates?: string[];
  waitForInsertTransaction?: boolean;
  rollbackScreenId?: string;
  rollbackSelector?: string;
  rollbackSourceId?: string;
  cancelRequested?: boolean;
  cancellationRetryCount?: number;
}

export interface RuntimeStructureRollbackRequest {
  requestId: string;
  transactionId?: string;
  selector: string;
  sourceId?: string;
  idempotent?: boolean;
  retryCount?: number;
}

export interface RuntimeLayerRenameRequest {
  requestId: number;
  selector: string;
  sourceId?: string | null;
  routePath?: string;
  name: string;
}

export interface RuntimeVerificationRequest {
  requestId: number;
}

/** One direct child of the selected element, as the browser laid it out. */
export interface ElementChildLayout {
  nodeId?: string;
  tagName: string;
  position: string;
  display: string;
  flexGrow: string;
  alignSelf: string;
  justifySelf: string;
  float: string;
  /** The size before layout resolves it: `auto`, `100%`, `fit-content`, px. */
  width?: string;
  height?: string;
  /** Rendered box relative to the selected element's padding box. */
  rect: { x: number; y: number; width: number; height: number };
}

export interface ElementChildLayouts {
  children: ElementChildLayout[];
  /** False when the bridge stopped before the last child. */
  complete: boolean;
  looseText: boolean;
}

export interface ElementInfo {
  tagName: string;
  componentName?: string;
  componentAnnotation?: string;
  runtimeComponent?: RuntimeComponentIdentity;
  id?: string;
  sourceId?: string;
  textFromData?: string;
  provenance?: ElementProvenance;
  pendingNodeId?: string;
  repeat?: {
    sourceSelector: string;
    instanceCount: number;
    instanceIndex: number;
    xFor: string;
    itemIndex: number;
    textBinding: string;
    keyExpression: string;
    itemKey: string;
  };
  selector?: string;
  hasOwnText?: boolean;
  wholeTextStyleRoot?: boolean;
  runtimeSelector?: string;
  runtimeSourceId?: string;
  sourceLayerIdentity?: { screenId: string; nodeId: string };
  classes: string[];
  computedStyles: Record<string, string>;
  inlineStyles?: Record<string, string>;
  /** On a merged multi-selection: the inline styles every layer sets to a different var(). */
  mixedTokenStyles?: string[];
  authoredSizeStyles?: Partial<Record<"width" | "height", string>>;
  primitiveKind?: string;
  isGroup?: boolean;
  vectorStrokeCanAlign?: boolean;
  portableStyleSnapshot?: PortableStyleSnapshot;
  styleSnapshotCaptureFailed?: boolean;
  styleSnapshotReadOnDemand?: boolean;
  boundingRect: { x: number; y: number; width: number; height: number };
  parentIsDocumentRoot?: boolean;
  parentBoundingRect?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  positionReferenceRect?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  positionContainingBlockOrigin?: { x: number; y: number };
  positionContainingBlockSize?: { width: number; height: number };
  positionContainingBlockTransform?: {
    a: number;
    b: number;
    c: number;
    d: number;
  };
  /**
   * Set only on a shape inside an editable SVG, which moves by its CSS
   * `translate` in its parent's user units; `positionContainingBlockTransform`
   * then maps those units to canvas px. Null when the translate is unreadable.
   */
  svgShapeOffset?: SvgShapeOffset | null;
  relativeContainingBlockDirection?: "ltr" | "rtl";
  absoluteSiblingVisualOrigin?: { x: number; y: number };
  textContent?: string;
  textContentTruncated?: boolean;
  htmlContent?: string;
  htmlContentTruncated?: boolean;
  /** Absent when the payload did not come from a live layout read. */
  childLayouts?: ElementChildLayouts;
  imageSource?: string;
  childElementCount?: number;
  /**
   * Visible paint layers overlapping this element, effect-like first; present
   * only on a selection. Hit testing never reaches pointer-events:none layers,
   * so this is how a pick on a wrapper finds the canvas painting behind it.
   */
  effectCandidates?: EffectCandidate[];
  /** The scan for `effectCandidates` stopped early, so the list may be incomplete. */
  effectCandidatesTruncated?: boolean;
  isFlexChild: boolean;
  isFlexContainer: boolean;
  isGridContainer?: boolean;
  parentDisplay?: string;
  parentAutoLayout?: {
    display?: string;
    selector?: string;
    sourceId?: string;
    boundingRect: { x: number; y: number; width: number; height: number };
  };
  parentLayout?: {
    display?: string;
    direction?: string;
    flexDirection?: string;
    alignItems?: string;
    justifyContent?: string;
    gap?: string;
    gridAutoFlow?: string;
    gridTemplateColumns?: string;
    gridTemplateRows?: string;
    position?: string;
  };
  editCapabilities?: Array<{
    kind:
      | "deterministic-style-edit"
      | "deterministic-class-edit"
      | "agent-structural-edit"
      | "unsupported";
    label: string;
    confidence: number;
    reason?: string;
  }>;
  confidence?: number;
}

export interface TextEditingState {
  active: boolean;
  selector?: string;
  sourceId?: string;
  hasRange?: boolean;
  dirty?: boolean;
  computedStyles?: Record<string, string>;
  inlineStyles?: Record<string, string>;
  rect?: { width: number; height: number };
  screenId?: string;
}

export interface ElementSelectionIntent {
  additive?: boolean;
  range?: boolean;
  source?: "pointer" | "keyboard" | "marquee";
  final?: boolean;
  cancelled?: boolean;
  restoreHostSelection?: boolean;
  resetHistory?: boolean;
  shiftKey?: boolean;
  metaKey?: boolean;
  ctrlKey?: boolean;
  baseSelectedScreenIds?: string[];
  marqueeHitScreenIds?: string[];
  screenSelectionToggle?: { screenId: string; selected: boolean };
  selectedScreenIds?: string[];
  marqueeSelectedScreenIds?: string[];
}

export interface EffectCandidate {
  sourceId?: string;
  selector: string;
  tagName: string;
  kind: VisualLayerKind;
  relation: VisualLayerRelation;
  /** Fraction (0–1) of the selected element's box this layer covers. */
  coverage: number;
  animated: boolean;
  webgl: boolean;
}

export interface CanvasLayerHitCandidate {
  key: string;
  label: string;
  /** Paint kind for media and decorative layers, which may sit behind the pointer. */
  kind?: VisualLayerKind;
  screenId?: string;
  breakpointWidthPx?: number;
  info: ElementInfo;
}

export type DeviceFrameType = "none" | "desktop" | "tablet" | "mobile";

export const DEVICE_FRAME_VIEWPORTS = {
  desktop: { width: 1280, height: 800 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
} as const satisfies Record<
  Exclude<DeviceFrameType, "none">,
  { width: number; height: number }
>;

export interface ViewportTab {
  id: string;
  filename: string;
}

export const ZOOM_PRESETS = [50, 75, 100, 125, 150, 200] as const;

export type ZoomPreset = (typeof ZOOM_PRESETS)[number];
