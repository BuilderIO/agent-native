// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  designEditorLoading,
  firstScreenSource,
  useLoadingScreenHold,
} from "./design-editor-boot";
import type { SourceHydration } from "./source-hydration";

const files = [
  { id: "board", filename: "__board__.html", fileType: "html" },
  { id: "styles", filename: "app.css", fileType: "css" },
  { id: "home", filename: "index.html", fileType: "html", contentBytes: 10 },
];

function loaderWith(status: string): SourceHydration {
  return { get: () => ({ status }) } as unknown as SourceHydration;
}

const settled = {
  designLoading: false,
  canvasImagesReady: true,
  hasDesign: true,
  pendingGenerationActive: false,
  shellMode: false,
  designAccessStatusLoading: false,
  designAccessStatusSettled: true,
  sourceMetadata: files,
  activeFileId: null,
  sourceLoader: loaderWith("ready"),
};

describe("firstScreenSource", () => {
  it("prefers the chosen screen, then the first HTML file that is not the board", () => {
    expect(firstScreenSource(files, "styles")?.id).toBe("styles");
    expect(firstScreenSource(files, null)?.id).toBe("home");
  });
});

describe("designEditorLoading", () => {
  it("waits on the design, the image token and the first screen's source", () => {
    expect(designEditorLoading(settled)).toBe(false);
    expect(designEditorLoading({ ...settled, designLoading: true })).toBe(true);
    expect(designEditorLoading({ ...settled, canvasImagesReady: false })).toBe(
      true,
    );
    expect(
      designEditorLoading({ ...settled, sourceLoader: loaderWith("loading") }),
    ).toBe(true);
    expect(designEditorLoading({ ...settled, sourceLoader: null })).toBe(true);
  });

  it("leaves a failed or deferred source, a denied read and a generation to the editor", () => {
    expect(
      designEditorLoading({ ...settled, sourceLoader: loaderWith("error") }),
    ).toBe(false);
    expect(
      designEditorLoading({ ...settled, sourceLoader: loaderWith("deferred") }),
    ).toBe(false);
    expect(
      designEditorLoading({
        ...settled,
        hasDesign: false,
        designAccessStatusSettled: true,
      }),
    ).toBe(false);
    expect(
      designEditorLoading({
        ...settled,
        hasDesign: false,
        pendingGenerationActive: true,
      }),
    ).toBe(false);
  });

  it("waits for the access check when there is no design yet", () => {
    expect(
      designEditorLoading({
        ...settled,
        hasDesign: false,
        designAccessStatusSettled: false,
      }),
    ).toBe(true);
  });
});

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function renderHold(initial: boolean) {
  const result = { current: { up: false, progressDue: false }, renders: 0 };
  function Probe({ loading }: { loading: boolean }) {
    result.current = useLoadingScreenHold(loading);
    result.renders++;
    return null;
  }
  const container = document.createElement("div");
  const root = createRoot(container);
  const rerender = (loading: boolean) =>
    act(() => root.render(createElement(Probe, { loading })));
  rerender(initial);
  return { result, rerender, unmount: () => act(() => root.unmount()) };
}

describe("useLoadingScreenHold", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("never shows for an open that ends before the reveal delay", () => {
    const { result, rerender, unmount } = renderHold(true);
    expect(result.current.up).toBe(true);
    void act(() => vi.advanceTimersByTime(100));
    rerender(false);
    expect(result.current.up).toBe(false);
    unmount();
  });

  it("holds a visible screen for a minimum time and until a frame holds content", () => {
    const { result, rerender, unmount } = renderHold(true);
    void act(() => vi.advanceTimersByTime(250));
    rerender(false);
    expect(result.current.up).toBe(true);
    void act(() => vi.advanceTimersByTime(400));
    expect(result.current.up).toBe(true);
    const frame = document.createElement("iframe");
    frame.setAttribute("data-design-preview-iframe", "");
    document.body.append(frame);
    void act(() => vi.advanceTimersByTime(200));
    expect(result.current.up).toBe(true);
    frame.contentDocument?.body.append(document.createElement("main"));
    void act(() => vi.advanceTimersByTime(200));
    expect(result.current.up).toBe(false);
    frame.remove();
    unmount();
  });

  it("keeps waiting, without throwing, while a frame's document has no body yet", () => {
    const { result, rerender, unmount } = renderHold(true);
    void act(() => vi.advanceTimersByTime(250));
    rerender(false);
    const frame = document.createElement("iframe");
    frame.setAttribute("data-design-preview-iframe", "");
    document.body.append(frame);
    const doc = frame.contentDocument;
    if (!doc) throw new Error("frame has no document");
    doc.body.remove();
    void act(() => vi.advanceTimersByTime(700));
    expect(result.current.up).toBe(true);
    doc.documentElement.append(doc.createElement("body"));
    doc.body.append(doc.createElement("main"));
    void act(() => vi.advanceTimersByTime(200));
    expect(result.current.up).toBe(false);
    frame.remove();
    unmount();
  });

  it("renders once to show progress, not on a ticker, however long loading lasts", () => {
    const { result, unmount } = renderHold(true);
    const rendersAtStart = result.renders;
    void act(() => vi.advanceTimersByTime(1000));
    expect(result.current.progressDue).toBe(false);
    for (let second = 0; second < 30; second++)
      void act(() => vi.advanceTimersByTime(1000));
    expect(result.current.progressDue).toBe(true);
    expect(result.renders).toBe(rendersAtStart + 1);
    unmount();
  });

  it("lets go after the first-frame wait even when no frame loads", () => {
    const { result, rerender, unmount } = renderHold(true);
    void act(() => vi.advanceTimersByTime(250));
    rerender(false);
    void act(() => vi.advanceTimersByTime(5100));
    expect(result.current.up).toBe(false);
    unmount();
  });
});
