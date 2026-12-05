export const REASONING_EFFORTS = [
  "auto",
  "none",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
] as const;

export type ReasoningEffort = (typeof REASONING_EFFORTS)[number];

/**
 * No choice made: requests carry no effort and the provider's own default
 * applies. "auto" is that unset state wherever a value is required.
 */
export const DEFAULT_REASONING_EFFORT: ReasoningEffort = "auto";

export function isUnsetReasoningEffort(
  effort: ReasoningEffort | undefined,
): effort is "auto" | undefined {
  return effort === undefined || effort === "auto";
}

export const REASONING_EFFORT_LABELS: Record<ReasoningEffort, string> = {
  auto: "Auto",
  none: "None",
  minimal: "Minimal",
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "Extra High",
  max: "Max",
};

const VISIBLE_STANDARD_EFFORTS: ReasoningEffort[] = ["low", "medium", "high"];

const VISIBLE_GPT_EFFORTS: ReasoningEffort[] = [
  ...VISIBLE_STANDARD_EFFORTS,
  "xhigh",
];

const VISIBLE_CLAUDE_BUILT_IN_EFFORTS: ReasoningEffort[] = [
  ...VISIBLE_STANDARD_EFFORTS,
  "xhigh",
  "max",
];

const VISIBLE_CLAUDE_EFFORTS: ReasoningEffort[] = [
  ...VISIBLE_STANDARD_EFFORTS,
  "max",
];

const effortSet = new Set<string>(REASONING_EFFORTS);

export function isReasoningEffort(value: unknown): value is ReasoningEffort {
  return typeof value === "string" && effortSet.has(value);
}

export function getReasoningEffortOptionsForModel(
  model: string | undefined,
): ReasoningEffort[] {
  if (!model) return [];
  if (isGPTReasoningModel(model)) {
    return VISIBLE_GPT_EFFORTS;
  }
  if (isClaudeReasoningModel(model)) {
    return supportsClaudeXHigh(model)
      ? VISIBLE_CLAUDE_BUILT_IN_EFFORTS
      : VISIBLE_CLAUDE_EFFORTS;
  }
  if (isGeminiReasoningModel(model)) {
    return VISIBLE_STANDARD_EFFORTS;
  }
  return [];
}

export function normalizeReasoningEffortForModel(
  model: string | undefined,
  effort: ReasoningEffort | undefined,
): ReasoningEffort | undefined {
  if (!model || isUnsetReasoningEffort(effort)) return undefined;
  let normalized: ReasoningEffort = effort;
  if (
    normalized === "xhigh" &&
    isClaudeReasoningModel(model) &&
    !supportsClaudeXHigh(model)
  ) {
    normalized = "high";
  }
  if (normalized === "max" && isGPTReasoningModel(model)) {
    normalized = "xhigh";
  }
  const options = getReasoningEffortOptionsForModel(model);
  if (!options.length || !options.includes(normalized)) {
    return undefined;
  }
  return normalized;
}

export function normalizeReasoningEffortForRequest(
  model: string | undefined,
  effort: ReasoningEffort | undefined,
): ReasoningEffort | undefined {
  if (effort === "none" || effort === "minimal") return effort;
  return normalizeReasoningEffortForModel(model, effort);
}

export function reasoningEffortLabel(effort: ReasoningEffort | undefined) {
  return REASONING_EFFORT_LABELS[effort ?? "auto"];
}

export function resolveReasoningEffortSelection(
  model: string | undefined,
  effort: ReasoningEffort | undefined,
): ReasoningEffort {
  if (isUnsetReasoningEffort(effort)) return "auto";
  const options = getReasoningEffortOptionsForModel(model);
  return options.length === 0 || options.includes(effort) ? effort : "auto";
}

const REASONING_EFFORT_STEP_DOWN: Partial<
  Record<ReasoningEffort, ReasoningEffort>
> = {
  max: "xhigh",
  xhigh: "high",
  high: "medium",
  medium: "low",
  low: "minimal",
};

export function stepDownReasoningEffort(
  effort: ReasoningEffort | undefined,
): ReasoningEffort | undefined {
  if (!effort) return effort;
  return REASONING_EFFORT_STEP_DOWN[effort] ?? effort;
}

