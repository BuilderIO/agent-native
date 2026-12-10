// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from "vitest";

import { getClientSurface } from "./client-surface.js";

describe("getClientSurface", () => {
  const originalUserAgent = navigator.userAgent;
  const originalProcess = (window as unknown as Record<string, unknown>)
    .process;

  afterEach(() => {
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value: originalUserAgent,
    });
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
    delete (window as unknown as Record<string, unknown>).__TAURI__;
    delete (window as unknown as Record<string, unknown>).agentNativeDesktop;
    if (originalProcess === undefined) {
      delete (window as unknown as Record<string, unknown>).process;
    } else {
      (window as unknown as Record<string, unknown>).process = originalProcess;
    }
  });

  it("returns web in a standard browser", () => {
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36",
    });
    expect(getClientSurface()).toBe("web");
  });

  it("keeps generic unrelated Electron user agents on web", () => {
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 Electron/34.0.0 Chrome/132.0.0.0 Safari/537.36",
    });
    expect(getClientSurface()).toBe("web");
  });

  it.each([
    ["T3 Code", "Mozilla/5.0 T3Code/1.2.0 Chrome/132.0.0.0"],
    ["ChatGPT", "Mozilla/5.0 ChatGPT/1.0 Safari/537.36"],
    ["Claude Desktop", "Mozilla/5.0 Claude/0.9.0 Chrome/132.0.0.0"],
    ["Codex", "Mozilla/5.0 Codex/1.0 Chrome/132.0.0.0"],
    ["Cursor", "Mozilla/5.0 Cursor/0.48.0 Chrome/132.0.0.0"],
    ["Windsurf", "Mozilla/5.0 Windsurf/1.0 Chrome/132.0.0.0"],
  ])("detects %s as an electron desktop surface", (_label, ua) => {
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value: ua,
    });
    expect(getClientSurface()).toBe("electron");
  });

  it("detects Electron process.versions.electron global", () => {
    (window as unknown as Record<string, unknown>).process = {
      versions: { electron: "34.0.0" },
    };
    expect(getClientSurface()).toBe("electron");
  });

  it("detects Tauri globals", () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    expect(getClientSurface()).toBe("tauri");
  });
});
