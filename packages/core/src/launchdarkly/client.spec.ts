import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getAppConfigMock = vi.fn();
const loadSdkMock = vi.fn();
vi.mock("../app-config/index.js", () => ({
  getAppConfig: () => getAppConfigMock(),
}));

const initMock = vi.fn();
vi.mock("@launchdarkly/node-server-sdk", () => {
  loadSdkMock();
  return { init: (...args: unknown[]) => initMock(...args) };
});

const { getLaunchDarklyClient, closeLaunchDarklyClient } =
  await import("./client.js");

beforeEach(() => {
  vi.clearAllMocks();
  loadSdkMock.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  await closeLaunchDarklyClient();
});

describe("getLaunchDarklyClient", () => {
  it("resolves null without calling init when no SDK key is configured", async () => {
    getAppConfigMock.mockReturnValue({ launchDarkly: {} });

    await expect(getLaunchDarklyClient()).resolves.toBeNull();
    expect(initMock).not.toHaveBeenCalled();
    expect(loadSdkMock).not.toHaveBeenCalled();
  });

  it("throws a typed install error when configured without the optional SDK", async () => {
    getAppConfigMock.mockReturnValue({ launchDarkly: { sdkKey: "sdk-key" } });
    loadSdkMock.mockImplementationOnce(() => {
      throw Object.assign(
        new Error("Cannot find package '@launchdarkly/node-server-sdk'"),
        { code: "ERR_MODULE_NOT_FOUND" },
      );
    });

    await expect(getLaunchDarklyClient()).rejects.toMatchObject({
      name: "OptionalPeerDependencyError",
      code: "ERR_AGENT_NATIVE_OPTIONAL_PEER",
      packageName: "@launchdarkly/node-server-sdk",
    });
  });

  it("initializes once and caches the client across calls", async () => {
    getAppConfigMock.mockReturnValue({ launchDarkly: { sdkKey: "sdk-key" } });
    const client = {
      waitForInitialization: vi.fn().mockResolvedValue(undefined),
      close: vi.fn(),
    };
    initMock.mockReturnValue(client);

    const first = await getLaunchDarklyClient();
    const second = await getLaunchDarklyClient();

    expect(first).toBe(client);
    expect(second).toBe(client);
    expect(initMock).toHaveBeenCalledTimes(1);
  });

  it("returns the client immediately without waiting for initialization to settle", async () => {
    getAppConfigMock.mockReturnValue({ launchDarkly: { sdkKey: "sdk-key" } });
    const client = {
      waitForInitialization: vi.fn(() => new Promise(() => {})),
      close: vi.fn(),
    };
    initMock.mockReturnValue(client);

    await expect(getLaunchDarklyClient()).resolves.toBe(client);
  });

  it("logs a warning when the background connection never settles, without affecting resolution", async () => {
    vi.useFakeTimers();
    getAppConfigMock.mockReturnValue({ launchDarkly: { sdkKey: "sdk-key" } });
    const client = {
      waitForInitialization: vi.fn(() => new Promise(() => {})),
      close: vi.fn(),
    };
    initMock.mockReturnValue(client);

    await getLaunchDarklyClient();
    await vi.advanceTimersByTimeAsync(6_000);

    expect(console.warn).toHaveBeenCalled();
    vi.useRealTimers();
  });
});

describe("closeLaunchDarklyClient", () => {
  it("closes the cached client and clears it so the next call reinitializes", async () => {
    getAppConfigMock.mockReturnValue({ launchDarkly: { sdkKey: "sdk-key" } });
    const client = {
      waitForInitialization: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    };
    initMock.mockReturnValue(client);

    await getLaunchDarklyClient();
    await closeLaunchDarklyClient();

    expect(client.close).toHaveBeenCalledOnce();

    initMock.mockReturnValue({
      waitForInitialization: vi.fn().mockResolvedValue(undefined),
      close: vi.fn(),
    });
    await getLaunchDarklyClient();
    expect(initMock).toHaveBeenCalledTimes(2);
  });
});

describe("server bundling", () => {
  it("pulls the SDK into a server bundle so deployed functions ship it", async () => {
    const { build } = await import("esbuild");
    const result = await build({
      entryPoints: [fileURLToPath(new URL("./client.ts", import.meta.url))],
      bundle: true,
      platform: "node",
      format: "esm",
      write: false,
      metafile: true,
      logLevel: "silent",
    });

    expect(
      Object.keys(result.metafile.inputs).some((input) =>
        input.includes("node_modules/@launchdarkly/node-server-sdk/"),
      ),
    ).toBe(true);
  });
});
