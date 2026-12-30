import { describe, expect, it } from "vitest";

import {
  AI_SDK_MODEL_CONFIG,
  ANTHROPIC_MODEL_CONFIG,
  BUILDER_MODEL_CONFIG,
} from "./model-config.js";
import {
  getBuilderModelOptionLabel,
  getModelOptionLabel,
  normalizeModelForEngine,
  upgradeBuilderModelAlias,
  upgradeModelForProvider,
} from "./model-version.js";

describe("upgradeBuilderModelAlias", () => {
  it("moves retired Builder IDs to the current catalog entries", () => {
    expect(
      upgradeBuilderModelAlias(
        "claude-haiku-4-5",
        BUILDER_MODEL_CONFIG.supportedModels,
      ),
    ).toBe("claude-haiku-5-5");
    expect(
      upgradeBuilderModelAlias(
        "claude-sonnet-5",
        BUILDER_MODEL_CONFIG.supportedModels,
      ),
    ).toBe("claude-sonnet-5-5");
    expect(
      upgradeBuilderModelAlias(
        "gpt-6.1-sol",
        BUILDER_MODEL_CONFIG.supportedModels,
      ),
    ).toBe("gpt-6-2-sol");
    expect(
      upgradeBuilderModelAlias(
        "gemini-3-7-flash",
        BUILDER_MODEL_CONFIG.supportedModels,
      ),
    ).toBe("gemini-4-hydrogen");
    expect(
      upgradeBuilderModelAlias(
        "gemini-3-1-pro",
        BUILDER_MODEL_CONFIG.supportedModels,
      ),
    ).toBe("gemini-4-argon");
  });

  it("leaves an alias unchanged when its replacement is unavailable", () => {
    expect(upgradeBuilderModelAlias("claude-haiku-4-5", [])).toBeUndefined();
    expect(
      upgradeBuilderModelAlias("unknown-model", ["unknown-model"]),
    ).toBeUndefined();
  });
});

describe("upgradeModelForProvider", () => {
  it("applies outdated-id aliases for every provider that serves the replacement", () => {
    const supportedModels = ["claude-sonnet-5-5"];

    expect(
      upgradeModelForProvider("claude-sonnet-5", supportedModels, "builder"),
    ).toBe("claude-sonnet-5-5");
    expect(
      upgradeModelForProvider("claude-sonnet-5", supportedModels, "anthropic"),
    ).toBe("claude-sonnet-5-5");
    expect(
      upgradeModelForProvider("claude-sonnet-5", ["gpt-6-luna"], "openai"),
    ).toBeUndefined();
  });

  it("keeps an id a non-Builder provider still supports", () => {
    expect(
      upgradeModelForProvider(
        "claude-opus-4-8",
        ANTHROPIC_MODEL_CONFIG.supportedModels,
        "anthropic",
      ),
    ).toBeUndefined();
  });

  it("upgrades retired OpenRouter model aliases for saved selections", () => {
    const supportedModels = ["openai/gpt-6-luna", "x-ai/grok-build-0.1"];

    expect(
      upgradeModelForProvider(
        "x-ai/grok-code-fast-1",
        supportedModels,
        "ai-sdk:openrouter",
      ),
    ).toBe("x-ai/grok-build-0.1");
    expect(
      upgradeModelForProvider(
        "x-ai/grok-code-fast-1",
        AI_SDK_MODEL_CONFIG.anthropic.supportedModels,
        "ai-sdk:anthropic",
      ),
    ).toBeUndefined();
  });

  it("moves saved Groq selections by provider name as well as engine name", () => {
    const supportedModels = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];

    expect(
      upgradeModelForProvider("llama3-8b-8192", supportedModels, "groq"),
    ).toBe("openai/gpt-oss-20b");
    expect(
      upgradeModelForProvider("llama3-8b-8192", supportedModels, "openrouter"),
    ).toBeUndefined();
  });
});

