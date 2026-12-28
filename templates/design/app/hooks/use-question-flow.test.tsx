// @vitest-environment happy-dom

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

import { GENERATED_SCREEN_SNAPSHOT_BEFORE_REPAIR_DIRECTIVE } from "@/pages/design-editor/generation-prompt-directives";

import {
  buildGenerationBriefContext,
  useQuestionFlow,
  type QuestionFlowGenerationBrief,
} from "./use-question-flow";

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

  it.each(["skip", "answer"])(
    "keeps recovery paused through the %s baseline read",
    async (action) => {
      let finish = () => {};
      const baseline = new Promise<null>((resolve) => {
        finish = () => resolve(null);
      });
      const { cleanup } = await renderProbe({
        designId: "design-1",
        getPreviousRunBaseline: () => baseline,
      });
      await act(async () => {
        if (action === "skip") latestHook?.handleSkip();
        else latestHook?.handleSubmit({ q1: "answer" });
      });
      expect(clearMock).toHaveBeenCalledOnce();
      expect(latestHook?.isContinuing).toBe(true);
      expect(agentChatMocks.sendToDesignAgentChat).not.toHaveBeenCalled();
      await act(async () => {
        finish();
        await baseline;
      });
      expect(agentChatMocks.sendToDesignAgentChat).toHaveBeenCalledOnce();
      expect(latestHook?.isContinuing).toBe(false);
      await cleanup();
    },
  );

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

  it.each([
    ["answering", "handleSubmit", "Create a LinkedIn ad"],
    ["skipping", "handleSkip", "Create a LinkedIn ad"],
    [
      "answering a responsive prompt",
      "handleSubmit",
      "Create a simple birthday invitation card",
    ],
    [
      "skipping a responsive prompt",
      "handleSkip",
      "Create a simple birthday invitation card",
    ],
  ] as const)(
    "tells the generating continuation to read saved markup before screenshot repairs when %s",
    async (_label, action, prompt) => {
      const { cleanup } = await renderProbe({
        designId: "design-1",
        continuationTabId: null,
        getGenerationBrief: () => ({ prompt }),
      });

      await act(async () => {
        if (!latestHook) throw new Error("The question flow was not mounted");
        if (action === "handleSubmit")
          latestHook.handleSubmit({ q1: "answer" });
        else latestHook.handleSkip();
      });

      const call = agentChatMocks.sendToDesignAgentChat.mock.calls[0]?.[0] as
        | {
            context?: string;
          }
        | undefined;
      if (!call) throw new Error("Expected a question continuation");
      const context = call.context ?? "";
      const snapshot = context.indexOf("get-design-snapshot");
      const screenshot = context.indexOf("take-design-screenshot");

      expect(context).toContain("pass each `savedFiles[].id` it returns");
      expect(context).toContain(
        GENERATED_SCREEN_SNAPSHOT_BEFORE_REPAIR_DIRECTIVE,
      );
      expect(context).toContain(
        "For `present-design-variants`, follow the variant pick instructions.",
      );
      expect(screenshot).toBeGreaterThan(-1);
      expect(snapshot).toBeGreaterThan(-1);
      expect(snapshot).toBeLessThan(screenshot);

      await cleanup();
    },
  );

  it.each([
    ["answering", "handleSubmit"],
    ["skipping", "handleSkip"],
  ] as const)(
    "keeps the variant pick flow and carries the generate-design-scoped repair directive for an explicit variant prompt when %s",
    async (_label, action) => {
      const { cleanup } = await renderProbe({
        designId: "design-1",
        continuationTabId: null,
        getGenerationBrief: () => ({
          prompt: "Explore 3 directions for a habit tracker app",
        }),
      });

      await act(async () => {
        if (!latestHook) throw new Error("The question flow was not mounted");
        if (action === "handleSubmit")
          latestHook.handleSubmit({ q1: "answer" });
        else latestHook.handleSkip();
      });

      const call = agentChatMocks.sendToDesignAgentChat.mock.calls[0]?.[0] as
        | {
            context?: string;
          }
        | undefined;
      if (!call) throw new Error("Expected a question continuation");
      const context = call.context ?? "";

      expect(context).toContain("pass each `savedFiles[].id` it returns");
      expect(context).toContain(
        GENERATED_SCREEN_SNAPSHOT_BEFORE_REPAIR_DIRECTIVE,
      );
      expect(context).toContain(
        "For `present-design-variants`, follow the variant pick instructions.",
      );
      expect(context).toContain(
        action === "handleSubmit"
          ? "Call `get-design-snapshot` exactly once with the kept screen's fileId"
          : "unless the original prompt explicitly requested options",
      );

      await cleanup();
    },
  );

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
