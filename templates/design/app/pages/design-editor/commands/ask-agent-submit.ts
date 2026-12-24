import {
  formatAgentChatContextItemsForPrompt,
  generateTabId,
  listAgentChatContext,
  type SendToAgentChatAndConfirmResult,
} from "@agent-native/core/client/agent-chat";
import {
  type ImageAspectRatio,
  type DesignImageModelId,
} from "@shared/image-generation";

import { sendToDesignAgentChatAndConfirm } from "@/lib/agent-chat";
import type { DesignFile } from "@/pages/design-editor/types";

export interface AskAgentSubmitLayer {
  layerId: string;
  fileId: string;
  name: string;
}

export interface AskAgentSubmitArgs {
  designId: string | undefined;
  designTitle: string | undefined;
  activeFile: DesignFile | undefined;
  layers: readonly AskAgentSubmitLayer[];
  instruction?: string;
}

export interface AskAgentImageRequest {
  model: DesignImageModelId;
  aspectRatio: ImageAspectRatio;
}

export interface AskAgentSubmission {
  submitMessageId: string;
  tabId: string;
  delivery: Promise<SendToAgentChatAndConfirmResult>;
}

export function askAgentSubmitContext(
  {
    designId,
    designTitle,
    activeFile,
    layers,
    instruction,
  }: AskAgentSubmitArgs,
  stagedContext: string,
  image?: AskAgentImageRequest,
): string {
  return [
    `The user asked from the Design editor's ${image ? "Create image" : "Ask agent"} bar, in design id "${designId ?? ""}" (title: "${designTitle ?? ""}").`,
    activeFile
      ? `Active screen: "${activeFile.filename}" (file id: "${activeFile.id}").`
      : "",
    layers.length > 0
      ? [
          `Selected layers (${layers.length}):`,
          ...layers.map(
            (layer) =>
              `- ${layer.name} (layer id: "${layer.layerId}", screen id: "${layer.fileId}")`,
          ),
        ].join("\n")
      : "No layers are selected.",
    image ? imageRequestContext(image) : "",
    instruction ?? "",
    stagedContext,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function imageRequestContext({ model, aspectRatio }: AskAgentImageRequest) {
  return [
    "Image generation mode: the user wants new images, not a layout change.",
    `Call generate-image with prompt set to the user's message, models ${JSON.stringify([model])} and aspectRatio "${aspectRatio}". Do not change the models or ratio.`,
    "Then place every successful result on the canvas with insert-asset. Tell the user if it failed.",
  ].join("\n");
}

export function runAskAgentSubmit(
  args: AskAgentSubmitArgs,
  prompt: string,
  image?: AskAgentImageRequest,
): AskAgentSubmission | null {
  const message = prompt.trim();
  if (!message) return null;
  const submitMessageId = `ask-agent-${globalThis.crypto.randomUUID()}`;
  const tabId = generateTabId();
  const delivery = sendToDesignAgentChatAndConfirm(
    {
      message,
      context: askAgentSubmitContext(
        args,
        formatAgentChatContextItemsForPrompt(listAgentChatContext()),
        image,
      ),
      submit: true,
      newTab: true,
      openSidebar: false,
      tabId,
    },
    { submitMessageId },
  );
  return { submitMessageId, tabId, delivery };
}
