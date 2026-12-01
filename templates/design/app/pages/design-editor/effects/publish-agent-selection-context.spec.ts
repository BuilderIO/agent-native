// @vitest-environment happy-dom
// oracle-change: Motion timeline removed from Design; its specs and assertions are deleted with the feature

import * as hubspotEmail from "@shared/hubspot-email";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ElementInfo } from "@/components/design/types";
import type { DesignFile } from "@/pages/design-editor/types";

import {
  DesignSelectionPublishError,
  flushPendingAgentSelectionContext,
  runPublishAgentSelectionContext,
  summarizeAgentSelectionScreens,
  type ScreenFrameTypeCache,
} from "./publish-agent-selection-context";

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getBrowserTabId: vi.fn(() => "tab-123"),
  setClientAppState: vi.fn(() => Promise.resolve()),
}));

import { setClientAppState } from "@agent-native/core/client/hooks";
import { assertNoInlineImageBytes } from "@agent-native/core/testing";

type Args = Parameters<typeof runPublishAgentSelectionContext>[0];
// A debounce or retry timer left pending writes into a later test's mock.
const selectionFixtures = new Set<Args>();

function disposeSelectionFixture(args: Args) {
  args.persistedSelectionStateRef.current = null;
  args.persistedSelectionContextRef.current = null;
  args.pendingPersistedSelectionWriteRef.current = null;
  if (args.persistedSelectionWriteTimerRef.current !== null) {
    window.clearTimeout(args.persistedSelectionWriteTimerRef.current);
    args.persistedSelectionWriteTimerRef.current = null;
  }
}

afterEach(() => {
  for (const args of selectionFixtures) disposeSelectionFixture(args);
  selectionFixtures.clear();
});

function argsFor({
  files = [],
  ...overrides
}: Partial<Args> & { files?: DesignFile[] } = {}): Args {
  const args: Args = {
    activeBreakpointWidthState: undefined,
    activeFile: {
      id: "screen-1",
      filename: "index.html",
      content: "<!doctype html><html><body>Welcome</body></html>",
    } as Args["activeFile"],
    activeLeftPanel: null,
    commentsPanelShown: false,
    activeTool: "move" as Args["activeTool"],
    design: null,
    designDataJson: {},
    layoutGrids: {},
    designSelectionOwnerIdRef: { current: "owner-1" },
    hoveredElement: null,
    id: "design-1",
    interactDevice: { name: 'MacBook Air 13"', width: 1440, height: 900 },
    interactFormat: "fixed",
    interactTheme: "light",
    isSignedIn: true,
    selectionPublishFailedLabel:
      "The agent may not see your latest selection. Select it again.",
    mode: "edit" as Args["mode"],
    pendingPersistedSelectionWriteRef: { current: null },
    persistedSelectionContextRef: { current: null },
    persistedSelectionStateRef: { current: null },
    persistedSelectionWriteTimerRef: { current: null },
    responsiveEditScope: "base" as Args["responsiveEditScope"],
    reviewThreadId: null,
    screens: summarizeAgentSelectionScreens(files, {}, new Map()),
    selectedElement: null,
    selectedScreenIds: [],
    selectedStateId: null,
    viewMode: "overview" as Args["viewMode"],
    zoom: 100,
    ...overrides,
  };
  selectionFixtures.add(args);
  return args;
}

function publishedSelection(): Record<string, unknown> {
  return (window as unknown as { __designSelection: Record<string, unknown> })
    .__designSelection;
}

