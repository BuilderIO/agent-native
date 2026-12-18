// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { DESIGN_MUTATION_REQUIRED_DIRECTIVE } from "@shared/mutation-turn";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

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

import {
  buildGenerationBriefContext,
  useQuestionFlow,
  type QuestionFlowGenerationBrief,
} from "./use-question-flow";

const VARIANT_SKIP_MESSAGE = "None of these directions are right.";

let latestHook: ReturnType<typeof useQuestionFlow> | null = null;

interface ProbeProps {
  designId?: string;
  continuationTabId?: string | null;
  onContinue?: (
    tabId: string,
    previousRunBaseline?: { runId: string | null; verified: boolean } | null,
  ) => void;
  getPreviousRunBaseline?: (
    tabId: string | null | undefined,
  ) =>
    | { runId: string | null; verified: boolean }
    | null
    | Promise<{ runId: string | null; verified: boolean } | null>;
  model?: string;
  engine?: string;
  selectionRef?: { current: { model?: string; engine?: string } | null };
  getGenerationBrief?: () => QuestionFlowGenerationBrief | null;
}

function Probe(props: ProbeProps) {
  latestHook = useQuestionFlow(props.designId, {
    continuationTabId: props.continuationTabId,
    onContinue: props.onContinue,
    getPreviousRunBaseline: props.getPreviousRunBaseline,
    getModelSelection: () => {
      if (props.selectionRef) return props.selectionRef.current;
      return props.model || props.engine
        ? { model: props.model, engine: props.engine }
        : null;
    },
    getGenerationBrief: props.getGenerationBrief,
  });
  return null;
}

