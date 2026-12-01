import {
  formatAgentChatContextItemsForPrompt,
  generateTabId,
  listAgentChatContext,
  type SendToAgentChatAndConfirmResult,
} from "@agent-native/core/client/agent-chat";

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
}

export interface AskAgentSubmission {
  submitMessageId: string;
  tabId: string;
  delivery: Promise<SendToAgentChatAndConfirmResult>;
}

export function askAgentSubmitContext(
  { designId, designTitle, activeFile, layers }: AskAgentSubmitArgs,
  stagedContext: string,
): string {
  return [
    `The user asked from the Design editor's Ask agent bar, in design id "${designId ?? ""}" (title: "${designTitle ?? ""}").`,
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
    stagedContext,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function runAskAgentSubmit(
  args: AskAgentSubmitArgs,
  prompt: string,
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
