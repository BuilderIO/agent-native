import { DESIGN_MUTATION_REQUIRED_DIRECTIVE } from "@shared/mutation-turn";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readPendingGeneration: vi.fn(),
  shouldSkipPendingGenerationResume: vi.fn(() => false),
  isPendingGenerationStale: vi.fn(() => false),
  formatUploadedFileContext: vi.fn(() => ""),
  imageAttachmentsFromUploadedFiles: vi.fn((): string[] => []),
}));

vi.mock("@/lib/pending-generation", () => ({
  clearPendingGeneration: vi.fn(),
  failPendingGenerationForMissingImagePayload: vi.fn(() => false),
  isPendingGenerationStale: mocks.isPendingGenerationStale,
  patchPendingGeneration: vi.fn(),
  readPendingGeneration: mocks.readPendingGeneration,
  snapshotGenerationOutputBaseline: vi.fn(() => []),
  shouldSkipPendingGenerationResume: mocks.shouldSkipPendingGenerationResume,
}));

vi.mock("@/pages/design-editor/generation-prompt-directives", () => ({
  designGenerationDirectives: vi.fn(() => []),
  designIntakeQuestionDirectives: vi.fn(() => []),
  designTemplateRefinementDirectives: vi.fn(() => []),
  designVariantGenerationDirectives: vi.fn(() => []),
  formatUploadedFileContext: mocks.formatUploadedFileContext,
  imageAttachmentsFromUploadedFiles: mocks.imageAttachmentsFromUploadedFiles,
  promptRequestsVariantExploration: vi.fn(() => false),
}));

import { ATTACHMENT_ONLY_MESSAGE } from "@/lib/attachment-only-generation";
import {
  designGenerationDirectives,
  designIntakeQuestionDirectives,
  designTemplateRefinementDirectives,
} from "@/pages/design-editor/generation-prompt-directives";

import { runResumePendingGeneration } from "./resume-pending-generation.js";

