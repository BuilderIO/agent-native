import type { AgentChatMessage } from "@agent-native/core/client/agent-chat";
import type { PromptComposerSubmitOptions } from "@agent-native/toolkit/app/chat/composer/index";
import { InvalidCanvasDimensionsError } from "@shared/canvas-dimensions";
import type { Dispatch, RefObject, SetStateAction } from "react";

import type { UploadedFile } from "@/components/editor/PromptDialog";
import { isAgentRunSettled, readAgentRunStatus } from "@/lib/agent-run-status";
import {
  ATTACHMENT_ONLY_MESSAGE,
  attachmentOnlyDirectives,
  isAttachmentOnlyGeneration,
} from "@/lib/attachment-only-generation";
import { formatComposerContext } from "@/lib/composer-context";
import { figmaReferenceDirectives } from "@/lib/figma-attachment";
import {
  failPendingGenerationForMissingImagePayload,
  patchPendingGeneration,
} from "@/lib/pending-generation";
import type { RetryablePrompt } from "@/pages/design-editor/command-types";
import { MAX_GENERATION_ATTEMPTS } from "@/pages/design-editor/editor-constants";
import {
  designGenerationDirectives,
  designTemplateRefinementDirectives,
  formatUploadedFileContext,
  imageAttachmentsFromUploadedFiles,
} from "@/pages/design-editor/generation-prompt-directives";
import type { DesignData } from "@/pages/design-editor/types";

export interface StartRetryGenerationArgs {
  agentSubmit: (
    message: string,
    context: string,
    options?: Omit<AgentChatMessage, "message" | "context">,
  ) => string;
  canEditDesign: boolean;
  clearAutoRetryTimer: () => void;
  clearGenerationCompleteTimer: () => void;
  design: DesignData | null;
  generationModelRef: RefObject<{
    model?: string;
    engine?: string;
    effort?: PromptComposerSubmitOptions["effort"];
    references?: PromptComposerSubmitOptions["references"];
  } | null>;
  imageAttachmentUnavailableMessage: string;
  invalidCanvasDimensionsMessage: string;
  id: string | undefined;
  outputBaselineFiles?: Array<{ id: string; contentHash: string }>;
  previousRunTabId: string | null;
  retryInFlightRef: { current: boolean };
  shouldContinueRetry: () => boolean;
  trackActiveRun: (
    tabId: string,
    options: { currentRunId?: string; currentTurnId?: string },
  ) => void;
  setGenerationChatTabId: Dispatch<SetStateAction<string | null>>;
  setGenerationIssue: Dispatch<SetStateAction<string | null>>;
  setHasPendingGeneration: Dispatch<SetStateAction<boolean>>;
  setRetryablePrompt: Dispatch<
    SetStateAction<{
      prompt: string;
      files: UploadedFile[];
      model?: PromptComposerSubmitOptions["model"];
      engine?: PromptComposerSubmitOptions["engine"];
      effort?: PromptComposerSubmitOptions["effort"];
      references?: PromptComposerSubmitOptions["references"];
      contextItems?: PromptComposerSubmitOptions["contextItems"];
      attempt?: number;
      source?: string;
      templateId?: string;
      outputBaselineFiles?: Array<{ id: string; contentHash: string }>;
      templateBaselineFiles?: Array<{ id: string; contentHash: string }>;
    } | null>
  >;
}

export async function runStartRetryGeneration(
  args: StartRetryGenerationArgs,
  promptState: RetryablePrompt,
  attempt: number,
  mode: "manual" | "auto",
) {
  // A rerender or a Retry click while a status or context read is pending
  // must not start a second submission of the same generation.
  if (args.retryInFlightRef.current) return;
  args.retryInFlightRef.current = true;
  try {
    await startRetryGeneration(args, promptState, attempt, mode);
  } finally {
    args.retryInFlightRef.current = false;
  }
}

