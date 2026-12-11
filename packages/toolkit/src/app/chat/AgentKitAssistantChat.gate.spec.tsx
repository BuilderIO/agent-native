// @vitest-environment happy-dom

import type { AgentTransport } from "@agent-native/agentkit/protocol";
import { registerBeforeAgentTurnGate } from "@agent-native/core/client/application-state";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";

import { AgentKitAssistantChat } from "./AgentKitAssistantChat.js";
import type { AssistantChatHandle } from "./chat/surface-types.js";

vi.mock("@agent-native/core/client/use-session", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/use-session")
  >()),
  useSession: () => ({
    session: { email: "test@example.test" },
    status: "authenticated",
    isLoading: false,
  }),
}));

async function submitWithGate(allow: boolean | "hang") {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const ref = createRef<AssistantChatHandle>();
  const admitComposerMessage = vi.fn(async () => ({ threadId: "unsent" }));
  const transport: AgentTransport = {
    startRun: vi.fn(),
    async *subscribeToRun() {},
    async cancelRun() {},
    async assertAiSetupReady() {},
    async getThreadSnapshot() {
      return {
        id: "unsent",
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
        messages: [],
      };
    },
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      Response.json(
        String(url).includes("/agent-engine/status")
          ? { configured: true, chatEligible: true }
          : {},
      ),
    ),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  let unregister = () => {};
  try {
    await act(async () =>
      root.render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <AgentKitAssistantChat
              threadId="unsent"
              isNewThread
              showModelSelector={false}
              ref={ref}
              createTransport={() => transport}
              admitComposerMessage={admitComposerMessage}
            />
          </QueryClientProvider>
        </MemoryRouter>,
      ),
    );
    await act(async () => ref.current?.prefillMessage("Held question"));
    const editor = () =>
      host.querySelector('[data-agent-composer-slot="editor"] .ProseMirror');
    await vi.waitFor(() => expect(editor()?.textContent).toBe("Held question"));
    const send = host.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="send-button"]',
    );
    if (!send) throw new Error("The shared Send button did not render");
    await act(async () => {
      unregister =
        allow === "hang"
          ? registerBeforeAgentTurnGate(() => new Promise<boolean>(() => {}))
          : registerBeforeAgentTurnGate(async () => allow);
    });
    await act(async () => send.click());
    if (allow === "hang") {
      const cancel = await vi.waitFor(() => {
        const button = host.querySelector<HTMLButtonElement>(
          '[role="status"] button',
        );
        if (!button) throw new Error("The Cancel button did not render");
        return button;
      });
      await act(async () => cancel.click());
    }
    await act(async () => new Promise((resolve) => setTimeout(resolve, 300)));
    return {
      admitComposerMessage,
      draft: editor()?.textContent,
      alerts: host.querySelectorAll('[role="alert"]').length,
    };
  } finally {
    unregister();
    await act(async () => root.unmount());
    queryClient.clear();
    host.remove();
    vi.unstubAllGlobals();
  }
}

it("sends when every before-turn gate allows the turn", async () => {
  const result = await submitWithGate(true);
  expect(result.admitComposerMessage).toHaveBeenCalledOnce();
});

it("keeps the draft, shows no error and sends nothing when a before-turn gate cancels", async () => {
  const result = await submitWithGate(false);
  expect(result.admitComposerMessage).not.toHaveBeenCalled();
  expect(result.draft).toBe("Held question");
  expect(result.alerts).toBe(0);
});

it("lets Cancel abort a gate that is still waiting, keeping the draft", async () => {
  const result = await submitWithGate("hang");
  expect(result.admitComposerMessage).not.toHaveBeenCalled();
  expect(result.draft).toBe("Held question");
});
