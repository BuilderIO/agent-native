// @vitest-environment happy-dom

import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { printExportHtml } from "./print-export-html";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
});

function startExport(image: string) {
  const pending = printExportHtml(`<img src="/${image}.png">`);
  const frame = document.body.lastElementChild;
  if (!(frame instanceof HTMLIFrameElement) || !frame.contentWindow) {
    throw new Error("Missing print frame");
  }
  const print = vi.fn();
  Object.assign(frame.contentWindow, { print });

  // Control when the browser finishes loading this export's images.
  const hold = (event: Event) => event.stopImmediatePropagation();
  frame.addEventListener("load", hold, true);
  const finishLoading = () => {
    frame.removeEventListener("load", hold, true);
    frame.dispatchEvent(new Event("load"));
  };
  return { pending, frame, print, finishLoading };
}

it("prints each export once, only when its own images finish loading", async () => {
  const slow = startExport("slow");
  const other = startExport("other");
  vi.advanceTimersByTime(500);
  expect(slow.print).not.toHaveBeenCalled();
  expect(other.print).not.toHaveBeenCalled();

  other.finishLoading();
  await other.pending;
  expect(other.print).toHaveBeenCalledOnce();
  expect(slow.print).not.toHaveBeenCalled();

  slow.finishLoading();
  await slow.pending;
  slow.finishLoading();
  expect(slow.print).toHaveBeenCalledOnce();
  expect(other.print).toHaveBeenCalledOnce();
});

it("removes a stalled export and reports failure without printing", async () => {
  const stalled = startExport("stalled");
  vi.advanceTimersByTime(60_000);
  await expect(stalled.pending).rejects.toThrow();
  expect(stalled.print).not.toHaveBeenCalled();
  expect(stalled.frame.isConnected).toBe(false);
});
