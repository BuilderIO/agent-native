import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.unmock("./builder-model-catalog.js");

const {
  currentBuilderSupportedModels,
  getBuilderModelCatalog,
  parseBuilderGatewayModels,
  refreshBuilderModelCatalog,
  resetBuilderModelCatalogForTests,
} = await import("./builder-model-catalog.js");
const { BUILDER_MODEL_CONFIG } = await import("../model-config.js");
const { createBuilderEngine } = await import("./builder-engine.js");
const { normalizeModelForEngine } = await import("../model-version.js");

const discover = (ids: string[]) =>
  new Response(
    JSON.stringify({ models: ids.map((publicId) => ({ publicId })) }),
    {
      status: 200,
      headers: { "content-type": "application/json" },
    },
  );

describe("Builder model catalog", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    resetBuilderModelCatalogForTests();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    resetBuilderModelCatalogForTests();
  });

  it("starts from the bundled list", () => {
    expect(getBuilderModelCatalog()).toMatchObject({ source: "bundled" });
    expect(currentBuilderSupportedModels()).toEqual(
      BUILDER_MODEL_CONFIG.supportedModels,
    );
  });

  it("offers a model the gateway adds, through the engine itself", async () => {
    fetchMock.mockResolvedValueOnce(
      discover(["auto", "gpt-6-2-sol", "gpt-6-3-sol"]),
    );

    const catalog = await refreshBuilderModelCatalog(0);

    expect(catalog).toMatchObject({
      source: "gateway",
      models: ["auto", "gpt-6-2-sol", "gpt-6-3-sol"],
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://api.builder.io/agent-native/gateway/v1/discover",
    );
    const engine = createBuilderEngine();
    expect(engine.supportedModels).toContain("gpt-6-3-sol");
    expect(normalizeModelForEngine(engine, "gpt-6-3-sol")).toBe("gpt-6-3-sol");
  });

  it("reads the gateway once per refresh window, sharing an in-flight read", async () => {
    fetchMock.mockResolvedValue(discover(["auto"]));

    await Promise.all([
      refreshBuilderModelCatalog(0),
      refreshBuilderModelCatalog(0),
    ]);
    await refreshBuilderModelCatalog(Date.now() + 60_000);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("keeps the bundled list, with the reason, when the first read fails", async () => {
    fetchMock.mockResolvedValueOnce(new Response("down", { status: 503 }));

    const catalog = await refreshBuilderModelCatalog(0);

    expect(catalog).toEqual({
      source: "bundled",
      models: BUILDER_MODEL_CONFIG.supportedModels,
      reason: "the gateway's discover answered HTTP 503",
    });
    expect(console.warn).toHaveBeenCalledOnce();
  });

  it("keeps the last gateway list when a later read fails", async () => {
    fetchMock
      .mockResolvedValueOnce(discover(["auto", "gemini-4-neon"]))
      .mockRejectedValueOnce(new Error("socket hang up"));

    await refreshBuilderModelCatalog(0);
    const later = await refreshBuilderModelCatalog(Date.now() + 11 * 60_000);

    expect(later).toMatchObject({
      source: "gateway",
      models: ["auto", "gemini-4-neon"],
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("refuses a discover response it does not understand", () => {
    expect(() => parseBuilderGatewayModels({})).toThrow(/lists no models/);
    expect(() =>
      parseBuilderGatewayModels({ models: [{ publicId: "has space" }] }),
    ).toThrow(/invalid model id/);
    expect(() =>
      parseBuilderGatewayModels({
        models: [{ publicId: "auto" }, { publicId: "auto" }],
      }),
    ).toThrow(/lists auto twice/);
  });
});