describe("runPublishAgentSelectionContext Interact state", () => {
  beforeEach(() => {
    delete (window as unknown as { __designSelection?: unknown })
      .__designSelection;
  });

  // oracle-change: Interact gained a Responsive | Fixed format, published beside the device so the agent knows whether the preview is the device's exact size
  it("publishes the device, format and theme the user chose while previewing", () => {
    runPublishAgentSelectionContext(
      argsFor({
        mode: "interact" as Args["mode"],
        interactDevice: { name: "iPhone 17", width: 402, height: 874 },
        interactFormat: "responsive",
        interactTheme: "dark",
      }),
    );
    expect(publishedSelection().interact).toEqual({
      device: { name: "iPhone 17", width: 402, height: 874 },
      format: "responsive",
      theme: "dark",
    });
  });

  it("publishes System as System, so the agent sees the choice and not a resolved guess", () => {
    runPublishAgentSelectionContext(
      argsFor({
        mode: "interact" as Args["mode"],
        interactTheme: "system",
      }),
    );
    expect(publishedSelection().interact).toMatchObject({ theme: "system" });
  });

  it("publishes null outside Interact so a stale default is not read as a choice", () => {
    runPublishAgentSelectionContext(argsFor({ mode: "edit" as Args["mode"] }));
    expect(publishedSelection().interact).toBeNull();
  });

  it("publishes the comments panel only while it is shown", () => {
    runPublishAgentSelectionContext(argsFor({ commentsPanelShown: true }));
    expect(publishedSelection().rightPanel).toBe("comments");
    runPublishAgentSelectionContext(argsFor({ commentsPanelShown: false }));
    expect(publishedSelection().rightPanel).toBe("inspector");
  });

  it("publishes a Custom device with the screen's own size", () => {
    runPublishAgentSelectionContext(
      argsFor({
        mode: "interact" as Args["mode"],
        interactDevice: { name: "Custom", width: 1000, height: 700 },
      }),
    );
    expect(publishedSelection().interact).toMatchObject({
      device: { name: "Custom", width: 1000, height: 700 },
    });
  });
});

describe("runPublishAgentSelectionContext layout grid", () => {
  beforeEach(() => {
    delete (window as unknown as { __designSelection?: unknown })
      .__designSelection;
  });

  it("publishes the active screen's grid so the agent places on the same multiples", () => {
    runPublishAgentSelectionContext(
      argsFor({
        layoutGrids: {
          "screen-1": { kind: "uniform", size: 8, visible: true },
        },
      }),
    );
    expect(publishedSelection().layoutGrid).toEqual({
      kind: "uniform",
      size: 8,
      visible: true,
    });
  });

  it("publishes null for a screen with no grid, not a default 8px one", () => {
    runPublishAgentSelectionContext(argsFor());
    expect(publishedSelection().layoutGrid).toBeNull();
  });

  it("publishes with no active file at all — the editor mounts before one exists", () => {
    expect(() =>
      runPublishAgentSelectionContext(argsFor({ activeFile: undefined })),
    ).not.toThrow();
    expect(publishedSelection().layoutGrid).toBeNull();
    expect(publishedSelection().activeFileId).toBeNull();
  });

  it("tells the agent which tool is active and which mode it is in", () => {
    runPublishAgentSelectionContext(
      argsFor({ activeTool: "comment", mode: "comment" }),
    );
    expect(publishedSelection()).toMatchObject({
      activeTool: "comment",
      mode: "comment",
    });
  });
});

describe("runPublishAgentSelectionContext inspector", () => {
  it("publishes no inspector tab: the inspector has none", () => {
    runPublishAgentSelectionContext(argsFor());
    expect(publishedSelection()).not.toHaveProperty("inspectorTab");
  });
});

