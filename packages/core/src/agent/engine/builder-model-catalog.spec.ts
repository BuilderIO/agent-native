import { describe, expect, it, vi } from "vitest";

import { BUILDER_MODEL_CONFIG } from "../model-config.js";
import { normalizeModelForEngine } from "../model-version.js";
import {
  createBuilderModelCatalog,
  parseBuilderGatewayModels,
  type BuilderModelCatalogOptions,
} from "./builder-model-catalog.js";

const discover = (ids: string[]) =>
  new Response(
    JSON.stringify({ models: ids.map((publicId) => ({ publicId })) }),
    { status: 200, headers: { "content-type": "application/json" } },
  );

function setup(fetch: BuilderModelCatalogOptions["fetch"]) {
  let clock = 1_000;
  const report = vi.fn<(error: Error) => void>();
  const catalog = createBuilderModelCatalog({
    fetch,
    now: () => clock,
    baseUrl: () => "https://gateway.test/v1/",
    report,
  });
  return {
    catalog,
    report,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

const builderEngine = (
  supportedModels: readonly string[],
  modelListUnverified: boolean,
) => ({
  name: "builder",
  defaultModel: BUILDER_MODEL_CONFIG.defaultModel,
  supportedModels,
  modelListUnverified,
});

describe("Builder model catalog", () => {
  it("awaits the first read and serves the gateway's models", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () =>
      discover(["auto", "gpt-6-2-sol", "gpt-6-3-sol"]),
    );
    const { catalog } = setup(fetch);
    expect(catalog.state).toEqual({
      source: "unread",
      models: BUILDER_MODEL_CONFIG.supportedModels,
    });

    const state = await catalog.refresh();

    expect(state).toEqual({
      source: "gateway",
      models: ["auto", "gpt-6-2-sol", "gpt-6-3-sol"],
      fetchedAt: 1_000,
    });
    expect(String(fetch.mock.calls[0]?.[0])).toBe(
      "https://gateway.test/v1/discover",
    );
  });

  it("shares one read between concurrent callers", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () =>
      discover(["auto"]),
    );
    const { catalog } = setup(fetch);

    await Promise.all([catalog.refresh(), catalog.refresh()]);
    await catalog.refresh();

    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("returns the cached list at once when it is due, and rereads in the background", async () => {
    let answer: (response: Response) => void = () => {};
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(discover(["auto", "gemini-4-neon"]))
      .mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
      );
    const { catalog, advance } = setup(fetch);
    await catalog.refresh();
    advance(11 * 60_000);

    const cached = await catalog.refresh();

    expect(cached.models).toEqual(["auto", "gemini-4-neon"]);
    expect(fetch).toHaveBeenCalledTimes(2);
    answer(discover(["auto", "gemini-4-neon", "gemini-4-carbon"]));
    await vi.waitFor(() =>
      expect(catalog.state.models).toContain("gemini-4-carbon"),
    );
  });

  it("marks a failed first read unavailable, reports it, and waits a minute before retrying", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () => new Response("down", { status: 503 }),
    );
    const { catalog, report, advance } = setup(fetch);

    const state = await catalog.refresh();
    await catalog.refresh();

    expect(state).toEqual({
      source: "unavailable",
      models: BUILDER_MODEL_CONFIG.supportedModels,
      reason: "the gateway's discover answered HTTP 503",
      failedAt: 1_000,
    });
    expect(report).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledTimes(1);
    advance(61_000);
    await catalog.refresh();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("keeps the last gateway list, marked stale, when a background read fails", async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(discover(["auto", "gemini-4-neon"]))
      .mockRejectedValueOnce(new Error("socket hang up"));
    const { catalog, report, advance } = setup(fetch);
    await catalog.refresh();
    advance(11 * 60_000);

    await catalog.refresh();

    await vi.waitFor(() =>
      expect(catalog.state).toMatchObject({
        source: "gateway",
        models: ["auto", "gemini-4-neon"],
        staleReason: "socket hang up",
      }),
    );
    expect(report).toHaveBeenCalledOnce();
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

describe("Builder model resolution", () => {
  it("keeps a model the bundled list lacks while the list is unverified", () => {
    const engine = builderEngine(BUILDER_MODEL_CONFIG.supportedModels, true);
    expect(normalizeModelForEngine(engine, "gpt-6-3-sol")).toBe("gpt-6-3-sol");
    expect(normalizeModelForEngine(engine, "gemini-3-1-pro")).toBe(
      "gemini-4-argon",
    );
  });

  it("replaces an unknown model once the gateway's list is in hand", () => {
    const engine = builderEngine(["auto", "gpt-6-luna", "gpt-6-2-sol"], false);
    expect(normalizeModelForEngine(engine, "totally-removed")).toBe(
      BUILDER_MODEL_CONFIG.defaultModel,
    );
    expect(normalizeModelForEngine(engine, "gpt-6-2-sol")).toBe("gpt-6-2-sol");
  });
});
