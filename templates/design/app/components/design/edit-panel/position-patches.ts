import { keepsPixelGrid, quantizeToStep } from "@shared/canvas-math";
import {
  svgShapeTranslateAfterMove,
  type SvgShapeOffset,
} from "@shared/svg-shape-offset";

import {
  invertLinear,
  offsetStylePatch,
  type AlignNodeLayout,
  type OffsetAxis,
} from "@/pages/design-editor/layout-operations";

import type { ConstraintsValue } from "../inspector";
import type { ElementInfo } from "../types";
import { isParentFlex, isParentGrid } from "./element-classification";
import { authoredStyleValue } from "./interaction-state-helpers";
import { isMixedValue } from "./selection-helpers";
import { mergeTranslateFunction } from "./transform-helpers";

export function definiteAuthoredOffset(
  raw: string | undefined,
): string | undefined {
  if (!raw || raw === "auto" || isMixedValue(raw)) return undefined;
  return raw;
}

export function measuredPositionOffset(
  element: Pick<
    ElementInfo,
    | "boundingRect"
    | "parentBoundingRect"
    | "parentAutoLayout"
    | "positionReferenceRect"
    | "positionContainingBlockOrigin"
  >,
  axis: "x" | "y",
): number {
  const referenceBounds =
    element.positionReferenceRect ??
    element.parentBoundingRect ??
    element.parentAutoLayout?.boundingRect;
  const childOffset = element.boundingRect[axis];
  return referenceBounds ? childOffset - referenceBounds[axis] : childOffset;
}

function numericPositionOffset(raw: string | undefined): number | undefined {
  if (
    !raw ||
    raw === "auto" ||
    isMixedValue(raw) ||
    !/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:px)?$/u.test(raw.trim())
  ) {
    return undefined;
  }
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) ? value : undefined;
}

export function authoredPositionPatch(
  element: Pick<
    ElementInfo,
    | "boundingRect"
    | "computedStyles"
    | "inlineStyles"
    | "parentBoundingRect"
    | "parentAutoLayout"
    | "positionReferenceRect"
    | "positionContainingBlockOrigin"
    | "positionContainingBlockTransform"
  >,
  axis: "x" | "y",
  referenceOffset: number,
): Partial<Record<"left" | "top", string>> {
  const parentBounds =
    element.parentBoundingRect ?? element.parentAutoLayout?.boundingRect;
  const referenceBounds = element.positionReferenceRect ?? parentBounds;
  const matrix =
    element.positionContainingBlockTransform ??
    ({ a: 1, b: 0, c: 0, d: 1 } as const);
  const determinant = matrix.a * matrix.d - matrix.b * matrix.c;
  if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-8) {
    return {};
  }

  const deltaX =
    axis === "x" ? referenceOffset - measuredPositionOffset(element, "x") : 0;
  const deltaY =
    axis === "y" ? referenceOffset - measuredPositionOffset(element, "y") : 0;
  const leftDelta = (matrix.d * deltaX - matrix.c * deltaY) / determinant;
  const topDelta = (-matrix.b * deltaX + matrix.a * deltaY) / determinant;
  const containingBlockOffset = (coordinate: "x" | "y") =>
    element.positionContainingBlockOrigin && referenceBounds
      ? element.positionContainingBlockOrigin[coordinate] -
        referenceBounds[coordinate]
      : parentBounds && referenceBounds
        ? parentBounds[coordinate] - referenceBounds[coordinate]
        : 0;
  const authoredOffset = (coordinate: "x" | "y") => {
    const property = coordinate === "x" ? "left" : "top";
    return (
      numericPositionOffset(element.computedStyles[property]) ??
      numericPositionOffset(element.inlineStyles?.[property])
    );
  };
  const currentOffset = (coordinate: "x" | "y") =>
    authoredOffset(coordinate) ??
    measuredPositionOffset(element, coordinate) -
      containingBlockOffset(coordinate);
  const patch: Partial<Record<"left" | "top", string>> = {};
  const writeLeft =
    axis === "x" || Math.abs(leftDelta) > 1e-8 || Math.abs(matrix.c) > 1e-8;
  const writeTop =
    axis === "y" || Math.abs(topDelta) > 1e-8 || Math.abs(matrix.b) > 1e-8;
  const unauthored = (coordinate: "x" | "y") =>
    authoredOffset(coordinate) === undefined &&
    !isMixedValue(element.computedStyles[coordinate === "x" ? "left" : "top"]);
  const offset = (value: number) =>
    `${(keepsPixelGrid(matrix) ? Math.round(value) : Number(value.toFixed(4))) || 0}px`;
  if (writeLeft || unauthored("x")) {
    patch.left = offset(currentOffset("x") + leftDelta);
  }
  if (writeTop || unauthored("y")) {
    patch.top = offset(currentOffset("y") + topDelta);
  }
  return patch;
}