describe("runPublishAgentSelectionContext frame classification", () => {
  afterEach(() => vi.restoreAllMocks());

  it("reuses unchanged screen classifications while reflecting edits and replacement files", () => {
    const classify = vi.spyOn(hubspotEmail, "isHubSpotEmailHtml");
    const cache: ScreenFrameTypeCache = new Map();
    const first = argsFor().activeFile!;
    const second = { ...first, id: "screen-2", filename: "second.html" };

    const screens = summarizeAgentSelectionScreens([first, second], {}, cache);
    expect(classify).toHaveBeenCalledTimes(2);

    const rebuilt = summarizeAgentSelectionScreens(
      [{ ...first }, { ...second }],
      {},
      cache,
    );
    expect(rebuilt).toEqual(screens);
    expect(classify).toHaveBeenCalledTimes(2);

    const email = { ...second, content: hubspotEmail.createHubSpotEmailHtml() };
    const edited = summarizeAgentSelectionScreens([first, email], {}, cache);
    runPublishAgentSelectionContext(
      argsFor({ activeFile: email, screens: edited }),
    );
    expect(publishedSelection().activeFrameType).toBe("hubspot-email");
    expect(publishedSelection().screens).toEqual([
      expect.objectContaining({ id: "screen-1", frameType: null }),
      expect.objectContaining({ id: "screen-2", frameType: "hubspot-email" }),
    ]);
    expect(classify).toHaveBeenCalledTimes(3);

    const replacement = { ...email, content: first.content };
    const replaced = summarizeAgentSelectionScreens(
      [first, replacement],
      {},
      cache,
    );
    expect(replaced[1]?.frameType).toBeNull();
    expect(classify).toHaveBeenCalledTimes(4);

    summarizeAgentSelectionScreens([first], {}, cache);
    expect([...cache.keys()]).toEqual(["screen-1"]);
  });

  it("takes stored frame types from screen metadata without reading source", () => {
    const classify = vi.spyOn(hubspotEmail, "isHubSpotEmailHtml");
    const content = vi.fn(() => hubspotEmail.createHubSpotEmailHtml());
    const screen = (id: string) =>
      Object.defineProperty(
        { id, filename: `${id}.html`, fileType: "html" },
        "content",
        { get: content },
      ) as DesignFile;
    const designData = {
      screenMetadata: {
        email: { width: 600, frameType: "hubspot-email" },
        web: { frameType: "web" },
      },
    };

    const screens = summarizeAgentSelectionScreens(
      [screen("email"), screen("web")],
      designData,
      new Map(),
    );

    expect(screens).toEqual([
      expect.objectContaining({ id: "email", frameType: "hubspot-email" }),
      expect.objectContaining({ id: "web", frameType: null }),
    ]);
    expect(classify).not.toHaveBeenCalled();
    expect(content).not.toHaveBeenCalled();
  });

  it("publishes a zoom change without reading any screen source", () => {
    const classify = vi.spyOn(hubspotEmail, "isHubSpotEmailHtml");
    const file = argsFor().activeFile!;
    const screens = summarizeAgentSelectionScreens([file], {}, new Map());
    classify.mockClear();
    const content = vi.fn(() => file.content);
    const guarded = Object.defineProperty({ ...file }, "content", {
      get: content,
    });
    const args = argsFor({ activeFile: guarded, screens });

    runPublishAgentSelectionContext(args);
    runPublishAgentSelectionContext({ ...args, zoom: 60 });

    expect(publishedSelection()).toMatchObject({
      zoom: 60,
      activeFrameType: null,
      screens: [expect.objectContaining({ id: "screen-1", frameType: null })],
    });
    expect(classify).not.toHaveBeenCalled();
    expect(content).not.toHaveBeenCalled();
  });
});

function deepScreenElement(): ElementInfo {
  const dataUrl = `data:image/png;base64,${"A".repeat(200_000)}`;
  return {
    tagName: "section",
    sourceId: "node-root",
    selector: '[data-agent-native-node-id="node-root"]',
    classes: [
      ...Array.from({ length: 500 }, (_, index) => `class-${index}`),
      `bg-[url('${dataUrl}')]`,
    ],
    computedStyles: {
      color: "rgb(0, 0, 0)",
      fontFamily: "Inter, sans-serif",
      backgroundImage: `url("${dataUrl}")`,
    },
    portableStyleSnapshot: {
      version: 1,
      rootSourceId: "node-root",
      nodes: Array.from({ length: 5_000 }, (_, index) => ({
        sourceId: `node-${index}`,
        path: [index],
        styles: { color: "rgb(1, 2, 3)", "--token": "x".repeat(400) },
      })),
    },
    imageSource: dataUrl,
    textContent: "t".repeat(50_000),
    htmlContent: "<div></div>".repeat(400),
    boundingRect: { x: 0, y: 0, width: 1440, height: 9000 },
    isFlexChild: false,
    isFlexContainer: true,
  };
}

function writtenSelection(): Record<string, unknown> {
  const calls = vi.mocked(setClientAppState).mock.calls;
  expect(calls.length).toBeGreaterThan(0);
  return calls[calls.length - 1]![1] as Record<string, unknown>;
}

