import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  buildDesignSnapshot: vi.fn(),
}));

vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));

vi.mock("@agent-native/core/server", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/server")>();
  return {
    ...actual,
    signShortLivedToken: vi.fn(() => "token-123"),
    getRequestContext: vi.fn(() => undefined),
    getAppProductionUrl: vi.fn(() => "https://design.example.com"),
  };
});

vi.mock("../server/db/index.js", () => ({
  getDb: vi.fn(() => ({})),
  schema: {},
}));

vi.mock("../server/lib/design-snapshot.js", () => ({
  buildDesignSnapshot: mocks.buildDesignSnapshot,
}));

vi.mock("../server/lib/design-export-tracking.js", () => ({
  trackDesignExported: vi.fn(),
  withDesignExportFailureTracking:
    () => (fn: (...a: unknown[]) => unknown) => (args: unknown, ctx: unknown) =>
      fn(args, ctx, {}),
}));

import exportCodingHandoffAction from "./export-coding-handoff.js";

describe("coding handoff origin", () => {
  beforeEach(() => {
    mocks.assertAccess.mockReset();
    mocks.buildDesignSnapshot.mockReset();
    mocks.assertAccess.mockResolvedValue({
      resource: { id: "design_123", title: "Origin", data: null },
    });
    mocks.buildDesignSnapshot.mockResolvedValue({
      files: [{ id: "f1", filename: "index.html" }],
    });
  });

  it("returns an absolute handoff URL for a valid origin", async () => {
    const result = await exportCodingHandoffAction.run({
      id: "design_123",
      origin: "https://app.example.com",
      format: "markdown",
    } as never);
    expect(result.rawUrl).toMatch(/^https:\/\/app\.example\.com\//);
  });

  it("refuses an invalid origin instead of returning a relative bearer-token URL", async () => {
    await expect(
      exportCodingHandoffAction.run({
        id: "design_123",
        origin: "design.example.com",
        format: "markdown",
      } as never),
    ).rejects.toThrow(/Invalid origin "design\.example\.com"/);
  });
});