describe("normalizeModelForEngine", () => {
  it("moves the retired OpenRouter Grok ID to the current model while preserving custom IDs", () => {
    const engine = {
      name: "ai-sdk:openrouter",
      defaultModel: "openai/gpt-6-luna",
      supportedModels: ["openai/gpt-6-luna", "x-ai/grok-build-0.1"],
      preserveCustomModels: true,
    };

    expect(normalizeModelForEngine(engine, "x-ai/grok-code-fast-1")).toBe(
      "x-ai/grok-build-0.1",
    );
    expect(normalizeModelForEngine(engine, "custom/provider-model")).toBe(
      "custom/provider-model",
    );
  });

  const anthropicEngine = {
    name: "anthropic",
    ...ANTHROPIC_MODEL_CONFIG,
    acceptsCustomModels: true,
  };

  it("upgrades an outdated Claude id on the Anthropic engine", () => {
    expect(normalizeModelForEngine(anthropicEngine, "claude-sonnet-5")).toBe(
      "claude-sonnet-5-5",
    );
    expect(
      normalizeModelForEngine(
        { ...anthropicEngine, name: "ai-sdk:anthropic" },
        "claude-sonnet-5",
      ),
    ).toBe("claude-sonnet-5-5");
  });

  it("keeps a Claude id the Anthropic engine still supports", () => {
    expect(normalizeModelForEngine(anthropicEngine, "claude-opus-4-8")).toBe(
      "claude-opus-4-8",
    );
  });

  it("keeps unknown custom ids on engines that accept custom models", () => {
    expect(
      normalizeModelForEngine(anthropicEngine, "claude-next-preview"),
    ).toBe("claude-next-preview");
    expect(normalizeModelForEngine(anthropicEngine, "claude-sonnet-5-6")).toBe(
      "claude-sonnet-5-6",
    );
  });

  it("upgrades the outdated dotted GPT Luna id on OpenAI engines", () => {
    const openAiEngine = {
      name: "ai-sdk:openai",
      ...AI_SDK_MODEL_CONFIG.openai,
    };
    const endpointEngine = { ...openAiEngine, preserveCustomModels: true };

    expect(normalizeModelForEngine(openAiEngine, "gpt-5.6-luna")).toBe(
      "gpt-6-luna",
    );
    expect(normalizeModelForEngine(endpointEngine, "gpt-5.6-luna")).toBe(
      "gpt-6-luna",
    );
    expect(normalizeModelForEngine(endpointEngine, "gpt-5.6-sol")).toBe(
      "gpt-6.1-sol",
    );
    expect(normalizeModelForEngine(endpointEngine, "gpt-5.6-terra")).toBe(
      "gpt-5.6-terra",
    );
    expect(normalizeModelForEngine(endpointEngine, "deepseek-chat")).toBe(
      "deepseek-chat",
    );
  });

  it("keeps Builder upgrading retired ids it still routes", () => {
    const builderEngine = { name: "builder", ...BUILDER_MODEL_CONFIG };

    expect(normalizeModelForEngine(builderEngine, "claude-sonnet-5")).toBe(
      "claude-sonnet-5-5",
    );
    expect(normalizeModelForEngine(builderEngine, "claude-opus-4-8")).toBe(
      "claude-opus-5-5",
    );
    expect(normalizeModelForEngine(builderEngine, "gpt-5.6-luna")).toBe(
      "gpt-6-luna",
    );
    expect(normalizeModelForEngine(builderEngine, "gpt-6.1-sol")).toBe(
      "gpt-6-2-sol",
    );
    expect(normalizeModelForEngine(builderEngine, "gemini-3-8-flash")).toBe(
      "gemini-4-hydrogen",
    );
    expect(normalizeModelForEngine(builderEngine, "deepseek-v4-pro")).toBe(
      BUILDER_MODEL_CONFIG.defaultModel,
    );
    expect(normalizeModelForEngine(builderEngine, "totally-removed")).toBe(
      "totally-removed",
    );
  });

  it("moves saved Groq models that Groq shut down to their replacements", () => {
    const groqEngine = {
      name: "ai-sdk:groq",
      defaultModel: "openai/gpt-oss-120b",
      supportedModels: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"],
      acceptsCustomModels: true,
    };

    expect(normalizeModelForEngine(groqEngine, "llama-3.3-70b-versatile")).toBe(
      "openai/gpt-oss-120b",
    );
    expect(normalizeModelForEngine(groqEngine, "llama-3.1-8b-instant")).toBe(
      "openai/gpt-oss-20b",
    );
    expect(normalizeModelForEngine(groqEngine, "llama3-8b-8192")).toBe(
      "openai/gpt-oss-20b",
    );
    expect(normalizeModelForEngine(groqEngine, "qwen/qwen3-32b")).toBe(
      "qwen/qwen3-32b",
    );
  });

  it("leaves Groq's retired ids alone on engines other than Groq", () => {
    const openRouterEngine = {
      name: "ai-sdk:openrouter",
      defaultModel: "openai/gpt-oss-120b",
      supportedModels: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"],
      acceptsCustomModels: true,
    };

    expect(
      normalizeModelForEngine(openRouterEngine, "llama-3.3-70b-versatile"),
    ).toBe("llama-3.3-70b-versatile");
    expect(
      normalizeModelForEngine(openRouterEngine, "llama-3.1-8b-instant"),
    ).toBe("llama-3.1-8b-instant");
  });
});

