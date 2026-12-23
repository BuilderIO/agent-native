import { useT } from "@agent-native/core/client/i18n";
import {
  formatGuidedAnswersForAgent,
  SETTLED_ANSWERS_INSTRUCTION,
  useGuidedQuestionFlow,
  type GuidedQuestionAnswers,
} from "@agent-native/toolkit/app/chat/agentkit-chat";
import { type PromptComposerSubmitOptions } from "@agent-native/toolkit/app/chat/composer/index";
import type { DesignHarnessOptions } from "@shared/design-harness/options";
import { DESIGN_MUTATION_REQUIRED_DIRECTIVE } from "@shared/mutation-turn";
import { useCallback, useState } from "react";

import { sendToDesignAgentChat } from "@/lib/agent-chat";
import { formatComposerContext } from "@/lib/composer-context";
import {
  AFTER_VARIANT_PICK,
  GENERATED_SCREEN_SNAPSHOT_BEFORE_REPAIR_DIRECTIVE,
  designCanvasIntentDirectives,
  designTaskDirectives,
  variantContentDirective,
} from "@/pages/design-editor/generation-prompt-directives";

export interface QuestionFlowModelSelection {
  model?: string;
  engine?: string;
  effort?: PromptComposerSubmitOptions["effort"];
}

export interface QuestionFlowGenerationBrief {
  designOptions?: DesignHarnessOptions;
  contextItems?: PromptComposerSubmitOptions["contextItems"];
  prompt?: string;
  images?: string[];
  uploadedFileContext?: string;
}

interface UseQuestionFlowOptions {
  enabled?: boolean;
  continuationTabId?: string | null;
  onContinue?: (
    tabId: string,
    previousRunBaseline?: {
      runId: string | null;
      verified: boolean;
      turnId?: string;
    } | null,
  ) => void;
  getPreviousRunBaseline?: (tabId: string | null | undefined) =>
    | { runId: string | null; verified: boolean; turnId?: string }
    | null
    | Promise<{
        runId: string | null;
        verified: boolean;
        turnId?: string;
      } | null>;
  getModelSelection?: () => QuestionFlowModelSelection | null | undefined;
  getGenerationBrief?: () => QuestionFlowGenerationBrief | null | undefined;
}

function designQuestionsStateKey(designId: string | undefined): string {
  return designId ? `show-questions:${designId}` : "show-questions";
}

export function buildGenerationBriefContext(
  brief: QuestionFlowGenerationBrief | null | undefined,
): string {
  return [
    brief?.prompt?.trim()
      ? [
          "## The user's original request (verbatim)",
          "This is the spec for what to build. The answers below refine it;",
          "they do not replace it. Do not restate it as a looser paraphrase.",
          "",
          brief.prompt.trim(),
        ].join("\n")
      : "",
    brief?.images?.length
      ? [
          `## ${brief.images.length} reference image(s) re-attached to this message`,
          "Treat an attached UI screenshot as a layout specification to",
          "reproduce — its structure, hierarchy, density, and component",
          "grammar — not as loose inspiration. Match it unless an answer",
          "below explicitly overrides a part of it.",
        ].join("\n")
      : "",
    brief?.uploadedFileContext?.trim() ?? "",
    formatComposerContext(brief?.contextItems),
  ]
    .filter(Boolean)
    .join("\n\n");
}

function existingDesignContinuationContext(
  designId: string | undefined,
): string {
  return designId
    ? [
        `This is a continuation of the new-design flow for existing design "${designId}".`,
        "The design shell already exists and is the only design to modify.",
        `Use designId "${designId}" for generation. Never call create-design or create-design-from-template in this continuation.`,
      ].join(" ")
    : "";
}

function continueDesignInstruction(
  designId: string | undefined,
  brief: QuestionFlowGenerationBrief | null | undefined,
): string {
  if (!designId) {
    return "Now continue the design. Honor any answer about variations: use variants only if requested; otherwise generate one polished direction.";
  }
  return [
    "Honor the answers. Only if the user requested alternatives, call present-design-variants with 2–5 distinct directions.",
    variantContentDirective(brief?.prompt, brief?.images?.length),
    AFTER_VARIANT_PICK,
    "Otherwise use generate-design for one complete, renderable index.html or the files assigned by generate-screens. Ask another question only if a required decision is missing.",
  ].join(" ");
}