describe("runPublishAgentSelectionContext application state write", () => {
  beforeEach(() => {
    vi.mocked(setClientAppState).mockClear();
    vi.mocked(setClientAppState).mockImplementation(() =>
      Promise.resolve(null),
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it("writes the selected element's ids and a bounded summary, never its style snapshot", () => {
    const files = Array.from({ length: 48 }, (_, index) => ({
      id: `screen-${index}`,
      filename: `nested-${index}.html`,
      fileType: "html",
      content: "<!doctype html><html><body>Nested screen</body></html>",
    })) as DesignFile[];
    runPublishAgentSelectionContext(
      argsFor({ files, selectedElement: deepScreenElement() }),
    );

    const value = writtenSelection();
    const selected = value.selectedElement as Record<string, unknown>;
    expect(selected).toMatchObject({
      tagName: "section",
      sourceId: "node-root",
      selector: '[data-agent-native-node-id="node-root"]',
      classCount: 501,
      textContentTruncated: true,
      computedStyles: {
        color: "rgb(0, 0, 0)",
        fontFamily: "Inter, sans-serif",
      },
    });
    expect(selected).not.toHaveProperty("portableStyleSnapshot");
    expect(JSON.stringify(selected).length).toBeLessThan(4_000);
    expect(JSON.stringify(value)).not.toContain("data:image");
    expect(JSON.stringify(value).length).toBeLessThan(16_000);
  });

  it("tells the agent which effect layers sit behind the selected wrapper", () => {
    const canvas = {
      sourceId: "hero-canvas",
      selector: '[data-agent-native-node-id="hero-canvas"]',
      tagName: "canvas",
      kind: "webgl" as const,
      relation: "behind" as const,
      coverage: 1,
      animated: true,
      webgl: true,
    };
    runPublishAgentSelectionContext(
      argsFor({
        selectedElement: {
          ...deepScreenElement(),
          tagName: "div",
          sourceId: "hero",
          effectCandidates: [canvas],
        },
      }),
    );

    const selected = writtenSelection().selectedElement as Record<
      string,
      unknown
    >;
    expect(selected.effectCandidates).toEqual([canvas]);
  });

  it("marks both persisted selection keys as this browser tab while retaining immediate context", () => {
    const args = argsFor();
    runPublishAgentSelectionContext(args);

    expect(publishedSelection().designId).toBe("design-1");
    expect(vi.mocked(setClientAppState).mock.calls).toHaveLength(2);
    expect(
      vi
        .mocked(setClientAppState)
        .mock.calls.map(([key, , options]) => [key, options?.requestSource]),
    ).toEqual([
      ["design-selection:tab-123", "tab-123"],
      ["design-selection", "tab-123"],
    ]);
    expect(args.persistedSelectionStateRef.current).not.toBeNull();
  });

  it("publishes the open review thread, and null when none is open", () => {
    runPublishAgentSelectionContext(argsFor({ reviewThreadId: "thread-9" }));
    expect(publishedSelection().reviewThreadId).toBe("thread-9");
    expect(writtenSelection().reviewThreadId).toBe("thread-9");

    runPublishAgentSelectionContext(argsFor());
    expect(publishedSelection().reviewThreadId).toBeNull();
    expect(writtenSelection().reviewThreadId).toBeNull();
  });

  it("writes again right away when the open thread changes, not on the zoom debounce", () => {
    const args = argsFor({ reviewThreadId: null });
    runPublishAgentSelectionContext(args);
    const afterFirst = vi.mocked(setClientAppState).mock.calls.length;

    runPublishAgentSelectionContext({ ...args, reviewThreadId: "thread-9" });
    expect(vi.mocked(setClientAppState).mock.calls.length).toBe(afterFirst * 2);
    expect(writtenSelection().reviewThreadId).toBe("thread-9");
  });

  it("sends a bounded selection as keepalive so a write just before navigating away lands", () => {
    runPublishAgentSelectionContext(
      argsFor({ selectedElement: deepScreenElement() }),
    );

    const calls = vi.mocked(setClientAppState).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) expect(call[2]?.keepalive).toBe(true);
  });

  it("drops keepalive when the writes would exceed the browser's 64 KB keepalive budget", () => {
    const files = Array.from({ length: 600 }, (_, index) => ({
      id: `screen-${index}`,
      filename: `${"long-screen-name-".repeat(4)}${index}.html`,
      fileType: "html",
      content: "<!doctype html><html><body>Screen</body></html>",
    })) as DesignFile[];
    runPublishAgentSelectionContext(argsFor({ files }));

    const calls = vi.mocked(setClientAppState).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) expect(call[2]?.keepalive).toBe(false);
  });

  it("reports a rejected write as a typed error and retries the same selection next time", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const cause = new TypeError("Failed to fetch");
    vi.mocked(setClientAppState).mockImplementation(() =>
      Promise.reject(cause),
    );
    const args = argsFor({ selectedElement: deepScreenElement() });

    runPublishAgentSelectionContext(args);
    const firstWriteCount = vi.mocked(setClientAppState).mock.calls.length;
    await vi.waitFor(() => {
      expect(consoleError).toHaveBeenCalledTimes(firstWriteCount);
      expect(args.persistedSelectionWriteTimerRef.current).not.toBeNull();
    });

    const reported = consoleError.mock.calls.map((call) => call[0]);
    for (const error of reported) {
      expect(error).toBeInstanceOf(DesignSelectionPublishError);
      expect(error).toMatchObject({
        name: "DesignSelectionPublishError",
        cause,
      });
    }
    expect(
      reported.map((error) => (error as DesignSelectionPublishError).key),
    ).toEqual(vi.mocked(setClientAppState).mock.calls.map((call) => call[0]));
    expect(args.persistedSelectionStateRef.current).toBeNull();

    vi.mocked(setClientAppState).mockImplementation(() =>
      Promise.resolve(null),
    );
    runPublishAgentSelectionContext(args);
    expect(vi.mocked(setClientAppState).mock.calls.length).toBe(
      firstWriteCount * 2,
    );
    expect(args.persistedSelectionWriteTimerRef.current).toBeNull();
  });

  it("does not schedule a retry when a write rejects after fixture disposal", async () => {
    vi.useFakeTimers();
    try {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const deferred: { reject?: (error: Error) => void } = {};
      const pending = new Promise<never>((_, reject) => {
        deferred.reject = reject;
      });
      vi.mocked(setClientAppState).mockReturnValue(pending);
      const args = argsFor({ selectedElement: deepScreenElement() });
      runPublishAgentSelectionContext(args);
      disposeSelectionFixture(args);
      if (!deferred.reject) throw new Error("Promise was not initialized");
      deferred.reject(new Error("offline"));
      await vi.advanceTimersByTimeAsync(0);
      expect(args.persistedSelectionWriteTimerRef.current).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("retries a failed write after 1, 2 and 4 seconds, then stops", async () => {
    vi.useFakeTimers();
    try {
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.mocked(setClientAppState).mockImplementation(() =>
        Promise.reject(new TypeError("Failed to fetch")),
      );
      const args = argsFor({ selectedElement: deepScreenElement() });
      runPublishAgentSelectionContext(args);
      const writesPerAttempt = vi.mocked(setClientAppState).mock.calls.length;
      const attempts = () =>
        vi.mocked(setClientAppState).mock.calls.length / writesPerAttempt;

      await vi.advanceTimersByTimeAsync(999);
      expect(attempts()).toBe(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(attempts()).toBe(2);
      await vi.advanceTimersByTimeAsync(2_000);
      expect(attempts()).toBe(3);
      await vi.advanceTimersByTimeAsync(4_000);
      expect(attempts()).toBe(4);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(attempts()).toBe(4);
      expect(args.persistedSelectionWriteTimerRef.current).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("cancels the pending retry when the selection changes", async () => {
    vi.useFakeTimers();
    try {
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.mocked(setClientAppState).mockImplementation(() =>
        Promise.reject(new TypeError("Failed to fetch")),
      );
      const args = argsFor({ selectedElement: deepScreenElement() });
      runPublishAgentSelectionContext(args);
      await vi.advanceTimersByTimeAsync(0);
      expect(args.persistedSelectionWriteTimerRef.current).not.toBeNull();

      vi.mocked(setClientAppState).mockClear();
      vi.mocked(setClientAppState).mockImplementation(() =>
        Promise.resolve(null),
      );
      runPublishAgentSelectionContext({ ...args, selectedElement: null });
      const writesForNewSelection =
        vi.mocked(setClientAppState).mock.calls.length;
      await vi.advanceTimersByTimeAsync(10_000);

      const calls = vi.mocked(setClientAppState).mock.calls;
      expect(calls.length).toBe(writesForNewSelection);
      for (const call of calls) {
        expect((call[1] as { selectedElement: unknown }).selectedElement).toBe(
          null,
        );
      }
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("runPublishAgentSelectionContext published image data", () => {
  beforeEach(() => {
    vi.mocked(setClientAppState).mockClear();
    delete (window as unknown as { __designSelection?: unknown })
      .__designSelection;
  });

  it("sanitizes only persisted tab and global selection values", () => {
    const inlineImage = "data:image/gif;base64,R0lGODlhAQABAIAA";
    const inlineSvg =
      "DATA:image/svg+xml;charset=utf-8,%3Csvg%20aria-label%3D%22caf%C3%A9%22%3E";
    const selectedElement = {
      tagName: "img",
      id: "hero-image",
      classes: [],
      sourceId: "node-source-7",
      selector: "#hero-image",
      path: [0, 2, 1],
      sourceLayerIdentity: { screenId: "screen-1", nodeId: "node-source-7" },
      imageSource: inlineImage,
      htmlContent: `<img src="${inlineImage}">`,
      computedStyles: {
        backgroundImage: `url('${inlineSvg}')`,
        objectFit: "cover",
      },
      referenceUrl: "https://cdn.example.test/hero.png",
    } as unknown as Args["selectedElement"];

    runPublishAgentSelectionContext(argsFor({ selectedElement }));

    expect(publishedSelection().selectedElement).toBe(selectedElement);
    expect(selectedElement?.imageSource).toBe(inlineImage);
    expect(setClientAppState).toHaveBeenCalledTimes(2);

    const writes = vi.mocked(setClientAppState).mock.calls;
    expect(writes.map(([key]) => key)).toEqual([
      "design-selection:tab-123",
      "design-selection",
    ]);
    const [tabValue, globalValue] = writes.map(([, value]) => value as any);
    expect(tabValue).toEqual(globalValue);
    expect(tabValue.selectedElement).toMatchObject({
      id: "hero-image",
      sourceId: "node-source-7",
      selector: "#hero-image",
      sourceLayerIdentity: { screenId: "screen-1", nodeId: "node-source-7" },
      imageSource: "[inline image/gif data omitted]",
      computedStyles: {
        backgroundImage: "url('[inline image/svg+xml data omitted]')",
        objectFit: "cover",
      },
    });
    expect(JSON.stringify(tabValue)).not.toMatch(/data:image|base64,/i);
    expect(() => assertNoInlineImageBytes(tabValue)).not.toThrow();
  });
});

describe("runPublishAgentSelectionContext geometry coalescing", () => {
  beforeEach(() => {
    vi.mocked(setClientAppState).mockClear();
  });

  function elementWithGeometry(
    sourceId: string,
    rect: { x: number; y: number; width: number; height: number },
  ): ElementInfo {
    return {
      tagName: "div",
      id: sourceId,
      classes: ["box"],
      sourceId,
      selector: `#${sourceId}`,
      path: [0],
      boundingRect: rect,
      computedStyles: {
        width: `${rect.width}px`,
        height: `${rect.height}px`,
      },
    } as unknown as ElementInfo;
  }

  it("coalesces rapid boundingRect and computedStyles edits on the same element", async () => {
    vi.useFakeTimers();
    try {
      const shared = argsFor({
        selectedElement: elementWithGeometry("box-1", {
          x: 10,
          y: 20,
          width: 100,
          height: 50,
        }),
      });
      runPublishAgentSelectionContext(shared);
      expect(setClientAppState).toHaveBeenCalledTimes(2);
      vi.mocked(setClientAppState).mockClear();

      for (const rect of [
        { x: 10, y: 20, width: 240, height: 50 },
        { x: 10, y: 20, width: 240, height: 120 },
        { x: 80, y: 20, width: 240, height: 120 },
        { x: 80, y: 95, width: 240, height: 120 },
      ]) {
        runPublishAgentSelectionContext({
          ...shared,
          selectedElement: elementWithGeometry("box-1", rect),
        });
      }
      expect(setClientAppState).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(200);
      expect(setClientAppState).toHaveBeenCalledTimes(2);
      const published = vi.mocked(setClientAppState).mock.calls[0]?.[1] as
        | {
            selectedElement: {
              boundingRect: unknown;
              computedStyles: unknown;
            };
          }
        | undefined;
      expect(published?.selectedElement.boundingRect).toEqual({
        x: 80,
        y: 95,
        width: 240,
        height: 120,
      });
      expect(published?.selectedElement.computedStyles).toEqual({
        width: "240px",
        height: "120px",
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("flushes a pending debounced geometry write immediately before an agent turn and publishes element switches immediately", async () => {
    vi.useFakeTimers();
    try {
      const shared = argsFor({
        selectedElement: elementWithGeometry("box-1", {
          x: 0,
          y: 0,
          width: 100,
          height: 100,
        }),
      });
      runPublishAgentSelectionContext(shared);
      vi.mocked(setClientAppState).mockClear();

      runPublishAgentSelectionContext({
        ...shared,
        selectedElement: elementWithGeometry("box-1", {
          x: 42,
          y: 64,
          width: 300,
          height: 180,
        }),
      });
      expect(setClientAppState).not.toHaveBeenCalled();

      await flushPendingAgentSelectionContext({
        pendingPersistedSelectionWriteRef:
          shared.pendingPersistedSelectionWriteRef,
        persistedSelectionStateRef: shared.persistedSelectionStateRef,
        persistedSelectionContextRef: shared.persistedSelectionContextRef,
        persistedSelectionWriteTimerRef: shared.persistedSelectionWriteTimerRef,
        selectionPublishFailedLabel: shared.selectionPublishFailedLabel,
      });
      expect(setClientAppState).toHaveBeenCalledTimes(2);
      const flushed = vi.mocked(setClientAppState).mock.calls[0]?.[1] as
        | { selectedElement: { boundingRect: unknown } }
        | undefined;
      expect(flushed?.selectedElement.boundingRect).toEqual({
        x: 42,
        y: 64,
        width: 300,
        height: 180,
      });

      vi.mocked(setClientAppState).mockClear();
      runPublishAgentSelectionContext({
        ...shared,
        selectedElement: elementWithGeometry("box-2", {
          x: 0,
          y: 0,
          width: 50,
          height: 50,
        }),
      });
      expect(setClientAppState).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("runPublishAgentSelectionContext inspector drag write budget", () => {
  const dragElement = (width: number): ElementInfo =>
    ({
      tagName: "div",
      sourceId: "node-1",
      selector: '[data-agent-native-node-id="node-1"]',
      classes: [`w-[${width}px]`],
      computedStyles: { width: `${width}px` },
      boundingRect: { x: 0, y: 0, width, height: 10 },
      isFlexChild: false,
      isFlexContainer: false,
    }) as ElementInfo;

  afterEach(() => vi.useRealTimers());

  it("collapses a 60-tick class-writing drag into one trailing write", () => {
    vi.useFakeTimers();
    vi.mocked(setClientAppState).mockClear();
    const base = argsFor({ selectedElement: dragElement(0) });
    runPublishAgentSelectionContext(base);
    vi.advanceTimersByTime(1_000);
    const baseline = vi.mocked(setClientAppState).mock.calls.length;
    for (let width = 1; width <= 60; width++) {
      runPublishAgentSelectionContext({
        ...base,
        selectedElement: dragElement(width),
      });
      vi.advanceTimersByTime(16);
    }
    vi.advanceTimersByTime(1_000);
    const writes = vi.mocked(setClientAppState).mock.calls.length - baseline;
    expect(writes).toBeLessThanOrEqual(2);
    const last = writtenSelection().selectedElement as { classes: string[] };
    expect(last.classes).toEqual(["w-[60px]"]);
  });
});
