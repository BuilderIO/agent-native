import {
  callAction,
  useActionQuery,
  useSession,
} from "@agent-native/core/client/hooks";
import { useFormatters, useT } from "@agent-native/core/client/i18n";
import {
  useCreateReviewComment,
  useDeleteReviewComment,
  useReactToReviewComment,
  useReplyReviewComment,
  useResolveReviewThread,
  useReviewComments,
  useSetReviewThreadUnread,
  useUpdateReviewComment,
} from "@agent-native/core/client/review";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import type {
  ReviewComment,
  ReviewCommentReaction,
  ReviewDiscussionState,
  ReviewMention,
} from "@agent-native/core/review";
import {
  buildReviewThreads,
  CommentBody,
  formatReviewCommentRelativeTime,
  resolveReviewAgent,
  ReviewAuthorAvatar,
  ReviewCommentComposer,
  ReviewCommentItem,
  ReviewThreadCardFrame,
  MAX_REVIEW_COMMENT_IMAGES,
  reviewCommentEditAttachments,
  reviewCommentHiddenAttachments,
  reviewCommentImageMetadata,
  reviewCommentImages,
  useReviewCommentDraft,
  useReviewMentionPeople,
  type ReviewCommentDraftScope,
  type ReviewCommentImage,
  type ReviewComposerFormatLabels,
  type ReviewMentionOption,
  type ReviewThread,
} from "@agent-native/toolkit/app/review";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/base-ui/alert-dialog";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { SelectionSurface } from "@agent-native/toolkit/ui/base-ui/canvas-selection";
import {
  CommentPeek,
  CommentPeekAuthor,
  CommentPeekAvatar,
  CommentPeekAvatars,
  CommentPeekBody,
  CommentPeekHeader,
  CommentPeekMeta,
  CommentPeekTime,
} from "@agent-native/toolkit/ui/base-ui/comment-peek";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { CapturedElement } from "@shared/app-frames";
import { APP_RUN_ACTIONS, APP_RUNS_SHOWN } from "@shared/app-run-actions";
import { restoreCanvasImageUrls } from "@shared/canvas-image-url";
import { canvasToScreenPoint, screenToCanvasPoint } from "@shared/canvas-math";
import type { NodeRewriteTarget } from "@shared/node-rewrite";
import {
  SOURCE_EQUIVALENT_SELECTOR_PREFIX,
  buildSourceEquivalentSelector,
  isSourceLocationMatch,
  resolveSourceEquivalentSelector,
  resolveSourceEquivalentSelectorResult,
  type SourceEquivalentSelectorStatus,
} from "@shared/source-equivalent-selector";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { createPortal } from "react-dom";

import { canvasImageProxyOrigin } from "@/components/design/design-canvas/canvas-image-sources";
import { useDesignBooting } from "@/components/design/DesignBootingContext";
import { useViewSettings } from "@/hooks/use-view-settings";
import {
  isDesignHostChatEmbed,
  sendToDesignAgentChatAndConfirm,
} from "@/lib/agent-chat";
import {
  useAllFrameElements,
  useFrameCaptureRunId,
  useFrameElements,
} from "@/lib/frame-pin-sources";
import {
  formatNodeRepromptSubmission,
  NODE_REPROMPT_PREVIEW_FAILED_EVENT,
  NODE_REPROMPT_PRESENTED_EVENT,
  NODE_REPROMPT_RESOLVED_EVENT,
} from "@/lib/node-reprompt";
import {
  useReviewAgent,
  useReviewAgentSurface,
} from "@/lib/review-agent/review-agent-context";
import {
  firstAgentMention,
  isDefaultAgentMention,
} from "@/lib/review-agent/review-agent-models";
import type { ReviewAgentController } from "@/lib/review-agent/use-review-agent-requests";
import { useReportReviewComment } from "@/lib/review-comment-events";
import type { ReviewThreadAgentAction } from "@/lib/review-thread-agent-actions";
import { cn } from "@/lib/utils";

import {
  anchorOnFrame,
  indexFrameElements,
  recordPinCode,
} from "../../../shared/frame-pins";
import { resolveLayerNameAttribute } from "../../../shared/layer-name";
import {
  parseReviewAnchor,
  resolveReviewAnchor,
  type DesignReviewAnchor,
  type ReviewAnchorWorldPoint,
  type ReviewAnchorWorldRegion,
  type ReviewBoardGeometry,
  type ReviewAnchorRegion,
  type ReviewAnchorPoint,
  type ReviewAnchorSelectorResolution,
  type ReviewCanvasPoint,
} from "../../../shared/review-anchor";
import { parseSourceAnchor } from "../../../shared/source-files";
import { forwardReviewOverlayWheel } from "../design/canvas-interactions/review-overlay-interaction";
import { SURFACE_PADDING } from "../design/multi-screen/overview-layout";
import { ReviewCommentMenu, ReviewThreadMenu } from "../design/ReviewMenus";
import type { ReviewActiveThreadReporter } from "./review-active-thread-reporter";
import {
  getReviewPinPosition,
  getReviewPopoverBox,
  getReviewPopoverOverflow,
  reviewPinCardFitsAfter,
  getReviewPopoverPlacement,
  isReviewPointVisible,
  placeReviewDraftPin,
  reviewPlaneClipPath,
  reviewRegionClipPath,
  type ReviewDraftPin,
  type ReviewPinPosition,
  type ReviewPopoverPlacement,
  type ReviewVisibleRegion,
} from "./review-canvas-state";
import {
  registerReviewOverlayTarget,
  useReviewOverlayTargets,
} from "./review-overlay-targets";
import { usePeekIntent } from "./review-peek-intent";
import { ReviewAgentRequestStatus } from "./ReviewAgentRequestStatus";
import {
  type ReviewPinAuthor,
  MAX_REVIEW_PIN_AUTHORS,
  ReviewPinBadge,
  uniqueReviewPinAuthors,
} from "./ReviewPinBadge";

export interface RepromptDraftRequest {
  nonce: number;
  fileId: string;
  target: NodeRewriteTarget;
  point?: ReviewAnchorPoint;
  /** Preset instruction; with `submit` it is sent without opening the composer for typing. */
  instruction?: string;
  submit?: boolean;
}

export interface ReviewFocusRequest {
  nonce: number;
  anchor: unknown;
  targetId?: string | null;
  threadId?: string;
  /** Called once an overlay has acted on the request, so its owner can retire it. */
  onConsumed?: () => void;
}

export interface ReviewCanvasPinRequest {
  nonce: number;
  canvasPoint: ReviewCanvasPoint;
}

interface ReviewCanvasPinsProps {
  active: boolean;
  hidden?: boolean;
  onClose: () => void;
  canvasSelector?: string;
  showPlacementPlane?: boolean;
  resourceType: string;
  resourceId: string;
  targetId: string | null;
  screenId?: string;
  boardGeometry?: ReviewBoardGeometry | null;
  onFocusBoardPoint?: (point: ReviewAnchorWorldPoint) => boolean | void;
  onPanToReveal?: (overflow: { x: number; y: number }) => void;
  currentUserEmail?: string | null;
  pinRequest?: ReviewCanvasPinRequest | null;
  canPost: boolean;
  canResolve: boolean;
  recordSourceAnchors?: boolean;
  focusRequest?: ReviewFocusRequest | null;
  onDispatchCommentToAgent?: (comment: ReviewComment) => void;
  /** Backs the card menu's agent items; only editors get them. */
  onSendThreadToAgent?: (
    thread: ReviewThread,
    action: ReviewThreadAgentAction,
  ) => void;
  /** The thread whose hand-off to the agent is still in flight. */
  sendingThreadId?: string | null;
  /** The open thread's id, or null when no thread card is open. */
  onActiveThreadChange?: ReviewActiveThreadReporter;
  sourceType?: "inline" | "localhost" | "fusion";
  sourceVersionHash?: string;
  repromptDraftRequest?: RepromptDraftRequest | null;
  onRepromptDraftConsumed?: (nonce: number) => void;
}

interface ReviewFrameNodeGeometry {
  rect: { left: number; top: number; width: number; height: number };
  viewportWidth: number;
  viewportHeight: number;
}

interface ReviewSelectorBoxReply {
  box: ReviewFrameNodeGeometry | null;
  selectorStatus: SourceEquivalentSelectorStatus;
}

interface PendingReviewReaction {
  commentId: string;
  reaction: string;
  active: boolean;
}

interface ReviewPeekOrigin {
  placement: ReviewPopoverPlacement;
  clickedRef: { current: boolean };
  panToReveal?: ((overflow: ReviewCanvasPoint) => void) | undefined;
}
const ReviewPeekOriginContext = createContext<ReviewPeekOrigin | null>(null);

const PEEK_SHRINK_MS = 120;

const REVIEW_PIN_CARD_PLACEMENT: ReviewPopoverPlacement = {
  horizontal: "start",
  vertical: "below",
};

const REVIEW_PIN_CARD_MIRRORED_PLACEMENT: ReviewPopoverPlacement = {
  horizontal: "end",
  vertical: "below",
};

const NODE_PIN_ANCHOR: ReviewAnchorPoint = { xPct: 100, yPct: 0 };

const REVIEW_IDENTITY_SELECTOR =
  "[data-agent-native-node-id],[data-code-layer-id],[data-layer-id],[data-builder-id],[data-loc],[id]";

interface ReviewPopoverAnchor {
  clientPoint: ReviewCanvasPoint;
  region: ReviewVisibleRegion;
  preferred: ReviewPopoverPlacement;
}

interface CanvasCameraSnapshot {
  camera: { x: number; y: number; zoom: number };
  surfaceOrigin: { x: number; y: number };
}

/** The comment's revision now, when a write was refused for being stale. */
function revisionConflictRevision(error: unknown): number | null {
  if (!error || typeof error !== "object") return null;
  const { errorCode, details } = error as {
    errorCode?: unknown;
    details?: { currentRevision?: unknown } | null;
  };
  if (errorCode !== "revision_conflict") return null;
  const revision = details?.currentRevision;
  return typeof revision === "number" ? revision : null;
}

function readCanvasCamera(canvas: HTMLElement): CanvasCameraSnapshot | null {
  const world = canvas.querySelector<HTMLElement>(
    "[data-multi-screen-canvas-world]",
  );
  const transform = world?.style.transform ?? "";
  const match = transform.match(
    /translate\(\s*([-+]?\d*\.?\d+(?:e[-+]?\d+)?)px\s*,\s*([-+]?\d*\.?\d+(?:e[-+]?\d+)?)px\s*\)\s*scale\(\s*([-+]?\d*\.?\d+(?:e[-+]?\d+)?)\s*\)/i,
  );
  if (!match) return null;
  const x = Number(match[1]);
  const y = Number(match[2]);
  const scale = Number(match[3]);
  if (![x, y, scale].every(Number.isFinite) || scale <= 0) return null;
  const rect = canvas.getBoundingClientRect();
  return {
    camera: { x, y, zoom: scale * 100 },
    surfaceOrigin: { x: rect.left, y: rect.top },
  };
}

function canvasPointToClientPoint(
  canvas: HTMLElement,
  point: ReviewCanvasPoint,
): ReviewCanvasPoint | null {
  const snapshot = readCanvasCamera(canvas);
  if (!snapshot) return null;
  return canvasToScreenPoint(
    point,
    snapshot.camera,
    snapshot.surfaceOrigin,
    SURFACE_PADDING,
  );
}

function clientPointToCanvasPoint(
  canvas: HTMLElement,
  point: ReviewCanvasPoint,
): ReviewCanvasPoint | null {
  const snapshot = readCanvasCamera(canvas);
  if (!snapshot) return null;
  return screenToCanvasPoint(
    point,
    snapshot.camera,
    snapshot.surfaceOrigin,
    SURFACE_PADDING,
  );
}

function canvasAnchorAtPoint(
  canvas: HTMLElement,
  canvasPoint: ReviewCanvasPoint,
): { anchor: DesignReviewAnchor; metadata: Record<string, unknown> } {
  const rect = canvas.getBoundingClientRect();
  const clientPoint = canvasPointToClientPoint(canvas, canvasPoint);
  const xPct =
    clientPoint && rect.width > 0
      ? Math.min(
          100,
          Math.max(0, ((clientPoint.x - rect.left) / rect.width) * 100),
        )
      : 50;
  const yPct =
    clientPoint && rect.height > 0
      ? Math.min(
          100,
          Math.max(0, ((clientPoint.y - rect.top) / rect.height) * 100),
        )
      : 50;
  return {
    anchor: { point: { xPct, yPct }, canvasPoint },
    metadata: {},
  };
}

function findNodeElement(canvas: HTMLElement, nodeId: string): Element | null {
  const iframe = canvas.querySelector<HTMLIFrameElement>(
    "iframe[data-design-preview-iframe]",
  );
  try {
    const document = iframe?.contentDocument;
    if (!document) return null;
    const escape = globalThis.CSS?.escape;
    const matches = escape
      ? Array.from(
          document.querySelectorAll(
            `[data-agent-native-node-id="${escape(nodeId)}"],` +
              `[data-code-layer-id="${escape(nodeId)}"],` +
              `[data-layer-id="${escape(nodeId)}"],` +
              `[data-builder-id="${escape(nodeId)}"],` +
              `[data-loc="${escape(nodeId)}"],#${escape(nodeId)}`,
          ),
        )
      : Array.from(
          document.querySelectorAll(
            "[data-agent-native-node-id],[data-code-layer-id],[data-layer-id],[data-builder-id],[data-loc],[id]",
          ),
        ).filter((element) =>
          [
            "data-agent-native-node-id",
            "data-code-layer-id",
            "data-layer-id",
            "data-builder-id",
            "data-loc",
            "id",
          ].some((attribute) => element.getAttribute(attribute) === nodeId),
        );
    // Repeated identities are ambiguous; returning null lets the click-specific selector
    // keep the pin on the instance the bridge actually hit.
    const sourceMatches = matches.filter((element) =>
      isSourceLocationMatch(element, nodeId),
    );
    if (sourceMatches.length > 1) return null;
    if (sourceMatches.length > 0 && matches.length > sourceMatches.length) {
      return null;
    }
    if (matches.length > 1) return null;
    return sourceMatches[0] ?? matches[0] ?? null;
  } catch {
    return null;
  }
}

function elementPoint(
  canvas: HTMLElement,
  element: Element | null,
  frameGeometry?: ReviewFrameNodeGeometry,
): ReviewAnchorPoint | null {
  const iframe = canvas.querySelector<HTMLIFrameElement>(
    "iframe[data-design-preview-iframe]",
  );
  if (!iframe) return null;
  const canvasRect = canvas.getBoundingClientRect();
  const iframeRect = iframe.getBoundingClientRect();
  if (canvasRect.width <= 0 || canvasRect.height <= 0) return null;
  const elementRect = element?.getBoundingClientRect() ?? frameGeometry?.rect;
  if (!elementRect) return null;
  const scaleX =
    iframeRect.width /
    Math.max(1, frameGeometry?.viewportWidth ?? iframe.clientWidth);
  const scaleY =
    iframeRect.height /
    Math.max(1, frameGeometry?.viewportHeight ?? iframe.clientHeight);
  return {
    xPct:
      ((iframeRect.left +
        elementRect.left * scaleX +
        (elementRect.width * scaleX) / 2 -
        canvasRect.left) /
        canvasRect.width) *
      100,
    yPct:
      ((iframeRect.top +
        elementRect.top * scaleY +
        (elementRect.height * scaleY) / 2 -
        canvasRect.top) /
        canvasRect.height) *
      100,
  };
}

function isNodeDetached(anchor: unknown, position: ReviewPinPosition): boolean {
  return (
    Boolean(parseReviewAnchor(anchor)?.nodeId) && position.source === "point"
  );
}

function nodePoint(
  canvas: HTMLElement,
  nodeId: string,
  frameGeometry?: ReviewFrameNodeGeometry,
): ReviewAnchorPoint | null {
  return elementPoint(canvas, findNodeElement(canvas, nodeId), frameGeometry);
}

interface ReviewClientRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * What the pointer is over: the node id, the selector that finds the element
 * again, and the box it had when the bridge reported it.
 */
interface ReviewHoverTarget {
  nodeId: string | null;
  selector: string | null;
  box: ReviewFrameNodeGeometry | null;
  selectorStatus?: SourceEquivalentSelectorStatus;
}

function sameHoverTarget(
  left: ReviewHoverTarget | null,
  right: ReviewHoverTarget | null,
): boolean {
  if (left === right) return true;
  if (!left || !right || left.nodeId !== right.nodeId) return false;
  if (left.selector !== right.selector) return false;
  if (left.selectorStatus !== right.selectorStatus) return false;
  if (!left.box || !right.box) return left.box === right.box;
  return (
    left.box.viewportWidth === right.box.viewportWidth &&
    left.box.viewportHeight === right.box.viewportHeight &&
    left.box.rect.left === right.box.rect.left &&
    left.box.rect.top === right.box.rect.top &&
    left.box.rect.width === right.box.rect.width &&
    left.box.rect.height === right.box.rect.height
  );
}

/** The box a bridge reply carries, or null when the element was not found. */
function frameBoxFromPayload(
  payload: Record<string, unknown>,
): ReviewFrameNodeGeometry | null {
  const rect = payload.rect as Record<string, unknown> | undefined;
  if (!rect || typeof rect !== "object") return null;
  const box = {
    left: Number(rect.left),
    top: Number(rect.top),
    width: Number(rect.width),
    height: Number(rect.height),
  };
  const viewportWidth = Number(payload.viewportWidth);
  const viewportHeight = Number(payload.viewportHeight);
  if (
    ![...Object.values(box), viewportWidth, viewportHeight].every(
      Number.isFinite,
    )
  ) {
    return null;
  }
  return { rect: box, viewportWidth, viewportHeight };
}

function hoverTargetFromPayload(
  payload: Record<string, unknown>,
): ReviewHoverTarget | null {
  const nodeId = typeof payload.nodeId === "string" ? payload.nodeId : null;
  const box = frameBoxFromPayload(payload);
  if (!nodeId && !box) return null;
  return {
    nodeId,
    selector:
      typeof payload.hitSelector === "string" ? payload.hitSelector : null,
    box,
  };
}

/** A frame-viewport rect in client coordinates, mapped the same way as elementPoint. */
function frameRectToClient(
  canvas: HTMLElement,
  frameRect: ReviewClientRect,
  viewport?: { width: number; height: number },
): ReviewClientRect | null {
  const iframe = canvas.querySelector<HTMLIFrameElement>(
    "iframe[data-design-preview-iframe]",
  );
  if (!iframe) return null;
  const iframeRect = iframe.getBoundingClientRect();
  const scaleX =
    iframeRect.width / Math.max(1, viewport?.width ?? iframe.clientWidth);
  const scaleY =
    iframeRect.height / Math.max(1, viewport?.height ?? iframe.clientHeight);
  return {
    left: iframeRect.left + frameRect.left * scaleX,
    top: iframeRect.top + frameRect.top * scaleY,
    width: frameRect.width * scaleX,
    height: frameRect.height * scaleY,
  };
}

/** A node's box in client coordinates, from its live element or the last reported frame rect. */
function nodeClientRect(
  canvas: HTMLElement,
  nodeId: string,
  frameGeometry?: ReviewFrameNodeGeometry,
): ReviewClientRect | null {
  const elementRect =
    findNodeElement(canvas, nodeId)?.getBoundingClientRect() ??
    frameGeometry?.rect;
  if (!elementRect) return null;
  return frameRectToClient(
    canvas,
    elementRect,
    frameGeometry
      ? {
          width: frameGeometry.viewportWidth,
          height: frameGeometry.viewportHeight,
        }
      : undefined,
  );
}

/**
 * Where a hover target is drawn. The box is the element the bridge actually hit, so it
 * wins: a node-id lookup returns the first of any repeated clones. The node lookup covers
 * a target that has no box.
 */
function hoverTargetClientRect(
  canvas: HTMLElement,
  target: ReviewHoverTarget,
  nodeGeometry: Record<string, ReviewFrameNodeGeometry>,
): ReviewClientRect | null {
  if (target.box) {
    return frameRectToClient(canvas, target.box.rect, {
      width: target.box.viewportWidth,
      height: target.box.viewportHeight,
    });
  }
  return target.nodeId
    ? nodeClientRect(canvas, target.nodeId, nodeGeometry[target.nodeId])
    : null;
}

/**
 * The overlay portals to body but is a React child of the design frame, so its
 * mouse-down and click would bubble into the frame's select handlers. Only
 * those two: stopping native propagation for mouse move or up would starve the
 * window listeners that finish a canvas pan started over the plane.
 */
function stopReviewOverlayEvent(event: { stopPropagation: () => void }) {
  event.stopPropagation();
}

