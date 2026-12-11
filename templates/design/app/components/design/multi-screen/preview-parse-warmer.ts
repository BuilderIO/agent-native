import { createSourceDocumentProvenance } from "@shared/preview-source-provenance";

import { runtimeSrcSpans } from "../design-canvas/runtime-src-spans";
import type {
  PreviewParseRequest,
  PreviewParseResponse,
} from "./preview-parse.worker";

// Building a static preview's srcdoc parses its whole screen, which stalls the
// page on large screens; workers parse ahead of mount, nearest screens first.
const MAX_PREVIEW_PARSE_WORKERS = 3;
let workers: Worker[] | null | undefined;
// One job per worker: a posted message cannot be withdrawn, so a fast pan
// would bury the screens now in view behind ones that scrolled away.
let idleWorkers: Worker[] = [];
let nextRequestId = 0;
let requestedPreviews: string[] = [];
const requestCounts = new Map<string, number>();
let wantedPreviews: string[] = [];
let queuedPreviews = new Set<string>();
const inFlightPreviews = new Map<number, string>();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function isParsed(content: string): boolean {
  return (
    createSourceDocumentProvenance.has(content) && runtimeSrcSpans.has(content)
  );
}

function isInFlight(content: string): boolean {
  for (const inFlight of inFlightPreviews.values()) {
    if (inFlight === content) return true;
  }
  return false;
}

function stopWorkers() {
  workers?.forEach((worker) => worker.terminate());
  workers = null;
  idleWorkers = [];
  requestedPreviews = [];
  requestCounts.clear();
  wantedPreviews = [];
  queuedPreviews = new Set();
  inFlightPreviews.clear();
  notify();
}

function nextJob(): PreviewParseRequest | null {
  while (requestedPreviews.length > 0 || wantedPreviews.length > 0) {
    const content = requestedPreviews.shift() ?? wantedPreviews.shift()!;
    if (isParsed(content) || isInFlight(content)) continue;
    const id = nextRequestId++;
    inFlightPreviews.set(id, content);
    return { kind: "preview", id, content };
  }
  return null;
}

function dispatch() {
  while (idleWorkers.length > 0) {
    const job = nextJob();
    if (!job) break;
    idleWorkers.shift()!.postMessage(job);
  }
  queuedPreviews = new Set([...requestedPreviews, ...wantedPreviews]);
}

function receive(worker: Worker, event: MessageEvent<PreviewParseResponse>) {
  const response = event.data;
  idleWorkers.push(worker);
  const content = inFlightPreviews.get(response.id);
  inFlightPreviews.delete(response.id);
  if (content !== undefined) {
    createSourceDocumentProvenance.prime(content, response.provenance);
    runtimeSrcSpans.prime(content, response.runtimeSpans);
    requestCounts.delete(content);
  }
  dispatch();
  notify();
}

function previewParseWorkers(): Worker[] | null {
  if (workers !== undefined) return workers;
  if (typeof Worker === "undefined") {
    workers = null;
    return workers;
  }
  const count = Math.max(
    1,
    Math.min(
      MAX_PREVIEW_PARSE_WORKERS,
      (navigator.hardwareConcurrency || 2) - 1,
    ),
  );
  workers = Array.from({ length: count }, () => {
    const worker = new Worker(
      new URL("./preview-parse.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.onmessage = (event) => receive(worker, event);
    // Previews then parse on the main thread; nothing may wait on a result
    // that will never arrive.
    worker.onerror = (event) => {
      event.preventDefault();
      stopWorkers();
    };
    worker.onmessageerror = stopWorkers;
    return worker;
  });
  idleWorkers = [...workers];
  return workers;
}

export function requestPreviewParses(contents: readonly string[]): void {
  if (!previewParseWorkers()) return;
  for (const content of contents) {
    if (isParsed(content)) continue;
    requestCounts.set(content, (requestCounts.get(content) ?? 0) + 1);
    if (isPreviewParsePending(content)) continue;
    requestedPreviews.push(content);
  }
  dispatch();
}

export function cancelPreviewParses(contents: readonly string[]): void {
  if (!workers) return;
  const dropped = new Set<string>();
  for (const content of contents) {
    const remaining = (requestCounts.get(content) ?? 0) - 1;
    if (remaining > 0) {
      requestCounts.set(content, remaining);
    } else {
      requestCounts.delete(content);
      dropped.add(content);
    }
  }
  if (dropped.size === 0) return;
  requestedPreviews = requestedPreviews.filter(
    (content) => !dropped.has(content),
  );
  queuedPreviews = new Set([...requestedPreviews, ...wantedPreviews]);
}

/**
 * The screens the canvas is about to mount, nearest first. Replaces the last
 * list, so a queued screen that is no longer wanted is never parsed.
 */
export function wantPreviewParses(contents: readonly string[]): void {
  if (!previewParseWorkers()) return;
  wantedPreviews = [...new Set(contents)].filter(
    (content) =>
      !isParsed(content) &&
      !isInFlight(content) &&
      !requestedPreviews.includes(content),
  );
  dispatch();
}

export function isPreviewParseAwaited(content: string): boolean {
  return previewParseWorkers() !== null && !isParsed(content);
}

export function isPreviewParsePending(content: string): boolean {
  return queuedPreviews.has(content) || isInFlight(content);
}

export function subscribePreviewParses(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
