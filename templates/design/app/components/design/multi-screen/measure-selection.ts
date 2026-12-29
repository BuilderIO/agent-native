import {
  useEffect,
  useRef,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";

import { isSelectionElementInfoPayload } from "../design-canvas/element-payload";
import { sizeNeedsMeasurement } from "../edit-panel/element-classification";
import type { ElementInfo } from "../types";
import {
  findCanvasIframeForScreen,
  getBreakpointIframeId,
} from "./iframe-targeting";

export function selectionMeasurementBreakpoint(
  viewMode: "single" | "overview",
  activeBreakpointWidth: number | undefined,
  overviewBreakpointWidth: number | undefined,
): number | undefined {
  return viewMode === "single"
    ? activeBreakpointWidth
    : overviewBreakpointWidth;
}

export function useSelectionMeasurement({
  selectedElement,
  setSelectedElement,
  screenId,
  breakpointWidth,
  viewMode,
  boardFileId,
  activeFileIdRef,
}: {
  selectedElement: ElementInfo | null;
  setSelectedElement: Dispatch<SetStateAction<ElementInfo | null>>;
  screenId: string;
  breakpointWidth?: number | undefined;
  viewMode: "single" | "overview";
  boardFileId?: string | undefined;
  activeFileIdRef: RefObject<string | null>;
}) {
  const lastMeasured = useRef<{
    element: ElementInfo;
    identity: string;
    scope: string;
    size: string;
  } | null>(null);
  const scope = JSON.stringify([
    screenId,
    breakpointWidth,
    viewMode,
    boardFileId,
  ]);
  const selectionSelector =
    selectedElement?.runtimeSelector ?? selectedElement?.selector ?? null;
  const identity = JSON.stringify([
    screenId,
    selectedElement?.sourceLayerIdentity?.screenId,
    selectedElement?.sourceLayerIdentity?.nodeId,
    selectedElement?.sourceId,
    selectedElement?.runtimeSourceId,
    selectionSelector,
  ]);
  const size = JSON.stringify([
    selectedElement?.computedStyles.width,
    selectedElement?.computedStyles.height,
  ]);
  const previous = lastMeasured.current;
  const selector =
    selectedElement &&
    (selectedElement.needsLiveMeasurement ||
      (sizeNeedsMeasurement(selectedElement.computedStyles) &&
        (previous?.identity !== identity || previous.size !== size)) ||
      (previous?.identity === identity && previous.scope !== scope))
      ? selectionSelector
      : null;
  useEffect(() => {
    if (!selectedElement || lastMeasured.current?.identity !== identity)
      lastMeasured.current = null;
    // A fresh click can already have pixel dimensions. Remember where it
    // came from so a later breakpoint change invalidates those dimensions.
    if (selectedElement && !selector) {
      lastMeasured.current = {
        element: selectedElement,
        identity,
        scope,
        size,
      };
    }
    if (
      !selector ||
      !selectedElement ||
      !screenId ||
      (lastMeasured.current?.element === selectedElement &&
        lastMeasured.current.scope === scope)
    )
      return;
    let cancelled = false;
    const controller = new AbortController();
    void requestSelectionMeasurement({
      targetWindows: () =>
        designPreviewWindowsForScreen(
          screenId,
          viewMode === "overview" ? breakpointWidth : undefined,
          viewMode === "overview" ? boardFileId : undefined,
        ),
      screenId,
      selector,
      signal: controller.signal,
    }).then((measured) => {
      if (cancelled || !measured || activeFileIdRef.current !== screenId)
        return;
      const {
        selector: _selector,
        sourceId: _sourceId,
        runtimeSelector: _runtimeSelector,
        runtimeSourceId: _runtimeSourceId,
        sourceLayerIdentity: _sourceLayerIdentity,
        classes: _classes,
        ...measurement
      } = measured;
      const next: ElementInfo = {
        ...selectedElement,
        ...measurement,
        needsLiveMeasurement: false,
      };
      lastMeasured.current = {
        element: next,
        identity,
        scope,
        size: JSON.stringify([
          next.computedStyles.width,
          next.computedStyles.height,
        ]),
      };
      setSelectedElement((prev) =>
        prev === selectedElement && activeFileIdRef.current === screenId
          ? next
          : prev,
      );
    });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    selectedElement,
    selector,
    screenId,
    breakpointWidth,
    viewMode,
    boardFileId,
    activeFileIdRef,
    setSelectedElement,
    scope,
    size,
    identity,
  ]);
}

export type SelectionMeasurement =
  | { status: "measured"; info: ElementInfo }
  | { status: "not-found" }
  | { status: "not-ready" }
  | { status: "timeout" }
  | { status: "no-frame" };

type MeasureArgs = {
  targetWindows: () => (Window | null | undefined)[];
  screenId: string;
  selector?: string;
  attempts?: number;
  timeoutMs?: number;
  retryDelayMs?: number;
  signal?: AbortSignal;
  share?: boolean;
};

const inflightMeasurements = new Map<
  string,
  { windows: Set<Window>; request: Promise<SelectionMeasurement> }
>();

function sameWindows(a: Set<Window>, b: Set<Window>): boolean {
  if (a.size !== b.size) return false;
  for (const w of a) if (!b.has(w)) return false;
  return true;
}

export function measureSelection(
  args: MeasureArgs,
): Promise<SelectionMeasurement> {
  if (!args.share || args.signal) return measureWithRetry(args, () => {});
  const key = `${args.screenId}\n${args.selector ?? ""}`;
  const windows = new Set(
    args.targetWindows().filter((w): w is Window => Boolean(w)),
  );
  const inflight = inflightMeasurements.get(key);
  if (inflight && sameWindows(inflight.windows, windows)) {
    return inflight.request;
  }
  const entry = {
    windows,
    request: measureWithRetry(args, () => {
      if (inflightMeasurements.get(key) === entry) {
        inflightMeasurements.delete(key);
      }
    }),
  };
  inflightMeasurements.set(key, entry);
  return entry.request;
}

export async function requestSelectionMeasurement(
  args: MeasureArgs,
): Promise<ElementInfo | null> {
  const result = await measureSelection(args);
  return result.status === "measured" ? result.info : null;
}

async function measureWithRetry(
  args: MeasureArgs,
  firstAttemptSettled: () => void,
): Promise<SelectionMeasurement> {
  const attempts = Math.max(1, args.attempts ?? 3);
  let result: SelectionMeasurement = { status: "timeout" };
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (args.signal?.aborted) return result;
    result = await measureOnce(args);
    if (attempt === 0) firstAttemptSettled();
    if (result.status === "measured" || result.status === "not-found") {
      return result;
    }
    if (args.signal?.aborted) return result;
    if (attempt < attempts - 1) {
      await new Promise<void>((resolve) => {
        const finish = () => {
          window.clearTimeout(timer);
          args.signal?.removeEventListener("abort", finish);
          resolve();
        };
        const timer = window.setTimeout(finish, args.retryDelayMs ?? 150);
        args.signal?.addEventListener("abort", finish, { once: true });
      });
    }
  }
  return result;
}