describe("getModelOptionLabel", () => {
  it("uses the selected engine when it can show the effective model", () => {
    expect(
      getModelOptionLabel("gpt-5.6-luna", {
        name: "anthropic",
        label: "Anthropic",
        defaultModel: "claude-sonnet-5-5",
        supportedModels: ["claude-sonnet-5-5"],
      }),
    ).toBe("GPT-5.6 Luna → Claude Sonnet 5.5 · Anthropic");
  });

  it("labels a saved Builder model it doesn't list as itself, since Builder runs it as-is", () => {
    expect(
      getModelOptionLabel("claude-fable-5", {
        name: "builder",
        label: "Builder.io Gateway",
        ...BUILDER_MODEL_CONFIG,
      }),
    ).toBe("Claude Fable 5");
    expect(getBuilderModelOptionLabel("gpt-6-3-sol")).toBe("GPT-6.3 Sol");
  });

  it("labels a retired Builder model as old → new, without an engine suffix", () => {
    expect(
      getModelOptionLabel("claude-haiku-4-5-20251001", {
        name: "builder",
        label: "Builder.io Gateway",
        ...BUILDER_MODEL_CONFIG,
      }),
    ).toBe("Claude Haiku 4.5 → Claude Haiku 5.5");
  });

  it("labels a model Anthropic supports as itself", () => {
    expect(
      getModelOptionLabel("claude-fable-5", {
        name: "anthropic",
        label: "Anthropic",
        defaultModel: "claude-sonnet-5-5",
        supportedModels: ["claude-fable-5", "claude-sonnet-5-5"],
      }),
    ).toBe("Claude Fable 5");
  });

  it("formats malformed GPT IDs without throwing", () => {
    expect(getModelOptionLabel("gpt-5--luna")).toBe("gpt-5--luna");
  });

  it("formats current provider-prefixed model IDs as friendly names", () => {
    expect(getModelOptionLabel("openai/gpt-5.5")).toBe("GPT-5.5");
    expect(getModelOptionLabel("google/gemini-3.1-pro-preview")).toBe(
      "Gemini 3.1 Pro",
    );
    expect(getModelOptionLabel("gemini-3.1-pro-preview")).toBe(
      "Gemini 3.1 Pro Preview",
    );
    expect(getModelOptionLabel("deepseek/deepseek-v4-pro")).toBe(
      "DeepSeek V4 Pro",
    );
    expect(getModelOptionLabel("qwen/qwen3-coder")).toBe("Qwen3 Coder");
    expect(getModelOptionLabel("x-ai/grok-4.7")).toBe("Grok 4.7");
    expect(getModelOptionLabel("tenant/custom-model")).toBe(
      "tenant/custom-model",
    );
  });
});