type OffsetLayout = Extract<AlignNodeLayout, { kind: "offset" }>;

export type PositionFieldMode =
  | { kind: "out-of-flow" }
  | { kind: "offset"; layout: OffsetLayout }
  | { kind: "svg-shape"; offset: SvgShapeOffset }
  | { kind: "read-only" };

function offsetAxisState(element: ElementInfo, property: string) {
  return definiteAuthoredOffset(authoredStyleValue(element, property))
    ? ("set" as const)
    : ("auto" as const);
}

function relativeInset(
  element: ElementInfo,
  start: "left" | "top",
  end: "right" | "bottom",
): number | null {
  const startValue = element.computedStyles[start];
  const endValue = element.computedStyles[end];
  if (isMixedValue(startValue) || isMixedValue(endValue)) return null;
  const startOffset = numericPositionOffset(startValue);
  if (startOffset !== undefined) return startOffset;
  if (definiteAuthoredOffset(startValue)) return null;
  const endOffset = numericPositionOffset(endValue);
  if (endOffset !== undefined) return -endOffset;
  return definiteAuthoredOffset(endValue) ? null : 0;
}

function mayAnchorPositionedChildren(element: ElementInfo): boolean {
  const layouts = element.childLayouts;
  if (!layouts) return (element.childElementCount ?? 0) > 0;
  return (
    !layouts.complete ||
    layouts.children.some((child) =>
      ["absolute", "fixed"].includes((child.position || "").toLowerCase()),
    )
  );
}

export function positionFieldMode(element: ElementInfo): PositionFieldMode {
  if (element.primitiveKind === "boolean-operand") {
    return { kind: "out-of-flow" };
  }
  if (element.svgShapeOffset !== undefined) {
    return element.svgShapeOffset
      ? { kind: "svg-shape", offset: element.svgShapeOffset }
      : { kind: "read-only" };
  }
  const position = (
    element.computedStyles.position ||
    element.inlineStyles?.position ||
    "static"
  )
    .trim()
    .toLowerCase();
  if (position === "absolute" || position === "fixed") {
    return { kind: "out-of-flow" };
  }
  if (isParentFlex(element) || isParentGrid(element)) {
    return { kind: "read-only" };
  }
  if (position !== "static" && position !== "relative") {
    return { kind: "read-only" };
  }
  if (position === "static" && mayAnchorPositionedChildren(element)) {
    return { kind: "read-only" };
  }
  const left =
    position === "static" ? 0 : relativeInset(element, "left", "right");
  const top =
    position === "static" ? 0 : relativeInset(element, "top", "bottom");
  if (left === null || top === null) return { kind: "read-only" };
  const axis = (start: string, end: string, sizePx: number): OffsetAxis => ({
    start: offsetAxisState(element, start),
    end: offsetAxisState(element, end),
    size: "unknown",
    sizePx,
  });
  return {
    kind: "offset",
    layout: {
      kind: "offset",
      position,
      left,
      top,
      x: axis("left", "right", element.boundingRect.width),
      y: axis("top", "bottom", element.boundingRect.height),
    },
  };
}

export function svgShapePositionPatch(
  element: ElementInfo,
  offset: SvgShapeOffset,
  axis: "x" | "y",
  referenceOffset: number,
): Record<string, string> {
  const distance = referenceOffset - measuredPositionOffset(element, axis);
  const translate = svgShapeTranslateAfterMove(
    offset,
    element.positionContainingBlockTransform ?? { a: 1, b: 0, c: 0, d: 1 },
    axis === "x" ? { dx: distance, dy: 0 } : { dx: 0, dy: distance },
  );
  return translate ? { translate } : {};
}