export function useQuestionFlow(
  designId: string | undefined,
  {
    enabled = true,
    continuationTabId,
    onContinue,
    getPreviousRunBaseline,
    getModelSelection,
    getGenerationBrief,
  }: UseQuestionFlowOptions = {},
) {
  const t = useT();
  const stateKey = designQuestionsStateKey(designId);
  const existingDesignContext = existingDesignContinuationContext(designId);
  const flow = useGuidedQuestionFlow({
    enabled,
    engine: getModelSelection?.()?.engine,
    stateKey,
    queryKey: [stateKey],
    buildSubmitContext: ({ formattedAnswers }) =>
      [
        "The user answered the pre-generation questions.",
        existingDesignContext,
        designId ? `Design ID: ${designId}` : "",
        "",
        "Answers:",
        formattedAnswers,
        "",
        continueDesignInstruction(designId, getGenerationBrief?.()),
      ]
        .filter(Boolean)
        .join("\n"),
    buildSkipContext: () =>
      [
        existingDesignContext,
        designId
          ? `The user skipped the pre-generation questions for design ${designId}. Proceed with reasonable defaults. Generate one polished first direction unless the original prompt explicitly requested options.`
          : "The user skipped the pre-generation questions. Proceed with reasonable defaults. Generate one polished first direction unless the original prompt explicitly requested options.",
      ]
        .filter(Boolean)
        .join(" "),
  });

  const [isContinuing, setIsContinuing] = useState(false);
  const sendContinuation = useCallback(
    async (
      message: string,
      context?: string,
      { requireBrief = true }: { requireBrief?: boolean } = {},
    ) => {
      const selection = getModelSelection?.() ?? {};
      const { model, engine, effort } = selection;
      const brief = getGenerationBrief?.() ?? null;
      if (requireBrief && getGenerationBrief && !brief) {
        flow.clear();
        return;
      }
      setIsContinuing(true);
      try {
        const previousRunBaselinePromise =
          getPreviousRunBaseline?.(continuationTabId) ?? null;
        flow.clear();
        const previousRunBaseline = await previousRunBaselinePromise;
        const briefContext = buildGenerationBriefContext(brief);
        const tabId = sendToDesignAgentChat({
          message,
          context: [
            briefContext,
            ...designTaskDirectives(
              brief?.designOptions,
              brief?.images?.length,
            ),
            GENERATED_SCREEN_SNAPSHOT_BEFORE_REPAIR_DIRECTIVE,
            designCanvasIntentDirectives(brief?.prompt).join("\n"),
            context,
            DESIGN_MUTATION_REQUIRED_DIRECTIVE,
          ]
            .filter(Boolean)
            .join("\n\n"),
          submit: true,
          newTab: true,
          ...(brief?.images?.length ? { images: brief.images } : {}),
          ...(continuationTabId ? { tabId: continuationTabId } : {}),
          ...(model ? { model } : {}),
          ...(engine ? { engine } : {}),
          ...(effort ? { effort } : {}),
        });
        onContinue?.(tabId, previousRunBaseline);
      } finally {
        setIsContinuing(false);
      }
    },
    [
      continuationTabId,
      flow,
      getPreviousRunBaseline,
      getGenerationBrief,
      getModelSelection,
      onContinue,
    ],
  );

  const handleSubmit = useCallback(
    (answers: GuidedQuestionAnswers) => {
      if (flow.isSubmissionBlocked) return;
      const formattedAnswers = formatGuidedAnswersForAgent(
        answers,
        flow.questions ?? undefined,
      );
      const context = [
        "The user answered the pre-generation questions.",
        existingDesignContext,
        SETTLED_ANSWERS_INSTRUCTION,
        designId ? `Design ID: ${designId}` : "",
        "",
        "Answers:",
        formattedAnswers,
        "",
        continueDesignInstruction(designId, getGenerationBrief?.()),
      ]
        .filter(Boolean)
        .join("\n");

      void sendContinuation(
        t("agentChat.guided.submitMessage"), // i18n-key-ignore shared framework catalog
        context,
      );
    },
    [
      designId,
      flow.isSubmissionBlocked,
      flow.questions,
      getGenerationBrief,
      sendContinuation,
      t,
    ],
  );

  const handleSkip = useCallback(() => {
    if (flow.isSubmissionBlocked) return;
    const customSkipMessage = flow.payload?.skipMessage?.trim();
    if (customSkipMessage) {
      // The payload's submitContext carries the original brief, so this works
      // after the pending-generation brief is gone.
      void sendContinuation(
        customSkipMessage,
        [
          existingDesignContext,
          flow.payload?.submitContext,
          "The user rejected every direction in the current variant set. Call present-design-variants again for the same original request with another, distinct set of 2-5 directions. Do not pick, keep, or expand any previous direction, and do not delete the earlier screens.",
        ]
          .filter(Boolean)
          .join("\n\n"),
        { requireBrief: false },
      );
      return;
    }
    void sendContinuation(
      t("agentChat.guided.skipMessage"), // i18n-key-ignore shared framework catalog
      designId
        ? `${existingDesignContext} The user skipped the pre-generation questions for design ${designId}. Proceed with reasonable defaults. Generate one polished first direction unless the original prompt explicitly requested options.`
        : "The user skipped the pre-generation questions. Proceed with reasonable defaults. Generate one polished first direction unless the original prompt explicitly requested options.",
    );
  }, [
    designId,
    existingDesignContext,
    flow.isSubmissionBlocked,
    flow.payload,
    sendContinuation,
    t,
  ]);

  return {
    ...flow,
    isContinuing,
    handleSubmit,
    handleSkip,
  };
}
