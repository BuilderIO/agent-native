import { DESIGN_MUTATION_REQUIRED_DIRECTIVE } from "@shared/mutation-turn";
import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { describe, expect, it, vi } from "vitest";

import { renderPromptPopovers } from "./prompt-popovers";

const hostChannel = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock("@/host/design-host-channel", () => ({
  getDesignHostChannel: () => hostChannel,
}));

const noop = vi.fn();
const pastedSpec = {
  path: "/uploads/pasted-text-1.txt",
  originalName: "pasted-text-1.txt",
  filename: "pasted-text-1.txt",
  type: "text/plain",
  size: 12,
  textContent: "Pricing page with three tiers",
};

function renderPromptProps(
  outputBaselineFiles:
    | Array<{
        id: string;
        contentHash: string;
      }>
    | undefined,
  isBuilderDesignEmbed = false,
) {
  const agentSubmit = vi.fn(() => "run-tab");
  const tree = renderPromptPopovers({
    editorCore: {
      isSignedIn: true,
      t: (key: string) => key,
      queryClient: { invalidateQueries: vi.fn() },
    },
    editorHistory: {
      isBuilderDesignEmbed,
      parentOriginRef: { current: null },
    },
    editorGenerationAndAccess: {
      canEditDesign: true,
      setGenerationIssue: noop,
      clearGenerationCompleteTimer: noop,
      generationModelRef: { current: {} },
      setHasPendingGeneration: noop,
      generationOutputBaselineRef: {
        current: outputBaselineFiles && (() => outputBaselineFiles),
      },
      agentSubmit,
      setGenerationChatTabId: noop,
      generating: false,
      promptAnchorRef: { current: null },
      tweaksEnabled: true,
      migrateMutation: { isPending: false },
      saveDesignAsTemplateMutation: {
        isPending: false,
        mutateAsync: vi.fn(),
      },
    },
    editorFilesAndSaving: {
      showPrompt: true,
      handlePromptOpenChange: noop,
      files: [],
      showTweakPrompt: true,
      handleTweakPromptOpenChange: noop,
      tweakPromptAnchorRef: { current: null },
    },
    editorActiveScreenAndGeometry: {
      makeRealDialogOpen: false,
      setMakeRealDialogOpen: noop,
      migrationResult: null,
      handleConfirmMakeReal: noop,
    },
    editorLiveEditsAndPresence: {
      saveTemplateOpen: false,
      setSaveTemplateOpen: noop,
      durableLockedLayerCount: 0,
    },
    editorToolsAndVectors: { handleTweakPromptSubmit: noop },
    editorLayoutAndStructure: {
      historyOpen: false,
      setHistoryOpen: noop,
    },
    id: "design-1",
    design: { title: "Test design", description: "" },
  } as unknown as Parameters<typeof renderPromptPopovers>[0]);

  const children = Children.toArray(
    (tree as ReactElement<{ children: ReactNode }>).props.children,
  );
  const promptProps = children.flatMap((child) => {
    if (!isValidElement<Record<string, unknown>>(child)) return [];
    const title = child.props.title;
    if (
      title !== "designEditor.generateDesign" &&
      title !== "designEditor.tweaksPromptTitle"
    ) {
      return [];
    }
    return [child.props];
  });
  return { promptProps, agentSubmit };
}

describe("Design editor prompt readiness", () => {
  it("requires AI readiness for both generation and tweak prompts", () => {
    const { promptProps } = renderPromptProps([]);
    expect(promptProps).toHaveLength(2);
    expect(promptProps.map((props) => props.requireAgentEngine)).toEqual([
      true,
      true,
    ]);
    expect(promptProps[0]?.submissionDisabled).toBe(false);
  });

  it("blocks generation submission until the output baseline is known", async () => {
    const { promptProps, agentSubmit } = renderPromptProps(undefined);
    const generatePrompt = promptProps.find(
      (props) => props.title === "designEditor.generateDesign",
    );

    expect(generatePrompt?.submissionDisabled).toBe(true);
    await expect(
      (
        generatePrompt?.onSubmit as (
          prompt: string,
          files: [],
          options: Record<string, never>,
        ) => Promise<void>
      )("Create a design", [], {}),
    ).rejects.toThrow("promptDialog.failedToSubmitPrompt");
    expect(agentSubmit).not.toHaveBeenCalled();
  });

  it("tells the agent to place an attached Figma design on the first send", async () => {
    const { promptProps, agentSubmit } = renderPromptProps([]);
    const generatePrompt = promptProps.find(
      (props) => props.title === "designEditor.generateDesign",
    );

    await (
      generatePrompt?.onSubmit as (
        prompt: string,
        files: [],
        options: Record<string, unknown>,
      ) => Promise<void>
    )("Make this Figma design", [], {
      contextItems: [
        {
          key: "figma-reference:file:App.fig:10:1",
          title: "App.fig",
          context: "Figma frames",
        },
      ],
    });

    expect(JSON.stringify(agentSubmit.mock.calls)).toContain(
      "place-figma-frames",
    );
  });

  it("asks what to do with a file sent without a typed request", async () => {
    const { promptProps, agentSubmit } = renderPromptProps([]);
    const generatePrompt = promptProps.find(
      (props) => props.title === "designEditor.generateDesign",
    );

    await (
      generatePrompt?.onSubmit as (
        prompt: string,
        files: unknown[],
        options: Record<string, unknown>,
      ) => Promise<void>
    )("Use the attached context.", [pastedSpec], {});

    expect(agentSubmit).toHaveBeenCalledWith(
      "Use the attached context.",
      expect.stringContaining("The user attached a file with no typed request"),
      expect.anything(),
    );
    const sent = JSON.stringify(agentSubmit.mock.calls);
    expect(sent).toContain("Pricing page with three tiers");
    expect(sent).not.toContain("User request:");
    expect(sent).not.toContain("wants to fill it with design files");
    expect(sent).toContain("Use `generate-design --designId=");
    expect(sent).not.toContain(DESIGN_MUTATION_REQUIRED_DIRECTIVE);
  });

  it("sends attached text inline to a host chat that takes no files", async () => {
    const { promptProps } = renderPromptProps([], true);
    const generatePrompt = promptProps.find(
      (props) => props.title === "designEditor.generateDesign",
    );

    await (
      generatePrompt?.onSubmit as (
        prompt: string,
        files: unknown[],
        options: Record<string, unknown>,
      ) => Promise<void>
    )("Build this", [pastedSpec], {});

    expect(hostChannel.send).toHaveBeenCalledWith({
      type: "agentNative.submitChat",
      data: expect.objectContaining({
        message: "Build this",
        context: expect.stringContaining("Pricing page with three tiers"),
      }),
    });
  });
});
