import { describe, expect, it } from "vitest";

import {
  AGENT_MODEL_CONFIG,
  AI_SDK_MODEL_CONFIG,
  ANTHROPIC_MODEL_CONFIG,
  BUILDER_CLAUDE_SONNET_MODEL_ID,
  CURRENT_BUILDER_CLAUDE_MODEL_OPTIONS,
  BUILDER_MODEL_CONFIG,
  CLAUDE_SONNET_MODEL_ID,
  DEFAULT_ANTHROPIC_MODEL,
  DEFAULT_MODEL,
  DEFAULT_OPENAI_MODEL,
  getContextWindowForModel,
  getClaudeModelOptionLabel,
  getMaxOutputTokensForModel,
  resolveFallbackModel,
} from "./model-config.js";

describe("agent model config catalog", () => {
  it("assigns the current GPT-6 context window to newly supported IDs", () => {
    expect(getContextWindowForModel("gpt-6-sol")).toBe(1_050_000);
    expect(getContextWindowForModel("gpt-6-1-terra")).toBe(1_050_000);
  });

  it("uses the current public Builder gateway default", () => {
    expect(BUILDER_MODEL_CONFIG.defaultModel).toBe("gpt-6-luna");
    expect(BUILDER_MODEL_CONFIG.supportedModels).toContain("gpt-6-luna");
  });

  it("derives the OpenRouter default as openai/<openai-default>", () => {
    expect(AI_SDK_MODEL_CONFIG.openrouter.defaultModel).toBe(
      `openai/${DEFAULT_OPENAI_MODEL}`,
    );
    expect(AI_SDK_MODEL_CONFIG.openrouter.supportedModels).toContain(
      `openai/${DEFAULT_OPENAI_MODEL}`,
    );
  });

  it("offers the current Grok Build model through OpenRouter", () => {
    expect(AI_SDK_MODEL_CONFIG.openrouter.supportedModels).toContain(
      "x-ai/grok-build-0.1",
    );
    expect(AI_SDK_MODEL_CONFIG.openrouter.supportedModels).not.toContain(
      "x-ai/grok-code-fast-1",
    );
  });

  it("uses current Builder, OpenAI, and Anthropic defaults", () => {
    expect(DEFAULT_MODEL).toBe(BUILDER_MODEL_CONFIG.defaultModel);
    expect(DEFAULT_MODEL).toBe("gpt-6-luna");
    expect(DEFAULT_OPENAI_MODEL).toBe("gpt-6-luna");
    expect(DEFAULT_MODEL).not.toBe(DEFAULT_ANTHROPIC_MODEL);
    expect(DEFAULT_ANTHROPIC_MODEL).toBe("claude-sonnet-5-5");
    expect(ANTHROPIC_MODEL_CONFIG.defaultModel).toBe(DEFAULT_ANTHROPIC_MODEL);
  });

  it("re-exported constants point at the same catalog objects", () => {
    expect(BUILDER_MODEL_CONFIG).toBe(AGENT_MODEL_CONFIG.builder);
    expect(ANTHROPIC_MODEL_CONFIG).toBe(AGENT_MODEL_CONFIG.anthropic);
    expect(AI_SDK_MODEL_CONFIG).toBe(AGENT_MODEL_CONFIG.aiSdk);
  });

  it("includes every default model in its own supported list", () => {
    expect(BUILDER_MODEL_CONFIG.supportedModels).toContain(
      BUILDER_MODEL_CONFIG.defaultModel,
    );
    expect(ANTHROPIC_MODEL_CONFIG.supportedModels).toContain(
      ANTHROPIC_MODEL_CONFIG.defaultModel,
    );

    for (const [provider, cfg] of Object.entries(AI_SDK_MODEL_CONFIG)) {
      expect(
        cfg.supportedModels,
        `${provider} default not in supportedModels`,
      ).toContain(cfg.defaultModel);
    }
  });

  it("offers Gemini 3.8 Flash in the direct Google and OpenRouter catalogs", () => {
    expect(AI_SDK_MODEL_CONFIG.google.defaultModel).toBe("gemini-3.8-flash");
    expect(AI_SDK_MODEL_CONFIG.google.supportedModels).toContain(
      "gemini-3.8-flash",
    );
    expect(AI_SDK_MODEL_CONFIG.openrouter.supportedModels).toContain(
      "google/gemini-3.8-flash",
    );
  });

  it("offers Gemini 4 through the direct Google provider", () => {
    expect(AI_SDK_MODEL_CONFIG.google.supportedModels).toEqual(
      expect.arrayContaining([
        "gemini-4-carbon",
        "gemini-4-neon",
        "gemini-4-argon",
        "gemini-4-hydrogen",
      ]),
    );
    expect(AI_SDK_MODEL_CONFIG.google.defaultModel).toBe("gemini-3.8-flash");
  });

  it("recognizes the Gemini 4 context window", () => {
    expect(getContextWindowForModel("gemini-4-neon")).toBe(1_048_576);
    expect(getContextWindowForModel("google/gemini-4-carbon")).toBe(1_048_576);
  });

  it("exposes the expected ai-sdk providers each with a non-empty model list", () => {
    expect(Object.keys(AI_SDK_MODEL_CONFIG).sort()).toEqual(
      [
        "anthropic",
        "cohere",
        "google",
        "groq",
        "mistral",
        "ollama",
        "openai",
        "openrouter",
      ].sort(),
    );
    for (const cfg of Object.values(AI_SDK_MODEL_CONFIG)) {
      expect(cfg.supportedModels.length).toBeGreaterThan(0);
      expect(typeof cfg.defaultModel).toBe("string");
      expect(cfg.defaultModel.length).toBeGreaterThan(0);
    }
  });

  it("includes claude-fable-5 in direct Anthropic catalogs", () => {
    expect(ANTHROPIC_MODEL_CONFIG.supportedModels).toContain("claude-fable-5");
    expect(AI_SDK_MODEL_CONFIG.anthropic.supportedModels).toContain(
      "claude-fable-5",
    );
    expect(BUILDER_MODEL_CONFIG.supportedModels).not.toContain(
      "claude-fable-5",
    );
  });

  it("keeps Builder custom-agent choices within the Builder catalog", () => {
    expect(
      CURRENT_BUILDER_CLAUDE_MODEL_OPTIONS.map(({ value }) => value),
    ).toEqual(["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5"]);
    expect(ANTHROPIC_MODEL_CONFIG.supportedModels).toContain(
      "claude-fable-5-1",
    );
    expect(BUILDER_MODEL_CONFIG.supportedModels).not.toContain(
      "claude-fable-5-1",
    );
  });

  it("keeps claude-opus-4-8 in direct Anthropic catalogs only", () => {
    expect(ANTHROPIC_MODEL_CONFIG.supportedModels).toContain("claude-opus-4-8");
    expect(AI_SDK_MODEL_CONFIG.anthropic.supportedModels).toContain(
      "claude-opus-4-8",
    );
    expect(BUILDER_MODEL_CONFIG.supportedModels).not.toContain(
      "claude-opus-4-8",
    );
  });

  it("includes Claude Opus 5.5 in direct APIs and the Builder catalog", () => {
    expect(ANTHROPIC_MODEL_CONFIG.supportedModels).toContain("claude-opus-5-5");
    expect(AI_SDK_MODEL_CONFIG.anthropic.supportedModels).toContain(
      "claude-opus-5-5",
    );
    expect(AI_SDK_MODEL_CONFIG.openrouter.supportedModels).toContain(
      "anthropic/claude-opus-5.5",
    );
    expect(BUILDER_MODEL_CONFIG.supportedModels).toContain("claude-opus-5-5");
  });

  it("uses the current Sonnet 5.5 ID with direct Anthropic and Builder", () => {
    expect(ANTHROPIC_MODEL_CONFIG.defaultModel).toBe("claude-sonnet-5-5");
    expect(ANTHROPIC_MODEL_CONFIG.supportedModels).toContain(
      "claude-sonnet-5-5",
    );
    expect(AI_SDK_MODEL_CONFIG.openrouter.supportedModels).toContain(
      "anthropic/claude-sonnet-5.5",
    );
    expect(BUILDER_MODEL_CONFIG.supportedModels).toContain(
      BUILDER_CLAUDE_SONNET_MODEL_ID,
    );
    expect(BUILDER_CLAUDE_SONNET_MODEL_ID).toBe("claude-sonnet-5-5");
  });

  it("advertises current Builder model IDs instead of retired aliases", () => {
    expect(BUILDER_MODEL_CONFIG.supportedModels).toEqual([
      "auto",
      "claude-haiku-5-5",
      "claude-sonnet-5-5",
      "claude-opus-5-5",
      "gpt-5-4",
      "gpt-5-5",
      "gpt-5-4-mini",
      "gpt-6-2-sol",
      "gpt-6-1-terra",
      "gpt-6-luna",
      "gemini-4-hydrogen",
      "gemini-4-neon",
      "gemini-4-argon",
      "gemini-4-carbon",
      "gemini-3-5-flash-lite",
      "gemini-3-1-flash-lite",
      "grok-code-fast",
      "qwen3-coder",
      "kimi-k2-5",
      "deepseek-v4-1-flash",
      "deepseek-v3-1",
      "z-ai-glm-4-5",
      "z-ai-glm-5-1",
      "z-ai-glm-5-3-flash",
    ]);
    expect(BUILDER_MODEL_CONFIG.supportedModels).not.toContain(
      "deepseek-v4-pro",
    );
    expect(AI_SDK_MODEL_CONFIG.openrouter.supportedModels).toContain(
      "deepseek/deepseek-v4-pro",
    );
    expect(BUILDER_MODEL_CONFIG.supportedModels).not.toContain(
      "claude-opus-4-8",
    );
    expect(BUILDER_MODEL_CONFIG.supportedModels).not.toContain(
      "gemini-3-5-flash",
    );
    expect(BUILDER_MODEL_CONFIG.supportedModels).not.toContain("gpt-5-6-luna");
    expect(BUILDER_MODEL_CONFIG.supportedModels).toContain(
      "gemini-3-1-flash-lite",
    );
    expect(ANTHROPIC_MODEL_CONFIG.supportedModels).not.toContain(
      "claude-opus-4-7",
    );
    expect(AI_SDK_MODEL_CONFIG.anthropic.supportedModels).not.toContain(
      "claude-opus-4-7",
    );
  });

  it("keeps OpenAI-backed catalogs aligned to their curated model ids", () => {
    expect(
      (BUILDER_MODEL_CONFIG.supportedModels as readonly string[]).filter(
        (model) => model.startsWith("gpt-"),
      ),
    ).toEqual([
      "gpt-5-4",
      "gpt-5-5",
      "gpt-5-4-mini",
      "gpt-6-2-sol",
      "gpt-6-1-terra",
      "gpt-6-luna",
    ]);
    expect(AI_SDK_MODEL_CONFIG.openai.supportedModels).toEqual([
      "gpt-6-luna",
      "gpt-6.2-sol",
      "gpt-6.2-astra",
      "gpt-6.1-sol",
      "gpt-6-sol",
      "gpt-6.1-terra",
      "gpt-5.6-terra",
      "gpt-5.5",
      "gpt-5.4",
      "gpt-5.4-mini",
      "gpt-5.1-codex-mini",
    ]);
    expect(
      (
        AI_SDK_MODEL_CONFIG.openrouter.supportedModels as readonly string[]
      ).filter((model) => model.startsWith("openai/gpt-")),
    ).toEqual([
      "openai/gpt-6-luna",
      "openai/gpt-5.6-terra",
      "openai/gpt-6.2-sol",
      "openai/gpt-6.2-astra",
      "openai/gpt-6.1-sol",
      "openai/gpt-6-sol",
      "openai/gpt-6.1-terra",
      "openai/gpt-6-astra",
      "openai/gpt-6-astra-pro",
      "openai/gpt-5.5",
      "openai/gpt-5.4",
      "openai/gpt-5.4-mini",
      "openai/gpt-5.1-codex-mini",
    ]);
  });

  it("orders Anthropic catalogs from cheapest to most expensive", () => {
    expect(ANTHROPIC_MODEL_CONFIG.supportedModels).toEqual([
      "claude-haiku-5-5",
      "claude-haiku-4-5-20251001",
      "claude-sonnet-5-5",
      "claude-opus-5-5",
      "claude-opus-4-8",
      "claude-fable-5-2",
      "claude-fable-5-1",
      "claude-fable-5",
    ]);
    expect(AI_SDK_MODEL_CONFIG.anthropic.supportedModels).toEqual(
      ANTHROPIC_MODEL_CONFIG.supportedModels,
    );
  });

  it("does not contain decommissioned Groq models", () => {
    const groqModels = AI_SDK_MODEL_CONFIG.groq
      .supportedModels as readonly string[];
    expect(groqModels).not.toContain("llama-3.1-70b-versatile");
    expect(groqModels).not.toContain("mixtral-8x7b-32768");
    expect(groqModels).not.toContain("llama-3.3-70b-versatile");
    expect(groqModels).not.toContain("llama3-8b-8192");
    expect(groqModels).not.toContain("llama-3.1-8b-instant");
    expect(groqModels).toContain("openai/gpt-oss-120b");
  });

  it("uses the current cohere model ID as default", () => {
    expect(AI_SDK_MODEL_CONFIG.cohere.defaultModel).toBe(
      "command-r-plus-08-2024",
    );
    expect(AI_SDK_MODEL_CONFIG.cohere.supportedModels).toContain(
      "command-r-plus-08-2024",
    );
  });

  it("includes current OpenRouter curated entries", () => {
    const openrouterModels = AI_SDK_MODEL_CONFIG.openrouter
      .supportedModels as readonly string[];
    expect(openrouterModels).toContain("anthropic/claude-sonnet-5.5");
    expect(openrouterModels).not.toContain("google/gemini-2.5-flash");
    expect(openrouterModels).toContain("google/gemini-3.8-flash");
    expect(openrouterModels).toEqual(
      expect.arrayContaining([
        "openai/gpt-6-astra",
        "openai/gpt-6-astra-pro",
        "anthropic/claude-fable-5.1",
        "google/gemini-3.8-flash",
        "qwen/qwen3.8-max-0902",
        "meta/muse-spark-1.3",
        "inception/mercury-2.5",
      ]),
    );
    expect(openrouterModels).toContain("z-ai/glm-5.2");
  });

  it("offers the current Builder model families to matching BYOK providers", () => {
    expect(AI_SDK_MODEL_CONFIG.anthropic.supportedModels).toContain(
      "claude-haiku-5-5",
    );
    expect(AI_SDK_MODEL_CONFIG.openai.supportedModels).toEqual(
      expect.arrayContaining([
        "gpt-5.5",
        "gpt-5.4",
        "gpt-5.4-mini",
        "gpt-5.1-codex-mini",
      ]),
    );
    expect(AI_SDK_MODEL_CONFIG.google.supportedModels).toEqual(
      expect.arrayContaining([
        "gemini-3.8-flash",
        "gemini-3.5-flash-lite",
        "gemini-3.1-flash-lite",
      ]),
    );
    expect(AI_SDK_MODEL_CONFIG.openrouter.supportedModels).toEqual(
      expect.arrayContaining([
        "anthropic/claude-haiku-5.5",
        "openai/gpt-5.5",
        "openai/gpt-5.4",
        "openai/gpt-5.4-mini",
        "openai/gpt-5.1-codex-mini",
        "google/gemini-3.8-flash",
        "google/gemini-3.5-flash-lite",
        "google/gemini-3.1-flash-lite",
        "deepseek/deepseek-v4-pro",
        "deepseek/deepseek-v4.1-flash",
        "z-ai/glm-5.3-flash",
      ]),
    );
  });

  it("keeps saved Claude model IDs readable in resource pickers", () => {
    expect(getClaudeModelOptionLabel("claude-fable-5")).toBe("Claude Fable 5");
    expect(getClaudeModelOptionLabel("claude-haiku-4-5-20251001")).toBe(
      "Claude Haiku 4.5",
    );
    expect(getClaudeModelOptionLabel("claude-haiku-4-20251001")).toBe(
      "Claude Haiku 4",
    );
    expect(getClaudeModelOptionLabel("claude-haiku-5-5")).toBe(
      "Claude Haiku 5.5",
    );
    expect(getClaudeModelOptionLabel("custom/model")).toBe("custom/model");
  });
});

