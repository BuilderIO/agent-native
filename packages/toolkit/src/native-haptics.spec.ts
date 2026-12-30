import { afterEach, describe, expect, it, vi } from "vitest";

import {
  isEmbeddedMobileShell,
  triggerNativeHaptic,
} from "./native-haptics.js";

type Bridge = { call?: (method: string, params?: unknown) => unknown };

function stubWindow(options: { bridge?: Bridge; coarse?: boolean } = {}) {
  vi.stubGlobal("window", {
    agentNativeNative: options.bridge,
    matchMedia: vi.fn().mockReturnValue({ matches: options.coarse ?? false }),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("triggerNativeHaptic", () => {
  it("calls haptics.impact with the requested style", () => {
    const call = vi.fn();
    stubWindow({ bridge: { call } });
    triggerNativeHaptic("heavy");
    expect(call).toHaveBeenCalledWith("haptics.impact", { style: "heavy" });
  });

  it("defaults to a light impact", () => {
    const call = vi.fn();
    stubWindow({ bridge: { call } });
    triggerNativeHaptic();
    expect(call).toHaveBeenCalledWith("haptics.impact", { style: "light" });
  });

  it("no-ops without the native bridge", () => {
    stubWindow();
    expect(() => triggerNativeHaptic("medium")).not.toThrow();
  });

  it("no-ops without a window", () => {
    expect(() => triggerNativeHaptic("medium")).not.toThrow();
  });

  it("swallows synchronous bridge errors", () => {
    stubWindow({
      bridge: {
        call: () => {
          throw new Error("bridge down");
        },
      },
    });
    expect(() => triggerNativeHaptic("medium")).not.toThrow();
  });

  it("swallows rejected bridge promises", async () => {
    stubWindow({ bridge: { call: () => Promise.reject(new Error("down")) } });
    expect(() => triggerNativeHaptic("light")).not.toThrow();
    await Promise.resolve();
  });
});

describe("isEmbeddedMobileShell", () => {
  it("is true when the native bridge is present", () => {
    stubWindow({ bridge: { call: vi.fn() } });
    expect(isEmbeddedMobileShell()).toBe(true);
  });

  it("is true for coarse pointers without the bridge", () => {
    stubWindow({ coarse: true });
    expect(isEmbeddedMobileShell()).toBe(true);
  });

  it("is false on fine pointers without the bridge", () => {
    stubWindow({ coarse: false });
    expect(isEmbeddedMobileShell()).toBe(false);
  });

  it("is false without a window", () => {
    expect(isEmbeddedMobileShell()).toBe(false);
  });
});
