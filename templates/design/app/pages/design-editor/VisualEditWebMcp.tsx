import { defineClientAction } from "@agent-native/core/client/host";
import { useT } from "@agent-native/core/client/i18n";
import { createAgentNativeWebMcpRegistration } from "@agent-native/core/client/webmcp";
import { useEffect, useRef } from "react";

import { renderedLayerStyleAction } from "./rendered-layer-style.js";

export interface VisualEditPromptResult {
  designId: string | null;
  pendingEditCount: number;
  status: "ready" | "empty" | "session-ended" | "unknown";
  prompt: string;
}

export function hasNativeWebMcpHost(targetDocument?: Document): boolean {
  const doc =
    targetDocument ?? (typeof document === "undefined" ? undefined : document);
  if (!doc) return false;

  const hosts: Array<object | undefined> = [doc, doc.defaultView?.navigator];
  return hosts.some((host) => {
    if (!host) return false;
    return Boolean(
      (host as { modelContext?: unknown }).modelContext &&
      !Object.prototype.hasOwnProperty.call(host, "modelContext"),
    );
  });
}

export function createVisualEditWebMcpActions(args: {
  styleCopy: { title: string; description: string };
  getPrompt: () => VisualEditPromptResult;
  isCurrentScreen: (designId: string, fileId: string) => boolean;
}) {
  return [
    defineClientAction<Record<string, never>, VisualEditPromptResult>({
      name: "get-visual-edit-prompt",
      title: "Pull visual edits from Design", // i18n-ignore stable WebMCP tool title
      description: // i18n-ignore stable WebMCP tool description
        "KEY HANDOFF: Pull the latest precise instructions for applying pending visual edits from this Design canvas to the connected app source. Use this before asking the user to copy or paste anything.",
      schema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      run: () => args.getPrompt(),
    }),
    renderedLayerStyleAction(args.styleCopy, args.isCurrentScreen),
  ];
}

export function VisualEditWebMcp({
  getPrompt,
  isCurrentScreen,
}: {
  getPrompt: () => VisualEditPromptResult;
  isCurrentScreen: (designId: string, fileId: string) => boolean;
}) {
  const t = useT();
  const title = t("renderedLayerStyle.title");
  const description = t("renderedLayerStyle.description");
  const screenRef = useRef(isCurrentScreen);
  screenRef.current = isCurrentScreen;
  const getPromptRef = useRef(getPrompt);
  getPromptRef.current = getPrompt;

  useEffect(() => {
    const registration = createAgentNativeWebMcpRegistration({
      actions: createVisualEditWebMcpActions({
        styleCopy: { title, description },
        getPrompt: () => getPromptRef.current(),
        isCurrentScreen: (designId, fileId) =>
          screenRef.current(designId, fileId),
      }),
    });
    void registration.start().catch(() => {
      // WebMCP is progressive enhancement; the copy-to-clipboard path remains available.
    });
    return () => registration.stop();
  }, [title, description]);

  return null;
}
