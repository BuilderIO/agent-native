import { readFileSync } from "node:fs";
import { join } from "node:path";

import { AgentKitClient } from "@agent-native/agentkit/client";
import type {
  AgentEvent,
  AgentTransport,
} from "@agent-native/agentkit/protocol";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { PromptComposerProps } from "../../../composer/PromptComposer.js";
import {
  defineDesignSystem,
  type IconButtonProps,
} from "../../../design-system/index.js";
import { ToolkitProvider } from "../../../provider.js";
import { AgentChat } from "./chat.js";
import {
  AgentActivityGroup,
  AgentConnectionErrorView,
  AgentKitComposer,
  AgentKitChat,
  type AgentKitComposerProps,
  AgentMessageActions,
  AgentMessagePartView,
  AgentMessageView,
  resolveAgentMessageRequestId,
  safeAgentHref,
  safeAgentImageSrc,
} from "./components.js";
import {
  AgentKitProvider,
  useAgentKit,
  type AgentRunFailureRenderProps,
} from "./context.js";
import { AgentKitRoot } from "./root.js";

it("restores guided answer receipts and keeps ordinary Q/A text as authored", async () => {
  const text = "Q: Which report?\nA: qtr_usage\nQ: Which format?\nA: Markdown";
  const legacyContext =
    "Treat every question below as settled: do not ask it again, and do not ask for a confirmation of it. Continue the work these answers were blocking.";
  const client = new AgentKitClient({
    transport: {
      async startRun() {
        return { runId: "run-example" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot() {
        return {
          id: "thread-example",
          createdAt: "2026-08-29T00:00:00.000Z",
          updatedAt: "2026-08-29T00:00:00.000Z",
          messages: [
            {
              id: "ask-message",
              role: "assistant",
              parts: [{ type: "text", text: "I have two questions." }],
            },
            {
              id: "receipt",
              role: "user",
              parts: [
                {
                  type: "text",
                  text: `${text}\n\n<context data-agentkit-context-encoding="entities-v1">\n${legacyContext}\n</context>`,
                },
              ],
            },
            {
              id: "ordinary",
              role: "user",
              parts: [{ type: "text", text }],
            },
          ],
          events: [
            {
              id: "ask-message-completed",
              threadId: "thread-example",
              runId: "run-example",
              occurredAt: "2026-08-29T00:00:00.000Z",
              sequence: 1,
              type: "message.completed",
              message: {
                id: "ask-message",
                role: "assistant",
                parts: [{ type: "text", text: "I have two questions." }],
              },
            },
          ],
          toolCalls: [
            {
              id: "ask-tool",
              name: "ask-question",
              status: "completed",
              runId: "run-example",
              messageId: "ask-message",
              input: {
                questions: JSON.stringify([
                  {
                    question: "Which report?",
                    options: [{ value: "qtr_usage", label: "Quarterly usage" }],
                  },
                ]),
              },
            },
          ],
        };
      },
    },
  });
  await client.loadThread("thread-example");

  const html = renderToStaticMarkup(
    <AgentKitProvider
      controller={client}
      threadId="thread-example"
      slots={{ message: AgentMessageView }}
    >
      <AgentKitChat composer={false} />
    </AgentKitProvider>,
  );
  expect(html).toContain('<dl class="conversation-answers" data-an-mask="">');
  expect(html).toContain(
    '<dt dir="auto">Which report?</dt><dd dir="auto">Quarterly usage</dd>',
  );
  expect(html).toContain(
    '<dt dir="auto">Which format?</dt><dd dir="auto">Markdown</dd>',
  );
  expect(html).toContain(text);
  expect(html).not.toContain(legacyContext);
});

describe("AgentConnectionErrorView replay privacy", () => {
  it("masks connection and recovery messages while preserving the headline and reconnect control", () => {
    const client = new AgentKitClient({
      transport: {
        async startRun() {
          return { runId: "run-example" };
        },
        async *subscribeToRun() {},
        async cancelRun() {},
      },
    });
    const html = renderToStaticMarkup(
      <AgentKitProvider controller={client} threadId="thread-example">
        <AgentConnectionErrorView
          error={{
            code: "runtime_error",
            message: "Example Person's connection failed.",
            retryable: true,
          }}
          threadId="thread-example"
          recover={async () => {}}
          recovering={false}
          recoveryError={new Error("Example Document recovery failed.")}
          dismiss={() => {}}
        />
      </AgentKitProvider>,
    );
    expect(html).toContain(
      '<span data-an-mask="">Example Person&#x27;s connection failed.</span>',
    );
    // oracle-change: the work-summary row no longer renders a chevron, so its visibility rule was removed.
    expect(html).toContain(
      '<span data-an-mask="" class="block">Example Document recovery failed.</span>',
    );
    expect(html).toContain('data-tone="warning"');
    expect(html).toContain('role="alert"');
    expect(html).toContain("Reconnect");
    expect(html).toContain('aria-label="Dismiss"');
  });
});

function withAiReadiness(transport: AgentTransport): AgentTransport {
  return { ...transport, assertAiSetupReady: async () => {} };
}

describe("AgentMessageActions request IDs", () => {
  it("prefers an explicit request ID and never uses the local message ID", () => {
    expect(
      resolveAgentMessageRequestId(
        {
          id: "local-message-id",
          role: "assistant",
          parts: [],
          metadata: {
            custom: { requestId: "request-1", runId: "run-1" },
          },
        },
        [],
      ),
    ).toBe("request-1");
  });

  it("resolves the server run ID from the message lifecycle event", () => {
    const event = {
      id: "event-1",
      threadId: "thread-1",
      runId: "run-1",
      sequence: 1,
      occurredAt: "2026-09-16T00:00:00.000Z",
      type: "message.completed",
      message: {
        id: "assistant-1",
        role: "assistant",
        parts: [],
      },
    } satisfies AgentEvent;

    expect(
      resolveAgentMessageRequestId(
        { id: "assistant-1", role: "assistant", parts: [] },
        [event],
      ),
    ).toBe("run-1");
  });
});

describe("AgentMessageActions layout", () => {
  it.each(["user", "assistant"] as const)(
    "identifies standalone %s footers without requiring a message wrapper",
    (role) => {
      const client = new AgentKitClient({
        transport: {
          async startRun() {
            return { runId: "run-1" };
          },
          async *subscribeToRun() {},
          async cancelRun() {},
        },
      });
      const html = renderToStaticMarkup(
        <AgentKitProvider controller={client} threadId="thread-1">
          <AgentMessageActions
            threadId="thread-1"
            value={{
              id: "message-1",
              role,
              parts: [{ type: "text", text: "Hello" }],
            }}
          />
        </AgentKitProvider>,
      );

      expect(html).toContain(
        `class="agentkit-message-actions" data-role="${role}"`,
      );
      expect(html).toContain('aria-label="Copy message"');
    },
  );

  it("drops an older user message's hover row by padding, so the pointer never crosses a gap that ends the hover", () => {
    const styles = readFileSync(new URL("./chat.css", import.meta.url), "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = Array.from(styles.matchAll(/([^{}]+)\{([^{}]*)\}/g));
    const rule = (selector: string) =>
      rules.find(
        (match) => match[1]?.trim().replace(/\s+/g, " ") === selector,
      )?.[2];
    const hoverRow =
      '.agentkit-message-actions[data-role="user"]:not( [data-latest="true"], [data-has-error="true"] )';

    expect(rule(hoverRow)).toContain("margin-block-start: 0;");
    expect(rule(hoverRow)).toContain("padding-block-start: 0.25rem;");
    expect(rule(hoverRow)).toContain("min-block-size: 1.75rem;");
  });

  it("clusters user controls at the logical end without changing assistant grouping", () => {
    const styles = readFileSync(new URL("./chat.css", import.meta.url), "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/^ {2}/gm, "");
    const rules = Array.from(styles.matchAll(/([^{}]+)\{([^{}]*)\}/g));
    const rule = (selector: string) =>
      rules.find(
        (match) => match[1].trim().replace(/\s+/g, " ") === selector,
      )?.[2];
    const user = '.agentkit-message-actions[data-role="user"]';

    expect(rule(".agentkit-message-actions")).toContain(
      "justify-content: space-between;",
    );
    expect(rule(".agentkit-message-actions")).toContain("flex-wrap: wrap;");
    expect(rule(".agentkit-message-actions-trailing")).toContain(
      "margin-inline-start: auto;",
    );
    expect(rule(user)).toContain("justify-content: flex-end;");
    expect(rule(`${user} .agentkit-message-actions-leading`)).toContain(
      "flex-shrink: 0;",
    );
    expect(rule(`${user} .agentkit-message-actions-trailing`)).toContain(
      "margin-inline-start: 0;",
    );
    expect(rule(`${user} .agentkit-message-actions-trailing`)).toContain(
      "max-inline-size: 100%;",
    );
    expect(rule(`${user} time`)).toContain("min-inline-size: 0;");
    expect(rule(`${user} time`)).toContain("overflow-wrap: anywhere;");
    expect(rule(`${user} time`)).not.toContain("overflow: hidden;");
    expect(rule(`${user} .agentkit-command-error`)).toContain(
      "overflow-wrap: anywhere;",
    );
    expect(rule(`${user} .agentkit-command-error`)).toContain(
      "flex-basis: 100%;",
    );
    expect(rule(`${user} .agentkit-command-error`)).toContain(
      "text-align: end;",
    );
  });
});

describe("AgentKitChat", () => {
  it("renders the complete reference surface from one managed component", () => {
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-1" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
    };

    const html = renderToStaticMarkup(
      <AgentChat transport={transport} threadId="thread-1" load="manual" />,
    );

    expect(html).toContain("agentkit-chat");
    expect(html).toContain("agentkit-transcript");
    expect(html).toContain("agentkit-composer");
    expect(html).toContain('data-empty-composer-placement="center"');
  });

  it("keeps externally rendered conversations out of the empty layout", () => {
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-1" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
    };

    const html = renderToStaticMarkup(
      <AgentChat
        transport={transport}
        threadId="thread-1"
        load="manual"
        hasRenderedMessages
      />,
    );

    expect(html).toContain('data-empty="false"');
    expect(html).toContain('data-empty-composer-placement="bottom"');
  });

  it("keeps custom compositions on the same managed controller boundary", () => {
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-1" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
    };

    const html = renderToStaticMarkup(
      <AgentKitRoot transport={transport} threadId="thread-1" load="manual">
        <div data-product-surface="true" />
      </AgentKitRoot>,
    );

    expect(html).toContain('data-product-surface="true"');
  });

  it("forwards an explicit no-shared-readiness setting to custom transports", async () => {
    let controller: ReturnType<typeof useAgentKit>["controller"] | undefined;
    function ControllerProbe() {
      controller = useAgentKit().controller;
      return null;
    }
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-1" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
    };

    renderToStaticMarkup(
      <AgentKitRoot
        transport={transport}
        clientOptions={{ aiSetupReadiness: "not-applicable" }}
        threadId="thread-1"
        load="manual"
      >
        <ControllerProbe />
      </AgentKitRoot>,
    );

    if (!controller) throw new Error("AgentKitRoot did not create a client.");
    await expect(controller.assertAiSetupReady()).resolves.toBeUndefined();
  });

  it("renders agent-authored suggestions only after the runtime publishes them", async () => {
    const transport: AgentTransport = {
      capabilities: { suggestions: true },
      async startRun() {
        return { runId: "run-suggestions" };
      },
      async *subscribeToRun() {
        const base = {
          threadId: "thread-1",
          runId: "run-suggestions",
          occurredAt: "2026-08-29T00:00:00.000Z",
        };
        yield {
          ...base,
          id: "event-1",
          sequence: 1,
          type: "run.started",
        } as const;
        yield {
          ...base,
          id: "event-2",
          sequence: 2,
          type: "suggestions.updated",
          suggestions: [
            {
              id: "review-release",
              label: "Review release summary",
              prompt: "Review the release summary in detail.",
            },
          ],
        } as const;
        yield {
          ...base,
          id: "event-3",
          sequence: 3,
          type: "run.completed",
        } as const;
      },
      async cancelRun() {},
    };
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    const run = await client.sendMessage({
      threadId: "thread-1",
      text: "Prepare the release",
    });
    await run.completed;

    const html = renderToStaticMarkup(
      <AgentKitProvider controller={client} threadId="thread-1">
        <AgentKitChat />
      </AgentKitProvider>,
    );

    expect(html).toContain('data-agent-suggestion-bar="true"');
    // The visible caption names the chip group.
    const title = html.match(
      /<[^>]+id="([^"]+)"[^>]*data-agent-suggestion-title="true"[^>]*>Suggested actions</,
    );
    expect(title).not.toBeNull();
    expect(html).toContain(`aria-labelledby="${title?.[1]}"`);
    expect(html).toContain("Review release summary");
  });

  it("lets a failed source wrap to its whole reason instead of clipping it", () => {
    const styles = readFileSync(new URL("./chat.css", import.meta.url), "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = Array.from(styles.matchAll(/([^{}]+)\{([^{}]*)\}/g));
    const rule = (selector: string) =>
      rules.find(
        (match) => match[1]?.trim().replace(/\s+/g, " ") === selector,
      )?.[2];
    const text = rule(".agentkit-work-source-failure-text");

    expect(text).toContain("overflow-wrap: anywhere;");
    expect(text).not.toContain("line-clamp");
    expect(text).not.toContain("overflow: hidden");
  });

  it("ships standalone fallbacks for every internally rendered Toolkit surface", () => {
    const styles = readFileSync(new URL("./chat.css", import.meta.url), "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/^ {2}/gm, "");

    expect(styles).toContain('[data-agent-composer-slot="root"]');
    expect(styles).toContain('[data-agent-message-queue="true"]');
    expect(styles).toMatch(
      /\[data-agent-message-queue="true"\]\[data-agent-message-queue-variant="recessed"\] \{[\s\S]*border: 0;[\s\S]*border-radius: var\(--agentkit-radius-inner\) var\(--agentkit-radius-inner\) 0 0;/,
    );
    expect(styles).toContain("margin: 0 auto;");
    expect(styles).not.toContain("margin: 0 auto -1rem;");
    expect(styles).toContain('[data-agent-native-composer-popover="true"]');
    expect(styles).toMatch(/^@layer components \{$/m);
    expect(styles).toContain('[data-agent-suggestion-bar="true"]');
    expect(styles).not.toContain("@source");
    expect(styles).not.toContain('@import "@agent-native/toolkit/styles.css"');
    expect(styles).toMatch(
      /:where\(\.agentkit-chat\)[\s\S]*inline-size: 100%;[\s\S]*block-size: 100%;[\s\S]*min-inline-size: 0;[\s\S]*min-block-size: 0;/,
    );
    expect(styles).toMatch(
      /:where\(\.agentkit-chat\)[\s\S]*grid-template-columns: minmax\(0, 1fr\);/,
    );
    expect(styles).toContain(
      ".agentkit-chat-footer {\n  position: relative;\n  grid-column: 1;\n  grid-row: 3;",
    );
    expect(styles).toMatch(
      /\.agentkit-chat-footer \{[\s\S]*min-inline-size: 0;/,
    );
    expect(styles).toMatch(
      /\.agentkit-composer-stack \{[\s\S]*min-inline-size: 0;/,
    );
    expect(styles).toContain(
      ".agentkit-transcript {\n  grid-column: 1;\n  grid-row: 2;",
    );
    expect(styles).toMatch(
      /\.agentkit-transcript \{[\s\S]*container-name: agentkit-transcript;[\s\S]*container-type: inline-size;[\s\S]*inline-size: 100%;[\s\S]*overflow-y: auto;/,
    );
    expect(styles).toContain(
      "@container agentkit-transcript (max-width: 74.999rem)",
    );
    expect(styles).not.toMatch(
      /\.agentkit-transcript \{[^}]*inline-size: min\(100%, 47rem\);/,
    );
    expect(styles).toMatch(
      /\.agentkit-transcript-content \{[\s\S]*inline-size: min\(100%, var\(--agentkit-lane-width\)\);[\s\S]*margin-inline: auto;[\s\S]*inset-inline-start: clamp\([\s\S]*var\(--agentkit-transcript-lane-offset-inline, 0px\),[\s\S]*padding: var\(--agentkit-transcript-padding\) var\(--agentkit-lane-gutter\);[\s\S]*padding-block-start: var\(\s*--agentkit-transcript-top-inset,\s*var\(--agentkit-transcript-padding\)\s*\);/,
    );
    expect(styles).toContain(
      "margin-block: 0 var(--agentkit-transcript-message-gap, var(--space-5));",
    );
    expect(styles).toMatch(
      /--conversation-font-family:\s*var\(\s*--agentkit-transcript-font-family,\s*var\(--font-family-sans\)\s*\);/,
    );
    expect(styles).toMatch(
      /--conversation-line-height:\s*var\(\s*--agentkit-transcript-message-line-height,\s*var\(--line-height-3\)/,
    );
    expect(styles).toContain(
      "--conversation-bubble-line-height: var(--agentkit-user-bubble-line-height);",
    );
    expect(styles).toContain("var(--agentkit-user-bubble-max-width, 38rem)");
    expect(styles).toContain("--agentkit-user-bubble-padding-block");
    expect(styles).toContain("--agentkit-user-bubble-padding-inline");
    expect(styles).toContain(
      "inset-inline-start: var(--agentkit-user-bubble-offset-inline, 0px);",
    );
    expect(styles).toMatch(
      /@container agentkit-chat \(max-width: 40rem\) \{[\s\S]*--conversation-bubble-width: 94%;/,
    );
    expect(styles).toContain("overflow-anchor: none;");
    expect(styles).toMatch(
      /\.agentkit-agent \{[\s\S]*min-block-size: 1\.25rem;\n\s+padding: 0 0\.5rem;[\s\S]*border: 1px solid var\(--agentkit-border\);[\s\S]*border-radius: var\(--agentkit-radius-xs\);[\s\S]*background: var\(--agentkit-subtle\);/,
    );
    expect(styles).toContain("overscroll-behavior-block: contain;");
    expect(styles).toContain("max-block-size: 12.5rem;");
    expect(styles).toContain(".agentkit-mention-label {");
    expect(styles).toContain(".agentkit-file-drop-overlay {");
    expect(styles).toContain("scrollbar-color: transparent transparent;");
    expect(styles).toMatch(
      /\.agentkit-transcript:is\(\[data-scrollbar-visible="true"\], :hover\)[\s\S]*var\(--agentkit-text-muted\) 42%/,
    );
    expect(styles).toMatch(
      /\.agentkit-transcript:is\([\s\S]*?\)::-webkit-scrollbar-thumb/,
    );
    expect(styles).toContain("grid-column: 1;");
    expect(styles.replace(/\s+/g, " ")).toContain(
      "grid-template-rows: minmax(var(--agentkit-chat-header-reserve, 0px), 1fr) auto var(--space-4) auto minmax(0, 1fr);",
    );
    // A centered empty state taller than the panel scrolls instead of clipping.
    expect(styles).toMatch(
      /\.agentkit-chat\[data-empty="true"\]\[data-empty-composer-placement="center"\] \{\s*overflow-y: auto;/,
    );

    expect(styles).toMatch(
      /\.agentkit-chat-header \{[^}]*padding-inline-start: calc\(\s*var\(--agentkit-header-lane-gutter\) \+ var\(--agentkit-lane-gutter\) \+\s*var\(--agentkit-header-lane-offset\)/,
    );
    expect(styles).toMatch(
      /\.agentkit-chat-header \{[^}]*padding-inline-end: calc\(\s*var\(--agentkit-header-lane-gutter\) \+ var\(--agentkit-lane-gutter\) -\s*var\(--agentkit-header-lane-offset\)/,
    );
    expect(styles).not.toContain(".agentkit-chat-toolbar :where(button");
    expect(styles).not.toContain(".agentkit-message-toolbar button:hover");
    expect(styles).not.toContain("var(--shadow-color,");
    expect(styles).not.toContain("light-dark(");
    expect(styles).not.toContain("--agentkit-elevation-shadow-color");
    expect(styles).toContain("var(--agent-kit-composer-elevation, none)");
    expect(styles).toContain("--agent-kit-composer-border-color,");
    expect(styles).toContain("--agent-kit-composer-focus-border-color,");
    expect(styles).toMatch(
      /\.agentkit-composer\[data-agent-composer-slot="root"\],\s*\.agentkit-question \{[^}]*--composer-line: var\(--agentkit-composer-border\);/,
    );
    expect(styles).toContain("--agent-kit-composer-toolbar-control-font-size,");
    expect(styles).toContain(
      "--agent-kit-composer-toolbar-control-line-height,",
    );
    expect(styles).toContain(
      "--agent-kit-composer-toolbar-control-font-weight,",
    );
    expect(styles).not.toContain(".agentkit-composer button");
    // Named composer controls carry token-driven utilities; only plain host
    // toolbar buttons fall back to these rules.
    const hostToolbarButtonRule = styles.match(
      /\[data-agent-composer-slot="toolbar"\]\s*> :where\(button:not\(\[data-agent-composer-slot\]\)\) \{([^}]*)\}/,
    )?.[1];
    expect(hostToolbarButtonRule).toContain(
      "font-size: var(--agentkit-composer-toolbar-control-font-size)",
    );
    expect(hostToolbarButtonRule).toContain(
      "block-size: var(--agentkit-composer-toolbar-control-size)",
    );
    expect(hostToolbarButtonRule).not.toContain("font: inherit");
    expect(styles).toContain("--agentkit-composer-model-max-width: 11rem;");
    // Narrow composers never cap the chip below the room it has.
    const narrowToolbarRule = styles.match(
      /@container \(max-width: 24rem\) \{\s*\.agentkit-composer \[data-agent-composer-slot="toolbar"\] \{([^}]*)\}/,
    )?.[1];
    expect(narrowToolbarRule).toMatch(
      /--agentkit-composer-toolbar-control-gap: var\(\s*--agent-kit-composer-toolbar-control-gap-narrow,\s*0\s*\);/,
    );
    expect(narrowToolbarRule).not.toContain(
      "--agentkit-composer-model-max-width",
    );
    const composerPopoverRule = styles.match(
      /\[data-agent-native-composer-popover="true"\] \{([^}]*)\}/,
    )?.[1];
    expect(composerPopoverRule).not.toContain("position: fixed");
    expect(styles).toContain("var(--agent-kit-recessed-surface, Canvas)");
    expect(styles).toContain("var(--agent-kit-raised-surface,");
    expect(styles).toContain("var(--agent-kit-text, CanvasText)");
    expect(styles).not.toMatch(
      /var\(--(?:background|foreground|card|popover|muted|border|primary|destructive|ring)(?:,|\))/,
    );
    expect(styles).toContain(
      '[data-agent-native-mention-popover="true"]\n  > div\n  > div\n  > div:not(:has([data-mention-index]))',
    );
    expect(styles).not.toContain(
      '[data-agent-native-composer-popover="true"]\n  > div\n  > div\n  > div:not(:has([data-mention-index]))',
    );
    const composerFocusRule = styles.match(
      /\.agentkit-composer\[data-agent-composer-slot="root"\],\s*\.agentkit-question \{([^}]*)\}/,
    )?.[1];
    expect(composerFocusRule).toContain(
      "--composer-focus-line: var(--agentkit-composer-focus-border)",
    );
    expect(composerFocusRule).not.toContain("var(--agentkit-border)");
    expect(composerFocusRule).not.toContain("var(--agentkit-focus)");
  });

  it("keeps slash discovery typed and explicitly forwarded to PromptComposer", () => {
    const onSlashCommand: NonNullable<
      PromptComposerProps["onSlashCommand"]
    > = () => undefined;
    const props = {
      slashCommands: [
        { name: "review", description: "Review the current workspace" },
      ],
      slashSkills: [
        {
          name: "release-review",
          description: "Review a release",
          path: "/skills/release-review",
          source: "codebase" as const,
        },
      ],
      includeDefaultSlashCommands: false,
      includeDefaultSlashSkills: false,
      onSlashCommand,
    } satisfies AgentKitComposerProps;

    expect(props.onSlashCommand).toBe(onSlashCommand);

    const source = readFileSync(
      join(process.cwd(), "src/app/agentkit/react/components.tsx"),
      "utf8",
    ).replace(/\r\n/g, "\n");
    // Optional props reach the composer through definedProps, which leaves
    // out the ones the host did not set.
    const forwarded = /\{\.\.\.definedProps\(\{([^}]*)\}\)\}/.exec(source);
    expect(forwarded).not.toBeNull();
    for (const prop of [
      "slashCommands",
      "slashSkills",
      "onSlashCommand",
      "autoFocus",
      "composerRef",
      "interceptBuildRequestsForBuilder",
    ]) {
      expect(forwarded?.[1]).toMatch(new RegExp(`\\b${prop},`));
    }
    expect(source).toContain(
      "includeDefaultSlashCommands={includeDefaultSlashCommands ?? false}",
    );
    expect(source).toContain(
      "includeDefaultSlashSkills={includeDefaultSlashSkills ?? false}",
    );
    expect(source).toContain('plusMenuMode ?? "full"');
    expect(source).toContain("onAttachmentError={reportAttachmentError}");
    expect(source).toContain(
      'window.dispatchEvent(\n      new CustomEvent("agentkit:attach-files"',
    );
    expect(source).toContain(
      "if (onAttachmentError) onAttachmentError(message)",
    );
    expect(source).toContain('noticeId="submit"');
    expect(source).toContain(".finally(focusComposer)");
    expect(source).toContain("mode: executionMode");
    expect(source).toContain("sendQueued({ deliverInActiveRun: true })");
    expect(source).toContain(
      "...(options.steer ? { deliverInActiveRun: true } : {}),",
    );
    expect(source).toContain("control.removeQueued(item.id)");
    expect(source).toContain("control.sendMessage({");
    expect(source).toContain(
      "await onSubmitOverride(text, files, references, submitOptions)",
    );
    expect(source).not.toContain("await submitMessage(item.text, [], [],");
    expect(source).toContain(
      "pending={command.pending || send.pending || Boolean(disabled)}",
    );
    expect(source).toContain(
      "const submissionBlocked = Boolean(submissionDisabled) || command.pending",
    );
    expect(source).not.toContain("submitting={command.pending}");
    expect(source).toContain("if (disabled)");
    expect(source).toContain(
      "willQueue={active && queueWhileRunning && canQueue}",
    );
    expect(source).toContain(
      "showModelSelector={showModelSelector && canSelectModel}",
    );
    expect(source).toContain("send.execute");
    expect(source.indexOf('className="agentkit-suggestions"')).toBeLessThan(
      source.indexOf("<PromptComposer\n"),
    );
  });

  it("allows navigable links and rejects executable URLs", () => {
    expect(safeAgentHref("https://example.com/source")).toBe(
      "https://example.com/source",
    );
    expect(safeAgentHref("/workspace/file.ts")).toBe("/workspace/file.ts");
    expect(safeAgentHref("javascript:alert(1)")).toBeUndefined();
    expect(safeAgentHref("data:text/html,unsafe")).toBeUndefined();
    expect(safeAgentImageSrc("https://example.com/agent.png")).toBe(
      "https://example.com/agent.png",
    );
    expect(safeAgentImageSrc("mailto:agent@example.com")).toBeUndefined();
  });

  it("renders multi-agent lifecycle and off-surface activity as one compact feed", async () => {
    const transport: AgentTransport = {
      capabilities: { multiAgentActivity: true },
      async startRun() {
        return { runId: "run-collaboration" };
      },
      async *subscribeToRun() {
        const base = {
          threadId: "thread-1",
          runId: "run-collaboration",
          occurredAt: "2026-08-29T00:00:00.000Z",
        };
        yield {
          ...base,
          id: "event-1",
          sequence: 1,
          type: "run.started",
        };
        yield {
          ...base,
          id: "event-2",
          sequence: 2,
          type: "agent.registered",
          agent: {
            id: "agent-planck",
            name: "Planck",
            kind: "subagent",
            status: "working",
            avatarUrl: "https://example.com/planck.png",
          },
        };
        yield {
          ...base,
          id: "event-3",
          sequence: 3,
          type: "agent.interaction",
          interaction: {
            id: "interaction-1",
            kind: "started",
            agentId: "agent-planck",
            targetAgentId: "agent-unregistered",
            scope: "workspace",
          },
        };
        yield {
          ...base,
          id: "event-4",
          sequence: 4,
          type: "activity.started",
          activity: {
            id: "activity-1",
            kind: "read",
            label: "Read framework contracts",
            status: "running",
            agentId: "agent-planck",
            scope: "external",
            source: {
              id: "app-agent-native",
              kind: "app",
              label: "Agent-Native",
              url: "/apps/agent-native",
            },
          },
        };
        yield {
          ...base,
          id: "event-5",
          sequence: 5,
          type: "message.created",
          message: {
            id: "assistant-1",
            role: "assistant",
            status: "complete",
            parts: [{ type: "text", text: "The release is ready." }],
          },
        };
        yield {
          ...base,
          id: "event-6",
          sequence: 6,
          type: "run.completed",
        };
      },
      async cancelRun() {},
    };
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    const run = await client.sendMessage({
      threadId: "thread-1",
      text: "Review the release",
    });
    await run.completed;

    const html = renderToStaticMarkup(
      <AgentKitProvider controller={client} threadId="thread-1">
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );

    expect(html).toContain('data-agent-collaboration-feed="true"');
    expect(html.match(/agentkit-subagent-step"/g)).toHaveLength(1);
    // The run ended, so the agent it left "working" has finished.
    expect(html).toMatch(
      /class="agentkit-agent" data-agent-id="agent-planck"[^>]*data-status="completed"/,
    );
    expect(html).not.toContain(">Running<");
    expect(html).not.toContain("agentkit-agent-avatar");
    expect(html).not.toContain("planck.png");
    expect(html.match(/Planck/g)).toHaveLength(1);
    expect(html).toContain(">finished<");
    // Its calls wait inside the collapsed step, hidden but findable.
    const closedContent = html.match(
      /<div\b[^>]*class="[^"]*agentkit-subagent-content[^"]*"[^>]*>/,
    )?.[0];
    expect(closedContent).toContain('data-closed=""');
    expect(closedContent).toContain('hidden=""');
    expect(html).toContain("Read framework contracts");
  });

  it("gives each delegated call one step and shows why it failed", async () => {
    const app = { id: "Brain", kind: "agent", label: "Brain" };
    const transport: AgentTransport = {
      capabilities: { multiAgentActivity: true },
      async startRun() {
        return { runId: "run-delegated-failure" };
      },
      async *subscribeToRun() {
        const base = {
          threadId: "thread-1",
          runId: "run-delegated-failure",
          occurredAt: "2026-10-06T00:00:00.000Z",
        };
        yield { ...base, id: "event-1", sequence: 1, type: "run.started" };
        yield {
          ...base,
          id: "event-2",
          sequence: 2,
          type: "agent.registered",
          agent: {
            id: "call-ok",
            name: "Brain",
            kind: "delegated-agent",
            status: "working",
            origin: app,
          },
        };
        yield {
          ...base,
          id: "event-3",
          sequence: 3,
          type: "agent.interaction",
          interaction: {
            id: "call-ok:delegated:1",
            kind: "delegated",
            agentId: "call-ok",
            scope: "external",
            source: app,
          },
        };
        yield {
          ...base,
          id: "event-4",
          sequence: 4,
          type: "agent.interaction",
          interaction: {
            id: "call-ok:completed:2",
            kind: "completed",
            agentId: "call-ok",
            scope: "external",
            source: app,
          },
        };
        yield {
          ...base,
          id: "event-5",
          sequence: 5,
          type: "agent.registered",
          agent: {
            id: "call-bad",
            name: "Brain",
            kind: "delegated-agent",
            status: "failed",
            origin: app,
          },
        };
        yield {
          ...base,
          id: "event-6",
          sequence: 6,
          type: "agent.interaction",
          interaction: {
            id: "call-bad:failed:3",
            kind: "failed",
            agentId: "call-bad",
            detail: "Needs setup first",
            scope: "external",
            source: app,
          },
        };
        yield { ...base, id: "event-7", sequence: 7, type: "run.completed" };
      },
      async cancelRun() {},
    };
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    // The prompt must not contain the app name: the feed renders it as text.
    const run = await client.sendMessage({
      threadId: "thread-1",
      text: "Ask the app",
    });
    await run.completed;

    const html = renderToStaticMarkup(
      <AgentKitProvider controller={client} threadId="thread-1">
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );
    const steps = html
      .split('agentkit-subagent-step"')
      .slice(1)
      .map((markup) => markup.split("agentkit-subagent-step", 1).join(""));

    expect(steps).toHaveLength(2);
    for (const step of steps) {
      expect(step.match(/Brain/g)).toHaveLength(1);
      expect(step).not.toContain("agentkit-object");
    }
    expect(steps[0]).toContain('data-status="completed"');
    expect(steps[0]).toContain("finished");
    expect(steps[1]).toContain('data-status="failed"');
    expect(steps[1]).toContain("needs attention");
    expect(steps[1]).toContain("Needs setup first");
  });

  it("folds a delegated app's message, progress, and task into one step", async () => {
    const app = { id: "Brain", kind: "agent", label: "Brain" };
    const transport: AgentTransport = {
      capabilities: { multiAgentActivity: true },
      async startRun() {
        return { runId: "run-delegated-rows" };
      },
      async *subscribeToRun() {
        const base = {
          threadId: "thread-1",
          runId: "run-delegated-rows",
          occurredAt: "2026-10-06T00:00:00.000Z",
        };
        yield { ...base, id: "event-1", sequence: 1, type: "run.started" };
        yield {
          ...base,
          id: "event-2",
          sequence: 2,
          type: "agent.registered",
          agent: {
            id: "call-1",
            name: "Brain",
            kind: "delegated-agent",
            status: "working",
            origin: app,
          },
        };
        yield {
          ...base,
          id: "event-3",
          sequence: 3,
          type: "agent.interaction",
          interaction: {
            id: "call-1:message:3",
            kind: "messaged",
            agentId: "call-1",
            detail: "Found the runtime boundary.",
            scope: "external",
            source: app,
          },
        };
        yield {
          ...base,
          id: "event-4",
          sequence: 4,
          type: "activity.started",
          activity: {
            id: "call-1:progress",
            kind: "agent",
            label: "processing",
            detail: "Reading the contract",
            status: "running",
            agentId: "call-1",
            scope: "external",
            source: app,
          },
        };
        yield {
          ...base,
          id: "event-5",
          sequence: 5,
          type: "task.created",
          task: {
            id: "remote-task-1",
            title: "Brain",
            kind: "delegated-agent",
            status: "running",
            assignedAgentId: "call-1",
            source: app,
          },
        };
        yield { ...base, id: "event-6", sequence: 6, type: "run.completed" };
      },
      async cancelRun() {},
    };
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    const run = await client.sendMessage({
      threadId: "thread-1",
      text: "Ask the app",
    });
    await run.completed;

    const html = renderToStaticMarkup(
      <AgentKitProvider controller={client} threadId="thread-1">
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );
    const stepStart = html.indexOf('agentkit-subagent-step"');
    expect(stepStart).toBeGreaterThanOrEqual(0);
    const step = html.slice(stepStart);

    expect(html.match(/agentkit-subagent-step"/g)).toHaveLength(1);
    expect(step.match(/Brain/g)).toHaveLength(1);
    expect(step).not.toContain("agentkit-object");
    // Progress is a headline only while the agent works.
    expect(step).toContain(">finished<");
    expect(step).not.toContain("Reading the contract");
    expect(html).not.toContain("agentkit-task-row");
    expect(html).not.toContain("agentkit-tasks");
  });

  it("names a delegated app once in a repeated activity group", async () => {
    const app = { id: "Brain", kind: "agent", label: "Brain" };
    const transport: AgentTransport = {
      capabilities: { multiAgentActivity: true },
      async startRun() {
        return { runId: "run-delegated-cluster" };
      },
      async *subscribeToRun() {
        const base = {
          threadId: "thread-1",
          runId: "run-delegated-cluster",
          occurredAt: "2026-10-06T00:00:00.000Z",
        };
        yield { ...base, id: "event-1", sequence: 1, type: "run.started" };
        yield {
          ...base,
          id: "event-2",
          sequence: 2,
          type: "agent.registered",
          agent: {
            id: "call-1",
            name: "Brain",
            kind: "delegated-agent",
            status: "working",
            origin: app,
          },
        };
        for (const [index, id] of ["call-1:a", "call-1:b"].entries()) {
          yield {
            ...base,
            id: `event-${index + 3}`,
            sequence: index + 3,
            type: "activity.completed",
            activity: {
              id,
              kind: "agent",
              label: "processing",
              status: "completed",
              agentId: "call-1",
              scope: "external",
              source: app,
            },
          };
        }
        yield { ...base, id: "event-5", sequence: 5, type: "run.completed" };
      },
      async cancelRun() {},
    };
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    const run = await client.sendMessage({
      threadId: "thread-1",
      text: "Ask the app",
    });
    await run.completed;

    // The chat feed lists delegated activities itself; the group is where a
    // delegated app's repeated activities cluster.
    const html = renderToStaticMarkup(
      <AgentKitProvider controller={client} threadId="thread-1">
        <AgentActivityGroup runId="run-delegated-cluster" />
      </AgentKitProvider>,
    );
    const summary = html.match(
      /<div class="agentkit-work-group"[^>]*><div class="agentkit-disclosure-row agentkit-activity-row agentkit-work-group-row"[^]*?<\/div>/,
    )?.[0];

    expect(summary).toContain("×2");
    expect(summary).toContain("Working");
    expect(summary?.match(/Brain/g)).toHaveLength(1);
    expect(summary).not.toContain("agentkit-object");
  });

  it("distinguishes run state, searches, and MCP tools in activity traces", async () => {
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-semantic-activity" };
      },
      async *subscribeToRun() {
        const base = {
          threadId: "thread-1",
          runId: "run-semantic-activity",
          occurredAt: "2026-08-31T00:00:00.000Z",
        };
        yield {
          ...base,
          id: "event-1",
          sequence: 1,
          type: "run.started",
        } as const;
        yield {
          ...base,
          id: "event-2",
          sequence: 2,
          type: "tool.started",
          toolCall: {
            id: "tool-search",
            name: "docs-search",
            status: "running",
          },
        } as const;
        yield {
          ...base,
          id: "event-3",
          sequence: 3,
          type: "tool.updated",
          toolCall: {
            id: "tool-search",
            name: "docs-search",
            status: "completed",
          },
        } as const;
        yield {
          ...base,
          id: "event-4",
          sequence: 4,
          type: "tool.started",
          toolCall: {
            id: "tool-mcp",
            name: "mcp__slack__search_messages",
            status: "running",
          },
        } as const;
        yield {
          ...base,
          id: "event-5",
          sequence: 5,
          type: "tool.updated",
          toolCall: {
            id: "tool-mcp",
            name: "mcp__slack__search_messages",
            status: "completed",
          },
        } as const;
        yield {
          ...base,
          id: "event-6",
          sequence: 6,
          type: "run.completed",
        } as const;
      },
      async cancelRun() {},
    };
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    const run = await client.sendMessage({
      threadId: "thread-1",
      text: "Search the docs and Slack",
    });
    await run.completed;

    const html = renderToStaticMarkup(
      <AgentKitProvider controller={client} threadId="thread-1">
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );

    expect(html).toContain('data-activity-kind="search"');
    expect(html).toContain('data-activity-kind="mcp"');
    expect(html).toContain("tabler-icon-search");
    expect(html).toContain("tabler-icon-plug-connected");
    expect(html).toContain("Worked");
    expect(html).not.toContain("tabler-icon-activity");
  });

  it("keeps chat chrome conversation-aware and slots replaceable", async () => {
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-1" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot() {
        return {
          id: "thread-1",
          title: "Workspace review",
          createdAt: "2026-08-29T00:00:00.000Z",
          updatedAt: "2026-08-29T00:00:00.000Z",
          messages: [
            {
              id: "message-1",
              role: "assistant",
              parts: [{ type: "text", text: "The workspace is healthy." }],
            },
          ],
        };
      },
    };
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    await client.loadThread("thread-1");

    const html = renderToStaticMarkup(
      <AgentKitProvider controller={client} threadId="thread-1">
        <AgentKitChat
          title="Workspace review"
          toolbar={<button type="button">Share</button>}
          composer={false}
        />
      </AgentKitProvider>,
    );

    expect(html).toContain("Workspace review");
    expect(html).toContain("The workspace is healthy.");
    expect(html).toContain("agentkit-chat-toolbar");
  });

  it("server-renders approvals, widgets, and queued messages", async () => {
    const transport: AgentTransport = {
      capabilities: {
        messageQueue: true,
        widgets: true,
        approvals: true,
        connectionRequests: true,
      },
      async startRun() {
        return { runId: "run-1" };
      },
      async *subscribeToRun() {
        const base = {
          threadId: "thread-1",
          runId: "run-1",
          occurredAt: "2026-08-29T00:00:00.000Z",
        };
        yield {
          ...base,
          id: "event-1",
          sequence: 1,
          type: "run.started",
        };
        yield {
          ...base,
          id: "event-2",
          sequence: 2,
          type: "activity.started",
          activity: {
            id: "activity-1",
            kind: "search",
            label: "Searching workspace",
            status: "running",
          },
        } as const;
        yield {
          ...base,
          id: "event-3",
          sequence: 3,
          type: "activity.completed",
          activity: {
            id: "activity-1",
            kind: "search",
            label: "Searched workspace",
            status: "completed",
          },
        } as const;
        yield {
          ...base,
          id: "event-4",
          sequence: 4,
          type: "approval.requested",
          request: {
            id: "approval-1",
            title: "Publish the dashboard?",
            description: "Review the workspace changes before continuing.",
          },
        } as const;
        yield {
          ...base,
          id: "event-5",
          sequence: 5,
          type: "connection.requested",
          request: {
            id: "connection-1",
            provider: "docs",
            reason: "connect",
            status: "requested",
            detail: "Connect the workspace documentation source.",
          },
        } as const;
        yield {
          ...base,
          id: "event-6",
          sequence: 6,
          type: "connection.updated",
          request: {
            id: "connection-1",
            provider: "docs",
            reason: "connect",
            status: "connected",
            detail: "Connected the workspace documentation source.",
          },
        } as const;
        yield {
          ...base,
          id: "event-7",
          sequence: 7,
          type: "run.completed",
        } as const;
      },
      async cancelRun() {},
      async removeQueuedMessage() {},
      async getThreadSnapshot() {
        return {
          id: "thread-1",
          createdAt: "2026-08-29T00:00:00.000Z",
          updatedAt: "2026-08-29T00:00:00.000Z",
          messages: [
            {
              id: "user-context",
              role: "user",
              status: "complete",
              parts: [{ type: "text", text: "Authored request" }],
              metadata: {
                contextItems: [
                  {
                    title: "Internal source",
                    context: "private message context",
                  },
                ],
              },
            },
            {
              id: "assistant-1",
              role: "assistant",
              parts: [
                {
                  type: "widget",
                  widget: {
                    id: "widget-1",
                    kind: "workspace-health",
                    title: "Workspace health",
                    data: "12 checks passed",
                    actions: [
                      {
                        id: "open-report",
                        label: "Open report",
                        action: "dashboard.open",
                      },
                    ],
                  },
                },
              ],
            },
          ],
          queuedMessages: [
            {
              id: "queued-1",
              threadId: "thread-1",
              text: "Explain the remaining failures",
              createdAt: "2026-08-29T00:00:00.000Z",
            },
          ],
        };
      },
    };
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    await client.loadThread("thread-1");
    const run = await client.sendMessage({
      threadId: "thread-1",
      text: "Publish when ready",
    });
    await run.completed;

    const html = renderToStaticMarkup(
      <AgentKitProvider controller={client} threadId="thread-1">
        <AgentKitChat />
      </AgentKitProvider>,
    );

    expect(html).toMatch(
      /<section class="agentkit-approval [^"]*" aria-label="Publish the dashboard\?"/,
    );
    // Layered sheet: the frame's own px-3 utility would win without this.
    expect(html).toMatch(
      /data-agent-composer-slot="area" class="[^"]*\bpx-0\b/,
    );
    expect(html).toContain("Publish the dashboard?");
    expect(html).toContain("Review the workspace changes before continuing.");
    expect(html).toContain('data-widget-kind="workspace-health"');
    expect(html).toContain("Workspace health");
    expect(html).toContain("12 checks passed");
    expect(html).toContain("Open report");
    expect(html).toContain("Explain the remaining failures");
    expect(html).toContain('aria-label="Queued messages"');
    expect(html).toContain("agentkit-connection-request");
    expect(html).toContain('data-status="connected"');
    expect(html).toContain("Connected the workspace documentation source.");
    expect(html.indexOf("agentkit-connection-request")).toBeGreaterThan(
      html.indexOf('class="agentkit-activities"'),
    );
  });

  it("renders message mutations only when the transport advertises them", async () => {
    const transport: AgentTransport = {
      capabilities: { feedback: true, threadForking: true },
      async startRun() {
        return { runId: "run-1" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
      async submitFeedback() {},
      async forkThread(input) {
        return {
          id: `${input.threadId}-fork`,
          createdAt: "2026-08-29T00:00:00.000Z",
          updatedAt: "2026-08-29T00:00:00.000Z",
        };
      },
      async getThreadSnapshot() {
        return {
          id: "thread-1",
          createdAt: "2026-08-29T00:00:00.000Z",
          updatedAt: "2026-08-29T00:00:00.000Z",
          messages: [
            {
              id: "user-1",
              role: "user",
              parts: [
                {
                  type: "text",
                  text: "Review @[latest run|folder].",
                },
                {
                  type: "text",
                  text: "Also tell @Steve about any @builder.io booking.",
                },
                {
                  type: "file",
                  name: "latest-run.png",
                  mediaType: "image/png",
                  url: "https://example.test/latest-run.png",
                },
                {
                  type: "file",
                  name: "pasted-text-1.txt",
                  mediaType: "text/plain",
                  url: "https://example.test/pasted-text-1.txt",
                },
              ],
            },
            {
              id: "assistant-1",
              role: "assistant",
              status: "complete",
              parts: [{ type: "text", text: "Ready." }],
            },
          ],
        };
      },
    };
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    await client.loadThread("thread-1");

    const htmlWithoutNavigation = renderToStaticMarkup(
      <AgentKitProvider controller={client} threadId="thread-1">
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );

    expect(htmlWithoutNavigation).toContain('aria-label="Good response"');
    expect(htmlWithoutNavigation).toContain('aria-label="Bad response"');
    expect(htmlWithoutNavigation).toContain(
      'data-message-action="feedback-positive"',
    );
    expect(htmlWithoutNavigation).not.toContain('aria-label="Rate response"');
    expect(htmlWithoutNavigation).toContain('aria-label="Copy message"');
    expect(htmlWithoutNavigation).not.toContain('aria-label="Fork from here"');
    // Nothing to swap in without forking or a request ID, so no More toggle.
    expect(htmlWithoutNavigation).not.toContain('aria-label="More actions"');

    const htmlWithNavigation = renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-1"
        slots={{
          messageActionsTrailing: () => (
            <button data-testid="history-action">Revert to here</button>
          ),
        }}
        onThreadForked={() => undefined}
      >
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );

    expect(htmlWithNavigation).toContain('aria-label="Fork from here"');
    expect(htmlWithNavigation).toContain('aria-label="More actions"');
    // The host's trailing action leads the toolbar; the swap and its toggle
    // stay last so the toggle never moves.
    expect(
      htmlWithNavigation.lastIndexOf(
        'class="agentkit-message-actions-trailing"',
      ),
    ).toBeLessThan(htmlWithNavigation.indexOf('data-testid="history-action"'));
    expect(
      htmlWithNavigation.indexOf('data-testid="history-action"'),
    ).toBeLessThan(htmlWithNavigation.indexOf('aria-label="Retry"'));
    expect(htmlWithNavigation.indexOf('aria-label="Retry"')).toBeLessThan(
      htmlWithNavigation.indexOf('aria-label="Fork from here"'),
    );
    expect(
      htmlWithNavigation.indexOf('aria-label="Fork from here"'),
    ).toBeLessThan(htmlWithNavigation.indexOf('aria-label="More actions"'));

    const clientWithoutCapabilities = new AgentKitClient({
      transport: withAiReadiness({ ...transport, capabilities: {} }),
    });
    await clientWithoutCapabilities.loadThread("thread-1");
    const htmlWithoutCapabilities = renderToStaticMarkup(
      <AgentKitProvider
        controller={clientWithoutCapabilities}
        threadId="thread-1"
        onThreadForked={() => undefined}
      >
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );
    expect(htmlWithoutCapabilities).toContain('aria-label="Copy message"');
    expect(htmlWithoutCapabilities).not.toContain('aria-label="Good response"');
    expect(htmlWithoutCapabilities).not.toContain(
      'aria-label="Fork from here"',
    );

    const htmlWithComposer = renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-1"
        onThreadForked={() => undefined}
      >
        <AgentKitChat />
      </AgentKitProvider>,
    );

    expect(htmlWithComposer).toContain('aria-label="Edit message"');
    expect(htmlWithComposer).toContain('data-mention-label="latest run"');
    // Plain "@word" text is not a reference, so it stays literal text.
    expect(htmlWithComposer).not.toContain('data-mention-label="Steve"');
    expect(htmlWithComposer).not.toContain('data-mention-label="builder"');
    expect(htmlWithComposer).toContain(
      "Also tell @Steve about any @builder.io booking.",
    );
    expect(htmlWithComposer).toContain('aria-label="Preview latest-run.png"');
    expect(htmlWithComposer).toContain("Pasted text");
    expect(htmlWithComposer).toContain("agentkit-file--pasted-text");

    function CoreComposerSlot({ threadId }: { threadId: string }) {
      return (
        <AgentKitComposer threadId={threadId} onSubmit={() => undefined} />
      );
    }
    const htmlWithHostComposer = renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-1"
        slots={{ composer: CoreComposerSlot }}
        onThreadForked={() => undefined}
      >
        <AgentKitChat />
      </AgentKitProvider>,
    );
    expect(htmlWithHostComposer).toContain('aria-label="Edit message"');
    expect(htmlWithHostComposer).toContain('data-mention-label="latest run"');
  });

  it("keeps completed tool UIs outside the collapsible work summary", async () => {
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-tool-result" };
      },
      async *subscribeToRun() {
        const base = {
          threadId: "thread-tool-result",
          runId: "run-tool-result",
          occurredAt: "2026-08-29T00:00:00.000Z",
        };
        yield {
          ...base,
          id: "event-0",
          sequence: 1,
          type: "message.created",
          message: {
            id: "assistant-1",
            role: "assistant",
            status: "streaming",
            parts: [{ type: "text", text: "Updating the slide." }],
          },
        } as const;
        yield {
          ...base,
          id: "event-1",
          sequence: 2,
          type: "activity.started",
          activity: {
            id: "activity-1",
            kind: "search",
            label: "Searching documents",
            status: "running",
          },
        } as const;
        yield {
          ...base,
          id: "event-2",
          sequence: 3,
          type: "activity.started",
          activity: {
            id: "activity-1",
            kind: "search",
            label: "Searching documents",
            status: "running",
          },
        } as const;
        const toolCalls = [
          {
            id: "tool-chat-ui",
            name: "show-chart",
            output: "Rendered chart widget.",
            metadata: { chatUI: { renderer: "core.data-chart" } },
          },
          {
            id: "tool-mcp-app",
            name: "mcp__docs__search",
            output: "Found three matching documents.",
            metadata: {
              mcpApp: { name: "Docs", url: "https://example.test/docs" },
            },
          },
          {
            id: "tool-connect-builder",
            name: "connect-builder",
            output: JSON.stringify({ kind: "connect-builder-card" }),
          },
        ] as const;
        let sequence = 4;
        let eventIndex = 3;
        for (const toolCall of toolCalls) {
          yield {
            ...base,
            id: `event-${eventIndex++}`,
            sequence: sequence++,
            type: "tool.started",
            toolCall: { ...toolCall, status: "running" },
          } as const;
          if (toolCall.id === "tool-mcp-app") {
            yield {
              ...base,
              id: `event-${eventIndex++}`,
              sequence: sequence++,
              type: "activity.started",
              activity: {
                id: toolCall.id,
                kind: "search",
                label: "Searching documents",
                status: "running",
              },
            } as const;
          }
          yield {
            ...base,
            id: `event-${eventIndex++}`,
            sequence: sequence++,
            type: "tool.updated",
            toolCall: { ...toolCall, status: "completed" },
          } as const;
          if (toolCall.id === "tool-mcp-app") {
            yield {
              ...base,
              id: `event-${eventIndex++}`,
              sequence: sequence++,
              type: "activity.completed",
              activity: {
                id: toolCall.id,
                kind: "search",
                label: "Searched documents",
                status: "completed",
              },
            } as const;
          }
        }
        yield {
          ...base,
          id: `event-${eventIndex++}`,
          sequence: sequence++,
          type: "message.delta",
          messageId: "assistant-1",
          text: " The slide is updated.",
        } as const;
        yield {
          ...base,
          id: `event-${eventIndex++}`,
          sequence: sequence++,
          type: "message.completed",
          message: {
            id: "assistant-1",
            role: "assistant",
            status: "complete",
            parts: [
              {
                type: "text",
                text: "Updating the slide. The slide is updated.",
              },
            ],
          },
        } as const;
        yield {
          ...base,
          id: `event-${eventIndex}`,
          sequence,
          type: "run.completed",
        } as const;
      },
      async cancelRun() {},
    };
    function ToolResult({
      value,
    }: {
      value: {
        id: string;
        name: string;
        output?: unknown;
        metadata?: Record<string, unknown>;
      };
    }) {
      return (
        <output data-tool-result={value.id} data-tool-name={value.name}>
          {String(value.output)}
          {JSON.stringify(value.metadata ?? {})}
        </output>
      );
    }
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    const run = await client.sendMessage({
      threadId: "thread-tool-result",
      text: "Search the docs",
    });
    await run.completed;

    const html = renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-tool-result"
        slots={{ tool: ToolResult }}
        registry={{ tools: { "connect-builder": ToolResult } }}
      >
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );

    const activityIndex = html.indexOf('class="agentkit-activities"');
    const finalMessageIndex = html.indexOf("The slide is updated.");
    for (const toolId of [
      "tool-chat-ui",
      "tool-mcp-app",
      "tool-connect-builder",
    ]) {
      const resultIndex = html.indexOf(`data-tool-result="${toolId}"`);
      expect(resultIndex).toBeGreaterThanOrEqual(0);
      expect(activityIndex).toBeGreaterThan(resultIndex);
    }
    expect(finalMessageIndex).toBeGreaterThan(activityIndex);
    expect(html).toContain("core.data-chart");
    expect(html).toContain("Found three matching documents.");
    expect(html).toContain("&quot;name&quot;:&quot;Docs&quot;");
    expect(html).toContain("&quot;kind&quot;:&quot;connect-builder-card&quot;");
  });

  // A live run whose result also arrives as a widget on a message, as the
  // record-change card of set-resource-visibility does.
  async function renderLiveResultWithWidget({
    widgetMessageId,
    widgetSlot,
  }: {
    widgetMessageId: string;
    widgetSlot: boolean;
  }) {
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-change" };
      },
      async *subscribeToRun() {
        const base = {
          threadId: "thread-change",
          runId: "run-change",
          occurredAt: "2026-11-07T00:00:00.000Z",
        };
        const toolCall = {
          id: "tool-change",
          name: "set-resource-visibility",
          output: "Made 7 clips private.",
          metadata: { chatUI: { renderer: "core.record-change" } },
        } as const;
        yield {
          ...base,
          id: "event-0",
          sequence: 1,
          type: "message.created",
          message: {
            id: "assistant-1",
            role: "assistant",
            status: "streaming",
            parts: [{ type: "text", text: "Making them private." }],
          },
        } as const;
        yield {
          ...base,
          id: "event-1",
          sequence: 2,
          type: "tool.started",
          toolCall: { ...toolCall, status: "running" },
        } as const;
        yield {
          ...base,
          id: "event-2",
          sequence: 3,
          type: "tool.updated",
          toolCall: { ...toolCall, status: "completed" },
        } as const;
        yield {
          ...base,
          id: "event-3",
          sequence: 4,
          type: "widget.created",
          messageId: widgetMessageId,
          widget: {
            id: "tool-change:chat-ui",
            kind: "core.record-change",
            data: {
              toolCallId: "tool-change",
              toolName: "set-resource-visibility",
            },
          },
        } as const;
        yield {
          ...base,
          id: "event-4",
          sequence: 5,
          type: "message.completed",
          message: {
            id: "assistant-1",
            role: "assistant",
            status: "complete",
            parts: [{ type: "text", text: "Making them private." }],
          },
        } as const;
        yield {
          ...base,
          id: "event-5",
          sequence: 6,
          type: "run.completed",
        } as const;
      },
      async cancelRun() {},
    };
    function ToolResult({ value }: { value: { id: string } }) {
      return <output data-tool-result={value.id} />;
    }
    function Widget({ value }: { value: { id: string } }) {
      return <output data-widget={value.id} />;
    }
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    const run = await client.sendMessage({
      threadId: "thread-change",
      text: "Make my clips private",
    });
    await run.completed;

    return renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-change"
        slots={
          widgetSlot
            ? { tool: ToolResult, widget: Widget }
            : { tool: ToolResult }
        }
      >
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );
  }

  it("draws a live result that has a message widget once, as after a reload", async () => {
    const html = await renderLiveResultWithWidget({
      widgetMessageId: "assistant-1",
      widgetSlot: true,
    });

    // The card shows once, on the message; the call itself stays listed in
    // the collapsed work details, as a reloaded chat lists it.
    expect(html.split('data-widget="tool-change:chat-ui"')).toHaveLength(2);
    expect(html.split('data-tool-result="tool-change"')).toHaveLength(2);
    const hiddenDetails = html.indexOf(
      'class="agentkit-disclosure-content" hidden=""',
    );
    expect(hiddenDetails).toBeGreaterThan(-1);
    expect(html.indexOf('data-tool-result="tool-change"')).toBeGreaterThan(
      hiddenDetails,
    );
  });

  it.each([
    ["is on a message the chat doesn't have", "assistant-gone", true],
    ["has nothing to draw it", "assistant-1", false],
  ] as const)(
    "keeps a live result's card when its widget %s",
    async (_case, widgetMessageId, widgetSlot) => {
      const html = await renderLiveResultWithWidget({
        widgetMessageId,
        widgetSlot,
      });

      expect(html).not.toContain('data-widget="tool-change:chat-ui"');
      expect(html.split('data-tool-result="tool-change"')).toHaveLength(2);
      const hiddenDetails = html.indexOf(
        'class="agentkit-disclosure-content" hidden=""',
      );
      if (hiddenDetails > -1) {
        expect(html.indexOf('data-tool-result="tool-change"')).toBeLessThan(
          hiddenDetails,
        );
      }
    },
  );

  it("passes product slots, labels, and registries through the AgentChat facade", async () => {
    const transport: AgentTransport = {
      capabilities: {
        messageQueue: true,
        suggestions: true,
        widgets: true,
      },
      async startRun() {
        return { runId: "run-1" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot() {
        return {
          id: "thread-slots",
          createdAt: "2026-08-29T00:00:00.000Z",
          updatedAt: "2026-08-29T00:00:00.000Z",
          messages: [
            {
              id: "assistant-1",
              role: "assistant",
              parts: [
                {
                  type: "widget",
                  widget: {
                    id: "widget-1",
                    kind: "workspace-health",
                    title: "Workspace health",
                  },
                },
              ],
            },
          ],
          queuedMessages: [
            {
              id: "queued-1",
              threadId: "thread-slots",
              text: "Check the deployment\n<context>private context</context>",
              createdAt: "2026-08-29T00:00:00.000Z",
              metadata: {
                contextItems: [
                  { title: "Internal source", context: "private slot context" },
                ],
              },
            },
          ],
          events: [
            {
              id: "event-suggestions",
              threadId: "thread-slots",
              runId: "run-1",
              sequence: 1,
              occurredAt: "2026-08-29T00:00:00.000Z",
              type: "suggestions.updated",
              suggestions: [
                {
                  id: "suggestion-1",
                  label: "Review the release",
                  prompt: "Review the release",
                },
              ],
            },
            {
              id: "event-completed",
              threadId: "thread-slots",
              runId: "run-1",
              sequence: 2,
              occurredAt: "2026-08-29T00:00:00.000Z",
              type: "run.completed",
            },
          ],
        };
      },
    };
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    await client.loadThread("thread-slots");

    const html = renderToStaticMarkup(
      <AgentChat
        client={client}
        threadId="thread-slots"
        load="manual"
        transcriptLayout={{ topInset: 7 }}
        title="Release room"
        toolbar={<button type="button">Share</button>}
        labels={{ conversation: "Release conversation" }}
        slots={{
          header: ({ children, threadId }) => (
            <div data-slot="header" data-thread-id={threadId}>
              {children}
            </div>
          ),
          toolbar: ({ children }) => <div data-slot="toolbar">{children}</div>,
          transcript: ({ children }) => (
            <div data-slot="transcript">{children}</div>
          ),
          footer: ({ children }) => <div data-slot="footer">{children}</div>,
          queue: ({ items }) => (
            <div data-slot="queue">
              {items[0]?.text}
              {JSON.stringify(items[0]?.metadata)}
            </div>
          ),
          suggestions: ({ suggestions }) => (
            <div data-slot="suggestions">{suggestions[0]?.label}</div>
          ),
          messageSupplement: ({ value }) => (
            <div data-slot="message-supplement">
              {value.role}
              {JSON.stringify(value.metadata)}
            </div>
          ),
          messageActions: ({ threadId, value }) => (
            <div data-slot="message-actions">
              {threadId}
              {JSON.stringify(value.metadata)}
            </div>
          ),
        }}
        registry={{
          widgets: {
            "workspace-health": ({ value }) => (
              <div data-registry="widget">{value.title}</div>
            ),
          },
        }}
      />,
    );

    for (const slot of [
      "header",
      "toolbar",
      "transcript",
      "footer",
      "queue",
      "suggestions",
      "message-supplement",
      "message-actions",
    ]) {
      expect(html).toContain(`data-slot="${slot}"`);
    }
    expect(html).toContain('aria-label="Release room"');
    expect(html).toContain("--agentkit-transcript-top-inset:7px");
    expect(html).toContain("Check the deployment");
    expect(html).not.toContain("private context");
    expect(html).not.toContain("private slot context");
    expect(html).not.toContain("private message context");
    expect(html).toContain("Review the release");
    expect(html).toContain('data-registry="widget"');
    expect(html).toContain("Workspace health");
  });

  it("renders standard controls through the registered design-system seam", async () => {
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-1" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot() {
        return {
          id: "thread-design-system",
          createdAt: "2026-08-29T00:00:00.000Z",
          updatedAt: "2026-08-29T00:00:00.000Z",
          messages: [
            {
              id: "assistant-1",
              role: "assistant",
              parts: [{ type: "text", text: "Ready." }],
            },
          ],
        };
      },
    };
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    await client.loadThread("thread-design-system");
    const CustomIconButton = vi.fn(({ label, icon }: IconButtonProps) => (
      <button type="button" aria-label={label} data-design-system="icon">
        {icon}
      </button>
    ));

    const html = renderToStaticMarkup(
      <ToolkitProvider
        designSystem={defineDesignSystem({
          name: "Test adapter",
          components: { IconButton: CustomIconButton },
        })}
      >
        <AgentKitProvider controller={client} threadId="thread-design-system">
          <AgentKitChat composer={false} />
        </AgentKitProvider>
      </ToolkitProvider>,
    );

    expect(CustomIconButton).toHaveBeenCalled();
    expect(html).toContain('data-design-system="icon"');
    expect(html).toContain('aria-label="Copy message"');
  });

  it("renders localized progressive reasoning and preserves hidden and slotted behavior", async () => {
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-1" };
      },
      async *subscribeToRun() {},
      async cancelRun() {},
      async getThreadSnapshot() {
        return {
          id: "thread-1",
          createdAt: "2026-08-29T00:00:00.000Z",
          updatedAt: "2026-08-29T00:00:00.000Z",
          messages: [
            {
              id: "assistant-1",
              role: "assistant",
              status: "complete",
              parts: [
                {
                  type: "reasoning",
                  label: "Reviewed release boundaries",
                  text: "Checking release boundaries.",
                },
                {
                  type: "reasoning",
                  text: "Private chain of thought.",
                  visibility: "hidden",
                },
                {
                  type: "text",
                  format: "markdown",
                  text: "Assistant reply\n<context>private assistant context</context>",
                },
              ],
              metadata: {
                contextItems: [
                  {
                    title: "Internal source",
                    context: "private assistant metadata context",
                  },
                ],
              },
            },
          ],
        };
      },
    };
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    await client.loadThread("thread-1");

    const html = renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-1"
        labels={{ reasoning: "Reviewing release" }}
      >
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );

    expect(html).toContain("Reviewed release boundaries");
    expect(html).toContain("Checking release boundaries.");
    expect(html).not.toContain("Private chain of thought.");
    expect(html).toContain("Assistant reply");
    expect(html).not.toContain("private assistant context");

    const textSlot = vi.fn(({ value }: { value: { text: string } }) => (
      <span data-custom-text="true">{value.text}</span>
    ));
    const textSlotHtml = renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-1"
        slots={{ text: textSlot }}
      >
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );
    expect(textSlotHtml).toContain('data-custom-text="true"');
    expect(textSlotHtml).not.toContain("private assistant context");
    expect(textSlot.mock.calls[0]?.[0]).toMatchObject(
      expect.objectContaining({
        value: expect.objectContaining({ text: "Assistant reply" }),
      }),
    );

    const visibleText = (value: {
      parts: Array<{ type: string; text?: string }>;
    }) =>
      value.parts
        .filter((part) => part.type === "text")
        .map((part) => part.text)
        .join("\n");
    const messageSlot = vi.fn(
      ({
        value,
      }: {
        value: { parts: Array<{ type: string; text?: string }> };
      }) => <span data-custom-message="true">{visibleText(value)}</span>,
    );
    const messageSlotHtml = renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-1"
        slots={{ message: messageSlot }}
      >
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );
    expect(messageSlotHtml).toContain('data-custom-message="true"');
    expect(messageSlotHtml).not.toContain("private assistant context");

    const messageSupplement = vi.fn(
      ({
        value,
      }: {
        value: { parts: Array<{ type: string; text?: string }> };
      }) => <span data-message-supplement="true">{visibleText(value)}</span>,
    );
    const messageActions = vi.fn(
      ({
        value,
      }: {
        value: { parts: Array<{ type: string; text?: string }> };
      }) => <span data-message-actions="true">{visibleText(value)}</span>,
    );
    const wholeMessageSlotsHtml = renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-1"
        slots={{ messageSupplement, messageActions }}
      >
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );
    expect(wholeMessageSlotsHtml).not.toContain("private assistant context");
    expect(visibleText(messageSupplement.mock.calls[0]![0].value)).toBe(
      "Assistant reply",
    );
    expect(visibleText(messageActions.mock.calls[0]![0].value)).toBe(
      "Assistant reply",
    );
    expect(
      JSON.stringify(messageSupplement.mock.calls[0]![0].value),
    ).not.toContain("private assistant metadata context");
    expect(
      JSON.stringify(messageActions.mock.calls[0]![0].value),
    ).not.toContain("private assistant metadata context");

    const messageActionsTrailing = vi.fn(
      ({
        value,
      }: {
        value: { parts: Array<{ type: string; text?: string }> };
      }) => (
        <span data-message-actions-trailing="true">{visibleText(value)}</span>
      ),
    );
    const trailingSlotsHtml = renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-1"
        slots={{ messageActionsTrailing }}
      >
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );
    expect(trailingSlotsHtml).not.toContain("private assistant context");
    expect(visibleText(messageActionsTrailing.mock.calls[0]![0].value)).toBe(
      "Assistant reply",
    );

    const activeHtml = renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-1"
        labels={{ reasoning: "Reviewing release" }}
      >
        <AgentMessagePartView
          active
          resetKey="active-reasoning"
          threadId="thread-1"
          value={{ type: "reasoning", text: "Checking release boundaries." }}
        />
      </AgentKitProvider>,
    );

    expect(activeHtml).toContain(
      'class="agentkit-reasoning" data-active="true"',
    );
    expect(activeHtml).toContain("Reviewing release");

    const slotted = renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-1"
        slots={{
          reasoning: ({ value }) => (
            <span data-custom-reasoning="true">{value.text}</span>
          ),
        }}
      >
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );

    expect(slotted).toContain('data-custom-reasoning="true"');
    expect(slotted).not.toContain("agentkit-reasoning-summary");
    expect(slotted).not.toContain("Private chain of thought.");

    const reasoningSlot = vi.fn(
      (_props: { active?: boolean; resetKey?: string }) => <span />,
    );
    renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-1"
        slots={{ reasoning: reasoningSlot }}
      >
        <AgentMessagePartView
          active
          resetKey="streaming-thought"
          threadId="thread-1"
          value={{ type: "reasoning", text: "Considering the request" }}
        />
      </AgentKitProvider>,
    );
    expect(reasoningSlot.mock.calls[0]?.[0]).toMatchObject({
      active: true,
      resetKey: "streaming-thought",
    });
  });

  it("renders one run failure and passes its exact contract to a custom slot", async () => {
    const failure = {
      code: "tool_timeout",
      message: "The dashboard check timed out.",
      retryable: true,
      details: { tool: "dashboard.check" },
    };
    const transport: AgentTransport = {
      async startRun() {
        return { runId: "run-failure" };
      },
      async *subscribeToRun() {
        const base = {
          threadId: "thread-1",
          runId: "run-failure",
          occurredAt: "2026-08-29T00:00:00.000Z",
        };
        yield {
          ...base,
          id: "event-1",
          sequence: 1,
          type: "run.started",
        };
        yield {
          ...base,
          id: "event-2",
          sequence: 2,
          type: "message.created",
          message: {
            id: "assistant-1",
            role: "assistant",
            parts: [{ type: "text", text: "Starting the checks." }],
          },
        };
        yield {
          ...base,
          id: "event-3",
          sequence: 3,
          type: "message.created",
          message: {
            id: "assistant-2",
            role: "assistant",
            parts: [{ type: "text", text: "The final check did not finish." }],
          },
        };
        yield {
          ...base,
          id: "event-4",
          sequence: 4,
          type: "run.failed",
          error: failure,
        };
      },
      async cancelRun() {},
    };
    const client = new AgentKitClient({
      transport: withAiReadiness(transport),
    });
    const run = await client.sendMessage({
      threadId: "thread-1",
      text: "Run the dashboard checks",
    });
    await run.completed;

    const defaultHtml = renderToStaticMarkup(
      <AgentKitProvider controller={client} threadId="thread-1">
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );

    expect(
      defaultHtml.match(/class="(?:[^"]* )?agentkit-run-failure(?: [^"]*)?"/g),
    ).toHaveLength(1);
    expect(defaultHtml).toContain('data-run-id="run-failure"');
    expect(defaultHtml).toContain('data-error-code="tool_timeout"');
    expect(defaultHtml).toMatch(
      /<p [^>]*data-an-mask="">The dashboard check timed out\.<\/p>/,
    );
    expect(defaultHtml).toContain("<strong>Run failed</strong>");

    const slotCalls: AgentRunFailureRenderProps[] = [];
    const RunFailure = (props: AgentRunFailureRenderProps) => {
      slotCalls.push(props);
      return (
        <div data-custom-run-failure={props.runId}>{props.error.message}</div>
      );
    };
    const customHtml = renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-1"
        slots={{ runFailure: RunFailure }}
      >
        <AgentKitChat composer={false} />
      </AgentKitProvider>,
    );

    expect(customHtml.match(/data-custom-run-failure=/g)).toHaveLength(1);
    expect(slotCalls).toEqual([
      { error: failure, runId: "run-failure", threadId: "thread-1" },
    ]);
  });

  it.each([
    { label: "with no work", work: false },
    { label: "after its last work", work: true },
  ])(
    "keeps a failed run's card in its own turn, above a newer turn ($label)",
    async ({ work }) => {
      const transport: AgentTransport = {
        async startRun(input) {
          return {
            runId: input.messages.length === 1 ? "run-failed" : "run-next",
          };
        },
        async *subscribeToRun({ runId }) {
          const base = {
            threadId: "thread-1",
            runId,
            occurredAt:
              runId === "run-failed"
                ? "2026-10-05T17:01:00.000Z"
                : "2026-10-05T17:11:00.000Z",
          };
          yield { ...base, id: `${runId}-1`, sequence: 1, type: "run.started" };
          if (runId === "run-failed") {
            let sequence = 1;
            if (work) {
              yield {
                ...base,
                id: `${runId}-work`,
                sequence: ++sequence,
                type: "activity.started",
                activity: {
                  id: "activity-1",
                  kind: "tool",
                  label: "Charging the card",
                  status: "running",
                },
              };
            }
            yield {
              ...base,
              id: `${runId}-failed`,
              sequence: ++sequence,
              type: "run.failed",
              error: {
                code: "stale_run",
                message: "The agent stopped before it could finish.",
                retryable: true,
              },
            };
            return;
          }
          yield {
            ...base,
            id: `${runId}-reply`,
            sequence: 2,
            type: "message.completed",
            message: {
              id: "assistant-next",
              role: "assistant",
              parts: [{ type: "text", text: "Newer answer" }],
            },
          };
          yield {
            ...base,
            id: `${runId}-done`,
            sequence: 3,
            type: "run.completed",
          };
        },
        async cancelRun() {},
      };
      let clock = "2026-10-05T17:00:00.000Z";
      const client = new AgentKitClient({
        transport: withAiReadiness(transport),
        now: () => clock,
      });
      await (
        await client.sendMessage({ threadId: "thread-1", text: "First turn" })
      ).completed;
      clock = "2026-10-05T17:10:00.000Z";
      await (
        await client.sendMessage({ threadId: "thread-1", text: "Next turn" })
      ).completed;

      const html = renderToStaticMarkup(
        <AgentKitProvider controller={client} threadId="thread-1">
          <AgentKitChat composer={false} />
        </AgentKitProvider>,
      );

      const order = [
        "First turn",
        ...(work ? ["Charging the card"] : []),
        'data-run-id="run-failed"',
        "Next turn",
        "Newer answer",
      ].map((text) => html.indexOf(text));
      expect(order.every((index) => index >= 0)).toBe(true);
      expect(order).toEqual([...order].sort((left, right) => left - right));
    },
  );
});