describe("getContextWindowForModel", () => {
  it("returns 200K for standard Claude Haiku models", () => {
    expect(getContextWindowForModel("claude-haiku-4-5")).toBe(200_000);
    expect(getContextWindowForModel("claude-haiku-4-5-20251001")).toBe(200_000);
  });

  it("returns 1M for Claude Haiku 5.5 direct and OpenRouter IDs", () => {
    expect(getContextWindowForModel("claude-haiku-5-5")).toBe(1_000_000);
    expect(getContextWindowForModel("anthropic/claude-haiku-5.5")).toBe(
      1_000_000,
    );
  });

  it("returns DeepSeek V4 Pro provider context and output limits", () => {
    expect(getContextWindowForModel("deepseek-v4-pro")).toBe(1_048_576);
    expect(getContextWindowForModel("deepseek/deepseek-v4-pro")).toBe(
      1_048_576,
    );
    expect(getMaxOutputTokensForModel("deepseek-v4-pro")).toBe(393_216);
    expect(getMaxOutputTokensForModel("deepseek/deepseek-v4-pro")).toBe(
      393_216,
    );
  });

  it("returns DeepSeek V4.1 Flash provider context and output limits", () => {
    for (const model of [
      "deepseek-flash",
      "deepseek-v4-1-flash",
      "deepseek/deepseek-v4.1-flash",
    ]) {
      expect(getContextWindowForModel(model)).toBe(1_048_576);
      expect(getMaxOutputTokensForModel(model)).toBe(393_216);
    }
  });

  it("caps DeepSeek V3.1 output at its documented completion limit", () => {
    for (const model of ["deepseek-v3-1", "deepseek/deepseek-chat-v3.1"]) {
      expect(getMaxOutputTokensForModel(model)).toBe(32_768);
    }
  });

  it("uses current Builder and OpenRouter Grok context windows", () => {
    expect(getContextWindowForModel("grok-code-fast")).toBe(200_000);
    expect(getContextWindowForModel("x-ai/grok-4.7")).toBe(500_000);
    expect(getContextWindowForModel("x-ai/grok-build-0.1")).toBe(256_000);
  });

  it("returns 1M for Claude Fable 5, Sonnet 5.5/4.6, and Opus 4.6+", () => {
    expect(getContextWindowForModel("claude-fable-5")).toBe(1_000_000);
    expect(getContextWindowForModel("claude-sonnet-5")).toBe(1_000_000);
    expect(getContextWindowForModel("claude-sonnet-5-5")).toBe(1_000_000);
    expect(getContextWindowForModel("anthropic/claude-sonnet-5")).toBe(
      1_000_000,
    );
    expect(getContextWindowForModel("anthropic/claude-sonnet-5.5")).toBe(
      1_000_000,
    );
    expect(getContextWindowForModel("claude-sonnet-4-6")).toBe(1_000_000);
    expect(getContextWindowForModel("claude-opus-4-7")).toBe(1_000_000);
    expect(getContextWindowForModel("claude-opus-4-8")).toBe(1_000_000);
    expect(getContextWindowForModel("claude-opus-5-5")).toBe(1_000_000);
    expect(getContextWindowForModel("anthropic/claude-opus-5.5")).toBe(
      1_000_000,
    );
  });

  it("returns the documented context windows for GPT-5.6 models", () => {
    expect(getContextWindowForModel("gpt-5.6-sol")).toBe(1_050_000);
    expect(getContextWindowForModel("gpt-5.6-terra")).toBe(1_050_000);
    expect(getContextWindowForModel("gpt-5.6-luna")).toBe(400_000);
    expect(getContextWindowForModel("gpt-5-6-sol")).toBe(1_050_000);
    expect(getContextWindowForModel("gpt-5-6-terra")).toBe(1_050_000);
    expect(getContextWindowForModel("gpt-5-6-luna")).toBe(400_000);
    expect(getContextWindowForModel("openai/gpt-5.6-luna")).toBe(1_050_000);
  });

  it("returns the documented 1.05M context window for current GPT-6 models", () => {
    for (const model of [
      "gpt-6-sol",
      "gpt-6.1-sol",
      "gpt-6-luna",
      "openai/gpt-6-sol",
      "openai/gpt-6.1-sol",
      "openai/gpt-6-luna",
    ]) {
      expect(getContextWindowForModel(model)).toBe(1_050_000);
    }
  });

  it("returns provider context limits for current GPT and Gemini models", () => {
    expect(getContextWindowForModel("gpt-5.5")).toBe(1_050_000);
    expect(getContextWindowForModel("gpt-5.4")).toBe(1_050_000);
    expect(getContextWindowForModel("gpt-5.4-mini")).toBe(400_000);
    expect(getContextWindowForModel("gpt-5.1-codex-mini")).toBe(400_000);
    expect(getContextWindowForModel("gpt-5-4-mini")).toBe(400_000);
    expect(getContextWindowForModel("gpt-5-1-codex-mini")).toBe(400_000);
    expect(getContextWindowForModel("gemini-3.5-flash")).toBe(1_048_576);
    expect(getContextWindowForModel("gemini-3.5-flash-lite")).toBe(1_048_576);
    expect(getContextWindowForModel("gemini-3.1-flash-lite")).toBe(1_048_576);
    expect(getContextWindowForModel("gemini-3.1-pro-preview")).toBe(1_048_576);
    expect(getContextWindowForModel("google/gemini-3.1-pro-preview")).toBe(
      1_048_576,
    );
    expect(getContextWindowForModel("google/gemini-3.1-flash-lite")).toBe(
      1_048_576,
    );
    expect(getContextWindowForModel("gemini-3-1-pro")).toBe(1_048_576);
    expect(getContextWindowForModel("gemini-3-5-flash")).toBe(1_048_576);
    expect(getContextWindowForModel("gemini-3-1-flash-lite")).toBe(1_048_576);
    expect(getContextWindowForModel("gemini-3-5-flash-lite")).toBe(1_048_576);
    expect(getContextWindowForModel("gemini-3-8-flash")).toBe(1_048_576);
    expect(getContextWindowForModel("google/gemini-2.5-flash")).toBe(1_048_576);
  });

  it("returns 1M for GLM 5.x models", () => {
    expect(getContextWindowForModel("z-ai/glm-5.2")).toBe(1_048_576);
    expect(getContextWindowForModel("glm-5.3")).toBe(1_048_576);
  });

  it("returns 128K safe default for unknown models", () => {
    expect(getContextWindowForModel("unknown-model-xyz")).toBe(128_000);
    expect(getContextWindowForModel("")).toBe(128_000);
  });

  it("uses heuristic fallback for unlisted claude-opus-4 variants", () => {
    expect(getContextWindowForModel("claude-opus-4-9")).toBe(1_000_000);
  });

  it("uses heuristic fallback for unlisted gpt-5 variants", () => {
    expect(getContextWindowForModel("gpt-5.6")).toBe(1_050_000);
    expect(getContextWindowForModel("openai/gpt-5.6")).toBe(1_050_000);
    expect(getContextWindowForModel("gpt-6-preview")).toBe(1_050_000);
  });
});

