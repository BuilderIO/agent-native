import { z } from "zod";

import type { ElementInfo } from "../types";

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function isComputedStyleMap(
  value: unknown,
): value is Record<string, string | undefined> {
  return (
    isPlainRecord(value) &&
    Object.values(value).every(
      (entry) => entry === undefined || typeof entry === "string",
    )
  );
}

function isFiniteRect(value: unknown): value is ElementInfo["boundingRect"] {
  if (!isPlainRecord(value)) return false;
  return (
    Number.isFinite(value.x) &&
    Number.isFinite(value.y) &&
    Number.isFinite(value.width) &&
    Number.isFinite(value.height)
  );
}

function isStringMap(value: unknown): value is Record<string, string> {
  return (
    isPlainRecord(value) &&
    Object.values(value).every((entry) => typeof entry === "string")
  );
}

function isEditCapabilities(value: unknown): boolean {
  return (
    value === undefined ||
    (Array.isArray(value) &&
      value.every(
        (item) =>
          isPlainRecord(item) &&
          (item.kind === "deterministic-style-edit" ||
            item.kind === "deterministic-class-edit" ||
            item.kind === "agent-structural-edit" ||
            item.kind === "unsupported") &&
          typeof item.label === "string" &&
          Number.isFinite(item.confidence) &&
          (item.reason === undefined || typeof item.reason === "string"),
      ))
  );
}

export function isElementInfoPayload(value: unknown): value is ElementInfo {
  if (!isPlainRecord(value)) return false;
  return (
    typeof value.tagName === "string" &&
    isEditCapabilities(value.editCapabilities) &&
    Array.isArray(value.classes) &&
    value.classes.every((name) => typeof name === "string") &&
    isStringMap(value.computedStyles) &&
    (value.inlineStyles === undefined || isStringMap(value.inlineStyles)) &&
    (value.authoredSizeStyles === undefined ||
      isStringMap(value.authoredSizeStyles)) &&
    [
      value.selector,
      value.sourceId,
      value.runtimeSelector,
      value.runtimeSourceId,
    ].every((entry) => entry === undefined || typeof entry === "string") &&
    isFiniteRect(value.boundingRect) &&
    typeof value.isFlexChild === "boolean" &&
    typeof value.isFlexContainer === "boolean"
  );
}

const point = z.object({ x: z.number().finite(), y: z.number().finite() });
const rect = point.extend({
  width: z.number().finite(),
  height: z.number().finite(),
});
const framework = z.enum(["html", "react", "vue", "svelte", "angular", "lwc"]);
const method = z.enum([
  "data-attribute",
  "debug-source",
  "debug-stack",
  "debug-stack-remapped",
  "vue-inspector",
  "svelte-meta",
]);

function isPortableSnapshot(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const snapshot = value as Record<string, unknown>;
  if (
    snapshot.version !== 1 ||
    !Array.isArray(snapshot.nodes) ||
    (snapshot.rootSourceId !== undefined &&
      typeof snapshot.rootSourceId !== "string")
  )
    return false;
  return snapshot.nodes.every((node: unknown) => {
    if (!node || typeof node !== "object" || Array.isArray(node)) return false;
    const entry = node as Record<string, unknown>;
    if (
      (entry.sourceId !== undefined && typeof entry.sourceId !== "string") ||
      !Array.isArray(entry.path) ||
      !entry.path.every(Number.isFinite) ||
      !entry.styles ||
      typeof entry.styles !== "object" ||
      Array.isArray(entry.styles)
    )
      return false;
    return Object.values(entry.styles).every(
      (style) => typeof style === "string",
    );
  });
}

