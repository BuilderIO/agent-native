// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

import { sizeNeedsMeasurement } from "../edit-panel/element-classification";
import {
  designPreviewWindowsForScreen,
  measureSelection,
  requestSelectionMeasurement,
} from "./measure-selection";

describe("sizeNeedsMeasurement", () => {
  it.each([
    "fit-content",
    "auto",
    "max-content",
    "min-content",
    "100%",
    ".5rem",
  ])("flags %s as unresolvable by the host", (value) => {
    expect(sizeNeedsMeasurement({ width: value })).toBe(true);
  });

  it.each(["180px", "12.5px", "0px", "0"])(
    "trusts the px size %s as-is",
    (value) => {
      expect(sizeNeedsMeasurement({ width: value })).toBe(false);
    },
  );

  it("checks height as well as width", () => {
    expect(sizeNeedsMeasurement({ height: "fit-content" })).toBe(true);
  });

  it("ignores properties that are not a size", () => {
    expect(sizeNeedsMeasurement({ flexBasis: "auto", color: "red" })).toBe(
      false,
    );
  });
});

describe("requestSelectionMeasurement", () => {
  const rect = { x: 0, y: 0, width: 101, height: 20 };

  function frame(
    payload: unknown,
    screenId = "screen-1",
    ready = true,
  ): Window {
    const target = {
      postMessage: (message: { correlationId: string }) => {
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selection-measured",
              correlationId: message.correlationId,
              screenId,
              ready,
              payload,
            },
            source: target,
          }),
        );
      },
    } as unknown as Window;
    return target;
  }

  it("resolves with the measurement from the frame that has the element", async () => {
    const measured = await requestSelectionMeasurement({
      targetWindows: () => [
        frame(null),
        frame({ tagName: "div", boundingRect: rect }),
      ],
      screenId: "screen-1",
      selector: '[data-agent-native-node-id="a"]',
    });
    expect(measured?.boundingRect.width).toBe(101);
  });

  it("keeps waiting past a frame that does not have the element", async () => {
    const measured = await requestSelectionMeasurement({
      targetWindows: () => [frame(null), frame(null)],
      screenId: "screen-1",
      attempts: 1,
      timeoutMs: 30,
    });
    expect(measured).toBeNull();
  });

  it("settles immediately on a definitive not-found without retrying", async () => {
    const post = vi.fn();
    const target = {
      postMessage: (message: { correlationId: string }) => {
        post();
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selection-measured",
              correlationId: message.correlationId,
              screenId: "screen-1",
              ready: true,
              payload: null,
            },
            source: target,
          }),
        );
      },
    } as unknown as Window;
    const result = await measureSelection({
      targetWindows: () => [target],
      screenId: "screen-1",
      selector: "#gone",
      attempts: 3,
      timeoutMs: 1000,
      retryDelayMs: 1000,
    });
    expect(result).toEqual({ status: "not-found" });
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("reports a silent frame as a timeout, not not-found", async () => {
    const silent = { postMessage: vi.fn() } as unknown as Window;
    const result = await measureSelection({
      targetWindows: () => [silent],
      screenId: "screen-1",
      selector: "#silent",
      attempts: 1,
      timeoutMs: 20,
    });
    expect(result).toEqual({ status: "timeout" });
  });

  it("shares one in-flight request per screen and selector when asked", async () => {
    const post = vi.fn();
    const target = { postMessage: post } as unknown as Window;
    const args = {
      targetWindows: () => [target],
      screenId: "screen-1",
      selector: "#same",
      attempts: 1,
      timeoutMs: 20,
      share: true,
    };
    await Promise.all([measureSelection(args), measureSelection(args)]);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("sends a fresh request when the caller does not share", async () => {
    const post = vi.fn();
    const target = { postMessage: post } as unknown as Window;
    const args = {
      targetWindows: () => [target],
      screenId: "screen-1",
      selector: "#after-edit",
      attempts: 1,
      timeoutMs: 20,
    };
    await Promise.all([
      measureSelection({ ...args, share: true }),
      measureSelection(args),
    ]);
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("does not share an in-flight request across different windows", async () => {
    const postA = vi.fn();
    const postB = vi.fn();
    const base = {
      screenId: "screen-1",
      selector: "#same",
      attempts: 1,
      share: true,
    };
    await Promise.all([
      measureSelection({
        ...base,
        targetWindows: () => [{ postMessage: postA } as unknown as Window],
        timeoutMs: 20,
      }),
      measureSelection({
        ...base,
        targetWindows: () => [{ postMessage: postB } as unknown as Window],
        timeoutMs: 20,
      }),
    ]);
    expect(postA).toHaveBeenCalledTimes(1);
    expect(postB).toHaveBeenCalledTimes(1);
  });

  it("does not let a late caller join a request that is retrying", async () => {
    const post = vi.fn();
    const target = { postMessage: post } as unknown as Window;
    const args = {
      targetWindows: () => [target],
      screenId: "screen-1",
      selector: "#retrying",
      attempts: 2,
      timeoutMs: 10,
      retryDelayMs: 60,
      share: true,
    };
    const first = measureSelection(args);
    // fixed-sleep-ok: lands between the first attempt's 10ms timeout and its 60ms retry
    await new Promise((resolve) => setTimeout(resolve, 30));
    const second = measureSelection({ ...args, attempts: 1 });
    await Promise.all([first, second]);
    expect(post).toHaveBeenCalledTimes(3);
  });

  it("counts a window listed twice once when waiting for every frame", async () => {
    const target = frame(null);
    const result = await measureSelection({
      targetWindows: () => [target, target],
      screenId: "screen-1",
      selector: "#dup",
      attempts: 1,
      timeoutMs: 1000,
    });
    expect(result).toEqual({ status: "not-found" });
  });

  it("retries a frame that answers before its document is ready", async () => {
    let ready = false;
    const post = vi.fn();
    const target = {
      postMessage: (message: { correlationId: string }) => {
        post();
        const wasReady = ready;
        ready = true;
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selection-measured",
              correlationId: message.correlationId,
              screenId: "screen-1",
              ready: wasReady,
              payload: wasReady ? { tagName: "div", boundingRect: rect } : null,
            },
            source: target,
          }),
        );
      },
    } as unknown as Window;
    const result = await measureSelection({
      targetWindows: () => [target],
      screenId: "screen-1",
      selector: "#hydrating",
      attempts: 3,
      timeoutMs: 100,
      retryDelayMs: 5,
    });
    expect(result.status).toBe("measured");
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("reports not-ready, distinct from not-found, when the frame never loads", async () => {
    const result = await measureSelection({
      targetWindows: () => [frame(null, "screen-1", false)],
      screenId: "screen-1",
      selector: "#never",
      attempts: 2,
      timeoutMs: 100,
      retryDelayMs: 5,
    });
    expect(result).toEqual({ status: "not-ready" });
  });

  it("ignores a reply from a window that was never asked", async () => {
    const asked = frame(null);
    const promise = requestSelectionMeasurement({
      targetWindows: () => [asked],
      screenId: "screen-1",
      attempts: 1,
      timeoutMs: 40,
    });
    window.dispatchEvent(
      new MessageEvent("message", {
        data: {
          type: "agent-native:selection-measured",
          correlationId: "measure-anything",
          screenId: "screen-1",
          payload: { tagName: "div", boundingRect: rect },
        },
        source: {} as Window,
      }),
    );
    expect(await promise).toBeNull();
  });

  it("does not post when there is no live preview frame", async () => {
    const post = vi.fn();
    expect(
      await requestSelectionMeasurement({
        targetWindows: () => [null, undefined],
        screenId: "screen-1",
      }),
    ).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it("ignores a positive match from a different screen", async () => {
    const measured = await requestSelectionMeasurement({
      targetWindows: () => [
        frame({ tagName: "div", boundingRect: rect }, "screen-mobile"),
      ],
      screenId: "screen-desktop",
      attempts: 1,
      timeoutMs: 40,
    });
    expect(measured).toBeNull();
  });

  it("retries so a frame whose bridge installs late still answers", async () => {
    let installed = false;
    const target = {
      postMessage: (message: { correlationId: string }) => {
        if (!installed) return;
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selection-measured",
              correlationId: message.correlationId,
              screenId: "screen-1",
              payload: { tagName: "div", boundingRect: rect },
            },
            source: target,
          }),
        );
      },
    } as unknown as Window;
    window.setTimeout(() => {
      installed = true;
    }, 60);

    const measured = await requestSelectionMeasurement({
      targetWindows: () => [target],
      screenId: "screen-1",
      attempts: 3,
      timeoutMs: 40,
      retryDelayMs: 40,
    });
    expect(measured?.boundingRect.width).toBe(101);
  });

  it("sees a frame that only mounts after the first attempt", async () => {
    const late: Window[] = [];
    window.setTimeout(() => {
      late.push(frame({ tagName: "div", boundingRect: rect }));
    }, 60);

    const measured = await requestSelectionMeasurement({
      targetWindows: () => late,
      screenId: "screen-1",
      attempts: 3,
      timeoutMs: 40,
      retryDelayMs: 40,
    });
    expect(measured?.boundingRect.width).toBe(101);
  });
});