async function startRetryGeneration(
  {
    agentSubmit,
    canEditDesign,
    clearAutoRetryTimer,
    clearGenerationCompleteTimer,
    design,
    generationModelRef,
    imageAttachmentUnavailableMessage,
    invalidCanvasDimensionsMessage,
    id,
    outputBaselineFiles,
    previousRunTabId,
    trackActiveRun,
    setGenerationChatTabId,
    setGenerationIssue,
    setHasPendingGeneration,
    setRetryablePrompt,
    shouldContinueRetry,
  }: StartRetryGenerationArgs,
  promptState: RetryablePrompt,
  attempt: number,
  mode: "manual" | "auto",
) {
  if (!id || !design || !canEditDesign) return;
  clearAutoRetryTimer();
  if (mode === "auto" && previousRunTabId) {
    // A stale mark is only a missed signal; resubmitting while the first run
    // still writes puts two agents on the same design. Only a settled thread
    // is safe to submit to; an unsettled run the server names is followed,
    // since a continuation it has not started yet still writes this design.
    const run = await readAgentRunStatus(previousRunTabId);
    if (!run.ok || !shouldContinueRetry()) return;
    const settled = isAgentRunSettled(run);
    if (!settled && (run.active || run.awaitingRedispatch || run.runId)) {
      clearGenerationCompleteTimer();
      setGenerationIssue(null);
      const { autoRetry: _autoRetry, ...retained } = promptState;
      const runIds = {
        ...(run.runId ? { currentRunId: run.runId } : {}),
        ...(run.turnId ? { currentTurnId: run.turnId } : {}),
      };
      patchPendingGeneration(id, {
        ...retained,
        title: design.title,
        ...(outputBaselineFiles !== undefined ? { outputBaselineFiles } : {}),
        attempt: promptState.attempt ?? 1,
        runTabId: previousRunTabId,
        ...runIds,
        startedAt: Date.now(),
      });
      setHasPendingGeneration(true);
      setRetryablePrompt(null);
      setGenerationChatTabId(previousRunTabId);
      trackActiveRun(previousRunTabId, runIds);
      return;
    }
    if (!settled) return;
  }
  const fileContext = formatUploadedFileContext(promptState.files);
  const attachmentOnly = isAttachmentOnlyGeneration(
    promptState.prompt,
    promptState.files,
  );
  const message = attachmentOnly ? ATTACHMENT_ONLY_MESSAGE : promptState.prompt;
  const directivePrompt = attachmentOnly ? "" : promptState.prompt;
  let images: string[];
  try {
    images = imageAttachmentsFromUploadedFiles(promptState.files);
  } catch (error) {
    if (
      !failPendingGenerationForMissingImagePayload(
        id,
        error,
        imageAttachmentUnavailableMessage,
        setGenerationIssue,
        setHasPendingGeneration,
      )
    ) {
      throw error;
    }
    setRetryablePrompt(null);
    return;
  }
  const retryLine =
    mode === "auto"
      ? `(Automatically retrying attempt ${attempt} of ${MAX_GENERATION_ATTEMPTS} — the previous attempt did not complete.)`
      : "(Retrying — the previous attempt did not complete.)";
  let generationDirectives: string[];
  try {
    generationDirectives = promptState.templateId
      ? designTemplateRefinementDirectives(
          id,
          promptState.templateId,
          images.length,
        )
      : designGenerationDirectives(
          id,
          images.length,
          directivePrompt,
          promptState.designOptions,
        );
  } catch (error) {
    if (!(error instanceof InvalidCanvasDimensionsError)) throw error;
    setGenerationIssue(invalidCanvasDimensionsMessage);
    setHasPendingGeneration(false);
    return;
  }
  const context = [
    promptState.templateId
      ? `The user picked the "${promptState.source ?? "template"}" template (id: "${promptState.templateId}").`
      : attachmentOnly
        ? `The user has design "${id}" (title: "${design.title}") open.`
        : `The user has design "${id}" (title: "${design.title}") open and wants to fill it with design files.`,
    ...(attachmentOnly ? [] : [`User request: "${promptState.prompt}"`]),
    formatComposerContext(promptState.contextItems),
    fileContext,
    "",
    retryLine,
    ...(attachmentOnly
      ? attachmentOnlyDirectives(generationDirectives)
      : generationDirectives),
    ...figmaReferenceDirectives(promptState.contextItems),
  ].join("\n");
  clearGenerationCompleteTimer();
  setGenerationIssue(null);
  const startedAt = Date.now();
  patchPendingGeneration(id, {
    prompt: promptState.prompt,
    files: promptState.files,
    designOptions: promptState.designOptions,
    title: design.title,
    model: promptState.model,
    engine: promptState.engine,
    effort: promptState.effort,
    references: promptState.references,
    contextItems: promptState.contextItems,
    source: promptState.source,
    templateId: promptState.templateId,
    ...(outputBaselineFiles !== undefined ? { outputBaselineFiles } : {}),
    templateBaselineFiles: promptState.templateBaselineFiles,
    attempt,
    startedAt,
  });
  setHasPendingGeneration(true);
  setRetryablePrompt(null);
  generationModelRef.current = {
    model: promptState.model,
    engine: promptState.engine,
    effort: promptState.effort,
    references: promptState.references,
  };
  const runTabId = agentSubmit(message, context, {
    ...(promptState.model !== undefined ? { model: promptState.model } : {}),
    ...(promptState.engine !== undefined ? { engine: promptState.engine } : {}),
    ...(promptState.effort !== undefined ? { effort: promptState.effort } : {}),
    ...(promptState.references !== undefined
      ? { references: promptState.references }
      : {}),
    images,
  });
  setGenerationChatTabId(runTabId);
  patchPendingGeneration(id, {
    prompt: promptState.prompt,
    files: promptState.files,
    designOptions: promptState.designOptions,
    title: design.title,
    model: promptState.model,
    engine: promptState.engine,
    effort: promptState.effort,
    references: promptState.references,
    source: promptState.source,
    templateId: promptState.templateId,
    ...(outputBaselineFiles !== undefined ? { outputBaselineFiles } : {}),
    templateBaselineFiles: promptState.templateBaselineFiles,
    attempt,
    runTabId,
    startedAt,
  });
}
