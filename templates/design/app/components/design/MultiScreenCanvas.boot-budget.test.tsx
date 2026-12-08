// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, type ReactNode, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { SourceHydration } from "../../pages/design-editor/source-hydration";
import {
  OVERVIEW_IFRAME_ADMISSIONS_PER_FRAME,
  OVERVIEW_LIVE_SCREEN_BUDGET,
} from "./multi-screen/culling";
import { SURFACE_PADDING } from "./multi-screen/overview-layout";
import { MultiScreenCanvas } from "./MultiScreenCanvas";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const LARGE_BOARD_SCREEN_COUNT = OVERVIEW_LIVE_SCREEN_BUDGET + 1;

let root: Root;
let queryClient: QueryClient;

function renderWithQueryClient(children: ReactNode) {
  root.render(
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  );
}

describe("MultiScreenCanvas live boot budget", () => {
  let container: HTMLDivElement;
  const liveScreenIds = () =>
    [...container.querySelectorAll("[data-live-screen]")].map((node) =>
      node.getAttribute("data-live-screen"),
    );

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    vi.stubGlobal(
      "ResizeObserver",
      class ResizeObserver {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    );
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      top: 0,
      right: 2000,
      bottom: 1400,
      left: 0,
      width: 2000,
      height: 1400,
      toJSON: () => ({}),
    });
    root = createRoot(container);
    queryClient = new QueryClient();
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    container.remove();
  });

  it("mounts four live screens, shows snapshots for deferred screens, and frees a slot on ready", async () => {
    const screens = Array.from({ length: 8 }, (_, index) => ({
      id: `live-${index}`,
      filename: `live-${index}.html`,
      content: "<!doctype html><html><body>live</body></html>",
      source: "localhost",
      sourceType: "localhost",
      previewUrl: `http://127.0.0.1:8084/route-${index}`,
    }));
    const readyById = new Map<string, () => void>();
    const renderCalls: string[] = [];

    await act(async () => {
      renderWithQueryClient(
        <MultiScreenCanvas
          screens={screens}
          zoom={100}
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: Object.fromEntries(
              screens.map((screen, index) => [
                screen.id,
                { x: index * 10, y: 0, width: 320, height: 640 },
              ]),
            ),
          }}
          screenSnapshotsById={Object.fromEntries(
            screens.map((screen) => [screen.id, { html: "<p>snapshot</p>" }]),
          )}
          renderScreenContent={(screen, _metadata, _geometry, options) => {
            renderCalls.push(screen.id);
            if (options?.onBootReady) {
              readyById.set(screen.id, options.onBootReady);
            }
            return <div data-live-screen={screen.id} />;
          }}
          onPick={() => {}}
        />,
      );
    });

    await vi.waitFor(() => {
      expect(container.querySelectorAll("[data-live-screen]")).toHaveLength(4);
      expect(container.querySelectorAll("[data-screen-snapshot]")).toHaveLength(
        4,
      );
    });
    expect(renderCalls).toHaveLength(4);

    expect(readyById.size).toBe(4);
    const firstReady = readyById.values().next().value as
      | (() => void)
      | undefined;
    expect(firstReady).toBeTypeOf("function");
    await act(async () => firstReady?.());

    await vi.waitFor(() => {
      expect(container.querySelectorAll("[data-live-screen]")).toHaveLength(5);
    });
    expect(renderCalls).toContain("live-4");
  });

  it("keeps a deferred screen deferred when a ready frame starts a new document", async () => {
    const screens = Array.from({ length: 6 }, (_, index) => ({
      id: `live-${index}`,
      filename: `live-${index}.html`,
      content: "<!doctype html><html><body>live</body></html>",
      source: "localhost",
      sourceType: "localhost",
      previewUrl: `http://127.0.0.1:8084/route-${index}`,
    }));
    const readyById = new Map<string, () => void>();
    const startById = new Map<string, () => void>();

    await act(async () => {
      renderWithQueryClient(
        <MultiScreenCanvas
          screens={screens}
          zoom={100}
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: Object.fromEntries(
              screens.map((screen, index) => [
                screen.id,
                { x: index * 10, y: 0, width: 320, height: 640 },
              ]),
            ),
          }}
          screenSnapshotsById={Object.fromEntries(
            screens.map((screen) => [screen.id, { html: "<p>snapshot</p>" }]),
          )}
          renderScreenContent={(screen, _metadata, _geometry, options) => {
            if (options?.onBootReady) {
              readyById.set(screen.id, options.onBootReady);
            }
            if (options?.onBootStart) {
              startById.set(screen.id, options.onBootStart);
            }
            return <div data-live-screen={screen.id} />;
          }}
          onPick={() => {}}
        />,
      );
    });

    await vi.waitFor(() => {
      expect(container.querySelectorAll("[data-live-screen]")).toHaveLength(4);
      expect(container.querySelectorAll("[data-screen-snapshot]")).toHaveLength(
        2,
      );
    });

    const firstScreenId = readyById.keys().next().value as string;
    await act(async () => readyById.get(firstScreenId)?.());
    await vi.waitFor(() => {
      expect(container.querySelectorAll("[data-live-screen]")).toHaveLength(5);
      expect(container.querySelectorAll("[data-screen-snapshot]")).toHaveLength(
        1,
      );
    });

    await act(async () => startById.get(firstScreenId)?.());
    await vi.waitFor(() => {
      expect(container.querySelectorAll("[data-live-screen]")).toHaveLength(5);
      expect(container.querySelectorAll("[data-screen-snapshot]")).toHaveLength(
        1,
      );
    });
  });
  it("boots a large board's inline editors through the budget and shows static previews meanwhile", async () => {
    const screens = inlineScreens(LARGE_BOARD_SCREEN_COUNT);
    const readyById = new Map<string, () => void>();

    await act(async () => {
      renderWithQueryClient(
        <MultiScreenCanvas
          screens={screens}
          zoom={100}
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: Object.fromEntries(
              screens.map((screen, index) => [
                screen.id,
                { x: index * 10, y: 0, width: 320, height: 640 },
              ]),
            ),
          }}
          renderScreenContent={(screen, _metadata, _geometry, options) => {
            if (options?.onBootReady) {
              readyById.set(screen.id, options.onBootReady);
            }
            return <div data-live-screen={screen.id} />;
          }}
          onPick={() => {}}
        />,
      );
    });

    const coveredBy = (screenId: string) =>
      container.querySelector(
        `[data-frame-id="${screenId}"] iframe[data-screen-static-preview]`,
      );
    await vi.waitFor(() => {
      expect(container.querySelectorAll("[data-live-screen]")).toHaveLength(4);
      // Booting editors stay covered by their previews until they draw.
      expect(
        container.querySelectorAll("iframe[data-screen-iframe-id]"),
      ).toHaveLength(LARGE_BOARD_SCREEN_COUNT);
    });
    expect(container.querySelector("[data-screen-placeholder]")).toBeNull();
    for (const screenId of readyById.keys()) {
      expect(coveredBy(screenId)).not.toBeNull();
    }

    const first = readyById.entries().next().value;
    if (!first) throw new Error("No editor was booting");
    const [drawnId, drawn] = first;
    await act(async () => drawn());
    await vi.waitFor(() => {
      expect(container.querySelectorAll("[data-live-screen]")).toHaveLength(5);
      expect(coveredBy(drawnId)).toBeNull();
    });
  });

  it("demands the source of a zoomed-out large board's preview-URL screens", async () => {
    const screens = Array.from(
      { length: LARGE_BOARD_SCREEN_COUNT },
      (_, index) => ({
        id: `url-${index}`,
        filename: `url-${index}.html`,
        content: "",
        source: "localhost",
        sourceType: "localhost",
        previewUrl: `http://127.0.0.1:8084/route-${index}`,
        sourceState: "unloaded" as const,
      }),
    );
    const reported: {
      latest?: { pinned: readonly string[]; preview: readonly string[] };
    } = {};

    await act(async () => {
      renderWithQueryClient(
        <MultiScreenCanvas
          screens={screens}
          zoom={5}
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: Object.fromEntries(
              screens.map((screen, index) => [
                screen.id,
                {
                  x: (index % 8) * 400,
                  y: Math.floor(index / 8) * 700,
                  width: 320,
                  height: 640,
                },
              ]),
            ),
          }}
          renderScreenContent={(screen) => <div data-live-screen={screen.id} />}
          onSourceDemandChange={(demand) => {
            reported.latest = demand;
          }}
          onPick={() => {}}
        />,
      );
    });

    // At 5% every screen is far below the legible width, so none is pinned
    // as a live editor; an unloaded one paints only its placeholder.
    await vi.waitFor(() => {
      expect(reported.latest).toBeDefined();
      expect(
        new Set([
          ...(reported.latest?.pinned ?? []),
          ...(reported.latest?.preview ?? []),
        ]),
      ).toEqual(new Set(screens.map((screen) => screen.id)));
    });
  });

  it("renders a large board's zoomed-out inline screens as static previews, except the active one", async () => {
    const screens = inlineScreens(LARGE_BOARD_SCREEN_COUNT);
    const renderCalls: string[] = [];

    await act(async () => {
      renderWithQueryClient(
        <MultiScreenCanvas
          screens={screens}
          zoom={10}
          activeId="inline-1"
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: Object.fromEntries(
              screens.map((screen, index) => [
                screen.id,
                { x: index * 1500, y: 0, width: 1440, height: 900 },
              ]),
            ),
          }}
          renderScreenContent={(screen) => {
            renderCalls.push(screen.id);
            return <div data-live-screen={screen.id} />;
          }}
          onPick={() => {}}
        />,
      );
    });

    await vi.waitFor(() => {
      expect(liveScreenIds()).toEqual(["inline-1"]);
      const staticIds = [
        ...container.querySelectorAll("iframe[data-screen-static-preview]"),
      ].map((node) => node.getAttribute("data-screen-iframe-id"));
      expect(staticIds).toContain("inline-0");
      expect(staticIds).toContain("inline-2");
    });
    expect(new Set(renderCalls)).toEqual(new Set(["inline-1"]));
  });

  it("renders static previews with the editor's frame fit and tweak values", async () => {
    const screens = inlineScreens(LARGE_BOARD_SCREEN_COUNT);
    const render = (tweakValues: Record<string, string>) => (
      <MultiScreenCanvas
        screens={screens}
        zoom={10}
        activeId="inline-1"
        creation={{ activeTool: "move" }}
        tweakValues={tweakValues}
        geometry={{
          geometryById: Object.fromEntries(
            screens.map((screen, index) => [
              screen.id,
              { x: index * 1500, y: 0, width: 1440, height: 900 },
            ]),
          ),
        }}
        metadataById={{ "inline-2": { heightMode: "hug" } }}
        renderScreenContent={(screen) => <div data-live-screen={screen.id} />}
        onPick={() => {}}
      />
    );
    await act(async () => renderWithQueryClient(render({ "--accent": "red" })));

    const staticPreview = (id: string) =>
      container.querySelector<HTMLIFrameElement>(
        `iframe[data-screen-static-preview][data-screen-iframe-id="${id}"]`,
      )!;
    await vi.waitFor(() => {
      expect(staticPreview("inline-0")).not.toBeNull();
      expect(staticPreview("inline-2")).not.toBeNull();
    });
    expect(staticPreview("inline-0").srcdoc).toContain(
      "data-agent-native-frame-fit",
    );
    expect(staticPreview("inline-0").srcdoc).toContain(
      "data-agent-native-tweak-bridge",
    );
    expect(staticPreview("inline-2").srcdoc).not.toContain(
      "data-agent-native-frame-fit",
    );

    const post = vi.spyOn(
      staticPreview("inline-0").contentWindow!,
      "postMessage",
    );
    await act(async () => {
      staticPreview("inline-0").dispatchEvent(new Event("load"));
    });
    const latestTweakMessage = () =>
      post.mock.calls
        .filter(([message]) => message.type === "tweak-values")
        .slice(-1)[0];
    expect(latestTweakMessage()).toEqual([
      { type: "tweak-values", values: { "--accent": "red" } },
      "*",
    ]);
    await act(async () =>
      renderWithQueryClient(render({ "--accent": "blue" })),
    );
    expect(latestTweakMessage()).toEqual([
      { type: "tweak-values", values: { "--accent": "blue" } },
      "*",
    ]);
  });

  it("keeps a screen's painted preview over its editor until the editor boots", async () => {
    const screens = inlineScreens(LARGE_BOARD_SCREEN_COUNT);
    const readyById = new Map<string, () => void>();
    const render = (activeId: string) => (
      <MultiScreenCanvas
        screens={screens}
        zoom={10}
        activeId={activeId}
        creation={{ activeTool: "move" }}
        geometry={{
          geometryById: Object.fromEntries(
            screens.map((screen, index) => [
              screen.id,
              { x: index * 1500, y: 0, width: 1440, height: 900 },
            ]),
          ),
        }}
        renderScreenContent={(screen, _metadata, _geometry, options) => {
          if (options?.onBootReady) {
            readyById.set(screen.id, options.onBootReady);
          }
          return <div data-live-screen={screen.id} />;
        }}
        onPick={() => {}}
      />
    );
    const staticPreview = () =>
      container.querySelector<HTMLIFrameElement>(
        'iframe[data-screen-static-preview][data-screen-iframe-id="inline-2"]',
      );
    await act(async () => renderWithQueryClient(render("inline-1")));
    await vi.waitFor(() => expect(staticPreview()).not.toBeNull());
    const preview = staticPreview()!;
    await act(async () => {
      preview.dispatchEvent(new Event("load"));
      await new Promise((resolve) => setTimeout(resolve, 100));
    });

    await act(async () => renderWithQueryClient(render("inline-2")));
    await vi.waitFor(() => expect(liveScreenIds()).toContain("inline-2"));
    expect(staticPreview()).toBe(preview);
    expect(preview.className).toContain("z-[1]");

    await act(async () => readyById.get("inline-2")?.());
    await vi.waitFor(() => expect(staticPreview()).toBeNull());
    expect(liveScreenIds()).toContain("inline-2");
  });

  it("keeps the preview over an editor whose boot only timed out", async () => {
    const screens = inlineScreens(LARGE_BOARD_SCREEN_COUNT);
    const readyById = new Map<string, () => void>();
    const render = (activeId: string) => (
      <MultiScreenCanvas
        screens={screens}
        zoom={10}
        activeId={activeId}
        creation={{ activeTool: "move" }}
        geometry={{
          geometryById: Object.fromEntries(
            screens.map((screen, index) => [
              screen.id,
              { x: index * 1500, y: 0, width: 1440, height: 900 },
            ]),
          ),
        }}
        renderScreenContent={(screen, _metadata, _geometry, options) => {
          if (options?.onBootReady) {
            readyById.set(screen.id, options.onBootReady);
          }
          return <div data-live-screen={screen.id} />;
        }}
        onPick={() => {}}
      />
    );
    const staticPreview = () =>
      container.querySelector<HTMLIFrameElement>(
        'iframe[data-screen-static-preview][data-screen-iframe-id="inline-2"]',
      );
    await act(async () => renderWithQueryClient(render("inline-1")));
    await vi.waitFor(() => expect(staticPreview()).not.toBeNull());
    const preview = staticPreview()!;
    await act(async () => {
      preview.dispatchEvent(new Event("load"));
      await new Promise((resolve) => setTimeout(resolve, 100));
    });

    vi.useFakeTimers();
    await act(async () => renderWithQueryClient(render("inline-2")));
    await vi.waitFor(() => expect(liveScreenIds()).toContain("inline-2"));
    await act(async () => {
      vi.advanceTimersByTime(9_000);
    });
    expect(staticPreview()).toBe(preview);
    expect(preview.className).toContain("z-[1]");

    vi.useRealTimers();
    await act(async () => readyById.get("inline-2")?.());
    await vi.waitFor(() => expect(staticPreview()).toBeNull());
  });

  it("keeps the most recently used editors warm, not the first ones on the board", async () => {
    const screens = inlineScreens(LARGE_BOARD_SCREEN_COUNT);
    const render = (activeId: string) => (
      <MultiScreenCanvas
        screens={screens}
        zoom={10}
        activeId={activeId}
        creation={{ activeTool: "move" }}
        geometry={{
          geometryById: Object.fromEntries(
            screens.map((screen, index) => [
              screen.id,
              { x: index * 1500, y: 0, width: 1440, height: 900 },
            ]),
          ),
        }}
        renderScreenContent={(screen) => <div data-live-screen={screen.id} />}
        onPick={() => {}}
      />
    );
    for (const id of [
      "inline-1",
      "inline-2",
      "inline-3",
      "inline-4",
      "inline-5",
    ]) {
      await act(async () => renderWithQueryClient(render(id)));
      await vi.waitFor(() => expect(liveScreenIds()).toContain(id));
    }

    await vi.waitFor(() => expect(liveScreenIds()).not.toContain("inline-1"));
    expect(liveScreenIds()).toEqual(
      expect.arrayContaining(["inline-3", "inline-4", "inline-5"]),
    );
  });

  it("keeps an editor for every screen of a board that fits the live pool", async () => {
    const screens = inlineScreens(4);
    const mounts: string[] = [];
    const unmounts: string[] = [];
    const render = (activeId: string) => (
      <MultiScreenCanvas
        screens={screens}
        zoom={45}
        activeId={activeId}
        selection={{ selectedScreenIds: [activeId] }}
        creation={{ activeTool: "move" }}
        geometry={{
          geometryById: Object.fromEntries(
            screens.map((screen, index) => [
              screen.id,
              { x: index * 430, y: 0, width: 390, height: 844 },
            ]),
          ),
        }}
        renderScreenContent={(screen) => (
          <TrackedEditor id={screen.id} mounts={mounts} unmounts={unmounts} />
        )}
        onPick={() => {}}
      />
    );

    await act(async () => renderWithQueryClient(render("inline-0")));
    await vi.waitFor(() => {
      expect(liveScreenIds()).toHaveLength(4);
    });
    expect(
      container.querySelector("iframe[data-screen-static-preview]"),
    ).toBeNull();

    await act(async () => renderWithQueryClient(render("inline-1")));
    await act(async () => renderWithQueryClient(render("inline-2")));
    expect(liveScreenIds()).toHaveLength(4);
    expect(unmounts).toEqual([]);
    expect(new Set(mounts)).toEqual(new Set(screens.map((s) => s.id)));
  });

  it("keeps a large board's screens as editors in global interact mode", async () => {
    const screens = inlineScreens(LARGE_BOARD_SCREEN_COUNT);
    const readyById = new Map<string, () => void>();

    await act(async () => {
      renderWithQueryClient(
        <MultiScreenCanvas
          screens={screens}
          zoom={10}
          activeId="inline-1"
          interactMode
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: Object.fromEntries(
              screens.map((screen, index) => [
                screen.id,
                { x: index * 1500, y: 0, width: 1440, height: 900 },
              ]),
            ),
          }}
          renderScreenContent={(screen, _metadata, _geometry, options) => {
            if (options?.onBootReady) {
              readyById.set(screen.id, options.onBootReady);
            }
            return <div data-live-screen={screen.id} />;
          }}
          onPick={() => {}}
        />,
      );
    });

    for (let round = 0; round < LARGE_BOARD_SCREEN_COUNT; round += 1) {
      const pending = [...readyById.values()];
      readyById.clear();
      if (pending.length === 0) break;
      await act(async () => pending.forEach((ready) => ready()));
    }
    await vi.waitFor(() => {
      expect(liveScreenIds()).toHaveLength(OVERVIEW_LIVE_SCREEN_BUDGET);
    });
  });

  it("holds a drill-in on a promoted screen until its editor is ready", async () => {
    const screens = inlineScreens(LARGE_BOARD_SCREEN_COUNT);
    const readyById = new Map<string, () => void>();
    const onLayerMarqueeSelectionChange = vi.fn();

    await act(async () => {
      renderWithQueryClient(
        <MultiScreenCanvas
          screens={screens}
          zoom={10}
          activeId="inline-1"
          selection={{
            selectedScreenIds: ["inline-0"],
            onLayerMarqueeSelectionChange,
          }}
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: Object.fromEntries(
              screens.map((screen, index) => [
                screen.id,
                { x: index * 1500, y: 0, width: 1440, height: 900 },
              ]),
            ),
          }}
          metadataById={Object.fromEntries(
            screens.map((screen) => [screen.id, { width: 1440, height: 900 }]),
          )}
          renderScreenContent={(screen, _metadata, _geometry, options) => {
            if (options?.onBootReady) {
              readyById.set(screen.id, options.onBootReady);
            }
            return (
              <iframe
                data-live-screen={screen.id}
                data-screen-iframe-id={screen.id}
              />
            );
          }}
          onPick={() => {}}
        />,
      );
    });

    const editor = container.querySelector<HTMLIFrameElement>(
      'iframe[data-live-screen="inline-0"]',
    );
    expect(editor?.contentWindow).toBeTruthy();
    const requests: string[] = [];
    vi.spyOn(editor!.contentWindow!, "postMessage").mockImplementation(
      (message: unknown) => {
        const data = message as { type?: string; correlationId?: string };
        if (data?.type !== "agent-native:collect-selectable-rects") return;
        requests.push(data.correlationId!);
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selectable-rects-result",
              correlationId: data.correlationId,
              payload: [
                {
                  tagName: "section",
                  sourceId: "inline-0-layer",
                  boundingRect: { x: 0, y: 0, width: 400, height: 400 },
                },
              ],
            },
            source: editor!.contentWindow,
          }),
        );
      },
    );
    const card = container.querySelector<HTMLElement>(
      '[data-frame-id="inline-0"] [data-screen-card]',
    );
    expect(card).not.toBeNull();

    const transform = container
      .querySelector<HTMLElement>("[data-multi-screen-canvas-world]")!
      .style.transform.match(
        /translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*scale\(([-\d.]+)\)/,
      )!;
    const [, panX, panY, scale] = transform.map(Number);
    await act(async () => {
      card!.dispatchEvent(
        new MouseEvent("dblclick", {
          bubbles: true,
          clientX: panX + (SURFACE_PADDING + 100) * scale,
          clientY: panY + (SURFACE_PADDING + 100) * scale,
        }),
      );
    });
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(requests).toEqual([]);

    await act(async () => readyById.get("inline-0")?.());
    await vi.waitFor(() => {
      expect(requests).toHaveLength(1);
      expect(onLayerMarqueeSelectionChange).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            screenId: "inline-0",
            info: expect.objectContaining({ sourceId: "inline-0-layer" }),
          }),
        ],
        expect.anything(),
      );
    });
  });

  it("mounts a zoomed-out large board's previews a few per frame without delaying the active editor", async () => {
    const screens = inlineScreens(LARGE_BOARD_SCREEN_COUNT);
    // The active editor's boot cover is not one of the progressive previews.
    const staticPreviewCount = () =>
      container.querySelectorAll(
        '[data-frame-id]:not([data-frame-id="inline-1"]) iframe[data-screen-static-preview]',
      ).length;
    const frames = new Map<number, FrameRequestCallback>();
    let nextFrameId = 0;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.set(++nextFrameId, callback);
      return nextFrameId;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
    const runFrame = () =>
      act(async () => {
        const pending = [...frames.values()];
        frames.clear();
        pending.forEach((callback) => callback(performance.now()));
      });

    await act(async () => {
      renderWithQueryClient(
        <MultiScreenCanvas
          screens={screens}
          zoom={10}
          activeId="inline-1"
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: Object.fromEntries(
              screens.map((screen, index) => [
                screen.id,
                { x: index * 1500, y: 0, width: 1440, height: 900 },
              ]),
            ),
          }}
          renderScreenContent={(screen) => <div data-live-screen={screen.id} />}
          onPick={() => {}}
        />,
      );
    });

    expect(liveScreenIds()).toEqual(["inline-1"]);
    expect(staticPreviewCount()).toBe(0);
    const counts: number[] = [];
    for (let frame = 0; frame < LARGE_BOARD_SCREEN_COUNT; frame += 1) {
      await runFrame();
      counts.push(staticPreviewCount());
    }
    const settled = counts[counts.length - 1];
    expect(settled).toBeGreaterThan(OVERVIEW_IFRAME_ADMISSIONS_PER_FRAME * 2);
    counts.forEach((count, frame) =>
      expect(count).toBe(
        Math.min(settled, (frame + 1) * OVERVIEW_IFRAME_ADMISSIONS_PER_FRAME),
      ),
    );
  });

  it("keeps demoted editors on zoom-out until their previews paint, except the warm ones", async () => {
    const screens = inlineScreens(LARGE_BOARD_SCREEN_COUNT);
    const frames = new Map<number, FrameRequestCallback>();
    let nextFrameId = 0;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.set(++nextFrameId, callback);
      return nextFrameId;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
    const runFrame = () =>
      act(async () => {
        const pending = [...frames.values()];
        frames.clear();
        pending.forEach((callback) => callback(performance.now()));
      });
    const readyById = new Map<string, () => void>();
    const mounts: string[] = [];
    const unmounts: string[] = [];
    const render = (zoom: number) => (
      <MultiScreenCanvas
        screens={screens}
        zoom={zoom}
        activeId="inline-0"
        creation={{ activeTool: "move" }}
        geometry={{
          geometryById: Object.fromEntries(
            screens.map((screen, index) => [
              screen.id,
              {
                x: (index % 6) * 320,
                y: Math.floor(index / 6) * 220,
                width: 300,
                height: 200,
              },
            ]),
          ),
        }}
        renderScreenContent={(screen, _metadata, _geometry, options) => {
          if (options?.onBootReady) {
            readyById.set(screen.id, options.onBootReady);
          }
          return (
            <TrackedEditor id={screen.id} mounts={mounts} unmounts={unmounts} />
          );
        }}
        onPick={() => {}}
      />
    );

    await act(async () => renderWithQueryClient(render(100)));
    for (let round = 0; round < LARGE_BOARD_SCREEN_COUNT; round += 1) {
      const pending = [...readyById.values()];
      readyById.clear();
      await runFrame();
      if (pending.length === 0) break;
      await act(async () => pending.forEach((ready) => ready()));
    }
    const editors = liveScreenIds();
    expect(editors.length).toBeGreaterThan(
      OVERVIEW_IFRAME_ADMISSIONS_PER_FRAME * 2,
    );

    await act(async () => renderWithQueryClient(render(50)));
    expect(liveScreenIds()).toEqual(editors);
    expect(unmounts).toEqual([]);

    const remaining: number[] = [];
    const handedOff = new Set<string>();
    while (frames.size > 0 && remaining.length < LARGE_BOARD_SCREEN_COUNT) {
      await runFrame();
      remaining.push(liveScreenIds().length);
      for (const id of editors) {
        const frame = container.querySelector(`[data-frame-id="${id}"]`);
        const preview = frame?.querySelector(
          "iframe[data-screen-static-preview]",
        );
        if (
          frame?.querySelector("[data-live-screen]") &&
          preview &&
          !preview.classList.contains("z-[1]")
        ) {
          handedOff.add(id!);
        }
      }
    }
    expect(handedOff.size).toBeGreaterThan(0);
    expect(liveScreenIds()).toEqual(["inline-0", "inline-1", "inline-2"]);
    expect(container.querySelector("[data-screen-placeholder]")).toBeNull();
    remaining.forEach((count, frame) =>
      expect(count).toBeGreaterThanOrEqual(
        editors.length - (frame + 1) * OVERVIEW_IFRAME_ADMISSIONS_PER_FRAME,
      ),
    );
  });

  it("pins a newly drawn preview while the camera is still moving", async () => {
    const screens = inlineScreens(LARGE_BOARD_SCREEN_COUNT);
    const targetScreen = screens.find((screen) => screen.id === "inline-1");
    assert.isDefined(targetScreen);
    const target = targetScreen.id;
    const incoming = screens.map((screen) =>
      screen.id === target
        ? { ...screen, content: "", sourceState: "unloaded" as const }
        : screen,
    );
    const source = { content: targetScreen.content, updatedAt: "1" };
    const loader = new SourceHydration(
      async () => source,
      vi.fn(),
      1,
      source.content.length,
    );
    const demand = vi.fn(
      (next: {
        pinned: readonly string[];
        preview: readonly string[];
        inView: readonly string[];
      }) => loader.setDemand(new Set(next.pinned), next.preview, next.inView),
    );
    const geometry = {
      geometryById: Object.fromEntries(
        screens.map((screen, index) => [
          screen.id,
          {
            x: (index % 6) * 320,
            y: Math.floor(index / 6) * 220,
            width: 300,
            height: 200,
          },
        ]),
      ),
    };
    const render = (ready: boolean) =>
      renderWithQueryClient(
        <MultiScreenCanvas
          screens={ready ? screens : incoming}
          zoom={10}
          activeId="inline-0"
          creation={{ activeTool: "move" }}
          geometry={geometry}
          renderScreenContent={(screen) => <div data-live-screen={screen.id} />}
          onSourceDemandChange={demand}
          onPick={() => {}}
        />,
      );
    await act(async () => render(false));
    await vi.waitFor(() => expect(demand).toHaveBeenCalled());
    expect(demand.mock.lastCall?.[0].pinned).not.toContain(target);
    const surface = container.querySelector(
      "[data-multi-screen-canvas-surface]",
    );
    if (!surface) throw new Error("Canvas did not mount");
    await act(async () => {
      surface.dispatchEvent(trustedPanWheel(2));
    });
    loader.prime("inline-0", source);
    const release = loader.lease(target);
    loader.prime(target, source);
    await act(async () => render(true));
    for (let frame = 0; frame < 4; frame++) {
      await act(async () => {
        surface.dispatchEvent(trustedPanWheel(2));
        await new Promise(requestAnimationFrame);
      });
    }
    expect(
      container.querySelector(
        '[data-frame-id="inline-1"] iframe[data-screen-static-preview]',
      ),
    ).not.toBeNull();
    release();
    expect(loader.get(target)).toMatchObject({
      status: "ready",
      content: source.content,
    });
    expect(demand.mock.lastCall?.[0].pinned).toContain(target);
  });

  it("holds a hover-promoted editor until the moving camera rests", async () => {
    const screens = inlineScreens(LARGE_BOARD_SCREEN_COUNT);

    await act(async () => {
      renderWithQueryClient(
        <MultiScreenCanvas
          screens={screens}
          zoom={10}
          activeId="inline-0"
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: Object.fromEntries(
              screens.map((screen, index) => [
                screen.id,
                { x: index * 1500, y: 0, width: 1440, height: 900 },
              ]),
            ),
          }}
          renderScreenContent={(screen) => <div data-live-screen={screen.id} />}
          onPick={() => {}}
        />,
      );
    });
    expect(liveScreenIds()).toEqual(["inline-0"]);

    const surface = container.querySelector<HTMLElement>('[tabindex="-1"]')!;
    const card = container.querySelector<HTMLElement>(
      '[data-frame-id="inline-1"] [data-screen-card]',
    )!;
    await act(async () => {
      card.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
    });
    const panStartedAt = performance.now();
    while (performance.now() - panStartedAt < 600) {
      await act(async () => {
        surface.dispatchEvent(trustedPanWheel(2));
        await new Promise((resolve) => setTimeout(resolve, 30));
      });
    }
    expect(
      container.querySelector<HTMLElement>("[data-multi-screen-canvas-world]")!
        .style.transform,
    ).not.toContain("translate(0px, 0px)");
    expect(liveScreenIds()).toEqual(["inline-0"]);

    await vi.waitFor(
      () => expect(liveScreenIds()).toEqual(["inline-0", "inline-1"]),
      { timeout: 1500 },
    );
  });

  it("mounts every preview of a small board in its first frame", async () => {
    const screens = inlineScreens(3);

    await act(async () => {
      renderWithQueryClient(
        <MultiScreenCanvas
          screens={screens}
          zoom={10}
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: Object.fromEntries(
              screens.map((screen, index) => [
                screen.id,
                { x: index * 1500, y: 0, width: 1440, height: 900 },
              ]),
            ),
          }}
          onPick={() => {}}
        />,
      );
    });

    expect(
      container.querySelectorAll("iframe[data-screen-static-preview]"),
    ).toHaveLength(3);
    expect(container.querySelector("[data-screen-placeholder]")).toBeNull();
  });

  it("enables level-of-detail on a dense 10-screen board so only the active screen boots live while visible screens preview and hydrate first", async () => {
    const geometryById = Object.fromEntries(
      Array.from({ length: 10 }, (_, index) => [
        `dense-${index}`,
        { x: index * 1500, y: 0, width: 1440, height: 900 },
      ]),
    );
    const unloadedScreens = Array.from({ length: 10 }, (_, index) => ({
      id: `dense-${index}`,
      filename: `dense-${index}.html`,
      content: "",
      contentBytes: 425_000,
      sourceState: "unloaded" as const,
    }));
    const onSourceDemandChange = vi.fn();

    await act(async () => {
      renderWithQueryClient(
        <MultiScreenCanvas
          screens={unloadedScreens}
          zoom={10}
          activeId="dense-0"
          onSourceDemandChange={onSourceDemandChange}
          creation={{ activeTool: "move" }}
          geometry={{ geometryById }}
          renderScreenContent={(screen) => <div data-live-screen={screen.id} />}
          onPick={() => {}}
        />,
      );
    });

    expect(liveScreenIds()).toEqual([]);
    expect(onSourceDemandChange).toHaveBeenCalled();
    const coldDemand = onSourceDemandChange.mock.calls[
      onSourceDemandChange.mock.calls.length - 1
    ]?.[0] as { pinned: string[]; preview: string[] } | undefined;
    expect(coldDemand?.pinned).toEqual(["dense-0"]);
    expect(coldDemand?.preview).not.toContain("dense-0");
    expect(coldDemand?.preview.length).toBeGreaterThan(0);

    const hydratedScreens = unloadedScreens.map((screen) => ({
      ...screen,
      content: "<!doctype html><html><body>dense</body></html>",
      sourceState: "ready" as const,
    }));
    await act(async () => {
      renderWithQueryClient(
        <MultiScreenCanvas
          screens={hydratedScreens}
          zoom={10}
          activeId="dense-0"
          onSourceDemandChange={onSourceDemandChange}
          creation={{ activeTool: "move" }}
          geometry={{ geometryById }}
          renderScreenContent={(screen) => <div data-live-screen={screen.id} />}
          onPick={() => {}}
        />,
      );
    });
    expect(liveScreenIds()).toEqual(["dense-0"]);
    expect(
      container.querySelectorAll("iframe[data-screen-static-preview]").length,
    ).toBeGreaterThanOrEqual(4);
  });
});

function trustedPanWheel(deltaX: number) {
  const event = new WheelEvent("wheel", {
    bubbles: true,
    cancelable: true,
    deltaX,
    deltaY: 0,
    deltaMode: 0,
    clientX: 400,
    clientY: 300,
  });
  Object.defineProperty(event, "isTrusted", { value: true });
  return event;
}

function inlineScreens(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `inline-${index}`,
    filename: `inline-${index}.html`,
    content: "<!doctype html><html><body>inline</body></html>",
  }));
}

function TrackedEditor({
  id,
  mounts,
  unmounts,
}: {
  id: string;
  mounts: string[];
  unmounts: string[];
}) {
  useEffect(() => {
    mounts.push(id);
    return () => {
      unmounts.push(id);
    };
  }, [id, mounts, unmounts]);
  return <div data-live-screen={id} />;
}