/**
 * Preview-frame elements belong to another realm, so instanceof against this window's
 * HTMLElement or SVGElement is false for them. Check the shape instead.
 */
function isRenderedElement(value: unknown): value is HTMLElement | SVGElement {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as Element).nodeType === 1 &&
    typeof (value as HTMLElement).style === "object"
  );
}

/**
 * Resolves versioned source paths with their matching sibling rules and leaves
 * unversioned persisted selectors on their original native CSS semantics.
 */
function selectorElement(
  canvas: HTMLElement,
  selector: string,
): Element | null {
  const iframe = canvas.querySelector<HTMLIFrameElement>(
    "iframe[data-design-preview-iframe]",
  );
  const doc = iframe?.contentDocument;
  if (!doc) return null;
  try {
    return resolveSourceEquivalentSelector(doc, selector);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "name" in error &&
      error.name === "SyntaxError"
    ) {
      return null;
    }
    throw error;
  }
}

function selectorPoint(
  canvas: HTMLElement,
  selector: string,
): ReviewAnchorSelectorResolution {
  const iframe = canvas.querySelector<HTMLIFrameElement>(
    "iframe[data-design-preview-iframe]",
  );
  const doc = iframe?.contentDocument;
  if (!doc) return { status: "unavailable" };
  const resolution = resolveSourceEquivalentSelectorResult(doc, selector);
  if (resolution.status !== "matched") {
    return { status: resolution.status };
  }
  const point = elementPoint(canvas, resolution.element);
  return point ? { status: "matched", point } : { status: "unavailable" };
}

function elementAnchorAtPoint(
  canvas: HTMLElement,
  clientX: number,
  clientY: number,
): {
  nodeId?: string;
  targetSelector?: string;
  layerName?: string;
  tagName?: string;
  element?: Element;
} {
  const iframe = canvas.querySelector<HTMLIFrameElement>(
    "iframe[data-design-preview-iframe]",
  );
  try {
    const document = iframe?.contentDocument;
    const iframeRect = iframe?.getBoundingClientRect();
    if (!document || !iframe || !iframeRect) return {};
    const scaleX = iframe.clientWidth / Math.max(1, iframeRect.width);
    const scaleY = iframe.clientHeight / Math.max(1, iframeRect.height);
    const element =
      document
        .elementsFromPoint(
          (clientX - iframeRect.left) * scaleX,
          (clientY - iframeRect.top) * scaleY,
        )
        .find(
          (candidate) => !candidate.closest("[data-agent-native-edit-overlay]"),
        ) ?? null;
    let identifiedAncestor: Element | null = null;
    for (
      let current = element;
      current &&
      current !== document.body &&
      current !== document.documentElement;
      current = current.parentElement
    ) {
      if (current.matches(REVIEW_IDENTITY_SELECTOR)) {
        identifiedAncestor = current;
        break;
      }
    }
    const anchor =
      identifiedAncestor &&
      identifiedAncestor !== document.body &&
      identifiedAncestor !== document.documentElement
        ? identifiedAncestor
        : element;
    if (
      !anchor ||
      anchor === document.body ||
      anchor === document.documentElement
    ) {
      return {};
    }
    const nodeId =
      anchor.getAttribute("data-agent-native-node-id") ??
      anchor.getAttribute("data-code-layer-id") ??
      anchor.getAttribute("data-layer-id") ??
      anchor.getAttribute("data-builder-id") ??
      anchor.getAttribute("data-loc") ??
      anchor.getAttribute("id") ??
      undefined;
    const layerName =
      resolveLayerNameAttribute((attribute) => anchor.getAttribute(attribute))
        ?.value ?? undefined;
    const targetSelector = nodeId
      ? undefined
      : buildSourceEquivalentSelector(anchor) || undefined;
    return {
      ...(nodeId ? { nodeId } : {}),
      ...(targetSelector ? { targetSelector } : {}),
      ...(layerName ? { layerName } : {}),
      tagName: anchor.tagName.toLowerCase(),
      element: anchor,
    };
  } catch {
    return {};
  }
}

function elementRelativePoint(
  canvas: HTMLElement,
  element: Element,
  clientX: number,
  clientY: number,
): ReviewAnchorPoint | null {
  const rect = elementScreenRect(canvas, element);
  if (!rect || rect.width <= 0 || rect.height <= 0) return null;
  return {
    xPct: clampPercent(((clientX - rect.left) / rect.width) * 100),
    yPct: clampPercent(((clientY - rect.top) / rect.height) * 100),
  };
}

function anchorAtPoint(
  canvas: HTMLElement,
  clientX: number,
  clientY: number,
  boardGeometry?: ReviewBoardGeometry | null,
  screenId?: string | null,
): { anchor: DesignReviewAnchor; metadata: Record<string, unknown> } | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const xPct = ((clientX - rect.left) / rect.width) * 100;
  const yPct = ((clientY - rect.top) / rect.height) * 100;
  if (xPct < 0 || xPct > 100 || yPct < 0 || yPct > 100) return null; // i18n-ignore canvas coordinate guard
  const element = elementAnchorAtPoint(canvas, clientX, clientY);
  const attached = Boolean(element.nodeId || element.targetSelector);
  const relativePoint =
    attached && element.element
      ? elementRelativePoint(canvas, element.element, clientX, clientY)
      : null;
  const pinPoint =
    attached && element.element && relativePoint
      ? relativeElementCanvasPoint(canvas, element.element, relativePoint)
      : null;
  const point = pinPoint ?? { xPct, yPct };
  const worldPoint =
    !attached && boardGeometry
      ? boardWorldPointFromCanvasPoint({ xPct, yPct }, boardGeometry)
      : null;
  return {
    anchor: {
      ...(element.nodeId ? { nodeId: element.nodeId } : {}),
      ...(element.targetSelector ? { selector: element.targetSelector } : {}),
      ...(screenId
        ? attached
          ? { screenId }
          : { screenId, screenPoint: { xPct, yPct } }
        : {}),
      point,
      ...(pinPoint && relativePoint ? { relativePoint } : {}),
      ...(worldPoint ? { worldPoint } : {}),
    },
    metadata: {
      ...(element.layerName ? { layerName: element.layerName } : {}),
      ...(element.tagName ? { tagName: element.tagName } : {}),
      ...(element.targetSelector
        ? { targetSelector: element.targetSelector }
        : {}),
    },
  };
}

function elementScreenRect(
  canvas: HTMLElement,
  element: Element | null,
  frameGeometry?: ReviewFrameNodeGeometry,
): { left: number; top: number; width: number; height: number } | null {
  const iframe = canvas.querySelector<HTMLIFrameElement>(
    "iframe[data-design-preview-iframe]",
  );
  if (!iframe) return null;
  const iframeRect = iframe.getBoundingClientRect();
  const rect = element?.getBoundingClientRect() ?? frameGeometry?.rect;
  if (!rect || iframeRect.width <= 0 || iframeRect.height <= 0) return null;
  const scaleX =
    iframeRect.width /
    Math.max(1, frameGeometry?.viewportWidth ?? iframe.clientWidth);
  const scaleY =
    iframeRect.height /
    Math.max(1, frameGeometry?.viewportHeight ?? iframe.clientHeight);
  return {
    left: iframeRect.left + rect.left * scaleX,
    top: iframeRect.top + rect.top * scaleY,
    width: rect.width * scaleX,
    height: rect.height * scaleY,
  };
}

function relativeElementCanvasPoint(
  canvas: HTMLElement,
  element: Element | null,
  relativePoint: ReviewAnchorPoint,
  frameGeometry?: ReviewFrameNodeGeometry,
): ReviewAnchorPoint | null {
  const rect = elementScreenRect(canvas, element, frameGeometry);
  if (!rect) return null;
  const canvasRect = canvas.getBoundingClientRect();
  if (canvasRect.width <= 0 || canvasRect.height <= 0) return null;
  return {
    xPct: clampPercent(
      ((rect.left + (rect.width * relativePoint.xPct) / 100 - canvasRect.left) /
        canvasRect.width) *
        100,
    ),
    yPct: clampPercent(
      ((rect.top + (rect.height * relativePoint.yPct) / 100 - canvasRect.top) /
        canvasRect.height) *
        100,
    ),
  };
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value));
}

function boardWorldPointFromCanvasPoint(
  point: ReviewAnchorPoint,
  geometry: ReviewBoardGeometry,
): ReviewAnchorWorldPoint | null {
  if (
    !Number.isFinite(geometry.x) ||
    !Number.isFinite(geometry.y) ||
    !Number.isFinite(geometry.width) ||
    !Number.isFinite(geometry.height) ||
    geometry.width <= 0 ||
    geometry.height <= 0
  ) {
    return null;
  }
  return {
    x: geometry.x + (point.xPct / 100) * geometry.width,
    y: geometry.y + (point.yPct / 100) * geometry.height,
  };
}

function canvasPointFromBoardWorldPoint(
  point: ReviewAnchorWorldPoint,
  geometry: ReviewBoardGeometry,
): ReviewAnchorPoint | null {
  if (
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y) ||
    geometry.width <= 0 ||
    geometry.height <= 0
  ) {
    return null;
  }
  return {
    xPct: clampPercent(((point.x - geometry.x) / geometry.width) * 100),
    yPct: clampPercent(((point.y - geometry.y) / geometry.height) * 100),
  };
}

function boardWorldRegionFromCanvasRegion(
  region: ReviewAnchorRegion,
  geometry: ReviewBoardGeometry,
): ReviewAnchorWorldRegion | null {
  if (geometry.width <= 0 || geometry.height <= 0) return null;
  return {
    x: geometry.x + (region.xPct / 100) * geometry.width,
    y: geometry.y + (region.yPct / 100) * geometry.height,
    width: (region.widthPct / 100) * geometry.width,
    height: (region.heightPct / 100) * geometry.height,
  };
}

function canvasRegionFromBoardWorldRegion(
  region: ReviewAnchorWorldRegion,
  geometry: ReviewBoardGeometry,
): ReviewAnchorRegion | null {
  if (geometry.width <= 0 || geometry.height <= 0) return null;
  const xPct = clampPercent(((region.x - geometry.x) / geometry.width) * 100);
  const yPct = clampPercent(((region.y - geometry.y) / geometry.height) * 100);
  const widthPct = Math.min(
    100 - xPct,
    Math.max(0, (region.width / geometry.width) * 100),
  );
  const heightPct = Math.min(
    100 - yPct,
    Math.max(0, (region.height / geometry.height) * 100),
  );
  return widthPct > 0 && heightPct > 0
    ? { xPct, yPct, widthPct, heightPct }
    : null;
}

export function materializeBoardReviewAnchor(
  anchor: unknown,
  geometry: ReviewBoardGeometry | null | undefined,
): DesignReviewAnchor | null {
  const parsed = parseReviewAnchor(anchor);
  if (!parsed || !geometry) return parsed;
  const next = { ...parsed };
  if (!next.worldPoint) {
    const worldPoint = boardWorldPointFromCanvasPoint(next.point, geometry);
    if (worldPoint) next.worldPoint = worldPoint;
  }
  if (next.region && !next.worldRegion) {
    const worldRegion = boardWorldRegionFromCanvasRegion(next.region, geometry);
    if (worldRegion) next.worldRegion = worldRegion;
  }
  return next;
}

function regionBetween(
  canvasRect: DOMRect,
  start: { x: number; y: number },
  end: { x: number; y: number },
): ReviewAnchorRegion | null {
  if (canvasRect.width <= 0 || canvasRect.height <= 0) return null;
  const left = clampPercent(
    ((Math.min(start.x, end.x) - canvasRect.left) / canvasRect.width) * 100,
  );
  const top = clampPercent(
    ((Math.min(start.y, end.y) - canvasRect.top) / canvasRect.height) * 100,
  );
  const right = clampPercent(
    ((Math.max(start.x, end.x) - canvasRect.left) / canvasRect.width) * 100,
  );
  const bottom = clampPercent(
    ((Math.max(start.y, end.y) - canvasRect.top) / canvasRect.height) * 100,
  );
  const widthPct = right - left;
  const heightPct = bottom - top;
  if (widthPct <= 0 || heightPct <= 0) return null;
  return { xPct: left, yPct: top, widthPct, heightPct };
}

/** The pin a kept new-comment draft sits on, when Design wrote it. */
function storedReviewDraftPin(
  context: unknown,
): Pick<ReviewDraftPin, "id" | "anchor" | "metadata"> | null {
  if (!context || typeof context !== "object") return null;
  const pin = (context as { pin?: unknown }).pin;
  if (!pin || typeof pin !== "object") return null;
  const { id, anchor, metadata } = pin as Record<string, unknown>;
  const parsed = parseReviewAnchor(anchor);
  if (typeof id !== "string" || !parsed) return null;
  return {
    id,
    anchor: parsed,
    metadata:
      metadata && typeof metadata === "object" && !Array.isArray(metadata)
        ? (metadata as Record<string, unknown>)
        : {},
  };
}

function reviewAgentAttachments(attachments: readonly ReviewCommentImage[]) {
  return attachments.map(({ url, name, contentType }) => ({
    type: "image",
    name,
    url,
    ...(contentType ? { contentType } : {}),
  }));
}

// Everything here is portaled to <body> above the editor's stacking context,
// so sidebars, the top bar and the bottom toolbar that overlap the canvas
// would otherwise be painted over.
const WORKING_AREA_CHROME_SELECTOR =
  '[data-design-chrome-region="left-shell"], [data-design-chrome-region="right-panel"], [data-design-chrome-region="top-bar"]';
const BOTTOM_TOOLBAR_SELECTOR = "[data-design-bottom-toolbar]";
const BOTTOM_CHROME_SELECTOR = `${BOTTOM_TOOLBAR_SELECTOR}, [data-design-ask-agent-bar]`;
const TOOL_HINT_SELECTOR = "[data-design-tool-hint]";
function placementPlaneClipPath(
  plane: Pick<DOMRect, "left" | "top" | "width" | "height">,
): string | undefined {
  const rects = (selector: string, toBottom: boolean) =>
    Array.from(document.querySelectorAll(selector), (element) => {
      const { left, top, right, bottom, width, height } =
        element.getBoundingClientRect();
      return width > 0 && height > 0
        ? [{ left, top, right, bottom, toBottom }]
        : [];
    }).flat();
  return reviewPlaneClipPath(plane, [
    ...rects(BOTTOM_CHROME_SELECTOR, true),
    ...rects(TOOL_HINT_SELECTOR, false),
  ]);
}

const CAMERA_SETTLE_RESCAN_MS = 150;
const PLACEMENT_CENTER = { x: 50, y: 50 };
// The Pin comment tool, which the label cannot find: it is translated.
const COMMENT_TOOL_SELECTOR = `${BOTTOM_TOOLBAR_SELECTOR} [data-design-toolbar-group="comment"] button`;
const MAIN_SURFACE_SELECTOR =
  ".agent-sidebar-main-surface, .agent-layout-main-surface";
const OPEN_REVIEW_OVERLAY_SELECTOR =
  ':is([data-review-popover][role="menu"], [role="alertdialog"]):is([data-state="open"], [data-open])';
// Shared by every mounted surface, which all hear the same keydown.
const overlayEscapes = new WeakSet<Event>();
const ownedEscapes = new WeakSet<Event>();

// Where focus goes once the card or draft that held it is gone.
interface ReviewFocusReturn {
  // The pin the card belongs to; null for a draft, which has no pin yet.
  threadId: string | null;
  // The overlay's pins in DOM order when the card closed. A deleted thread's
  // pin is already unmounted by the time focus moves, so its neighbors are
  // read from here.
  pinOrder: readonly string[];
}

