import {
  createAgentNativeAgentKitTransport,
  createAgentNativeChatRuntime,
  trackTurnSubmitted,
  type CreateAgentNativeChatRuntimeOptions,
} from "@agent-native/core/client/agent-chat";
import type { ReasoningEffort } from "@agent-native/core/shared";
import type { AgentPanelProps } from "@agent-native/toolkit/app/chat/AgentPanel";

type CalendarAgentChatAdapterContext = Parameters<
  NonNullable<AgentPanelProps["createTransport"]>
>[0];

const GPT6_SOL_OR_ASTRA = /^gpt-6(?:[.-]\d+)?-(?:sol|astra)\b/;
const GPT6_LUNA = /^gpt-6(?:[.-]\d+)?-luna\b/;
const GPT6_EFFORT_FALLBACKS: ReadonlySet<ReasoningEffort> = new Set([
  "auto",
  "none",
  "minimal",
]);
const GPT6_LUNA_EFFORT_ENGINES: ReadonlySet<string> = new Set([
  "ai-sdk:openai",
  "ai-sdk:openrouter",
]);

function calendarModelId(model: string | undefined): string {
  return (model?.split("/").pop() ?? "").trim().toLowerCase();
}

function supportedGpt6Effort(
  effort: ReasoningEffort | undefined,
): ReasoningEffort {
  return effort === undefined || GPT6_EFFORT_FALLBACKS.has(effort)
    ? "low"
    : effort;
}

export function calendarAgentRequestEffort(
  effort: ReasoningEffort | undefined,
  model?: string,
  engine?: string,
): ReasoningEffort | undefined {
  const id = calendarModelId(model);
  if (!id) return effort === "auto" ? "none" : effort;
  if (GPT6_SOL_OR_ASTRA.test(id)) {
    return supportedGpt6Effort(effort);
  }
  if (GPT6_LUNA.test(id)) {
    if (engine !== undefined && GPT6_LUNA_EFFORT_ENGINES.has(engine)) {
      return supportedGpt6Effort(effort);
    }
    return "none";
  }
  return effort === "auto" ? "none" : effort;
}

export function createCalendarAgentChatTransport(
  context: CalendarAgentChatAdapterContext,
) {
  const options = {
    apiUrl: context.apiUrl,
    ...(context.streamingUrl ? { streamingUrl: context.streamingUrl } : {}),
    ...(context.browserTabId ? { browserTabId: context.browserTabId } : {}),
    ...(context.threadId ? { threadId: context.threadId } : {}),
    surface: context.surface,
    get model() {
      return context.modelRef.current;
    },
    get engine() {
      return context.engineRef.current;
    },
    get effort() {
      return calendarAgentRequestEffort(
        context.effortRef.current,
        context.modelRef.current,
        context.engineRef.current,
      );
    },
    get scope() {
      return context.scopeRef.current;
    },
  } as CreateAgentNativeChatRuntimeOptions;
  const runtime = createAgentNativeChatRuntime(options, {
    onTurnSubmitted: (report) => {
      void trackTurnSubmitted(report);
    },
  });

  return createAgentNativeAgentKitTransport({
    ...options,
    runtime,
    adapter: { textFormat: "markdown" },
  });
}
