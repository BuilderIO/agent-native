import { createAgentKitClient } from "@agent-native/agentkit/client";
import { createAgentNativeAgentKitTransport } from "@agent-native/core/client/agentkit-chat/transport";
import { getBrowserTabId } from "@agent-native/core/client/hooks";

export type BotRunScope = { kind: string } & Record<string, string>;

export async function runScopedBot({
  scope,
  runId,
  task,
}: {
  scope: BotRunScope;
  runId: string;
  task: string;
}): Promise<void> {
  const client = createAgentKitClient({
    transportOwnership: "owned",
    transport: createAgentNativeAgentKitTransport({
      actionScope: scope,
      scope: { type: scope.kind, id: runId },
      browserTabId: getBrowserTabId(),
      persistThreadSnapshots: false,
      isolateHistoryByScope: true,
    }),
  });
  try {
    const handle = await client.sendMessage({
      threadId: `${scope.kind}-${runId}-${crypto.randomUUID()}`,
      text: task,
      queueWhileRunning: false,
      metadata: { agentNativeSkipPendingSelectionContext: true },
    });
    if ("queuedMessageId" in handle) throw new Error("Bot request was queued");
    await handle.completed;
  } finally {
    await client.shutdown();
  }
}