export function inFlowPositionPatch(
  element: ElementInfo,
  layout: OffsetLayout,
  axis: "x" | "y",
  referenceOffset: number,
): Record<string, string> {
  const distance = referenceOffset - measuredPositionOffset(element, axis);
  const local = invertLinear(
    element.positionContainingBlockTransform ?? { a: 1, b: 0, c: 0, d: 1 },
    axis === "x" ? { dx: distance, dy: 0 } : { dx: 0, dy: distance },
  );
  if (!local) return {};
  return Object.fromEntries(
    offsetStylePatch(layout, local, element.positionContainingBlockTransform),
  );
}

export function measuredPositionValue(
  element: ElementInfo,
  axis: "x" | "y",
  livePosition?: { left: string; top: string },
): string {
  let referenceOffset = measuredPositionOffset(element, axis);
  const liveLeft = livePosition
    ? numericPositionOffset(livePosition.left)
    : undefined;
  const liveTop = livePosition
    ? numericPositionOffset(livePosition.top)
    : undefined;
  const authoredLeft =
    numericPositionOffset(element.computedStyles.left) ??
    numericPositionOffset(element.inlineStyles?.left);
  const authoredTop =
    numericPositionOffset(element.computedStyles.top) ??
    numericPositionOffset(element.inlineStyles?.top);

  if (
    liveLeft !== undefined &&
    liveTop !== undefined &&
    authoredLeft !== undefined &&
    authoredTop !== undefined
  ) {
    const transform =
      element.positionContainingBlockTransform ??
      ({ a: 1, b: 0, c: 0, d: 1 } as const);
    const deltaLeft = liveLeft - authoredLeft;
    const deltaTop = liveTop - authoredTop;
    referenceOffset +=
      axis === "x"
        ? transform.a * deltaLeft + transform.c * deltaTop
        : transform.b * deltaLeft + transform.d * deltaTop;
  }

  return `${Number(referenceOffset.toFixed(2))}px`;
}

function percentageLength(raw: string | undefined): boolean {
  return !!raw && /^-?(?:\d+\.?\d*|\.\d+)%$/.test(raw.trim());
}

function geometryPercent(value: number, total: number): string {
  if (!Number.isFinite(value) || !Number.isFinite(total) || total <= 0) {
    return "0%";
  }
  return `${Number(((value / total) * 100).toFixed(6))}%`;
}

function geometryPx(value: number): string {
  return `${quantizeToStep(value)}px`;
}

function authoredConstraintValue(
  element: ElementInfo,
  property: string,
): string | undefined {
  if (element.inlineStyles !== undefined) {
    const value = element.inlineStyles[property];
    return value === "auto" ? "" : value;
  }
  return element.computedStyles[property];
}

export function deriveConstraintsValue(element: ElementInfo): ConstraintsValue {
  const authoredLeft = authoredConstraintValue(element, "left");
  const authoredRight = authoredConstraintValue(element, "right");
  const authoredTop = authoredConstraintValue(element, "top");
  const authoredBottom = authoredConstraintValue(element, "bottom");
  const authoredWidth = authoredConstraintValue(element, "width");
  const authoredHeight = authoredConstraintValue(element, "height");
  const authoredTransform = authoredConstraintValue(element, "transform");
  const definiteLeft = definiteAuthoredOffset(authoredLeft);
  const definiteRight = definiteAuthoredOffset(authoredRight);
  const definiteTop = definiteAuthoredOffset(authoredTop);
  const definiteBottom = definiteAuthoredOffset(authoredBottom);
  const horizontalMixed = [
    authoredLeft,
    authoredRight,
    authoredWidth,
    authoredTransform,
  ].some(isMixedValue);
  const verticalMixed = [
    authoredTop,
    authoredBottom,
    authoredHeight,
    authoredTransform,
  ].some(isMixedValue);
  return {
    horizontal: horizontalMixed
      ? "mixed"
      : authoredWidth === "100%" ||
          (percentageLength(authoredWidth) && percentageLength(definiteLeft))
        ? "scale"
        : definiteLeft && definiteRight
          ? "left-right"
          : definiteRight
            ? "right"
            : authoredTransform?.includes("translateX(-50%)")
              ? "center"
              : "left",
    vertical: verticalMixed
      ? "mixed"
      : authoredHeight === "100%" ||
          (percentageLength(authoredHeight) && percentageLength(definiteTop))
        ? "scale"
        : definiteTop && definiteBottom
          ? "top-bottom"
          : definiteBottom
            ? "bottom"
            : authoredTransform?.includes("translateY(-50%)")
              ? "center"
              : "top",
  };
}

