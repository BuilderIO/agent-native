import { beforeEach, describe, expect, it, vi } from "vitest";

import { OptionalPeerDependencyError } from "../shared/optional-peer.js";

const getLaunchDarklyClientMock = vi.fn();
vi.mock("./client.js", () => ({
  getLaunchDarklyClient: () => getLaunchDarklyClientMock(),
}));

const {
  getLaunchDarklyVariation,
  isLaunchDarklyFlagEnabled,
  readLaunchDarklyFlag,
  getAllLaunchDarklyFlags,
} = await import("./evaluate.js");

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("getLaunchDarklyVariation", () => {
  it("returns the default value when LaunchDarkly is not configured", async () => {
    getLaunchDarklyClientMock.mockResolvedValue(null);

    await expect(
      getLaunchDarklyVariation("new-editor", {}, "fallback"),
    ).resolves.toBe("fallback");
  });

  it("returns the client's evaluated variation for the built context", async () => {
    const variation = vi.fn().mockResolvedValue("on");
    getLaunchDarklyClientMock.mockResolvedValue({ variation });

    const result = await getLaunchDarklyVariation(
      "new-editor",
      { userEmail: "ada@example.com" },
      "off",
    );

    expect(result).toBe("on");
    expect(variation).toHaveBeenCalledWith(
      "new-editor",
      { kind: "user", key: "ada@example.com", anonymous: false },
      "off",
    );
  });

  it("fails closed to the default value when evaluation throws", async () => {
    getLaunchDarklyClientMock.mockResolvedValue({
      variation: vi.fn().mockRejectedValue(new Error("network error")),
    });

    await expect(
      getLaunchDarklyVariation("new-editor", {}, "fallback"),
    ).resolves.toBe("fallback");
  });

  it("does not hide a missing optional peer behind the default value", async () => {
    const error = new OptionalPeerDependencyError(
      "@launchdarkly/node-server-sdk",
    );
    getLaunchDarklyClientMock.mockRejectedValue(error);

    await expect(
      getLaunchDarklyVariation("new-editor", {}, "fallback"),
    ).rejects.toBe(error);
  });
});

describe("isLaunchDarklyFlagEnabled", () => {
  it("uses boolVariation so a non-boolean dashboard flag cannot evaluate truthy", async () => {
    const boolVariation = vi.fn().mockResolvedValue(false);
    getLaunchDarklyClientMock.mockResolvedValue({ boolVariation });

    await expect(
      isLaunchDarklyFlagEnabled("new-editor", { userEmail: "ada@example.com" }),
    ).resolves.toBe(false);
    expect(boolVariation).toHaveBeenCalledWith(
      "new-editor",
      { kind: "user", key: "ada@example.com", anonymous: false },
      false,
    );
  });

  it("fails closed to the default value when evaluation throws", async () => {
    getLaunchDarklyClientMock.mockResolvedValue({
      boolVariation: vi.fn().mockRejectedValue(new Error("network error")),
    });

    await expect(
      isLaunchDarklyFlagEnabled("new-editor", {}, true),
    ).resolves.toBe(true);
  });

  it("does not hide a missing optional peer behind the default value", async () => {
    const error = new OptionalPeerDependencyError(
      "@launchdarkly/node-server-sdk",
    );
    getLaunchDarklyClientMock.mockRejectedValue(error);

    await expect(isLaunchDarklyFlagEnabled("new-editor", {})).rejects.toBe(
      error,
    );
  });
});

describe("readLaunchDarklyFlag", () => {
  it("returns the default when LaunchDarkly is not configured", async () => {
    getLaunchDarklyClientMock.mockResolvedValue(null);
    await expect(readLaunchDarklyFlag("new-editor", {}, true)).resolves.toBe(
      true,
    );
  });

  it("returns the default for a flag key LaunchDarkly does not know", async () => {
    getLaunchDarklyClientMock.mockResolvedValue({
      boolVariationDetail: vi.fn().mockResolvedValue({
        value: true,
        reason: { kind: "ERROR", errorKind: "FLAG_NOT_FOUND" },
      }),
    });
    await expect(readLaunchDarklyFlag("missing", {}, true)).resolves.toBe(true);
  });

  it("throws when LaunchDarkly reports an evaluation error", async () => {
    getLaunchDarklyClientMock.mockResolvedValue({
      boolVariationDetail: vi.fn().mockResolvedValue({
        value: false,
        reason: { kind: "ERROR", errorKind: "CLIENT_NOT_READY" },
      }),
    });
    await expect(readLaunchDarklyFlag("new-editor", {})).rejects.toThrow(
      "CLIENT_NOT_READY",
    );
  });
});

describe("getAllLaunchDarklyFlags", () => {
  it("returns {} when LaunchDarkly is not configured or the state is invalid", async () => {
    getLaunchDarklyClientMock.mockResolvedValue(null);
    await expect(getAllLaunchDarklyFlags({})).resolves.toEqual({});

    getLaunchDarklyClientMock.mockResolvedValue({
      allFlagsState: vi.fn().mockResolvedValue({ valid: false }),
    });
    await expect(getAllLaunchDarklyFlags({})).resolves.toEqual({});
  });

  it("returns every value from a valid flags state", async () => {
    getLaunchDarklyClientMock.mockResolvedValue({
      allFlagsState: vi.fn().mockResolvedValue({
        valid: true,
        allValues: () => ({ "new-editor": true }),
      }),
    });
    await expect(getAllLaunchDarklyFlags({})).resolves.toEqual({
      "new-editor": true,
    });
  });

  it("does not hide a missing optional peer as an empty result", async () => {
    const error = new OptionalPeerDependencyError(
      "@launchdarkly/node-server-sdk",
    );
    getLaunchDarklyClientMock.mockRejectedValue(error);

    await expect(getAllLaunchDarklyFlags({})).rejects.toBe(error);
  });
});