function expectedFrameOrigin(target: Window): string {
  // The embedding document owns the declared URL. A navigated WindowProxy
  // retains its identity, so never take the allowed origin from its reply.
  const frame = Array.from(document.querySelectorAll("iframe")).find(
    (candidate) => candidate.contentWindow === target,
  );
  if (!frame) return window.location.origin;
  if (
    frame.hasAttribute("sandbox") &&
    !frame.sandbox.contains("allow-same-origin")
  )
    return "null";
  if (frame.hasAttribute("srcdoc") || !frame.src || frame.src === "about:blank")
    return window.location.origin;
  try {
    return new URL(frame.src, document.baseURI).origin;
  } catch {
    return window.location.origin;
  }
}

const pendingMeasurements = new Map<string, (event: MessageEvent) => void>();
let measurementSequence = 0;
const lastReplies = new WeakMap<object, { at: number; sequence: number }>();

function receiveMeasurement(event: MessageEvent): void {
  if (event.data?.type !== "agent-native:selection-measured") return;
  pendingMeasurements.get(event.data.correlationId)?.(event);
}

function measureOnce(args: MeasureArgs): Promise<SelectionMeasurement> {
  const targets = args.targetWindows().filter((w): w is Window => Boolean(w));
  if (targets.length === 0) return Promise.resolve({ status: "no-frame" });
  const correlationId = `measure-${globalThis.crypto.randomUUID()}`;
  return new Promise((resolve) => {
    const origins = new Map(
      targets.map((target) => [target, expectedFrameOrigin(target)]),
    );
    const missing = new Set<Window>();
    const notReady = new Set<Window>();
    const sequence = (measurementSequence += 1);
    const timeoutMs = args.timeoutMs ?? 250;
    const settle = (value: SelectionMeasurement) => {
      window.clearTimeout(timer);
      pendingMeasurements.delete(correlationId);
      if (pendingMeasurements.size === 0) {
        window.removeEventListener("message", receiveMeasurement);
      }
      args.signal?.removeEventListener("abort", abort);
      resolve(value);
    };
    const abort = () => settle({ status: "timeout" });
    const expire = () => {
      const now = performance.now();
      const remaining = Math.max(
        ...targets.map((target) => {
          const reply = lastReplies.get(target);
          return reply && reply.sequence < sequence
            ? reply.at + timeoutMs - now
            : 0;
        }),
      );
      if (remaining > 0) timer = window.setTimeout(expire, remaining);
      else settle({ status: "timeout" });
    };
    let timer = window.setTimeout(expire, timeoutMs);
    const receive = (event: MessageEvent) => {
      if (
        event.data.screenId !== args.screenId ||
        origins.get(event.source as Window) !== event.origin
      ) {
        return;
      }
      lastReplies.set(event.source as Window, {
        at: performance.now(),
        sequence,
      });
      const payload: unknown = event.data.payload;
      if (isSelectionElementInfoPayload(payload)) {
        settle({ status: "measured", info: payload });
        return;
      }
      missing.add(event.source as Window);
      if (event.data.ready !== true) notReady.add(event.source as Window);
      if (missing.size === origins.size) {
        settle({ status: notReady.size > 0 ? "not-ready" : "not-found" });
      }
    };
    pendingMeasurements.set(correlationId, receive);
    window.addEventListener("message", receiveMeasurement);
    args.signal?.addEventListener("abort", abort, { once: true });
    for (const [target, origin] of origins) {
      target.postMessage(
        {
          type: "agent-native:measure-selection",
          correlationId,
          screenId: args.screenId,
          selector: args.selector,
        },
        origin === "null" ? "*" : origin,
      );
    }
  });
}

export function designPreviewWindows(): Window[] {
  return [
    ...document.querySelectorAll<HTMLIFrameElement>(
      "iframe[data-design-preview-iframe], iframe[data-screen-iframe-id]",
    ),
  ]
    .map((iframe) => iframe.contentWindow)
    .filter((w): w is Window => Boolean(w));
}

export function designPreviewWindowsForScreen(
  screenId: string,
  breakpointWidth?: number,
  boardFileId?: string,
): Window[] {
  if (typeof document === "undefined") return [];
  const iframeId =
    boardFileId && screenId === boardFileId
      ? boardFileId
      : breakpointWidth === undefined
        ? screenId
        : getBreakpointIframeId(screenId, breakpointWidth);
  const iframe = findCanvasIframeForScreen(
    document.body,
    iframeId,
    boardFileId,
  );
  return iframe?.contentWindow ? [iframe.contentWindow] : [];
}
