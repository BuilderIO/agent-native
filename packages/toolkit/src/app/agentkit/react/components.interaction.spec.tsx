// @vitest-environment happy-dom

import { act, createElement, createRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import type { TiptapComposerHandle } from "../../../composer/TiptapComposer.js";

vi.mock("../../../design-system/index.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../../design-system/index.js")>();
  return {
    ...actual,
    Popover: ({
      trigger,
      children,
      open,
      onOpenChange,
      className,
    }: {
      trigger: ReactNode;
      children: ReactNode;
      open?: boolean;
      onOpenChange?: (open: boolean) => void;
      className?: string;
    }) =>
      createElement(
        "div",
        { className, onClick: () => onOpenChange?.(!open) },
        trigger,
        // Clicks inside an open popover never toggle it, as in the real one.
        open
          ? createElement(
              "div",
              {
                onClick: (event: { stopPropagation: () => void }) =>
                  event.stopPropagation(),
              },
              children,
            )
          : null,
      ),
  };
});

import { AgentKitClient as AgentKitClientImplementation } from "@agent-native/agentkit/client";
import type { AgentTransport } from "@agent-native/agentkit/protocol";
import {
  SESSION_REPLAY_BLOCK_ATTRIBUTE,
  SESSION_REPLAY_MASK_ATTRIBUTE,
} from "@agent-native/core/client/session-replay-privacy";

import { getComposerDraftKey } from "../../../composer/draft-key.js";
import { ComposerRuntimeAdaptersProvider } from "../../../composer/runtime-adapters.js";
import englishMessages from "../../i18n/catalogs/en-US.js";
import {
  AgentActivityItem,
  AgentInteractionItem,
  AgentKitChat as AgentKitChatImplementation,
  AgentMessageActions,
  AgentRunFailure,
} from "./components.js";
import { AgentKitProvider } from "./context.js";

class AgentKitClient extends AgentKitClientImplementation {
  constructor(
    options: ConstructorParameters<typeof AgentKitClientImplementation>[0],
  ) {
    super({ ...options, aiSetupReadiness: "not-applicable" });
  }
}

type TestProviderStatus = "configured" | "unknown" | "missing" | "unavailable";

type AgentKitChatTestProps = Parameters<
  typeof AgentKitChatImplementation
>[0] & {
  testProviderStatus?: TestProviderStatus;
  fetchTestProviderStatus?: () => Promise<TestProviderStatus>;
};

function AgentKitChat({
  testProviderStatus = "configured",
  fetchTestProviderStatus,
  ...props
}: AgentKitChatTestProps) {
  return (
    <ComposerRuntimeAdaptersProvider
      adapters={{
        models: {
          useAgentEngineConfigured: () => ({
            missing: testProviderStatus === "missing",
            state: testProviderStatus,
          }),
          fetchAgentEngineConfiguredState: async () =>
            fetchTestProviderStatus
              ? fetchTestProviderStatus()
              : testProviderStatus,
        },
      }}
    >
      <AgentKitChatImplementation {...props} />
    </ComposerRuntimeAdaptersProvider>
  );
}

describe("AgentActivityItem replay privacy", () => {
  it.each(["failed", "completed"] as const)(
    "hides only failed activity diagnostics (%s)",
    async (status) => {
      const client = new AgentKitClient({
        transport: {
          async startRun() {
            return { runId: "run-example" };
          },
          async *subscribeToRun() {},
          async cancelRun() {},
        },
      });
      const container = document.createElement("div");
      document.body.appendChild(container);
      const root = createRoot(container);
      vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
      try {
        await act(async () =>
          root.render(
            <AgentKitProvider controller={client} threadId="thread-example">
              <AgentActivityItem
                value={{
                  id: "activity-example",
                  kind: "tool",
                  label: "Example tool",
                  status,
                  detail: "Example Person's example notes.",
                  summary: [
                    { type: "text", text: "Example Document diagnostics." },
                    {
                      type: "citation",
                      title: "Example report",
                      url: "https://example.test/report?person=example",
                    },
                  ],
                }}
                threadId="thread-example"
              />
            </AgentKitProvider>,
          ),
        );
        const disclosure = container.querySelector<HTMLButtonElement>(
          "button[aria-expanded]",
        )!;
        expect(
          disclosure.closest(`[${SESSION_REPLAY_MASK_ATTRIBUTE}]`),
        ).toBeNull();
        expect(
          container
            .querySelector(".agentkit-activity-label")
            ?.closest(`[${SESSION_REPLAY_MASK_ATTRIBUTE}]`),
        ).toBeNull();
        const detail = container.querySelector(".agentkit-activity-detail");
        const error = container.querySelector(".agentkit-activity-error");
        if (status === "failed") {
          // A failure shows its error on its own masked line instead.
          expect(detail).toBeNull();
          expect(error?.textContent).toBe("Example Person's example notes");
          expect(error?.hasAttribute(SESSION_REPLAY_MASK_ATTRIBUTE)).toBe(true);
          expect(error?.hasAttribute("title")).toBe(false);
          expect(
            container.querySelector(
              ".agentkit-activity-row .conversation-activity-icon > svg",
            )?.classList,
          ).toContain("tabler-icon-alert-triangle");
        } else {
          expect(error).toBeNull();
          expect(detail?.hasAttribute(SESSION_REPLAY_MASK_ATTRIBUTE)).toBe(
            false,
          );
          expect(detail?.hasAttribute("title")).toBe(true);
        }
        await act(async () => disclosure.click());
        const summary = container.querySelector(".agentkit-activity-summary");
        expect(summary?.textContent).toContain("Example Document diagnostics.");
        expect(
          summary
            ?.querySelector('a[href^="https://example.test/report"]')
            ?.closest(`[${SESSION_REPLAY_BLOCK_ATTRIBUTE}]`) !== null,
        ).toBe(status === "failed");

        // Closing swaps in a fresh, blocked node rather than re-blocking the
        // node replay recorded while it was open.
        await act(async () => disclosure.click());
        const closed = container.querySelector(".agentkit-activity-summary");
        expect(summary?.isConnected).toBe(false);
        expect(closed?.hasAttribute(SESSION_REPLAY_BLOCK_ATTRIBUTE)).toBe(true);
      } finally {
        await act(async () => root.unmount());
        await client.shutdown();
        container.remove();
        vi.unstubAllGlobals();
      }
    },
  );
});

describe("AgentInteractionItem replay privacy", () => {
  it.each(["failed", "completed"] as const)(
    "masks only failed interaction details (%s)",
    async (kind) => {
      const client = new AgentKitClient({
        transport: {
          async startRun() {
            return { runId: "run-example" };
          },
          async *subscribeToRun() {},
          async cancelRun() {},
        },
      });
      const container = document.createElement("div");
      document.body.appendChild(container);
      const root = createRoot(container);
      vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
      try {
        await act(async () =>
          root.render(
            <AgentKitProvider controller={client} threadId="thread-example">
              <AgentInteractionItem
                value={{
                  id: "interaction-example",
                  kind,
                  agentId: "agent-example",
                  detail: "Example Person's example notes",
                }}
                threadId="thread-example"
              />
            </AgentKitProvider>,
          ),
        );
        const detail = container.querySelector(
          ".agentkit-agent-interaction-detail",
        );
        expect(detail?.textContent).toBe("Example Person's example notes");
        expect(detail?.hasAttribute(SESSION_REPLAY_MASK_ATTRIBUTE)).toBe(
          kind === "failed",
        );
        expect(detail?.hasAttribute("title")).toBe(kind !== "failed");
        expect(
          container
            .querySelector(".agentkit-agent-interaction-label")
            ?.closest(`[${SESSION_REPLAY_MASK_ATTRIBUTE}]`),
        ).toBeNull();
      } finally {
        await act(async () => root.unmount());
        await client.shutdown();
        container.remove();
        vi.unstubAllGlobals();
      }
    },
  );
});