describe("getMaxOutputTokensForModel", () => {
  it("uses current Grok completion limits for Builder and OpenRouter", () => {
    expect(getMaxOutputTokensForModel("grok-code-fast")).toBe(10_000);
    expect(getMaxOutputTokensForModel("x-ai/grok-4.7")).toBe(450_000);
    expect(getMaxOutputTokensForModel("x-ai/grok-build-0.1")).toBe(230_400);
  });

  it("returns 128K for Claude flagship models (Fable 5, Opus 4.6+, Sonnet 5.5/4.6)", () => {
    expect(getMaxOutputTokensForModel("claude-fable-5")).toBe(128_000);
    expect(getMaxOutputTokensForModel("claude-fable-5-1")).toBe(128_000);
    expect(getMaxOutputTokensForModel("claude-haiku-5-5")).toBe(128_000);
    expect(getMaxOutputTokensForModel("anthropic/claude-haiku-5.5")).toBe(
      128_000,
    );
    expect(getMaxOutputTokensForModel("claude-opus-5-5")).toBe(128_000);
    expect(getMaxOutputTokensForModel("anthropic/claude-opus-5.5")).toBe(
      128_000,
    );
    expect(getMaxOutputTokensForModel("claude-opus-4-8")).toBe(128_000);
    expect(getMaxOutputTokensForModel("claude-opus-4-7")).toBe(128_000);
    expect(getMaxOutputTokensForModel("claude-sonnet-5")).toBe(128_000);
    expect(getMaxOutputTokensForModel("claude-sonnet-5-5")).toBe(128_000);
    expect(getMaxOutputTokensForModel("claude-sonnet-4-6")).toBe(128_000);
    expect(getMaxOutputTokensForModel("anthropic/claude-sonnet-5")).toBe(
      128_000,
    );
    expect(getMaxOutputTokensForModel("anthropic/claude-sonnet-5.5")).toBe(
      128_000,
    );
  });

  it("returns 64K for Claude Haiku 4.5 and unknown Claude models", () => {
    expect(getMaxOutputTokensForModel("claude-haiku-4-5")).toBe(64_000);
    expect(getMaxOutputTokensForModel("claude-haiku-4-5-20251001")).toBe(
      64_000,
    );
    expect(getMaxOutputTokensForModel("claude-something-new")).toBe(64_000);
  });

  it("returns 40K for GPT-5.6 models in all id forms", () => {
    expect(getMaxOutputTokensForModel("gpt-5.6-sol")).toBe(40_000);
    expect(getMaxOutputTokensForModel("gpt-5.6-terra")).toBe(40_000);
    expect(getMaxOutputTokensForModel("gpt-5.6-luna")).toBe(40_000);
    expect(getMaxOutputTokensForModel("gpt-5-6-sol")).toBe(40_000);
    expect(getMaxOutputTokensForModel("gpt-5-6-terra")).toBe(40_000);
    expect(getMaxOutputTokensForModel("gpt-5-6-luna")).toBe(40_000);
    expect(getMaxOutputTokensForModel("openai/gpt-5.6-sol")).toBe(40_000);
    expect(getMaxOutputTokensForModel("openai/gpt-5.6-luna")).toBe(128_000);
  });

  it("returns documented output limits for current GPT-5 models and BYOK aliases", () => {
    for (const model of [
      "gpt-5.5",
      "gpt-5.4",
      "gpt-5.4-mini",
      "gpt-5-5",
      "gpt-5-4",
      "gpt-5-4-mini",
      "openai/gpt-5.5",
      "openai/gpt-5.4",
      "openai/gpt-5.4-mini",
    ]) {
      expect(getMaxOutputTokensForModel(model)).toBe(128_000);
    }

    for (const model of [
      "gpt-5.1-codex-mini",
      "gpt-5-1-codex-mini",
      "openai/gpt-5.1-codex-mini",
    ]) {
      expect(getMaxOutputTokensForModel(model)).toBe(128_000);
    }
  });

  it("returns 128K for current GPT-6 models in direct and OpenRouter forms", () => {
    for (const model of [
      "gpt-6-sol",
      "gpt-6.1-sol",
      "gpt-6-luna",
      "openai/gpt-6-sol",
      "openai/gpt-6.1-sol",
      "openai/gpt-6-luna",
    ]) {
      expect(getMaxOutputTokensForModel(model)).toBe(128_000);
    }
  });

  it("uses heuristic fallback for unlisted flagship variants", () => {
    expect(getMaxOutputTokensForModel("claude-opus-4-9")).toBe(64_000);
    expect(getMaxOutputTokensForModel("gpt-5.6")).toBe(128_000);
    expect(getMaxOutputTokensForModel("openai/gpt-5.6")).toBe(128_000);
    expect(getMaxOutputTokensForModel("gpt-6-preview")).toBe(128_000);
  });

  it("returns the conservative 64K default for unknown or missing models", () => {
    expect(getMaxOutputTokensForModel("unknown-model-xyz")).toBe(64_000);
    expect(getMaxOutputTokensForModel("")).toBe(64_000);
    expect(getMaxOutputTokensForModel(undefined)).toBe(64_000);
  });
});

