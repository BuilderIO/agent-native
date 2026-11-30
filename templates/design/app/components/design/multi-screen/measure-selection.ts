import type { ElementInfo } from "../types";
import {
  findCanvasIframeForScreen,
  getBreakpointIframeId,
} from "./iframe-targeting";

// "not-found" is a frame that finished loading and does not hold the element;
// "not-ready" is a frame that answered before its document finished loading;
// "timeout" is no answer at all (frame not booted, wrong screen).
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
  /**
   * Join a first attempt still in flight for the same screen, selector and
   * windows. Only for reads that tolerate an answer from just before the call:
   * a re-measure after an edit must not share, or it gets the pre-edit size.
   */
  share?: boolean;
};

// Shared only while the first attempt is in flight: once it is retrying, its
// answer may predate a later caller's edit.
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
  if (!args.share) return measureWithRetry(args, () => {});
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

// Silence and a frame that answered before its document finished loading are
// retried. A loaded frame that answered "not found" already has its DOM, so
// asking again just repeats the answer.
async function measureWithRetry(
  args: MeasureArgs,
  firstAttemptSettled: () => void,
): Promise<SelectionMeasurement> {
  const attempts = Math.max(1, args.attempts ?? 3);
  let result: SelectionMeasurement = { status: "timeout" };
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    result = await measureOnce(args);
    if (attempt === 0) firstAttemptSettled();
    if (result.status === "measured" || result.status === "not-found") {
      return result;
    }
    if (attempt < attempts - 1) {
      await new Promise((resolve) =>
        window.setTimeout(resolve, args.retryDelayMs ?? 150),
      );
    }
  }
  return result;
}

function measureOnce(args: MeasureArgs): Promise<SelectionMeasurement> {
  const targets = args.targetWindows().filter((w): w is Window => Boolean(w));
  if (targets.length === 0) return Promise.resolve({ status: "no-frame" });
  const correlationId = `measure-${globalThis.crypto.randomUUID()}`;
  return new Promise((resolve) => {
    const uniqueTargets = new Set(targets);
    const missing = new Set<Window>();
    const notReady = new Set<Window>();
    const settle = (value: SelectionMeasurement) => {
      window.clearTimeout(timer);
      window.removeEventListener("message", listener);
      resolve(value);
    };
    const timer = window.setTimeout(
      () => settle({ status: "timeout" }),
      args.timeoutMs ?? 250,
    );
    const listener = (event: MessageEvent) => {
      if (
        !event.data ||
        event.data.type !== "agent-native:selection-measured" ||
        event.data.correlationId !== correlationId ||
        event.data.screenId !== args.screenId ||
        !targets.includes(event.source as Window)
      ) {
        return;
      }
      const payload: unknown = event.data.payload;
      if (
        payload &&
        typeof payload === "object" &&
        typeof (payload as ElementInfo).tagName === "string" &&
        (payload as ElementInfo).boundingRect
      ) {
        settle({ status: "measured", info: payload as ElementInfo });
        return;
      }
      // Several frames can serve one screen; it is absent only once all say so.
      // A frame that has not finished loading may not hold the element yet.
      missing.add(event.source as Window);
      if (event.data.ready !== true) notReady.add(event.source as Window);
      if (missing.size === uniqueTargets.size) {
        settle({ status: notReady.size > 0 ? "not-ready" : "not-found" });
      }
    };
    window.addEventListener("message", listener);
    for (const target of targets) {
      target.postMessage(
        {
          type: "agent-native:measure-selection",
          correlationId,
          screenId: args.screenId,
          selector: args.selector,
        },
        "*",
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