type ConstraintBox = { x: number; y: number; width: number; height: number };

function containingBlockScale(element: ElementInfo): {
  x: number;
  y: number;
} {
  const matrix = element.positionContainingBlockTransform;
  if (
    !matrix ||
    Math.abs(matrix.b) > 1e-6 ||
    Math.abs(matrix.c) > 1e-6 ||
    Math.abs(matrix.a) < 1e-6 ||
    Math.abs(matrix.d) < 1e-6
  ) {
    return { x: 1, y: 1 };
  }
  return { x: Math.abs(matrix.a), y: Math.abs(matrix.d) };
}

function constraintReferenceBox(element: ElementInfo): ConstraintBox | null {
  const origin = element.positionContainingBlockOrigin;
  const candidates = [
    element.parentBoundingRect ?? element.parentAutoLayout?.boundingRect,
    element.positionReferenceRect,
  ].filter((box): box is ConstraintBox => box !== undefined);
  const ownsOrigin = (box: ConstraintBox) =>
    origin !== undefined &&
    origin.x - box.x >= 0 &&
    origin.y - box.y >= 0 &&
    origin.x - box.x < box.width / 2 &&
    origin.y - box.y < box.height / 2;
  const owner = candidates.find(ownsOrigin);
  const border = owner ?? candidates.slice(0, 1).find(Boolean);
  if (!border) return null;
  const scale = containingBlockScale(element);
  const measured = element.positionContainingBlockSize;
  if (!owner || !origin) {
    return {
      x: border.x,
      y: border.y,
      width: measured?.width ?? border.width / scale.x,
      height: measured?.height ?? border.height / scale.y,
    };
  }
  const insetX = origin.x - border.x;
  const insetY = origin.y - border.y;
  const paddingWidth = border.width - 2 * insetX;
  const paddingHeight = border.height - 2 * insetY;
  const usable =
    insetX >= 0 && insetY >= 0 && paddingWidth > 0 && paddingHeight > 0;
  return {
    x: origin.x,
    y: origin.y,
    width: measured?.width ?? (usable ? paddingWidth : border.width) / scale.x,
    height:
      measured?.height ?? (usable ? paddingHeight : border.height) / scale.y,
  };
}

function constraintChildBox(
  element: ElementInfo,
  reference: ConstraintBox | null,
): ConstraintBox {
  const scale = containingBlockScale(element);
  const rect = element.boundingRect;
  if (!reference) return rect;
  return {
    x: reference.x + (rect.x - reference.x) / scale.x,
    y: reference.y + (rect.y - reference.y) / scale.y,
    width: rect.width / scale.x,
    height: rect.height / scale.y,
  };
}

function pixelLength(value: string | undefined): number | null {
  const match = /^(-?(?:\d+\.?\d*|\.\d+))(?:px)?$/.exec(value?.trim() ?? "");
  const parsed = Number.parseFloat(match?.[1] ?? "");
  return Number.isFinite(parsed) ? parsed : null;
}