function pinThreadIdsInDomOrder(
  pins: ReadonlyMap<string, HTMLElement>,
): string[] {
  return [...pins]
    .sort(([, a], [, b]) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    .map(([threadId]) => threadId);
}

// The next pin after the dismissed one, else the previous. A draft sits after
// every pin, so it lands on the last.
function nearestPin(
  { threadId, pinOrder }: ReviewFocusReturn,
  pins: ReadonlyMap<string, HTMLElement>,
): HTMLElement | null {
  const at = threadId === null ? -1 : pinOrder.indexOf(threadId);
  const after = at === -1 ? [] : pinOrder.slice(at + 1);
  const before = (at === -1 ? [...pinOrder] : pinOrder.slice(0, at)).reverse();
  for (const id of [...after, ...before]) {
    const pin = pins.get(id);
    if (pin) return pin;
  }
  return null;
}

// Focus that the dismissed card or its confirmation dialog left on a control
// about to unmount is lost; focus anywhere else is the user's own.
function focusIsLost(active: Element | null): boolean {
  return (
    active === null ||
    active === document.body ||
    active.closest('[role="alertdialog"]') !== null
  );
}

function workingAreaRect(
  bounds: Pick<DOMRect, "left" | "top" | "right" | "bottom">,
): Pick<DOMRect, "left" | "top" | "width" | "height"> {
  let left = bounds.left;
  let top = bounds.top;
  let right = bounds.right;
  const bottom = bounds.bottom;
  document.querySelectorAll(WORKING_AREA_CHROME_SELECTOR).forEach((el) => {
    // Popovers tagged as inspector content float beside the panel, not in it.
    if (el.closest(".popover-positioner")) return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const region = el.getAttribute("data-design-chrome-region");
    if (region === "top-bar") top = Math.max(top, r.bottom);
    else if (region === "left-shell") left = Math.max(left, r.right);
    else if (region === "right-panel") right = Math.min(right, r.left);
  });
  return {
    left,
    top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

// The canvas element can be a single screen frame, so the region is bounded by
// the app's main surface (which excludes the agent sidebar), not the canvas.
function reviewVisibleRegion(canvas: HTMLElement): ReviewVisibleRegion {
  const surface = canvas.closest(MAIN_SURFACE_SELECTOR);
  const area = workingAreaRect(
    surface
      ? surface.getBoundingClientRect()
      : {
          left: 0,
          top: 0,
          right: window.innerWidth,
          bottom: window.innerHeight,
        },
  );
  let bottomNotch: ReviewVisibleRegion["bottomNotch"] = null;
  document.querySelectorAll(BOTTOM_CHROME_SELECTOR).forEach((element) => {
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    bottomNotch = bottomNotch
      ? {
          left: Math.min(bottomNotch.left, rect.left),
          right: Math.max(bottomNotch.right, rect.right),
          top: Math.min(bottomNotch.top, rect.top),
        }
      : { left: rect.left, right: rect.right, top: rect.top };
  });
  return { ...area, bottomNotch };
}

export function ReviewCanvasPins({
  active,
  hidden: hiddenProp = false,
  onClose,
  canvasSelector,
  showPlacementPlane = true,
  resourceType,
  resourceId,
  targetId,
  screenId,
  boardGeometry,
  onFocusBoardPoint,
  onPanToReveal,
  currentUserEmail,
  pinRequest,
  canPost,
  canResolve,
  recordSourceAnchors = false,
  focusRequest,
  onDispatchCommentToAgent,
  onSendThreadToAgent,
  sendingThreadId,
  onActiveThreadChange,
  sourceType = "inline",
  sourceVersionHash,
  repromptDraftRequest,
  onRepromptDraftConsumed,
}: ReviewCanvasPinsProps) {
  const booting = useDesignBooting();
  const hidden = hiddenProp || booting;
  const screenAnchorId =
    targetId !== null && !boardGeometry ? (screenId ?? targetId) : null;
  const t = useT();
  const frameElements = useFrameElements(targetId);
  const allFrameElements = useAllFrameElements();
  const frameRunId = useFrameCaptureRunId(targetId);
  const { data: appRuns } = useActionQuery<{
    runs: Array<{ id: string; finishedAt: string | null }>;
  }>(
    APP_RUN_ACTIONS.list,
    { designId: resourceId, limit: APP_RUNS_SHOWN },
    { enabled: recordSourceAnchors },
  );
  const liveRunId = appRuns?.runs[0]?.id ?? null;
  const comments = useReviewComments(
    {
      resourceType,
      resourceId,
      targetId: frameElements || recordSourceAnchors ? null : targetId,
      includeResolved: true,
      newestFirst: true,
      limit: 500,
    },
    {
      enabled: Boolean(!hidden && resourceType && resourceId),
    },
  );
  const {
    people: peopleMentionOptions,
    searching: mentionSearching,
    failed: mentionFailed,
    onMentionQueryChange,
  } = useReviewMentionPeople();
  const reviewAgentController = useReviewAgent();
  // Only editors get agent features; the server refuses everyone else too.
  const reviewAgent =
    canResolve && reviewAgentController?.enabled ? reviewAgentController : null;
  const mentionOptions = useMemo<readonly ReviewMentionOption[]>(
    () => [...peopleMentionOptions, ...(reviewAgent?.mentionOptions ?? [])],
    [peopleMentionOptions, reviewAgent?.mentionOptions],
  );
  const createComment = useCreateReviewComment();
  const reportReviewComment = useReportReviewComment();
  const deleteComment = useDeleteReviewComment();
  const reactToComment = useReactToReviewComment();
  const replyComment = useReplyReviewComment();
  const resolveThread = useResolveReviewThread();
  const setUnread = useSetReviewThreadUnread();
  const updateComment = useUpdateReviewComment();
  const [canvas, setCanvas] = useState<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [layoutTick, setLayoutTick] = useState(0);
  const [draftPin, setDraftPin] = useState<ReviewDraftPin | null>(null);
  const [draftAttachments, setDraftAttachments] = useState<
    ReviewCommentImage[]
  >([]);
  const [draftComposerOpen, setDraftComposerOpen] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const {
    settings: { showResolvedComments },
  } = useViewSettings({ enabled: Boolean(currentUserEmail) });
  const onActiveThreadChangeRef = useRef(onActiveThreadChange);
  onActiveThreadChangeRef.current = onActiveThreadChange;
  const emittedThreadIdRef = useRef<string | null>(null);
  useReviewAgentSurface(
    Boolean(reviewAgent) &&
      !hidden &&
      (active || draftComposerOpen || activeThreadId !== null),
  );
  const reporterId = useId();
  const activeThreadIdRef = useRef(activeThreadId);
  activeThreadIdRef.current = activeThreadId;
  const pinElementsRef = useRef(new Map<string, HTMLButtonElement>());
  const focusFallbackRef = useRef<HTMLSpanElement | null>(null);
  const focusReturnRef = useRef<ReviewFocusReturn | null>(null);
  const [draftMentions, setDraftMentions] = useState<ReviewMention[]>([]);
  const [editCandidate, setEditCandidate] = useState<ReviewComment | null>(
    null,
  );
  // The revision an edit goes against once its author has been told the
  // comment changed meanwhile, so saving again replaces it instead of being
  // refused again. Kept for the edit it came from only.
  const [editRevision, setEditRevision] = useState<{
    comment: ReviewComment;
    revision: number;
  } | null>(null);
  // Each box keeps its draft in the browser, so a reload doesn't lose it: a
  // reply per thread, an edit per comment, and a new pin per screen, apart
  // for each account.
  const { session } = useSession();
  const sessionOrgId = session?.orgId;
  const draftScope = useMemo<ReviewCommentDraftScope>(
    () => ({
      resourceType,
      resourceId,
      userEmail: currentUserEmail,
      orgId: sessionOrgId,
    }),
    [currentUserEmail, resourceId, resourceType, sessionOrgId],
  );
  const replyDraftState = useReviewCommentDraft(
    draftScope,
    activeThreadId ? `reply:${activeThreadId}` : null,
  );
  const {
    text: replyDraft,
    mentions: replyMentions,
    images: replyAttachments,
  } = replyDraftState.draft;
  const editInitial = useMemo(
    () =>
      editCandidate
        ? {
            text: editCandidate.body,
            mentions: [...editCandidate.mentions],
            images: reviewCommentImages(editCandidate),
          }
        : undefined,
    [editCandidate],
  );
  const editDraftState = useReviewCommentDraft(
    draftScope,
    editCandidate ? `edit:${editCandidate.id}` : null,
    editInitial,
  );
  const {
    text: editDraft,
    mentions: editMentions,
    images: editImages,
  } = editDraftState.draft;
  // Attachments the card doesn't show still count toward the server's five,
  // so an edit keeps them and leaves room only for the rest.
  const editHiddenAttachments = useMemo(
    () => (editCandidate ? reviewCommentHiddenAttachments(editCandidate) : []),
    [editCandidate],
  );
  const newDraftState = useReviewCommentDraft(
    draftScope,
    `new:${JSON.stringify([targetId, screenAnchorId])}`,
  );
  const newDraftRef = useRef(newDraftState);
  newDraftRef.current = newDraftState;
  const draftPinRef = useRef(draftPin);
  draftPinRef.current = draftPin;
  // The pin open when the screen changed belongs to the screen before, so it
  // is never saved under the next one's draft.
  const leftDraftPinRef = useRef<ReviewDraftPin | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<ReviewComment | null>(
    null,
  );
  // Deleting a reply leaves the card open, and the menu that held focus is gone.
  const focusCardAfterDeleteRef = useRef(false);
  const [optimisticAnchors, setOptimisticAnchors] = useState<
    Record<string, DesignReviewAnchor>
  >({});
  const [optimisticUnread, setOptimisticUnread] = useState<
    Record<string, boolean>
  >({});
  const [regionPreview, setRegionPreview] = useState<ReviewAnchorRegion | null>(
    null,
  );
  const [expandedClusterKey, setExpandedClusterKey] = useState<string | null>(
    null,
  );
  const [draftMode, setDraftMode] = useState<"comment" | "reprompt">("comment");
  const [pendingRepromptId, setPendingRepromptId] = useState<string | null>(
    null,
  );
  const [agentSubmitting, setAgentSubmitting] = useState(false);
  const [frameNodeGeometry, setFrameNodeGeometry] = useState<
    Record<string, ReviewFrameNodeGeometry>
  >({});
  const [frameSelectorGeometry, setFrameSelectorGeometry] = useState<
    Record<string, ReviewFrameNodeGeometry>
  >({});
  const [hoverTarget, setHoverTarget] = useState<ReviewHoverTarget | null>(
    null,
  );
  const hoverTargetRef = useRef<ReviewHoverTarget | null>(null);
  const hoverPointerRef = useRef<{ x: number; y: number } | null>(null);
  const hoverFrameRef = useRef<number | null>(null);
  const hoverRequestRef = useRef(0);
  const selectorRequestRef = useRef(0);
  const lastFocusNonceRef = useRef<number | null>(null);
  const pendingFocusNonceRef = useRef<number | null>(null);
  const migratedBoardAnchorIdsRef = useRef<Set<string>>(new Set());
  const migrationInFlightRef = useRef(false);
  const lastRepromptDraftNonceRef = useRef<number | null>(null);
  const autoSubmitRepromptPinIdRef = useRef<string | null>(null);
  const lastPinRequestNonceRef = useRef<number | null>(null);
  const frameCallbacksRef = useRef<
    Map<string, (payload: Record<string, unknown>) => void>
  >(new Map());
  const placementRef = useRef<HTMLButtonElement | null>(null);
  const placementInvokerRef = useRef<HTMLElement | null>(null);
  const keyboardDraftRef = useRef(false);
  const [cursor, setCursor] = useState(PLACEMENT_CENTER);
  const placementDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
  } | null>(null);
  const suppressPlacementClickRef = useRef(false);

  const cancelPlacement = useCallback(() => {
    const drag = placementDragRef.current;
    placementDragRef.current = null;
    setRegionPreview(null);
    if (!drag) return;
    suppressPlacementClickRef.current = true;
    const plane = placementRef.current;
    if (plane?.hasPointerCapture(drag.pointerId)) {
      plane.releasePointerCapture(drag.pointerId);
    }
  }, []);

  const cancelDraft = useCallback(() => {
    setDraftPin(null);
    setDraftAttachments([]);
    setDraftMentions([]);
    cancelPlacement();
    setDraftComposerOpen(false);
    setDraftMode("comment");
    setPendingRepromptId(null);
  }, [cancelPlacement]);

  useEffect(() => {
    const onRepromptSettled = (event: Event) => {
      const detail = (event as CustomEvent<{ repromptId?: string }>).detail;
      if (!pendingRepromptId || detail?.repromptId !== pendingRepromptId)
        return;
      cancelDraft();
      onClose();
    };
    window.addEventListener(NODE_REPROMPT_PRESENTED_EVENT, onRepromptSettled);
    window.addEventListener(NODE_REPROMPT_RESOLVED_EVENT, onRepromptSettled);
    const onRepromptPreviewFailed = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          fileId?: string;
          reason?: string;
          repromptId?: string;
        }>
      ).detail;
      if (
        detail?.repromptId !== pendingRepromptId ||
        detail.fileId !== targetId
      ) {
        return;
      }
      setPendingRepromptId(null);
      toast.add({
        type: "error",
        title: t(
          detail.reason === "target-unresolved"
            ? "designEditor.nodeRewrite.previewTargetUnavailable"
            : "designEditor.nodeRewrite.previewFailed",
        ),
      });
    };
    window.addEventListener(
      NODE_REPROMPT_PREVIEW_FAILED_EVENT,
      onRepromptPreviewFailed,
    );
    return () => {
      window.removeEventListener(
        NODE_REPROMPT_PRESENTED_EVENT,
        onRepromptSettled,
      );
      window.removeEventListener(
        NODE_REPROMPT_RESOLVED_EVENT,
        onRepromptSettled,
      );
      window.removeEventListener(
        NODE_REPROMPT_PREVIEW_FAILED_EVENT,
        onRepromptPreviewFailed,
      );
    };
  }, [cancelDraft, onClose, pendingRepromptId, t, targetId]);

  const coveredTargets = useReviewOverlayTargets();
  useEffect(() => {
    if (targetId === null || hidden || !canvas) return;
    return registerReviewOverlayTarget(targetId);
  }, [canvas, hidden, targetId]);
  // A null `targetId` is dropped from the GET query, so the board's list arrives
  // with every screen's threads. A screen with its own overlay draws its own
  // threads; the board draws only the rest, or each pin would show twice.
  const [liveElements, setLiveElements] = useState<Record<
    string,
    CapturedElement
  > | null>(null);
  const hasPinsFromFrames = useMemo(
    () =>
      recordSourceAnchors &&
      targetId !== null &&
      (comments.data?.comments ?? []).some(
        (comment) =>
          comment.targetId !== targetId &&
          !comment.parentCommentId &&
          parseReviewAnchor(comment.anchor)?.sourceAnchor,
      ),
    [comments.data?.comments, recordSourceAnchors, targetId],
  );
  const liveIndex = useMemo(
    () => (liveElements ? indexFrameElements(liveElements) : null),
    [liveElements],
  );
  const frameIndex = useMemo(
    () => (frameElements ? indexFrameElements({ ...frameElements }) : null),
    [frameElements],
  );
  const boardFrameIndexes = useMemo(
    () =>
      targetId === null
        ? Object.values(allFrameElements).map((elements) =>
            indexFrameElements({ ...elements }),
          )
        : [],
    [allFrameElements, targetId],
  );
  const { threads, hiddenPinCount } = useMemo(() => {
    const all = comments.data?.comments ?? [];
    const onFrame = new Map<string, Record<string, unknown>>();
    const drawnOnAFrame = new Set<string>();
    let hidden = 0;
    if (targetId === null && boardFrameIndexes.length > 0) {
      for (const comment of all) {
        if (comment.parentCommentId) continue;
        if (
          boardFrameIndexes.some(
            (index) =>
              anchorOnFrame(comment.anchor, index).status === "on-frame",
          )
        ) {
          drawnOnAFrame.add(comment.threadId);
        }
      }
    }
    const placeIndex = frameIndex ?? liveIndex;
    if (targetId !== null && placeIndex) {
      for (const comment of all) {
        if (comment.targetId === targetId || comment.parentCommentId) continue;
        const result = anchorOnFrame(comment.anchor, placeIndex);
        if (result.status === "on-frame") {
          onFrame.set(comment.threadId, result.anchor);
        } else if (
          result.status === "missing" ||
          (!frameIndex && parseReviewAnchor(comment.anchor)?.sourceAnchor)
        ) {
          hidden += 1;
        }
      }
    }
    return {
      hiddenPinCount: hidden,
      threads: buildReviewThreads(
        all.flatMap((comment) => {
          const anchor = onFrame.get(comment.threadId);
          if (anchor) {
            return [comment.parentCommentId ? comment : { ...comment, anchor }];
          }
          if (drawnOnAFrame.has(comment.threadId)) return [];
          const own =
            targetId === null
              ? comment.targetId === null ||
                !coveredTargets.has(comment.targetId)
              : comment.targetId === targetId;
          return own ? [comment] : [];
        }),
      ),
    };
  }, [
    boardFrameIndexes,
    comments.data?.comments,
    coveredTargets,
    frameIndex,
    liveIndex,
    targetId,
  ]);
  const discussion = comments.data?.discussion;
  const normalizedCurrentUserEmail =
    currentUserEmail?.trim().toLowerCase() || null;
  const threadIsUnread = useCallback(
    (threadId: string) =>
      optimisticUnread[threadId] ??
      discussion?.threadPreferences[threadId]?.unread ??
      false,
    [discussion?.threadPreferences, optimisticUnread],
  );
  const pinPositionFor = useCallback(
    (threadId: string | null, anchor: unknown): ReviewPinPosition | null => {
      const effectiveAnchor =
        (threadId && optimisticAnchors[threadId]) || anchor;
      const parsed =
        targetId === null && boardGeometry
          ? materializeBoardReviewAnchor(effectiveAnchor, boardGeometry)
          : parseReviewAnchor(effectiveAnchor);
      if ((parsed?.nodeId || parsed?.selector) && canvas) {
        const nodeId = parsed.nodeId;
        const nodeElement = nodeId ? findNodeElement(canvas, nodeId) : null;
        // A repeated data-loc resolves to no node element; the saved selector names this instance.
        const element =
          nodeElement ??
          (parsed.selector ? selectorElement(canvas, parsed.selector) : null);
        const nodeGeometry = nodeId ? frameNodeGeometry[nodeId] : undefined;
        const frameGeometry = element
          ? nodeElement
            ? nodeGeometry
            : undefined
          : (nodeGeometry ??
            (parsed.selector
              ? frameSelectorGeometry[parsed.selector]
              : undefined));
        const point = relativeElementCanvasPoint(
          canvas,
          element,
          parsed.relativePoint ?? NODE_PIN_ANCHOR,
          frameGeometry,
        );
        if (point) {
          return {
            point,
            source:
              nodeElement || (!element && nodeGeometry)
                ? ("node" as const)
                : ("selector" as const),
          };
        }
      }
      if (parsed?.worldPoint && boardGeometry) {
        const point = canvasPointFromBoardWorldPoint(
          parsed.worldPoint,
          boardGeometry,
        );
        if (point) return { point, source: "point" };
      }
      const fallback = getReviewPinPosition(effectiveAnchor, screenAnchorId);
      return fallback && (parsed?.nodeId || parsed?.selector)
        ? { ...fallback, source: "point" as const }
        : fallback;
    },
    [
      boardGeometry,
      canvas,
      frameNodeGeometry,
      frameSelectorGeometry,
      optimisticAnchors,
      screenAnchorId,
      targetId,
    ],
  );
  const react = useCallback(
    (commentId: string, reaction: string, active: boolean) => {
      if (!discussion?.canReact || reactToComment.isPending) return;
      reactToComment.mutate(
        {
          resourceType,
          resourceId,
          commentId,
          reaction,
          active,
        },
        {
          onError: (error) =>
            reportWriteFailure(error, { label: t("review.replyFailed") }),
        },
      );
    },
    [discussion?.canReact, reactToComment, resourceId, resourceType, t],
  );
  // Several overlays can be mounted at once and share one callback, so every
  // report carries this overlay's id: closing or unmounting here withdraws only
  // this overlay's thread, never one another overlay has open.
  useEffect(() => {
    if (emittedThreadIdRef.current === activeThreadId) return;
    emittedThreadIdRef.current = activeThreadId;
    onActiveThreadChangeRef.current?.(activeThreadId, reporterId);
  }, [activeThreadId, reporterId]);
  useEffect(
    () => () => {
      if (emittedThreadIdRef.current === null) return;
      emittedThreadIdRef.current = null;
      onActiveThreadChangeRef.current?.(null, reporterId);
    },
    [reporterId],
  );
  const closeActiveThread = useCallback(() => {
    setActiveThreadId(null);
    setEditCandidate(null);
  }, []);
  const focusReturnTo = useCallback(
    (threadId: string | null): ReviewFocusReturn => ({
      threadId,
      pinOrder: pinThreadIdsInDomOrder(pinElementsRef.current),
    }),
    [],
  );
  // Closing from the card itself (close button, Escape, delete, resolve) hands
  // focus back to the pin it belongs to; clicking elsewhere leaves focus there.
  const dismissActiveThread = useCallback(() => {
    if (activeThreadIdRef.current !== null) {
      focusReturnRef.current = focusReturnTo(activeThreadIdRef.current);
    }
    closeActiveThread();
  }, [closeActiveThread, focusReturnTo]);
  const dismissDraft = useCallback(() => {
    focusReturnRef.current = focusReturnTo(null);
    // Dismissing a new comment discards it. A reprompt never kept one, even
    // once a failed send leaves it in comment mode, so the comment kept for
    // the screen stays.
    if (
      draftMode === "comment" &&
      draftPinRef.current?.metadata.mode !== "reprompt"
    )
      newDraftRef.current.clear();
    cancelDraft();
  }, [cancelDraft, draftMode, focusReturnTo]);
  useEffect(() => {
    if (activeThreadId !== null || draftComposerOpen) return;
    const target = focusReturnRef.current;
    focusReturnRef.current = null;
    if (!target) return;
    const pins = pinElementsRef.current;
    const pin =
      target.threadId === null ? undefined : pins.get(target.threadId);
    if (pin) {
      pin.focus({ preventScroll: true });
      return;
    }
    if (!focusIsLost(document.activeElement)) return;
    (
      (target.threadId === null && keyboardDraftRef.current
        ? placementRef.current
        : null) ??
      nearestPin(target, pins) ??
      focusFallbackRef.current ??
      document.querySelector<HTMLElement>(COMMENT_TOOL_SELECTOR)
    )?.focus({ preventScroll: true });
  }, [activeThreadId, draftComposerOpen]);
  const copyThreadLink = useCallback(
    async (thread: ReviewThread) => {
      if (!navigator.clipboard) {
        toast.add({ type: "error", title: t("review.copyLinkFailed") });
        return;
      }
      const link = new URL(window.location.href);
      link.hash = `comment=${encodeURIComponent(thread.root.threadId)}`;
      try {
        await navigator.clipboard.writeText(link.toString());
        toast.add({ type: "success", title: t("review.linkCopied") });
      } catch {
        toast.add({ type: "error", title: t("review.copyLinkFailed") });
      }
    },
    [t],
  );
  const setThreadUnread = useCallback(
    (thread: ReviewThread, unread: boolean) => {
      if (!discussion?.canSetThreadPreferences || setUnread.isPending) return;
      const threadId = thread.root.threadId;
      const previousOptimisticUnread = optimisticUnread[threadId];
      setOptimisticUnread((current) => ({ ...current, [threadId]: unread }));
      setUnread.mutate(
        {
          resourceType,
          resourceId,
          threadId,
          unread,
        },
        {
          onSuccess: () => {
            setOptimisticUnread((current) => {
              if (!(threadId in current)) return current;
              const next = { ...current };
              delete next[threadId];
              return next;
            });
          },
          onError: (error) => {
            setOptimisticUnread((current) => {
              if (previousOptimisticUnread !== undefined) {
                return { ...current, [threadId]: previousOptimisticUnread };
              }
              const next = { ...current };
              delete next[threadId];
              return next;
            });
            reportWriteFailure(error, { label: t("review.postFailed") });
          },
        },
      );
    },
    [
      discussion?.canSetThreadPreferences,
      resourceId,
      resourceType,
      setUnread,
      optimisticUnread,
      t,
    ],
  );
  const submitEdit = useCallback(() => {
    const comment = editCandidate;
    const body = editDraft.trim();
    if (!comment || (!body && !editImages.length) || updateComment.isPending)
      return;
    // Once the author has been told the comment changed, the save goes
    // against the comment as it is now, as soon as the list has it.
    const latest =
      editRevision?.comment === comment
        ? comments.data?.comments.find((item) => item.id === comment.id)
        : undefined;
    const base =
      latest && latest.revision === editRevision?.revision ? latest : comment;
    // Images go only when they changed. The edit's changes then apply to the
    // comment's images as they are now, so it never drops ones the card
    // doesn't show or ones changed since it opened.
    const imagesChanged =
      JSON.stringify(editImages) !==
      JSON.stringify(reviewCommentImages(comment));
    const sentDraft = editDraftState;
    updateComment.mutate(
      {
        resourceType,
        resourceId,
        commentId: comment.id,
        body,
        mentions: editMentions,
        ...(imagesChanged
          ? {
              attachments: reviewCommentEditAttachments(
                comment,
                base,
                editImages,
              ),
            }
          : {}),
        // The edit is of the comment as it was opened, so a newer one refuses it.
        ...(base.revision !== undefined
          ? { expectedRevision: base.revision }
          : {}),
      },
      {
        onSuccess: () => {
          sentDraft.clear();
          setEditCandidate(null);
        },
        onError: (error) => {
          // The draft stays, and saving again goes against the comment as it
          // is now.
          const currentRevision = revisionConflictRevision(error);
          if (currentRevision !== null) {
            setEditRevision({ comment, revision: currentRevision });
            toast.add({ type: "error", title: t("review.editChanged") });
            return;
          }
          reportWriteFailure(error, { label: t("review.postFailed") });
        },
      },
    );
  }, [
    comments.data?.comments,
    editCandidate,
    editDraft,
    editDraftState,
    editImages,
    editMentions,
    editRevision,
    resourceId,
    resourceType,
    t,
    updateComment,
  ]);

  useEffect(() => {
    if (!activeThreadId) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-review-popover]"))
        return;
      closeActiveThread();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", onPointerDown, true);
  }, [activeThreadId, closeActiveThread]);

  useEffect(() => {
    if (!canvasSelector) {
      setCanvas(null);
      return;
    }
    const findCanvas = () => {
      setCanvas(document.querySelector(canvasSelector) as HTMLElement | null);
    };
    findCanvas();
    const timer = window.setTimeout(findCanvas, 60);
    return () => window.clearTimeout(timer);
  }, [canvasSelector, targetId]);

  useEffect(() => {
    if (!canvas) return;
    const handleMessage = (event: MessageEvent) => {
      const iframe = canvas.querySelector<HTMLIFrameElement>(
        "iframe[data-design-preview-iframe]",
      );
      if (!iframe || event.source !== iframe.contentWindow || !event.data)
        return;
      if (event.data.type === "agent-native:review-layout") {
        setLayoutTick((current) => current + 1);
        return;
      }
      if (event.data.type === "agent-native:review-node-rects-result") {
        const viewportWidth = Number(event.data.viewportWidth);
        const viewportHeight = Number(event.data.viewportHeight);
        const rects = event.data.rects;
        if (
          !rects ||
          typeof rects !== "object" ||
          !Number.isFinite(viewportWidth) ||
          !Number.isFinite(viewportHeight)
        ) {
          return;
        }
        const next: Record<string, ReviewFrameNodeGeometry> = {};
        for (const [nodeId, rawRect] of Object.entries(rects)) {
          if (!rawRect || typeof rawRect !== "object") continue;
          const rect = rawRect as Record<string, unknown>;
          const left = Number(rect.left);
          const top = Number(rect.top);
          const width = Number(rect.width);
          const height = Number(rect.height);
          if (![left, top, width, height].every(Number.isFinite)) continue;
          next[nodeId] = {
            rect: { left, top, width, height },
            viewportWidth,
            viewportHeight,
          };
        }
        setFrameNodeGeometry(next);
        return;
      }
      const correlationId = event.data.correlationId;
      if (typeof correlationId !== "string") return;
      const callback = frameCallbacksRef.current.get(correlationId);
      if (!callback) return;
      frameCallbacksRef.current.delete(correlationId);
      callback(event.data as Record<string, unknown>);
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [canvas]);

  // An open composer or thread keeps its element highlighted; otherwise the highlight follows the pointer.
  const popoverNodeId = useMemo(() => {
    if (draftPin) {
      return (
        resolveReviewAnchor(draftPin.anchor, () => null)?.anchor.nodeId ?? null
      );
    }
    const thread = threads.find(
      (candidate) => candidate.root.threadId === activeThreadId,
    );
    return thread
      ? (resolveReviewAnchor(thread.root.anchor, () => null)?.anchor.nodeId ??
          null)
      : null;
  }, [activeThreadId, draftPin, threads]);
  const popoverKey = draftPin
    ? `draft:${draftPin.id}`
    : activeThreadId
      ? `thread:${activeThreadId}`
      : null;
  const popoverOpen = popoverKey !== null;
  // The pointer moves onto the popover, which clears the hover; keep what it was over when this popover opened.
  const [popoverHover, setPopoverHover] = useState<{
    key: string;
    target: ReviewHoverTarget | null;
  } | null>(null);
  // The popover is about its anchor, so a stored selector wins over the pointer; the
  // hover is the fallback for a draft that has not saved one yet.
  const popoverAnchorSelector = draftPin
    ? (draftPin.anchor.selector ?? null)
    : (() => {
        const thread = threads.find(
          (candidate) => candidate.root.threadId === activeThreadId,
        );
        return thread
          ? (resolveReviewAnchor(thread.root.anchor, () => null)?.anchor
              .selector ?? null)
          : null;
      })();
  useEffect(() => {
    // Closing drops the snapshot, so reopening the same thread takes a fresh one.
    if (!popoverKey) {
      setPopoverHover(null);
      return;
    }
    // A bridge-corrected anchor selector replaces the snapshot's, so the highlight re-measures from it.
    setPopoverHover((current) =>
      current?.key === popoverKey &&
      (!popoverAnchorSelector ||
        current.target?.selector === popoverAnchorSelector)
        ? current
        : {
            key: popoverKey,
            target: popoverAnchorSelector
              ? { nodeId: null, selector: popoverAnchorSelector, box: null }
              : hoverTargetRef.current,
          },
    );
  }, [popoverAnchorSelector, popoverKey]);
  const popoverSnapshot =
    popoverHover?.key === popoverKey ? popoverHover.target : null;
  // A layout change re-measures the snapshot's box from this selector.
  const snapshotSelector = popoverSnapshot?.selector ?? null;
  const highlightTarget: ReviewHoverTarget | null = popoverOpen
    ? popoverNodeId
      ? {
          nodeId: popoverNodeId,
          selector: snapshotSelector,
          // Node IDs can be shared by repeated instances, so only a selector identifies this box's instance.
          box:
            popoverSnapshot &&
            popoverAnchorSelector !== null &&
            popoverSnapshot.selector === popoverAnchorSelector
              ? popoverSnapshot.box
              : null,
        }
      : popoverSnapshot
    : hoverTarget;
  const highlightNodeId = highlightTarget?.nodeId ?? null;
  const highlightHasBox = Boolean(highlightTarget?.box);

  const anchoredNodeIds = useMemo(() => {
    const nodeIds = new Set<string>();
    for (const thread of threads) {
      const resolved = resolveReviewAnchor(thread.root.anchor, () => null);
      if (resolved?.anchor.nodeId) nodeIds.add(resolved.anchor.nodeId);
    }
    const draft = draftPin
      ? resolveReviewAnchor(draftPin.anchor, () => null)
      : null;
    if (draft?.anchor.nodeId) nodeIds.add(draft.anchor.nodeId);
    // A box already measured for the highlight needs no node rect, and asking for one re-renders on every hover.
    if (highlightNodeId && !highlightHasBox) nodeIds.add(highlightNodeId);
    return [...nodeIds].sort();
  }, [draftPin, highlightHasBox, highlightNodeId, threads]);

  useEffect(() => {
    if (!canvas || anchoredNodeIds.length === 0) {
      setFrameNodeGeometry((current) =>
        Object.keys(current).length > 0 ? {} : current,
      );
      return;
    }
    const iframe = canvas.querySelector<HTMLIFrameElement>(
      "iframe[data-design-preview-iframe]",
    );
    iframe?.contentWindow?.postMessage(
      {
        type: "agent-native:review-node-rects",
        correlationId: crypto.randomUUID(),
        nodeIds: anchoredNodeIds,
      },
      "*",
    );
  }, [anchoredNodeIds, canvas, layoutTick, targetId]);

  const selectorOnlyAnchors = useMemo(() => {
    const anchors = new Map<string, string | null>();
    for (const thread of threads) {
      const parsed = parseReviewAnchor(thread.root.anchor);
      if (parsed?.selector) {
        anchors.set(parsed.selector, parsed.nodeId ?? null);
      }
    }
    return [...anchors].sort(([left], [right]) => left.localeCompare(right));
  }, [threads]);

  useEffect(() => {
    const iframe = canvas?.querySelector<HTMLIFrameElement>(
      "iframe[data-design-preview-iframe]",
    );
    const missing = selectorOnlyAnchors
      .filter(([, nodeId]) => !nodeId || !frameNodeGeometry[nodeId])
      .map(([selector]) => selector);
    if (!iframe?.contentWindow || iframe.contentDocument || !missing.length) {
      setFrameSelectorGeometry((current) =>
        Object.keys(current).length > 0 ? {} : current,
      );
      return;
    }
    const callbacks = frameCallbacksRef.current;
    const correlationIds = missing.map((selector) => {
      const correlationId = crypto.randomUUID();
      callbacks.set(correlationId, (payload) => {
        const box = frameBoxFromPayload(payload);
        setFrameSelectorGeometry((current) => {
          if (!box) {
            if (!(selector in current)) return current;
            const next = { ...current };
            delete next[selector];
            return next;
          }
          return { ...current, [selector]: box };
        });
      });
      iframe.contentWindow?.postMessage(
        { type: "agent-native:review-selector-rects", correlationId, selector },
        "*",
      );
      return correlationId;
    });
    return () => correlationIds.forEach((id) => callbacks.delete(id));
  }, [canvas, frameNodeGeometry, selectorOnlyAnchors]);

  useEffect(() => {
    const iframe = canvas?.querySelector<HTMLIFrameElement>(
      "iframe[data-design-preview-iframe]",
    );
    if (!iframe?.contentWindow || !hasPinsFromFrames) {
      setLiveElements(null);
      return;
    }
    const callbacks = frameCallbacksRef.current;
    const correlationId = crypto.randomUUID();
    const timer = window.setTimeout(() => {
      callbacks.set(correlationId, (payload) => {
        const { elements } = payload;
        if (elements && typeof elements === "object") {
          setLiveElements(elements as Record<string, CapturedElement>);
        }
      });
      iframe.contentWindow?.postMessage(
        { type: "agent-native:review-source-elements", correlationId },
        "*",
      );
    }, 400);
    return () => {
      window.clearTimeout(timer);
      callbacks.delete(correlationId);
    };
  }, [canvas, hasPinsFromFrames, layoutTick]);

  useEffect(() => {
    if (
      !canvas ||
      targetId !== null ||
      !boardGeometry ||
      migrationInFlightRef.current
    )
      return;
    const migrations: Array<{
      threadId: string;
      commentId: string;
      anchor: DesignReviewAnchor;
    }> = [];
    const staleOptimisticThreadIds: string[] = [];
    for (const thread of threads) {
      const threadId = thread.root.threadId;
      const parsed = parseReviewAnchor(thread.root.anchor);
      const hasPersistedWorldAnchor = Boolean(
        parsed?.worldPoint && (!parsed.region || parsed.worldRegion),
      );
      if (!parsed || hasPersistedWorldAnchor) {
        if (hasPersistedWorldAnchor) staleOptimisticThreadIds.push(threadId);
        continue;
      }
      if (migratedBoardAnchorIdsRef.current.has(threadId)) continue;
      const nextAnchor = materializeBoardReviewAnchor(parsed, boardGeometry);
      if (!nextAnchor) continue;
      setOptimisticAnchors((current) => ({
        ...current,
        [threadId]: nextAnchor,
      }));
      if (canPost && thread.root.canDelete)
        migrations.push({
          threadId,
          commentId: thread.root.id,
          anchor: nextAnchor,
        });
    }
    if (staleOptimisticThreadIds.length) {
      setOptimisticAnchors((current) => {
        const next = { ...current };
        for (const threadId of staleOptimisticThreadIds) delete next[threadId];
        return next;
      });
    }
    if (!migrations.length) return;
    migrationInFlightRef.current = true;
    void (async () => {
      const successfulThreadIds: string[] = [];
      try {
        for (const migration of migrations) {
          migratedBoardAnchorIdsRef.current.add(migration.threadId);
          try {
            await callAction("update-review-comment", {
              resourceType,
              resourceId,
              commentId: migration.commentId,
              anchor: migration.anchor,
            });
            successfulThreadIds.push(migration.threadId);
          } catch {
            migratedBoardAnchorIdsRef.current.delete(migration.threadId);
          }
        }
        if (successfulThreadIds.length && comments.refetch) {
          try {
            await comments.refetch();
            setOptimisticAnchors((current) => {
              const next = { ...current };
              for (const threadId of successfulThreadIds) delete next[threadId];
              return next;
            });
          } catch (error) {
            console.warn(
              "[ReviewCanvasPins] board-anchor refresh failed",
              error,
            );
          }
        }
      } finally {
        migrationInFlightRef.current = false;
      }
    })();
  }, [
    boardGeometry,
    canPost,
    canvas,
    comments.refetch,
    resourceId,
    resourceType,
    targetId,
    threads,
  ]);

  const focusAnchor = useCallback(
    (
      anchor: unknown,
      nonce: number,
      onConsumed: (() => void) | undefined,
    ): boolean => {
      if (!canvas) return false;
      const resolved = resolveReviewAnchor(
        anchor,
        (nodeId) => nodePoint(canvas, nodeId, frameNodeGeometry[nodeId]),
        (selector) => selectorPoint(canvas, selector),
        screenAnchorId,
      );
      if (!resolved) return true;
      if (targetId === null && boardGeometry) {
        const boardAnchor = materializeBoardReviewAnchor(anchor, boardGeometry);
        if (boardAnchor?.worldPoint) {
          return onFocusBoardPoint?.(boardAnchor.worldPoint) === false
            ? false
            : true;
        }
      }
      if (resolved.anchor.nodeId || resolved.anchor.selector) {
        // A repeated data-loc resolves to no node; the saved selector names the instance.
        const element =
          (resolved.anchor.nodeId
            ? findNodeElement(canvas, resolved.anchor.nodeId)
            : null) ??
          (resolved.anchor.selector
            ? selectorElement(canvas, resolved.anchor.selector)
            : null);
        if (isRenderedElement(element)) {
          element.scrollIntoView({ block: "center", inline: "center" });
          const previousBoxShadow = element.style.boxShadow;
          element.style.boxShadow = "0 0 0 2px var(--fill-brand)";
          window.setTimeout(() => {
            element.style.boxShadow = previousBoxShadow;
          }, 700);
          return true;
        }
        if (!resolved.anchor.nodeId) return true;
        if (pendingFocusNonceRef.current === nonce) return false;
        const iframe = canvas.querySelector<HTMLIFrameElement>(
          "iframe[data-design-preview-iframe]",
        );
        if (!iframe?.contentWindow) return false;
        const correlationId = crypto.randomUUID();
        pendingFocusNonceRef.current = nonce;
        frameCallbacksRef.current.set(correlationId, (payload) => {
          pendingFocusNonceRef.current = null;
          if (payload.focused === true) {
            lastFocusNonceRef.current = nonce;
            onConsumed?.();
            setLayoutTick((current) => current + 1);
          }
        });
        iframe.contentWindow.postMessage(
          {
            type: "agent-native:review-focus",
            correlationId,
            nodeId: resolved.anchor.nodeId,
          },
          "*",
        );
        return false;
      }
      return true;
    },
    [
      boardGeometry,
      canvas,
      frameNodeGeometry,
      onFocusBoardPoint,
      screenAnchorId,
      targetId,
    ],
  );

  useEffect(() => {
    if (
      !focusRequest ||
      focusRequest.nonce === lastFocusNonceRef.current ||
      (focusRequest.targetId !== undefined &&
        focusRequest.targetId !== targetId)
    )
      return;
    if (
      focusAnchor(
        focusRequest.anchor,
        focusRequest.nonce,
        focusRequest.onConsumed,
      )
    ) {
      lastFocusNonceRef.current = focusRequest.nonce;
      // A thread without an anchor has no pin to hold its card, and opening it
      // would report a thread nobody can see.
      if (focusRequest.threadId && parseReviewAnchor(focusRequest.anchor)) {
        setActiveThreadId(focusRequest.threadId);
      }
      focusRequest.onConsumed?.();
    }
  }, [focusAnchor, focusRequest, layoutTick, targetId]);

  useEffect(() => {
    if (!active) cancelDraft();
  }, [active, cancelDraft]);

  useEffect(() => {
    if (
      !active ||
      hidden ||
      !canvas ||
      !repromptDraftRequest ||
      repromptDraftRequest.fileId !== targetId ||
      repromptDraftRequest.nonce === lastRepromptDraftNonceRef.current
    ) {
      return;
    }
    lastRepromptDraftNonceRef.current = repromptDraftRequest.nonce;
    const nodeId = repromptDraftRequest.target.nodeId;
    const point = repromptDraftRequest.point ??
      (nodeId
        ? nodePoint(canvas, nodeId, frameNodeGeometry[nodeId])
        : null) ?? { xPct: 50, yPct: 50 };
    setActiveThreadId(null);
    setDraftAttachments([]);
    setDraftMentions([]);
    setPendingRepromptId(null);
    setDraftMode("reprompt");
    const draftPinId = crypto.randomUUID();
    autoSubmitRepromptPinIdRef.current = repromptDraftRequest.submit
      ? draftPinId
      : null;
    setDraftPin({
      id: draftPinId,
      anchor: {
        ...(nodeId ? { nodeId } : {}),
        point,
      },
      draft: repromptDraftRequest.instruction ?? "",
      resolutionTarget: "agent",
      metadata: {
        mode: "reprompt",
        ...(repromptDraftRequest.target.selector
          ? { targetSelector: repromptDraftRequest.target.selector }
          : {}),
      },
    });
    setDraftComposerOpen(true);
    onRepromptDraftConsumed?.(repromptDraftRequest.nonce);
  }, [
    active,
    canvas,
    frameNodeGeometry,
    hidden,
    onRepromptDraftConsumed,
    repromptDraftRequest,
    targetId,
  ]);

  // The listeners below subscribe once and read the latest state through this
  // ref. Other Escape handlers (Design's hotkeys, a Radix menu closing)
  // re-render this component between the two phases of one keydown, and a
  // listener re-subscribed in that gap is skipped or loses what capture saw.
  const escapeRef = useRef({ owns: false, close: () => {} });
  escapeRef.current = {
    owns: Boolean(draftComposerOpen && draftPin) || Boolean(activeThreadId),
    close: () => {
      if (draftComposerOpen && draftPin) {
        dismissDraft();
        return;
      }
      if (activeThreadId) {
        focusReturnRef.current = focusReturnTo(activeThreadId);
        setActiveThreadId(null);
        return;
      }
      if (active) {
        cancelPlacement();
        if (placementRef.current === document.activeElement) {
          const invoker = placementInvokerRef.current;
          const tool = document.querySelector<HTMLElement>(
            COMMENT_TOOL_SELECTOR,
          );
          (tool ?? (invoker?.isConnected ? invoker : null))?.focus({
            preventScroll: true,
          });
        }
        onClose();
      }
    },
  };
  useEffect(() => {
    // Capture runs before Radix closes an open menu or dialog, and before any
    // review surface acts, so it records whose Escape this is: an overlay's, or
    // the draft or thread of whichever surface owns one. Design's hotkeys call
    // preventDefault() on every Escape, so defaultPrevented cannot tell.
    const onKeyDownCapture = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.querySelector(OPEN_REVIEW_OVERLAY_SELECTOR)) {
        overlayEscapes.add(event);
      } else if (escapeRef.current.owns) {
        ownedEscapes.add(event);
      }
    };
    // Bubble, so the composer's own Escape (which stops propagation) is
    // handled by the composer alone. The board and overview surfaces are both
    // mounted in comment mode: one that owns nothing leaves comment mode only
    // when no other surface used this Escape to close its draft or thread.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || overlayEscapes.has(event)) return;
      const { owns, close } = escapeRef.current;
      if (!owns && ownedEscapes.has(event)) return;
      close();
    };
    window.addEventListener("keydown", onKeyDownCapture, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDownCapture, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    leftDraftPinRef.current = draftPinRef.current;
    cancelDraft();
    setActiveThreadId(null);
    setExpandedClusterKey(null);
    setFrameNodeGeometry({});
    setFrameSelectorGeometry({});
    setOptimisticAnchors({});
    setOptimisticUnread({});
    migratedBoardAnchorIdsRef.current.clear();
    frameCallbacksRef.current.clear();
    pendingFocusNonceRef.current = null;
  }, [cancelDraft, resourceId, screenAnchorId, targetId]);

  useEffect(() => {
    if (!hidden) return;
    cancelDraft();
    setActiveThreadId(null);
    setExpandedClusterKey(null);
    if (active) onCloseRef.current();
  }, [active, cancelDraft, hidden]);

  // Another account's unsent pin isn't this one's to see or write to: it
  // stays kept for the account it was written in and leaves the canvas, and
  // the effect below brings back this account's. It leaves before the new
  // account's first paint, so not even a frame of it shows. A session loading
  // into an organization is a change too, from the personal account a pin
  // shown before then was kept for.
  const draftAccountRef = useRef({ currentUserEmail, sessionOrgId });
  useLayoutEffect(() => {
    const previous = draftAccountRef.current;
    draftAccountRef.current = { currentUserEmail, sessionOrgId };
    if (
      previous.currentUserEmail === currentUserEmail &&
      previous.sessionOrgId === sessionOrgId
    )
      return;
    if (!previous.currentUserEmail) return;
    leftDraftPinRef.current = draftPinRef.current;
    cancelDraft();
  }, [cancelDraft, currentUserEmail, sessionOrgId]);

  // In comment mode, a new comment kept on this screen comes back on its pin,
  // closed, as a pin left with text does. Leaving comment mode hides it and
  // keeps it. It runs after the resets above, and gives way to a reprompt
  // asked for with comment mode, which opens its own pin.
  const repromptDraftRequestRef = useRef(repromptDraftRequest);
  repromptDraftRequestRef.current = repromptDraftRequest;
  useEffect(() => {
    if (hidden || !active) return;
    if (repromptDraftRequestRef.current?.fileId === targetId) return;
    const { draft, saved } = newDraftRef.current;
    const pin = saved ? storedReviewDraftPin(draft.context) : null;
    if (!pin) return;
    setDraftMode("comment");
    setDraftPin({ ...pin, draft: draft.text, resolutionTarget: "human" });
    setDraftMentions(draft.mentions);
    setDraftAttachments(draft.images);
  }, [
    active,
    currentUserEmail,
    hidden,
    resourceId,
    screenAnchorId,
    sessionOrgId,
    targetId,
  ]);

  useEffect(() => {
    if (draftMode !== "comment" || !draftPin) return;
    if (draftPin === leftDraftPinRef.current) return;
    // A reprompt's pin holds an instruction for the agent, not a comment, even
    // once a failed send leaves it open in comment mode, so it isn't kept.
    if (draftPin.metadata.mode === "reprompt") return;
    const store = newDraftRef.current;
    if (!draftPin.draft.trim() && !draftAttachments.length) {
      store.clear();
      return;
    }
    store.update({
      text: draftPin.draft,
      mentions: draftMentions,
      images: draftAttachments,
      context: {
        pin: {
          id: draftPin.id,
          anchor: draftPin.anchor,
          metadata: draftPin.metadata,
        },
      },
    });
  }, [draftAttachments, draftMentions, draftMode, draftPin]);

  const dropCanvasPin = useCallback(
    (canvasPoint: ReviewCanvasPoint) => {
      if (!canvas || !canPost) return;
      const next = canvasAnchorAtPoint(canvas, canvasPoint);
      setActiveThreadId(null);
      setDraftMode("comment");
      setPendingRepromptId(null);
      setDraftPin((current) =>
        placeReviewDraftPin(current, {
          id: crypto.randomUUID(),
          anchor: next.anchor,
          metadata: next.metadata,
        }),
      );
      setDraftComposerOpen(true);
    },
    [canPost, canvas],
  );

  const dropPin = useCallback(
    (clientX: number, clientY: number, region?: ReviewAnchorRegion | null) => {
      if (!canvas || !canPost) return;
      if (targetId === null && !boardGeometry) {
        const canvasPoint = clientPointToCanvasPoint(canvas, {
          x: clientX,
          y: clientY,
        });
        if (canvasPoint) dropCanvasPin(canvasPoint);
        return;
      }
      const pointAnchor = anchorAtPoint(
        canvas,
        clientX,
        clientY,
        boardGeometry,
        screenAnchorId,
      );
      const next = pointAnchor
        ? {
            ...pointAnchor,
            anchor: {
              ...pointAnchor.anchor,
              ...(region ? { region } : {}),
              ...(region && boardGeometry
                ? (() => {
                    const worldRegion = boardWorldRegionFromCanvasRegion(
                      region,
                      boardGeometry,
                    );
                    return worldRegion ? { worldRegion } : {};
                  })()
                : {}),
            },
          }
        : null;
      if (!next) return;
      setActiveThreadId(null);
      setDraftMentions([]);
      setDraftMode("comment");
      setPendingRepromptId(null);
      setDraftPin((current) =>
        placeReviewDraftPin(current, {
          id: crypto.randomUUID(),
          anchor: next.anchor,
          metadata: next.metadata,
        }),
      );
      setDraftComposerOpen(true);

      const iframe = canvas.querySelector<HTMLIFrameElement>(
        "iframe[data-design-preview-iframe]",
      );
      const iframeRect = iframe?.getBoundingClientRect();
      if (!iframe?.contentWindow || !iframeRect?.width || !iframeRect.height) {
        return;
      }
      const correlationId = crypto.randomUUID();
      const frameX =
        (clientX - iframeRect.left) * (iframe.clientWidth / iframeRect.width);
      const frameY =
        (clientY - iframeRect.top) * (iframe.clientHeight / iframeRect.height);
      frameCallbacksRef.current.set(correlationId, (payload) => {
        const nodeId =
          typeof payload.nodeId === "string" ? payload.nodeId : undefined;
        const targetSelector =
          typeof payload.targetSelector === "string"
            ? payload.targetSelector
            : undefined;
        const layerName =
          typeof payload.layerName === "string" ? payload.layerName : undefined;
        const tagName =
          typeof payload.tagName === "string" ? payload.tagName : undefined;
        // The bridge's hit selector is the one that re-finds this element, so it replaces
        // the parent's structural guess made when the pin was dropped.
        const hitSelector =
          typeof payload.hitSelector === "string"
            ? payload.hitSelector
            : undefined;
        const bridgeSelector = hitSelector ?? targetSelector;
        // Source-location IDs can become repeated after a render, so retain the hit path as their
        // instance discriminator. Plain IDs remain anchored by their unique identity.
        const nodeElement =
          canvas && nodeId ? findNodeElement(canvas, nodeId) : null;
        const nodeFoundById = Boolean(nodeElement);
        const anchorSelector = nodeFoundById
          ? nodeElement &&
            nodeId &&
            isSourceLocationMatch(nodeElement, nodeId) &&
            bridgeSelector?.startsWith(SOURCE_EQUIVALENT_SELECTOR_PREFIX)
            ? bridgeSelector
            : undefined
          : (hitSelector ?? targetSelector);
        if (!nodeId && !anchorSelector && !layerName && !tagName) return;
        setDraftPin((current) => {
          if (
            !current ||
            current.anchor.point.xPct !== next.anchor.point.xPct ||
            current.anchor.point.yPct !== next.anchor.point.yPct
          ) {
            return current;
          }
          const anchor = { ...current.anchor, point: current.anchor.point };
          const sourceAnchor = recordSourceAnchors
            ? parseSourceAnchor(payload.sourceAnchor)
            : null;
          if (sourceAnchor) anchor.sourceAnchor = sourceAnchor;
          const cannotResolveNodeIdentity = Boolean(
            nodeId && !nodeFoundById && !anchorSelector,
          );
          if (nodeFoundById && nodeId) {
            anchor.nodeId = nodeId;
            if (anchorSelector) anchor.selector = anchorSelector;
            else delete anchor.selector;
          } else if (anchorSelector) {
            if (nodeId) anchor.nodeId = nodeId;
            else delete anchor.nodeId;
            anchor.selector = anchorSelector;
          } else if (cannotResolveNodeIdentity && nodeId) {
            anchor.nodeId = nodeId;
            delete anchor.selector;
          }
          if (anchor.nodeId || anchor.selector) {
            delete anchor.screenPoint;
            delete anchor.worldPoint;
            delete anchor.canvasPoint;
          }
          const refinedElement =
            nodeElement ??
            (anchor.selector ? selectorElement(canvas, anchor.selector) : null);
          const refinedRelative = refinedElement
            ? elementRelativePoint(canvas, refinedElement, clientX, clientY)
            : null;
          if (refinedRelative) anchor.relativePoint = refinedRelative;
          else delete anchor.relativePoint;
          const metadata = { ...current.metadata };
          if (nodeFoundById) delete metadata.targetSelector;
          else if (anchorSelector) metadata.targetSelector = anchorSelector;
          else if (cannotResolveNodeIdentity) delete metadata.targetSelector;
          return {
            ...current,
            anchor,
            metadata: {
              ...metadata,
              ...(layerName ? { layerName } : {}),
              ...(tagName ? { tagName } : {}),
            },
          };
        });
      });
      window.setTimeout(
        () => frameCallbacksRef.current.delete(correlationId),
        2_000,
      );
      iframe.contentWindow.postMessage(
        {
          type: "agent-native:review-anchor-at-point",
          correlationId,
          x: frameX,
          y: frameY,
          ...(recordSourceAnchors ? { withSourceAnchor: true } : {}),
        },
        "*",
      );
    },
    [
      boardGeometry,
      canPost,
      canvas,
      dropCanvasPin,
      recordSourceAnchors,
      screenAnchorId,
      targetId,
    ],
  );

  const updateRegionPreview = useCallback(
    (clientX: number, clientY: number) => {
      if (!canvas || !placementDragRef.current) return;
      const { startX, startY } = placementDragRef.current;
      setRegionPreview(
        regionBetween(
          canvas.getBoundingClientRect(),
          { x: startX, y: startY },
          { x: clientX, y: clientY },
        ),
      );
    },
    [canvas],
  );

  const clearHoverNode = useCallback(() => {
    hoverRequestRef.current += 1;
    if (hoverFrameRef.current !== null) {
      window.cancelAnimationFrame(hoverFrameRef.current);
      hoverFrameRef.current = null;
    }
    hoverPointerRef.current = null;
    hoverTargetRef.current = null;
    setHoverTarget(null);
  }, []);

  // The click plane covers the frame, so the frame never gets hover of its own;
  // ask the bridge which node is under the pointer instead.
  const scheduleHoverNode = useCallback(
    (clientX: number, clientY: number) => {
      hoverPointerRef.current = { x: clientX, y: clientY };
      if (hoverFrameRef.current !== null) return;
      hoverFrameRef.current = window.requestAnimationFrame(() => {
        hoverFrameRef.current = null;
        const point = hoverPointerRef.current;
        const iframe = canvas?.querySelector<HTMLIFrameElement>(
          "iframe[data-design-preview-iframe]",
        );
        const iframeRect = iframe?.getBoundingClientRect();
        if (!point || !iframe?.contentWindow || !iframeRect?.width) return;
        const correlationId = crypto.randomUUID();
        const request = ++hoverRequestRef.current;
        frameCallbacksRef.current.set(correlationId, (payload) => {
          // A newer move or a leave has superseded this reply.
          if (request !== hoverRequestRef.current) return;
          const target = hoverTargetFromPayload(payload);
          const unchanged = sameHoverTarget(hoverTargetRef.current, target);
          hoverTargetRef.current = target;
          if (unchanged) return;
          setHoverTarget(target);
        });
        window.setTimeout(
          () => frameCallbacksRef.current.delete(correlationId),
          2_000,
        );
        iframe.contentWindow.postMessage(
          {
            type: "agent-native:review-anchor-at-point",
            correlationId,
            x:
              (point.x - iframeRect.left) *
              (iframe.clientWidth / iframeRect.width),
            y:
              (point.y - iframeRect.top) *
              (iframe.clientHeight / iframeRect.height),
          },
          "*",
        );
      });
    },
    [canvas],
  );

  const requestSelectorBox = useCallback(
    (selector: string, onBox: (reply: ReviewSelectorBoxReply) => void) => {
      const iframe = canvas?.querySelector<HTMLIFrameElement>(
        "iframe[data-design-preview-iframe]",
      );
      if (!iframe?.contentWindow) return;
      const correlationId = crypto.randomUUID();
      const request = ++selectorRequestRef.current;
      frameCallbacksRef.current.set(correlationId, (payload) => {
        // A newer layout change has re-measured since this request went out.
        if (request !== selectorRequestRef.current) return;
        const rawStatus = payload.selectorStatus;
        const selectorStatus: SourceEquivalentSelectorStatus =
          rawStatus === "matched" ||
          rawStatus === "not-found" ||
          rawStatus === "invalid-selector"
            ? rawStatus
            : payload.rect
              ? "matched"
              : "not-found";
        onBox({ box: frameBoxFromPayload(payload), selectorStatus });
      });
      window.setTimeout(
        () => frameCallbacksRef.current.delete(correlationId),
        2_000,
      );
      iframe.contentWindow.postMessage(
        { type: "agent-native:review-selector-rects", correlationId, selector },
        "*",
      );
    },
    [canvas],
  );

  // Panning or zooming moves what sits under a still pointer, and moves the boxes
  // already reported: re-measure both on every layout change.
  const layoutTickRef = useRef(layoutTick);
  useEffect(() => {
    const layoutMoved = layoutTickRef.current !== layoutTick;
    layoutTickRef.current = layoutTick;
    const point = hoverPointerRef.current;
    if (point) scheduleHoverNode(point.x, point.y);
    if (!popoverKey) return;
    if (!snapshotSelector) {
      // A box with no selector cannot be measured again. Once the layout has moved, drop it
      // rather than draw it where the element used to be.
      if (layoutMoved) {
        setPopoverHover((current) =>
          current?.key === popoverKey && current.target?.box
            ? { key: popoverKey, target: { ...current.target, box: null } }
            : current,
        );
      }
      return;
    }
    requestSelectorBox(snapshotSelector, (reply) => {
      setPopoverHover((current) => {
        if (current?.key !== popoverKey || !current.target) return current;
        const target = {
          ...current.target,
          box: reply.box,
          selectorStatus: reply.selectorStatus,
        };
        return sameHoverTarget(current.target, target)
          ? current
          : { key: popoverKey, target };
      });
    });
  }, [
    layoutTick,
    popoverKey,
    requestSelectorBox,
    scheduleHoverNode,
    snapshotSelector,
  ]);

  const handlePlacementPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0 || !canvas || !canPost || placementDragRef.current)
        return;
      keyboardDraftRef.current = false;
      placementDragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
      };
      suppressPlacementClickRef.current = false;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    [canPost, canvas],
  );

  const handlePlacementPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      const start = placementDragRef.current;
      if (!start || start.pointerId !== event.pointerId || !canvas) return;
      placementDragRef.current = null;
      suppressPlacementClickRef.current = true;
      const area = workingAreaRect(canvas.getBoundingClientRect());
      const endX = Math.min(
        Math.max(event.clientX, area.left),
        area.left + area.width,
      );
      const endY = Math.min(
        Math.max(event.clientY, area.top),
        area.top + area.height,
      );
      const isRegion =
        Math.abs(endX - start.startX) > 6 || Math.abs(endY - start.startY) > 6;
      const region = isRegion
        ? regionBetween(
            canvas.getBoundingClientRect(),
            { x: start.startX, y: start.startY },
            { x: endX, y: endY },
          )
        : null;
      if (region) {
        dropPin(
          start.startX + (endX - start.startX) / 2,
          start.startY + (endY - start.startY) / 2,
          region,
        );
      } else {
        dropPin(endX, endY);
      }
      setRegionPreview(null);
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    },
    [canvas, dropPin],
  );
  useEffect(() => {
    if (
      !active ||
      hidden ||
      !canvas ||
      !canPost ||
      !pinRequest ||
      pinRequest.nonce === lastPinRequestNonceRef.current
    ) {
      return;
    }
    lastPinRequestNonceRef.current = pinRequest.nonce;
    dropCanvasPin(pinRequest.canvasPoint);
  }, [active, canPost, canvas, dropCanvasPin, hidden, pinRequest]);

  // Runs after the comment is saved, so a failed start never loses it.
  const startAgentFromComment = useCallback(
    (comment: ReviewComment, mentions: readonly ReviewMention[]) => {
      const chip = firstAgentMention(mentions);
      if (!chip) return;
      if (isDefaultAgentMention(chip) && isDesignHostChatEmbed()) {
        onDispatchCommentToAgent?.(comment);
        return;
      }
      if (!reviewAgent) return;
      const selection = isDefaultAgentMention(chip)
        ? null
        : reviewAgent.resolveMention(chip);
      if (!selection && !isDefaultAgentMention(chip)) {
        toast.add({ type: "error", title: t("review.agent.startFailed") });
        return;
      }
      void reviewAgent.start({
        threadId: comment.threadId,
        mode: "auto",
        triggerCommentId: comment.id,
        selection,
      });
    },
    [onDispatchCommentToAgent, reviewAgent, t],
  );

  const postDraft = useCallback(
    (
      pin: ReviewDraftPin,
      attachments: readonly ReviewCommentImage[],
      mentions: readonly ReviewMention[],
    ) => {
      const body = pin.draft.trim();
      if ((!body && !attachments.length) || createComment.isPending) return;
      const sentDraft = newDraftRef.current;
      createComment.mutate(
        {
          resourceType,
          resourceId,
          targetId,
          kind: "annotation",
          anchor: recordPinCode(
            pin.anchor,
            frameElements,
            frameElements ? frameRunId : liveRunId,
          ),
          body,
          resolutionTarget: pin.resolutionTarget,
          ...(mentions.length ? { mentions: [...mentions] } : {}),
          metadata: {
            ...pin.metadata,
            ...(attachments.length
              ? { attachments: reviewCommentImageMetadata(attachments) }
              : {}),
          },
        },
        {
          onSuccess: (comment) => {
            reportReviewComment?.(recordSourceAnchors ? "interact" : "design");
            cancelDraft();
            // A failed reprompt posted as a comment never was the screen's
            // kept comment, so that stays.
            if (pin.metadata.mode !== "reprompt") sentDraft.clear();
            if (
              pin.resolutionTarget === "agent" &&
              !firstAgentMention(mentions)
            ) {
              onDispatchCommentToAgent?.(comment);
            }
            startAgentFromComment(comment, mentions);
          },
          onError: (error) =>
            reportWriteFailure(error, { label: t("review.postFailed") }),
        },
      );
    },
    [
      cancelDraft,
      createComment,
      frameElements,
      frameRunId,
      liveRunId,
      onDispatchCommentToAgent,
      recordSourceAnchors,
      reportReviewComment,
      resourceId,
      resourceType,
      startAgentFromComment,
      t,
      targetId,
    ],
  );

  const submitReprompt = useCallback(
    async (pin: ReviewDraftPin, attachments: readonly ReviewCommentImage[]) => {
      const instruction = pin.draft;
      const resolved = resolveReviewAnchor(pin.anchor, () => null);
      const nodeId = resolved?.anchor.nodeId;
      const targetSelector =
        typeof pin.metadata.targetSelector === "string"
          ? pin.metadata.targetSelector
          : resolved?.anchor.selector;
      if (
        !instruction.trim() ||
        (!nodeId && !targetSelector) ||
        !targetId ||
        !sourceVersionHash ||
        !targetId ||
        sourceType !== "inline" ||
        agentSubmitting
      ) {
        return;
      }
      const target: NodeRewriteTarget = {
        ...(nodeId ? { nodeId } : {}),
        ...(targetSelector ? { selector: targetSelector } : {}),
      };
      const repromptId = crypto.randomUUID();
      const pending = {
        repromptId,
        designId: resourceId,
        fileId: targetId,
        target,
        baseVersionHash: sourceVersionHash,
        instruction,
        createdAt: new Date().toISOString(),
      };
      let element = nodeId ? findNodeElement(canvas!, nodeId) : null;
      if (!element && targetSelector && canvas) {
        element = selectorElement(canvas, targetSelector);
      }
      setAgentSubmitting(true);
      try {
        await callAction("begin-node-rewrite-request", pending);
        setDraftMode("reprompt");
        setPendingRepromptId(repromptId);
        const submission = formatNodeRepromptSubmission({
          ...pending,
          subtreeHtml: isRenderedElement(element)
            ? restoreCanvasImageUrls(
                element.outerHTML,
                canvasImageProxyOrigin(),
              )
            : undefined,
        });
        const delivery = await sendToDesignAgentChatAndConfirm(
          {
            ...submission,
            submit: true,
            openSidebar: true,
            ...(attachments.length
              ? { attachments: reviewAgentAttachments(attachments) }
              : {}),
          },
          { timeoutMs: 10_000 },
        );
        if (!delivery.delivered) {
          throw new Error(delivery.reason ?? "Reprompt was not delivered.");
        }
        setDraftComposerOpen(false);
        toast.add({
          type: "success",
          title: t("designEditor.nodeRewrite.sent"),
        });
      } catch (error) {
        setPendingRepromptId(null);
        setDraftMode("comment");
        await callAction("cancel-node-rewrite-request", {
          designId: resourceId,
          fileId: targetId,
          repromptId,
        }).catch(() => {});
        toast.add({
          type: "error",
          title:
            error instanceof Error && error.message
              ? error.message
              : t("designEditor.nodeRewrite.sendFailed"),
        });
      } finally {
        setAgentSubmitting(false);
      }
    },
    [
      canvas,
      agentSubmitting,
      resourceId,
      sourceType,
      sourceVersionHash,
      t,
      targetId,
    ],
  );

  // A preset that cannot submit (stale source, busy agent) leaves its
  // instruction in the open composer for the user to send.
  useEffect(() => {
    if (!draftPin || autoSubmitRepromptPinIdRef.current !== draftPin.id) return;
    autoSubmitRepromptPinIdRef.current = null;
    void submitReprompt(draftPin, []);
  }, [draftPin, submitReprompt]);

  const moveThread = useCallback(
    (thread: ReviewThread, point: ReviewAnchorPoint) => {
      if (
        !canPost ||
        thread.root.canDelete !== true ||
        !canvas ||
        updateComment.isPending
      )
        return;
      const parsed = parseReviewAnchor(thread.root.anchor);
      if (!parsed) return;
      const nextAnchor: DesignReviewAnchor = { ...parsed, point };
      if (screenAnchorId) {
        nextAnchor.screenId = screenAnchorId;
        nextAnchor.screenPoint = point;
      }
      if (targetId === null && boardGeometry) {
        const nextWorldPoint = boardWorldPointFromCanvasPoint(
          point,
          boardGeometry,
        );
        if (nextWorldPoint) {
          const previousWorldPoint =
            parsed.worldPoint ??
            boardWorldPointFromCanvasPoint(parsed.point, boardGeometry);
          nextAnchor.worldPoint = nextWorldPoint;
          if (parsed.worldRegion && previousWorldPoint) {
            nextAnchor.worldRegion = {
              ...parsed.worldRegion,
              x: parsed.worldRegion.x + nextWorldPoint.x - previousWorldPoint.x,
              y: parsed.worldRegion.y + nextWorldPoint.y - previousWorldPoint.y,
            };
          }
        }
      }
      if (parsed.nodeId || parsed.selector) {
        const canvasRect = canvas.getBoundingClientRect();
        const hit = elementAnchorAtPoint(
          canvas,
          canvasRect.left + (point.xPct / 100) * canvasRect.width,
          canvasRect.top + (point.yPct / 100) * canvasRect.height,
        );
        delete nextAnchor.nodeId;
        delete nextAnchor.selector;
        delete nextAnchor.relativePoint;
        if (hit.nodeId) nextAnchor.nodeId = hit.nodeId;
        if (hit.targetSelector) nextAnchor.selector = hit.targetSelector;
        const hitRelative =
          hit.element && (hit.nodeId || hit.targetSelector)
            ? elementRelativePoint(
                canvas,
                hit.element,
                canvasRect.left + (point.xPct / 100) * canvasRect.width,
                canvasRect.top + (point.yPct / 100) * canvasRect.height,
              )
            : null;
        if (hitRelative) nextAnchor.relativePoint = hitRelative;
        if (hit.nodeId || hit.targetSelector) {
          delete nextAnchor.screenPoint;
          delete nextAnchor.worldPoint;
        }
      }
      setOptimisticAnchors((current) => ({
        ...current,
        [thread.root.threadId]: nextAnchor,
      }));
      updateComment.mutate(
        {
          resourceType,
          resourceId,
          commentId: thread.root.id,
          anchor: nextAnchor,
        },
        {
          onSuccess: async () => {
            const refreshed = await comments.refetch();
            if (refreshed.error) return;
            setOptimisticAnchors((current) => {
              if (!(thread.root.threadId in current)) return current;
              const next = { ...current };
              delete next[thread.root.threadId];
              return next;
            });
          },
          onError: (error) => {
            setOptimisticAnchors((current) => {
              const next = { ...current };
              delete next[thread.root.threadId];
              return next;
            });
            reportWriteFailure(error, { label: t("review.updateFailed") });
          },
        },
      );
    },
    [
      boardGeometry,
      canPost,
      canvas,
      comments.refetch,
      resourceId,
      resourceType,
      screenAnchorId,
      targetId,
      t,
      updateComment,
    ],
  );

  // Native, not onWheel: React attaches wheel passively, which cannot cancel a pinch.
  const overlayRootRef = useCallback(
    (root: HTMLDivElement | null) => {
      if (!root) return;
      const handleWheel = (event: WheelEvent) =>
        forwardReviewOverlayWheel(event, canvas);
      root.addEventListener("wheel", handleWheel, { passive: false });
      return () => root.removeEventListener("wheel", handleWheel);
    },
    [canvas],
  );

  // Unmounting the plane fires no pointerleave, so a hover from before would survive toggling pin mode back on.
  const planeMounted =
    Boolean(canvas) &&
    !hidden &&
    active &&
    canPost &&
    !pendingRepromptId &&
    showPlacementPlane;
  useEffect(() => {
    if (!planeMounted) {
      clearHoverNode();
      cancelPlacement();
      setCursor(PLACEMENT_CENTER);
      keyboardDraftRef.current = false;
      return;
    }
    const origin = document.activeElement;
    if (
      origin === placementRef.current ||
      placementRef.current?.tabIndex === -1
    )
      return;
    placementInvokerRef.current =
      origin instanceof HTMLElement && origin !== document.body ? origin : null;
    if (origin === document.body || origin?.matches(COMMENT_TOOL_SELECTOR)) {
      placementRef.current?.focus({ preventScroll: true });
    }
  }, [cancelPlacement, clearHoverNode, planeMounted]);

  const rendersNothing =
    hidden ||
    !canvas ||
    (!active &&
      !draftPin &&
      !deleteCandidate &&
      hiddenPinCount === 0 &&
      !threads.some((thread) => thread.root.anchor));
  useEffect(() => {
    if (!rendersNothing) setLayoutTick((current) => current + 1);
  }, [rendersNothing]);
  useEffect(() => {
    if (!canvas || rendersNothing) return;
    let animationFrame = 0;
    const resizeObserver = new ResizeObserver(() => bump());
    const watchedRegions = new Set<Element>();
    const observeChrome = (rescan: boolean) => {
      if (rescan || [...watchedRegions].some((region) => !region.isConnected)) {
        watchedRegions.clear();
        document
          .querySelectorAll(
            `${WORKING_AREA_CHROME_SELECTOR}, ${BOTTOM_CHROME_SELECTOR}, ${TOOL_HINT_SELECTOR}`,
          )
          .forEach((region) => {
            watchedRegions.add(region);
            resizeObserver.observe(region);
          });
      }
      const surface = canvas.closest(MAIN_SURFACE_SELECTOR);
      if (surface) resizeObserver.observe(surface);
    };
    let rescanChrome = false;
    const innerWorld = canvas.querySelector<HTMLElement>(
      "[data-multi-screen-canvas-world]",
    );
    let lastPlacement: string | null = null;
    const bump = (cameraOnly = false) => {
      if (!cameraOnly) rescanChrome = true;
      if (animationFrame) return;
      animationFrame = window.requestAnimationFrame(() => {
        animationFrame = 0;
        const rescan = rescanChrome;
        observeChrome(rescan);
        rescanChrome = false;
        const rect = canvas.getBoundingClientRect();
        const placement = `${rect.left},${rect.top},${rect.width},${rect.height},${innerWorld?.style.transform ?? ""}`;
        if (cameraOnly && !rescan && placement === lastPlacement) return;
        lastPlacement = placement;
        setLayoutTick((current) => current + 1);
      });
    };
    let settleTimer: number | null = null;
    const bumpCamera = () => {
      bump(true);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        settleTimer = null;
        bump();
      }, CAMERA_SETTLE_RESCAN_MS);
    };
    resizeObserver.observe(canvas);
    const iframe = canvas.querySelector<HTMLIFrameElement>(
      "iframe[data-design-preview-iframe]",
    );
    if (iframe) resizeObserver.observe(iframe);
    const frameShell = canvas.closest<HTMLElement>("[data-frame-shell]");
    if (frameShell) resizeObserver.observe(frameShell);
    observeChrome(true);
    const layoutOwners = new Set<HTMLElement>();
    for (const owner of [
      canvas.querySelector<HTMLElement>("[data-multi-screen-canvas-world]"),
      canvas.closest<HTMLElement>("[data-multi-screen-canvas-world]"),
      frameShell,
    ]) {
      if (owner) layoutOwners.add(owner);
    }
    const mutationObservers = [...layoutOwners].map((owner) => {
      const observer = new MutationObserver(bumpCamera);
      observer.observe(owner, {
        attributes: true,
        attributeFilter: ["style"],
      });
      return observer;
    });
    const bumpResize = () => bump();
    window.addEventListener("resize", bumpResize);
    window.addEventListener("scroll", bumpCamera, {
      capture: true,
      passive: true,
    });
    iframe?.addEventListener("load", bumpResize);
    return () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      resizeObserver.disconnect();
      mutationObservers.forEach((observer) => observer.disconnect());
      window.removeEventListener("resize", bumpResize);
      window.removeEventListener("scroll", bumpCamera, true);
      iframe?.removeEventListener("load", bumpResize);
    };
  }, [canvas, rendersNothing]);

  if (hidden || !canvas) return null;
  if (
    !active &&
    !draftPin &&
    !deleteCandidate &&
    hiddenPinCount === 0 &&
    !threads.some((thread) => thread.root.anchor)
  ) {
    return null;
  }
  const rect = canvas.getBoundingClientRect();
  const region = reviewVisibleRegion(canvas);
  void layoutTick;

  const positionClientPoint = (
    position: ReviewPinPosition,
  ): ReviewCanvasPoint =>
    (position.canvasPoint
      ? canvasPointToClientPoint(canvas, position.canvasPoint)
      : null) ?? {
      x: rect.left + (position.point.xPct / 100) * rect.width,
      y: rect.top + (position.point.yPct / 100) * rect.height,
    };
  const popoverAnchorFor = (
    point: ReviewAnchorPoint,
    clientPoint: ReviewCanvasPoint,
  ): ReviewPopoverAnchor => ({
    clientPoint,
    region,
    preferred: getReviewPopoverPlacement(
      point,
      { x: clientPoint.x - region.left, y: clientPoint.y - region.top },
      { width: region.width, height: region.height },
    ),
  });

  const previewBody: HTMLElement | null =
    canvas.querySelector<HTMLIFrameElement>(
      "iframe[data-design-preview-iframe]",
    )?.contentDocument?.body ?? null;
  const nodesJudgeable =
    Object.keys(frameNodeGeometry).length > 0 ||
    Boolean(previewBody?.firstElementChild);
  const visibleThreads = threads.filter(
    (thread) =>
      thread.root.anchor &&
      (showResolvedComments ||
        thread.root.status !== "resolved" ||
        thread.root.threadId === activeThreadId),
  );
  const positionedThreads = visibleThreads
    .flatMap((thread) => {
      const position = pinPositionFor(thread.root.threadId, thread.root.anchor);
      return position ? [{ thread, position }] : [];
    })
    .map((entry) => ({
      ...entry,
      clientPoint: positionClientPoint(entry.position),
      detached:
        nodesJudgeable &&
        isNodeDetached(entry.thread.root.anchor, entry.position),
    }))
    .filter((entry) => isReviewPointVisible(region, entry.clientPoint));
  // ponytail: bounded review lists make this simple O(n²) cluster scan preferable to a spatial index.
  const pinGroups: Array<{
    key: string;
    point: ReviewAnchorPoint;
    entries: typeof positionedThreads;
  }> = [];
  for (const entry of positionedThreads) {
    const group = pinGroups.find((candidate) => {
      const dx = candidate.point.xPct - entry.position.point.xPct;
      const dy = candidate.point.yPct - entry.position.point.yPct;
      return Math.hypot((dx / 100) * rect.width, (dy / 100) * rect.height) < 32;
    });
    if (group) {
      group.entries.push(entry);
      group.point = {
        xPct:
          group.entries.reduce(
            (sum, item) => sum + item.position.point.xPct,
            0,
          ) / group.entries.length,
        yPct:
          group.entries.reduce(
            (sum, item) => sum + item.position.point.yPct,
            0,
          ) / group.entries.length,
      };
    } else {
      pinGroups.push({
        key: entry.thread.root.threadId,
        point: entry.position.point,
        entries: [entry],
      });
    }
  }
  const draftPinPosition = draftPin
    ? pinPositionFor(null, draftPin.anchor)
    : null;
  const draftClientPoint = draftPinPosition
    ? positionClientPoint(draftPinPosition)
    : null;
  const pinPlacementEnabled = active && canPost && !pendingRepromptId;
  const placementPlaneVisible = pinPlacementEnabled && showPlacementPlane;
  const placementRect = placementPlaneVisible ? workingAreaRect(rect) : rect;
  const cursorLeft = Math.max(placementRect.left, region.left, 0);
  const cursorTop = Math.max(placementRect.top, region.top, 0);
  const cursorRight = Math.min(
    placementRect.left + placementRect.width,
    region.left + region.width,
    window.innerWidth,
  );
  const cursorBottom = Math.min(
    placementRect.top + placementRect.height,
    region.top + region.height,
    region.bottomNotch?.top ?? window.innerHeight,
    window.innerHeight,
  );
  const cursorVisible = cursorRight > cursorLeft && cursorBottom > cursorTop;
  const cursorX = cursorLeft + ((cursorRight - cursorLeft) * cursor.x) / 100;
  const cursorY = cursorTop + ((cursorBottom - cursorTop) * cursor.y) / 100;
  const highlightRect =
    placementPlaneVisible && canvas && highlightTarget
      ? hoverTargetClientRect(canvas, highlightTarget, frameNodeGeometry)
      : null;

  // The first comment is the thread: deleting it takes the replies along.
  const deletingThread = Boolean(
    deleteCandidate &&
    threads.some((thread) => thread.root.id === deleteCandidate.id),
  );
  return createPortal(
    <div
      ref={overlayRootRef}
      data-review-overlay-root
      className="contents"
      onMouseDown={stopReviewOverlayEvent}
      onClick={stopReviewOverlayEvent}
    >
      {/* Focus lands here when the pin it was on is gone. The root is
          `display: contents`, which cannot take focus, and this empty span
          needs the real box `sr-only` gives it. */}
      <span
        ref={focusFallbackRef}
        tabIndex={-1}
        data-review-focus-fallback
        className="sr-only"
      />
      {placementPlaneVisible ? (
        <SelectionSurface
          nativeButton
          ref={placementRef}
          aria-label={t("designEditor.pinComment")}
          aria-description={
            boardGeometry
              ? t("editPanel.sections.canvas")
              : (canvas
                  .closest("[data-screen-card]")
                  ?.getAttribute("aria-label") ?? undefined)
          }
          tabIndex={cursorVisible ? 0 : -1}
          aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Enter Space"
          data-review-click-plane
          data-review-click-plane-target={
            screenAnchorId ?? (boardGeometry ? "board" : undefined)
          }
          className="group fixed z-40 touch-pinch-zoom"
          onKeyDown={(event) => {
            if (
              event.key === "Escape" &&
              !overlayEscapes.has(event.nativeEvent) &&
              !ownedEscapes.has(event.nativeEvent)
            ) {
              event.stopPropagation();
              event.preventDefault();
              escapeRef.current.close();
              return;
            }
            if (event.metaKey || event.ctrlKey || event.altKey) return;
            const dx =
              event.key === "ArrowRight"
                ? 1
                : event.key === "ArrowLeft"
                  ? -1
                  : 0;
            const dy =
              event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
            if (!dx && !dy) return;
            event.preventDefault();
            event.stopPropagation();
            const step = event.shiftKey ? 10 : 1;
            setCursor((point) => ({
              x: clampPercent(point.x + dx * step),
              y: clampPercent(point.y + dy * step),
            }));
            clearHoverNode();
          }}
          style={{
            left: placementRect.left,
            top: placementRect.top,
            width: placementRect.width,
            height: placementRect.height,
            clipPath: placementPlaneClipPath(placementRect),
          }}
          onPointerDown={handlePlacementPointerDown}
          onPointerMove={(event) => {
            if (
              placementDragRef.current &&
              placementDragRef.current.pointerId !== event.pointerId
            )
              return;
            updateRegionPreview(event.clientX, event.clientY);
            scheduleHoverNode(event.clientX, event.clientY);
          }}
          onPointerLeave={clearHoverNode}
          onPointerUp={handlePlacementPointerUp}
          onPointerCancel={(event) => {
            if (placementDragRef.current?.pointerId === event.pointerId)
              cancelPlacement();
            clearHoverNode();
          }}
          onLostPointerCapture={(event) => {
            if (placementDragRef.current?.pointerId === event.pointerId)
              cancelPlacement();
          }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (
              event.detail === 0 &&
              event.clientX === 0 &&
              event.clientY === 0
            ) {
              if (!cursorVisible) return;
              keyboardDraftRef.current = true;
              dropPin(cursorX, cursorY);
              return;
            }
            if (placementDragRef.current) return;
            if (suppressPlacementClickRef.current) {
              suppressPlacementClickRef.current = false;
              return;
            }
            keyboardDraftRef.current = false;
            dropPin(event.clientX, event.clientY);
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none fixed hidden size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-fill-brand bg-surface-raised outline-2 outline-line-focus group-focus-visible:block"
            style={{ left: cursorX, top: cursorY }}
          />
          <span className="sr-only" aria-live="polite">
            {cursor.x}%, {cursor.y}%
          </span>
        </SelectionSurface>
      ) : null}
      <div
        data-review-layer
        className="pointer-events-none fixed inset-0 z-[45]"
        style={{ clipPath: reviewRegionClipPath(region) }}
      >
        {highlightRect ? (
          <div
            data-review-hover-highlight
            className="pointer-events-none fixed z-[41] border-2 border-fill-brand bg-fill-brand-subtle"
            style={{
              left: highlightRect.left,
              top: highlightRect.top,
              width: highlightRect.width,
              height: highlightRect.height,
            }}
          />
        ) : null}
        {pinPlacementEnabled && regionPreview ? (
          <div
            data-review-region-preview
            className="pointer-events-none fixed z-[41] border-2 border-fill-brand bg-fill-brand-subtle"
            style={{
              left: rect.left + (regionPreview.xPct / 100) * rect.width,
              top: rect.top + (regionPreview.yPct / 100) * rect.height,
              width: (regionPreview.widthPct / 100) * rect.width,
              height: (regionPreview.heightPct / 100) * rect.height,
            }}
          />
        ) : null}
        {hiddenPinCount > 0 ? (
          <div
            data-review-hidden-pins
            className="pointer-events-none fixed z-[45] rounded-full border border-border bg-popover px-3 py-1.5 text-xs shadow-lg"
            style={{
              left: region.left + 8,
              top: region.top + region.height - 36,
            }}
          >
            {t("designEditor.pinsNotShown", { count: hiddenPinCount })}
          </div>
        ) : null}
        {pinGroups.map((group) => {
          if (group.entries.length > 1 && expandedClusterKey !== group.key) {
            return (
              <ReviewPinCluster
                key={group.key}
                threads={group.entries.map(({ thread }) => thread)}
                canvasRect={rect}
                point={group.point}
                onClick={() => {
                  setExpandedClusterKey(group.key);
                  const thread = group.entries[0]!.thread;
                  if (threadIsUnread(thread.root.threadId)) {
                    setThreadUnread(thread, false);
                  }
                  setActiveThreadId(thread.root.threadId);
                }}
              />
            );
          }
          return group.entries.map(
            ({ thread, position, clientPoint, detached }) => (
              <ReviewPin
                detached={detached}
                peek={thread.root}
                onPanToReveal={onPanToReveal}
                popoverAnchor={popoverAnchorFor(position.point, clientPoint)}
                key={thread.root.threadId}
                canvasRect={rect}
                point={position.point}
                clientPoint={clientPoint}
                authors={threadPinAuthors(thread)}
                commentCount={thread.replies.length + 1}
                pinRef={(element) => {
                  if (element) {
                    pinElementsRef.current.set(thread.root.threadId, element);
                  } else {
                    pinElementsRef.current.delete(thread.root.threadId);
                  }
                }}
                onClick={() => {
                  if (!draftPin?.draft.trim() && !draftAttachments.length)
                    setDraftPin(null);
                  setDraftComposerOpen(false);
                  setEditCandidate(null);
                  if (threadIsUnread(thread.root.threadId)) {
                    setThreadUnread(thread, false);
                  }
                  setActiveThreadId(thread.root.threadId);
                }}
                active={activeThreadId === thread.root.threadId}
                resolved={thread.root.status === "resolved"}
                unread={threadIsUnread(thread.root.threadId)}
                region={(() => {
                  const parsed = parseReviewAnchor(
                    optimisticAnchors[thread.root.threadId] ??
                      thread.root.anchor,
                  );
                  return parsed?.worldRegion && boardGeometry
                    ? (canvasRegionFromBoardWorldRegion(
                        parsed.worldRegion,
                        boardGeometry,
                      ) ?? parsed.region)
                    : parsed?.region;
                })()}
                canMove={
                  canPost &&
                  thread.root.canDelete === true &&
                  !updateComment.isPending
                }
                onMove={(point) => moveThread(thread, point)}
              >
                {activeThreadId === thread.root.threadId ? (
                  <ReviewThreadPopover
                    thread={thread}
                    detached={detached}
                    canResolve={canResolve}
                    discussion={discussion}
                    onReact={react}
                    pendingReaction={
                      reactToComment.isPending ? reactToComment.variables : null
                    }
                    currentUserEmail={currentUserEmail}
                    canReply={canPost && thread.root.status === "open"}
                    canEditComment={(comment) =>
                      Boolean(
                        canPost &&
                        normalizedCurrentUserEmail &&
                        resolveReviewAgent({
                          createdBy: comment.createdBy,
                          authorName: comment.authorName,
                        }) === null &&
                        comment.authorEmail?.trim().toLowerCase() ===
                          normalizedCurrentUserEmail,
                      )
                    }
                    editingCommentId={editCandidate?.id ?? null}
                    editDraft={editDraft}
                    editMentions={editMentions}
                    updating={updateComment.isPending}
                    onEdit={(comment) => setEditCandidate(comment)}
                    onEditDraftChange={editDraftState.setText}
                    onEditMentionsChange={editDraftState.setMentions}
                    editImages={editImages}
                    editMaxImages={Math.max(
                      0,
                      MAX_REVIEW_COMMENT_IMAGES - editHiddenAttachments.length,
                    )}
                    onEditImagesChange={editDraftState.setImages}
                    editImageTarget={editDraftState.target}
                    onEditCancel={() => {
                      editDraftState.clear();
                      setEditCandidate(null);
                    }}
                    onEditSubmit={submitEdit}
                    unread={threadIsUnread(thread.root.threadId)}
                    onCopyLink={() => void copyThreadLink(thread)}
                    onSetUnread={(unread) => setThreadUnread(thread, unread)}
                    onDeleteThread={() => setDeleteCandidate(thread.root)}
                    canDeleteThread={
                      canPost && (thread.root.canDeleteThread ?? false)
                    }
                    onDeleteComment={setDeleteCandidate}
                    canDeleteComment={(comment) =>
                      canPost && (comment.canDelete ?? false)
                    }
                    onAgentAction={
                      onSendThreadToAgent &&
                      canResolve &&
                      thread.root.status === "open"
                        ? (action) => onSendThreadToAgent(thread, action)
                        : undefined
                    }
                    agentItems={{
                      suggest: Boolean(reviewAgent),
                      apply:
                        Boolean(reviewAgent) &&
                        thread.root.targetId != null &&
                        sourceType === "inline",
                    }}
                    agentActionsDisabled={
                      Boolean(sendingThreadId) ||
                      Boolean(reviewAgent?.isThreadBusy(thread.root.threadId))
                    }
                    reviewAgent={reviewAgent}
                    anchor={popoverAnchorFor(position.point, clientPoint)}
                    replyDraft={replyDraft}
                    replyMentions={replyMentions}
                    mentionOptions={mentionOptions}
                    editMentionOptions={peopleMentionOptions}
                    onMentionQueryChange={onMentionQueryChange}
                    mentionSearching={mentionSearching}
                    mentionFailed={mentionFailed}
                    replyAttachments={replyAttachments}
                    onReplyAttachmentsChange={replyDraftState.setImages}
                    replyImageTarget={replyDraftState.target}
                    onReplyDraftChange={replyDraftState.setText}
                    onReplyMentionsChange={replyDraftState.setMentions}
                    onClose={dismissActiveThread}
                    onReply={() => {
                      const body = replyDraft.trim();
                      if (!body && !replyAttachments.length) return;
                      const sentMentions = replyMentions;
                      const sentDraft = replyDraftState;
                      replyComment.mutate(
                        {
                          resourceType,
                          resourceId,
                          commentId: thread.root.id,
                          body,
                          ...(replyMentions.length
                            ? { mentions: [...replyMentions] }
                            : {}),
                          ...(replyAttachments.length
                            ? {
                                metadata: {
                                  attachments:
                                    reviewCommentImageMetadata(
                                      replyAttachments,
                                    ),
                                },
                              }
                            : {}),
                        },
                        {
                          onSuccess: (comment) => {
                            sentDraft.clear();
                            startAgentFromComment(comment, sentMentions);
                          },
                          onError: (error) =>
                            reportWriteFailure(error, {
                              label: t("review.replyFailed"),
                            }),
                        },
                      );
                    }}
                    onStatusChange={() =>
                      resolveThread.mutate(
                        {
                          resourceType,
                          resourceId,
                          threadId: thread.root.threadId,
                          status:
                            thread.root.status === "open" ? "resolved" : "open",
                        },
                        {
                          onSuccess: () => {
                            if (
                              activeThreadIdRef.current === thread.root.threadId
                            ) {
                              focusReturnRef.current = focusReturnTo(
                                thread.root.threadId,
                              );
                              setActiveThreadId(null);
                            }
                            if (thread.root.status === "open") {
                              const resolvedToastId = toast.add({
                                type: "success",
                                title: t("review.resolved"),
                                actionProps: {
                                  children: t("review.undo"),
                                  onClick: () => {
                                    toast.close(resolvedToastId);
                                    resolveThread.mutate({
                                      resourceType,
                                      resourceId,
                                      threadId: thread.root.threadId,
                                      status: "open",
                                    });
                                  },
                                },
                              });
                            } else {
                              toast.add({
                                type: "success",
                                title: t("review.reopen"),
                              });
                            }
                          },
                          onError: (error) =>
                            reportWriteFailure(error, {
                              label: t("review.resolveFailed"),
                            }),
                        },
                      )
                    }
                    replying={replyComment.isPending}
                    resolving={resolveThread.isPending}
                  />
                ) : null}
              </ReviewPin>
            ),
          );
        })}
        {draftPin &&
        draftPinPosition &&
        draftClientPoint &&
        isReviewPointVisible(region, draftClientPoint) ? (
          <ReviewPin
            key={draftPin.id}
            canvasRect={rect}
            point={draftPinPosition.point}
            clientPoint={draftClientPoint}
            authors={[
              currentUserEmail !== undefined ? { email: currentUserEmail } : {},
            ]}
            draft
            pending={Boolean(pendingRepromptId)}
            onClick={() => {
              if (pendingRepromptId) return;
              setActiveThreadId(null);
              setDraftComposerOpen(true);
            }}
            active={draftComposerOpen}
          >
            {draftComposerOpen ? (
              <DraftComposer
                value={draftPin.draft}
                mentions={draftMentions}
                mentionOptions={
                  draftMode === "reprompt"
                    ? peopleMentionOptions
                    : mentionOptions
                }
                onMentionsChange={setDraftMentions}
                onMentionQueryChange={onMentionQueryChange}
                mentionSearching={mentionSearching}
                mentionFailed={mentionFailed}
                attachments={draftAttachments}
                onAttachmentsChange={setDraftAttachments}
                onChange={(value) => {
                  setDraftPin((current) =>
                    current ? { ...current, draft: value } : current,
                  );
                  setDraftMentions((current) =>
                    current.filter((mention) =>
                      value.includes(`@${mention.label}`),
                    ),
                  );
                }}
                onCancel={dismissDraft}
                onSubmit={() => {
                  if (draftMode === "reprompt") {
                    if (sourceType !== "inline") {
                      toast.add({
                        type: "error",
                        title: t("designEditor.nodeRewrite.sendFailed"),
                      });
                      return;
                    }
                    void submitReprompt(draftPin, draftAttachments);
                    return;
                  }
                  postDraft(
                    { ...draftPin, resolutionTarget: "human" },
                    draftAttachments,
                    draftMentions,
                  );
                }}
                reprompt={draftMode === "reprompt"}
                currentUserEmail={currentUserEmail}
                anchor={popoverAnchorFor(
                  draftPinPosition.point,
                  draftClientPoint,
                )}
                submitting={createComment.isPending || agentSubmitting}
              />
            ) : null}
          </ReviewPin>
        ) : null}
      </div>
      <AlertDialog
        open={Boolean(deleteCandidate)}
        onOpenChange={(open) => {
          if (!open && !deleteComment.isPending) setDeleteCandidate(null);
        }}
      >
        <AlertDialogPopup
          data-review-popover
          backdropProps={{
            "data-review-popover": "",
            "data-review-confirmation-overlay": "",
          }}
          finalFocus={() => {
            if (!focusCardAfterDeleteRef.current) return true;
            focusCardAfterDeleteRef.current = false;
            return document.querySelector<HTMLElement>(
              "[data-review-thread-card]",
            );
          }}
        >
          <AlertDialogTitle>
            {deletingThread
              ? t("review.deleteThreadTitle")
              : t("review.deleteCommentTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {deletingThread
              ? t("review.deleteThreadDescription")
              : t("review.deleteCommentDescription")}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteComment.isPending}>
              {t("review.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              disabled={!deleteCandidate || deleteComment.isPending}
              onClick={() => {
                const candidate = deleteCandidate;
                if (!candidate) return;
                // The optimistic delete unmounts the pin before this succeeds.
                const returnTo = deletingThread
                  ? focusReturnTo(candidate.threadId)
                  : null;
                deleteComment.mutate(
                  { resourceType, resourceId, commentId: candidate.id },
                  {
                    onSuccess: () => {
                      setDeleteCandidate(null);
                      if (!deletingThread) {
                        focusCardAfterDeleteRef.current = true;
                      } else if (
                        activeThreadIdRef.current === candidate.threadId
                      ) {
                        focusReturnRef.current = returnTo;
                        closeActiveThread();
                      }
                    },
                    onError: (error) =>
                      reportWriteFailure(error, {
                        label: t("review.postFailed"),
                      }),
                  },
                );
              }}
            >
              {deletingThread
                ? t("review.deleteThread")
                : t("review.deleteComment")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </div>,
    document.body,
  );
}

function reviewPinAuthor(comment: ReviewComment): ReviewPinAuthor {
  return {
    name: comment.authorName,
    email: comment.authorEmail,
    agent: resolveReviewAgent({
      createdBy: comment.createdBy,
      authorName: comment.authorName,
    }),
  };
}

function threadPinAuthors(thread: ReviewThread): ReviewPinAuthor[] {
  return [thread.root, ...thread.replies].map(reviewPinAuthor);
}

const MAX_NAMED_PIN_AUTHORS = 2;

function reviewThreadPinLabel({
  t,
  formatList,
  authors,
  count,
  unread,
  resolved,
}: {
  t: ReturnType<typeof useT>;
  formatList: ReturnType<typeof useFormatters>["formatList"];
  authors: ReviewPinAuthor[];
  count: number;
  unread: boolean;
  resolved: boolean;
}): string {
  const names = uniqueReviewPinAuthors(authors).map((author) =>
    author.agent
      ? author.name?.trim() || t("review.agentBadge")
      : author.name?.trim() || author.email?.trim() || t("review.reviewer"),
  );
  const named = names.slice(0, MAX_NAMED_PIN_AUTHORS);
  const others = names.length - named.length;
  const summary = t("review.pin.thread", {
    authors: formatList(
      others > 0
        ? [...named, t("review.pin.authorsOther", { count: others })]
        : named,
    ),
    count,
  });
  const states: string[] = [];
  if (unread) states.push(t("review.pin.unread"));
  if (resolved) states.push(t("review.pin.resolved"));
  return states.length
    ? formatList([summary, formatList(states)], { type: "unit" })
    : summary;
}

function ReviewPin({
  point,
  canvasRect,
  clientPoint,
  active,
  authors,
  commentCount,
  draft = false,
  pending = false,
  resolved = false,
  unread = false,
  detached = false,
  peek,
  popoverAnchor,
  region,
  canMove = false,
  onMove,
  onClick,
  onPanToReveal,
  pinRef,
  children,
}: {
  point: ReviewAnchorPoint;
  canvasRect: DOMRect;
  clientPoint?: ReviewCanvasPoint | null | undefined;
  /** This pin's card is open. */
  active: boolean;
  authors: ReviewPinAuthor[];
  commentCount?: number;
  /** The pin of a comment that is not posted yet; it reads as "Draft comment". */
  draft?: boolean;
  pending?: boolean;
  resolved?: boolean;
  unread?: boolean;
  detached?: boolean;
  peek?: ReviewComment;
  popoverAnchor?: ReviewPopoverAnchor;
  region?: ReviewAnchorRegion | undefined;
  canMove?: boolean;
  onMove?: (point: ReviewAnchorPoint) => void;
  onClick: () => void;
  onPanToReveal?: ((overflow: ReviewCanvasPoint) => void) | undefined;
  pinRef?: Ref<HTMLButtonElement> | undefined;
  children?: ReactNode;
}) {
  const t = useT();
  const formatters = useFormatters();
  const { formatList } = formatters;
  const peekId = useId();
  const intent = usePeekIntent();
  const pinElementRef = useRef<HTMLButtonElement | null>(null);
  const setPinElement = useCallback(
    (element: HTMLButtonElement | null) => {
      pinElementRef.current = element;
      if (typeof pinRef === "function") pinRef(element);
      else if (pinRef) pinRef.current = element;
    },
    [pinRef],
  );
  const [peekPinSize, setPeekPinSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const peekClickedRef = useRef(false);
  const peekEnabled =
    Boolean(peek) && Boolean(popoverAnchor) && !draft && !pending;
  const peekWanted = peekEnabled && intent.wanted && !active;
  useLayoutEffect(() => {
    if (peekWanted) {
      const pin = pinElementRef.current;
      if (!pin) return;
      setPeekPinSize(
        (current) =>
          current ?? { width: pin.offsetWidth, height: pin.offsetHeight },
      );
      return;
    }
    if (!peekEnabled || active) {
      setPeekPinSize(null);
      return;
    }
    const timer = window.setTimeout(() => setPeekPinSize(null), PEEK_SHRINK_MS);
    return () => window.clearTimeout(timer);
  }, [active, peekEnabled, peekWanted]);
  const peekOpen = peekWanted && peekPinSize !== null;
  const mirrored =
    !onPanToReveal &&
    popoverAnchor !== undefined &&
    !reviewPinCardFitsAfter(popoverAnchor.clientPoint, popoverAnchor.region);
  const movedRef = useRef(false);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const dragPointRef = useRef<ReviewAnchorPoint | null>(null);
  const pointerMoveHandlerRef = useRef<((event: PointerEvent) => void) | null>(
    null,
  );
  const pointerUpHandlerRef = useRef<(() => void) | null>(null);
  const stopPointerTracking = useCallback(() => {
    const pointerMoveHandler = pointerMoveHandlerRef.current;
    const pointerUpHandler = pointerUpHandlerRef.current;
    if (pointerMoveHandler)
      window.removeEventListener("pointermove", pointerMoveHandler);
    if (pointerUpHandler) {
      window.removeEventListener("pointerup", pointerUpHandler);
      window.removeEventListener("pointercancel", pointerUpHandler);
    }
    pointerMoveHandlerRef.current = null;
    pointerUpHandlerRef.current = null;
  }, []);
  const handlePointerMove = (event: PointerEvent) => {
    const start = pointerStartRef.current;
    if (!start || !onMove) return;
    if (
      Math.abs(event.clientX - start.x) > 3 ||
      Math.abs(event.clientY - start.y) > 3
    ) {
      movedRef.current = true;
    }
    if (!movedRef.current) return;
    const xPct = clampPercent(
      ((event.clientX - canvasRect.left) / canvasRect.width) * 100,
    );
    const yPct = clampPercent(
      ((event.clientY - canvasRect.top) / canvasRect.height) * 100,
    );
    dragPointRef.current = { xPct, yPct };
  };
  const handlePointerUp = () => {
    if (movedRef.current && dragPointRef.current)
      onMove?.(dragPointRef.current);
    pointerStartRef.current = null;
    dragPointRef.current = null;
    stopPointerTracking();
  };
  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!canMove || event.button !== 0 || !onMove) return;
    event.preventDefault();
    event.stopPropagation();
    movedRef.current = false;
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
    dragPointRef.current = null;
    pointerMoveHandlerRef.current = handlePointerMove;
    pointerUpHandlerRef.current = handlePointerUp;
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
  };
  useEffect(
    () => () => {
      stopPointerTracking();
      pointerStartRef.current = null;
      dragPointRef.current = null;
    },
    [stopPointerTracking],
  );
  return (
    <div
      data-review-popover
      className="pointer-events-auto fixed z-[45]"
      style={{
        left:
          clientPoint?.x ??
          canvasRect.left + (point.xPct / 100) * canvasRect.width,
        top:
          clientPoint?.y ??
          canvasRect.top + (point.yPct / 100) * canvasRect.height,
      }}
    >
      {region ? (
        <div
          data-review-region
          className="pointer-events-none fixed z-[44] border-2 border-fill-brand/60 bg-fill-brand-subtle"
          style={{
            left: canvasRect.left + (region.xPct / 100) * canvasRect.width,
            top: canvasRect.top + (region.yPct / 100) * canvasRect.height,
            width: (region.widthPct / 100) * canvasRect.width,
            height: (region.heightPct / 100) * canvasRect.height,
          }}
        />
      ) : null}
      {peek && peekPinSize && !active ? (
        <div
          data-review-peek
          className="pointer-events-none absolute"
          style={{
            left: ((mirrored ? 1 : -1) * peekPinSize.width) / 2,
            top: peekPinSize.height / 2,
          }}
        >
          <div
            className={cn("absolute bottom-0", mirrored ? "right-0" : "left-0")}
          >
            <CommentPeek
              id={peekId}
              open={peekOpen}
              alignEnd={mirrored}
              unread={unread}
              pinSize={peekPinSize}
              onPointerEnter={intent.enter}
              onPointerLeave={intent.leave}
              onClick={() => {
                peekClickedRef.current = true;
                intent.dismiss();
                onClick();
              }}
            >
              <CommentPeekAvatars>
                {uniqueReviewPinAuthors(authors)
                  .slice(0, MAX_REVIEW_PIN_AUTHORS)
                  .map((author, index) => (
                    <CommentPeekAvatar key={index}>
                      <ReviewAuthorAvatar
                        name={author.name?.trim() || author.email?.trim() || ""}
                        email={author.email}
                        agent={author.agent}
                        size={24}
                        decorative
                      />
                    </CommentPeekAvatar>
                  ))}
              </CommentPeekAvatars>
              <CommentPeekHeader>
                <CommentPeekAuthor>
                  {peek.authorName?.trim() ||
                    peek.authorEmail?.trim() ||
                    t("review.reviewer")}
                </CommentPeekAuthor>
                <CommentPeekTime>
                  <time dateTime={peek.createdAt}>
                    {formatReviewCommentRelativeTime(
                      peek.createdAt,
                      formatters,
                    )}
                  </time>
                </CommentPeekTime>
              </CommentPeekHeader>
              <CommentPeekBody>
                <CommentBody
                  compact
                  body={peek.body}
                  mentions={peek.mentions}
                />
              </CommentPeekBody>
              {commentCount !== undefined && commentCount > 1 ? (
                <CommentPeekMeta>
                  {t("review.repliesCount", { count: commentCount - 1 })}
                </CommentPeekMeta>
              ) : null}
            </CommentPeek>
          </div>
        </div>
      ) : null}
      <ReviewPinBadge
        data-review-pin
        data-review-unread={unread ? "true" : undefined}
        data-review-node-detached={detached ? "true" : undefined}
        authors={authors}
        {...(commentCount !== undefined ? { count: commentCount } : {})}
        ref={setPinElement}
        selected={active}
        resolved={resolved}
        unread={unread}
        pending={pending}
        peeking={peekPinSize !== null && !active}
        className={cn(
          "-translate-x-1/2 -translate-y-1/2",
          canMove && "cursor-grab active:cursor-grabbing",
        )}
        onClick={(event) => {
          event.stopPropagation();
          if (movedRef.current) {
            movedRef.current = false;
            event.preventDefault();
            return;
          }
          intent.dismiss();
          onClick();
        }}
        onPointerDown={(event) => {
          intent.dismiss();
          handlePointerDown(event);
        }}
        onPointerEnter={(event) => {
          if (event.buttons === 0) intent.enter();
        }}
        onPointerLeave={intent.leave}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) intent.focus();
          else intent.blur();
        }}
        onBlur={intent.blur}
        aria-describedby={peek && peekOpen ? peekId : undefined}
        onKeyDown={(event) => {
          if (!canMove || !onMove || !event.key.startsWith("Arrow")) return;
          const step = event.shiftKey ? 5 : 1;
          const delta =
            event.key === "ArrowLeft"
              ? { xPct: -step, yPct: 0 }
              : event.key === "ArrowRight"
                ? { xPct: step, yPct: 0 }
                : event.key === "ArrowUp"
                  ? { xPct: 0, yPct: -step }
                  : { xPct: 0, yPct: step };
          event.preventDefault();
          event.stopPropagation();
          onMove({
            xPct: clampPercent(point.xPct + delta.xPct),
            yPct: clampPercent(point.yPct + delta.yPct),
          });
        }}
        ariaLabel={
          draft
            ? t("review.pin.draft")
            : reviewThreadPinLabel({
                t,
                formatList,
                authors,
                count: commentCount ?? 1,
                unread,
                resolved,
              })
        }
        aria-expanded={active}
        aria-haspopup="dialog"
        aria-keyshortcuts={
          canMove ? "ArrowUp ArrowDown ArrowLeft ArrowRight" : undefined
        }
      />
      <ReviewPeekOriginContext.Provider
        value={
          draft
            ? null
            : {
                placement: mirrored
                  ? REVIEW_PIN_CARD_MIRRORED_PLACEMENT
                  : REVIEW_PIN_CARD_PLACEMENT,
                clickedRef: peekClickedRef,
                panToReveal: onPanToReveal,
              }
        }
      >
        {children}
      </ReviewPeekOriginContext.Provider>
    </div>
  );
}

