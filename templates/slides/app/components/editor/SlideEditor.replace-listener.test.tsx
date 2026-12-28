// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from "@testing-library/react";
import { Profiler, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getRenderedSlideSource,
  renderRawSlideHtml,
} from "@/components/deck/SlideRenderer";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { Slide } from "@/context/DeckContext";
import {
  applyRemoteSlideUnderInlineEdit,
  onInlineEditRemoteRetry,
} from "@/lib/inline-edit-remote";
import * as slideCommentAnchor from "@/lib/slide-comment-anchor";
import {
  captureSlideImageUploadProvenance,
  registerSlideImageUploadProvenance,
} from "@/lib/slide-image-replacement";

import SlideEditor from "./SlideEditor";

vi.mock("@agent-native/core/client/labs", () => ({
  useLabState: () => ({
    enabled: false,
    isLoading: false,
    isError: false,
    isSuccess: true,
  }),
}));
const t = (key: string) => key;
vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useT: () => t,
}));
vi.mock("@/components/deck/ExcalidrawSlide", () => ({
  ExcalidrawSlide: () => <div data-excalidraw-canvas="true" />,
  ExcalidrawThumbnail: () => null,
  parseExcalidrawData: (json?: string) => (json ? JSON.parse(json) : null),
}));
vi.mock("@/root", () => ({ enterSelectionMode: vi.fn() }));

// happy-dom has no layout: an empty stack makes the pointer resolver fall back
// to the event target's ancestors.
beforeEach(() => {
  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    value: () => [],
  });
});

afterEach(async () => {
  cleanup();
  if (vi.isFakeTimers()) {
    // Deferred app-state requests must run before the fetch mock is restored.
    await act(async () => {
      await vi.runOnlyPendingTimersAsync();
    });
  }
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, "elementsFromPoint");
});

function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>{children}</TooltipProvider>
    </QueryClientProvider>
  );
}