function layoutBorderBox(
  element: ElementInfo,
): { width: number; height: number } | null {
  const styles = element.computedStyles;
  const width = pixelLength(styles.width);
  const height = pixelLength(styles.height);
  if (width === null || height === null) return null;
  if (styles.boxSizing === "border-box") return { width, height };
  const sum = (...properties: string[]) =>
    properties.reduce<number | null>((total, property) => {
      const part = pixelLength(styles[property] ?? "0");
      return total === null || part === null ? null : total + part;
    }, 0);
  const horizontal = sum(
    "paddingLeft",
    "paddingRight",
    "borderLeftWidth",
    "borderRightWidth",
  );
  const vertical = sum(
    "paddingTop",
    "paddingBottom",
    "borderTopWidth",
    "borderBottomWidth",
  );
  if (horizontal === null || vertical === null) return null;
  return { width: width + horizontal, height: height + vertical };
}

function linearDistorts(matrix: {
  a: number;
  b: number;
  c: number;
  d: number;
}): boolean {
  return (
    Math.abs(matrix.a - 1) > 1e-6 ||
    Math.abs(matrix.d - 1) > 1e-6 ||
    Math.abs(matrix.b) > 1e-6 ||
    Math.abs(matrix.c) > 1e-6
  );
}

function ownLinearTransform(
  element: ElementInfo,
): { a: number; b: number; c: number; d: number } | null {
  const { transform = "" } = element.computedStyles;
  if (!transform.trim() || transform.trim() === "none") return null;
  const match = /^matrix\(([^)]*)\)$/i.exec(transform.trim());
  if (!match) return { a: Number.NaN, b: 0, c: 0, d: 1 };
  const [, body = ""] = match;
  const [a = Number.NaN, b = Number.NaN, c = Number.NaN, d = Number.NaN] = body
    .split(",")
    .map(Number);
  return [a, b, c, d].every(Number.isFinite)
    ? { a, b, c, d }
    : { a: Number.NaN, b: 0, c: 0, d: 1 };
}

function needsTransformedGeometry(element: ElementInfo): boolean {
  const own = ownLinearTransform(element);
  const matrix = element.positionContainingBlockTransform;
  return (
    (own !== null && (!Number.isFinite(own.a) || linearDistorts(own))) ||
    (matrix !== undefined &&
      (Math.abs(matrix.b) > 1e-6 || Math.abs(matrix.c) > 1e-6))
  );
}

function transformedConstraintGeometry(
  element: ElementInfo,
): { parent: ConstraintBox; child: ConstraintBox } | null | undefined {
  const origin = element.positionContainingBlockOrigin;
  const matrix = element.positionContainingBlockTransform;
  const size = element.positionContainingBlockSize;
  const layout = layoutBorderBox(element);
  const blockRotated =
    matrix !== undefined &&
    (Math.abs(matrix.b) > 1e-6 || Math.abs(matrix.c) > 1e-6);
  if (!origin || !matrix || !size || !layout) {
    return blockRotated ? null : undefined;
  }
  const determinant = matrix.a * matrix.d - matrix.b * matrix.c;
  if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-8) {
    return null;
  }
  const rect = element.boundingRect;
  const dx = rect.x + rect.width / 2 - origin.x;
  const dy = rect.y + rect.height / 2 - origin.y;
  const centerX = (matrix.d * dx - matrix.c * dy) / determinant;
  const centerY = (-matrix.b * dx + matrix.a * dy) / determinant;
  return {
    parent: { x: 0, y: 0, width: size.width, height: size.height },
    child: {
      x: centerX - layout.width / 2,
      y: centerY - layout.height / 2,
      width: layout.width,
      height: layout.height,
    },
  };
}