describe("resolveFallbackModel", () => {
  it("swaps haiku and sonnet for each other on the Builder catalog", () => {
    expect(
      resolveFallbackModel(
        "claude-haiku-5-5",
        BUILDER_MODEL_CONFIG.supportedModels,
      ),
    ).toBe("claude-sonnet-5-5");
    expect(
      resolveFallbackModel(
        "claude-sonnet-5-5",
        BUILDER_MODEL_CONFIG.supportedModels,
      ),
    ).toBe("claude-haiku-5-5");
  });

  it("falls back opus to sonnet on the Builder catalog", () => {
    expect(
      resolveFallbackModel(
        "claude-opus-5-5",
        BUILDER_MODEL_CONFIG.supportedModels,
      ),
    ).toBe("claude-sonnet-5-5");
  });

  it("resolves by family against the direct Anthropic engine's dated ids", () => {
    expect(
      resolveFallbackModel(
        CLAUDE_SONNET_MODEL_ID,
        ANTHROPIC_MODEL_CONFIG.supportedModels,
      ),
    ).toBe("claude-haiku-5-5");
    expect(
      resolveFallbackModel(
        "claude-haiku-4-5-20251001",
        ANTHROPIC_MODEL_CONFIG.supportedModels,
      ),
    ).toBe(CLAUDE_SONNET_MODEL_ID);
  });

  it("returns undefined for an unknown model family", () => {
    expect(
      resolveFallbackModel("auto", BUILDER_MODEL_CONFIG.supportedModels),
    ).toBeUndefined();
    expect(
      resolveFallbackModel("gpt-6-luna", BUILDER_MODEL_CONFIG.supportedModels),
    ).toBeUndefined();
    expect(
      resolveFallbackModel(
        "gemini-3-8-flash",
        BUILDER_MODEL_CONFIG.supportedModels,
      ),
    ).toBeUndefined();
    expect(
      resolveFallbackModel(
        "unknown-model-xyz",
        BUILDER_MODEL_CONFIG.supportedModels,
      ),
    ).toBeUndefined();
  });

  it("returns undefined when supportedModels has no sibling in the target family", () => {
    expect(
      resolveFallbackModel("claude-haiku-4-5", ["claude-haiku-4-5"]),
    ).toBeUndefined();
    expect(resolveFallbackModel("claude-haiku-4-5", undefined)).toBeUndefined();
  });
});
