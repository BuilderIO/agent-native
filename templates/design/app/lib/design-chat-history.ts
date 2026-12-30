import {
  isAssistantChatHistoryVersion,
  type AssistantChatHistoryVersion,
} from "@agent-native/core/client/agent-chat";
import { callAction } from "@agent-native/core/client/hooks";
import {
  type AssistantChatHistoryConfig,
  type AssistantChatRestorePreview,
} from "@agent-native/toolkit/app/chat/chat/history-types";

export const DESIGN_FLUSH_PENDING_SAVES_EVENT =
  "agent-native:design-flush-pending-saves";

export async function flushDesignEditorSaves(): Promise<void> {
  const flushes: Promise<void>[] = [];
  window.dispatchEvent(
    new CustomEvent(DESIGN_FLUSH_PENDING_SAVES_EVENT, { detail: flushes }),
  );
  await Promise.all(flushes);
}

export function createDesignChatHistory(
  designId: string,
): AssistantChatHistoryConfig {
  return {
    beforeStart: flushDesignEditorSaves,
    list: {
      action: "list-design-versions",
      args: (threadId) => ({
        designId,
        limit: 100,
        ...(threadId ? { threadId } : {}),
      }),
      getVersions: (result: unknown) => {
        const versions =
          result && typeof result === "object"
            ? (result as { versions?: unknown }).versions
            : undefined;
        return Array.isArray(versions)
          ? versions.filter(isAssistantChatHistoryVersion)
          : null;
      },
    },
    restore: {
      action: "restore-design-version",
      args: (version: AssistantChatHistoryVersion) => ({
        designId,
        versionId: version.id,
      }),
      beforeRestore: flushDesignEditorSaves,
      preview: async (version: AssistantChatHistoryVersion) => {
        await flushDesignEditorSaves();
        return callAction<AssistantChatRestorePreview>(
          "restore-design-version",
          { designId, versionId: version.id, dryRun: true },
        );
      },
    },
  };
}