export function constraintsStylePatch(
  element: ElementInfo,
  value: ConstraintsValue,
): Record<string, string> {
  const authoredTransform = authoredConstraintValue(element, "transform");
  const currentValue = deriveConstraintsValue(element);
  const patch: Record<string, string> = {};
  let transform = isMixedValue(authoredTransform)
    ? undefined
    : authoredTransform;
  let transformChanged = false;
  let parentBounds: ConstraintBox | null;
  let childBounds: ConstraintBox;
  if (needsTransformedGeometry(element)) {
    const geometry = transformedConstraintGeometry(element);
    if (geometry === null) return {};
    parentBounds = geometry ? geometry.parent : constraintReferenceBox(element);
    childBounds = geometry
      ? geometry.child
      : constraintChildBox(element, parentBounds);
  } else {
    parentBounds = constraintReferenceBox(element);
    childBounds = constraintChildBox(element, parentBounds);
  }
  const relativeLeft = parentBounds
    ? childBounds.x - parentBounds.x
    : childBounds.x;
  const relativeTop = parentBounds
    ? childBounds.y - parentBounds.y
    : childBounds.y;
  const rightGap = parentBounds
    ? parentBounds.width - relativeLeft - childBounds.width
    : 0;
  const bottomGap = parentBounds
    ? parentBounds.height - relativeTop - childBounds.height
    : 0;

  if (
    value.horizontal !== "mixed" &&
    value.horizontal !== currentValue.horizontal
  ) {
    patch.position = "absolute";
    transform = mergeTranslateFunction(
      transform,
      "X",
      value.horizontal === "center" ? "-50%" : null,
    );
    transformChanged = true;
    if (value.horizontal === "left") {
      patch.left = geometryPx(relativeLeft);
      patch.right = "auto";
      patch.width = geometryPx(childBounds.width);
    } else if (value.horizontal === "right") {
      patch.right = geometryPx(rightGap);
      patch.left = "auto";
      patch.width = geometryPx(childBounds.width);
    } else if (value.horizontal === "left-right") {
      patch.left = geometryPx(relativeLeft);
      patch.right = geometryPx(rightGap);
      patch.width = "auto";
    } else if (value.horizontal === "center") {
      const centerOffset = parentBounds
        ? relativeLeft + childBounds.width / 2 - parentBounds.width / 2
        : 0;
      patch.left =
        Math.abs(centerOffset) < 0.0005
          ? "50%"
          : `calc(50% + ${geometryPx(centerOffset)})`;
      patch.right = "auto";
      patch.width = geometryPx(childBounds.width);
    } else {
      patch.left = parentBounds
        ? geometryPercent(relativeLeft, parentBounds.width)
        : "0%";
      patch.right = "auto";
      patch.width = parentBounds
        ? geometryPercent(childBounds.width, parentBounds.width)
        : "100%";
    }
  }

  if (value.vertical !== "mixed" && value.vertical !== currentValue.vertical) {
    patch.position = "absolute";
    transform = mergeTranslateFunction(
      transform,
      "Y",
      value.vertical === "center" ? "-50%" : null,
    );
    transformChanged = true;
    if (value.vertical === "top") {
      patch.top = geometryPx(relativeTop);
      patch.bottom = "auto";
      patch.height = geometryPx(childBounds.height);
    } else if (value.vertical === "bottom") {
      patch.bottom = geometryPx(bottomGap);
      patch.top = "auto";
      patch.height = geometryPx(childBounds.height);
    } else if (value.vertical === "top-bottom") {
      patch.top = geometryPx(relativeTop);
      patch.bottom = geometryPx(bottomGap);
      patch.height = "auto";
    } else if (value.vertical === "center") {
      const centerOffset = parentBounds
        ? relativeTop + childBounds.height / 2 - parentBounds.height / 2
        : 0;
      patch.top =
        Math.abs(centerOffset) < 0.0005
          ? "50%"
          : `calc(50% + ${geometryPx(centerOffset)})`;
      patch.bottom = "auto";
      patch.height = geometryPx(childBounds.height);
    } else {
      patch.top = parentBounds
        ? geometryPercent(relativeTop, parentBounds.height)
        : "0%";
      patch.bottom = "auto";
      patch.height = parentBounds
        ? geometryPercent(childBounds.height, parentBounds.height)
        : "100%";
    }
  }

  if (transformChanged) patch.transform = transform || "none";
  return patch;
}

export function positionPatchForAxis(
  element: ElementInfo,
  mode: PositionFieldMode,
  axis: "x" | "y",
  value: number,
): Record<string, string> {
  switch (mode.kind) {
    case "offset":
      return inFlowPositionPatch(element, mode.layout, axis, value);
    case "out-of-flow":
      return authoredPositionPatch(element, axis, value);
    case "svg-shape":
      return svgShapePositionPatch(element, mode.offset, axis, value);
    case "read-only":
      return {};
  }
}