function FlowHarness(props: ProbeProps) {
  const flow = useQuestionFlow(props.designId, {
    continuationTabId: props.continuationTabId,
    onContinue: props.onContinue,
    getModelSelection: () => null,
    getGenerationBrief: props.getGenerationBrief,
  });
  return (
    <AgentNativeI18nProvider catalog={{ messages: {} }}>
      <QuestionFlow
        questions={flow.questions ?? []}
        onSubmit={flow.handleSubmit}
        onSkip={flow.handleSkip}
        skipLabel={flow.skipLabel}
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

async function renderProbe(props: ProbeProps) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(<Probe {...props} />);
  });
  return {
    async cleanup() {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

describe("useQuestionFlow sendContinuation tab tracking", () => {
  const clearMock = vi.fn();

  beforeEach(() => {
    clearMock.mockClear();
    agentkitChatMocks.useGuidedQuestionFlow.mockClear();
    agentChatMocks.sendToDesignAgentChat.mockClear();
    agentChatMocks.sendToDesignAgentChat.mockImplementation(
      () => "generated-tab-id",
    );
    agentkitChatMocks.useGuidedQuestionFlow.mockReturnValue({
      payload: null,
      questions: null,
      title: undefined,
      description: undefined,
      skipLabel: undefined,
      submitLabel: undefined,
      isSubmissionBlocked: false,
      providerStatus: "configured",
      retryProviderStatus: vi.fn(),
      clear: clearMock,
      handleSubmit: vi.fn(),
      handleSkip: vi.fn(),
    });
  });

  it("keeps the frozen source snapshot alongside the original prompt and uploaded brief", () => {
    const context = buildGenerationBriefContext({
      prompt: "Original request",
      uploadedFileContext: "Uploaded brief",
      contextItems: Object.freeze([
        Object.freeze({
          key: "reference",
          title: "Reference",
          context: "Frozen source content",
        }),
        Object.freeze({
          key: "design-home-template",
          title: "Template",
          context: "",
        }),
      ]),
    });

    expect(context).toContain("Original request");
    expect(context).toContain("Uploaded brief");
    expect(context).toContain("Frozen source content");
  });

  it("always requests newTab so the returned tabId matches the thread that actually receives the message, even with no prior continuation tab", async () => {
    const onContinue = vi.fn();
    const { cleanup } = await renderProbe({
      designId: "design-1",
      continuationTabId: null,
      onContinue,
    });

    await act(async () => {
      latestHook!.handleSubmit({ q1: "answer" });
    });

    expect(agentChatMocks.sendToDesignAgentChat).toHaveBeenCalledTimes(1);
    const call = agentChatMocks.sendToDesignAgentChat.mock.calls[0]![0];
    expect(call.newTab).toBe(true);
    expect(call.tabId).toBeUndefined();
    expect(onContinue).toHaveBeenCalledWith("generated-tab-id", null);
    expect(clearMock).toHaveBeenCalledTimes(1);

    await cleanup();
  });

  it("clears the questionnaire before sending the generating continuation", async () => {
    const order: string[] = [];
    clearMock.mockImplementation(() => order.push("clear"));
    agentChatMocks.sendToDesignAgentChat.mockImplementation(() => {
      order.push("send");
      return "generated-tab-id";
    });
    const { cleanup } = await renderProbe({
      designId: "design-1",
      continuationTabId: null,
    });

    await act(async () => {
      await latestHook!.handleSubmit({ q1: "answer" });
    });

    expect(order).toEqual(["clear", "send"]);
    await cleanup();
  });

  it("passes an explicit idle baseline through the answered continuation", async () => {
    const baseline = { runId: null, verified: true };
    const getPreviousRunBaseline = vi.fn(async () => baseline);
    const onContinue = vi.fn();
    const { cleanup } = await renderProbe({
      designId: "design-1",
      continuationTabId: "existing-tab",
      getPreviousRunBaseline,
      onContinue,
    });

    await act(async () => {
      await latestHook!.handleSkip();
    });

    expect(getPreviousRunBaseline).toHaveBeenCalledWith("existing-tab");
    expect(onContinue).toHaveBeenCalledWith("generated-tab-id", baseline);
    await cleanup();
  });

  it("clears the questionnaire without sending when the generation brief is unavailable", async () => {
    const { cleanup } = await renderProbe({
      designId: "design-1",
      continuationTabId: "existing-tab",
      getGenerationBrief: () => null,
    });

    act(() => {
      latestHook!.handleSubmit({ q1: "answer" });
    });

    expect(clearMock).toHaveBeenCalledTimes(1);
    expect(agentChatMocks.sendToDesignAgentChat).not.toHaveBeenCalled();

    await cleanup();
  });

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
    expect(skipButton).toBeDefined();
    await act(async () => {
      skipButton!.click();
    });

    expect(agentChatMocks.sendToDesignAgentChat).toHaveBeenCalledTimes(1);
    const call = agentChatMocks.sendToDesignAgentChat.mock.calls[0]![0] as {
      message: string;
      context?: string;
      submit?: boolean;
    };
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

  it("carries the starting model selection into the continuation", async () => {
    const { cleanup } = await renderProbe({
      designId: "design-1",
      continuationTabId: null,
      model: "gpt-5-6-luna",
      engine: "builder",
    });

    await act(async () => {
      latestHook!.handleSubmit({ q1: "answer" });
    });

    const call = agentChatMocks.sendToDesignAgentChat.mock.calls[0]![0] as {
      model?: string;
      engine?: string;
    };
    expect(call.model).toBe("gpt-5-6-luna");
    expect(call.engine).toBe("builder");

    await cleanup();
  });

  it("carries fixed-canvas intent into the answers continuation", async () => {
    const { cleanup } = await renderProbe({
      designId: "design-1",
      continuationTabId: null,
      getGenerationBrief: () => ({
        prompt: "Create a LinkedIn ad",
        designOptions: { experiment: true },
      }),
    });

    await act(async () => {
      await latestHook!.handleSubmit({ q1: "Use the existing brand" });
    });

    const call = agentChatMocks.sendToDesignAgentChat.mock.calls[0]![0] as {
      context?: string;
    };
    expect(call.context).toContain("visualIntent");
    expect(call.context).toContain("Experiment is on");
    expect(call.context).toContain("start-design-task");
    expect(call.context).toContain(
      "Fixed canvas: LinkedIn Single Image Ad, 1200×627px",
    );
    expect(call.context).toContain(
      "Pass `fixedCanvas: true` to `generate-design`",
    );
    expect(call.context).toContain(
      "run `take-design-screenshot` once with widths: [1200] and heights: [627]",
    );
    expect(call.context).not.toContain(
      "take-design-screenshot` at desktop and mobile viewports",
    );
    expect(call.context).not.toContain("After responsive app generation");

    await cleanup();
  });

  it("reads the selection at send time, not at render time", async () => {
    const selectionRef: {
      current: { model?: string; engine?: string } | null;
    } = { current: null };
    const { cleanup } = await renderProbe({
      designId: "design-1",
      continuationTabId: null,
      selectionRef,
    });

    selectionRef.current = { model: "gpt-5-6-terra", engine: "builder" };

    await act(async () => {
      latestHook!.handleSubmit({ q1: "answer" });
    });

    const call = agentChatMocks.sendToDesignAgentChat.mock.calls[0]![0] as {
      model?: string;
      engine?: string;
    };
    expect(call.model).toBe("gpt-5-6-terra");
    expect(call.engine).toBe("builder");

    await cleanup();
  });

  it("omits model keys entirely when the design was started without a selection", async () => {
    const { cleanup } = await renderProbe({
      designId: "design-1",
      continuationTabId: null,
    });

    await act(async () => {
      latestHook!.handleSkip();
    });

    const call = agentChatMocks.sendToDesignAgentChat.mock.calls[0]![0] as {
      model?: string;
      engine?: string;
    };
    expect("model" in call).toBe(false);
    expect("engine" in call).toBe(false);

    await cleanup();
  });

  it("does not submit answers or skip while provider setup is required", async () => {
    agentkitChatMocks.useGuidedQuestionFlow.mockReturnValue({
      payload: null,
      questions: null,
      title: undefined,
      description: undefined,
      skipLabel: undefined,
      submitLabel: undefined,
      isSubmissionBlocked: true,
      providerStatus: "missing",
      retryProviderStatus: vi.fn(),
      clear: clearMock,
      handleSubmit: vi.fn(),
      handleSkip: vi.fn(),
    });
    const { cleanup } = await renderProbe({
      designId: "design-1",
      continuationTabId: null,
    });

    await act(async () => {
      latestHook!.handleSubmit({ q1: "answer" });
      latestHook!.handleSkip();
    });

    expect(agentChatMocks.sendToDesignAgentChat).not.toHaveBeenCalled();
    await cleanup();
  });

  it("leaves local-runtime continuations outside the hosted provider gate", async () => {
    const { cleanup } = await renderProbe({
      designId: "design-1",
      engine: "claude-cli",
    });

    expect(agentkitChatMocks.useGuidedQuestionFlow).toHaveBeenCalledWith(
      expect.objectContaining({ engine: "claude-cli" }),
    );
    await cleanup();
  });

  it("reuses the tracked continuation tab id while still requesting newTab", async () => {
    const onContinue = vi.fn();
    const { cleanup } = await renderProbe({
      designId: "design-1",
      continuationTabId: "existing-tab",
      onContinue,
    });

    await act(async () => {
      latestHook!.handleSkip();
    });

    expect(agentChatMocks.sendToDesignAgentChat).toHaveBeenCalledTimes(1);
    const call = agentChatMocks.sendToDesignAgentChat.mock.calls[0]![0];
    expect(call.newTab).toBe(true);
    expect(call.tabId).toBe("existing-tab");
    expect(onContinue).toHaveBeenCalledWith("generated-tab-id", null);

    await cleanup();
  });

  it("keeps answered questions on the existing design shell", async () => {
    const { cleanup } = await renderProbe({
      designId: "design-1",
      continuationTabId: null,
    });

    await act(async () => {
      latestHook!.handleSubmit({ q1: "answer" });
    });

    const call = agentChatMocks.sendToDesignAgentChat.mock.calls[0]![0] as {
      context?: string;
    };
    expect(call.context).toContain(
      "The design shell already exists and is the only design to modify.",
    );
    expect(call.context).toContain(
      'Use designId "design-1" for generation. Never call create-design',
    );

    await cleanup();
  });

  it("marks the continuation as the turn that must persist a design", async () => {
    const { cleanup } = await renderProbe({
      designId: "design-1",
      continuationTabId: null,
    });

    await act(async () => {
      latestHook!.handleSkip();
    });

    const call = agentChatMocks.sendToDesignAgentChat.mock.calls[0]![0] as {
      context?: string;
    };
    expect(call.context).toContain(DESIGN_MUTATION_REQUIRED_DIRECTIVE);

    await cleanup();
  });
});
