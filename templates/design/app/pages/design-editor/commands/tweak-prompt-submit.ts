import type { PromptComposerSubmitOptions } from "@agent-native/toolkit/app/chat/composer/index";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { TweakDefinition } from "@shared/api";
import { DESIGN_MUTATION_REQUIRED_DIRECTIVE } from "@shared/mutation-turn";
import type { TweakSelections } from "@shared/resolve-tweaks";

import type { UploadedFile } from "@/components/editor/PromptDialog";
import { sendToDesignAgentChat } from "@/lib/agent-chat";
import { MissingVisualImagePayloadError } from "@/lib/chat-image-attachments";
import { TWEAK_CONTROLS_EDIT_ACCESS_MESSAGE } from "@/pages/design-editor/editor-constants";
import {
  formatTweakDefinitionsContext,
  formatUploadedFileContext,
  imageAttachmentsFromUploadedFiles,
  referenceImageContextDirectives,
} from "@/pages/design-editor/generation-prompt-directives";
import type { DesignData, DesignFile } from "@/pages/design-editor/types";

export interface TweakPromptSubmitArgs {
  activeFile: DesignFile | undefined;
  canEditDesign: boolean;
  design: DesignData | null;
  handleTweakPromptOpenChange: (open: boolean) => void;
  imageAttachmentUnavailableMessage: string;
  id: string | undefined;
  tweakSelections: TweakSelections;
  tweaks: TweakDefinition[];
}

export function runTweakPromptSubmit(
  {
    activeFile,
    canEditDesign,
    design,
    handleTweakPromptOpenChange,
    imageAttachmentUnavailableMessage,
    id,
    tweakSelections,
    tweaks,
  }: TweakPromptSubmitArgs,
  prompt: string,
  files: UploadedFile[],
  options: PromptComposerSubmitOptions,
) {
  if (!canEditDesign) {
    toast.add({ type: "error", title: TWEAK_CONTROLS_EDIT_ACCESS_MESSAGE });
    return;
  }
  if (!design) return;
  const trimmed = prompt.trim();
  if (!trimmed) return;
  const fileContext = formatUploadedFileContext(files);
  let images: string[];
  try {
    images = imageAttachmentsFromUploadedFiles(files);
  } catch (error) {
    if (!(error instanceof MissingVisualImagePayloadError)) throw error;
    toast.add({ type: "error", title: imageAttachmentUnavailableMessage });
    return;
  }
  const currentSelections =
    Object.keys(tweakSelections).length > 0
      ? JSON.stringify(tweakSelections, null, 2)
      : "None yet.";
  const context = [
    `The user is in the Design editor tweaks panel for design id "${id}" (title: "${design.title}").`,
    activeFile
      ? `Active file: "${activeFile.filename}" (file id: "${activeFile.id}").`
      : "There is no active file yet.",
    `User request: "${trimmed}"`,
    "",
    "Existing tweak definitions:",
    formatTweakDefinitionsContext(tweaks),
    "",
    "Current selected tweak values:",
    currentSelections,
    fileContext,
    ...referenceImageContextDirectives(images.length),
    "",
    "Add or update live tweak controls for this design. Keep existing useful tweak controls unless the user explicitly asks to replace them.",
    "If a requested control needs a new CSS custom property, first read the live design with `get-design-snapshot`, update the relevant HTML/CSS so the property is used, then persist the complete updated tweak definition list through `generate-design`.",
    "For tiny source changes, prefer `edit-design`, but make sure the tweak definitions are saved so the Tweaks panel updates.",
    DESIGN_MUTATION_REQUIRED_DIRECTIVE,
  ].join("\n");

  sendToDesignAgentChat({
    message: prompt,
    context,
    submit: true,
    openSidebar: true,
    newTab: true,
    model: options.model,
    engine: options.engine,
    effort: options.effort,
    images,
  });
  handleTweakPromptOpenChange(false);
}