describe("SlideEditor with a newer version of the edited slide", () => {
  it("coalesces captured scroll measurements and skips unchanged viewport updates", () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    let frameId = 0;
    const frames = new Map<number, FrameRequestCallback>();
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      const id = frameId++;
      frames.set(id, callback);
      return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
    const observers: {
      callback: () => void;
      disconnect: ReturnType<typeof vi.fn>;
    }[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        disconnect = vi.fn();
        constructor(callback: () => void) {
          observers.push({ callback, disconnect: this.disconnect });
        }
        observe() {}
      },
    );
    const flushFrame = () =>
      act(() => {
        const callbacks = [...frames.values()];
        frames.clear();
        callbacks.forEach((callback) => callback(0));
      });
    const onRender = vi.fn();
    const noop = () => {};
    const view = render(
      <Profiler id="editor" onRender={onRender}>
        <SlideEditor
          slide={
            {
              id: "viewport-test",
              layout: "blank",
              content: '<div class="fmd-slide">Slide</div>',
            } as Slide
          }
          onUpdateSlide={() => undefined}
          onGenerateImage={noop}
          onOpenAssetLibrary={noop}
          onUploadImage={noop}
          onToggleObjectFit={noop}
          onChangeObjectPosition={noop}
        />
      </Profiler>,
      { wrapper: Providers },
    );
    flushFrame();
    const viewport = view.container.querySelector<HTMLElement>(
      '[data-slide-editor-viewport="true"]',
    );
    if (!viewport) throw new Error("Slide editor viewport is missing");
    const measure = vi
      .spyOn(viewport, "getBoundingClientRect")
      .mockImplementation(() => new DOMRect(20, 30, 800, 600));
    const scrollBurst = () =>
      act(() => {
        for (let i = 0; i < 20; i++) {
          viewport.dispatchEvent(new Event("scroll", { bubbles: false }));
        }
      });

    scrollBurst();
    expect(measure).not.toHaveBeenCalled();
    flushFrame();
    expect(measure).toHaveBeenCalledTimes(1);
    measure.mockClear();
    scrollBurst();
    onRender.mockClear();
    flushFrame();
    expect(measure).toHaveBeenCalledTimes(1);
    expect(onRender).not.toHaveBeenCalled();

    scrollBurst();
    measure.mockImplementation(() => new DOMRect(40, 50, 700, 500));
    fireEvent(window, new Event("resize"));
    expect(measure).toHaveBeenCalledTimes(2);
    expect(onRender).toHaveBeenCalled();
    act(() => observers.forEach(({ callback }) => callback()));
    expect(measure.mock.calls.length).toBeGreaterThan(2);
    measure.mockClear();
    onRender.mockClear();
    flushFrame();
    expect(measure).toHaveBeenCalledTimes(1);
    expect(onRender).not.toHaveBeenCalled();

    scrollBurst();
    measure.mockClear();
    expect(frames.size).toBe(1);
    view.unmount();
    expect(frames.size).toBe(0);
    expect(
      observers.every(({ disconnect }) => disconnect.mock.calls.length > 0),
    ).toBe(true);
    flushFrame();
    window.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("resize"));
    expect(measure).not.toHaveBeenCalled();
  });

  it("keeps an undo selection visible but disables handles until AutoFit settles", () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    let animationFrameId = 0;
    const animationFrames = new Map<number, FrameRequestCallback>();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      const id = ++animationFrameId;
      animationFrames.set(id, callback);
      return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      animationFrames.delete(id);
    });
    const noop = () => {};
    const slide = {
      id: "slide-undo-overlay",
      content:
        '<div class="fmd-slide"><img data-slide-object-id="image-1" src="https://example.test/image.svg" style="position:absolute;left:40px;top:80px;width:160px;height:90px"></div>',
      layout: "blank",
    } as Slide;
    const onUndoSelectionConsumed = vi.fn();

    const view = render(
      <SlideEditor
        slide={slide}
        onUpdateSlide={() => undefined}
        onGenerateImage={noop}
        onOpenAssetLibrary={noop}
        onUploadImage={noop}
        onToggleObjectFit={noop}
        onChangeObjectPosition={noop}
      />,
      { wrapper: Providers },
    );
    view.rerender(
      <SlideEditor
        slide={{
          ...slide,
          content: slide.content.replace("left:40px", "left:120px"),
        }}
        undoSelection={{
          sequence: 1,
          slideId: slide.id,
          targets: [{ objectId: "image-1", path: [0] }],
        }}
        onUndoSelectionConsumed={onUndoSelectionConsumed}
        onUpdateSlide={() => undefined}
        onGenerateImage={noop}
        onOpenAssetLibrary={noop}
        onUploadImage={noop}
        onToggleObjectFit={noop}
        onChangeObjectPosition={noop}
      />,
    );

    expect(onUndoSelectionConsumed).toHaveBeenCalled();
    expect(
      view.container.querySelector(".slide-content [data-builder-id]"),
    ).not.toBeNull();
    expect(
      document.querySelectorAll('[data-slide-selection-outline="true"]'),
    ).toHaveLength(1);
    expect(
      document.querySelector('[data-slide-resize-handle="se"]'),
    ).toBeNull();

    const pendingFrames = Array.from(animationFrames.values());
    animationFrames.clear();
    act(() => pendingFrames.forEach((callback) => callback(0)));
    expect(
      document.querySelector('[data-slide-resize-handle="se"]'),
    ).not.toBeNull();
  });

  it("keeps the first image selected when Shift-clicking another image", async () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const noop = () => {};
    const slide = {
      id: "slide-image-multiselect",
      content:
        '<div class="fmd-slide"><img src="https://example.test/first.svg" alt="First"><img src="https://example.test/second.svg" alt="Second"></div>',
      layout: "blank",
    } as Slide;
    const { container } = render(
      <SlideEditor
        slide={slide}
        onUpdateSlide={() => undefined}
        onGenerateImage={noop}
        onOpenAssetLibrary={noop}
        onUploadImage={noop}
        onToggleObjectFit={noop}
        onChangeObjectPosition={noop}
      />,
      { wrapper: Providers },
    );
    const slideCanvas = container.querySelector<HTMLElement>(".fmd-slide")!;
    vi.spyOn(slideCanvas, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 1200, 675),
    );
    Object.defineProperty(slideCanvas, "offsetWidth", {
      configurable: true,
      value: 1200,
    });
    Object.defineProperty(slideCanvas, "offsetHeight", {
      configurable: true,
      value: 675,
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 60)));

    const [first, second] =
      container.querySelectorAll<HTMLImageElement>(".slide-content img");
    fireEvent.pointerDown(first, { button: 0, pointerId: 1 });
    fireEvent.pointerUp(first, { button: 0, pointerId: 1 });
    fireEvent.click(first);
    fireEvent.pointerDown(second, {
      button: 0,
      pointerId: 2,
      shiftKey: true,
    });
    fireEvent.pointerUp(second, { button: 0, pointerId: 2, shiftKey: true });
    fireEvent.click(second, { shiftKey: true });

    expect(
      document.querySelector("[data-multi-select-chip] span")?.textContent,
    ).toBe("2");
  });

  it("saves a text edit when the page hides before the draft debounce fires", () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const onUpdateSlide = vi.fn(
      (_updates: Partial<Slide>, _slideId?: string, _options?: object) =>
        undefined,
    );
    const noop = () => {};
    const slide = {
      id: "slide-pagehide",
      content: '<div class="fmd-slide"><p>Caption</p></div>',
      layout: "blank",
    } as Slide;
    render(
      <SlideEditor
        slide={slide}
        onUpdateSlide={onUpdateSlide}
        onGenerateImage={noop}
        onOpenAssetLibrary={noop}
        onUploadImage={noop}
        onToggleObjectFit={noop}
        onChangeObjectPosition={noop}
      />,
      { wrapper: Providers },
    );

    const edited = document.querySelector<HTMLElement>(".slide-content p")!;
    fireEvent.doubleClick(edited, { detail: 2 });
    (edited.firstChild as Text).data = "Caption typed";
    fireEvent.input(edited);
    fireEvent(window, new Event("pagehide"));

    expect(onUpdateSlide).toHaveBeenCalledWith(
      { content: expect.stringContaining("Caption typed") },
      slide.id,
      { preserveLocalState: true },
    );
  });

  describe("another writer's saved edit during a text edit", () => {
    const objects = (a: string, b: string) =>
      `<div class="fmd-slide"><div data-slide-object-id="a">${a}</div><div data-slide-object-id="b">${b}</div></div>`;

    function openEdit(slideId: string, content: string) {
      vi.stubGlobal("fetch", () => new Promise(() => {}));
      const noop = () => {};
      const slide = { id: slideId, content, layout: "blank" } as Slide;
      render(
        <SlideEditor
          slide={slide}
          deckId="deck-live"
          onUpdateSlide={() => undefined}
          onGenerateImage={noop}
          onOpenAssetLibrary={noop}
          onUploadImage={noop}
          onToggleObjectFit={noop}
          onChangeObjectPosition={noop}
        />,
        { wrapper: Providers },
      );
      const edited = document.querySelector<HTMLElement>(
        '.slide-content [data-slide-object-id="a"]',
      )!;
      fireEvent.doubleClick(edited, { detail: 2 });
      expect(edited.getAttribute("contenteditable")).toBe("true");
      (edited.firstChild as Text).data = "Alpha typed";
      return { edited, slide };
    }

    it("shows another object's change around the open edit", () => {
      const base = objects("Alpha", "Beta");
      const { edited } = openEdit("slide-live-editor", base);

      expect(
        applyRemoteSlideUnderInlineEdit(
          "deck-live",
          "slide-live-editor",
          base,
          objects("Alpha", "Beta by remote"),
        ),
      ).toBe("applied");

      expect(
        document.querySelector('.slide-content [data-slide-object-id="b"]')
          ?.textContent,
      ).toBe("Beta by remote");
      expect(edited.getAttribute("contenteditable")).toBe("true");
      expect(edited.textContent).toBe("Alpha typed");
    });

    it("does not save the edit's start copy over the remote change when the typing nets out", () => {
      const base = objects("Alpha", "Beta");
      const onUpdateSlide = vi.fn(
        (_updates: Partial<Slide>, _slideId?: string, _options?: object) =>
          undefined,
      );
      vi.stubGlobal("fetch", () => new Promise(() => {}));
      const noop = () => {};
      const slide = {
        id: "slide-live-baseline",
        content: base,
        layout: "blank",
      } as Slide;
      render(
        <SlideEditor
          slide={slide}
          deckId="deck-live"
          onUpdateSlide={onUpdateSlide}
          onGenerateImage={noop}
          onOpenAssetLibrary={noop}
          onUploadImage={noop}
          onToggleObjectFit={noop}
          onChangeObjectPosition={noop}
        />,
        { wrapper: Providers },
      );
      const edited = document.querySelector<HTMLElement>(
        '.slide-content [data-slide-object-id="a"]',
      )!;
      fireEvent.doubleClick(edited, { detail: 2 });
      (edited.firstChild as Text).data = "Alpha typed";
      fireEvent.input(edited);
      fireEvent(window, new Event("pagehide"));
      // That draft is what the canvas last matched the server on.
      const confirmed = objects("Alpha typed", "Beta");
      expect(onUpdateSlide).toHaveBeenCalledTimes(1);

      expect(
        applyRemoteSlideUnderInlineEdit(
          "deck-live",
          "slide-live-baseline",
          confirmed,
          objects("Alpha typed", "Beta by remote"),
        ),
      ).toBe("applied");
      // The typing nets out to the text the edit started with.
      (edited.firstChild as Text).data = "Alpha";
      fireEvent(window, new Event("pagehide"));

      expect(onUpdateSlide).toHaveBeenCalledTimes(2);
      expect(
        (onUpdateSlide.mock.calls[1]![0] as Partial<Slide>).content,
      ).toContain("Beta by remote");
    });

    it("holds a change to the edited text and one that arrives after the edit ended", () => {
      const base = objects("Alpha", "Beta");
      openEdit("slide-live-held", base);
      const remote = objects("Alpha by remote", "Beta");

      expect(
        applyRemoteSlideUnderInlineEdit(
          "deck-live",
          "slide-live-held",
          base,
          remote,
        ),
      ).toBe("held");

      fireEvent.keyDown(window, { key: "Escape" });
      expect(
        applyRemoteSlideUnderInlineEdit(
          "deck-live",
          "slide-live-held",
          base,
          objects("Alpha", "Beta by remote"),
        ),
      ).toBe("held");
    });

    it("waits out an IME composition and asks for a retry when it ends", () => {
      const base = objects("Alpha", "Beta");
      const { edited } = openEdit("slide-live-ime", base);
      const retry = vi.fn();
      const stopListening = onInlineEditRemoteRetry(retry);
      const remote = objects("Alpha", "Beta by remote");

      fireEvent.compositionStart(edited);
      expect(
        applyRemoteSlideUnderInlineEdit(
          "deck-live",
          "slide-live-ime",
          base,
          remote,
        ),
      ).toBe("later");
      expect(retry).not.toHaveBeenCalled();

      fireEvent.compositionEnd(edited);
      expect(retry).toHaveBeenCalledWith("deck-live");
      expect(
        applyRemoteSlideUnderInlineEdit(
          "deck-live",
          "slide-live-ime",
          base,
          remote,
        ),
      ).toBe("applied");
      stopListening();
    });
  });

  it("refocuses the canvas after Escape and keeps the layer selected", () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const onUpdateSlide = vi.fn(
      (_updates: Partial<Slide>, _slideId?: string, _options?: object) =>
        undefined,
    );
    const noop = () => {};
    const slide = {
      id: "slide-escape-focus",
      content: '<div class="fmd-slide"><h2>Title</h2><p>Caption</p></div>',
      layout: "blank",
    } as Slide;
    const { container } = render(
      <SlideEditor
        slide={slide}
        onUpdateSlide={onUpdateSlide}
        onGenerateImage={noop}
        onOpenAssetLibrary={noop}
        onUploadImage={noop}
        onToggleObjectFit={noop}
        onChangeObjectPosition={noop}
      />,
      { wrapper: Providers },
    );
    const edited = container.querySelector<HTMLElement>(".slide-content p")!;
    fireEvent.doubleClick(edited, { detail: 2 });
    expect(edited.getAttribute("contenteditable")).toBe("true");

    fireEvent.keyDown(window, { key: "Escape" });

    const canvas = container.querySelector<HTMLElement>(
      "[data-slide-canvas-focus='true']",
    )!;
    expect(document.activeElement).toBe(canvas);
    expect(
      container
        .querySelector<HTMLElement>(".slide-content p")
        ?.getAttribute("contenteditable"),
    ).not.toBe("true");
    expect(
      container.querySelector("[data-slide-element-selected='true']"),
    ).not.toBeNull();

    fireEvent.keyDown(canvas, { key: "Delete" });
    expect(
      onUpdateSlide.mock.calls.some(
        ([updates]) =>
          !String((updates as Partial<Slide>).content ?? "").includes(
            "Caption",
          ),
      ),
    ).toBe(true);
  });

  it("clears the selected layer on a second Escape", () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const noop = () => {};
    const slide = {
      id: "slide-escape-clear",
      content: '<div class="fmd-slide"><h2>Title</h2><p>Caption</p></div>',
      layout: "blank",
    } as Slide;
    const { container } = render(
      <SlideEditor
        slide={slide}
        onUpdateSlide={() => undefined}
        onGenerateImage={noop}
        onOpenAssetLibrary={noop}
        onUploadImage={noop}
        onToggleObjectFit={noop}
        onChangeObjectPosition={noop}
      />,
      { wrapper: Providers },
    );
    const edited = container.querySelector<HTMLElement>(".slide-content p")!;
    fireEvent.doubleClick(edited, { detail: 2 });
    const canvas = container.querySelector<HTMLElement>(
      "[data-slide-canvas-focus='true']",
    )!;
    fireEvent.keyDown(window, { key: "Escape" });
    expect(
      container.querySelector("[data-slide-element-selected='true']"),
    ).not.toBeNull();

    fireEvent.keyDown(canvas, { key: "Escape" });
    expect(
      container.querySelector("[data-slide-element-selected='true']"),
    ).toBeNull();
  });

  it("does not change nested slide text when dismissing its context menu", () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const onUpdateSlide = vi.fn(
      (_updates: Partial<Slide>, _slideId?: string, _options?: object) =>
        undefined,
    );
    const noop = () => {};
    const paragraph =
      "Teams are consolidating software and want fewer, better systems.";
    const slide = {
      id: "slide-context-menu-dismiss",
      content: `<div class="fmd-slide"><div style="display:grid"><div><h3>Why now</h3><p>${paragraph}</p></div></div></div>`,
      layout: "content",
    } as Slide;
    const { container, getByRole } = render(
      <SlideEditor
        slide={slide}
        onUpdateSlide={onUpdateSlide}
        onGenerateImage={noop}
        onOpenAssetLibrary={noop}
        onUploadImage={noop}
        onToggleObjectFit={noop}
        onChangeObjectPosition={noop}
      />,
      { wrapper: Providers },
    );
    const edited = container.querySelector<HTMLElement>(".slide-content p")!;
    fireEvent.doubleClick(edited, { detail: 2 });
    fireEvent.keyDown(window, { key: "Escape" });
    expect(edited.getAttribute("contenteditable")).not.toBe("true");

    edited.removeAttribute("data-builder-id");
    fireEvent.contextMenu(edited, { button: 2 });
    expect(getByRole("menu")).toBeTruthy();
    expect(edited.getAttribute("data-builder-id")).toBeTruthy();
    expect(
      getByRole("menuitem", { name: /editorSidebar\.duplicate/ }).getAttribute(
        "aria-disabled",
      ),
    ).not.toBe("true");
    fireEvent.keyDown(window, { key: "Escape" });

    expect(container.querySelector(".slide-content p")?.textContent).toBe(
      paragraph,
    );
    expect(
      onUpdateSlide.mock.calls.filter(([updates]) =>
        Object.hasOwn(updates, "content"),
      ),
    ).toHaveLength(0);
  });

  it("keeps the arrange context menu above positioned slide images", async () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const noop = () => {};
    const slide = {
      id: "slide-image-context-menu",
      content:
        '<div class="fmd-slide"><div class="fmd-pptx-image" data-pptx-element-kind="image" data-slide-object-id="image-1" style="position:absolute;z-index:2147483000"><img src="https://example.test/image.svg" alt="Image"></div></div>',
      layout: "blank",
    } as Slide;
    const { container, getByRole } = render(
      <SlideEditor
        slide={slide}
        onUpdateSlide={() => undefined}
        onGenerateImage={noop}
        onOpenAssetLibrary={noop}
        onUploadImage={noop}
        onToggleObjectFit={noop}
        onChangeObjectPosition={noop}
      />,
      { wrapper: Providers },
    );

    fireEvent.contextMenu(container.querySelector(".slide-content img")!, {
      button: 2,
    });

    const menu = getByRole("menu");
    const arrangeItem = getByRole("menuitem", {
      name: "styleInspector.order",
    });
    expect(menu.className).toContain("z-[2147483647]");
    expect(arrangeItem.getAttribute("aria-disabled")).not.toBe("true");

    fireEvent.pointerMove(arrangeItem, { pointerType: "mouse" });

    await waitFor(() => {
      const submenu = getByRole("menuitem", {
        name: "styleInspector.bringToFront",
      }).closest<HTMLElement>('[role="menu"]');
      expect(submenu?.className).toContain("z-[2147483647]");
      expect(submenu?.dataset.state).toBe("open");
      expect(
        submenu?.classList.contains("data-[state=open]:!animate-none"),
      ).toBe(true);
      expect(submenu?.style.transition).toBe("none");
    });
  });

  it("suppresses native context menus, prevents image dragging, and reopens instantly after Escape", async () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const noop = () => {};
    const slide = {
      id: "slide-context-menu-repeat",
      content:
        '<div class="fmd-slide"><img src="https://example.test/image.svg" alt="Image"></div>',
      layout: "blank",
    } as Slide;
    const { container, getByRole, queryByRole } = render(
      <SlideEditor
        slide={slide}
        onUpdateSlide={() => undefined}
        onGenerateImage={noop}
        onOpenAssetLibrary={noop}
        onUploadImage={noop}
        onToggleObjectFit={noop}
        onChangeObjectPosition={noop}
      />,
      { wrapper: Providers },
    );
    const image =
      container.querySelector<HTMLImageElement>(".slide-content img")!;

    const canvasWrapper = container.querySelector<HTMLElement>(
      "[data-main-slide-canvas]",
    )!;
    const outsideTriggerEvent = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      button: 2,
    });
    act(() => canvasWrapper.dispatchEvent(outsideTriggerEvent));
    expect(outsideTriggerEvent.defaultPrevented).toBe(true);

    const rightClick = () => {
      const event = new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        button: 2,
      });
      act(() => image.dispatchEvent(event));
      expect(event.defaultPrevented).toBe(true);
    };

    rightClick();
    const firstMenu = getByRole("menu");
    expect(firstMenu.dataset.state).toBe("open");
    expect(
      firstMenu.classList.contains("data-[state=open]:!animate-none"),
    ).toBe(true);
    expect(firstMenu.style.transition).toBe("none");

    const dragStart = new Event("dragstart", {
      bubbles: true,
      cancelable: true,
    });
    act(() => image.dispatchEvent(dragStart));
    expect(dragStart.defaultPrevented).toBe(true);

    fireEvent.keyDown(firstMenu, { key: "Escape" });
    await waitFor(() => expect(queryByRole("menu")).toBeNull());

    rightClick();
    expect(getByRole("menu")).toBeTruthy();
  });

  it("keeps a comment-highlight click in the active text editor", () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    vi.spyOn(slideCommentAnchor, "slideCommentThreadAtPoint").mockReturnValue(
      "thread-1",
    );
    const onSelectCommentThread = vi.fn();
    const noop = () => {};
    const slide = {
      id: "slide-comment-caret",
      content: '<div class="fmd-slide"><h2>Title</h2><p>Caption</p></div>',
      layout: "blank",
    } as Slide;
    const { container } = render(
      <SlideEditor
        slide={slide}
        onUpdateSlide={() => undefined}
        onGenerateImage={noop}
        onOpenAssetLibrary={noop}
        onUploadImage={noop}
        onToggleObjectFit={noop}
        onChangeObjectPosition={noop}
        onSelectCommentThread={onSelectCommentThread}
      />,
      { wrapper: Providers },
    );
    const text = container.querySelector<HTMLElement>(".slide-content p")!;

    fireEvent.pointerDown(text, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.doubleClick(text, { detail: 2 });
    expect(text.getAttribute("contenteditable")).toBe("true");

    fireEvent.click(text, { clientX: 10, clientY: 10 });

    expect(onSelectCommentThread).not.toHaveBeenCalled();
    expect(text.getAttribute("contenteditable")).toBe("true");
  });

  it("lets a modifier-click on commented text toggle multi-selection instead of opening the thread", () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    vi.spyOn(slideCommentAnchor, "slideCommentThreadAtPoint").mockReturnValue(
      "thread-1",
    );
    const onSelectCommentThread = vi.fn();
    const noop = () => {};
    const slide = {
      id: "slide-comment-modifier",
      content: '<div class="fmd-slide"><h2>Title</h2><p>Caption</p></div>',
      layout: "blank",
    } as Slide;
    const { container } = render(
      <SlideEditor
        slide={slide}
        onUpdateSlide={() => undefined}
        onGenerateImage={noop}
        onOpenAssetLibrary={noop}
        onUploadImage={noop}
        onToggleObjectFit={noop}
        onChangeObjectPosition={noop}
        onSelectCommentThread={onSelectCommentThread}
      />,
      { wrapper: Providers },
    );
    const text = container.querySelector<HTMLElement>(".slide-content p")!;

    for (const modifier of ["shiftKey", "metaKey", "ctrlKey"] as const) {
      const point = { button: 0, clientX: 10, clientY: 10, [modifier]: true };
      fireEvent.pointerDown(text, point);
      fireEvent.click(text, point);
    }
    expect(onSelectCommentThread).not.toHaveBeenCalled();

    const plain = { button: 0, clientX: 10, clientY: 10 };
    fireEvent.pointerDown(text, plain);
    fireEvent.click(text, plain);
    expect(onSelectCommentThread).toHaveBeenCalledWith("thread-1");
  });

  it("cancels a plain link drop without treating it as an image", () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const onDropImageUrl = vi.fn();
    const noop = () => {};
    const slide = {
      id: "slide-link-drop",
      content: '<div class="fmd-slide"><p>Caption</p></div>',
      layout: "blank",
    } as Slide;
    render(
      <SlideEditor
        slide={slide}
        onUpdateSlide={() => undefined}
        onGenerateImage={noop}
        onOpenAssetLibrary={noop}
        onUploadImage={noop}
        onDropImageUrl={onDropImageUrl}
        onToggleObjectFit={noop}
        onChangeObjectPosition={noop}
      />,
      { wrapper: Providers },
    );

    const canvas = document.querySelector<HTMLElement>(
      ".slide-image-clickable",
    )!;
    for (const types of [["text/html", "text/uri-list"], ["text/uri-list"]]) {
      const dataTransfer = {
        files: [],
        items: [],
        types,
        dropEffect: "none",
        getData: (type: string) =>
          type === "text/html" && types.includes("text/html")
            ? '<a href="https://example.test">Link</a>'
            : "",
      } as unknown as DataTransfer;

      expect(fireEvent.dragOver(canvas, { dataTransfer })).toBe(false);
      expect(fireEvent.drop(canvas, { dataTransfer })).toBe(false);
    }
    expect(onDropImageUrl).not.toHaveBeenCalled();
  });

  it("saves an open edit on top of it after the editor first showed an Excalidraw slide", () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const onUpdateSlide = vi.fn((_updates: Partial<Slide>) => undefined);
    const noop = () => {};
    const props = {
      onUpdateSlide,
      onGenerateImage: noop,
      onOpenAssetLibrary: noop,
      onUploadImage: noop,
      onToggleObjectFit: noop,
      onChangeObjectPosition: noop,
    };
    const drawing = {
      id: "slide-draw",
      content: "",
      layout: "blank",
      excalidrawData: JSON.stringify({ elements: [{ id: "a" }] }),
    } as Slide;
    const html = {
      id: "slide-html",
      content: '<div class="fmd-slide"><h2>Title</h2><p>Caption</p></div>',
      layout: "blank",
    } as Slide;
    const { rerender } = render(<SlideEditor slide={drawing} {...props} />, {
      wrapper: Providers,
    });
    rerender(<SlideEditor slide={html} {...props} />);

    const edited = document.querySelector<HTMLElement>(".slide-content p")!;
    fireEvent.doubleClick(edited, { detail: 2 });
    expect(edited.getAttribute("contenteditable")).toBe("true");
    (edited.firstChild as Text).data = "Caption typed";

    const newer = html.content.replace("Title", "Agent title");
    rerender(<SlideEditor slide={{ ...html, content: newer }} {...props} />);

    expect(onUpdateSlide.mock.calls.map(([updates]) => updates)).toContainEqual(
      {
        content:
          '<div class="fmd-slide"><h2>Agent title</h2><p>Caption typed</p></div>',
      },
    );
    expect(edited.hasAttribute("contenteditable")).toBe(false);
    expect(errors).not.toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining("refused to re-render"),
      }),
    );
  });

  async function editWithDraft() {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onUpdateSlide = vi.fn(
      (_updates: Partial<Slide>, _slideId?: string, _options?: object) =>
        undefined,
    );
    const noop = () => {};
    const props = {
      onUpdateSlide,
      onGenerateImage: noop,
      onOpenAssetLibrary: noop,
      onUploadImage: noop,
      onToggleObjectFit: noop,
      onChangeObjectPosition: noop,
    };
    const slide = {
      id: "slide-img",
      content:
        '<div class="fmd-slide"><img src="https://cdn.test/old.png" style="width:100px"><p>Caption</p></div>',
      layout: "blank",
    } as Slide;
    const view = render(<SlideEditor slide={slide} {...props} />, {
      wrapper: Providers,
    });
    const edited = document.querySelector<HTMLElement>(".slide-content p")!;
    fireEvent.doubleClick(edited, { detail: 2 });
    (edited.firstChild as Text).data = "Caption ty";
    fireEvent.input(edited);
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    const draft = onUpdateSlide.mock.calls.find(
      ([, , options]) =>
        (options as { preserveLocalState?: boolean } | undefined)
          ?.preserveLocalState,
    )?.[0].content;
    expect(draft).toContain("Caption ty");
    (edited.firstChild as Text).data = "Caption typed";
    const rerender = (content: string) =>
      view.rerender(<SlideEditor slide={{ ...slide, content }} {...props} />);
    const registerUpload = (content: string) => {
      const root = document.querySelector<HTMLElement>(".slide-content")!;
      const source = getRenderedSlideSource(root)!;
      const scopeId = root.getAttribute("data-slide-content-scope")!;
      const sourceSnapshot = renderRawSlideHtml(draft!, {
        scopeSelector: `[data-slide-content-scope="${scopeId}"]`,
        stampNonce: source.nonce,
      });
      const provenance = captureSlideImageUploadProvenance(
        root,
        sourceSnapshot.html,
      )!;
      registerSlideImageUploadProvenance(slide.id, content, provenance);
    };
    return { draft: draft!, edited, onUpdateSlide, registerUpload, rerender };
  }

  it("keeps an edit open under an upload built on its own draft", async () => {
    const { draft, edited, registerUpload, rerender } = await editWithDraft();
    const uploaded = draft.replace("old.png", "new.png");
    registerUpload(uploaded);
    rerender(uploaded);
    expect(edited.getAttribute("contenteditable")).toBe("true");
    expect(edited.textContent).toBe("Caption typed");
    expect(
      document.querySelector(".slide-content img")!.getAttribute("src"),
    ).toBe("https://cdn.test/new.png");
  });

  it("keeps typing after its persisted draft echoes back into the open edit", async () => {
    const { draft, edited, onUpdateSlide, rerender } = await editWithDraft();
    rerender(draft);

    expect(edited.getAttribute("contenteditable")).toBe("true");
    expect(
      getRenderedSlideSource(
        document.querySelector<HTMLElement>(".slide-content")!,
      )?.stored,
    ).toBe(draft);

    (edited.firstChild as Text).data = "Caption typed more";
    fireEvent.input(edited);
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));

    const drafts = onUpdateSlide.mock.calls
      .filter(
        ([, , options]) =>
          (options as { preserveLocalState?: boolean } | undefined)
            ?.preserveLocalState,
      )
      .map(([updates]) => updates.content);
    expect(drafts.at(-1)).toContain("Caption typed more");
    expect(edited.getAttribute("contenteditable")).toBe("true");
  });

  it("ends an edit whose text another writer changed along with an image", async () => {
    const { draft, edited, onUpdateSlide, registerUpload, rerender } =
      await editWithDraft();
    const remote = draft
      .replace("old.png", "new.png")
      .replace("Caption ty", "Agent caption");
    registerUpload(remote);
    rerender(remote);
    expect(edited.hasAttribute("contenteditable")).toBe(false);
    expect(onUpdateSlide.mock.calls.at(-1)?.[0]).toEqual({ content: remote });
  });
});
