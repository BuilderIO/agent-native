import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  __resetBuilderGatewayModelsCache,
  assertBuilderModelsSelectable,
  BuilderModelNotSelectableError,
  ensureBuilderModelKnown,
  getCachedBuilderSupportedModels,
  parseBuilderGatewayDiscoverResponse,
  readBuilderGatewayModels,
  resolveBuilderSupportedModels,
} from "./builder-gateway-models.js";
import { registerBuiltinEngines } from "./engine/builtin.js";
import {
  getAgentEngineEntry,
  normalizeModelForEngine,
} from "./engine/registry.js";
import { BUILDER_MODEL_CONFIG } from "./model-config.js";

const TEST_BASE_URL = "https://gateway.example.test/v1";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("builder-gateway-models", () => {
  beforeEach(() => {
    __resetBuilderGatewayModelsCache();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    __resetBuilderGatewayModelsCache();
  });

  it("parses valid /discover payloads and rejects malformed or empty ones", () => {
    const parsed = parseBuilderGatewayDiscoverResponse({
      models: [
        {
          publicId: "auto",
          label: "Auto",
          provider: "Builder",
          notes: "Default",
        },
        {
          publicId: "gemini-5-nova",
          label: "Gemini 5 Nova",
          provider: "Google",
        },
        { publicId: "gemini-5-nova", label: "Duplicate" },
        { publicId: "bad id with spaces", label: "Invalid" },
        { publicId: "", label: "Empty" },
      ],
    });
    expect(parsed).toEqual([
      {
        publicId: "auto",
        label: "Auto",
        provider: "Builder",
        notes: "Default",
      },
      {
        publicId: "gemini-5-nova",
        label: "Gemini 5 Nova",
        provider: "Google",
      },
    ]);
    expect(parseBuilderGatewayDiscoverResponse(null)).toBeNull();
    expect(parseBuilderGatewayDiscoverResponse({ models: [] })).toBeNull();
    expect(parseBuilderGatewayDiscoverResponse({ models: "bad" })).toBeNull();
  });

  it("caches live models for 1 hour and exposes them synchronously via getCachedBuilderSupportedModels", async () => {
    const fetchSpy = vi.fn(async () =>
      jsonResponse({
        models: [
          { publicId: "auto", label: "Auto", provider: "Builder" },
          {
            publicId: "gemini-5-nova",
            label: "Gemini 5 Nova",
            provider: "Google",
          },
        ],
      }),
    );

    let now = 10_000;
    const first = await readBuilderGatewayModels({
      baseUrl: TEST_BASE_URL,
      fetchImpl: fetchSpy as unknown as typeof fetch,
      now: () => now,
    });
    expect(first).toEqual({
      state: "available",
      fetchedAt: 10_000,
      models: [
        { publicId: "auto", label: "Auto", provider: "Builder" },
        {
          publicId: "gemini-5-nova",
          label: "Gemini 5 Nova",
          provider: "Google",
        },
      ],
      modelIds: ["auto", "gemini-5-nova"],
      displayNames: {
        auto: "Auto",
        "gemini-5-nova": "Gemini 5 Nova",
      },
    });
    expect(getCachedBuilderSupportedModels(TEST_BASE_URL)).toEqual([
      "auto",
      "gemini-5-nova",
    ]);

    now += 30 * 60 * 1000;
    const second = await readBuilderGatewayModels({
      baseUrl: TEST_BASE_URL,
      fetchImpl: fetchSpy as unknown as typeof fetch,
      now: () => now,
    });
    expect(second.state).toBe("available");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(`${TEST_BASE_URL}/discover`);

    now += 31 * 60 * 1000;
    await readBuilderGatewayModels({
      baseUrl: TEST_BASE_URL,
      fetchImpl: fetchSpy as unknown as typeof fetch,
      now: () => now,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("returns typed unavailable results and falls back to bundled models when unreachable or errored", async () => {
    const failFetch = vi.fn(async () => jsonResponse({ error: "down" }, 503));
    let now = 5_000;
    const errResult = await readBuilderGatewayModels({
      baseUrl: TEST_BASE_URL,
      fetchImpl: failFetch as unknown as typeof fetch,
      now: () => now,
    });
    expect(errResult).toEqual({
      state: "unavailable",
      reason: "gateway-error",
      status: 503,
    });
    expect(
      await resolveBuilderSupportedModels({
        baseUrl: TEST_BASE_URL,
        fetchImpl: failFetch as unknown as typeof fetch,
        now: () => now,
      }),
    ).toEqual(BUILDER_MODEL_CONFIG.supportedModels);
    expect(failFetch).toHaveBeenCalledTimes(1);

    now += 61_000;
    const netFail = vi.fn(async () => {
      throw new Error("ECONNREFUSED");
    });
    const netResult = await readBuilderGatewayModels({
      baseUrl: TEST_BASE_URL,
      fetchImpl: netFail as unknown as typeof fetch,
      now: () => now,
    });
    expect(netResult).toEqual({
      state: "unavailable",
      reason: "unreachable",
    });
  });

  it("warms on demand for newly launched gateway models so normalizeModelForEngine accepts them", async () => {
    vi.stubEnv("BUILDER_GATEWAY_BASE_URL", TEST_BASE_URL);
    registerBuiltinEngines();
    const builderEntry = getAgentEngineEntry("builder");
    if (!builderEntry) throw new Error("builder engine is not registered");

    const fetchSpy = vi.fn(async () =>
      jsonResponse({
        models: [
          ...BUILDER_MODEL_CONFIG.supportedModels.map((id) => ({
            publicId: id,
            label: id,
          })),
          {
            publicId: "gemini-5-nova",
            label: "Gemini 5 Nova",
            provider: "Google",
          },
          { publicId: "deepseek-v4-pro", label: "DeepSeek V4 Pro" },
        ],
      }),
    );

    await ensureBuilderModelKnown("gpt-6-luna", {
      fetchImpl: fetchSpy as unknown as typeof fetch,
    });
    expect(fetchSpy).not.toHaveBeenCalled();

    await ensureBuilderModelKnown("gemini-5-nova", {
      fetchImpl: fetchSpy as unknown as typeof fetch,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(builderEntry.supportedModels).toContain("gemini-5-nova");
    expect(builderEntry.supportedModels).not.toContain("deepseek-v4-pro");
    expect(normalizeModelForEngine(builderEntry, "gemini-5-nova")).toBe(
      "gemini-5-nova",
    );
    expect(normalizeModelForEngine(builderEntry, "deepseek-v4-pro")).toBe(
      BUILDER_MODEL_CONFIG.defaultModel,
    );
  });

  it("refuses a model the gateway doesn't serve with 400, and one it can't check with 503", async () => {
    const served = vi.fn(async () =>
      jsonResponse({
        models: [{ publicId: "gpt-6-luna" }, { publicId: "gpt-6-3-sol" }],
      }),
    );
    const options = {
      baseUrl: TEST_BASE_URL,
      fetchImpl: served as unknown as typeof fetch,
    };
    await expect(
      assertBuilderModelsSelectable(["gpt-6-3-sol", "auto"], options),
    ).resolves.toBeUndefined();
    await expect(
      assertBuilderModelsSelectable(["typo-model"], options),
    ).rejects.toMatchObject({
      statusCode: 400,
      message:
        "Builder.io doesn't offer typo-model. Choose one of: gpt-6-luna, gpt-6-3-sol.",
    });

    __resetBuilderGatewayModelsCache();
    const unreachable = {
      baseUrl: TEST_BASE_URL,
      fetchImpl: (async () => {
        throw new Error("offline");
      }) as unknown as typeof fetch,
    };
    const refusal = assertBuilderModelsSelectable(
      ["gemini-5-nova"],
      unreachable,
    );
    await expect(refusal).rejects.toBeInstanceOf(
      BuilderModelNotSelectableError,
    );
    await expect(refusal).rejects.toMatchObject({
      statusCode: 503,
      message:
        "Builder.io's model list can't be read right now, so gemini-5-nova can't be checked. Try again in a minute.",
    });
    await expect(
      assertBuilderModelsSelectable(
        [BUILDER_MODEL_CONFIG.defaultModel],
        unreachable,
      ),
    ).resolves.toBeUndefined();
  });

  it("keeps a model the real Builder entry's list lacks, and still upgrades a retired one", () => {
    registerBuiltinEngines();
    const builderEntry = getAgentEngineEntry("builder");
    if (!builderEntry) throw new Error("builder engine is not registered");

    expect(builderEntry.supportedModels).not.toContain("gemini-5-nova");
    expect(normalizeModelForEngine(builderEntry, "gemini-5-nova")).toBe(
      "gemini-5-nova",
    );
    expect(normalizeModelForEngine(builderEntry, "claude-sonnet-5")).toBe(
      "claude-sonnet-5-5",
    );
  });
});
