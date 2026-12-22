import { describe, expect, it } from "vitest";

import {
  acceptsNoReasoningWithTools,
  allowsSamplingParams,
  DEFAULT_REASONING_EFFORT,
  getReasoningEffortOptionsForModel,
  normalizeReasoningEffortForModel,
  normalizeReasoningEffortForRequest,
  reasoningEffortLabel,
  isUnsetReasoningEffort,
  resolveReasoningEffortSelection,
  stepDownReasoningEffort,
  supportsAnthropicThinkingBlockBinding,
  supportsClaudeAdaptiveThinking,
} from "./reasoning-effort.js";

describe("supportsClaudeXHigh (via getReasoningEffortOptionsForModel)", () => {
  it("leaves effort unset by default and never offers Auto as a level", () => {
    expect(DEFAULT_REASONING_EFFORT).toBe("auto");
    expect(isUnsetReasoningEffort(DEFAULT_REASONING_EFFORT)).toBe(true);
    expect(isUnsetReasoningEffort("high")).toBe(false);
    expect(getReasoningEffortOptionsForModel("claude-sonnet-5")).not.toContain(
      "auto",
    );
    expect(reasoningEffortLabel("auto")).toBe("Auto");
  });

  it("includes xhigh for claude-opus-4-7", () => {
    const opts = getReasoningEffortOptionsForModel("claude-opus-4-7");
    expect(opts).toContain("xhigh");
  });

  it("supports direct GPT-6 and Opus 5.5 reasoning", () => {
    expect(getReasoningEffortOptionsForModel("gpt-6-sol")).toContain("xhigh");
    expect(getReasoningEffortOptionsForModel("openai/gpt-6-luna")).toContain(
      "xhigh",
    );
    expect(
      getReasoningEffortOptionsForModel("anthropic/claude-opus-5.5"),
    ).toContain("xhigh");
    expect(supportsClaudeAdaptiveThinking("claude-opus-5-5")).toBe(true);
  });

  it("supports adaptive xhigh reasoning for Claude Haiku 5.5", () => {
    expect(getReasoningEffortOptionsForModel("claude-haiku-5-5")).toContain(
      "xhigh",
    );
    expect(supportsClaudeAdaptiveThinking("claude-haiku-5-5")).toBe(true);
    expect(
      getReasoningEffortOptionsForModel("anthropic/claude-haiku-5.5"),
    ).toContain("xhigh");
  });

  it("includes xhigh for claude-opus-4-8", () => {
    const opts = getReasoningEffortOptionsForModel("claude-opus-4-8");
    expect(opts).toContain("xhigh");
  });

  it("recognizes OpenRouter-prefixed reasoning models", () => {
    expect(
      getReasoningEffortOptionsForModel("anthropic/claude-opus-4.8"),
    ).toContain("xhigh");
    expect(getReasoningEffortOptionsForModel("openai/gpt-5.6-terra")).toContain(
      "medium",
    );
    expect(
      getReasoningEffortOptionsForModel("google/gemini-2.5-flash"),
    ).toContain("medium");
  });

  it("includes xhigh for claude-fable-5 (Mythos-class model)", () => {
    const opts = getReasoningEffortOptionsForModel("claude-fable-5");
    expect(opts).toContain("xhigh");
  });

  it("includes xhigh for claude-sonnet-5", () => {
    const opts = getReasoningEffortOptionsForModel("claude-sonnet-5");
    expect(opts).toContain("xhigh");
  });

  it("does NOT include xhigh for claude-sonnet-4-6 (legacy Sonnet 4 tier)", () => {
    const opts = getReasoningEffortOptionsForModel("claude-sonnet-4-6");
    expect(opts).not.toContain("xhigh");
  });

  it("does NOT include xhigh for claude-haiku-4-5", () => {
    const opts = getReasoningEffortOptionsForModel("claude-haiku-4-5-20251001");
    expect(opts).not.toContain("xhigh");
  });
});

describe("normalizeReasoningEffortForModel", () => {
  it("normalizes xhigh to high for non-xhigh-supporting Claude models", () => {
    expect(normalizeReasoningEffortForModel("claude-sonnet-4-6", "xhigh")).toBe(
      "high",
    );
  });

  it("keeps xhigh for opus-4-8", () => {
    expect(normalizeReasoningEffortForModel("claude-opus-4-8", "xhigh")).toBe(
      "xhigh",
    );
  });

  it("keeps xhigh for claude-fable-5", () => {
    expect(normalizeReasoningEffortForModel("claude-fable-5", "xhigh")).toBe(
      "xhigh",
    );
  });

  it("keeps xhigh for claude-sonnet-5", () => {
    expect(normalizeReasoningEffortForModel("claude-sonnet-5", "xhigh")).toBe(
      "xhigh",
    );
  });

  it("sends no effort for auto or a missing effort", () => {
    expect(
      normalizeReasoningEffortForModel("claude-opus-4-8", "auto"),
    ).toBeUndefined();
    expect(
      normalizeReasoningEffortForModel("claude-opus-4-8", undefined),
    ).toBeUndefined();
    expect(normalizeReasoningEffortForModel("claude-opus-4-8", "high")).toBe(
      "high",
    );
  });

  it("returns undefined for models that do not support reasoning", () => {
    expect(
      normalizeReasoningEffortForModel("llama-3.3-70b-versatile", "high"),
    ).toBeUndefined();
    expect(
      normalizeReasoningEffortForModel("claude-3-5-haiku-20241022", undefined),
    ).toBeUndefined();
  });
});