function ReviewPinCluster({
  threads,
  point,
  canvasRect,
  onClick,
}: {
  threads: ReviewThread[];
  point: ReviewAnchorPoint;
  canvasRect: DOMRect;
  onClick: () => void;
}) {
  const t = useT();
  return (
    <ReviewPinBadge
      data-review-pin-cluster
      authors={threads.map(({ root }) => reviewPinAuthor(root))}
      count={threads.length}
      className="pointer-events-auto fixed z-[45] -translate-x-1/2 -translate-y-1/2"
      style={{
        left: canvasRect.left + (point.xPct / 100) * canvasRect.width,
        top: canvasRect.top + (point.yPct / 100) * canvasRect.height,
      }}
      ariaLabel={t("review.commentsInCluster", { count: threads.length })}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    />
  );
}

// Placement depends on the popover's own height, which is only known once its
// content has rendered, so the frame measures itself before the first paint.
function ReviewPopoverFrame({
  anchor,
  openedFromPeek = false,
  children,
}: {
  anchor: ReviewPopoverAnchor;
  children: ReactNode;
  openedFromPeek?: boolean;
}) {
  const origin = useContext(ReviewPeekOriginContext);
  const placement = openedFromPeek ? origin?.placement : undefined;
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const measure = useCallback(() => {
    const element = ref.current;
    if (!element) return;
    const history = element.querySelector<HTMLElement>("[data-review-history]");
    const hiddenHistory = history
      ? history.scrollHeight - history.clientHeight
      : 0;
    setHeight(
      element.scrollHeight +
        element.offsetHeight -
        element.clientHeight +
        hiddenHistory,
    );
  }, []);
  useLayoutEffect(measure);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    const messages = element.querySelector("[data-review-history] > div");
    if (messages) observer.observe(messages);
    return () => observer.disconnect();
  }, [measure]);
  const box = getReviewPopoverBox(
    anchor.clientPoint,
    anchor.region,
    placement ?? anchor.preferred,
    height,
    placement !== undefined,
  );
  const revealed = useRef(false);
  useEffect(() => {
    const panToReveal = origin?.panToReveal;
    if (revealed.current || !panToReveal || !placement || height <= 0) return;
    revealed.current = true;
    const overflow = getReviewPopoverOverflow(
      anchor.clientPoint,
      anchor.region,
      placement,
      height,
    );
    if (overflow.x !== 0 || overflow.y !== 0) panToReveal(overflow);
  }, [anchor, height, origin, placement]);
  return (
    <div
      ref={ref}
      data-review-popover
      className="absolute z-[260] overflow-y-auto overflow-x-hidden rounded-popup bg-popover shadow-elevation-4 ring-1 ring-border"
      style={{
        left: box.left,
        top: box.top,
        width: box.width,
        maxHeight: box.maxHeight,
      }}
      onClick={(event) => event.stopPropagation()}
    >
      {children}
    </div>
  );
}

