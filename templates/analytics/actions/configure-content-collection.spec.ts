import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  status: vi.fn(),
  install: vi.fn(),
}));
vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
}));
vi.mock("@agent-native/core/server", () => ({
  getRequestOrgId: () => "org_test",
  getRequestUserEmail: () => "admin@example.test",
}));
vi.mock("../server/lib/db-admin-connections.js", () => ({
  requireAnalyticsAdminContext: async () => ({
    userEmail: "admin@example.test",
    orgId: "org_test",
  }),
}));
vi.mock("../server/lib/content-metrics/store.js", () => ({
  readContentCollection: mocks.read,
  writeContentCollection: mocks.write,
}));
vi.mock("../server/lib/content-metrics/status.js", () => ({
  readContentCollectionStatus: mocks.status,
}));

vi.mock("../server/lib/builtin-dashboards.js", () => ({
  installBuiltinDashboardOnce: mocks.install,
}));

import { contentCollectionConfigSchema } from "../server/lib/content-metrics/config";
import configure from "./configure-content-collection";

describe("configure-content-collection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.read.mockResolvedValue({
      config: contentCollectionConfigSchema.parse({
        searchConsole: {
          enabled: true,
          sites: [{ siteUrl: "legacy.example.test" }],
        },
      }),
    });
    mocks.install.mockReset().mockResolvedValue(undefined);
    mocks.status.mockResolvedValue({ configured: true });
  });

  it("sets a collection property and keeps it when only toggling GA4", async () => {
    const saved = contentCollectionConfigSchema.parse({
      ga4: { enabled: true, propertyId: "123456789" },
    });
    mocks.read.mockResolvedValue({ config: saved });
    await configure.run(
      configure.schema!.parse({ enabled: true, ga4: false }),
      {} as any,
    );
    expect(mocks.write).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({
        config: expect.objectContaining({
          ga4: { enabled: false, propertyId: "123456789" },
        }),
      }),
    );

    await configure.run(
      configure.schema!.parse({ enabled: true, ga4PropertyId: "987654321" }),
      {} as any,
    );
    expect(mocks.write).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({
        config: expect.objectContaining({
          ga4: { enabled: true, propertyId: "987654321" },
        }),
      }),
    );
  });

  it("clears the collection property only when null is explicit", async () => {
    mocks.read.mockResolvedValue({
      config: contentCollectionConfigSchema.parse({
        ga4: { enabled: true, propertyId: "123456789" },
      }),
    });
    await configure.run(
      configure.schema!.parse({ enabled: false, ga4PropertyId: null }),
      {} as any,
    );
    expect(mocks.write).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        config: expect.objectContaining({
          ga4: { enabled: true, propertyId: null },
        }),
      }),
    );
  });

  it("disables collection while preserving saved legacy properties", async () => {
    const args = configure.schema!.parse({
      enabled: true,
      searchConsole: false,
    });
    await configure.run(args, {} as any);
    expect(mocks.write).toHaveBeenCalledWith(
      { ownerEmail: "admin@example.test", orgId: "org_test" },
      expect.objectContaining({
        enabled: true,
        config: expect.objectContaining({
          searchConsole: {
            enabled: false,
            sites: [{ siteUrl: "legacy.example.test" }],
            historyMonths: 16,
          },
        }),
      }),
    );
  });

  function parsed(input: Record<string, unknown>) {
    const schema = configure.schema;
    if (!schema) throw new Error("configure-content-collection has no schema");
    return schema.parse(input);
  }

  it("sets Search Console history and query settings and keeps them on later saves", async () => {
    await configure.run(
      parsed({
        enabled: true,
        searchConsole: false,
        searchConsoleHistoryMonths: "6",
        searchConsoleAi: "false",
        searchConsoleQueries: "false",
        searchConsoleQueriesPerPage: 10,
      }),
    );
    const written = mocks.write.mock.lastCall?.[1].config;
    expect(written.searchConsole.historyMonths).toBe(6);
    expect(written.searchConsoleAi).toEqual({ enabled: false });
    expect(written.searchConsoleQueries).toEqual({
      enabled: false,
      perPage: 10,
    });

    mocks.read.mockResolvedValue({ config: written });
    await configure.run(parsed({ enabled: true, searchConsole: false }));
    const rewritten = mocks.write.mock.lastCall?.[1].config;
    expect(rewritten.searchConsole.historyMonths).toBe(6);
    expect(rewritten.searchConsoleAi).toEqual({ enabled: false });
    expect(rewritten.searchConsoleQueries).toEqual({
      enabled: false,
      perPage: 10,
    });
  });

  it("rejects history beyond the 16 months Search Console keeps", () => {
    expect(() =>
      parsed({ enabled: true, searchConsoleHistoryMonths: 17 }),
    ).toThrow();
  });

  it("does not enable collection when dashboard installation fails", async () => {
    mocks.install.mockRejectedValueOnce(new Error("install failed"));
    await expect(
      configure.run(
        configure.schema!.parse({ enabled: true, searchConsole: false }),
        {} as any,
      ),
    ).rejects.toThrow("install failed");
    expect(mocks.write).not.toHaveBeenCalled();
  });

  it.each([true, undefined])(
    "rejects invalid effective saved properties when enabled: %s",
    async (searchConsole) => {
      const args = configure.schema!.parse({ enabled: true, searchConsole });
      await expect(configure.run(args, {} as any)).rejects.toThrow();
      expect(mocks.write).not.toHaveBeenCalled();
    },
  );

  it("allows legacy properties in a save that disables Search Console", async () => {
    const args = configure.schema!.parse({
      enabled: true,
      searchConsole: false,
      searchConsoleSites: [{ siteUrl: "legacy.example.test" }],
    });
    await configure.run(args, {} as any);
    expect(mocks.write).toHaveBeenCalled();
  });

  it("validates new drafts before changing saved configuration", async () => {
    const args = configure.schema!.parse({
      enabled: true,
      searchConsole: true,
      searchConsoleSites: [{ siteUrl: "example.test" }],
    });
    await expect(configure.run(args, {} as any)).rejects.toThrow();

    expect(mocks.write).not.toHaveBeenCalled();
  });

  it("disables the overall job while preserving legacy Search Console settings", async () => {
    await configure.run(configure.schema!.parse({ enabled: false }), {} as any);
    expect(mocks.write).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        enabled: false,
        config: expect.objectContaining({
          searchConsole: {
            enabled: true,
            sites: [{ siteUrl: "legacy.example.test" }],
            historyMonths: 16,
          },
        }),
      }),
    );
  });

  it("enables valid saved properties", async () => {
    mocks.read.mockResolvedValue({
      config: contentCollectionConfigSchema.parse({
        searchConsole: {
          enabled: false,
          sites: [{ siteUrl: "SC-DOMAIN:Example.test" }],
        },
      }),
    });
    await configure.run(
      configure.schema!.parse({ enabled: true, searchConsole: true }),
      {} as any,
    );
    expect(mocks.write).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        config: expect.objectContaining({
          searchConsole: {
            enabled: true,
            sites: [{ siteUrl: "sc-domain:example.test" }],
            historyMonths: 16,
          },
        }),
      }),
    );
  });
});