describe("resolveReasoningEffortSelection", () => {
  it("keeps auto and missing selections unset", () => {
    expect(resolveReasoningEffortSelection("claude-sonnet-5", "auto")).toBe(
      "auto",
    );
    expect(resolveReasoningEffortSelection("claude-sonnet-5", undefined)).toBe(
      "auto",
    );
  });

  it("keeps supported explicit selections and resets unsupported ones", () => {
    expect(resolveReasoningEffortSelection("claude-sonnet-5", "high")).toBe(
      "high",
    );
    expect(resolveReasoningEffortSelection("claude-sonnet-4-6", "xhigh")).toBe(
      "auto",
    );
  });
});

describe("normalizeReasoningEffortForRequest", () => {
  it("preserves explicit none and minimal instead of replacing them with Medium", () => {
    expect(normalizeReasoningEffortForRequest("claude-sonnet-5", "none")).toBe(
      "none",
    );
    expect(
      normalizeReasoningEffortForRequest("claude-sonnet-5", "minimal"),
    ).toBe("minimal");
  });

  it("sends no effort when the request omits one", () => {
    expect(
      normalizeReasoningEffortForRequest("claude-sonnet-5", undefined),
    ).toBeUndefined();
    expect(
      normalizeReasoningEffortForRequest("claude-sonnet-5", "auto"),
    ).toBeUndefined();
  });
});

describe("stepDownReasoningEffort", () => {
  it("steps down one tier at a time through the standard ladder", () => {
    expect(stepDownReasoningEffort("max")).toBe("xhigh");
    expect(stepDownReasoningEffort("xhigh")).toBe("high");
    expect(stepDownReasoningEffort("high")).toBe("medium");
    expect(stepDownReasoningEffort("medium")).toBe("low");
    expect(stepDownReasoningEffort("low")).toBe("minimal");
  });

  it("leaves minimal, none, and auto unchanged (nothing lower to step to)", () => {
    expect(stepDownReasoningEffort("minimal")).toBe("minimal");
    expect(stepDownReasoningEffort("none")).toBe("none");
    expect(stepDownReasoningEffort("auto")).toBe("auto");
  });

  it("passes through undefined unchanged", () => {
    expect(stepDownReasoningEffort(undefined)).toBeUndefined();
  });
});

describe("allowsSamplingParams", () => {
  it("blocks sampling whenever the request carries thinking", () => {
    expect(
      allowsSamplingParams({
        model: "claude-haiku-4-5-20251001",
        thinkingEnabled: true,
      }),
    ).toBe(false);
  });

  it("blocks sampling on the Claude families that removed it", () => {
    for (const model of [
      "claude-sonnet-5",
      "claude-haiku-5-5",
      "claude-opus-4-7",
      "claude-opus-4-8",
      "claude-opus-5",
      "claude-opus-5-5",
      "claude-fable-5",
      "anthropic/claude-sonnet-5",
    ]) {
      expect(allowsSamplingParams({ model, thinkingEnabled: false })).toBe(
        false,
      );
    }
  });

  it("treats sol and astra the same way for tools and for sampling", () => {
    for (const [model, solOrAstra] of [
      ["gpt-5-sol", true],
      ["openai/gpt-5.1-astra", true],
      ["gpt-5", false],
    ] as const) {
      expect(acceptsNoReasoningWithTools(model)).toBe(!solOrAstra);
      expect(allowsSamplingParams({ model, thinkingEnabled: false })).toBe(
        solOrAstra,
      );
    }
  });

  it("blocks sampling on the OpenAI reasoning models that reject temperature", () => {
    for (const model of [
      "gpt-6-luna",
      "openai/gpt-6-luna",
      "gpt-5",
      "gpt-5-mini",
      "o3",
      "o4-mini",
    ]) {
      expect(allowsSamplingParams({ model, thinkingEnabled: false })).toBe(
        false,
      );
    }
  });

  it("keeps sampling on thinking-off models that still accept it", () => {
    for (const model of [
      "claude-haiku-4-5-20251001",
      "claude-opus-4-6",
      "claude-sonnet-4-6",
      "gpt-5.6-sol",
      "gpt-6-sol",
      "gpt-6-astra",
      "gpt-4.1",
      "gemini-3-1-pro",
    ]) {
      expect(allowsSamplingParams({ model, thinkingEnabled: false })).toBe(
        true,
      );
    }
  });

  it("leaves an unknown model alone", () => {
    expect(
      allowsSamplingParams({ model: undefined, thinkingEnabled: true }),
    ).toBe(true);
  });
});

describe("supportsAnthropicThinkingBlockBinding", () => {
  it.each([
    "claude-fable-5-1",
    "claude-mythos-5-2",
    "claude-sonnet-5-5",
    "claude-haiku-5-5",
    "claude-haiku-5.5",
    "claude-opus-5-5",
    "anthropic/claude-Sonnet-5-5",
  ])("accepts %s", (model) => {
    expect(supportsAnthropicThinkingBlockBinding(model)).toBe(true);
  });

  it.each([
    "claude-opus-4-7",
    "claude-sonnet-4-6",
    "claude-haiku-4-5-20251001",
    "gpt-5",
    "",
    undefined,
  ])("rejects %s", (model) => {
    expect(supportsAnthropicThinkingBlockBinding(model)).toBe(false);
  });
});