export function isGPTReasoningModel(model: string) {
  const id = model.toLowerCase().replace(/^openai\//, "");
  return /^gpt-[56]/.test(id) || /^o\d/.test(id);
}

export function isGPTSolOrAstraModel(model: string) {
  const id = model.toLowerCase().replace(/^openai\//, "");
  return /^gpt-[56][\w.-]*-(?:sol|astra)\b/.test(id);
}

export function acceptsNoReasoningWithTools(model: string | undefined) {
  if (!model) return true;
  return !isGPTSolOrAstraModel(model);
}

function claudeOpusAtLeast(
  modelId: string,
  minimumMajor: number,
  minimumMinor: number,
) {
  const match = modelId.match(/opus-(\d+)(?:[-.](\d+))?/);
  if (!match) return false;
  const major = Number(match[1]);
  const minor = Number(match[2] ?? 0);
  return (
    major > minimumMajor || (major === minimumMajor && minor >= minimumMinor)
  );
}

function isClaudeReasoningModel(model: string) {
  const id = model.toLowerCase().replace(/^anthropic\//, "");
  if (id.includes("fable-5") || id.includes("mythos-5")) return true;
  if (id.includes("sonnet-5") || id.includes("sonnet-4-6")) return true;
  if (
    id.includes("haiku-5-5") ||
    id.includes("haiku-5.5") ||
    id.includes("haiku-4-5")
  ) {
    return true;
  }
  return claudeOpusAtLeast(id, 4, 6);
}

export function supportsClaudeAdaptiveThinking(model: string | undefined) {
  if (!model) return false;
  const id = model.toLowerCase().replace(/^anthropic\//, "");
  if (id.includes("fable-5") || id.includes("mythos-5")) return true;
  if (id.includes("haiku-5-5") || id.includes("haiku-5.5")) return true;
  if (id.includes("sonnet-5") || id.includes("sonnet-4-6")) return true;
  return claudeOpusAtLeast(id, 4, 6);
}

/**
 * Opus 4.7 and later default adaptive thinking to `display: "omitted"`, which
 * streams thinking blocks with no text, so the chat has no reasoning to show.
 * Older models reject the field and already summarize.
 */
function claudeDefaultsThinkingToOmitted(model: string) {
  const id = model.toLowerCase().replace(/^anthropic\//, "");
  if (id.includes("fable-5") || id.includes("mythos-5")) return true;
  if (id.includes("haiku-5-5") || id.includes("haiku-5.5")) return true;
  if (id.includes("sonnet-5")) return true;
  return claudeOpusAtLeast(id, 4, 7);
}

export function claudeAdaptiveThinking(model: string): {
  type: "adaptive";
  display?: "summarized";
} {
  return claudeDefaultsThinkingToOmitted(model)
    ? { type: "adaptive", display: "summarized" }
    : { type: "adaptive" };
}

/**
 * Beta value that unlocks `thinking.block_binding`. A signed thinking block is
 * bound to the system prompt, tools and messages before it, so a tool list that
 * changes mid-turn (tool-search loading a tool, a guard expanding the tool
 * surface) makes the API reject the replayed block with a 400.
 */
export const ANTHROPIC_THINKING_BINDING_BETA =
  "thinking-binding-controls-2026-08-01";

/** Models whose thinking blocks are prefix-bound and accept `block_binding`. */
export function supportsAnthropicThinkingBlockBinding(
  model: string | undefined,
) {
  if (!model) return false;
  const id = model.toLowerCase().replace(/^anthropic\//, "");
  return (
    id.includes("fable-5") ||
    id.includes("mythos-5") ||
    id.includes("sonnet-5") ||
    id.includes("haiku-5-5") ||
    id.includes("haiku-5.5") ||
    claudeOpusAtLeast(id, 5, 0)
  );
}

export function anthropicManualThinkingBudget(effort: ReasoningEffort) {
  switch (effort) {
    case "low":
      return 1_024;
    case "medium":
      return 4_096;
    case "high":
      return 8_000;
    case "xhigh":
      return 16_000;
    case "max":
      return 32_000;
    default:
      return 4_096;
  }
}

function supportsClaudeXHigh(model: string) {
  const id = model.toLowerCase().replace(/^anthropic\//, "");
  if (id.includes("fable-5")) return true;
  if (id.includes("haiku-5-5") || id.includes("haiku-5.5")) return true;
  if (id.includes("sonnet-5")) return true;
  return claudeOpusAtLeast(id, 4, 7);
}

function isGeminiReasoningModel(model: string) {
  return /^gemini-/.test(model.toLowerCase().replace(/^google\//, ""));
}

function claudeAcceptsSamplingParams(model: string) {
  const id = model.toLowerCase().replace(/^anthropic\//, "");
  if (id.includes("fable-5") || id.includes("mythos-5")) return false;
  if (id.includes("haiku-5-5") || id.includes("haiku-5.5")) return false;
  if (id.includes("sonnet-5")) return false;
  return !claudeOpusAtLeast(id, 4, 7);
}

// OpenAI's reasoning models reject temperature and top_p ("Unsupported parameter"); the sol and astra variants keep them.
function gptAcceptsSamplingParams(model: string) {
  return !isGPTReasoningModel(model) || isGPTSolOrAstraModel(model);
}

export function allowsSamplingParams(args: {
  model: string | undefined;
  thinkingEnabled: boolean;
}): boolean {
  if (!args.model) return true;
  if (args.thinkingEnabled) return false;
  return (
    claudeAcceptsSamplingParams(args.model) &&
    gptAcceptsSamplingParams(args.model)
  );
}