describe("AgentKitChat interactions", () => {
  it("applies transcript layout values through clamped shared styles", async () => {
    const client = new AgentKitClient({
      transport: {
        async startRun() {
          return { runId: "run-transcript-layout" };
        },
        async *subscribeToRun() {},
        async cancelRun() {},
      },
    });
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider controller={client} threadId="thread-layout">
            <AgentKitChat
              transcriptLayout={{
                topInset: 5,
                messageLaneWidth: 730,
                messageLaneOffsetInline: -33,
                messageLaneOffsetMode: "responsive",
                messageGap: 12,
                messageLineHeight: 20,
                fontFamily: "IBM Plex Sans",
                userBubbleLineHeight: 18,
                userBubbleMaxWidth: 600,
                userBubbleOffsetInline: -10,
                userBubblePadding: { block: 8, inline: 13 },
              }}
              composerProps={{
                autoFocus: false,
                modelStatusChecksEnabled: false,
                voiceEnabled: false,
              }}
            />
          </AgentKitProvider>,
        );
      });

      const transcript = container.querySelector<HTMLElement>(
        ".agentkit-transcript-content",
      );
      const chat = container.querySelector<HTMLElement>(".agentkit-chat");
      expect(transcript).not.toBeNull();
      expect(transcript!.dataset.laneOffsetMode).toBe("responsive");
      expect(
        transcript!.style.getPropertyValue("--agentkit-transcript-top-inset"),
      ).toBe("5px");
      // The lane is shared with the composer, so it is set on the chat.
      expect(
        chat!.style.getPropertyValue("--agentkit-transcript-lane-width"),
      ).toBe("730px");
      expect(
        chat!.style.getPropertyValue(
          "--agentkit-transcript-lane-offset-inline",
        ),
      ).toBe("-33px");
      expect(
        transcript!.style.getPropertyValue("--agentkit-transcript-message-gap"),
      ).toBe("12px");
      expect(
        transcript!.style.getPropertyValue(
          "--agentkit-transcript-message-line-height",
        ),
      ).toBe("20px");
      expect(
        transcript!.style.getPropertyValue("--agentkit-transcript-font-family"),
      ).toBe("IBM Plex Sans");
      expect(
        transcript!.style.getPropertyValue(
          "--agentkit-user-bubble-line-height",
        ),
      ).toBe("18px");
      expect(
        transcript!.style.getPropertyValue("--agentkit-user-bubble-max-width"),
      ).toBe("600px");
      expect(
        transcript!.style.getPropertyValue(
          "--agentkit-user-bubble-offset-inline",
        ),
      ).toBe("-10px");
      expect(
        transcript!.style.getPropertyValue(
          "--agentkit-user-bubble-padding-block",
        ),
      ).toBe("8px");
      expect(
        transcript!.style.getPropertyValue(
          "--agentkit-user-bubble-padding-inline",
        ),
      ).toBe("13px");
    } finally {
      await act(async () => root.unmount());
      await client.shutdown();
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("preserves host submission disablement", async () => {
    const client = new AgentKitClient({
      transport: {
        async startRun() {
          return { runId: "run-host-disabled" };
        },
        async *subscribeToRun() {},
        async cancelRun() {},
      },
    });
    const composerRef = createRef<TiptapComposerHandle>();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider controller={client} threadId="thread-host-disabled">
            <AgentKitChat
              composerProps={{
                autoFocus: false,
                composerRef,
                modelStatusChecksEnabled: false,
                submissionDisabled: true,
              }}
            />
          </AgentKitProvider>,
        );
      });
      await act(async () => composerRef.current!.setText("Blocked by host"));

      expect(
        container.querySelector<HTMLButtonElement>(
          '[data-agent-composer-slot="send-button"]',
        )?.disabled,
      ).toBe(true);
    } finally {
      await act(async () => root.unmount());
      await client.shutdown();
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("shows a failed default Stop in the composer", async () => {
    const client = new AgentKitClient({
      transport: {
        async startRun() {
          return { runId: "run-stop-refused" };
        },
        async *subscribeToRun() {
          await new Promise(() => undefined);
        },
        async cancelRun() {
          throw new Error("Cancel refused");
        },
      },
    });
    const composerRef = createRef<TiptapComposerHandle>();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider controller={client} threadId="thread-stop-refused">
            <AgentKitChat
              composerProps={{
                composerRef,
                autoFocus: false,
                modelStatusChecksEnabled: false,
                voiceEnabled: false,
              }}
            />
          </AgentKitProvider>,
        );
      });
      await act(async () => composerRef.current!.setText("Run something"));
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-agent-composer-slot="send-button"]',
          )!
          .click();
        await Promise.resolve();
      });
      const stop = container.querySelector<HTMLButtonElement>(
        '[data-agent-composer-slot="stop-button"]',
      );
      expect(stop).not.toBeNull();
      await act(async () => {
        stop!.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      const alert = container.querySelector(
        '[data-agent-composer-slot="notices"] [data-notice="stop"][role="alert"]',
      );
      expect(alert?.textContent).toContain("Cancel refused");
      expect(stop!.disabled).toBe(false);
    } finally {
      await act(async () => root.unmount());
      await client.shutdown();
      container.remove();
      localStorage.removeItem(
        getComposerDraftKey("agentkit:thread-stop-refused"),
      );
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("keeps provider verification progress on the send button", async () => {
    const preflight = Promise.withResolvers<TestProviderStatus>();
    const client = new AgentKitClient({
      transport: {
        async startRun() {
          return { runId: "run-preflight" };
        },
        async *subscribeToRun() {},
        async cancelRun() {},
      },
    });
    const composerRef = createRef<TiptapComposerHandle>();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider
            controller={client}
            threadId="thread-preflight"
            slots={{
              transcript: ({ children }) =>
                createElement(
                  "div",
                  { "data-custom-transcript": true },
                  children,
                ),
            }}
          >
            <AgentKitChat
              testProviderStatus="unknown"
              fetchTestProviderStatus={() => preflight.promise}
              composerProps={{
                composerRef,
                autoFocus: false,
                modelStatusChecksEnabled: false,
                requireAgentEngine: true,
                voiceEnabled: false,
              }}
            />
          </AgentKitProvider>,
        );
      });
      await act(async () => composerRef.current!.setText("Check this message"));

      const editor = container.querySelector<HTMLElement>(
        '[contenteditable="true"]',
      )!;
      const send = container.querySelector<HTMLButtonElement>(
        '[data-agent-composer-slot="send-button"]',
      )!;
      await act(async () => {
        send.click();
        await Promise.resolve();
      });

      expect(editor.textContent).toBe("");
      expect(send.disabled).toBe(true);
      expect(send.getAttribute("aria-busy")).toBe("true");
      expect(send.querySelector(".animate-spin")).not.toBeNull();
      expect(
        Array.from(container.querySelectorAll('[role="status"]')).filter(
          (status) => status.textContent,
        ),
      ).toEqual([]);

      await act(async () => {
        preflight.resolve("configured");
        await preflight.promise;
      });

      expect(
        container.querySelector('[data-role="user"]')?.textContent,
      ).toContain("Check this message");
      // The started run swaps the send button for the default Stop button.
      expect(
        container.querySelector('[data-agent-composer-slot="stop-button"]'),
      ).not.toBeNull();
      expect(
        container.querySelector(
          '[data-agent-composer-slot="send-button"][aria-busy="true"]',
        ),
      ).toBeNull();
      expect(container.querySelector(".animate-spin")).toBeNull();
    } finally {
      preflight.resolve("configured");
      await act(async () => root.unmount());
      await client.shutdown();
      container.remove();
      localStorage.removeItem(getComposerDraftKey("agentkit:thread-preflight"));
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it.each(["default", "compact"] as const)(
    "clears the %s composer before startRun resolves and preserves the next draft",
    async (layoutVariant) => {
      const started = Promise.withResolvers<{ runId: string }>();
      const startRun = vi.fn(() => started.promise);
      const client = new AgentKitClient({
        transport: {
          startRun,
          async *subscribeToRun() {},
          async cancelRun() {},
        },
      });
      const composerRef = createRef<TiptapComposerHandle>();
      const container = document.createElement("div");
      container.style.width = layoutVariant === "compact" ? "320px" : "960px";
      document.body.appendChild(container);
      const root = createRoot(container);
      const actEnvironment = globalThis as typeof globalThis & {
        IS_REACT_ACT_ENVIRONMENT?: boolean;
      };
      const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;

      try {
        await act(async () => {
          root.render(
            <AgentKitProvider controller={client} threadId="thread-latency">
              <AgentKitChat
                composerProps={{
                  composerRef,
                  layoutVariant,
                  autoFocus: false,
                  showModelSelector: false,
                  modelStatusChecksEnabled: false,
                  voiceEnabled: false,
                  includeDefaultSlashSkills: false,
                }}
              />
            </AgentKitProvider>,
          );
        });
        const editor = container.querySelector<HTMLElement>(
          '[contenteditable="true"]',
        )!;
        expect(editor).not.toBeNull();
        await act(async () => composerRef.current!.setText("First prompt"));
        const send = container.querySelector<HTMLButtonElement>(
          '[data-agent-composer-slot="send-button"]',
        )!;
        expect(send.disabled).toBe(false);
        await act(async () => {
          send.click();
          await new Promise((resolve) => setTimeout(resolve, 0));
        });
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 0));
        });

        expect(startRun).toHaveBeenCalledOnce();
        expect(
          container.querySelector('.agentkit-message[data-role="user"]')
            ?.textContent,
        ).toContain("First prompt");
        expect(client.getThread("thread-latency").activeRunIds).toEqual([]);
        expect(editor.textContent).toBe("");
        // The accepted turn already runs: Stop takes Send's place, unbusied.
        expect(
          container.querySelector('[data-agent-composer-slot="send-button"]'),
        ).toBeNull();
        expect(
          container.querySelector('[data-agent-composer-slot="stop-button"]'),
        ).not.toBeNull();
        expect(container.querySelector(".animate-spin")).toBeNull();

        await act(async () => composerRef.current!.setText("Next draft"));
        await act(async () => started.resolve({ runId: "run-latency" }));

        expect(editor.textContent).toBe("Next draft");
        expect(startRun).toHaveBeenCalledOnce();
        expect(client.getThread("thread-latency").messages).toHaveLength(1);
      } finally {
        await act(async () => {
          started.resolve({ runId: "run-latency" });
        });
        await act(async () => root.unmount());
        await client.shutdown();
        container.remove();
        if (previousActEnvironment === undefined) {
          delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
        } else {
          actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
        }
      }
    },
  );

  it("forks from the inline Fork from here action", async () => {
    const forkThread = vi.fn(async (input) => ({
      id: `${input.threadId}-fork`,
      createdAt: "2026-09-26T00:00:00.000Z",
      updatedAt: "2026-09-26T00:00:00.000Z",
    }));
    const transport: AgentTransport = {
      capabilities: { threadForking: true },
      forkThread,
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot(threadId) {
        return {
          id: threadId,
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:00:00.000Z",
          messages: [
            {
              id: "user-actions",
              role: "user",
              status: "complete",
              parts: [{ type: "text", text: "Make a change." }],
            },
            {
              id: "assistant-actions",
              role: "assistant",
              status: "complete",
              parts: [{ type: "text", text: "Done." }],
            },
          ],
        };
      },
    };
    const client = new AgentKitClient({ transport });
    await client.loadThread("thread-actions");
    const onThreadForked = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider
            controller={client}
            threadId="thread-actions"
            onThreadForked={onThreadForked}
          >
            <AgentKitChat composer={false} />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });
      const forkButton = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Fork from here"]',
      );
      expect(forkButton).not.toBeNull();
      await act(async () => {
        forkButton?.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(forkThread).toHaveBeenCalledWith(
        expect.objectContaining({ threadId: "thread-actions" }),
        expect.anything(),
      );
      expect(onThreadForked).toHaveBeenCalledWith(
        expect.objectContaining({ id: "thread-actions-fork" }),
      );
    } finally {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      await client.shutdown();
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("edits a user message on a fork and resubmits it", async () => {
    const forkThread = vi.fn(async (input) => ({
      id: `${input.threadId}-fork`,
      createdAt: "2026-09-26T00:00:00.000Z",
      updatedAt: "2026-09-26T00:00:00.000Z",
    }));
    const startRun = vi.fn(
      async (
        _input: Parameters<NonNullable<AgentTransport["startRun"]>>[0],
      ) => ({ runId: "run-edit" }),
    );
    const onThreadForked = vi.fn();
    const transport: AgentTransport = {
      capabilities: { threadForking: true },
      forkThread,
      startRun,
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot(threadId) {
        return {
          id: threadId,
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:00:00.000Z",
          messages: [
            {
              id: "user-edit",
              role: "user",
              parts: [
                {
                  type: "text",
                  text: "Original prompt\n\n<context>private context</context>",
                },
              ],
            },
          ],
        };
      },
    };
    const client = new AgentKitClient({ transport });
    await client.loadThread("thread-edit");
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider
            controller={client}
            threadId="thread-edit"
            onThreadForked={onThreadForked}
          >
            <AgentKitChat composerProps={{ modelStatusChecksEnabled: false }} />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });
      const editButton = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Edit message"]',
      );
      expect(editButton).not.toBeNull();
      await act(async () => {
        editButton?.click();
        await Promise.resolve();
      });
      expect(
        container.querySelector('[contenteditable="true"]')?.textContent,
      ).toBe("Original prompt");

      const sendButton = container.querySelector<HTMLButtonElement>(
        '[data-agent-composer-slot="send-button"]',
      );
      expect(sendButton).not.toBeNull();
      expect(sendButton?.disabled).toBe(false);
      await act(async () => {
        sendButton?.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(forkThread).toHaveBeenCalledWith(
        expect.objectContaining({
          threadId: "thread-edit",
          fromMessageId: undefined,
        }),
        expect.anything(),
      );
      expect(onThreadForked).toHaveBeenCalledWith(
        expect.objectContaining({ id: "thread-edit-fork" }),
      );
      expect(startRun).toHaveBeenCalledWith(
        expect.objectContaining({
          threadId: "thread-edit-fork",
          messages: expect.arrayContaining([
            expect.objectContaining({
              role: "user",
              parts: [{ type: "text", text: "Original prompt" }],
            }),
          ]),
        }),
        expect.anything(),
      );
    } finally {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("blocks an edit before creating a fork when AI setup is missing", async () => {
    const setupRequired = new Error("AI setup is required");
    const assertAiSetupReady = vi.fn(async () => {
      throw setupRequired;
    });
    const forkThread = vi.fn(async (input) => ({
      id: `${input.threadId}-fork`,
      createdAt: "2026-09-26T00:00:00.000Z",
      updatedAt: "2026-09-26T00:00:00.000Z",
    }));
    const startRun = vi.fn(async () => ({ runId: "run-edit-blocked" }));
    const transport: AgentTransport = {
      capabilities: { threadForking: true },
      assertAiSetupReady,
      forkThread,
      startRun,
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot(threadId) {
        return {
          id: threadId,
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:00:00.000Z",
          messages: [
            {
              id: "user-edit-blocked",
              role: "user",
              parts: [{ type: "text", text: "Keep my prompt" }],
            },
          ],
        };
      },
    };
    const client = new AgentKitClient({ transport });
    await client.loadThread("thread-edit-blocked");
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider
            controller={client}
            threadId="thread-edit-blocked"
            onThreadForked={vi.fn()}
          >
            <AgentKitChat composerProps={{ modelStatusChecksEnabled: false }} />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>('button[aria-label="Edit message"]')
          ?.click();
        await Promise.resolve();
      });
      const editor = container.querySelector<HTMLElement>(
        '[contenteditable="true"]',
      );
      expect(editor?.textContent).toBe("Keep my prompt");

      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-agent-composer-slot="send-button"]',
          )
          ?.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(assertAiSetupReady).toHaveBeenCalledOnce();
      expect(forkThread).not.toHaveBeenCalled();
      expect(startRun).not.toHaveBeenCalled();
      expect(editor?.textContent).toBe("Keep my prompt");
    } finally {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      await client.shutdown();
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("restores a failed edit in the forked thread draft", async () => {
    const forkThread = vi.fn(async (input) => ({
      id: `${input.threadId}-fork`,
      createdAt: "2026-09-26T00:00:00.000Z",
      updatedAt: "2026-09-26T00:00:00.000Z",
    }));
    const startRun = vi.fn(async () => {
      throw new Error("Network unavailable");
    });
    const transport: AgentTransport = {
      capabilities: { threadForking: true },
      forkThread,
      startRun,
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot(threadId) {
        return {
          id: threadId,
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:00:00.000Z",
          messages: [
            {
              id: "user-edit-failed",
              role: "user",
              parts: [{ type: "text", text: "Original prompt" }],
            },
          ],
        };
      },
    };
    const client = new AgentKitClient({ transport });
    await client.loadThread("thread-edit-failed");
    const onThreadForked = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const forkDraftKey = getComposerDraftKey(
      "agentkit:thread-edit-failed-fork",
    );
    localStorage.removeItem(forkDraftKey);

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider
            controller={client}
            threadId="thread-edit-failed"
            onThreadForked={onThreadForked}
          >
            <AgentKitChat composerProps={{ modelStatusChecksEnabled: false }} />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>('button[aria-label="Edit message"]')
          ?.click();
        await Promise.resolve();
      });
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-agent-composer-slot="send-button"]',
          )
          ?.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(onThreadForked).toHaveBeenCalledWith(
        expect.objectContaining({ id: "thread-edit-failed-fork" }),
      );
      expect(localStorage.getItem(forkDraftKey)).toContain("Original prompt");

      await client.loadThread("thread-edit-failed-fork");
      await act(async () => {
        root.render(
          <AgentKitProvider
            controller={client}
            threadId="thread-edit-failed-fork"
          >
            <AgentKitChat composerProps={{ modelStatusChecksEnabled: false }} />
          </AgentKitProvider>,
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(
        container.querySelector('[contenteditable="true"]')?.textContent,
      ).toBe("Original prompt");
    } finally {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      container.remove();
      localStorage.removeItem(forkDraftKey);
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it.each(["missing attachment", "tied earlier id", "tied later id"] as const)(
    "withholds a lease-loss successor for %s",
    async (reason) => {
      const threadId = "lease-loss-reload";
      const startedAt = "2026-10-05T00:00:00.000Z";
      const error = {
        code: "aborted_execution_lease_lost",
        message: "Run interrupted.",
        retryable: false,
      };
      const failed = {
        id: "run-m",
        threadId,
        status: "failed" as const,
        startedAt,
        lastSequence: 2,
        error,
      };
      const continueRun = vi.fn(async () => ({ runId: "unexpected" }));
      const client = new AgentKitClient({
        transport: {
          async startRun() {
            return { runId: "unexpected" };
          },
          async *subscribeToRun() {},
          async cancelRun() {},
          continueRun,
          async getThreadSnapshot() {
            return {
              id: threadId,
              createdAt: startedAt,
              updatedAt: startedAt,
              runs:
                reason === "missing attachment"
                  ? [failed]
                  : [
                      failed,
                      {
                        id: reason === "tied earlier id" ? "run-a" : "run-z",
                        threadId,
                        status: "completed",
                        startedAt,
                        lastSequence: 2,
                      },
                    ],
              messages: [
                {
                  id: "source",
                  role: "user",
                  metadata: { custom: { submittedRunId: "run-m" } },
                  status: "complete",
                  parts:
                    reason === "missing attachment"
                      ? [
                          {
                            type: "file",
                            name: "lost.png",
                            mediaType: "image/png",
                          },
                        ]
                      : [{ type: "text", text: "Keep working" }],
                },
              ],
            };
          },
        },
      });
      await client.loadThread(threadId);
      const container = document.createElement("div");
      const root = createRoot(container);
      try {
        await act(async () => {
          root.render(
            <AgentKitProvider controller={client} threadId={threadId}>
              <AgentRunFailure
                error={error}
                threadId={threadId}
                runId={failed.id}
              />
            </AgentKitProvider>,
          );
        });
        expect(container.querySelector(".agentkit-run-failure")).not.toBeNull();
        expect(container.textContent).toContain(
          "Unsaved output may be missing.",
        );
        expect(container.textContent).not.toContain(error.message);
        expect(container.textContent).not.toContain("Continue");
        const attachmentGuidance =
          englishMessages["recovery.leaseAttachmentUnavailable"];
        if (reason === "missing attachment") {
          expect(container.textContent).toContain(attachmentGuidance);
        } else {
          expect(container.textContent).not.toContain(attachmentGuidance);
        }
        expect(continueRun).not.toHaveBeenCalled();
      } finally {
        await act(async () => root.unmount());
        await client.dispose();
      }
    },
  );

  it.each([
    ["resumes the stopped run's turn", true, "stale_run"],
    [
      "starts a successor only on click after lease loss",
      true,
      "aborted_execution_lease_lost",
    ],
    ["says so when the run can no longer be continued", false, "stale_run"],
  ] as const)("Continue on a stopped run %s", async (_, accepted, code) => {
    const continueRun = vi.fn(
      async (
        _input: Parameters<NonNullable<AgentTransport["continueRun"]>>[0],
      ) => {
        if (!accepted) throw new Error("This turn can no longer be continued.");
        return { runId: "run-continued" };
      },
    );
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-crashed" };
      },
      async *subscribeToRun(input) {
        if (input.runId !== "run-crashed") return;
        const base = {
          threadId: "thread-continue",
          runId: "run-crashed",
          occurredAt: "2026-10-05T00:00:00.000Z",
        };
        yield { ...base, id: "e1", sequence: 1, type: "run.started" };
        yield {
          ...base,
          id: "e2",
          sequence: 2,
          type: "run.failed",
          error: {
            code,
            message: "The agent stopped before it could finish.",
            retryable: code === "stale_run",
          },
        };
      },
      continueRun,
      async cancelRun() {},
    };
    const client = new AgentKitClient({ transport });
    const run = await client.sendMessage({
      threadId: "thread-continue",
      text: "Bill Ana and email her the invoice",
    });
    await run.completed.catch(() => undefined);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const continueButton = () =>
      [
        ...container.querySelectorAll<HTMLButtonElement>(
          ".agentkit-run-failure button",
        ),
      ].find((button) => button.textContent === "Continue");

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider
            controller={client}
            threadId="thread-continue"
            labels={{ runLeaseLost: "Unsaved output may be missing." }}
          >
            <AgentKitChat composer={false} />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });
      expect(
        container.textContent.includes("Unsaved output may be missing."),
      ).toBe(code === "aborted_execution_lease_lost");
      expect(continueRun).not.toHaveBeenCalled();
      expect(continueButton()).toBeDefined();

      await act(async () => {
        continueButton()?.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(continueRun).toHaveBeenCalledWith(
        { threadId: "thread-continue", runId: "run-crashed" },
        expect.anything(),
      );
      expect(container.textContent?.includes("can't be continued")).toBe(
        !accepted,
      );
    } finally {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("drops a refused Continue once a newer run carries the thread", async () => {
    let releaseNewerRun!: () => void;
    const newerRunHeld = new Promise<void>((resolve) => {
      releaseNewerRun = resolve;
    });
    let started = 0;
    const transport: AgentTransport = {
      async startRun() {
        started += 1;
        return { runId: started === 1 ? "run-crashed" : "run-newer" };
      },
      async *subscribeToRun(input) {
        const base = {
          threadId: "thread-continue-superseded",
          runId: input.runId,
          occurredAt: `2026-10-05T00:00:0${started}.000Z`,
        };
        yield {
          ...base,
          id: `${input.runId}-1`,
          sequence: 1,
          type: "run.started",
        };
        if (input.runId === "run-newer") {
          await newerRunHeld;
          return;
        }
        yield {
          ...base,
          id: `${input.runId}-2`,
          sequence: 2,
          type: "run.failed",
          error: {
            code: "stale_run",
            message: "The agent stopped before it could finish.",
            retryable: true,
          },
        };
      },
      async continueRun() {
        throw new Error("Run already in progress for this thread");
      },
      async cancelRun() {},
    };
    const client = new AgentKitClient({ transport });
    const first = await client.sendMessage({
      threadId: "thread-continue-superseded",
      text: "Remove the CDN links",
    });
    await first.completed.catch(() => undefined);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const refused = () =>
      container.textContent?.includes("can't be continued") ?? false;

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider
            controller={client}
            threadId="thread-continue-superseded"
          >
            <AgentKitChat composer={false} />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });
      await act(async () => {
        [
          ...container.querySelectorAll<HTMLButtonElement>(
            ".agentkit-run-failure button",
          ),
        ]
          .find((button) => button.textContent === "Continue")
          ?.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(refused()).toBe(true);

      await act(async () => {
        await client.sendMessage({
          threadId: "thread-continue-superseded",
          text: "Keep going",
        });
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(
        client.getThread("thread-continue-superseded").activeRunIds,
      ).toEqual(["run-newer"]);
      expect(refused()).toBe(false);
    } finally {
      releaseNewerRun();
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("renders the default plus control and routes chat-wide file drops to the composer", async () => {
    const transport: AgentTransport = {
      capabilities: { uploads: true },
      async startRun() {
        return { runId: "run-drop" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot(threadId) {
        return {
          id: threadId,
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:00:00.000Z",
          messages: [
            {
              id: "user-image",
              role: "user",
              parts: [
                { type: "text", text: "Review this image." },
                {
                  type: "file",
                  name: "review.png",
                  mediaType: "image/png",
                  url: "https://example.test/review.png",
                },
              ],
            },
          ],
        };
      },
    };
    const client = new AgentKitClient({ transport });
    await client.loadThread("thread-drop");
    const onAttachmentError = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const nestedAttachment = vi.fn();
    const receiveNestedAttachment = (event: Event) => {
      nestedAttachment(
        (event as CustomEvent<{ threadId: string; files: File[] }>).detail,
      );
    };
    const dispatchFileDrop = async (target: HTMLElement, file: File) => {
      const drop = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(drop, "dataTransfer", {
        value: { types: ["Files"], files: [file], dropEffect: "none" },
      });
      await act(async () => {
        target.dispatchEvent(drop);
        await Promise.resolve();
      });
      return drop;
    };

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider controller={client} threadId="thread-drop">
            <AgentKitChat composerProps={{ onAttachmentError }} />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });
      const plusButton = container.querySelector<HTMLButtonElement>(
        'button[data-agent-composer-slot="plus-button"]',
      );
      expect(plusButton).not.toBeNull();
      expect(plusButton?.getAttribute("aria-haspopup")).toBe("menu");

      const previewButton = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Preview review.png"]',
      );
      expect(previewButton).not.toBeNull();
      await act(async () => {
        previewButton?.click();
        await Promise.resolve();
      });
      expect(
        document.body
          .querySelector<HTMLImageElement>(".agentkit-image-preview img")
          ?.getAttribute("src"),
      ).toBe("https://example.test/review.png");
      const closePreview = Array.from(
        document.body.querySelectorAll<HTMLButtonElement>("button"),
      ).find((button) => button.textContent?.includes("Close preview"));
      expect(closePreview).not.toBeNull();
      await act(async () => {
        closePreview?.click();
        await Promise.resolve();
      });

      const chat = container.querySelector<HTMLElement>(".agentkit-chat");
      expect(chat).not.toBeNull();
      const file = new File(["attached"], "drop.txt", { type: "text/plain" });
      const dataTransfer = {
        types: ["Files"],
        files: [file],
        dropEffect: "none",
      };
      const dragEnter = new Event("dragenter", {
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(dragEnter, "dataTransfer", {
        value: dataTransfer,
      });
      await act(async () => {
        chat?.dispatchEvent(dragEnter);
        await Promise.resolve();
      });
      expect(container.textContent).toContain("Drop files to attach");

      const drop = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(drop, "dataTransfer", { value: dataTransfer });
      await act(async () => {
        chat?.dispatchEvent(drop);
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(container.textContent).not.toContain("Drop files to attach");
      expect(container.textContent).toContain("drop.txt");

      const nestedEditor = document.createElement("div");
      nestedEditor.addEventListener("drop", (event) => {
        event.preventDefault();
        event.stopPropagation();
      });
      chat?.appendChild(nestedEditor);

      const nestedDragEnter = new Event("dragenter", {
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(nestedDragEnter, "dataTransfer", {
        value: dataTransfer,
      });
      await act(async () => {
        nestedEditor.dispatchEvent(nestedDragEnter);
        await Promise.resolve();
      });
      expect(container.textContent).toContain("Drop files to attach");

      const nestedFile = new File(["nested attachment"], "nested-drop.txt", {
        type: "text/plain",
      });
      window.addEventListener("agentkit:attach-files", receiveNestedAttachment);
      const nestedDrop = await dispatchFileDrop(nestedEditor, nestedFile);
      expect(nestedDrop.defaultPrevented).toBe(true);
      expect(nestedAttachment).not.toHaveBeenCalled();

      const preventOnlyEditor = document.createElement("div");
      preventOnlyEditor.addEventListener("drop", (event) => {
        event.preventDefault();
      });
      chat?.appendChild(preventOnlyEditor);
      const preventOnlyFile = new File(["prevent only"], "prevent-only.txt", {
        type: "text/plain",
      });
      const preventOnlyDrop = await dispatchFileDrop(
        preventOnlyEditor,
        preventOnlyFile,
      );
      expect(preventOnlyDrop.defaultPrevented).toBe(true);
      expect(nestedAttachment).not.toHaveBeenCalled();

      const stopOnlyEditor = document.createElement("div");
      stopOnlyEditor.addEventListener("drop", (event) => {
        event.stopPropagation();
      });
      chat?.appendChild(stopOnlyEditor);
      const stopOnlyFile = new File(["stop only"], "stop-only.txt", {
        type: "text/plain",
      });
      const stopOnlyDrop = await dispatchFileDrop(stopOnlyEditor, stopOnlyFile);
      window.removeEventListener(
        "agentkit:attach-files",
        receiveNestedAttachment,
      );
      expect(container.textContent).not.toContain("Drop files to attach");
      expect(stopOnlyDrop.defaultPrevented).toBe(true);
      expect(nestedAttachment).toHaveBeenCalledTimes(1);
      expect(nestedAttachment).toHaveBeenCalledWith({
        threadId: "thread-drop",
        files: [stopOnlyFile],
      });

      const oversizedFile = new Proxy(
        new File(["small body"], "too-large.txt", { type: "text/plain" }),
        {
          get(target, property) {
            if (property === "size") return 3 * 1024 * 1024 + 1;
            return Reflect.get(target, property, target);
          },
        },
      );
      const rejectedDrop = new Event("drop", {
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(rejectedDrop, "dataTransfer", {
        value: {
          types: ["Files"],
          files: [oversizedFile],
          dropEffect: "none",
        },
      });
      await act(async () => {
        chat?.dispatchEvent(rejectedDrop);
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(onAttachmentError).toHaveBeenCalledWith(
        expect.stringContaining("too-large.txt"),
      );
    } finally {
      window.removeEventListener(
        "agentkit:attach-files",
        receiveNestedAttachment,
      );
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("attaches dropped SVGs and names rejected drops without the accept list", async () => {
    const transport: AgentTransport = {
      capabilities: { uploads: true },
      async startRun() {
        return { runId: "run-svg" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
    };
    const client = new AgentKitClient({ transport });
    const onAttachmentError = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const dropOnChat = async (file: File) => {
      const drop = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(drop, "dataTransfer", {
        value: { types: ["Files"], files: [file], dropEffect: "none" },
      });
      await act(async () => {
        container.querySelector(".agentkit-chat")?.dispatchEvent(drop);
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    };

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider controller={client} threadId="thread-svg">
            <AgentKitChat composerProps={{ onAttachmentError }} />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });

      await dropOnChat(
        new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], "logo.svg", {
          type: "image/svg+xml",
        }),
      );
      expect(container.textContent).toContain("logo.svg");
      expect(onAttachmentError).not.toHaveBeenCalled();

      await dropOnChat(
        new File(["zip"], "archive.zip", { type: "application/zip" }),
      );
      expect(onAttachmentError).toHaveBeenCalledWith(
        "archive.zip: Could not add the dropped file. Try a different format.",
      );
    } finally {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("masks the default composer's send and attachment errors", async () => {
    const transport: AgentTransport = {
      capabilities: { uploads: true },
      async startRun() {
        throw new Error("Jane Doe's notes are locked");
      },
      async *subscribeToRun() {},
      async cancelRun() {},
    };
    const client = new AgentKitClient({ transport });
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const composerError = (text: string) =>
      [
        ...container.querySelectorAll(
          '[data-agent-composer-slot="notices"] [data-agent-composer-notice] span',
        ),
      ].find((span) => span.textContent?.includes(text));

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider controller={client} threadId="thread-errors">
            <AgentKitChat
              composerProps={{
                initialText: "Summarize my notes",
                modelStatusChecksEnabled: false,
              }}
            />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });

      const drop = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(drop, "dataTransfer", {
        value: {
          types: ["Files"],
          files: [
            new File(["zip"], "Jane Doe taxes.zip", {
              type: "application/zip",
            }),
          ],
          dropEffect: "none",
        },
      });
      await act(async () => {
        container.querySelector(".agentkit-chat")?.dispatchEvent(drop);
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(
        composerError("Jane Doe taxes.zip")?.hasAttribute(
          SESSION_REPLAY_MASK_ATTRIBUTE,
        ),
      ).toBe(true);

      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-agent-composer-slot="send-button"]',
          )
          ?.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(
        composerError("Jane Doe's notes are locked")?.hasAttribute(
          SESSION_REPLAY_MASK_ATTRIBUTE,
        ),
      ).toBe(true);
    } finally {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("disables transcript file drops when the host disables uploads", async () => {
    const transport: AgentTransport = {
      capabilities: { uploads: true },
      async startRun() {
        return { runId: "run-storage-disabled" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot(threadId) {
        return {
          id: threadId,
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:00:00.000Z",
          messages: [],
        };
      },
    };
    const client = new AgentKitClient({ transport });
    await client.loadThread("thread-storage-disabled");
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const attachedFiles = vi.fn();
    window.addEventListener("agentkit:attach-files", attachedFiles);

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider
            controller={client}
            threadId="thread-storage-disabled"
          >
            <AgentKitChat composerProps={{ attachmentsEnabled: false }} />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });
      const chat = container.querySelector<HTMLElement>(".agentkit-chat");
      expect(chat).not.toBeNull();
      const dataTransfer = {
        types: ["Files"],
        files: [new File(["notes"], "notes.txt", { type: "text/plain" })],
        dropEffect: "none",
      };
      const dragEnter = new Event("dragenter", {
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(dragEnter, "dataTransfer", { value: dataTransfer });
      const drop = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(drop, "dataTransfer", { value: dataTransfer });

      await act(async () => {
        chat?.dispatchEvent(dragEnter);
        chat?.dispatchEvent(drop);
        await Promise.resolve();
      });

      expect(dragEnter.defaultPrevented).toBe(false);
      expect(drop.defaultPrevented).toBe(false);
      expect(attachedFiles).not.toHaveBeenCalled();
      expect(container.textContent).not.toContain("Drop files to attach");
    } finally {
      window.removeEventListener("agentkit:attach-files", attachedFiles);
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("submits a rating with the message trace, rich copy, and branch controls", async () => {
    const userMessage = {
      id: "user-feedback",
      role: "user" as const,
      parts: [{ type: "text" as const, text: "Question" }],
    };
    const assistantMessage = {
      id: "assistant-feedback",
      role: "assistant" as const,
      status: "complete" as const,
      createdAt: "2026-09-26T00:00:00.000Z",
      parts: [{ type: "text" as const, text: "Useful answer" }],
    };
    const submitFeedback = vi.fn(async () => undefined);
    const transport: AgentTransport = {
      capabilities: { feedback: true },
      submitFeedback,
      async startRun() {
        return { runId: "run-feedback" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot(threadId) {
        return {
          id: threadId,
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:00:00.000Z",
          messages: [userMessage, assistantMessage],
          events: [
            {
              id: "event-feedback",
              threadId,
              runId: "run-feedback",
              sequence: 1,
              occurredAt: "2026-09-26T00:00:00.000Z",
              type: "message.completed",
              message: assistantMessage,
            },
          ],
        };
      },
    };
    const client = new AgentKitClient({ transport });
    await client.loadThread("thread-feedback");
    const onCopyMessage = vi.fn(async () => true);
    const onPrevious = vi.fn(async () => undefined);
    const onNext = vi.fn(async () => undefined);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider
            controller={client}
            threadId="thread-feedback"
            labels={{ formatTimestamp: () => "localized time" }}
            onCopyMessage={onCopyMessage}
            branchNavigation={{
              index: 2,
              count: 3,
              onPrevious,
              onNext,
            }}
          >
            <AgentKitChat composer={false} />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });

      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-message-id="assistant-feedback"] button[aria-label="Copy message"]',
          )
          ?.click();
        await Promise.resolve();
      });
      expect(onCopyMessage).toHaveBeenCalledWith({
        message: assistantMessage,
        text: "Useful answer",
      });
      // The reply footer carries no timestamp; run details replace it.
      expect(
        container.querySelector('[data-message-id="assistant-feedback"] time'),
      ).toBeNull();

      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            "button[data-message-action=feedback-negative]",
          )
          ?.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(submitFeedback).toHaveBeenCalledOnce();
      expect(submitFeedback).toHaveBeenCalledWith(
        {
          threadId: "thread-feedback",
          messageId: "assistant-feedback",
          value: "negative",
          runId: "run-feedback",
          messageSeq: 1,
        },
        expect.anything(),
      );
      const feedbackButton = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Bad response"]',
      );
      expect(feedbackButton?.getAttribute("aria-pressed")).toBe("true");

      expect(container.textContent).toContain("2/3");
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            'button[aria-label="Previous branch"]',
          )
          ?.click();
        container
          .querySelector<HTMLButtonElement>('button[aria-label="Next branch"]')
          ?.click();
        await Promise.resolve();
      });
      expect(onPrevious).toHaveBeenCalledOnce();
      expect(onNext).toHaveBeenCalledOnce();
    } finally {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("falls back to plain-text clipboard copy when the host declines handling", async () => {
    const message = {
      id: "assistant-copy-fallback",
      role: "assistant" as const,
      parts: [
        {
          type: "text" as const,
          text: "Plain text answer\n<context>private context</context>",
        },
      ],
    };
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-copy-fallback" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot(threadId) {
        return {
          id: threadId,
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:00:00.000Z",
          messages: [message],
        };
      },
    };
    const client = new AgentKitClient({ transport });
    await client.loadThread("thread-copy-fallback");
    const onCopyMessage = vi.fn(async () => false);
    const writeText = vi.fn(async () => undefined);
    const clipboardDescriptor = Object.getOwnPropertyDescriptor(
      navigator,
      "clipboard",
    );
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider
            controller={client}
            threadId="thread-copy-fallback"
            onCopyMessage={onCopyMessage}
          >
            <AgentMessageActions
              threadId="thread-copy-fallback"
              value={message}
            />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>('button[aria-label="Copy message"]')
          ?.click();
        await Promise.resolve();
      });

      expect(onCopyMessage).toHaveBeenCalledWith({
        message,
        text: "Plain text answer",
      });
      expect(writeText).toHaveBeenCalledWith("Plain text answer");
    } finally {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      await client.shutdown();
      container.remove();
      if (clipboardDescriptor) {
        Object.defineProperty(navigator, "clipboard", clipboardDescriptor);
      } else {
        Reflect.deleteProperty(navigator, "clipboard");
      }
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("steers queue items with the button or empty Enter and moves items durably", async () => {
    const queuedMessages = [
      {
        id: "queued-first",
        threadId: "thread-queue",
        text: "First\n\n<context>private source context</context>",
        createdAt: "2026-09-26T00:00:00.000Z",
      },
      {
        id: "queued-second",
        threadId: "thread-queue",
        text: "Second",
        createdAt: "2026-09-26T00:00:01.000Z",
        attachments: [
          {
            type: "file" as const,
            name: "diagram.png",
            mediaType: "image/png",
            url: "https://example.test/diagram.png",
          },
        ],
      },
      {
        id: "queued-third",
        threadId: "thread-queue",
        text: "Third",
        createdAt: "2026-09-26T00:00:02.000Z",
      },
    ];
    const previousUserAgent = navigator.userAgent;
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
    });
    const moveQueuedMessageToTop = vi.fn(async () => undefined);
    const steerQueuedMessage = vi.fn(async () => undefined);
    const transport: AgentTransport = {
      capabilities: { messageQueue: true },
      moveQueuedMessageToTop,
      steerQueuedMessage,
      async startRun() {
        return { runId: "run-queue" };
      },
      async *subscribeToRun({ signal }) {
        if (!signal) return;
        await new Promise<void>((resolve) => {
          if (signal.aborted) resolve();
          else
            signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      async cancelRun() {},
      async getThreadSnapshot(threadId) {
        return {
          id: threadId,
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:00:00.000Z",
          messages: [
            {
              id: "user-context",
              role: "user" as const,
              status: "complete" as const,
              parts: [
                {
                  type: "text" as const,
                  text: "Visible request\n\n<context>private source context</context>",
                },
              ],
            },
          ],
          activeRunIds: ["run-active"],
          runs: [
            {
              id: "run-active",
              threadId,
              status: "running" as const,
              lastSequence: 0,
            },
          ],
          queuedMessages,
        };
      },
    };
    const client = new AgentKitClient({ transport });
    await client.loadThread("thread-queue");
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider controller={client} threadId="thread-queue">
            <AgentKitChat />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });
      expect(
        container.querySelector(".agentkit-user-message-text-content")
          ?.textContent,
      ).toContain("Visible request");
      expect(
        container.querySelector(".agentkit-user-message-text-content")
          ?.textContent,
      ).not.toContain("private source context");
      const queueText =
        container.querySelector('section[data-agent-message-queue="true"]')
          ?.textContent ?? "";
      expect(queueText).toContain("First");
      expect(queueText).not.toContain("private source context");
      expect(
        container
          .querySelector<HTMLImageElement>(
            'section[data-agent-message-queue="true"] img',
          )
          ?.getAttribute("src"),
      ).toBe("https://example.test/diagram.png");
      const steerButton = Array.from(
        container.querySelectorAll<HTMLButtonElement>(
          'section[data-agent-message-queue="true"] button',
        ),
      ).find((button) => button.textContent?.trim() === "Send now");
      expect(steerButton?.disabled).toBe(false);

      await act(async () => {
        root.render(
          <AgentKitProvider controller={client} threadId="thread-queue">
            <AgentKitChat composerProps={{ submissionDisabled: true }} />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });
      const blockedSteerButton = Array.from(
        container.querySelectorAll<HTMLButtonElement>(
          'section[data-agent-message-queue="true"] button',
        ),
      ).find((button) => button.textContent?.trim() === "Send now");
      expect(blockedSteerButton).toBeUndefined();
      expect(
        container.querySelector<HTMLButtonElement>(
          'section[data-agent-message-queue="true"] button[aria-label="Remove queued message"]',
        )?.disabled,
      ).toBe(false);

      await act(async () => {
        root.render(
          <AgentKitProvider controller={client} threadId="thread-queue">
            <AgentKitChat />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });

      // During a run every row offers Stop and send; only later rows also
      // offer Send next.
      const moreActions = container.querySelectorAll<HTMLButtonElement>(
        'section[data-agent-message-queue="true"] button[aria-label="More actions"]',
      );
      expect(moreActions).toHaveLength(3);
      await act(async () => {
        moreActions[0]?.click();
        await Promise.resolve();
      });
      expect(
        Array.from(
          document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
        ).map((item) => item.textContent?.trim()),
      ).toEqual(["Stop and send"]);
      await act(async () => {
        document.body.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        );
        await Promise.resolve();
      });
      await act(async () => {
        moreActions[1]?.click();
        await Promise.resolve();
      });
      await act(async () => {
        const moveToTop = Array.from(
          document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
        ).find((item) => item.textContent?.includes("Send next"));
        expect(moveToTop).toBeDefined();
        moveToTop?.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(moveQueuedMessageToTop).toHaveBeenCalledWith(
        expect.objectContaining({
          threadId: "thread-queue",
          messageId: "queued-second",
        }),
        expect.anything(),
      );
      expect(
        client.getThread("thread-queue").queuedMessages.map(({ id }) => id),
      ).toEqual(["queued-second", "queued-first", "queued-third"]);

      await act(async () => {
        Array.from(
          container.querySelectorAll<HTMLButtonElement>(
            'section[data-agent-message-queue="true"] button',
          ),
        )
          .find((button) => button.textContent?.trim() === "Send now")
          ?.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(steerQueuedMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          threadId: "thread-queue",
          messageId: "queued-second",
          deliverInActiveRun: true,
        }),
        expect.anything(),
      );

      await act(async () => {
        const composer = container.querySelector<HTMLElement>(
          ".agent-composer-prosemirror",
        );
        expect(composer?.textContent?.trim()).toBe("");
        composer?.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Enter",
            bubbles: true,
            cancelable: true,
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(steerQueuedMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          threadId: "thread-queue",
          messageId: "queued-first",
          deliverInActiveRun: true,
        }),
        expect.anything(),
      );

      const emptyComposer = container.querySelector<HTMLElement>(
        ".agent-composer-prosemirror",
      );
      await act(async () => {
        emptyComposer?.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Enter",
            bubbles: true,
            cancelable: true,
            metaKey: true,
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(
        steerQueuedMessage.mock.calls.map(([input]) => input.messageId),
      ).toEqual(["queued-second", "queued-first", "queued-third"]);
      expect(steerQueuedMessage).toHaveBeenLastCalledWith(
        expect.objectContaining({
          threadId: "thread-queue",
          messageId: "queued-third",
          deliverInActiveRun: true,
        }),
        expect.anything(),
      );
    } finally {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      await client.shutdown();
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value: previousUserAgent,
      });
    }
  });

  it("returns a detached transcript to bottom and restores automatic follow", async () => {
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-scroll" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot(threadId) {
        return {
          id: threadId,
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:00:00.000Z",
          messages: [
            {
              id: "assistant-scroll",
              role: "assistant",
              parts: [{ type: "text", text: "A long conversation." }],
            },
          ],
        };
      },
    };
    const client = new AgentKitClient({ transport });
    await client.loadThread("thread-scroll");
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    let scrollHeight = 400;

    try {
      await act(async () => {
        root.render(
          <AgentKitProvider controller={client} threadId="thread-scroll">
            <AgentKitChat composer={false} />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });
      const transcript = container.querySelector<HTMLElement>(
        ".agentkit-transcript",
      );
      expect(transcript).not.toBeNull();
      Object.defineProperty(transcript, "clientHeight", {
        configurable: true,
        value: 100,
      });
      Object.defineProperty(transcript, "scrollHeight", {
        configurable: true,
        get: () => scrollHeight,
      });
      transcript!.scrollTop = 0;
      await act(async () => {
        transcript?.dispatchEvent(new Event("scroll", { bubbles: true }));
      });
      const returnButton = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Scroll to bottom"]',
      );
      expect(returnButton).not.toBeNull();
      await act(async () => {
        returnButton?.click();
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(transcript?.scrollTop).toBe(300);
      expect(
        container.querySelector<HTMLElement>(
          ".agentkit-scroll-to-bottom-control",
        )?.dataset.visible,
      ).toBe("false");

      scrollHeight = 500;
      await act(async () => {
        await client.sendMessage({ threadId: "thread-scroll", text: "Next" });
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(transcript?.scrollTop).toBe(400);
    } finally {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      await client.shutdown();
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });

  it("sends one plan turn from /plan, and hides /plan when the host disables it", async () => {
    const startRun = vi.fn(async () => ({ runId: "run-plan" }));
    const transport: AgentTransport = {
      startRun,
      async *subscribeToRun() {},
      async cancelRun() {},
    };
    const client = new AgentKitClient({ transport });
    const composerRef = createRef<TiptapComposerHandle>();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const render = (planModeDisabled: boolean) =>
      act(async () => {
        root.render(
          <AgentKitProvider controller={client} threadId="thread-plan">
            <AgentKitChat
              composerProps={{
                autoFocus: false,
                composerRef,
                modelStatusChecksEnabled: false,
                planModeDisabled,
              }}
            />
          </AgentKitProvider>,
        );
        await Promise.resolve();
      });
    const enter = async (text: string) => {
      await act(async () => composerRef.current!.setText(text));
      await act(async () => {
        container.querySelector(".agent-composer-prosemirror")!.dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            key: "Enter",
          }),
        );
        await Promise.resolve();
      });
    };
    const chip = () =>
      container.querySelector('[data-agent-composer-slot="plan-chip"]');

    try {
      await render(false);
      expect(
        container.querySelector('[data-agent-composer-slot="mode-button"]'),
      ).toBeNull();
      await enter("/plan");
      expect(chip()).not.toBeNull();
      expect(startRun).not.toHaveBeenCalled();

      await enter("Plan the release");
      await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());
      expect(JSON.stringify(startRun.mock.calls[0])).toContain(
        '"requestMode":"plan"',
      );
      expect(chip()).toBeNull();

      await render(true);
      await enter("/plan");
      expect(chip()).toBeNull();
    } finally {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      await client.shutdown();
      container.remove();
      if (previousActEnvironment === undefined) {
        delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
      } else {
        actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      }
    }
  });
});
