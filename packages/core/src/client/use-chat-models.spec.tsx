// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({ callAction: vi.fn() }));

vi.mock("./use-action.js", () => actionMocks);

import { getModelOptionLabel } from "../agent/model-version.js";
import { invalidateClientStatusRequests } from "./client-status-requests.js";
import {
  loadChatModelCatalog,
  useChatModels,
  type UseChatModelsOptions,
} from "./use-chat-models.js";

function stubCatalog(options: {
  engines: unknown[];
  configuredKeys?: string[];
  current?: { engine: string; model: string };
  builderConnected?: boolean;
}) {
  actionMocks.callAction.mockResolvedValue({
    engines: options.engines,
    ...(options.current ? { current: options.current } : {}),
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: unknown) => {
      const url = String(input);
      if (url.includes("env-status")) {
        return Response.json(
          (options.configuredKeys ?? []).map((key) => ({
            key,
            configured: true,
          })),
        );
      }
      if (url.includes("builder/status")) {
        return Response.json({ configured: options.builderConnected === true });
      }
      return new Response("{}");
    }),
  );
}

function ChatModelsProbe({
  enabled,
  storageKey = null,
  id = "probe",
  unavailableSelectionPolicy,
}: {
  enabled: boolean;
  storageKey?: string | null;
  id?: string;
  unavailableSelectionPolicy?: UseChatModelsOptions["unavailableSelectionPolicy"];
}) {
  const models = useChatModels({
    enabled,
    storageKey,
    unavailableSelectionPolicy,
  });
  return (
    <div>
      <button type="button" onClick={models.refreshEngines}>
        {models.selectedModel}:{models.selectedEffort}:
        {models.availableModels.length}
      </button>
      <button
        type="button"
        data-testid={`${id}-change-model`}
        onClick={() => models.onModelChange("claude-sonnet-5", "anthropic")}
      >
        Change model
      </button>
      <span data-testid={`${id}-selected-model`}>{models.selectedModel}</span>
      <span data-testid={`${id}-catalog-state`}>
        {models.availableModels
          .map((group) => `${group.engine}:${group.configured}`)
          .join(",")}
      </span>
      <span data-testid={`${id}-configured-catalog`}>
        {models.configuredModels
          .map(
            (group) =>
              `${group.label}:${group.engine}:${group.models.join("|")}`,
          )
          .join(",")}
      </span>
      <span data-testid={`${id}-catalog-unavailable`}>
        {String(models.catalogUnavailable)}
      </span>
      <span data-testid={`${id}-loading`}>{String(models.isLoading)}</span>
      <span data-testid={`${id}-load-state`}>
        {models.isLoading ? "loading" : models.isError ? "error" : "loaded"}
      </span>
      <span data-testid={`${id}-selection-ready`}>
        {String(models.selectionReady)}
      </span>
      <span data-testid={`${id}-unavailable-selection`}>
        {models.unavailableSelection
          ? `${models.unavailableSelection.engine}:${models.unavailableSelection.model}`
          : ""}
      </span>
      <span data-testid={`${id}-default-selection`}>
        {models.defaultSelection
          ? `${models.defaultSelection.engine}:${models.defaultSelection.model}`
          : ""}
      </span>
      <span data-testid={`${id}-ollama-models`}>
        {(
          models.availableModels.find(
            (group) => group.engine === "ai-sdk:ollama",
          )?.models ?? []
        ).join(",")}
      </span>
    </div>
  );
}