function DraftComposer({
  value,
  mentions,
  mentionOptions,
  onMentionsChange,
  onMentionQueryChange,
  mentionSearching,
  mentionFailed,
  attachments,
  onAttachmentsChange,
  onChange,
  onCancel,
  onSubmit,
  reprompt,
  currentUserEmail,
  anchor,
  submitting,
}: {
  value: string;
  mentions: readonly ReviewMention[];
  mentionOptions: readonly ReviewMentionOption[];
  onMentionsChange: (mentions: ReviewMention[]) => void;
  onMentionQueryChange: (query: string) => void;
  mentionSearching: boolean;
  mentionFailed: boolean;
  attachments: ReviewCommentImage[];
  onAttachmentsChange: (attachments: ReviewCommentImage[]) => void;
  onChange: (value: string) => void;
  onCancel: () => void;
  onSubmit: () => void;
  reprompt: boolean;
  currentUserEmail?: string | null;
  anchor: ReviewPopoverAnchor;
  submitting: boolean;
}) {
  const t = useT();
  return (
    <ReviewPopoverFrame anchor={anchor}>
      <ReviewThreadCardFrame
        className="w-full border-0 shadow-none"
        title={
          reprompt
            ? t("designEditor.nodeRewrite.composerTitle")
            : t("review.threadTitle")
        }
        closeLabel={t("designEditor.close")}
        onClose={() => {
          if (!submitting) onCancel();
        }}
      >
        <div className="flex items-start gap-2 px-3 py-4">
          <ReviewCurrentUserAvatar
            className="mt-0.5"
            email={currentUserEmail}
          />
          <ReviewCommentComposer
            className="min-w-0 flex-1"
            autoFocus
            value={value}
            mentions={mentions}
            onMentionsChange={onMentionsChange}
            mentionOptions={mentionOptions}
            onMentionQueryChange={onMentionQueryChange}
            mentionOptionsLoading={mentionSearching}
            mentionOptionsFailed={mentionFailed}
            mentionFailedLabel={t("review.mentionsFailed")}
            agentsLabel={t("review.agent.sectionLabel")}
            showCommentTools
            emojiLabel={t("review.addEmoji")}
            mentionLabel={t("review.mention")}
            noMentionsLabel={t("review.noMentions")}
            formatLabels={reviewFormatLabels(t)}
            images={attachments}
            onImagesChange={onAttachmentsChange}
            {...reviewImageLabels(t)}
            disabled={submitting}
            onChange={onChange}
            onSubmit={onSubmit}
            submittingTarget={submitting ? "human" : null}
            placeholder={t("review.placeholder")}
            commentLabel={t("review.commentMode")}
            contextLabel={
              reprompt ? t("designEditor.nodeRewrite.willPreview") : undefined
            }
            onEscape={onCancel}
          />
        </div>
      </ReviewThreadCardFrame>
    </ReviewPopoverFrame>
  );
}