const selectionMetadata = z
  .object({
    sourceLayerIdentity: z.object({ screenId: z.string(), nodeId: z.string() }),
    textFromData: z.string(),
    needsLiveMeasurement: z.boolean(),
    componentName: z.string(),
    componentAnnotation: z.string(),
    id: z.string(),
    pendingNodeId: z.string(),
    primitiveKind: z.string(),
    textContent: z.string(),
    htmlContent: z.string(),
    imageSource: z.string(),
    parentDisplay: z.string(),
    hasOwnText: z.boolean(),
    wholeTextStyleRoot: z.boolean(),
    isGroup: z.boolean(),
    vectorStrokeCanAlign: z.boolean(),
    styleSnapshotCaptureFailed: z.boolean(),
    styleSnapshotReadOnDemand: z.boolean(),
    textContentTruncated: z.boolean(),
    htmlContentTruncated: z.boolean(),
    isGridContainer: z.boolean(),
    childElementCount: z.number().finite(),
    confidence: z.number().finite(),
    parentBoundingRect: rect,
    positionReferenceRect: rect,
    positionContainingBlockOrigin: point,
    absoluteSiblingVisualOrigin: point,
    positionContainingBlockTransform: z.object({
      a: z.number().finite(),
      b: z.number().finite(),
      c: z.number().finite(),
      d: z.number().finite(),
    }),
    svgShapeOffset: point.nullable(),
    relativeContainingBlockDirection: z.enum(["ltr", "rtl"]),
    portableStyleSnapshot: z.custom(isPortableSnapshot),
    childLayouts: z.object({
      children: z.array(
        z.object({
          nodeId: z.string().optional(),
          tagName: z.string(),
          position: z.string(),
          display: z.string(),
          flexGrow: z.string(),
          alignSelf: z.string(),
          justifySelf: z.string(),
          float: z.string(),
          width: z.string().optional(),
          height: z.string().optional(),
          rect,
        }),
      ),
      complete: z.boolean(),
      looseText: z.boolean(),
    }),
    parentAutoLayout: z.object({
      display: z.string().optional(),
      selector: z.string().optional(),
      sourceId: z.string().optional(),
      boundingRect: rect,
    }),
    parentLayout: z
      .object({
        display: z.string(),
        flexDirection: z.string(),
        alignItems: z.string(),
        justifyContent: z.string(),
        gap: z.string(),
        gridAutoFlow: z.string(),
        gridTemplateColumns: z.string(),
        gridTemplateRows: z.string(),
        position: z.string(),
      })
      .partial(),
    repeat: z.object({
      sourceSelector: z.string(),
      instanceCount: z.number().finite(),
      instanceIndex: z.number().finite(),
      xFor: z.string(),
      itemIndex: z.number().finite(),
      textBinding: z.string(),
      keyExpression: z.string(),
      itemKey: z.string(),
    }),
    provenance: z
      .object({
        framework,
        sourceFile: z.string(),
        line: z.number().finite(),
        column: z.number().finite(),
        component: z.string(),
        ownerSourceFile: z.string(),
        ownerLine: z.number().finite(),
        ownerColumn: z.number().finite(),
        ownerComponentName: z.string(),
        ownerKey: z.string(),
        method,
        ownerMethod: method,
        unavailableReason: z.enum([
          "not-framework",
          "not-react",
          "no-debug-info",
        ]),
      })
      .partial(),
    runtimeComponent: z.object({
      componentId: z.string(),
      instanceId: z.string(),
      name: z.string(),
      framework,
      sourceFile: z.string().optional(),
      line: z.number().finite().optional(),
      column: z.number().finite().optional(),
      method: method.optional(),
      ownerKey: z.string().optional(),
      props: z.array(z.object({ name: z.string(), value: z.string() })),
      writeCapability: z.enum(["authored-jsx-literal", "unsupported"]),
      reason: z.string().optional(),
    }),
  })
  .partial();

export function isSelectionElementInfoPayload(
  value: unknown,
): value is ElementInfo {
  return (
    isElementInfoPayload(value) && selectionMetadata.safeParse(value).success
  );
}

export function parseRuntimeSnapshotHtml(
  value: unknown,
):
  | { ok: true; html: string }
  | { ok: false; reason: "snapshot-unavailable" | "snapshot-too-large" } {
  if (typeof value !== "string" || !value) {
    return { ok: false, reason: "snapshot-unavailable" };
  }
  if (value.length > 2_000_000) {
    return { ok: false, reason: "snapshot-too-large" };
  }
  return { ok: true, html: value };
}