describe("useChatModels", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const stored = new Map<string, string>();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        clear: () => stored.clear(),
        getItem: (key: string) => stored.get(key) ?? null,
        key: (index: number) => [...stored.keys()][index] ?? null,
        get length() {
          return stored.size;
        },
        removeItem: (key: string) => stored.delete(key),
        setItem: (key: string, value: string) => stored.set(key, String(value)),
      } satisfies Storage,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}")),
    );
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    invalidateClientStatusRequests();
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("returns the server-selected BYOK engine catalog for resource surfaces", async () => {
    stubCatalog({
      configuredKeys: ["ANTHROPIC_API_KEY"],
      engines: [
        {
          name: "anthropic",
          label: "Anthropic",
          defaultModel: "claude-sonnet-5-5",
          supportedModels: ["claude-sonnet-5-5", "claude-fable-5"],
          requiredEnvVars: ["ANTHROPIC_API_KEY"],
        },
      ],
      current: { engine: "anthropic", model: "claude-sonnet-5-5" },
    });

    const catalog = await loadChatModelCatalog();

    expect(catalog.state).toBe("available");
    if (catalog.state !== "available") return;
    expect(catalog.currentModelEngine).toMatchObject({
      name: "anthropic",
      defaultModel: "claude-sonnet-5-5",
      supportedModels: ["claude-sonnet-5-5", "claude-fable-5"],
    });
  });

  it("keeps runtime models separate from the user-selected picker subset", async () => {
    stubCatalog({
      configuredKeys: ["ANTHROPIC_API_KEY"],
      engines: [
        {
          name: "anthropic",
          label: "Anthropic",
          defaultModel: "claude-sonnet-5-5",
          supportedModels: ["claude-haiku-5-5"],
          runtimeSupportedModels: ["claude-haiku-5-5", "claude-fable-5"],
          modelSelection: { state: "selected" },
          requiredEnvVars: ["ANTHROPIC_API_KEY"],
        },
      ],
      current: { engine: "anthropic", model: "claude-fable-5" },
    });

    const catalog = await loadChatModelCatalog();

    expect(catalog.state).toBe("available");
    if (catalog.state !== "available") return;
    expect(
      catalog.groups
        .filter((group) => group.engine === "anthropic")
        .flatMap((group) => group.models),
    ).toEqual(["claude-haiku-5-5"]);
    expect(catalog.currentModelEngine).toMatchObject({
      name: "anthropic",
      supportedModels: ["claude-haiku-5-5", "claude-fable-5"],
      selectableModels: ["claude-haiku-5-5"],
    });
  });

  it("shares one engine-list read between pickers loading at once", async () => {
    stubCatalog({ engines: [] });
    actionMocks.callAction.mockClear();

    await Promise.all([loadChatModelCatalog(), loadChatModelCatalog()]);

    expect(actionMocks.callAction).toHaveBeenCalledTimes(1);
  });

  it("reads the engine list again after a configuration change", async () => {
    stubCatalog({ engines: [] });
    actionMocks.callAction.mockClear();
    let answer: (value: unknown) => void = () => {};
    actionMocks.callAction.mockImplementationOnce(
      () => new Promise((resolve) => (answer = resolve)),
    );

    const before = loadChatModelCatalog();
    window.dispatchEvent(new Event("agent-engine:configured-changed"));
    const after = loadChatModelCatalog();
    answer({ engines: [] });
    await Promise.all([before, after]);

    expect(actionMocks.callAction).toHaveBeenCalledTimes(2);
  });

  it("does not probe framework model endpoints when disabled", async () => {
    await act(async () => {
      root.render(<ChatModelsProbe enabled={false} />);
      await Promise.resolve();
    });

    expect(fetch).not.toHaveBeenCalled();
    expect(
      container.querySelector('[data-testid="probe-catalog-unavailable"]')
        ?.textContent,
    ).toBe("false");

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
    });

    expect(fetch).not.toHaveBeenCalled();
  });

  it("upgrades a persisted Builder default before selecting it for a fresh chat", async () => {
    stubCatalog({
      builderConnected: true,
      engines: [
        {
          name: "builder",
          label: "Builder.io Gateway",
          supportedModels: ["gemini-3-8-flash"],
          requiredEnvVars: ["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"],
        },
      ],
      current: { engine: "builder", model: "gemini-3-7-flash" },
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey="fresh-builder-chat" />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("gemini-3-8-flash");
  });

  it("upgrades a Builder default from a non-first picker group", async () => {
    stubCatalog({
      builderConnected: true,
      engines: [
        {
          name: "builder",
          label: "Builder.io Gateway",
          supportedModels: [
            "gpt-6-1-sol",
            "claude-haiku-5-5",
            "claude-sonnet-5-5",
            "gemini-3-8-flash",
          ],
          requiredEnvVars: ["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"],
        },
      ],
      current: { engine: "builder", model: "claude-sonnet-4-6" },
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey="fresh-builder-chat" />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("claude-sonnet-5-5");
  });

  it("upgrades a current default using runtime models outside the picker subset", async () => {
    stubCatalog({
      builderConnected: true,
      engines: [
        {
          name: "builder",
          label: "Builder.io Gateway",
          supportedModels: ["gpt-6-luna"],
          runtimeSupportedModels: ["gpt-6-luna", "gemini-4-hydrogen"],
          requiredEnvVars: ["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"],
        },
      ],
      current: { engine: "builder", model: "gemini-3-7-flash" },
    });

    const catalog = await loadChatModelCatalog();

    expect(catalog.state).toBe("available");
    if (catalog.state !== "available") return;
    expect(catalog.defaultModel).toBe("gemini-4-hydrogen");
  });

  it("carries Builder's keep-unlisted flag into the loaded engine config", async () => {
    stubCatalog({
      builderConnected: true,
      engines: [
        {
          name: "builder",
          label: "Builder.io Gateway",
          defaultModel: "gpt-6-luna",
          supportedModels: ["gpt-6-luna"],
          keepsUnlistedModels: true,
          requiredEnvVars: ["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"],
        },
      ],
      current: { engine: "builder", model: "gpt-6-luna" },
    });

    const catalog = await loadChatModelCatalog();

    expect(catalog.state).toBe("available");
    if (catalog.state !== "available") return;
    const engine = catalog.currentModelEngine;
    expect(engine?.keepsUnlistedModels).toBe(true);
    expect(
      getModelOptionLabel("gemini-5-nova", engine ?? undefined),
    ).not.toContain("→");
  });

  it("preserves the default model for an engine with custom model IDs", async () => {
    stubCatalog({
      engines: [
        {
          name: "ai-sdk:openrouter",
          label: "OpenRouter",
          supportedModels: ["openai/gpt-6-luna"],
          preserveCustomModels: true,
          requiredEnvVars: ["OPENROUTER_API_KEY"],
        },
      ],
      configuredKeys: ["OPENROUTER_API_KEY"],
      current: { engine: "ai-sdk:openrouter", model: "openai/gpt-5.6-luna" },
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey="fresh-custom-chat" />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("openai/gpt-5.6-luna");
  });

  it("leaves effort unset by default", async () => {
    await act(async () => {
      root.render(<ChatModelsProbe enabled={false} />);
      await Promise.resolve();
    });

    expect(container.textContent).toContain(":auto:");
  });

  it("keeps a persisted auto selection unset", async () => {
    window.localStorage.setItem(
      "legacy-reasoning-selection",
      JSON.stringify({ model: "claude-sonnet-5", effort: "auto" }),
    );

    await act(async () => {
      root.render(
        <ChatModelsProbe
          enabled={false}
          storageKey="legacy-reasoning-selection"
        />,
      );
      await Promise.resolve();
    });

    expect(container.textContent).toContain("claude-sonnet-5:auto:");
  });

  it("upgrades a persisted GPT selection to the newest model in that engine", async () => {
    const storageKey = "legacy-gpt-model-selection";
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        engine: "ai-sdk:openai",
        model: "gpt-5.6-luna",
        effort: "high",
      }),
    );
    stubCatalog({
      engines: [
        {
          name: "ai-sdk:openai",
          label: "OpenAI",
          supportedModels: ["gpt-6-luna"],
          requiredEnvVars: ["OPENAI_API_KEY"],
        },
      ],
      configuredKeys: ["OPENAI_API_KEY"],
      current: { engine: "ai-sdk:openai", model: "gpt-5.6-luna" },
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey={storageKey} />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("gpt-6-luna");
    expect(
      JSON.parse(window.localStorage.getItem(storageKey) ?? "{}").model,
    ).toBe("gpt-6-luna");
  });

  it.each([
    ["claude-sonnet-5", "claude-sonnet-5-5"],
    ["gpt-6.1-sol", "gpt-6-1-sol"],
    ["gemini-3-7-flash", "gemini-3-8-flash"],
  ])(
    "upgrades a persisted Builder model alias from %s to %s",
    async (model, expected) => {
      const storageKey = "legacy-builder-model-selection";
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ engine: "builder", model, effort: "high" }),
      );
      stubCatalog({
        builderConnected: true,
        engines: [
          {
            name: "builder",
            label: "Builder.io Gateway",
            supportedModels: [expected],
            requiredEnvVars: ["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"],
          },
        ],
      });

      await act(async () => {
        root.render(<ChatModelsProbe enabled storageKey={storageKey} />);
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(
        container.querySelector('[data-testid="probe-selected-model"]')
          ?.textContent,
      ).toBe(expected);
      expect(
        JSON.parse(window.localStorage.getItem(storageKey) ?? "{}"),
      ).toEqual({ engine: "builder", model: expected, effort: "high" });
    },
  );

  it("keeps a supported Anthropic model when a Builder alias is newer", async () => {
    const storageKey = "byok-claude-model-selection";
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        engine: "anthropic",
        model: "claude-sonnet-5",
        effort: "high",
      }),
    );
    stubCatalog({
      configuredKeys: ["ANTHROPIC_API_KEY"],
      engines: [
        {
          name: "anthropic",
          label: "Anthropic",
          supportedModels: ["claude-sonnet-5", "claude-sonnet-5-5"],
          requiredEnvVars: ["ANTHROPIC_API_KEY"],
        },
      ],
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey={storageKey} />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("claude-sonnet-5");
    expect(JSON.parse(window.localStorage.getItem(storageKey) ?? "{}")).toEqual(
      { engine: "anthropic", model: "claude-sonnet-5", effort: "high" },
    );
  });

  it("upgrades a saved OpenRouter GPT model when its catalog lists the newer version", async () => {
    const storageKey = "legacy-openrouter-gpt-model-selection";
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        engine: "ai-sdk:openrouter",
        model: "openai/gpt-5.6-luna",
        effort: "high",
      }),
    );
    stubCatalog({
      engines: [
        {
          name: "ai-sdk:openrouter",
          label: "OpenRouter",
          supportedModels: ["openai/gpt-5.6-luna", "openai/gpt-6-luna"],
          preserveCustomModels: true,
          requiredEnvVars: ["OPENROUTER_API_KEY"],
        },
      ],
      configuredKeys: ["OPENROUTER_API_KEY"],
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey={storageKey} />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("openai/gpt-6-luna");
    expect(JSON.parse(window.localStorage.getItem(storageKey) ?? "{}")).toEqual(
      {
        engine: "ai-sdk:openrouter",
        model: "openai/gpt-6-luna",
        effort: "high",
      },
    );
  });

  it("keeps a saved OpenRouter GPT model when its checked catalog lacks an upgrade", async () => {
    const storageKey = "checked-openrouter-gpt-model-selection";
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        engine: "ai-sdk:openrouter",
        model: "openai/gpt-5.6-luna",
        effort: "high",
      }),
    );
    stubCatalog({
      engines: [
        {
          name: "ai-sdk:openrouter",
          label: "OpenRouter",
          supportedModels: ["openai/gpt-5.6-luna"],
          modelSelection: { state: "selected", scope: "user" },
          preserveCustomModels: true,
          requiredEnvVars: ["OPENROUTER_API_KEY"],
        },
      ],
      configuredKeys: ["OPENROUTER_API_KEY"],
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey={storageKey} />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("openai/gpt-5.6-luna");
    expect(
      JSON.parse(window.localStorage.getItem(storageKey) ?? "{}").model,
    ).toBe("openai/gpt-5.6-luna");
  });

  it("preserves an explicit custom model for its OpenAI-compatible endpoint", async () => {
    const storageKey = "custom-gateway-model-selection";
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        engine: "ai-sdk:openai",
        model: "acme/custom-chat-v2",
        effort: "high",
      }),
    );
    stubCatalog({
      engines: [
        {
          name: "ai-sdk:openai",
          label: "OpenAI",
          supportedModels: ["gpt-6-luna"],
          preserveCustomModels: true,
          requiredEnvVars: ["OPENAI_API_KEY"],
        },
      ],
      configuredKeys: ["OPENAI_API_KEY"],
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey={storageKey} />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("acme/custom-chat-v2");
    expect(
      JSON.parse(window.localStorage.getItem(storageKey) ?? "{}"),
    ).toMatchObject({
      engine: "ai-sdk:openai",
      model: "acme/custom-chat-v2",
    });
  });

  it("upgrades an unscoped legacy model only through a configured engine", async () => {
    const storageKey = "legacy-gpt-model-without-engine";
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ model: "gpt-5.6-luna", effort: "high" }),
    );
    stubCatalog({
      builderConnected: true,
      engines: [
        {
          name: "builder",
          label: "Builder.io Gateway",
          supportedModels: ["gpt-6-luna"],
          requiredEnvVars: ["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"],
        },
        {
          name: "ai-sdk:openai",
          label: "OpenAI",
          supportedModels: ["gpt-6-luna"],
          requiredEnvVars: ["OPENAI_API_KEY"],
        },
      ],
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey={storageKey} />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("gpt-6-luna");
    expect(
      JSON.parse(window.localStorage.getItem(storageKey) ?? "{}"),
    ).toMatchObject({
      engine: "builder",
      model: "gpt-6-luna",
    });
  });

  it("persists the configured engine inferred for an unchanged unscoped model", async () => {
    const storageKey = "legacy-model-without-engine";
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ model: "claude-sonnet-5", effort: "high" }),
    );
    stubCatalog({
      engines: [
        {
          name: "anthropic",
          label: "Claude",
          supportedModels: ["claude-sonnet-5"],
          requiredEnvVars: ["ANTHROPIC_API_KEY"],
        },
      ],
      configuredKeys: ["ANTHROPIC_API_KEY"],
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey={storageKey} />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(JSON.parse(window.localStorage.getItem(storageKey) ?? "{}")).toEqual(
      {
        engine: "anthropic",
        model: "claude-sonnet-5",
        effort: "high",
      },
    );
  });

  it("upgrades an unscoped legacy model through one custom endpoint candidate", async () => {
    const storageKey = "legacy-custom-model-without-engine";
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ model: "gpt-5.6-luna", effort: "high" }),
    );
    stubCatalog({
      engines: [
        {
          name: "ai-sdk:openai",
          label: "OpenAI",
          supportedModels: ["gpt-6-luna"],
          preserveCustomModels: true,
          requiredEnvVars: ["OPENAI_API_KEY"],
        },
      ],
      configuredKeys: ["OPENAI_API_KEY"],
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey={storageKey} />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("gpt-6-luna");
    expect(JSON.parse(window.localStorage.getItem(storageKey) ?? "{}")).toEqual(
      {
        engine: "ai-sdk:openai",
        model: "gpt-6-luna",
        effort: "high",
      },
    );
  });

  it("does not infer an unscoped custom model across multiple gateway groups", async () => {
    const storageKey = "legacy-ambiguous-custom-model";
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ model: "acme/custom-chat-v2", effort: "high" }),
    );
    stubCatalog({
      engines: [
        {
          name: "ai-sdk:openai",
          label: "OpenAI",
          supportedModels: ["gpt-6-luna"],
          preserveCustomModels: true,
          requiredEnvVars: ["OPENAI_API_KEY"],
        },
        {
          name: "ai-sdk:openrouter",
          label: "OpenRouter",
          supportedModels: ["gpt-6-luna"],
          preserveCustomModels: true,
          requiredEnvVars: ["OPENROUTER_API_KEY"],
        },
      ],
      configuredKeys: ["OPENAI_API_KEY", "OPENROUTER_API_KEY"],
      current: { engine: "ai-sdk:openai", model: "gpt-6-luna" },
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey={storageKey} />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("gpt-6-luna");
    expect(JSON.parse(window.localStorage.getItem(storageKey) ?? "{}")).toEqual(
      {
        engine: "ai-sdk:openai",
        model: "gpt-6-luna",
        effort: "high",
      },
    );
  });

  it("keeps a saved Builder model across a reload that finds it missing from the catalog", async () => {
    const storageKey = "deepseek-reload-selection";
    const saved = {
      engine: "builder",
      model: "deepseek-v4-pro",
      effort: "auto",
    };
    window.localStorage.setItem(storageKey, JSON.stringify(saved));
    const mount = async (supportedModels: string[]) => {
      invalidateClientStatusRequests();
      stubCatalog({
        builderConnected: true,
        engines: [
          {
            name: "builder",
            label: "Builder.io Gateway",
            defaultModel: "gpt-6-luna",
            supportedModels,
            modelSelection: { state: "selected" },
            requiredEnvVars: ["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"],
          },
        ],
        current: { engine: "builder", model: "gpt-6-luna" },
      });
      await act(async () => {
        root.render(<ChatModelsProbe enabled storageKey={storageKey} />);
        await Promise.resolve();
        await Promise.resolve();
      });
    };
    const selectedModel = () =>
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent;

    await mount(["gpt-6-luna"]);
    expect(selectedModel()).toBe("gpt-6-luna");
    await act(async () => root.unmount());
    root = createRoot(container);

    await mount(["gpt-6-luna", "deepseek-v4-pro"]);

    expect(selectedModel()).toBe("deepseek-v4-pro");
    expect(JSON.parse(window.localStorage.getItem(storageKey) ?? "{}")).toEqual(
      saved,
    );
  });

  it("replaces an unroutable default with a model the catalog can serve", async () => {
    stubCatalog({
      engines: [
        {
          name: "anthropic",
          label: "Claude",
          supportedModels: ["claude-sonnet-5", "claude-opus-4-8"],
          requiredEnvVars: ["ANTHROPIC_API_KEY"],
        },
      ],
      configuredKeys: ["ANTHROPIC_API_KEY"],
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey="routable-selection" />);
    });
    await act(async () => {
      await Promise.resolve();
    });

    const selected = container.querySelector(
      '[data-testid="probe-selected-model"]',
    )?.textContent;
    expect(selected).not.toBe("gpt-5-6-luna");
    expect(["claude-sonnet-5", "claude-opus-4-8"]).toContain(selected);
  });

  it("starts on the app's default model and effort, not the first one listed", async () => {
    stubCatalog({
      engines: [
        {
          name: "anthropic",
          label: "Claude",
          supportedModels: ["claude-haiku-5-5", "claude-sonnet-5-5"],
          requiredEnvVars: ["ANTHROPIC_API_KEY"],
        },
      ],
      configuredKeys: ["ANTHROPIC_API_KEY"],
      current: { engine: "anthropic", model: "claude-sonnet-5-5" },
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey="app-default" />);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("claude-sonnet-5-5");
    expect(container.querySelector("button")?.textContent).toContain(
      "claude-sonnet-5-5:auto:",
    );
  });

  it("refreshes the active picker catalog after engine configuration changes", async () => {
    const engines: unknown[] = [
      {
        name: "anthropic",
        label: "Claude",
        supportedModels: ["claude-sonnet-5"],
        requiredEnvVars: ["ANTHROPIC_API_KEY"],
      },
    ];
    actionMocks.callAction.mockImplementation(async () => ({ engines }));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.includes("env-status")) {
          return Response.json([
            { key: "ANTHROPIC_API_KEY", configured: true },
          ]);
        }
        if (url.includes("builder/status")) {
          return Response.json({ configured: false });
        }
        return new Response("{}");
      }),
    );

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey="lab-catalog-refresh" />);
      await Promise.resolve();
      await Promise.resolve();
    });

    const catalog = container.querySelector(
      '[data-testid="probe-catalog-state"]',
    );
    expect(catalog?.textContent).toBe("anthropic:true");

    engines.push({
      name: "chatgpt-subscription",
      label: "ChatGPT plan access",
      supportedModels: ["gpt-5.6-sol"],
      requiredEnvVars: [],
    });
    await act(async () => {
      window.dispatchEvent(new CustomEvent("agent-engine:configured-changed"));
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(catalog?.textContent).toBe(
      "anthropic:true,chatgpt-subscription:true",
    );
  });

  it("clears the selection when the catalog can route nothing", async () => {
    stubCatalog({ engines: [] });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey="empty-catalog" />);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("");
  });

  it("requires an explicit replacement when a stored provider model is unavailable", async () => {
    const storageKey = "comment-ai-model-selection";
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        engine: "builder",
        model: "gpt-retired",
        effort: "high",
      }),
    );
    stubCatalog({
      engines: [
        {
          name: "anthropic",
          label: "Claude",
          supportedModels: ["claude-sonnet-5"],
          requiredEnvVars: ["ANTHROPIC_API_KEY"],
        },
        {
          name: "ai-sdk:openai",
          label: "OpenAI",
          supportedModels: ["gpt-5.6-sol"],
          requiredEnvVars: ["OPENAI_API_KEY"],
        },
      ],
      configuredKeys: ["ANTHROPIC_API_KEY"],
    });

    await act(async () => {
      root.render(
        <ChatModelsProbe
          enabled
          storageKey={storageKey}
          unavailableSelectionPolicy="require-explicit"
        />,
      );
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selected-model"]')
        ?.textContent,
    ).toBe("");
    expect(
      container.querySelector('[data-testid="probe-selection-ready"]')
        ?.textContent,
    ).toBe("false");
    expect(
      container.querySelector('[data-testid="probe-unavailable-selection"]')
        ?.textContent,
    ).toBe("builder:gpt-retired");
    expect(
      container.querySelector('[data-testid="probe-configured-catalog"]')
        ?.textContent,
    ).toBe("Claude:anthropic:claude-sonnet-5");
    expect(JSON.parse(window.localStorage.getItem(storageKey) ?? "{}")).toEqual(
      {
        engine: "builder",
        model: "gpt-retired",
        effort: "high",
      },
    );

    await act(async () => {
      container.querySelector<HTMLButtonElement>("button")?.click();
      await Promise.resolve();
    });
    expect(
      container.querySelector('[data-testid="probe-unavailable-selection"]')
        ?.textContent,
    ).toBe("builder:gpt-retired");

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="probe-change-model"]')
        ?.click();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-selection-ready"]')
        ?.textContent,
    ).toBe("true");
    expect(
      container.querySelector('[data-testid="probe-unavailable-selection"]')
        ?.textContent,
    ).toBe("");
  });

  it("offers the default engine's model while a stored choice is unavailable", async () => {
    const storageKey = "comment-ai-model-selection";
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ engine: "builder", model: "gpt-retired" }),
    );
    stubCatalog({
      engines: [
        {
          name: "anthropic",
          label: "Claude",
          supportedModels: ["claude-sonnet-5"],
          requiredEnvVars: ["ANTHROPIC_API_KEY"],
        },
        {
          name: "ai-sdk:openrouter",
          label: "OpenRouter",
          supportedModels: ["claude-sonnet-5"],
          requiredEnvVars: ["OPENROUTER_API_KEY"],
        },
      ],
      configuredKeys: ["ANTHROPIC_API_KEY", "OPENROUTER_API_KEY"],
      current: { engine: "ai-sdk:openrouter", model: "claude-sonnet-5" },
    });

    await act(async () => {
      root.render(
        <ChatModelsProbe
          enabled
          storageKey={storageKey}
          unavailableSelectionPolicy="require-explicit"
        />,
      );
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-unavailable-selection"]')
        ?.textContent,
    ).toBe("builder:gpt-retired");
    expect(
      container.querySelector('[data-testid="probe-default-selection"]')
        ?.textContent,
    ).toBe("ai-sdk:openrouter:claude-sonnet-5");
  });

  it("replaces the static Ollama suggestion list with the server's installed models", async () => {
    actionMocks.callAction.mockResolvedValue({
      engines: [
        {
          name: "ai-sdk:ollama",
          label: "Ollama",
          supportedModels: ["llama3.1", "llama3.2", "mistral", "codestral"],
          requiredEnvVars: [],
        },
      ],
      current: { engine: "ai-sdk:ollama", model: "llama3.1" },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.includes("env-status")) return Response.json([]);
        if (url.includes("builder/status")) {
          return Response.json({ configured: false });
        }
        if (url.includes("ollama-models")) {
          return Response.json({
            ok: true,
            models: ["qwen3.8-code-131k:latest", "mistral:latest"],
          });
        }
        return new Response("{}");
      }),
    );

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey="ollama-live-models" />);
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-ollama-models"]')
        ?.textContent,
    ).toBe("qwen3.8-code-131k:latest,mistral:latest");
  });

  it("keeps checked Ollama models instead of probing installed ones", async () => {
    actionMocks.callAction.mockResolvedValue({
      engines: [
        {
          name: "ai-sdk:ollama",
          label: "Ollama",
          supportedModels: ["mistral:latest"],
          modelSelection: { state: "selected", scope: "user" },
          requiredEnvVars: [],
        },
      ],
      current: { engine: "ai-sdk:ollama", model: "mistral:latest" },
    });
    const fetchMock = vi.fn(async (input: unknown) => {
      const url = String(input);
      if (url.includes("env-status")) return Response.json([]);
      if (url.includes("builder/status")) {
        return Response.json({ configured: false });
      }
      if (url.includes("ollama-models")) {
        return Response.json({
          ok: true,
          models: ["qwen3.8-code-131k:latest", "mistral:latest"],
        });
      }
      return new Response("{}");
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey="ollama-checked" />);
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="probe-ollama-models"]')
        ?.textContent,
    ).toBe("mistral:latest");
    expect(
      fetchMock.mock.calls.some(([input]) =>
        String(input).includes("ollama-models"),
      ),
    ).toBe(false);
  });

  it("keeps the last model readiness when status refresh is unavailable", async () => {
    stubCatalog({
      engines: [
        {
          name: "anthropic",
          label: "Claude",
          supportedModels: ["claude-sonnet-5"],
          requiredEnvVars: ["ANTHROPIC_API_KEY"],
        },
      ],
      configuredKeys: ["ANTHROPIC_API_KEY"],
    });

    await act(async () => {
      root.render(<ChatModelsProbe enabled storageKey="stable-catalog" />);
      await Promise.resolve();
      await Promise.resolve();
    });
    const catalog = container.querySelector(
      '[data-testid="probe-catalog-state"]',
    );
    expect(catalog?.textContent).toBe("anthropic:true");

    invalidateClientStatusRequests();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("down"))),
    );
    await act(async () => {
      container.querySelector<HTMLButtonElement>("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(catalog?.textContent).toBe("anthropic:true");
  });

  it("reports an initially unavailable catalog and recovers on refresh", async () => {
    vi.useFakeTimers();
    try {
      stubCatalog({ engines: [] });
      actionMocks.callAction.mockRejectedValue(new Error("unavailable"));
      await act(async () => {
        root.render(<ChatModelsProbe enabled />);
        await Promise.resolve();
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1250);
      });
      expect(
        container.querySelector('[data-testid="probe-catalog-unavailable"]')
          ?.textContent,
      ).toBe("true");
      expect(
        container.querySelector('[data-testid="probe-catalog-state"]')
          ?.textContent,
      ).toBe("");

      stubCatalog({ engines: [] });
      await act(async () => {
        container.querySelector<HTMLButtonElement>("button")?.click();
        await Promise.resolve();
      });
      expect(
        container.querySelector('[data-testid="probe-catalog-unavailable"]')
          ?.textContent,
      ).toBe("false");
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ["engine", "empty"],
    ["readiness", "populated"],
  ])(
    "reports exhausted %s discovery failures and retains the last catalog until %s recovery",
    async (failure, recovery) => {
      vi.useFakeTimers();
      try {
        stubCatalog({
          engines: [
            {
              name: "anthropic",
              label: "Claude",
              supportedModels: ["claude-sonnet-5"],
              requiredEnvVars: ["ANTHROPIC_API_KEY"],
            },
          ],
          configuredKeys: ["ANTHROPIC_API_KEY"],
        });
        await act(async () => {
          root.render(<ChatModelsProbe enabled />);
          await Promise.resolve();
        });
        const unavailable = container.querySelector(
          '[data-testid="probe-catalog-unavailable"]',
        );
        const loading = container.querySelector(
          '[data-testid="probe-loading"]',
        );
        const catalog = container.querySelector(
          '[data-testid="probe-catalog-state"]',
        );
        expect(catalog?.textContent).toBe("anthropic:true");
        expect(unavailable?.textContent).toBe("false");

        invalidateClientStatusRequests();
        if (failure === "engine") {
          actionMocks.callAction.mockRejectedValue(new Error("unavailable"));
        } else {
          vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response("unavailable", { status: 503 })),
          );
        }
        await act(async () => {
          container.querySelector<HTMLButtonElement>("button")?.click();
          await Promise.resolve();
        });
        expect(loading?.textContent).toBe("true");
        expect(unavailable?.textContent).toBe("false");
        await act(async () => {
          await vi.advanceTimersByTimeAsync(250);
        });
        expect(loading?.textContent).toBe("true");
        expect(unavailable?.textContent).toBe("false");
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000);
        });
        expect(loading?.textContent).toBe("false");
        expect(unavailable?.textContent).toBe("true");
        expect(catalog?.textContent).toBe("anthropic:true");

        invalidateClientStatusRequests();
        let resolveEngines: (value: { engines: unknown[] }) => void = () => {};
        const recoveredEngines =
          recovery === "empty"
            ? []
            : [
                {
                  name: "anthropic",
                  label: "Claude",
                  supportedModels: ["claude-sonnet-5"],
                  requiredEnvVars: ["ANTHROPIC_API_KEY"],
                },
              ];
        stubCatalog({
          engines: recoveredEngines,
          configuredKeys: ["ANTHROPIC_API_KEY"],
        });
        actionMocks.callAction.mockImplementation(
          () =>
            new Promise((resolve) => {
              resolveEngines = resolve;
            }),
        );
        await act(async () => {
          container.querySelector<HTMLButtonElement>("button")?.click();
          await Promise.resolve();
        });
        expect(unavailable?.textContent).toBe("false");
        expect(loading?.textContent).toBe("true");
        expect(catalog?.textContent).toBe("anthropic:true");
        await act(async () => {
          resolveEngines({ engines: recoveredEngines });
          await Promise.resolve();
        });
        expect(loading?.textContent).toBe("false");
        expect(unavailable?.textContent).toBe("false");
        expect(catalog?.textContent).toBe(
          recovery === "empty" ? "" : "anthropic:true",
        );
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it("clears unavailable status when discovery is disabled", async () => {
    vi.useFakeTimers();
    try {
      actionMocks.callAction.mockRejectedValue(new Error("unavailable"));
      await act(async () => {
        root.render(<ChatModelsProbe enabled />);
        await Promise.resolve();
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1250);
      });
      expect(
        container.querySelector('[data-testid="probe-catalog-unavailable"]')
          ?.textContent,
      ).toBe("true");
      await act(async () => {
        root.render(<ChatModelsProbe enabled={false} />);
      });
      expect(
        container.querySelector('[data-testid="probe-catalog-unavailable"]')
          ?.textContent,
      ).toBe("false");
      expect(
        container.querySelector('[data-testid="probe-loading"]')?.textContent,
      ).toBe("false");
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports malformed catalog processing without treating it as a transient fetch failure", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      stubCatalog({
        engines: [
          {
            name: "anthropic",
            label: "Claude",
            supportedModels: ["claude-sonnet-5"],
            requiredEnvVars: ["ANTHROPIC_API_KEY"],
          },
        ],
        configuredKeys: ["ANTHROPIC_API_KEY"],
      });
      await act(async () => {
        root.render(<ChatModelsProbe enabled />);
      });
      expect(
        container.querySelector('[data-testid="probe-catalog-state"]')
          ?.textContent,
      ).toBe("anthropic:true");

      actionMocks.callAction.mockResolvedValue({
        engines: [{ name: "anthropic", label: "Claude", supportedModels: 42 }],
      });
      await act(async () => {
        container.querySelector<HTMLButtonElement>("button")?.click();
      });
      expect(
        container.querySelector('[data-testid="probe-catalog-unavailable"]')
          ?.textContent,
      ).toBe("true");
      expect(
        container.querySelector('[data-testid="probe-loading"]')?.textContent,
      ).toBe("false");
      expect(
        container.querySelector('[data-testid="probe-catalog-state"]')
          ?.textContent,
      ).toBe("anthropic:true");
      expect(error).toHaveBeenCalledWith(
        "[agent-chat] model catalog processing failed",
        expect.any(Error),
      );
    } finally {
      error.mockRestore();
    }
  });

  it("retries model discovery after a transient readiness failure", async () => {
    vi.useFakeTimers();
    try {
      actionMocks.callAction.mockResolvedValue({
        engines: [
          {
            name: "anthropic",
            label: "Claude",
            supportedModels: ["claude-sonnet-5"],
            requiredEnvVars: ["ANTHROPIC_API_KEY"],
          },
        ],
      });
      let environmentAttempts = 0;
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: unknown) => {
          const url = String(input);
          if (url.includes("env-status")) {
            environmentAttempts += 1;
            if (environmentAttempts === 1) {
              return new Response("temporarily unavailable", { status: 503 });
            }
            return Response.json([
              { key: "ANTHROPIC_API_KEY", configured: true },
            ]);
          }
          if (url.includes("builder/status")) {
            return Response.json({ configured: false });
          }
          return new Response("{}");
        }),
      );

      await act(async () => {
        root.render(<ChatModelsProbe enabled storageKey="retry-selection" />);
        await Promise.resolve();
      });
      expect(
        container.querySelector('[data-testid="probe-catalog-state"]')
          ?.textContent,
      ).toBe("");

      await act(async () => {
        await vi.advanceTimersByTimeAsync(250);
      });

      expect(environmentAttempts).toBe(2);
      expect(
        container.querySelector('[data-testid="probe-catalog-state"]')
          ?.textContent,
      ).toBe("anthropic:true");
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports a catalog that stays unreadable as an error, not an empty list", async () => {
    vi.useFakeTimers();
    try {
      actionMocks.callAction.mockResolvedValue({
        engines: [
          {
            name: "anthropic",
            label: "Claude",
            supportedModels: ["claude-sonnet-5"],
            requiredEnvVars: ["ANTHROPIC_API_KEY"],
          },
        ],
      });
      let statusDown = true;
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: unknown) => {
          const url = String(input);
          if (statusDown) return new Response("down", { status: 503 });
          if (url.includes("env-status")) {
            return Response.json([
              { key: "ANTHROPIC_API_KEY", configured: true },
            ]);
          }
          if (url.includes("builder/status")) {
            return Response.json({ configured: false });
          }
          return new Response("{}");
        }),
      );
      const loadState = () =>
        container.querySelector('[data-testid="probe-load-state"]')
          ?.textContent;
      const catalogState = () =>
        container.querySelector('[data-testid="probe-catalog-state"]')
          ?.textContent;

      await act(async () => {
        root.render(<ChatModelsProbe enabled storageKey="unreadable" />);
        await Promise.resolve();
      });
      expect(loadState()).toBe("loading");

      await act(async () => {
        await vi.advanceTimersByTimeAsync(250);
      });
      expect(loadState()).toBe("loading");

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1_000);
      });
      expect(loadState()).toBe("error");
      expect(catalogState()).toBe("");

      statusDown = false;
      await act(async () => {
        window.dispatchEvent(new Event("agent-engine:configured-changed"));
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(loadState()).toBe("loaded");
      expect(catalogState()).toBe("anthropic:true");
    } finally {
      vi.useRealTimers();
    }
  });

  it("syncs same-page model changes between hooks sharing a storage key", async () => {
    await act(async () => {
      root.render(
        <>
          <ChatModelsProbe
            enabled={false}
            id="first"
            storageKey="shared-model-selection"
          />
          <ChatModelsProbe
            enabled={false}
            id="second"
            storageKey="shared-model-selection"
          />
        </>,
      );
      await Promise.resolve();
    });

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="first-change-model"]')
        ?.click();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="second-selected-model"]')
        ?.textContent,
    ).toBe("claude-sonnet-5");
  });
});