function reviewFormatLabels(
  t: ReturnType<typeof useT>,
): ReviewComposerFormatLabels {
  return {
    toolbar: t("review.format.toolbar"),
    bold: t("review.format.bold"),
    italic: t("review.format.italic"),
    strike: t("review.format.strike"),
    code: t("review.format.code"),
    link: t("review.format.link"),
    linkField: t("review.format.linkField"),
    linkPlaceholder: t("review.format.linkPlaceholder"),
    applyLink: t("review.format.applyLink"),
    removeLink: t("review.format.removeLink"),
  };
}

function reviewImageLabels(t: ReturnType<typeof useT>) {
  return {
    attachImageLabel: t("review.attachImage"),
    removeImageLabel: t("review.removeImage"),
    imageUploadFailedLabel: t("review.imageUploadFailed"),
  };
}

// A reaction in flight shows on the chip before the server confirms it.
function reactionsWithPending(
  reactions: readonly ReviewCommentReaction[],
  commentId: string,
  pending: PendingReviewReaction | null,
): ReviewCommentReaction[] {
  if (pending?.commentId !== commentId) return [...reactions];
  const known = reactions.some((entry) => entry.reaction === pending.reaction);
  return [
    ...reactions,
    ...(!known && pending.active
      ? [{ reaction: pending.reaction, count: 0, reactedByMe: false }]
      : []),
  ]
    .map((entry) =>
      entry.reaction === pending.reaction
        ? {
            ...entry,
            count:
              entry.count + Number(pending.active) - Number(entry.reactedByMe),
            reactedByMe: pending.active,
          }
        : entry,
    )
    .filter((entry) => entry.count > 0);
}

