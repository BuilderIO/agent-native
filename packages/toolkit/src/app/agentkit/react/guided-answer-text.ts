import {
  splitAgentKitMessageContext,
  type AgentKitGuidedAnswer,
} from "@agent-native/agentkit";
import type { AgentToolCall } from "@agent-native/agentkit/protocol";

export const SETTLED_ANSWERS_INSTRUCTION =
  "Treat the submitted answers as settled and continue the requested work in the requested output format. Repeat the questions or answers only if asked. State any necessary assumptions for unanswered questions within that format.";

const LEGACY_SETTLED_ANSWERS_NOTICE =
  "Treat every question below as settled: do not ask it again, and do not ask for a confirmation of it. Continue the work these answers were blocking.";

/** The guided submit context distinguishes a response receipt from authored Q/A prose. */
export function readGuidedAnswerText(
  text: string,
): AgentKitGuidedAnswer[] | undefined {
  const { message, context } = splitAgentKitMessageContext(text);
  if (
    !context
      .split("\n\n")
      .some(
        (block) =>
          block === SETTLED_ANSWERS_INSTRUCTION ||
          block.startsWith(LEGACY_SETTLED_ANSWERS_NOTICE),
      )
  ) {
    return undefined;
  }

  const answers: AgentKitGuidedAnswer[] = [];
  for (const entry of message.replaceAll("\r\n", "\n").split(/\n(?=Q: )/)) {
    const match = /^Q: ([\s\S]+?)\nA: ([\s\S]+)$/.exec(entry);
    const question = match?.[1];
    const answer = match?.[2];
    if (!question?.trim() || !answer?.trim()) return undefined;
    answers.push({ question, answer });
  }
  return answers;
}

function parseToolArray(value: unknown): unknown[] | undefined {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return undefined;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : undefined;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return undefined;
  }
}

export function restoreGuidedAnswerLabels(
  answers: readonly AgentKitGuidedAnswer[],
  tools: readonly AgentToolCall[],
): AgentKitGuidedAnswer[] {
  const optionsByQuestion = new Map<string, Map<string, string>>();
  for (const { name, status, input } of tools) {
    if (
      name !== "ask-question" ||
      status !== "completed" ||
      !input ||
      typeof input !== "object"
    )
      continue;
    const questions =
      "questions" in input ? parseToolArray(input.questions) : [input];
    for (const item of questions ?? []) {
      if (
        !item ||
        typeof item !== "object" ||
        !("question" in item) ||
        typeof item.question !== "string" ||
        !("options" in item)
      )
        continue;
      const options = new Map<string, string>();
      for (const option of parseToolArray(item.options) ?? []) {
        if (
          !option ||
          typeof option !== "object" ||
          !("label" in option) ||
          typeof option.label !== "string"
        )
          continue;
        const label = option.label.trim();
        if (!label) continue;
        const value =
          "value" in option && typeof option.value === "string"
            ? option.value.trim()
            : "";
        options.set(value || label, label);
      }
      optionsByQuestion.set(item.question.trim(), options);
    }
  }
  return answers.map((pair) => {
    const options = optionsByQuestion.get(pair.question.trim());
    if (!options?.size) return pair;
    const exact = options.get(pair.answer);
    if (exact) return { ...pair, answer: exact };
    if (pair.answer.startsWith("Other: ")) {
      return { ...pair, answer: pair.answer.slice("Other: ".length) };
    }
    const labels = pair.answer.split(", ").map((value) => options.get(value));
    return labels.every(Boolean)
      ? { ...pair, answer: labels.join(", ") }
      : pair;
  });
}
