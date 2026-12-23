// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

const agentkitChatMocks = vi.hoisted(() => ({
  useGuidedQuestionFlow: vi.fn(),
  formatGuidedAnswersForAgent: vi.fn((answers: Record<string, unknown>) =>
    JSON.stringify(answers),
  ),
  SETTLED_ANSWERS_INSTRUCTION: "Treat every question below as settled.",
}));

vi.mock(
  "@agent-native/toolkit/app/chat/agentkit-chat",
  async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    ...agentkitChatMocks,
  }),
);
vi.mock("@agent-native/toolkit/composer", () => ({
  isLocalRuntimeEngine: vi.fn((engine?: string) =>
    ["codex-cli", "claude-cli", "pi-cli", "opencode-cli"].includes(
      engine ?? "",
    ),
  ),
}));

const agentChatMocks = vi.hoisted(() => ({
  sendToDesignAgentChat: vi.fn(
    (_opts: { message: string; tabId?: string; newTab?: boolean }) =>
      "generated-tab-id",
  ),
}));

vi.mock("@/lib/agent-chat", () => agentChatMocks);

import { QuestionFlow } from "@/components/design/QuestionFlow";

import { useQuestionFlow } from "./use-question-flow";

const VARIANT_SKIP_MESSAGE = "None of these directions are right.";
type ProbeProps = Parameters<typeof useQuestionFlow>[1] & { designId: string };

function FlowHarness({ designId, ...options }: ProbeProps) {
  const flow = useQuestionFlow(designId, {
    ...options,
    getModelSelection: () => null,
  });
  return (
    <AgentNativeI18nProvider catalog={{ messages: {} }}>
      <QuestionFlow
        questions={flow.questions ?? []}
        onSubmit={flow.handleSubmit}
        onSkip={flow.handleSkip}
        {...(flow.skipLabel !== undefined && { skipLabel: flow.skipLabel })}
        isSubmissionBlocked={flow.isSubmissionBlocked}
      />
    </AgentNativeI18nProvider>
  );
}

async function renderFlow(props: ProbeProps) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(<FlowHarness {...props} />);
  });
  return {
    container,
    async cleanup() {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

describe("variant skip continuation", () => {
  const clearMock = vi.fn();

  it("sends the custom variant skip with its stored brief and a next-set instruction when no generation brief is live", async () => {
    agentkitChatMocks.useGuidedQuestionFlow.mockReturnValue({
      payload: {
        skipMessage: VARIANT_SKIP_MESSAGE,
        submitContext:
          'The user\'s original request for this design: "Build a habit tracker".',
        questions: [],
      },
      questions: [],
      skipLabel: "Show another set",
      isSubmissionBlocked: false,
      clear: clearMock,
    });
    const onContinue = vi.fn();
    const { container, cleanup } = await renderFlow({
      designId: "design-1",
      continuationTabId: "existing-tab",
      onContinue,
      getGenerationBrief: () => null,
    });

    const skipButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Show another set",
    );
    if (!skipButton) throw new Error("Missing Show another set button");
    await act(async () => {
      skipButton.click();
    });

    expect(agentChatMocks.sendToDesignAgentChat).toHaveBeenCalledTimes(1);
    const call = agentChatMocks.sendToDesignAgentChat.mock.calls[0]?.[0] as
      | {
          message: string;
          context?: string;
          submit?: boolean;
        }
      | undefined;
    if (!call) throw new Error("Missing request for another set");
    expect(call.message).toBe(VARIANT_SKIP_MESSAGE);
    expect(call.submit).toBe(true);
    expect(call.context).toContain("Build a habit tracker");
    expect(call.context).toContain('designId "design-1"');
    expect(call.context).toContain("present-design-variants");
    expect(call.context).toContain("another");
    expect(call.context).toContain("distinct");
    expect(onContinue).toHaveBeenCalledWith("generated-tab-id", null);

    await cleanup();
  });
});
