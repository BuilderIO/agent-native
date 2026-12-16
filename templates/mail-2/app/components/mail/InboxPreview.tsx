import {
  Fragment,
  memo,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import {
  computeInboxPreviewBudget,
  type GlyphWidthMeasurer,
  type InboxPreviewResult,
} from "./inbox-preview-budget";
import { useDuoViewport, usePhoneViewportQuery } from "./use-mail-viewport";

export interface InboxPreviewProps {
  /**
   * Cleaned preview text. Whitespace is preserved for width budgeting
   * and normalized for the rendered result.
   */
  text: string;
  /** Displayed (possibly shortened) subject text. */
  subject: string;
  /** Display label plus auto chip text, in render order. */
  labelNames: readonly string[];
  /** Renders (and highlights) a preview string. */
  renderText: (value: string) => ReactNode;
  keepCompoundWords?: boolean;
}

const FALLBACK_GLYPH_WIDTH = 6;
const DESIGN_FONT_SIZE = 12;
const MAX_GLYPH_CACHE_FONTS = 16;

let sharedMeasureContext: CanvasRenderingContext2D | null | undefined;
let sharedMeasureFont: string | null = null;
const sharedGlyphCaches = new Map<string, Map<string, number>>();

const previewResizeListeners = new WeakMap<Element, Set<() => void>>();
let sharedPreviewResizeObserver: ResizeObserver | null = null;
let observedPreviewParentCount = 0;
const fallbackResizeListeners = new Set<() => void>();
let fallbackResizeBound = false;

function handleFallbackWindowResize() {
  for (const listener of fallbackResizeListeners) listener();
}

function observePreviewParent(
  parent: Element,
  onResize: () => void,
): () => void {
  if (typeof ResizeObserver === "undefined") {
    fallbackResizeListeners.add(onResize);
    if (!fallbackResizeBound && typeof window !== "undefined") {
      window.addEventListener("resize", handleFallbackWindowResize);
      fallbackResizeBound = true;
    }
    return () => {
      fallbackResizeListeners.delete(onResize);
      if (
        fallbackResizeBound &&
        fallbackResizeListeners.size === 0 &&
        typeof window !== "undefined"
      ) {
        window.removeEventListener("resize", handleFallbackWindowResize);
        fallbackResizeBound = false;
      }
    };
  }
  let listeners = previewResizeListeners.get(parent);
  const firstForElement = !listeners;
  if (!listeners) {
    listeners = new Set();
    previewResizeListeners.set(parent, listeners);
  }
  listeners.add(onResize);
  if (!sharedPreviewResizeObserver) {
    sharedPreviewResizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const callbacks = previewResizeListeners.get(entry.target);
        if (!callbacks) continue;
        for (const callback of callbacks) callback();
      }
    });
  }
  if (firstForElement) {
    sharedPreviewResizeObserver.observe(parent);
    observedPreviewParentCount += 1;
  }
  return () => {
    const callbacks = previewResizeListeners.get(parent);
    if (!callbacks) return;
    callbacks.delete(onResize);
    if (callbacks.size === 0) {
      previewResizeListeners.delete(parent);
      sharedPreviewResizeObserver?.unobserve(parent);
      observedPreviewParentCount = Math.max(0, observedPreviewParentCount - 1);
      if (observedPreviewParentCount === 0 && sharedPreviewResizeObserver) {
        sharedPreviewResizeObserver.disconnect();
        sharedPreviewResizeObserver = null;
      }
    }
  };
}

let sharedFontVersion = 0;
const fontVersionListeners = new Set<() => void>();
let fontListenersBound = false;
let fontReadyBound = false;

function bumpSharedFontVersion() {
  sharedGlyphCaches.clear();
  sharedMeasureFont = null;
  sharedFontVersion += 1;
  for (const listener of fontVersionListeners) listener();
}

function subscribeFontVersion(onChange: () => void) {
  fontVersionListeners.add(onChange);
  const fonts = typeof document !== "undefined" ? document.fonts : undefined;
  if (fonts) {
    if (!fontListenersBound) {
      fonts.addEventListener("loadingdone", bumpSharedFontVersion);
      fontListenersBound = true;
    }
    if (!fontReadyBound && fonts.ready) {
      fontReadyBound = true;
      void fonts.ready.then(() => {
        if (fontVersionListeners.size > 0) bumpSharedFontVersion();
      });
    }
  }
  return () => {
    fontVersionListeners.delete(onChange);
    if (fontListenersBound && fontVersionListeners.size === 0 && fonts) {
      fonts.removeEventListener("loadingdone", bumpSharedFontVersion);
      fontListenersBound = false;
    }
  };
}

function useSharedFontVersion() {
  return useSyncExternalStore(
    subscribeFontVersion,
    () => sharedFontVersion,
    () => 0,
  );
}

function getSharedMeasureContext(): CanvasRenderingContext2D | null {
  if (sharedMeasureContext === undefined) {
    sharedMeasureContext =
      typeof document === "undefined"
        ? null
        : document.createElement("canvas").getContext("2d");
  }
  return sharedMeasureContext;
}