function ReviewThreadPopover({
  thread,
  detached,
  canResolve,
  discussion,
  onReact,
  pendingReaction,
  replying,
  resolving,
  canReply,
  canEditComment,
  editingCommentId,
  editDraft,
  editMentions,
  editImages,
  editMaxImages,
  onEditImagesChange,
  editImageTarget,
  updating,
  onEdit,
  onEditDraftChange,
  onEditMentionsChange,
  onEditCancel,
  onEditSubmit,
  unread,
  onCopyLink,
  onSetUnread,
  onDeleteThread,
  canDeleteThread,
  onDeleteComment,
  canDeleteComment,
  onAgentAction,
  agentItems,
  agentActionsDisabled,
  reviewAgent,
  anchor,
  currentUserEmail,
  replyDraft,
  replyMentions,
  mentionOptions,
  editMentionOptions,
  onMentionQueryChange,
  mentionSearching,
  mentionFailed,
  replyAttachments,
  onReplyAttachmentsChange,
  replyImageTarget,
  onReplyDraftChange,
  onReplyMentionsChange,
  onClose,
  onReply,
  onStatusChange,
}: {
  thread: ReviewThread;
  detached: boolean;
  canResolve: boolean;
  discussion?: ReviewDiscussionState | undefined;
  onReact: (commentId: string, reaction: string, active: boolean) => void;
  pendingReaction: PendingReviewReaction | null;
  replying: boolean;
  resolving: boolean;
  canReply: boolean;
  canEditComment: (comment: ReviewComment) => boolean;
  editingCommentId: string | null;
  editDraft: string;
  editMentions: readonly ReviewMention[];
  editImages: readonly ReviewCommentImage[];
  editMaxImages: number;
  onEditImagesChange: (images: ReviewCommentImage[]) => void;
  editImageTarget: string | null;
  updating: boolean;
  onEdit: (comment: ReviewComment) => void;
  onEditDraftChange: (value: string) => void;
  onEditMentionsChange: (mentions: ReviewMention[]) => void;
  onEditCancel: () => void;
  onEditSubmit: () => void;
  unread: boolean;
  onCopyLink: () => void;
  onSetUnread: (unread: boolean) => void;
  /** Deletes the thread and its replies. */
  onDeleteThread: () => void;
  canDeleteThread: boolean;
  onDeleteComment: (comment: ReviewComment) => void;
  canDeleteComment: (comment: ReviewComment) => boolean;
  /** Set only for editors on an open thread; it backs the agent menu items. */
  onAgentAction: ((action: ReviewThreadAgentAction) => void) | undefined;
  /** Send to agent always shows; the review-agent items need a connected controller. */
  agentItems: { suggest: boolean; apply: boolean };
  agentActionsDisabled: boolean;
  reviewAgent: ReviewAgentController | null;
  anchor: ReviewPopoverAnchor;
  currentUserEmail?: string | null | undefined;
  replyDraft: string;
  replyMentions: readonly ReviewMention[];
  mentionOptions: readonly ReviewMentionOption[];
  /** A comment edit never starts a run, so it offers people only. */
  editMentionOptions: readonly ReviewMention[];
  onMentionQueryChange: (query: string) => void;
  mentionSearching: boolean;
  mentionFailed: boolean;
  replyAttachments: readonly ReviewCommentImage[];
  onReplyAttachmentsChange: (attachments: ReviewCommentImage[]) => void;
  replyImageTarget: string | null;
  onReplyDraftChange: (value: string) => void;
  onReplyMentionsChange: (mentions: ReviewMention[]) => void;
  onClose: () => void;
  onReply: () => void;
  onStatusChange: () => void;
}) {
  const t = useT();
  const cardRef = useRef<HTMLDivElement>(null);
  const peekOrigin = useContext(ReviewPeekOriginContext);
  const [openedFromPeek] = useState(
    () => peekOrigin?.clickedRef.current === true,
  );
  const peekClicked = useRef(peekOrigin?.clickedRef);
  useEffect(() => {
    if (peekClicked.current) peekClicked.current.current = false;
  }, []);
  useEffect(() => {
    if (editingCommentId !== null) return;
    const card = cardRef.current;
    card?.focus({ preventScroll: true });
    if (!openedFromPeek || !card) return;
    const frame = requestAnimationFrame(() =>
      card
        .querySelector<HTMLElement>("[data-review-reply-input]")
        ?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [editingCommentId, openedFromPeek]);
  const resolvedStatus = thread.root.status === "resolved";
  const canToggleResolution =
    canResolve && (thread.root.status === "open" || resolvedStatus);
  const agentRequest = reviewAgent?.requestForThread(thread.root.threadId);
  const itemLabels = {
    reviewerLabel: t("review.reviewer"),
    agentBadgeLabel: t("review.agentBadge"),
    resolvedLabel: t("review.resolved"),
    unreadLabel: t("review.unread"),
    addReactionLabel: t("review.addReaction"),
    reactionLabel: ({
      emoji,
      count,
      includesYou,
    }: {
      emoji: string;
      count: number;
      includesYou: boolean;
    }) =>
      t(includesYou ? "review.reaction.labelMine" : "review.reaction.label", {
        emoji,
        count,
      }),
  };
  const commentItem = (comment: ReviewComment, variant: "root" | "reply") => (
    <ReviewCommentItem
      key={comment.id}
      comment={comment}
      variant={variant}
      {...itemLabels}
      unread={variant === "root" && unread}
      showReactions
      reactions={reactionsWithPending(
        discussion?.reactions[comment.id] ?? [],
        comment.id,
        pendingReaction,
      )}
      canReact={discussion?.canReact ?? false}
      onReact={(target, reaction, active) =>
        onReact(target.id, reaction, active)
      }
      menu={
        <ReviewCommentMenu
          moreActionsLabel={t("review.moreActions")}
          ariaLabel={t("review.moreActionsFor", {
            author:
              comment.authorName?.trim() ||
              comment.authorEmail?.trim() ||
              t("review.reviewer"),
          })}
          editLabel={t("review.editComment")}
          deleteLabel={`${t("review.deleteComment")}…`}
          onEdit={canEditComment(comment) ? () => onEdit(comment) : undefined}
          // The first comment is the thread; its delete is the thread menu's.
          onDelete={
            variant === "reply" && canDeleteComment(comment)
              ? () => onDeleteComment(comment)
              : undefined
          }
        />
      }
      editor={
        editingCommentId === comment.id ? (
          <ReviewCommentComposer
            value={editDraft}
            mentions={editMentions}
            onMentionsChange={onEditMentionsChange}
            mentionOptions={editMentionOptions}
            onMentionQueryChange={onMentionQueryChange}
            mentionOptionsLoading={mentionSearching}
            mentionOptionsFailed={mentionFailed}
            mentionFailedLabel={t("review.mentionsFailed")}
            showCommentTools
            emojiLabel={t("review.addEmoji")}
            mentionLabel={t("review.mention")}
            noMentionsLabel={t("review.noMentions")}
            formatLabels={reviewFormatLabels(t)}
            images={editImages}
            maxImages={editMaxImages}
            onImagesChange={onEditImagesChange}
            imageTarget={editImageTarget}
            {...reviewImageLabels(t)}
            textareaProps={{ "aria-label": t("review.editComment") }}
            autoFocus
            disabled={updating}
            onChange={onEditDraftChange}
            onSubmit={() => onEditSubmit()}
            commentLabel={t("review.save")}
            placeholder={t("review.editComment")}
            onEscape={onEditCancel}
          />
        ) : undefined
      }
    />
  );
  return (
    <ReviewPopoverFrame anchor={anchor} openedFromPeek={openedFromPeek}>
      <ReviewThreadCardFrame
        ref={cardRef}
        className="max-h-[inherit] w-full overflow-visible border-0 shadow-none"
        title={t("review.threadTitle")}
        menu={
          <ReviewThreadMenu
            moreActionsLabel={t("review.moreActions")}
            sendToAgentLabel={t("review.sendToAgent")}
            suggestChangesLabel={t("review.suggestChanges")}
            applyAndResolveLabel={t("review.applyChangesAndResolve")}
            copyLinkLabel={t("review.copyLink")}
            deleteLabel={`${t("review.deleteThread")}…`}
            onSendToAgent={onAgentAction && (() => onAgentAction("send"))}
            onSuggestChanges={
              onAgentAction && agentItems.suggest
                ? () => onAgentAction("suggest")
                : undefined
            }
            onApplyAndResolve={
              onAgentAction && agentItems.apply
                ? () => onAgentAction("apply")
                : undefined
            }
            agentActionsDisabled={agentActionsDisabled}
            onCopyLink={onCopyLink}
            onDelete={canDeleteThread ? onDeleteThread : undefined}
          />
        }
        resolved={resolvedStatus}
        onResolve={canToggleResolution ? onStatusChange : undefined}
        onReopen={canToggleResolution ? onStatusChange : undefined}
        resolving={resolving}
        resolveLabel={t("review.resolve")}
        reopenLabel={t("review.reopen")}
        onClose={onClose}
        closeLabel={t("review.closeThread")}
      >
        <div data-review-history className="min-h-8 overflow-y-auto">
          <div className={cn("flex flex-col", !canReply && "pb-3")}>
            {detached ? (
              <Text role="status" className="px-3 pt-2 text-fg-muted">
                {t("review.nodeDetached")}
              </Text>
            ) : null}
            {commentItem(thread.root, "root")}
            {thread.replies.map((reply) => commentItem(reply, "reply"))}
          </div>
          {reviewAgent ? (
            <ReviewAgentRequestStatus
              className={cn(!canReply && "pb-3")}
              request={agentRequest}
              thread={thread}
              starting={reviewAgent.startingThreadIds.has(thread.root.threadId)}
              startingAgentName={reviewAgent.startingAgentName(
                thread.root.threadId,
              )}
              stopping={
                agentRequest !== undefined &&
                reviewAgent.stoppingRequestIds.has(agentRequest.requestId)
              }
              onStop={(request) => void reviewAgent.stop(request)}
              onOpen={reviewAgent.open}
              onRetry={(request) => void reviewAgent.retry(request)}
            />
          ) : null}
        </div>
        {canReply ? (
          <div className="group/reply flex shrink-0 items-start gap-2 px-3 py-4">
            <div className="mt-2 shrink-0 group-has-data-expanded/reply:mt-0.5">
              <ReviewCurrentUserAvatar email={currentUserEmail} />
            </div>
            <ReviewCommentComposer
              className="min-w-0 flex-1"
              variant="reply"
              value={replyDraft}
              mentions={replyMentions}
              onMentionsChange={onReplyMentionsChange}
              mentionOptions={mentionOptions}
              onMentionQueryChange={onMentionQueryChange}
              mentionOptionsLoading={mentionSearching}
              mentionOptionsFailed={mentionFailed}
              mentionFailedLabel={t("review.mentionsFailed")}
              agentsLabel={t("review.agent.sectionLabel")}
              showCommentTools
              images={replyAttachments}
              onImagesChange={onReplyAttachmentsChange}
              imageTarget={replyImageTarget}
              {...reviewImageLabels(t)}
              emojiLabel={t("review.addEmoji")}
              mentionLabel={t("review.mention")}
              noMentionsLabel={t("review.noMentions")}
              formatLabels={reviewFormatLabels(t)}
              textareaProps={{ "data-review-reply-input": true }}
              disabled={replying || resolving}
              onChange={onReplyDraftChange}
              onSubmit={() => onReply()}
              submittingTarget={replying ? "human" : null}
              commentLabel={t("review.reply")}
              placeholder={t("review.reply")}
              onEscape={onClose}
            />
          </div>
        ) : null}
      </ReviewThreadCardFrame>
    </ReviewPopoverFrame>
  );
}

/**
 * The signed-in person beside their own composer, named the way their comments
 * are: by display name, so their initials match the card and the pin.
 */
function ReviewCurrentUserAvatar({
  email,
  className,
}: {
  email: string | null | undefined;
  className?: string;
}) {
  const t = useT();
  const { session } = useSession();
  const isSessionUser =
    Boolean(email?.trim()) &&
    session?.email.trim().toLowerCase() === email?.trim().toLowerCase();
  return (
    <ReviewAuthorAvatar
      {...(className ? { className } : {})}
      name={
        (isSessionUser && session?.name?.trim()) ||
        reviewUserLabel(email, t("review.reviewer"))
      }
      email={email}
      size={24}
    />
  );
}

function reviewUserLabel(email: string | null | undefined, fallback: string) {
  return email?.trim() || fallback;
}
