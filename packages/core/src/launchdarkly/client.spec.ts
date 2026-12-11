import path from "node:path";

import { build } from "vite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { closeLaunchDarklyClient, getLaunchDarklyClient } from "./client.js";

const { getAppConfigMock, initMock, loadSdkMock } = vi.hoisted(() => ({
  getAppConfigMock: vi.fn(),
  initMock: vi.fn(),
  loadSdkMock: vi.fn(),
}));
vi.mock("../app-config/index.js", () => ({
  getAppConfig: () => getAppConfigMock(),
}));

vi.mock("@launchdarkly/node-server-sdk", () => {
  loadSdkMock();
  return { init: (...args: unknown[]) => initMock(...args) };
});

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

  it("waits for initialization before handing out the client", async () => {
    getAppConfigMock.mockReturnValue({ launchDarkly: { sdkKey: "sdk-key" } });
    let ready!: () => void;
    const client = {
      waitForInitialization: vi.fn(
        () => new Promise<void>((resolve) => (ready = resolve)),
      ),
      close: vi.fn(),
    };
    initMock.mockReturnValue(client);

    let resolved = false;
    const pending = getLaunchDarklyClient().then((c) => {
      resolved = true;
      return c;
    });
    await vi.waitFor(() =>
      expect(client.waitForInitialization).toHaveBeenCalled(),
    );
    expect(resolved).toBe(false);

    ready();
    await expect(pending).resolves.toBe(client);
  });

  it("hands out the client with a warning when initialization never settles", async () => {
    vi.useFakeTimers();
    getAppConfigMock.mockReturnValue({ launchDarkly: { sdkKey: "sdk-key" } });
    const client = {
      waitForInitialization: vi.fn(() => new Promise(() => {})),
      close: vi.fn(),
    };
    initMock.mockReturnValue(client);

    const pending = getLaunchDarklyClient();
    await vi.advanceTimersByTimeAsync(6_000);

    await expect(pending).resolves.toBe(client);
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

describe("LaunchDarkly SSR bundle", () => {
  it("bundles the installed optional SDK into server output", async () => {
    const entry = path.resolve("src/launchdarkly/client.ts");
    const result = await build({
      configFile: false,
      root: process.cwd(),
      ssr: {
        noExternal:
          /^(?!(?:react|react-dom|react-router|@tanstack\/react-query)(?:\/|$))(?!node:)/,
        external: [],
      },
      build: { ssr: entry, write: false, minify: false },
    });
    const outputs = Array.isArray(result)
      ? result.flatMap((item) => item.output)
      : result.output;

    expect(
      outputs.some(
        (output) =>
          output.type === "chunk" &&
          Object.keys(output.modules).some((moduleId) =>
            moduleId.includes("/@launchdarkly/node-server-sdk/"),
          ),
      ),
    ).toBe(true);
  });

  it("keeps the SDK as an external import for apps that do not install it", async () => {
    const entry = path.resolve("src/launchdarkly/client.ts");
    const result = await build({
      configFile: false,
      root: process.cwd(),
      ssr: {
        noExternal:
          /^(?!(?:react|react-dom|react-router|@tanstack\/react-query)(?:\/|$))(?!node:)/,
        external: ["@launchdarkly/node-server-sdk"],
      },
      build: { ssr: entry, write: false, minify: false },
    });
    const outputs = Array.isArray(result)
      ? result.flatMap((item) => item.output)
      : result.output;
    const chunks = outputs.filter((output) => output.type === "chunk");

    expect(
      chunks.some((chunk) =>
        chunk.code.includes('import("@launchdarkly/node-server-sdk")'),
      ),
    ).toBe(true);
    expect(
      chunks.some((chunk) =>
        Object.keys(chunk.modules).some((moduleId) =>
          moduleId.includes("/@launchdarkly/node-server-sdk/"),
        ),
      ),
    ).toBe(false);
  });
});