function getSharedGlyphCache(fontKey: string): Map<string, number> {
  const existing = sharedGlyphCaches.get(fontKey);
  if (existing) return existing;
  if (sharedGlyphCaches.size >= MAX_GLYPH_CACHE_FONTS) {
    sharedGlyphCaches.clear();
  }
  const cache = new Map<string, number>();
  sharedGlyphCaches.set(fontKey, cache);
  return cache;
}

function areStringArraysEqual(
  left: readonly string[],
  right: readonly string[],
): boolean {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

function areInboxPreviewPropsEqual(
  prev: InboxPreviewProps,
  next: InboxPreviewProps,
): boolean {
  return (
    prev.text === next.text &&
    prev.subject === next.subject &&
    prev.keepCompoundWords === next.keepCompoundWords &&
    prev.renderText === next.renderText &&
    areStringArraysEqual(prev.labelNames, next.labelNames)
  );
}

function useStackedPreview() {
  return usePhoneViewportQuery();
}

/** Collapses whitespace for rendering when no budget has been measured. */
function normalizePreviewText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * Truncates the inbox preview to the space its row hands it. Measurement is
 * intentionally independent: the budget is estimated from our own open font,
 * not from a fixed width table, and CSS clipping stays the final guard.
 */
function InboxPreviewImpl({
  text,
  subject,
  labelNames,
  renderText,
  keepCompoundWords,
}: InboxPreviewProps) {
  const spanRef = useRef<HTMLDivElement & HTMLSpanElement>(null);
  const labelNamesRef = useRef(labelNames);
  labelNamesRef.current = labelNames;

  const phoneStacked = useStackedPreview();
  const duoViewport = useDuoViewport();
  const [inTwoPaneList, setInTwoPaneList] = useState(false);
  const stacked = phoneStacked || (duoViewport && inTwoPaneList);
  const [centerWidth, setCenterWidth] = useState<number | null>(null);
  const fontVersion = useSharedFontVersion();
  const [preview, setPreview] = useState<InboxPreviewResult>({
    text: normalizePreviewText(text),
    truncated: false,
  });

  // A stable primitive signature keeps a new array reference from re-running
  // the measurement effect.
  const labelSignature = labelNames.join("\u0000");

  useLayoutEffect(() => {
    // The phone uses the full text with a CSS line clamp at every width.
    if (phoneStacked) return;
    const parent = spanRef.current?.parentElement ?? null;
    if (!parent) return;
    const update = () => {
      const width = parent.getBoundingClientRect().width;
      const twoPane = Boolean(parent.closest(".mail-thread-inbox"));
      setInTwoPaneList((current) => (current === twoPane ? current : twoPane));
      setCenterWidth((current) => (current === width ? current : width));
    };
    update();
    return observePreviewParent(parent, update);
  }, [phoneStacked]);

  useLayoutEffect(() => {
    const span = spanRef.current;
    if (stacked || centerWidth === null || !span) return;

    let measureGlyph: GlyphWidthMeasurer;
    if (typeof document === "undefined") {
      measureGlyph = () => FALLBACK_GLYPH_WIDTH;
    } else {
      const context = getSharedMeasureContext();
      if (!context) {
        measureGlyph = () => FALLBACK_GLYPH_WIDTH;
      } else {
        const computed = window.getComputedStyle(span);
        const font = `${computed.fontStyle} ${computed.fontWeight} ${DESIGN_FONT_SIZE}px ${computed.fontFamily}`;
        if (sharedMeasureFont !== font) {
          context.font = font;
          sharedMeasureFont = font;
        }
        const fontKey = `${font}\u0000${fontVersion}`;
        const cache = getSharedGlyphCache(fontKey);
        measureGlyph = (glyph) => {
          const cached = cache.get(glyph);
          if (cached !== undefined) return cached;
          const measured = context.measureText(glyph).width;
          const width =
            Number.isFinite(measured) && measured > 0
              ? measured
              : FALLBACK_GLYPH_WIDTH;
          cache.set(glyph, width);
          return width;
        };
      }
    }

    const next = computeInboxPreviewBudget({
      text,
      subject,
      labelNames: labelNamesRef.current,
      done: false,
      centerWidth,
      measureGlyph,
    });
    setPreview((current) =>
      current.text === next.text && current.truncated === next.truncated
        ? current
        : next,
    );
  }, [text, subject, labelSignature, centerWidth, fontVersion, stacked]);

  const result =
    stacked || centerWidth === null
      ? {
          text: phoneStacked ? text.trim() : normalizePreviewText(text),
          truncated: false,
        }
      : preview;

  const PreviewTag = text.trim() === subject.trim() ? "span" : "div";

  return (
    <PreviewTag ref={spanRef} data-user-content="" className="mail-row-preview">
      {keepCompoundWords && phoneStacked
        ? result.text.split(/(\S+-\S+)/u).map((part, index) =>
            index % 2 ? (
              <span key={index} data-mail-preview-token="">
                {renderText(part)}
              </span>
            ) : (
              <Fragment key={index}>{renderText(part)}</Fragment>
            ),
          )
        : result.text
          ? renderText(result.text)
          : null}
      {result.truncated ? (
        <span className="mail-row-preview-ellipsis" aria-hidden="true">
          {"…"}
        </span>
      ) : null}
    </PreviewTag>
  );
}

export const InboxPreview = memo(InboxPreviewImpl, areInboxPreviewPropsEqual);
InboxPreview.displayName = "InboxPreview";