function createArgs(
  overrides: Partial<Parameters<typeof runResumePendingGeneration>[0]> = {},
) {
  return {
    agentSubmit: vi.fn(() => "run-tab"),
    clearGenerationCompleteTimer: vi.fn(),
    design: { title: "New design" } as never,
    files: [],
    generationModelRef: { current: null } as never,
    imageAttachmentUnavailableMessage: "Attach the image again.",
    invalidCanvasDimensionsMessage: "The requested canvas size is unsupported.",
    id: "design-1",
    markGenerationStale: vi.fn(),
    setGenerationChatTabId: vi.fn(),
    setGenerationIssue: vi.fn(),
    setHasPendingGeneration: vi.fn(),
    trackAgentGeneration: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("attachment-only start", () => {
  const specFile = {
    originalName: "prompt.txt",
    type: "text/plain",
    textContent: "Build a pricing page with three tiers.",
  };

  // oracle-change: an attached task needs the generation rules it would get when typed; the turn is still not forced to change the design
  it("sends the shared attachment-only message with the file text, not a synthetic design request", async () => {
    vi.mocked(designGenerationDirectives).mockReturnValueOnce([
      "Follow the design generation rules.",
      DESIGN_MUTATION_REQUIRED_DIRECTIVE,
    ]);
    const fileContext =
      "Extracted text:\nBuild a pricing page with three tiers.";
    mocks.formatUploadedFileContext.mockReturnValue(fileContext);
    mocks.readPendingGeneration.mockReturnValue({
      prompt: ATTACHMENT_ONLY_MESSAGE,
      files: [specFile],
    });
    const args = createArgs();

    runResumePendingGeneration(args);

    await vi.waitFor(() => expect(args.agentSubmit).toHaveBeenCalledOnce());
    const [message, context] = vi.mocked(args.agentSubmit).mock.calls[0] ?? [];
    expect(message).toBe(ATTACHMENT_ONLY_MESSAGE);
    expect(message).not.toContain("Create an initial design");
    expect(context).toContain(fileContext);
    expect(context).not.toContain("User request:");
    expect(context).toContain("attached a file with no typed request");
    expect(context).toContain("Follow the design generation rules.");
    expect(context).not.toContain(DESIGN_MUTATION_REQUIRED_DIRECTIVE);
    expect(
      vi.mocked(designGenerationDirectives).mock.calls[0]?.slice(0, 3),
    ).toEqual(["design-1", 0, ""]);
  });

  it("keeps copied-template preservation directives for attachment-only retries", async () => {
    vi.mocked(designTemplateRefinementDirectives).mockReturnValueOnce([
      "Keep the copied template structure unchanged.",
    ]);
    mocks.readPendingGeneration.mockReturnValue({
      prompt: ATTACHMENT_ONLY_MESSAGE,
      files: [specFile],
      templateId: "saved-template",
    });
    const args = createArgs();

    runResumePendingGeneration(args);

    await vi.waitFor(() => expect(args.agentSubmit).toHaveBeenCalledOnce());
    expect(designTemplateRefinementDirectives).toHaveBeenCalledWith(
      "design-1",
      "saved-template",
      0,
    );
    const [, context] = vi.mocked(args.agentSubmit).mock.calls[0] ?? [];
    expect(context).toContain("attached a file with no typed request");
    expect(context).toContain("Keep the copied template structure unchanged.");
    expect(context).toContain(
      "do not call generation, edit, or question actions yet",
    );
  });

  it("skips intake questions so a task file is not answered with a questionnaire", async () => {
    mocks.readPendingGeneration.mockReturnValue({ files: [specFile] });
    const args = createArgs();

    runResumePendingGeneration(args);

    await vi.waitFor(() => expect(args.agentSubmit).toHaveBeenCalledOnce());
    expect(designIntakeQuestionDirectives).not.toHaveBeenCalled();
  });

  it("keeps typed text as the request when a file is attached", async () => {
    mocks.formatUploadedFileContext.mockReturnValue("Extracted text:\nSpec");
    mocks.readPendingGeneration.mockReturnValue({
      prompt: "Make a pricing page",
      files: [specFile],
    });
    const args = createArgs({
      design: {
        id: "design-1",
        title: "New design",
        updatedAt: "",
        projectType: "prototype",
        files: [],
        skipIntakeQuestions: false,
      },
    });

    runResumePendingGeneration(args);

    await vi.waitFor(() => expect(args.agentSubmit).toHaveBeenCalledOnce());
    const [message, context] = vi.mocked(args.agentSubmit).mock.calls[0] ?? [];
    expect(message).toBe("Make a pricing page");
    expect(context).toContain('User request: "Make a pricing page"');
    expect(context).not.toContain("attached a file with no typed request");
    expect(
      vi.mocked(designIntakeQuestionDirectives).mock.calls[0]?.slice(0, 3),
    ).toEqual(["design-1", 0, "Make a pricing page"]);
  });

  it("keeps the starter request when nothing is attached or only an image is", async () => {
    for (const files of [[], [{ originalName: "a.png", type: "image/png" }]]) {
      vi.clearAllMocks();
      mocks.imageAttachmentsFromUploadedFiles.mockReturnValue([]);
      mocks.shouldSkipPendingGenerationResume.mockReturnValue(false);
      mocks.isPendingGenerationStale.mockReturnValue(false);
      mocks.readPendingGeneration.mockReturnValue({ files });
      const args = createArgs();

      runResumePendingGeneration(args);

      await vi.waitFor(() => expect(args.agentSubmit).toHaveBeenCalledOnce());
      const [message, context] =
        vi.mocked(args.agentSubmit).mock.calls[0] ?? [];
      expect(message).toBe("Create an initial design for New design.");
      expect(context).toContain("User request:");
      expect(context).not.toContain("attached a file with no typed request");
    }
  });
});