describe("designPreviewWindowsForScreen", () => {
  it("keeps same-node selectors scoped to the requested screen and breakpoint", () => {
    document.body.innerHTML = `
      <iframe data-screen-iframe-id="screen-a"></iframe>
      <iframe data-screen-iframe-id="screen-a::bp-390"></iframe>
      <iframe data-screen-iframe-id="screen-b"></iframe>
    `;

    const primary = designPreviewWindowsForScreen("screen-a");
    const breakpoint = designPreviewWindowsForScreen("screen-a", 390);

    expect(primary).toHaveLength(1);
    expect(breakpoint).toHaveLength(1);
    expect(primary[0]).not.toBe(breakpoint[0]);
    expect(designPreviewWindowsForScreen("screen-b")).toHaveLength(1);
    expect(designPreviewWindowsForScreen("screen-c")).toHaveLength(0);

    document.body.innerHTML = "";
  });

  it("resolves the board surface iframe when the board has no screen iframe id", () => {
    document.body.innerHTML = `
      <iframe data-screen-iframe-id="board-1"></iframe>
      <div data-board-surface-layer>
        <iframe data-design-preview-iframe></iframe>
      </div>
    `;
    const boardIframe = document.querySelector<HTMLIFrameElement>(
      "[data-board-surface-layer] iframe[data-design-preview-iframe]",
    );

    expect(
      designPreviewWindowsForScreen("board-1", undefined, "board-1"),
    ).toEqual([boardIframe?.contentWindow]);

    document.body.innerHTML = "";
  });

  it("keeps board measurement on the board iframe with an active breakpoint", () => {
    document.body.innerHTML = `
      <iframe data-screen-iframe-id="board-1::bp-390"></iframe>
      <div data-board-surface-layer>
        <iframe data-design-preview-iframe></iframe>
      </div>
    `;
    const boardIframe = document.querySelector<HTMLIFrameElement>(
      "[data-board-surface-layer] iframe[data-design-preview-iframe]",
    );

    expect(designPreviewWindowsForScreen("board-1", 390, "board-1")).toEqual([
      boardIframe?.contentWindow,
    ]);

    document.body.innerHTML = "";
  });
});
