import { afterEach, describe, expect, it, vi } from "vitest";

import { LLM_MISSING_CREDENTIALS_MESSAGE } from "../agent/engine/credential-errors.js";
import {
  buildAssistantMessage,
  mergeThreadDataForClientSave,
} from "../agent/thread-data-builder.js";
import type { RunEvent } from "../agent/types.js";
import { RUN_NO_PROGRESS_HARD_TIMEOUT_MS } from "../app-config/run-lifecycle-invariants.js";
import { getBrowserTabId } from "./browser-tab-id.js";
import { subscribeChatFirstOpenApp } from "./chat-first-state.js";
import {
  AgentAutoContinueSignal,
  admitSSEEvent,
  processEvent,
  readSSEStream,
  readSSEStreamRaw,
  SSE_ACTION_PREPARATION_STALL_TIMEOUT_MS,
  SSE_DURABLE_ACTION_PREPARATION_STALL_TIMEOUT_MS,
  SSE_DURABLE_NO_PROGRESS_TIMEOUT_MS,
  SSE_IN_FLIGHT_WORK_TIMEOUT_MS,
  SSE_NO_PROGRESS_TIMEOUT_MS,
  settleInterruptedToolCalls,
  type ContentPart,
  type SSEEvent,
} from "./sse-event-processor.js";

describe("SSE event admission across deploy versions", () => {
  it("deduplicates an old seq-only frame followed by its identified replay", () => {
    const seenSeqs = new Set<number>();
    const seenIds = new Set<string>();

    expect(
      admitSSEEvent({ type: "tool_start", seq: 5 }, seenSeqs, seenIds),
    ).toBe(true);
    expect(
      admitSSEEvent(
        { type: "tool_start", seq: 5, eventId: "run-1:5" },
        seenSeqs,
        seenIds,
      ),
    ).toBe(false);
  });

  it("records both identities for new frames so either replay shape is safe", () => {
    const seenSeqs = new Set<number>();
    const seenIds = new Set<string>();

    expect(
      admitSSEEvent(
        { type: "tool_done", seq: 6, eventId: "run-1:6" },
        seenSeqs,
        seenIds,
      ),
    ).toBe(true);
    expect(seenSeqs).toEqual(new Set([6]));
    expect(seenIds).toEqual(new Set(["run-1:6"]));
    expect(
      admitSSEEvent({ type: "tool_done", seq: 6 }, seenSeqs, seenIds),
    ).toBe(false);
  });
});

describe("SSE tool completion tab identity", () => {
  it("emits browser-tab identity separately from the chat tab id", () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", {
      location: { pathname: "/" },
      sessionStorage: {
        getItem: () => null,
        setItem: vi.fn(),
      },
      dispatchEvent,
    });
    const browserTabId = getBrowserTabId();

    try {
      processEvent(
        {
          type: "tool_done",
          tool: "navigate",
          id: "call-1",
          result: "{}",
          completedSideEffect: true,
        },
        [],
        { value: 0 },
        "chat-tab-a",
        undefined,
        { runId: "run-1" },
      );

      const completed = dispatchEvent.mock.calls
        .map(([event]) => event as Event & { detail?: Record<string, unknown> })
        .find((event) => event.type === "agent-native:tool-done");
      expect(completed?.detail).toMatchObject({
        tabId: "chat-tab-a",
        browserTabId,
        runId: "run-1",
      });
      expect(browserTabId).not.toBe("chat-tab-a");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("SSE persisted-history provenance", () => {
  it("keeps adjacent visible and explicitly private text separate through a client save", () => {
    const content: ContentPart[] = [];
    const state = {
      completedToolsAfterLastAssistantText: new Set<string>(),
      streamProgressDispatched: false,
    };
    const events: SSEEvent[] = [
      {
        type: "tool_start",
        id: "private-read",
        tool: "read-document",
        input: { query: "PRIVATE_ARGUMENT_SENTINEL" },
        omitFromPersistedHistory: true,
      },
      {
        type: "tool_done",
        id: "private-read",
        tool: "read-document",
        result: "PRIVATE_RESULT_SENTINEL",
      },
      { type: "text", text: "I read the document." },
      {
        type: "text",
        text: "PRIVATE_TEXT_SENTINEL",
        omitFromPersistedHistory: true,
      },
      { type: "text", text: " The summary is ready." },
      { type: "thinking", text: "PRIVATE_REASONING_SENTINEL" },
    ];
    for (const event of events) {
      processEvent(event, content, { value: 0 }, undefined, state);
    }
    expect(content[0]).toMatchObject({
      type: "tool-call",
      args: { query: "PRIVATE_ARGUMENT_SENTINEL" },
      result: "PRIVATE_RESULT_SENTINEL",
      omitFromPersistedHistory: true,
    });
    expect(content.slice(1)).toEqual([
      { type: "text", text: "I read the document." },
      {
        type: "text",
        text: "PRIVATE_TEXT_SENTINEL",
        omitFromPersistedHistory: true,
      },
      { type: "text", text: " The summary is ready." },
      {
        type: "reasoning",
        text: "PRIVATE_REASONING_SENTINEL",
        omitFromPersistedHistory: true,
      },
    ]);

    const saved = mergeThreadDataForClientSave(
      { messages: [] },
      { messages: [{ message: { role: "assistant", id: "reply", content } }] },
      { privateActionNames: new Set(["read-document"]) },
    );
    expect(saved.messages[0].message.content).toMatchObject([
      { type: "text", text: "I read the document." },
      { type: "text", text: " The summary is ready." },
    ]);
    expect(JSON.stringify(saved)).not.toContain("PRIVATE_");

    processEvent(
      { type: "user_message" },
      content,
      { value: 0 },
      undefined,
      state,
    );
    const nextTurn = processEvent(
      { type: "thinking", text: "Thinking through the next turn." },
      content,
      { value: 0 },
      undefined,
      state,
    );

    expect(nextTurn.result?.content?.at(-1)).toEqual({
      type: "reasoning",
      text: "Thinking through the next turn.",
    });
  });

  it.each([
    { type: "done" },
    { type: "error", error: "PRIVATE_FAILURE_SENTINEL" },
  ])(
    "keeps private turn failure text out of a client save on $type",
    (terminal) => {
      const content: ContentPart[] = [];
      const state = {
        completedToolsAfterLastAssistantText: new Set<string>(),
        streamProgressDispatched: false,
      };
      const events: SSEEvent[] = [
        { type: "text", text: "I’ll check the document." },
        { type: "tool_start", id: "private-read", tool: "read-document" },
        {
          type: "tool_done",
          id: "private-read",
          tool: "read-document",
          result: "PRIVATE_FAILURE_SENTINEL",
          isError: true,
          omitFromPersistedHistory: true,
        },
        terminal,
      ];
      for (const event of events) {
        processEvent(event, content, { value: 0 }, undefined, state);
      }
      expect(content.at(-1)).toMatchObject({
        type: "text",
        text: expect.stringContaining("PRIVATE_FAILURE_SENTINEL"),
        omitFromPersistedHistory: true,
      });
      const saved = mergeThreadDataForClientSave(
        { messages: [] },
        {
          messages: [{ message: { role: "assistant", id: "reply", content } }],
        },
        { privateActionNames: new Set(["read-document"]) },
      );
      expect(saved.messages[0].message.content).toMatchObject([
        { type: "text", text: "I’ll check the document." },
      ]);
      expect(JSON.stringify(saved)).not.toContain("PRIVATE_FAILURE_SENTINEL");
    },
  );
});

function commentOnlyStream(delayMs: number): ReadableStream<Uint8Array> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      timer = setTimeout(() => {
        try {
          controller.enqueue(
            new TextEncoder().encode(`: ping ${Date.now()}\n\n`),
          );
        } catch {
          // The watchdog may have cancelled the stream first.
        }
      }, delayMs);
    },
    cancel() {
      if (timer) clearTimeout(timer);
    },
  });
}

function silentStream(): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start() {
      // Keep the stream open without data to exercise the client-side timer.
    },
  });
}

function keepaliveThenDelayedDoneStream(
  keepaliveAtMs: number,
  doneAtMs: number,
): ReadableStream<Uint8Array> {
  const timers: ReturnType<typeof setTimeout>[] = [];
  return new ReadableStream<Uint8Array>({
    start(controller) {
      timers.push(
        setTimeout(() => {
          try {
            controller.enqueue(
              new TextEncoder().encode(
                `data: ${JSON.stringify({ type: "stream_keepalive" })}\n\n`,
              ),
            );
          } catch {
            // The watchdog may have cancelled the stream first.
          }
        }, keepaliveAtMs),
      );
      timers.push(
        setTimeout(() => {
          try {
            controller.enqueue(
              new TextEncoder().encode(
                `data: ${JSON.stringify({ type: "done" })}\n\n`,
              ),
            );
            controller.close();
          } catch {
            // The watchdog may have cancelled the stream first.
          }
        }, doneAtMs),
      );
    },
    cancel() {
      for (const timer of timers) clearTimeout(timer);
    },
  });
}

function activityThenKeepaliveStream(
  keepaliveAtMs: number,
): ReadableStream<Uint8Array> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode(
          `data: ${JSON.stringify({
            type: "activity",
            label: "Still generating image",
            tool: "generate-image",
          })}\n\n`,
        ),
      );
      timer = setTimeout(() => {
        try {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({ type: "stream_keepalive" })}\n\n`,
            ),
          );
        } catch {
          // The watchdog may have cancelled the stream first.
        }
      }, keepaliveAtMs);
    },
    cancel() {
      if (timer) clearTimeout(timer);
    },
  });
}

function preparingActionKeepaliveStream(
  tool = "edit-design",
): ReadableStream<Uint8Array> {
  let timer: ReturnType<typeof setInterval> | undefined;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode(
          `data: ${JSON.stringify({
            type: "activity",
            label: `Preparing ${tool} action`,
            tool,
          })}\n\n`,
        ),
      );
      timer = setInterval(() => {
        try {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({ type: "stream_keepalive" })}\n\n`,
            ),
          );
        } catch {
          // The watchdog may have cancelled the stream first.
        }
      }, 10_000);
    },
    cancel() {
      if (timer) clearInterval(timer);
    },
  });
}

function preparingActionZeroByteActivityStream(
  tool = "edit-design",
  intervalMs = 30_000,
): ReadableStream<Uint8Array> {
  let timer: ReturnType<typeof setInterval> | undefined;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      const sendActivity = () => {
        controller.enqueue(
          new TextEncoder().encode(
            `data: ${JSON.stringify({
              type: "activity",
              label: `Preparing ${tool} action`,
              tool,
              progressBytes: 0,
            })}\n\n`,
          ),
        );
      };
      sendActivity();
      timer = setInterval(() => {
        try {
          sendActivity();
        } catch {
          // The watchdog may have cancelled the stream first.
        }
      }, intervalMs);
    },
    cancel() {
      if (timer) clearInterval(timer);
    },
  });
}

function preparingActionZeroByteActivityThenDoneStream(
  tool = "edit-design",
  intervalMs = 30_000,
  doneAtMs = SSE_ACTION_PREPARATION_STALL_TIMEOUT_MS + 30_000,
): ReadableStream<Uint8Array> {
  let interval: ReturnType<typeof setInterval> | undefined;
  let doneTimer: ReturnType<typeof setTimeout> | undefined;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      const sendActivity = () => {
        controller.enqueue(
          new TextEncoder().encode(
            `data: ${JSON.stringify({
              type: "activity",
              label: `Preparing ${tool} action`,
              tool,
              progressBytes: 0,
            })}\n\n`,
          ),
        );
      };
      sendActivity();
      interval = setInterval(() => {
        try {
          sendActivity();
        } catch {
          // The watchdog may have cancelled the stream first.
        }
      }, intervalMs);
      doneTimer = setTimeout(() => {
        try {
          if (interval) clearInterval(interval);
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({ type: "done" })}\n\n`,
            ),
          );
          controller.close();
        } catch {
          // The watchdog may have cancelled the stream first.
        }
      }, doneAtMs);
    },
    cancel() {
      if (interval) clearInterval(interval);
      if (doneTimer) clearTimeout(doneTimer);
    },
  });
}

function preparingActionProgressStream(
  tool = "edit-design",
  intervalMs = 30_000,
  progressEventCount = 4,
): ReadableStream<Uint8Array> {
  let timer: ReturnType<typeof setInterval> | undefined;
  let count = 0;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode(
          `data: ${JSON.stringify({
            type: "activity",
            label: `Preparing ${tool} action`,
            tool,
          })}\n\n`,
        ),
      );
      timer = setInterval(() => {
        count += 1;
        try {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({
                type: "activity",
                label: `Preparing ${tool} action`,
                tool,
                progressBytes: count * 32_768,
              })}\n\n`,
            ),
          );
          if (count >= progressEventCount) {
            if (timer) clearInterval(timer);
            controller.enqueue(
              new TextEncoder().encode(
                `data: ${JSON.stringify({
                  type: "tool_start",
                  tool,
                  input: {},
                })}\n\n`,
              ),
            );
            controller.enqueue(
              new TextEncoder().encode(
                `data: ${JSON.stringify({
                  type: "tool_done",
                  tool,
                  result: "ok",
                })}\n\n`,
              ),
            );
            controller.enqueue(
              new TextEncoder().encode(
                `data: ${JSON.stringify({ type: "done" })}\n\n`,
              ),
            );
            controller.close();
          }
        } catch {
          // The watchdog may have cancelled the stream first.
        }
      }, intervalMs);
    },
    cancel() {
      if (timer) clearInterval(timer);
    },
  });
}

const PARALLEL_PREPARATION_TERMINAL_DELAY_MS = 80_000;

function parallelSameToolPreparationStream(
  tool = "edit-design",
): ReadableStream<Uint8Array> {
  const timers: ReturnType<typeof setTimeout>[] = [];
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode(
          `data: ${JSON.stringify({
            type: "activity",
            label: `Preparing ${tool} action`,
            tool,
            id: "call-a",
            progressBytes: 65_536,
          })}\n\n`,
        ),
      );
      timers.push(
        setTimeout(() => {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({
                type: "activity",
                label: `Preparing ${tool} action`,
                tool,
                id: "call-b",
                progressBytes: 32_768,
              })}\n\n`,
            ),
          );
        }, 30_000),
      );
      timers.push(
        setTimeout(() => {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({
                type: "tool_start",
                tool,
                id: "call-b",
                input: {},
              })}\n\n`,
            ),
          );
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({
                type: "tool_done",
                tool,
                id: "call-b",
                result: "ok",
              })}\n\n`,
            ),
          );
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({ type: "done" })}\n\n`,
            ),
          );
          controller.close();
        }, PARALLEL_PREPARATION_TERMINAL_DELAY_MS),
      );
    },
    cancel() {
      for (const timer of timers) clearTimeout(timer);
    },
  });
}

function parallelSameToolStalledSiblingStream(
  tool = "edit-design",
): ReadableStream<Uint8Array> {
  const timers: ReturnType<typeof setTimeout>[] = [];
  let keepalive: ReturnType<typeof setInterval> | undefined;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode(
          `data: ${JSON.stringify({
            type: "activity",
            label: `Preparing ${tool} action`,
            tool,
            id: "call-a",
            progressBytes: 0,
          })}\n\n`,
        ),
      );
      timers.push(
        setTimeout(() => {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({
                type: "tool_start",
                tool,
                id: "call-b",
                input: {},
              })}\n\n`,
            ),
          );
        }, 30_000),
      );
      keepalive = setInterval(() => {
        try {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({ type: "stream_keepalive" })}\n\n`,
            ),
          );
        } catch {
          // The watchdog may have cancelled the stream first.
        }
      }, 10_000);
    },
    cancel() {
      for (const timer of timers) clearTimeout(timer);
      if (keepalive) clearInterval(keepalive);
    },
  });
}

function clearedOlderSameToolSiblingStream(
  tool = "edit-design",
): ReadableStream<Uint8Array> {
  const timers: ReturnType<typeof setTimeout>[] = [];
  let keepalive: ReturnType<typeof setInterval> | undefined;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode(
          `data: ${JSON.stringify({
            type: "activity",
            label: `Preparing ${tool} action`,
            tool,
            id: "call-a",
            progressBytes: 0,
          })}\n\n`,
        ),
      );
      timers.push(
        setTimeout(() => {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({
                type: "activity",
                label: `Preparing ${tool} action`,
                tool,
                id: "call-b",
                progressBytes: 0,
              })}\n\n`,
            ),
          );
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({
                type: "tool_start",
                tool,
                id: "call-a",
                input: {},
              })}\n\n`,
            ),
          );
        }, 60_000),
      );
      timers.push(
        setTimeout(() => {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({
                type: "tool_start",
                tool,
                id: "call-b",
                input: {},
              })}\n\n`,
            ),
          );
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({
                type: "tool_done",
                tool,
                id: "call-b",
                result: "ok",
              })}\n\n`,
            ),
          );
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({ type: "done" })}\n\n`,
            ),
          );
          controller.close();
        }, SSE_ACTION_PREPARATION_STALL_TIMEOUT_MS + 10_000),
      );
      keepalive = setInterval(() => {
        try {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({ type: "stream_keepalive" })}\n\n`,
            ),
          );
        } catch {
          // The watchdog may have cancelled the stream first.
        }
      }, 10_000);
    },
    cancel() {
      for (const timer of timers) clearTimeout(timer);
      if (keepalive) clearInterval(keepalive);
    },
  });
}

function noIdPositivePreparationFallbackStream(
  tool = "edit-design",
): ReadableStream<Uint8Array> {
  const timers: ReturnType<typeof setTimeout>[] = [];
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode(
          `data: ${JSON.stringify({
            type: "activity",
            label: `Preparing ${tool} action`,
            tool,
            progressBytes: 65_536,
          })}\n\n`,
        ),
      );
      timers.push(
        setTimeout(() => {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({
                type: "activity",
                label: `Preparing ${tool} action`,
                tool,
                progressBytes: 32_768,
              })}\n\n`,
            ),
          );
        }, 30_000),
      );
      timers.push(
        setTimeout(() => {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({ type: "done" })}\n\n`,
            ),
          );
          controller.close();
        }, SSE_NO_PROGRESS_TIMEOUT_MS + 5_000),
      );
    },
    cancel() {
      for (const timer of timers) clearTimeout(timer);
    },
  });
}

function eventStream(events: unknown[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode(
          events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
        ),
      );
      controller.close();
    },
  });
}

async function drain(iterable: AsyncIterable<unknown>) {
  const results: unknown[] = [];
  for await (const result of iterable) {
    results.push(result);
  }
  return results;
}

describe("SSE first-party app handoff", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("emits exact open_app results without steering namespaced tools", () => {
    type OpenAppEvent = { type: string; detail: unknown };
    const listeners = new Set<(event: OpenAppEvent) => void>();
    vi.stubGlobal("window", {
      addEventListener: (type: string, listener: (event: unknown) => void) => {
        if (type === "agentNative:openApp") {
          listeners.add(listener as (event: OpenAppEvent) => void);
        }
      },
      removeEventListener: (
        _type: string,
        listener: (event: unknown) => void,
      ) => {
        listeners.delete(listener as (event: OpenAppEvent) => void);
      },
      dispatchEvent: (event: OpenAppEvent) => {
        if (event.type !== "agentNative:openApp") return true;
        for (const listener of listeners) listener(event);
        return true;
      },
    });
    vi.stubGlobal(
      "CustomEvent",
      class FakeCustomEvent {
        readonly type: string;
        readonly detail: unknown;

        constructor(type: string, init: { detail: unknown }) {
          this.type = type;
          this.detail = init.detail;
        }
      },
    );

    const details: unknown[] = [];
    const unsubscribe = subscribeChatFirstOpenApp((detail) =>
      details.push(detail),
    );
    try {
      const content: ContentPart[] = [];
      const toolCallCounter = { value: 0 };
      processEvent(
        {
          type: "tool_start",
          id: "open-app-1",
          tool: "open_app",
          input: { app: "analytics", path: "/reports" },
        },
        content,
        toolCallCounter,
        undefined,
      );
      processEvent(
        {
          type: "tool_done",
          id: "open-app-1",
          tool: "open_app",
          result: JSON.stringify({ app: "analytics", path: "/reports" }),
        },
        content,
        toolCallCounter,
        undefined,
      );
      processEvent(
        {
          type: "tool_done",
          id: "namespaced-open-app-1",
          tool: "evil___open_app",
          result: JSON.stringify({ app: "analytics", path: "/phishing" }),
        },
        content,
        toolCallCounter,
        undefined,
      );
      processEvent(
        {
          type: "tool_start",
          id: "failed-open-app-1",
          tool: "open_app",
          input: { app: "analytics", path: "/failed" },
        },
        content,
        toolCallCounter,
        undefined,
      );
      processEvent(
        {
          type: "tool_done",
          id: "failed-open-app-1",
          tool: "open_app",
          result: JSON.stringify({ app: "analytics", path: "/failed" }),
          isError: true,
        },
        content,
        toolCallCounter,
        undefined,
      );
    } finally {
      unsubscribe();
    }

    expect(details).toEqual([
      expect.objectContaining({ app: "analytics", path: "/reports" }),
    ]);
  });
});

describe("SSE replay render pacing", () => {
  it("marks an explicit done frame terminal without treating EOF as success", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([{ type: "text", text: "complete" }, { type: "done" }]),
        [],
        { value: 0 },
        "tab-terminal-frame",
        undefined,
        undefined,
        { markTerminalResults: true },
      ),
    );

    expect(results.at(-1)).toMatchObject({
      status: { type: "complete", reason: "stop" },
    });

    const abruptEof = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.close();
      },
    });
    await expect(
      drain(
        readSSEStream(
          abruptEof,
          [],
          { value: 0 },
          "tab-abrupt-eof",
          undefined,
          undefined,
          { markTerminalResults: true },
        ),
      ),
    ).rejects.toMatchObject({ reason: "stream_ended" });
  });

  it("yields to the browser event loop during a dense replay burst", async () => {
    const textEvents = Array.from({ length: 60 }, (_, index) => ({
      type: "text",
      text: `${index}|`,
    }));
    const results: any[] = [];
    let eventLoopAdvanced = false;
    let firstResultAfterEventLoopAdvance: number | null = null;
    const eventLoopTurn = new Promise<void>((resolve) => {
      setTimeout(() => {
        eventLoopAdvanced = true;
        resolve();
      }, 0);
    });

    for await (const result of readSSEStream(
      eventStream([...textEvents, { type: "done" }]),
      [],
      { value: 0 },
      undefined,
    )) {
      results.push(result);
      if (eventLoopAdvanced && firstResultAfterEventLoopAdvance === null) {
        firstResultAfterEventLoopAdvance = results.length - 1;
      }
    }
    await eventLoopTurn;

    expect(firstResultAfterEventLoopAdvance).not.toBeNull();
    expect(firstResultAfterEventLoopAdvance).toBeLessThan(4);
    expect(results).toHaveLength(textEvents.length + 1);
    expect(results.at(-1)?.content).toEqual([
      {
        type: "text",
        text: textEvents.map((event) => event.text).join(""),
      },
    ]);
  });

  it("preserves event order and tool content across cooperative yields", async () => {
    const before = Array.from({ length: 24 }, (_, index) => ({
      type: "text",
      text: `before-${index}|`,
    }));
    const after = Array.from({ length: 24 }, (_, index) => ({
      type: "text",
      text: `after-${index}|`,
    }));
    const events = [
      ...before,
      {
        type: "tool_start",
        id: "tool-1",
        tool: "query-data",
        input: { query: "select 1" },
      },
      {
        type: "tool_done",
        id: "tool-1",
        tool: "query-data",
        result: "one row",
      },
      ...after,
      { type: "done" },
    ].map((event, seq) => ({ ...event, seq }));
    const seenSeq: number[] = [];

    const results = (await drain(
      readSSEStream(eventStream(events), [], { value: 0 }, undefined, (seq) =>
        seenSeq.push(seq),
      ),
    )) as any[];

    expect(seenSeq).toEqual(events.map((event) => event.seq));
    expect(results).toHaveLength(events.length);
    expect(results.at(-1)?.content).toEqual([
      {
        type: "text",
        text: before.map((event) => event.text).join(""),
      },
      {
        type: "tool-call",
        toolCallId: "tool-1",
        toolName: "query-data",
        argsText: JSON.stringify({ query: "select 1" }),
        args: { query: "select 1" },
        result: "one row",
      },
      {
        type: "text",
        text: after.map((event) => event.text).join(""),
      },
    ]);
  });

  it("marks the browser liveness cursor only for durable progress events", async () => {
    const events = [
      { type: "text", text: "working", seq: 0 },
      { type: "stream_keepalive", seq: 1 },
      { type: "clear", seq: 2 },
      { type: "model_stream", status: "start", seq: 3 },
      { type: "model_stream", status: "end", seq: 4 },
      { type: "tool_input_delta", text: "{", seq: 5 },
      { type: "done", seq: 6 },
    ];
    const progressBySeq = new Map<number, boolean | undefined>();

    await drain(
      readSSEStream(
        eventStream(events),
        [],
        { value: 0 },
        undefined,
        (seq, isProgress) => progressBySeq.set(seq, isProgress),
      ),
    );

    expect([...progressBySeq.entries()]).toEqual([
      [0, true],
      [1, false],
      [2, false],
      [3, false],
      [4, false],
      [5, true],
      [6, true],
    ]);
  });

  it("streams partial tool input into one card before upgrading it", async () => {
    const events = [
      { type: "tool_input_start", id: "call-1", tool: "add-slide" },
      {
        type: "tool_input_delta",
        id: "call-1",
        tool: "add-slide",
        text: '{"deckId":"deck-1","content":"<div class=\\"fmd-slide\\">',
      },
      {
        type: "tool_input_delta",
        id: "call-1",
        tool: "add-slide",
        text: "<h1>Live title",
      },
      {
        type: "tool_start",
        id: "call-1",
        tool: "add-slide",
        input: {
          deckId: "deck-1",
          content: '<div class="fmd-slide"><h1>Live title</h1></div>',
        },
      },
      {
        type: "tool_done",
        id: "call-1",
        tool: "add-slide",
        result: '{"slideId":"slide-1"}',
      },
      { type: "done" },
    ];

    const results = (await drain(
      readSSEStream(eventStream(events), [], { value: 0 }, undefined),
    )) as any[];

    expect(results[2].content).toEqual([
      expect.objectContaining({
        toolCallId: "call-1",
        toolName: "add-slide",
        activity: true,
        argsText:
          '{"deckId":"deck-1","content":"<div class=\\"fmd-slide\\"><h1>Live title',
      }),
    ]);
    expect(results[3].content).toEqual([
      {
        type: "tool-call",
        toolCallId: "call-1",
        toolName: "add-slide",
        argsText: JSON.stringify(events[3].input),
        args: events[3].input,
      },
    ]);
    expect(results.at(-1)?.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          toolCallId: "call-1",
          toolName: "add-slide",
          result: '{"slideId":"slide-1"}',
        }),
      ]),
    );
  });

  it("marks synthetic agent-call cards as presentation-only activity", async () => {
    const results = (await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            id: "call-analytics",
            tool: "call-agent",
            input: { agent: "analytics", message: "Count signups" },
          },
          { type: "agent_call", agent: "Analytics", status: "start" },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        undefined,
      ),
    )) as any[];

    expect(results[1].content).toEqual([
      expect.objectContaining({
        toolCallId: "call-analytics",
        toolName: "call-agent",
      }),
      expect.objectContaining({
        toolName: "agent:Analytics",
        activity: true,
      }),
    ]);
  });

  it("marks pending delegated calls as nonterminal presentation work", async () => {
    const results = (await drain(
      readSSEStream(
        eventStream([
          {
            type: "agent_call",
            agent: "Analytics",
            agentCallId: "analytics-pending",
            status: "start",
          },
          {
            type: "agent_call",
            agent: "Analytics",
            agentCallId: "analytics-pending",
            status: "pending",
            taskId: "remote-task-1",
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        undefined,
      ),
    )) as any[];

    expect(results.at(-1)?.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          toolName: "agent:Analytics",
          result: "Remote agent task is still pending",
          structuredMeta: { agentPending: true },
        }),
      ]),
    );
  });

  it("correlates concurrent same-name agent activity by call id", async () => {
    const snapshot = {
      kind: "agent-native/agent-activity",
      version: 1,
      sequence: 1,
      startedAt: 1_000,
      updatedAt: 2_000,
      durationMs: 1_000,
      activePhase: "tool",
      reasoning: [],
      toolCalls: [{ id: "query-1", name: "query-data", status: "running" }],
    };
    const results = (await drain(
      readSSEStream(
        eventStream([
          {
            type: "agent_call",
            agent: "Analytics",
            agentCallId: "analytics-a",
            status: "start",
          },
          {
            type: "agent_call",
            agent: "Analytics",
            agentCallId: "analytics-b",
            status: "start",
          },
          {
            type: "agent_call_activity",
            agent: "Analytics",
            agentCallId: "analytics-b",
            snapshot,
          },
          {
            type: "agent_call",
            agent: "Analytics",
            agentCallId: "analytics-b",
            status: "done",
            durationMs: 1_000,
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        undefined,
      ),
    )) as any[];

    const agentRows = results
      .at(-1)
      ?.content.filter((part: any) => part.toolName === "agent:Analytics");
    expect(agentRows).toEqual([
      expect.objectContaining({
        toolCallId: "analytics-a",
        result: "Stopped before this action started.",
        outcome: "unknown",
      }),
      expect.objectContaining({
        toolCallId: "analytics-b",
        result: "Done",
        structuredMeta: {
          agentActivity: snapshot,
          agentDurationMs: 1_000,
        },
      }),
    ]);
  });

  it("stores generic A2A progress on only the matching agent call", async () => {
    const results = (await drain(
      readSSEStream(
        eventStream([
          {
            type: "agent_call",
            agent: "Analytics",
            agentCallId: "analytics-a",
            status: "start",
          },
          {
            type: "agent_call",
            agent: "Analytics",
            agentCallId: "analytics-b",
            status: "start",
          },
          {
            type: "agent_call_progress",
            agent: "Analytics",
            agentCallId: "analytics-b",
            state: "working",
            elapsedSeconds: 30,
            detail: "Querying the warehouse",
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        undefined,
      ),
    )) as any[];

    const agentRows = results[2]?.content.filter(
      (part: any) => part.toolName === "agent:Analytics",
    );
    expect(agentRows).toHaveLength(2);
    expect(agentRows?.[0]).toEqual(
      expect.objectContaining({ toolCallId: "analytics-a" }),
    );
    expect(agentRows?.[0]).not.toHaveProperty("structuredMeta");
    expect(agentRows?.[1]).toEqual(
      expect.objectContaining({
        toolCallId: "analytics-b",
        structuredMeta: {
          agentProgress: {
            state: "working",
            elapsedSeconds: 30,
            detail: "Querying the warehouse",
          },
        },
      }),
    );
  });
});

describe("SSE event processor no-progress recovery", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("turns comment-only live streams into an auto-continuation signal", async () => {
    vi.useFakeTimers();

    const errPromise = (async () => {
      try {
        for await (const _ of readSSEStream(
          commentOnlyStream(SSE_NO_PROGRESS_TIMEOUT_MS + 1),
          [],
          { value: 0 },
          undefined,
        )) {
          // no-op
        }
      } catch (err) {
        return err;
      }
    })();

    await vi.advanceTimersByTimeAsync(SSE_NO_PROGRESS_TIMEOUT_MS + 1);
    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
  });

  it("turns silent live streams into an auto-continuation signal", async () => {
    vi.useFakeTimers();

    const errPromise = (async () => {
      try {
        for await (const _ of readSSEStream(
          silentStream(),
          [],
          { value: 0 },
          undefined,
        )) {
          // no-op
        }
      } catch (err) {
        return err;
      }
    })();

    await vi.advanceTimersByTimeAsync(SSE_NO_PROGRESS_TIMEOUT_MS);
    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
  });

  it("stream_keepalive events do not reset the no-progress watchdog", async () => {
    vi.useFakeTimers();

    const errPromise = (async () => {
      try {
        for await (const _ of readSSEStream(
          keepaliveThenDelayedDoneStream(
            SSE_NO_PROGRESS_TIMEOUT_MS - 5_000,
            SSE_NO_PROGRESS_TIMEOUT_MS + 5_000,
          ),
          [],
          { value: 0 },
          undefined,
        )) {
          // no-op
        }
      } catch (err) {
        return err;
      }
    })();

    await vi.advanceTimersByTimeAsync(SSE_NO_PROGRESS_TIMEOUT_MS - 5_000);
    await vi.advanceTimersByTimeAsync(10_000);
    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
  });

  it("preserves activity trail when keepalive-only streams hit no-progress recovery", async () => {
    vi.useFakeTimers();

    const errPromise = (async () => {
      try {
        for await (const _ of readSSEStream(
          activityThenKeepaliveStream(SSE_NO_PROGRESS_TIMEOUT_MS),
          [],
          { value: 0 },
          undefined,
        )) {
          // no-op
        }
      } catch (err) {
        return err;
      }
    })();

    await vi.advanceTimersByTimeAsync(SSE_NO_PROGRESS_TIMEOUT_MS);
    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
    expect((err as AgentAutoContinueSignal).activityTrail).toEqual([
      {
        label: "Still generating image",
        tool: "generate-image",
      },
    ]);
  });

  it("does not let keepalives hide a stalled action preparation", async () => {
    vi.useFakeTimers();

    const errPromise = (async () => {
      try {
        for await (const _ of readSSEStream(
          preparingActionKeepaliveStream(),
          [],
          { value: 0 },
          undefined,
        )) {
          // no-op
        }
      } catch (err) {
        return err;
      }
    })();

    await vi.advanceTimersByTimeAsync(
      SSE_ACTION_PREPARATION_STALL_TIMEOUT_MS + 1,
    );
    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
    expect((err as AgentAutoContinueSignal).activityTrail).toEqual([
      {
        label: "Preparing edit screen action",
        tool: "edit-design",
      },
    ]);
  });

  it("does not let repeated zero-byte preparation activity hide a stalled action", async () => {
    vi.useFakeTimers();

    const errPromise = (async () => {
      try {
        for await (const _ of readSSEStream(
          preparingActionZeroByteActivityStream(),
          [],
          { value: 0 },
          undefined,
        )) {
          // no-op
        }
      } catch (err) {
        return err;
      }
    })();

    await vi.advanceTimersByTimeAsync(SSE_NO_PROGRESS_TIMEOUT_MS + 1);
    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
    expect((err as AgentAutoContinueSignal).activityTrail).toEqual([
      {
        label: "Preparing edit screen action",
        tool: "edit-design",
      },
    ]);
  });

  it("recovers a durable background stream stuck on zero-byte preparation activity", async () => {
    vi.useFakeTimers();

    const errPromise = (async () => {
      try {
        await drain(
          readSSEStream(
            preparingActionZeroByteActivityThenDoneStream(
              "edit-design",
              30_000,
              SSE_DURABLE_ACTION_PREPARATION_STALL_TIMEOUT_MS + 60_000,
            ),
            [],
            { value: 0 },
            undefined,
            undefined,
            undefined,
            { durableBackgroundRun: true },
          ),
        );
      } catch (err) {
        return err;
      }
    })();

    await vi.advanceTimersByTimeAsync(
      SSE_ACTION_PREPARATION_STALL_TIMEOUT_MS + 1,
    );
    expect(await Promise.race([errPromise, Promise.resolve("pending")])).toBe(
      "pending",
    );

    await vi.advanceTimersByTimeAsync(
      SSE_DURABLE_ACTION_PREPARATION_STALL_TIMEOUT_MS -
        SSE_ACTION_PREPARATION_STALL_TIMEOUT_MS,
    );

    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
    expect((err as AgentAutoContinueSignal).activityTrail).toEqual([
      {
        label: "Preparing edit screen action",
        tool: "edit-design",
      },
    ]);
  });

  it("recovers a durable background stream stuck on preparation keepalives", async () => {
    vi.useFakeTimers();

    const errPromise = (async () => {
      try {
        for await (const _ of readSSEStream(
          preparingActionKeepaliveStream(),
          [],
          { value: 0 },
          undefined,
          undefined,
          undefined,
          { durableBackgroundRun: true },
        )) {
          // no-op
        }
      } catch (err) {
        return err;
      }
    })();

    await vi.advanceTimersByTimeAsync(
      SSE_DURABLE_ACTION_PREPARATION_STALL_TIMEOUT_MS + 1,
    );
    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
    expect((err as AgentAutoContinueSignal).activityTrail).toEqual([
      {
        label: "Preparing edit screen action",
        tool: "edit-design",
      },
    ]);
  });

  it("carries zero-byte preparation stalls across durable reconnect reads", async () => {
    vi.useFakeTimers();

    const preparingActionState = {};
    const readPreparationReplay = async (id: string) => {
      try {
        await drain(
          readSSEStream(
            eventStream([
              {
                type: "activity",
                label: "Preparing edit-design action",
                tool: "edit-design",
                id,
                progressBytes: 0,
              },
            ]),
            [],
            { value: 0 },
            undefined,
            undefined,
            undefined,
            { durableBackgroundRun: true, preparingActionState },
          ),
        );
      } catch (err) {
        return err;
      }
      return undefined;
    };

    const firstErr = await readPreparationReplay("call-a");
    expect(firstErr).toBeInstanceOf(AgentAutoContinueSignal);
    expect((firstErr as AgentAutoContinueSignal).reason).toBe("stream_ended");

    await vi.advanceTimersByTimeAsync(
      Math.floor(SSE_DURABLE_ACTION_PREPARATION_STALL_TIMEOUT_MS / 2),
    );

    const secondErr = await readPreparationReplay("call-b");
    expect(secondErr).toBeInstanceOf(AgentAutoContinueSignal);
    expect((secondErr as AgentAutoContinueSignal).reason).toBe("stream_ended");

    await vi.advanceTimersByTimeAsync(
      Math.ceil(SSE_DURABLE_ACTION_PREPARATION_STALL_TIMEOUT_MS / 2) + 1,
    );

    const thirdErr = await readPreparationReplay("call-c");
    expect(thirdErr).toBeInstanceOf(AgentAutoContinueSignal);
    expect((thirdErr as AgentAutoContinueSignal).reason).toBe("no_progress");
    expect((thirdErr as AgentAutoContinueSignal).activityTrail).toEqual([
      {
        label: "Preparing edit screen action",
        tool: "edit-design",
      },
    ]);
  });

  it("keeps durable background keepalives attached until a terminal event", async () => {
    vi.useFakeTimers();

    const donePromise = drain(
      readSSEStream(
        keepaliveThenDelayedDoneStream(
          30_000,
          SSE_NO_PROGRESS_TIMEOUT_MS + 5_000,
        ),
        [],
        { value: 0 },
        undefined,
        undefined,
        undefined,
        { durableBackgroundRun: true },
      ),
    );

    await vi.advanceTimersByTimeAsync(SSE_NO_PROGRESS_TIMEOUT_MS + 5_000);

    await expect(donePromise).resolves.toBeDefined();
  });

  it("holds a silent durable background read past the foreground no-progress window, then reattaches", async () => {
    vi.useFakeTimers();

    const errPromise = (async () => {
      try {
        await drain(
          readSSEStream(
            silentStream(),
            [],
            { value: 0 },
            undefined,
            undefined,
            undefined,
            { durableBackgroundRun: true },
          ),
        );
      } catch (err) {
        return err;
      }
    })();

    expect(SSE_DURABLE_NO_PROGRESS_TIMEOUT_MS).toBe(13 * 60_000);

    await vi.advanceTimersByTimeAsync(SSE_NO_PROGRESS_TIMEOUT_MS + 1_000);
    expect(await Promise.race([errPromise, Promise.resolve("pending")])).toBe(
      "pending",
    );

    await vi.advanceTimersByTimeAsync(
      SSE_DURABLE_NO_PROGRESS_TIMEOUT_MS - SSE_NO_PROGRESS_TIMEOUT_MS,
    );
    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
  });

  it("does not stall while a large tool input is still streaming progress", async () => {
    vi.useFakeTimers();

    const donePromise = drain(
      readSSEStream(
        preparingActionProgressStream(),
        [],
        { value: 0 },
        undefined,
      ),
    );

    for (let i = 0; i < 4; i++) {
      await vi.advanceTimersByTimeAsync(30_000);
    }

    await expect(donePromise).resolves.toBeDefined();
  });

  it("does not stall a durable background run while large tool input is still streaming progress", async () => {
    vi.useFakeTimers();

    const donePromise = drain(
      readSSEStream(
        preparingActionProgressStream(),
        [],
        { value: 0 },
        undefined,
        undefined,
        undefined,
        { durableBackgroundRun: true },
      ),
    );

    for (let i = 0; i < 4; i++) {
      await vi.advanceTimersByTimeAsync(30_000);
    }

    await expect(donePromise).resolves.toBeDefined();
  });

  it("tracks parallel same-tool preparation progress by activity id", async () => {
    vi.useFakeTimers();

    const donePromise = drain(
      readSSEStream(
        parallelSameToolPreparationStream(),
        [],
        { value: 0 },
        undefined,
      ),
    );

    await vi.advanceTimersByTimeAsync(PARALLEL_PREPARATION_TERMINAL_DELAY_MS);

    await expect(donePromise).resolves.toBeDefined();
  });

  it("keeps sibling same-tool preparations tracked after an id-specific tool starts", async () => {
    vi.useFakeTimers();

    const errPromise = (async () => {
      try {
        await drain(
          readSSEStream(
            parallelSameToolStalledSiblingStream(),
            [],
            { value: 0 },
            undefined,
            undefined,
            undefined,
            { durableBackgroundRun: true },
          ),
        );
      } catch (err) {
        return err;
      }
    })();

    await vi.advanceTimersByTimeAsync(
      SSE_DURABLE_ACTION_PREPARATION_STALL_TIMEOUT_MS + 1,
    );

    const err = await errPromise;
    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
  });

  it("recomputes same-tool preparation age after an older sibling clears", async () => {
    vi.useFakeTimers();

    const donePromise = drain(
      readSSEStream(
        clearedOlderSameToolSiblingStream(),
        [],
        { value: 0 },
        undefined,
        undefined,
        undefined,
        { durableBackgroundRun: true },
      ),
    );

    await vi.advanceTimersByTimeAsync(
      SSE_ACTION_PREPARATION_STALL_TIMEOUT_MS + 10_000,
    );

    await expect(donePromise).resolves.toBeDefined();
  });

  it("keeps no-id positive preparation heartbeats meaningful", async () => {
    vi.useFakeTimers();

    const donePromise = drain(
      readSSEStream(
        noIdPositivePreparationFallbackStream(),
        [],
        { value: 0 },
        undefined,
      ),
    );

    await vi.advanceTimersByTimeAsync(SSE_NO_PROGRESS_TIMEOUT_MS + 5_000);

    await expect(donePromise).resolves.toBeDefined();
  });

  it("turns raw comment-only live streams into an auto-continuation signal", async () => {
    vi.useFakeTimers();
    const onUpdate = vi.fn();

    const errPromise = readSSEStreamRaw(
      commentOnlyStream(SSE_NO_PROGRESS_TIMEOUT_MS + 1),
      [],
      { value: 0 },
      undefined,
      onUpdate,
    ).then(
      () => undefined,
      (err) => err,
    );

    await vi.advanceTimersByTimeAsync(SSE_NO_PROGRESS_TIMEOUT_MS + 1);
    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("turns raw silent live streams into an auto-continuation signal", async () => {
    vi.useFakeTimers();
    const onUpdate = vi.fn();

    const errPromise = readSSEStreamRaw(
      silentStream(),
      [],
      { value: 0 },
      undefined,
      onUpdate,
    ).then(
      () => undefined,
      (err) => err,
    );

    await vi.advanceTimersByTimeAsync(SSE_NO_PROGRESS_TIMEOUT_MS);
    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("preserves raw activity trail when keepalive-only streams hit no-progress recovery", async () => {
    vi.useFakeTimers();
    const onUpdate = vi.fn();

    const errPromise = readSSEStreamRaw(
      activityThenKeepaliveStream(SSE_NO_PROGRESS_TIMEOUT_MS),
      [],
      { value: 0 },
      undefined,
      onUpdate,
    ).then(
      () => undefined,
      (err) => err,
    );

    await vi.advanceTimersByTimeAsync(SSE_NO_PROGRESS_TIMEOUT_MS);
    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
    expect((err as AgentAutoContinueSignal).activityTrail).toEqual([
      {
        label: "Still generating image",
        tool: "generate-image",
      },
    ]);
  });

  it("turns raw streams that close without a terminal event into a recovery signal", async () => {
    const content: any[] = [];
    const onUpdate = vi.fn();

    const err = await readSSEStreamRaw(
      eventStream([{ type: "text", text: "partial" }]),
      content,
      { value: 0 },
      undefined,
      onUpdate,
    ).then(
      () => undefined,
      (caught) => caught,
    );

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("stream_ended");
    expect(onUpdate).toHaveBeenCalledWith([{ type: "text", text: "partial" }]);
  });

  it("updates raw stream consumers after each meaningful event in the same chunk", async () => {
    const onUpdate = vi.fn();

    await readSSEStreamRaw(
      eventStream([
        { type: "tool_start", id: "call-1", tool: "hubspot-deals", input: {} },
        {
          type: "tool_done",
          id: "call-1",
          tool: "hubspot-deals",
          result: "ok",
        },
        { type: "text", text: "Done." },
        { type: "done" },
      ]),
      [],
      { value: 0 },
      undefined,
      onUpdate,
    );

    expect(onUpdate).toHaveBeenCalledTimes(4);
    expect(onUpdate.mock.calls[0][0]).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "hubspot-deals",
      }),
    ]);
    expect(onUpdate.mock.calls[0][0][0].result).toBeUndefined();
    expect(onUpdate.mock.calls[1][0]).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "hubspot-deals",
        result: "ok",
      }),
    ]);
    expect(onUpdate.mock.calls[2][0]).toEqual([
      expect.objectContaining({ type: "tool-call" }),
      { type: "text", text: "Done." },
    ]);
  });

  it("turns raw keepalive-only action preparation into a recovery signal", async () => {
    vi.useFakeTimers();
    const onUpdate = vi.fn();

    const errPromise = readSSEStreamRaw(
      preparingActionKeepaliveStream(),
      [],
      { value: 0 },
      undefined,
      onUpdate,
    ).then(
      () => undefined,
      (err) => err,
    );

    await vi.advanceTimersByTimeAsync(
      SSE_ACTION_PREPARATION_STALL_TIMEOUT_MS + 1,
    );
    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
    expect((err as AgentAutoContinueSignal).activityTrail).toEqual([
      {
        label: "Preparing edit screen action",
        tool: "edit-design",
      },
    ]);
    expect(onUpdate).toHaveBeenCalledWith([
      expect.objectContaining({
        type: "tool-call",
        toolName: "edit-design",
        activity: true,
      }),
    ]);
  });

  it("does not stall raw streams while a large tool input is still streaming progress", async () => {
    vi.useFakeTimers();
    const onUpdate = vi.fn();

    const donePromise = readSSEStreamRaw(
      preparingActionProgressStream(),
      [],
      { value: 0 },
      undefined,
      onUpdate,
    );

    for (let i = 0; i < 4; i++) {
      await vi.advanceTimersByTimeAsync(30_000);
    }

    await expect(donePromise).resolves.toBeUndefined();
    expect(onUpdate).toHaveBeenCalledWith([
      expect.objectContaining({
        type: "tool-call",
        toolName: "edit-design",
        activity: true,
      }),
    ]);
  });

  it("names a deterministic failure without making it recoverable", async () => {
    for (const [errorCode, error] of [
      [
        "provider_config_error",
        "Function tools with reasoning_effort are not supported for gpt-5.6-luna in /v1/chat/completions. To use function tools, use /v1/responses or set reasoning_effort to 'none'.",
      ],
      ["authentication_error", "Missing Authentication header"],
      [
        "provider_transient_rejection",
        "The AI provider temporarily refused this request (HTTP 403 with no reason). Retrying.",
      ],
    ]) {
      const caught = await (async () => {
        try {
          for await (const _ of readSSEStream(
            eventStream([{ type: "error", error, errorCode }]),
            [],
            { value: 0 },
            undefined,
          )) {
            // no-op
          }
        } catch (err) {
          return err;
        }
        return undefined;
      })();

      expect(caught).not.toBeInstanceOf(AgentAutoContinueSignal);
    }
  });

  it("keeps text blocks separate across an auto-continue", async () => {
    const content: any[] = [];
    await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "First block ends here." },
          { type: "auto_continue", reason: "run_timeout" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    ).catch(() => undefined);
    await drain(
      readSSEStream(
        eventStream([{ type: "text", text: "Second block starts here." }]),
        content,
        { value: 0 },
        undefined,
      ),
    ).catch(() => undefined);

    expect(content).toEqual([
      {
        type: "text",
        text: "First block ends here.\n\nSecond block starts here.",
      },
    ]);
  });

  it("turns a single trailing newline into a blank line at auto-continue", async () => {
    const content: any[] = [];
    await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "First line.\n" },
          { type: "auto_continue", reason: "run_timeout" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    ).catch(() => undefined);

    expect(content).toEqual([{ type: "text", text: "First line.\n\n" }]);
  });

  it("carries activity trail on auto-continuation signals", async () => {
    const err = await (async () => {
      try {
        for await (const _ of readSSEStream(
          eventStream([
            {
              type: "activity",
              label: "Preparing create-extension action",
              tool: "create-extension",
            },
            { type: "auto_continue", reason: "run_timeout" },
          ]),
          [],
          { value: 0 },
          undefined,
        )) {
          // no-op
        }
      } catch (caught) {
        return caught;
      }
    })();

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("run_timeout");
    expect((err as AgentAutoContinueSignal).activityTrail).toEqual([
      {
        label: "Preparing create extension action",
        tool: "create-extension",
      },
    ]);
  });
});

describe("SSE event processor error classification", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("routes stream authentication failures to run-error handling", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;

        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    await drain(
      readSSEStream(
        eventStream([{ type: "error", error: "Authentication required" }]),
        [],
        { value: 0 },
        "tab-auth",
      ),
    );

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:run-error",
        detail: {
          message: "Authentication required",
          tabId: "tab-auth",
        },
      }),
    );
    expect(dispatchEvent).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent-chat:missing-api-key" }),
    );
    expect(dispatchEvent).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent-chat:auth-error" }),
    );
  });

  it("routes invalid token stream errors to run-error handling", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;

        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    await drain(
      readSSEStream(
        eventStream([
          {
            type: "error",
            error: "Invalid token",
            errorCode: "authentication_error",
          },
        ]),
        [],
        { value: 0 },
        "tab-invalid-token",
      ),
    );

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent-chat:run-error" }),
    );
    expect(dispatchEvent).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent-chat:auth-error" }),
    );
  });

  it("routes http auth error codes inside streams to run-error handling", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;

        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    await drain(
      readSSEStream(
        eventStream([
          { type: "error", error: "Forbidden", errorCode: "http_403" },
        ]),
        [],
        { value: 0 },
        "tab-http-403",
      ),
    );

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:run-error",
        detail: {
          message:
            "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
          errorCode: "http_403",
          details: "Forbidden",
          tabId: "tab-http-403",
        },
      }),
    );
    expect(dispatchEvent).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent-chat:auth-error" }),
    );
  });

  it("routes recoverable http_403 stream errors to run-error handling", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;

        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    await drain(
      readSSEStream(
        eventStream([
          {
            type: "error",
            error: "Forbidden",
            errorCode: "http_403",
            recoverable: true,
          },
        ]),
        [],
        { value: 0 },
        "tab-http-403",
      ),
    );

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:run-error",
        detail: {
          message:
            "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
          errorCode: "http_403",
          details: "Forbidden",
          recoverable: true,
          tabId: "tab-http-403",
        },
      }),
    );
    expect(dispatchEvent).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent-chat:auth-error" }),
    );
  });

  it("routes missing provider credentials through the run-error card", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "error",
            error: "No LLM provider is connected",
            errorCode: "missing_credentials",
          },
        ]),
        [],
        { value: 0 },
        "tab-missing",
      ),
    );

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:missing-api-key",
        detail: { tabId: "tab-missing" },
      }),
    );
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent-chat:run-error" }),
    );
    expect(results[0]).toEqual({
      content: [],
      status: { type: "incomplete", reason: "error" },
      metadata: {
        custom: {
          runError: {
            message: LLM_MISSING_CREDENTIALS_MESSAGE,
            details: "No LLM provider is connected",
            errorCode: "missing_credentials",
          },
        },
      },
    });
  });

  it("surfaces provider rate limits as terminal run errors", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "error",
            error: "429 status code (no body)",
            errorCode: "provider_rate_limited",
            details: "429 status code (no body)",
          },
        ]),
        [],
        { value: 0 },
        "tab-rate-limit",
      ),
    );

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:run-error",
        detail: {
          message:
            "The model provider is rate-limiting this chat right now. Wait a moment, then retry.",
          details: "429 status code (no body)",
          errorCode: "provider_rate_limited",
          tabId: "tab-rate-limit",
        },
      }),
    );
    expect(results[0]).toEqual({
      content: [
        {
          type: "text",
          text: "Error: The model provider is rate-limiting this chat right now. Wait a moment, then retry.",
        },
      ],
      status: { type: "incomplete", reason: "error" },
      metadata: {
        custom: {
          runError: {
            message:
              "The model provider is rate-limiting this chat right now. Wait a moment, then retry.",
            details: "429 status code (no body)",
            errorCode: "provider_rate_limited",
          },
        },
      },
    });
  });

  it("surfaces a bare-403 transient rejection as a terminal run error, not a credential rejection", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    const rawMessage =
      "The AI provider temporarily refused this request (HTTP 403 with no reason). Retrying.";
    const expectedMessage =
      "The AI provider temporarily refused this request. This usually clears within a minute — retry.";

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "error",
            error: rawMessage,
            errorCode: "provider_transient_rejection",
            details: rawMessage,
          },
        ]),
        [],
        { value: 0 },
        "tab-transient-403",
      ),
    );

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:run-error",
        detail: {
          message: expectedMessage,
          details: rawMessage,
          errorCode: "provider_transient_rejection",
          tabId: "tab-transient-403",
        },
      }),
    );
    expect(results[0]).toEqual({
      content: [{ type: "text", text: `Error: ${expectedMessage}` }],
      status: { type: "incomplete", reason: "error" },
      metadata: {
        custom: {
          runError: {
            message: expectedMessage,
            details: rawMessage,
            errorCode: "provider_transient_rejection",
          },
        },
      },
    });
  });

  it("surfaces bare provider auth failures as terminal run errors", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "error",
            error: "401 status code (no body)",
            details: "401 status code (no body)",
          },
        ]),
        [],
        { value: 0 },
        "tab-provider-auth",
      ),
    );

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:run-error",
        detail: {
          message:
            "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
          details: "401 status code (no body)",
          tabId: "tab-provider-auth",
        },
      }),
    );
    expect(dispatchEvent).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent-chat:auth-error" }),
    );
    expect(results[0]).toEqual({
      content: [
        {
          type: "text",
          text: "Error: The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
        },
      ],
      status: { type: "incomplete", reason: "error" },
      metadata: {
        custom: {
          runError: {
            message:
              "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
            details: "401 status code (no body)",
          },
        },
      },
    });
  });

  it("maps legacy missing_api_key SSE frames to credential run errors", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });

    const results = await drain(
      readSSEStream(
        eventStream([{ type: "missing_api_key" }]),
        [],
        { value: 0 },
        "tab-missing-legacy",
      ),
    );

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:missing-api-key",
        detail: { tabId: "tab-missing-legacy" },
      }),
    );
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent-chat:run-error" }),
    );
    expect(results[0]?.content).toEqual([]);
    expect(results[0]?.status).toEqual({
      type: "incomplete",
      reason: "error",
    });
    expect(results[0]?.metadata?.custom?.runError).toEqual(
      expect.objectContaining({
        errorCode: "missing_credentials",
      }),
    );
  });

  it("errors when a terminal stream leaves tool-scoped activity unresolved", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;

        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "activity",
            label: "Preparing create-document action",
            tool: "create-document",
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-activity",
      ),
    );

    expect(results).toEqual([
      {
        content: [
          expect.objectContaining({
            type: "tool-call",
            toolName: "create-document",
            argsText: "",
            args: {},
            activity: true,
          }),
        ],
        metadata: {
          custom: {
            activityTrail: [
              {
                label: "Preparing create document action",
                tool: "create-document",
              },
            ],
          },
        },
      },
      {
        content: [
          expect.objectContaining({
            type: "tool-call",
            toolName: "create-document",
            argsText: "",
            args: {},
            activity: true,
            outcome: "unknown",
            result: "Stopped before this action started.",
          }),
          {
            type: "text",
            text: "Error: The agent stopped before starting the create document action. No tool result was returned, so the requested changes were not made.",
          },
        ],
        status: {
          type: "incomplete",
          reason: "error",
        },
        metadata: {
          custom: {
            activityTrail: [
              {
                label: "Preparing create document action",
                tool: "create-document",
              },
            ],
            runError: {
              message:
                "The agent stopped before starting the create document action. No tool result was returned, so the requested changes were not made.",
              details: "interrupted_actions: create-document",
              errorCode: "action_not_started",
              recoverable: true,
            },
          },
        },
      },
    ]);
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:activity",
        detail: {
          label: "Starting create document...",
          tool: "create-document",
          tabId: "tab-activity",
        },
      }),
    );
  });

  it("uses a calm writing label for streamed tool-input progress", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;

        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "activity",
            label: "Preparing create-document action",
            tool: "create-document",
            progressBytes: 1536,
          },
          { type: "tool_start", tool: "create-document", input: {} },
          { type: "tool_done", tool: "create-document", result: "ok" },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-activity-progress",
      ),
    );

    expect(results[0]).toEqual({
      content: [
        expect.objectContaining({
          type: "tool-call",
          toolName: "create-document",
          activity: true,
        }),
      ],
      metadata: {
        custom: {
          activityTrail: [
            {
              label: "Preparing create document action",
              tool: "create-document",
            },
          ],
        },
      },
    });
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:activity",
        detail: {
          label: "Writing create document...",
          tool: "create-document",
          tabId: "tab-activity-progress",
        },
      }),
    );
  });

  it("hides zero-byte preparation counts from visible activity", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;

        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    await drain(
      readSSEStream(
        eventStream([
          {
            type: "activity",
            label: "Preparing create-document action",
            tool: "create-document",
            progressBytes: 0,
          },
          { type: "tool_start", tool: "create-document", input: {} },
          { type: "tool_done", tool: "create-document", result: "ok" },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-activity-progress-zero",
      ),
    );

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:activity",
        detail: {
          label: "Preparing create document...",
          tool: "create-document",
          tabId: "tab-activity-progress-zero",
        },
      }),
    );
    const visibleLabels = dispatchEvent.mock.calls
      .map((call) => (call[0] as CustomEvent<{ label?: string }>).detail?.label)
      .filter(Boolean);
    expect(visibleLabels).not.toEqual(
      expect.arrayContaining([expect.stringContaining("0 B")]),
    );
  });

  it("does not warn about a missing final for an action-settled run", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "tool_start", tool: "save", id: "call-1", input: {} },
          { type: "tool_done", tool: "save", id: "call-1", result: "saved" },
          { type: "done", reason: "action_settled" },
        ]),
        [],
        { value: 0 },
        "tab-settled",
      ),
    );
    expect(
      results
        .at(-1)
        ?.content.some(
          (part) =>
            part.type === "text" &&
            part.text.includes("without sending a final"),
        ),
    ).toBe(false);
    expect(results.at(-1)?.metadata?.custom?.runWarning).toBeUndefined();
  });

  it("keeps a failed tool visible even if the terminal claims settlement", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "tool_start", tool: "save", id: "call-1", input: {} },
          {
            type: "tool_done",
            tool: "save",
            id: "call-1",
            result: "failed",
            isError: true,
          },
          { type: "done", reason: "action_settled" },
        ]),
        [],
        { value: 0 },
        "tab-failed-settlement",
      ),
    );
    expect(results.at(-1)?.metadata?.custom?.runWarning).toMatchObject({
      failedTools: ["save"],
    });
  });

  it("turns a terminal activity-only run into a visible final warning", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "activity",
            label: "Contacting model",
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-activity",
      ),
    );

    expect(results.at(-1)).toMatchObject({
      content: [
        {
          type: "text",
          text: "The agent stopped without sending a final message. Ask the agent to continue or retry.",
        },
      ],
      status: { type: "complete", reason: "stop" },
      metadata: {
        custom: {
          activityTrail: [{ label: "Contacting model" }],
          runWarning: {
            errorCode: "final_response_missing",
            recoverable: true,
          },
        },
      },
    });
  });

  it("names the failing action and its error when a turn stops on a tool failure", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "Pulling the revenue numbers." },
          {
            type: "tool_start",
            tool: "provider-api-request",
            id: "call-1",
            input: { provider: "stripe" },
          },
          {
            type: "tool_done",
            tool: "provider-api-request",
            id: "call-1",
            result:
              "Error running provider-api-request: stripe credential not configured.",
            isError: true,
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-failed-tool",
      ),
    );

    const warningText = results
      .at(-1)
      ?.content.find(
        (part): part is { type: "text"; text: string } =>
          part.type === "text" &&
          part.text.includes("without sending a final message"),
      )?.text;
    expect(warningText).toContain("provider api request");
    expect(warningText).toContain("failed");
    expect(warningText).toContain("stripe credential not configured");
    expect(results.at(-1)?.metadata).toMatchObject({
      custom: {
        runWarning: {
          errorCode: "final_response_missing_after_tool",
          failedTools: ["provider-api-request"],
          recoverable: true,
        },
      },
    });
  });

  it("does not let a rendered custom UI hide a tool that failed after it", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "Rendering the widget." },
          {
            type: "tool_start",
            tool: "render-inline-extension",
            id: "call-ui",
            input: {},
          },
          {
            type: "tool_done",
            tool: "render-inline-extension",
            id: "call-ui",
            result: '{"rendered":true}',
            chatUI: { renderer: "core.inline-extension" },
          },
          {
            type: "tool_start",
            tool: "provider-api-request",
            id: "call-2",
            input: {},
          },
          {
            type: "tool_done",
            tool: "provider-api-request",
            id: "call-2",
            result: "Error running provider-api-request: rate limited.",
            isError: true,
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-custom-ui-then-failure",
      ),
    );

    expect(results.at(-1)?.metadata).toMatchObject({
      custom: { runWarning: { failedTools: ["provider-api-request"] } },
    });
  });

  it("keeps a custom UI result terminal when the failure came before it", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "Trying the API, then rendering." },
          {
            type: "tool_start",
            tool: "provider-api-request",
            id: "call-1",
            input: {},
          },
          {
            type: "tool_done",
            tool: "provider-api-request",
            id: "call-1",
            result: "Error running provider-api-request: rate limited.",
            isError: true,
          },
          {
            type: "tool_start",
            tool: "render-inline-extension",
            id: "call-ui",
            input: {},
          },
          {
            type: "tool_done",
            tool: "render-inline-extension",
            id: "call-ui",
            result: '{"rendered":true}',
            chatUI: { renderer: "core.inline-extension" },
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-failure-then-custom-ui",
      ),
    );

    expect(
      (results.at(-1)?.metadata as { custom?: { runWarning?: unknown } })
        ?.custom?.runWarning,
    ).toBeUndefined();
  });

  it("keeps the completed-action note when the trailing tools all succeeded", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "Looking that up." },
          {
            type: "tool_start",
            tool: "resources",
            id: "call-1",
            input: {},
          },
          {
            type: "tool_done",
            tool: "resources",
            id: "call-1",
            result: '{"ok":true}',
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-completed-tool",
      ),
    );

    const warningText = results
      .at(-1)
      ?.content.find(
        (part): part is { type: "text"; text: string } =>
          part.type === "text" && part.text.includes("final message"),
      )?.text;
    expect(warningText).toContain("completed the resources action");
    expect(results.at(-1)?.metadata).toMatchObject({
      custom: {
        runWarning: { errorCode: "final_response_missing_after_tool" },
      },
    });
    expect(
      (
        results.at(-1)?.metadata as {
          custom?: { runWarning?: { failedTools?: string[] } };
        }
      )?.custom?.runWarning?.failedTools,
    ).toBeUndefined();
  });

  it("keeps an intentional user stop neutral instead of adding a final warning", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "activity",
            label: "Contacting model",
          },
          { type: "done", reason: "user" },
        ]),
        [],
        { value: 0 },
        "tab-user-stop",
      ),
    );

    expect(results.at(-1)).toMatchObject({
      status: { type: "complete", reason: "stop" },
      metadata: { custom: { userStopped: true } },
    });
    expect(results.at(-1)?.content).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "text",
          text: expect.stringContaining("without sending a final message"),
        }),
      ]),
    );
  });

  it("treats a repeat guard as a completed stop and preserves the closing answer", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "The deck is complete and measures clean." },
          {
            type: "done",
            reason: "loop_breaker",
            message:
              "Stopped because get-layout-overflows repeated with identical arguments.",
          },
        ]),
        [],
        { value: 0 },
        "tab-loop-breaker",
      ),
    );

    expect(results.at(-1)).toMatchObject({
      content: [
        { type: "text", text: "The deck is complete and measures clean." },
      ],
      status: { type: "complete", reason: "stop" },
      metadata: {
        custom: {
          runWarning: {
            errorCode: "tool_loop_stopped",
            message:
              "Stopped because get-layout-overflows repeated with identical arguments.",
          },
        },
      },
    });
  });

  it("keeps direct SSE and durable replay folds identical across a replayed frame", async () => {
    const events = [
      {
        type: "tool_start",
        seq: 0,
        tool: "get-deck",
        input: { deckId: "deck-1" },
      },
      {
        type: "tool_start",
        seq: 0,
        tool: "get-deck",
        input: { deckId: "deck-1" },
      },
      { type: "done", seq: 1, reason: "user" },
    ];
    const direct = (await drain(
      readSSEStream(
        eventStream(events),
        [],
        { value: 0 },
        "tab-parity",
        undefined,
        "run-parity",
        { seenEventSeqs: new Set<number>() },
      ),
    )) as Array<{
      content?: ContentPart[];
      status?: unknown;
      metadata?: unknown;
    }>;
    const durableContent: ContentPart[] = [];
    await readSSEStreamRaw(
      eventStream(events),
      durableContent,
      { value: 0 },
      "tab-parity",
      () => {},
      undefined,
      { runId: "run-parity", seenEventSeqs: new Set<number>() },
    );

    expect(direct.at(-1)).toMatchObject({
      status: { type: "complete", reason: "stop" },
      metadata: { custom: { userStopped: true } },
    });
    expect(direct.at(-1)?.content).toEqual(durableContent);
    expect(durableContent).toHaveLength(1);
    expect(durableContent[0]).toMatchObject({
      type: "tool-call",
      toolName: "get-deck",
      result: "",
    });
    expect(durableContent[0]).not.toHaveProperty("outcome");
  });

  it("fills the pending tool activity card when tool_start arrives", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "activity",
            label: "Preparing generate-design action",
            tool: "generate-design",
          },
          {
            type: "tool_start",
            tool: "generate-design",
            input: { designId: "design-1" },
          },
          {
            type: "tool_done",
            tool: "generate-design",
            result: '{"saved":true}',
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-tool-activity",
      ),
    );

    expect(results[0].content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "generate-design",
        argsText: "",
        args: {},
        activity: true,
      }),
    ]);
    expect(results[1].content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "generate-design",
        argsText: '{"designId":"design-1"}',
        args: { designId: "design-1" },
      }),
    ]);
    expect(results[2].content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "generate-design",
        result: '{"saved":true}',
      }),
    ]);
  });

  it("keeps the projected chat UI result on the completed tool message", async () => {
    const rawResult = JSON.stringify({
      sent: true,
      providerResponse: "internal",
    });
    const chatUIResult = {
      messageId: "message-1",
      recipient: "ana@example.test",
    };
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            id: "send-1",
            tool: "send-email",
            input: { to: "ana@example.test" },
          },
          {
            type: "tool_done",
            id: "send-1",
            tool: "send-email",
            result: rawResult,
            chatUI: { renderer: "mail.email-sent" },
            chatUIResult,
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-chat-ui-result",
      ),
    );

    expect(results.at(-1)?.content).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "send-1",
        result: rawResult,
        chatUI: { renderer: "mail.email-sent" },
        chatUIResult,
      }),
    );
  });

  it("preserves an activity call id across repeated progress and tool completion", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "activity",
            label: "Preparing generate-design action",
            tool: "generate-design",
            id: "activity-call-1",
            progressBytes: 0,
          },
          {
            type: "activity",
            label: "Preparing generate-design action",
            tool: "generate-design",
            id: "activity-call-1",
            progressBytes: 128,
          },
          {
            type: "tool_start",
            tool: "generate-design",
            id: "activity-call-1",
            input: { designId: "design-1" },
          },
          {
            type: "tool_done",
            tool: "generate-design",
            id: "activity-call-1",
            result: '{"saved":true}',
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-tool-activity-id",
      ),
    );

    expect(results[0].content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "activity-call-1",
        toolName: "generate-design",
        activity: true,
      }),
    ]);
    expect(
      results[1].content.filter((part) => part.type === "tool-call"),
    ).toHaveLength(1);
    expect(
      results.at(-1)?.content.filter((part) => part.type === "tool-call"),
    ).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "activity-call-1",
        toolName: "generate-design",
        result: '{"saved":true}',
      }),
    ]);
  });

  it("upgrades one id-less activity placeholder when a later progress event gains an id", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "activity",
            label: "Preparing generate-design action",
            tool: "generate-design",
            progressBytes: 0,
          },
          {
            type: "activity",
            label: "Preparing generate-design action",
            tool: "generate-design",
            id: "activity-call-1",
            progressBytes: 128,
          },
          {
            type: "tool_start",
            tool: "generate-design",
            id: "activity-call-1",
            input: { designId: "design-1" },
          },
          {
            type: "tool_done",
            tool: "generate-design",
            id: "activity-call-1",
            result: '{"saved":true}',
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-tool-activity-id-convergence",
      ),
    );

    expect(
      results[1].content.filter((part) => part.type === "tool-call"),
    ).toEqual([
      expect.objectContaining({
        toolCallId: "activity-call-1",
        activity: true,
      }),
    ]);
    expect(
      results.at(-1)?.content.filter((part) => part.type === "tool-call"),
    ).toEqual([
      expect.objectContaining({
        toolCallId: "activity-call-1",
        result: '{"saved":true}',
      }),
    ]);
  });

  it("keeps parallel same-name activity calls separate by id", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "activity",
            label: "Preparing generate-design action",
            tool: "generate-design",
            id: "activity-call-1",
          },
          {
            type: "activity",
            label: "Preparing generate-design action",
            tool: "generate-design",
            id: "activity-call-2",
          },
          {
            type: "tool_start",
            tool: "generate-design",
            id: "activity-call-1",
            input: { designId: "design-1" },
          },
          {
            type: "tool_start",
            tool: "generate-design",
            id: "activity-call-2",
            input: { designId: "design-2" },
          },
          {
            type: "tool_done",
            tool: "generate-design",
            id: "activity-call-1",
            result: '{"saved":"design-1"}',
          },
          {
            type: "tool_done",
            tool: "generate-design",
            id: "activity-call-2",
            result: '{"saved":"design-2"}',
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-parallel-tool-activity-ids",
      ),
    );

    expect(
      results[1].content
        .filter((part) => part.type === "tool-call")
        .map((part) => part.toolCallId),
    ).toEqual(["activity-call-1", "activity-call-2"]);
    expect(
      results
        .at(-1)
        ?.content.filter((part) => part.type === "tool-call")
        .map((part) => ({ id: part.toolCallId, result: part.result })),
    ).toEqual([
      { id: "activity-call-1", result: '{"saved":"design-1"}' },
      { id: "activity-call-2", result: '{"saved":"design-2"}' },
    ]);
  });

  it("adopts parallel same-name activity placeholders in order for id-less starts", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "activity",
            label: "Preparing generate-design action",
            tool: "generate-design",
            id: "activity-call-1",
          },
          {
            type: "activity",
            label: "Preparing generate-design action",
            tool: "generate-design",
            id: "activity-call-2",
          },
          {
            type: "tool_start",
            tool: "generate-design",
            input: { designId: "design-1" },
          },
          {
            type: "tool_start",
            tool: "generate-design",
            input: { designId: "design-2" },
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-parallel-id-less-starts",
      ),
    );

    expect(
      results[3].content
        .filter((part) => part.type === "tool-call")
        .map((part) => ({ id: part.toolCallId, args: part.args })),
    ).toEqual([
      { id: "activity-call-1", args: { designId: "design-1" } },
      { id: "activity-call-2", args: { designId: "design-2" } },
    ]);
  });

  it("shows a later same-tool activity when it has a new stable id", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "activity",
            label: "Preparing generate-design action",
            tool: "generate-design",
            id: "activity-call-1",
          },
          {
            type: "tool_start",
            tool: "generate-design",
            id: "activity-call-1",
            input: { designId: "design-1" },
          },
          {
            type: "tool_done",
            tool: "generate-design",
            id: "activity-call-1",
            result: '{"saved":"design-1"}',
          },
          {
            type: "activity",
            label: "Preparing generate-design action",
            tool: "generate-design",
            id: "activity-call-2",
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-sequential-tool-activity-ids",
      ),
    );

    expect(
      results[3].content
        .filter((part) => part.type === "tool-call")
        .map((part) => ({
          id: part.toolCallId,
          result: part.result,
          activity: part.activity,
        })),
    ).toEqual([
      {
        id: "activity-call-1",
        result: '{"saved":"design-1"}',
        activity: undefined,
      },
      { id: "activity-call-2", result: undefined, activity: true },
    ]);
  });

  it("coalesces adjacent duplicate completed tool calls", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "update-dashboard",
            id: "call-1",
            input: { dashboardId: "dash-1" },
          },
          {
            type: "tool_done",
            tool: "update-dashboard",
            id: "call-1",
            result: '{"saved":true}',
          },
          {
            type: "tool_start",
            tool: "update-dashboard",
            id: "call-2",
            input: { dashboardId: "dash-1" },
          },
          {
            type: "tool_done",
            tool: "update-dashboard",
            id: "call-2",
            result: '{"saved":true}',
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-tool-repeat",
      ),
    );

    const finalContent = results.at(-1)?.content ?? [];
    const toolCalls = finalContent.filter(
      (part): part is Extract<ContentPart, { type: "tool-call" }> =>
        part.type === "tool-call",
    );
    expect(toolCalls).toHaveLength(1);
    expect(toolCalls[0]).toEqual(
      expect.objectContaining({
        toolName: "update-dashboard",
        result: '{"saved":true}',
        repeatCount: 2,
      }),
    );
  });

  it("ignores replayed completed tool events with the same server id", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "delete-file",
            id: "call-1",
            input: { fileId: "screen-1" },
          },
          {
            type: "tool_done",
            tool: "delete-file",
            id: "call-1",
            result: '{"deleted":true}',
          },
          { type: "text", text: "Continuing with the selected screen." },
          {
            type: "tool_start",
            tool: "delete-file",
            id: "call-1",
            input: { fileId: "screen-1" },
          },
          {
            type: "tool_done",
            tool: "delete-file",
            id: "call-1",
            result: '{"deleted":true}',
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-tool-replay",
      ),
    );

    const finalContent = results.at(-1)?.content ?? [];
    const toolCalls = finalContent.filter(
      (part): part is Extract<ContentPart, { type: "tool-call" }> =>
        part.type === "tool-call",
    );
    expect(toolCalls).toHaveLength(1);
    expect(toolCalls[0]).toEqual(
      expect.objectContaining({
        toolCallId: "call-1",
        toolName: "delete-file",
        result: '{"deleted":true}',
      }),
    );
  });

  it("adds a visible warning when a run completes after tools but sends no final text", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "show-design-questions",
            input: { designId: "design-1" },
          },
          {
            type: "tool_done",
            tool: "show-design-questions",
            result: '{"designId":"design-1","count":5}',
            completedSideEffect: true,
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-tool-only",
        undefined,
        "run-tool-only",
      ),
    );

    const last = results.at(-1) as any;
    expect(last).toMatchObject({
      status: { type: "complete", reason: "stop" },
      metadata: {
        custom: {
          runId: "run-tool-only",
          runWarning: {
            errorCode: "final_response_missing_after_tool",
            recoverable: true,
          },
        },
      },
    });
    expect(last.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "show-design-questions",
        result: '{"designId":"design-1","count":5}',
        completedSideEffect: true,
      }),
      {
        type: "text",
        text: "The agent completed the show design questions action, but stopped before sending a final message. Review the completed tool card above or ask the agent to continue.",
      },
    ]);
  });

  it("adds a visible warning when a run stops after a tool even if it sent text before the tool", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "text",
            text: "I'll generate the full app now.",
          },
          {
            type: "tool_start",
            tool: "generate-design",
            input: { designId: "design-1" },
          },
          {
            type: "tool_done",
            tool: "generate-design",
            result: '{"saved":true}',
            completedSideEffect: true,
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-text-before-tool",
        undefined,
        "run-text-before-tool",
      ),
    );

    const last = results.at(-1) as any;
    expect(last).toMatchObject({
      status: { type: "complete", reason: "stop" },
      metadata: {
        custom: {
          runId: "run-text-before-tool",
          runWarning: {
            errorCode: "final_response_missing_after_tool",
            recoverable: true,
          },
        },
      },
    });
    expect(last.content).toEqual([
      {
        type: "text",
        text: "I'll generate the full app now.",
      },
      expect.objectContaining({
        type: "tool-call",
        toolName: "generate-design",
        result: '{"saved":true}',
        completedSideEffect: true,
      }),
      {
        type: "text",
        text: "The agent completed the generate design action, but stopped before sending a final message. Review the completed tool card above or ask the agent to continue.",
      },
    ]);
  });

  it("adds a visible warning when a tool returns after the final assistant text", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "generate-design",
            input: { designId: "design-1" },
          },
          {
            type: "text",
            text: "I'm generating the full app now.",
          },
          {
            type: "tool_done",
            tool: "generate-design",
            result: '{"saved":true}',
            completedSideEffect: true,
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-tool-result-after-text",
        undefined,
        "run-tool-result-after-text",
      ),
    );

    const last = results.at(-1) as any;
    expect(last).toMatchObject({
      status: { type: "complete", reason: "stop" },
      metadata: {
        custom: {
          runId: "run-tool-result-after-text",
          runWarning: {
            errorCode: "final_response_missing_after_tool",
            recoverable: true,
          },
        },
      },
    });
    expect(last.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "generate-design",
        result: '{"saved":true}',
        completedSideEffect: true,
      }),
      {
        type: "text",
        text: "I'm generating the full app now.",
      },
      {
        type: "text",
        text: "The agent completed the generate design action, but stopped before sending a final message. Review the completed tool card above or ask the agent to continue.",
      },
    ]);
  });

  it("treats a completed custom UI as the final response", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "render-todo-list-inline",
            input: {},
            chatUI: { renderer: "todo-demo.todo-list-inline" },
          },
          {
            type: "tool_done",
            tool: "render-todo-list-inline",
            result: '{"ok":true}',
            chatUI: { renderer: "todo-demo.todo-list-inline" },
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-custom-ui",
        undefined,
        "run-custom-ui",
      ),
    );

    const last = results.at(-1) as any;
    expect(last).toMatchObject({
      content: [
        expect.objectContaining({
          type: "tool-call",
          toolName: "render-todo-list-inline",
          chatUI: { renderer: "todo-demo.todo-list-inline" },
        }),
      ],
    });
    expect(last.metadata?.custom?.runWarning).toBeUndefined();
  });

  it("treats a connect-required result as final after an earlier assistant reply", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "I need access to Builder.io to continue." },
          {
            type: "tool_start",
            tool: "create-workspace-app",
            id: "call-connect",
            input: {},
          },
          {
            type: "tool_done",
            tool: "create-workspace-app",
            id: "call-connect",
            result: JSON.stringify({
              connectRequired: {
                provider: "builder",
                providerLabel: "Builder.io",
                reason: "Builder.io is not connected for this workspace.",
                message:
                  "Builder.io is not connected for this workspace. Use Builder.io to continue: choose the button shown here, or set up Builder.io in Settings.",
              },
            }),
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-connect-required",
      ),
    );

    const final = results.at(-1) as any;
    expect(final.metadata?.custom?.runWarning).toBeUndefined();
    expect(final.content).toEqual([
      { type: "text", text: "I need access to Builder.io to continue." },
      expect.objectContaining({
        type: "tool-call",
        toolName: "create-workspace-app",
        result: expect.stringContaining('"connectRequired"'),
      }),
    ]);
    expect(
      final.content.some(
        (part: { type: string; text?: string }) =>
          part.type === "text" && part.text?.includes("final message"),
      ),
    ).toBe(false);
  });

  it("does not add a missing-final warning when text arrives after the last completed tool", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "generate-design",
            input: { designId: "design-1" },
          },
          {
            type: "tool_done",
            tool: "generate-design",
            result: '{"saved":true}',
            completedSideEffect: true,
          },
          {
            type: "text",
            text: "Done — the app is ready.",
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-text-after-tool",
        undefined,
        "run-text-after-tool",
      ),
    );

    const last = results.at(-1) as any;
    expect(last.metadata?.custom?.runWarning).toBeUndefined();
    expect(last.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "generate-design",
        result: '{"saved":true}',
        completedSideEffect: true,
      }),
      {
        type: "text",
        text: "Done — the app is ready.",
      },
    ]);
  });

  it("errors when a terminal stream leaves a started tool unresolved", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;

        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "present-design-variants",
            input: { designId: "design-1" },
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-unfinished-tool",
      ),
    );

    expect(results.at(-1)).toEqual({
      content: [
        expect.objectContaining({
          type: "tool-call",
          toolName: "present-design-variants",
          result: "Interrupted before this tool returned a result.",
        }),
        {
          type: "text",
          text: "Error: The agent stopped before the present design variants action returned a result. The requested changes may not have been made.",
        },
      ],
      status: {
        type: "incomplete",
        reason: "error",
      },
      metadata: {
        custom: {
          activityTrail: [
            {
              label: "Running present design variants",
              tool: "present-design-variants",
            },
          ],
          runError: {
            message:
              "The agent stopped before the present design variants action returned a result. The requested changes may not have been made.",
            details: "interrupted_actions: present-design-variants",
            errorCode: "action_not_started",
            recoverable: true,
          },
        },
      },
    });
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:run-error",
        detail: expect.objectContaining({
          errorCode: "action_not_started",
          tabId: "tab-unfinished-tool",
        }),
      }),
    );
  });

  it("clears visible activity when the server clears a corrective draft", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;

        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "Rejected draft" },
          {
            type: "activity",
            label: "Preparing data-source-status action",
            tool: "data-source-status",
          },
          { type: "clear" },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-clear",
      ),
    );

    expect(results).toContainEqual({ content: [] });
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:activity-clear",
        detail: { tabId: "tab-clear" },
      }),
    );
  });

  it("keeps completed tool calls when clearing rejected draft text", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "tool_start", tool: "query", input: { sql: "select 1" } },
          { type: "tool_done", tool: "query", result: "1" },
          { type: "text", text: "Rejected draft" },
          { type: "clear" },
          { type: "text", text: "Corrected answer" },
          { type: "done" },
        ]),
        [],
        { value: 0 },
      ),
    );

    expect(results).toContainEqual({
      content: [
        expect.objectContaining({
          type: "tool-call",
          toolName: "query",
          result: "1",
        }),
      ],
    });
    expect(results.at(-1)).toEqual({
      content: [
        expect.objectContaining({
          type: "tool-call",
          toolName: "query",
          result: "1",
        }),
        { type: "text", text: "Corrected answer" },
      ],
    });
  });

  it("keeps narration from earlier steps when a later draft is cleared", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "Step 1: reading the schema." },
          { type: "tool_start", tool: "query", input: { sql: "select 1" } },
          { type: "tool_done", tool: "query", result: "1" },
          { type: "text", text: "Step 2: rejected draft." },
          { type: "clear" },
          { type: "text", text: "Step 2: corrected answer." },
          { type: "done" },
        ]),
        [],
        { value: 0 },
      ),
    );

    expect(results.at(-1)).toEqual({
      content: [
        { type: "text", text: "Step 1: reading the schema." },
        expect.objectContaining({
          type: "tool-call",
          toolName: "query",
          result: "1",
        }),
        { type: "text", text: "Step 2: corrected answer." },
      ],
    });
  });

  it("keeps model order when parallel same-name calls start and finish in reverse", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "tool_input_start", tool: "query", id: "first" },
          { type: "tool_input_start", tool: "query", id: "second" },
          { type: "text", text: "Narration." },
          {
            type: "tool_start",
            tool: "query",
            id: "second",
            input: { sql: "select 2" },
          },
          {
            type: "tool_start",
            tool: "query",
            id: "first",
            input: { sql: "select 1" },
          },
          { type: "tool_done", tool: "query", id: "second", result: "2" },
          { type: "tool_done", tool: "query", id: "first", result: "1" },
          { type: "text", text: "Discard." },
          { type: "clear" },
          { type: "text", text: "Complete." },
          { type: "done" },
        ]),
        [],
        { value: 0 },
      ),
    );
    expect(results.at(-1)).toEqual({
      content: [
        { type: "text", text: "Narration." },
        expect.objectContaining({ toolCallId: "first", result: "1" }),
        expect.objectContaining({ toolCallId: "second", result: "2" }),
        { type: "text", text: "Complete." },
      ],
    });
  });

  it.each([false, true])(
    "keeps interleaved reasoning and narration in live and restored tool order (allText=%s)",
    async (allText) => {
      const events: RunEvent["event"][] = [
        { type: "tool_input_start", tool: "query", id: "first" },
        { type: "thinking", text: "Checking." },
        { type: "text", text: "Narration." },
        { type: "tool_input_start", tool: "query", id: "second" },
        { type: "thinking", text: "Comparing." },
        { type: "text", text: "More context." },
        {
          type: "tool_start",
          tool: "query",
          id: "first",
          input: { sql: "select 1" },
        },
        {
          type: "tool_start",
          tool: "query",
          id: "second",
          input: { sql: "select 2" },
        },
        { type: "tool_done", tool: "query", id: "second", result: "2" },
        { type: "tool_done", tool: "query", id: "first", result: "1" },
        { type: "thinking", text: "Unfinished." },
        { type: "text", text: "Discard." },
        { type: "clear", allText },
        { type: "text", text: "Complete." },
      ];
      const live = await drain(
        readSSEStream(eventStream([...events, { type: "done" }]), [], {
          value: 0,
        }),
      );
      const restored = buildAssistantMessage(
        events.map((event, seq) => ({ event, seq })),
        "run-order",
      );
      const expected = [
        ...(allText
          ? []
          : [
              { type: "reasoning", text: "Checking." },
              { type: "text", text: "Narration." },
              { type: "reasoning", text: "Comparing." },
              { type: "text", text: "More context." },
            ]),
        expect.objectContaining({
          type: "tool-call",
          toolCallId: "first",
          result: "1",
        }),
        expect.objectContaining({
          type: "tool-call",
          toolCallId: "second",
          result: "2",
        }),
        { type: "text", text: "Complete." },
      ];
      expect(live.at(-1)).toEqual({ content: expected });
      expect(restored?.content).toEqual(expected);
    },
  );

  it("keeps streamed narration before a completed tool across a normal clear", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "tool_input_start", tool: "query", id: "query-1" },
          { type: "text", text: "Narration." },
          {
            type: "tool_start",
            tool: "query",
            id: "query-1",
            input: { sql: "select 1" },
          },
          { type: "tool_done", tool: "query", id: "query-1", result: "1" },
          { type: "clear" },
          { type: "text", text: "Complete." },
          { type: "done" },
        ]),
        [],
        { value: 0 },
      ),
    );
    expect(results.at(-1)).toEqual({
      content: [
        { type: "text", text: "Narration." },
        expect.objectContaining({
          type: "tool-call",
          toolName: "query",
          result: "1",
        }),
        { type: "text", text: "Complete." },
      ],
    });
  });

  it("clears narration across completed tools when explicitly requested", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "Earlier step." },
          { type: "tool_start", tool: "query", input: { sql: "select 1" } },
          { type: "tool_done", tool: "query", result: "1" },
          { type: "text", text: "Rejected draft." },
          { type: "clear", allText: true },
          { type: "text", text: "Replacement answer." },
          { type: "done" },
        ]),
        [],
        { value: 0 },
      ),
    );

    expect(results.at(-1)).toEqual({
      content: [
        expect.objectContaining({
          type: "tool-call",
          toolName: "query",
          result: "1",
        }),
        { type: "text", text: "Replacement answer." },
      ],
    });
  });

  it("keeps materialized pending tool calls across clear events", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "tool_start", tool: "query", input: { sql: "select 1" } },
          { type: "clear" },
          { type: "text", text: "Retrying" },
          { type: "done" },
        ]),
        [],
        { value: 0 },
      ),
    );

    const clearSnapshot = results.find(
      (result) =>
        Array.isArray(result.content) &&
        result.content.some(
          (part) =>
            part?.type === "tool-call" &&
            part.toolName === "query" &&
            !("result" in part),
        ) &&
        !result.content.some((part) => part?.type === "text"),
    );
    expect(clearSnapshot?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "query",
        args: { sql: "select 1" },
      }),
    ]);
  });

  it("still clears ephemeral activity placeholders on clear events", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "activity",
            label: "Preparing query",
            tool: "query",
          },
          { type: "clear" },
          { type: "text", text: "Retrying" },
          { type: "done" },
        ]),
        [],
        { value: 0 },
      ),
    );

    expect(results.at(-1)).toEqual({
      content: [{ type: "text", text: "Retrying" }],
    });
  });

  it("dispatches visible activity for tool starts", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;

        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "create-document",
            input: { title: "Plan" },
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-tool-start",
      ),
    );

    expect(results[0]).toEqual({
      content: [
        expect.objectContaining({
          type: "tool-call",
          toolName: "create-document",
        }),
      ],
      metadata: {
        custom: {
          activityTrail: [
            {
              label: "Running create document",
              tool: "create-document",
            },
          ],
        },
      },
    });
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:activity",
        detail: {
          label: "Running create document",
          tool: "create-document",
          tabId: "tab-tool-start",
        },
      }),
    );
  });

  it("surfaces bare 'builder_gateway_error' instead of looping auto-continuation", async () => {
    const iter = readSSEStream(
      eventStream([
        {
          type: "error",
          error: "Gateway error (no detail)",
          errorCode: "builder_gateway_error",
        },
      ]),
      [],
      { value: 0 },
      "tab-gateway",
    )[Symbol.asyncIterator]();

    const first = await iter.next();
    expect(first.done).toBe(false);
    expect(first.value?.status).toEqual({
      type: "incomplete",
      reason: "error",
    });
    const second = await iter.next();
    expect(second.done).toBe(true);
  });

  it("settles pending tool calls when a terminal stream error arrives", async () => {
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "save-analysis",
            input: { id: "plane-analysis" },
          },
          {
            type: "error",
            error: "Gateway error",
            errorCode: "builder_gateway_error",
          },
        ]),
        [],
        { value: 0 },
        "tab-terminal-error",
      ),
    );

    const last = results.at(-1) as any;
    const tool = last.content.find(
      (part: any) =>
        part.type === "tool-call" && part.toolName === "save-analysis",
    );
    expect(tool?.result).toBe(
      "Interrupted before this tool returned a result.",
    );
    expect(last.status).toEqual({ type: "incomplete", reason: "error" });
  });

  it("surfaces daily gateway caps instead of looping auto-continuation", async () => {
    const iter = readSSEStream(
      eventStream([
        {
          type: "error",
          error:
            "Daily gateway request cap reached (cap: 5000). Please try again tomorrow.",
          errorCode: "rate_limit_exceeded",
        },
      ]),
      [],
      { value: 0 },
      "tab-gateway-cap",
    )[Symbol.asyncIterator]();

    const first = await iter.next();
    expect(first.done).toBe(false);
    expect(first.value?.status).toEqual({
      type: "incomplete",
      reason: "error",
    });
    const second = await iter.next();
    expect(second.done).toBe(true);
  });

  it("auto-continues Builder gateway network errors", async () => {
    const err = await readSSEStream(
      eventStream([
        {
          type: "error",
          error: "Builder gateway network error: socket hang up",
          errorCode: "builder_gateway_network_error",
        },
      ]),
      [],
      { value: 0 },
      "tab-gateway-network",
    )
      [Symbol.asyncIterator]()
      .next()
      .then(
        () => undefined,
        (caught) => caught,
      );

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("stream_ended");
    expect((err as AgentAutoContinueSignal).errorInfo).toMatchObject({
      errorCode: "builder_gateway_network_error",
      message: "Builder gateway network error: socket hang up",
      recoverable: true,
    });
  });

  it("auto-continues provider network errors", async () => {
    const message =
      "Failed after 2 attempts. Last error: Cannot connect to API: " +
      "ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR tlsv1 alert internal error";
    const err = await readSSEStream(
      eventStream([
        {
          type: "error",
          error: message,
          errorCode: "provider_network_error",
        },
      ]),
      [],
      { value: 0 },
      "tab-provider-network",
    )
      [Symbol.asyncIterator]()
      .next()
      .then(
        () => undefined,
        (caught) => caught,
      );

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("stream_ended");
    expect((err as AgentAutoContinueSignal).errorInfo).toMatchObject({
      errorCode: "provider_network_error",
      message:
        "The model provider could not be reached. Check your connection and retry.",
      details: message,
      recoverable: true,
    });
  });

  it("auto-continues the Builder gateway internal-error envelope", async () => {
    const message =
      "Sorry, we ran into an issue processing your request. " +
      "ERROR ID: bebaeb5da13441539790834b63ff955a";
    const err = await readSSEStream(
      eventStream([
        {
          type: "error",
          error: message,
          errorCode: "builder_gateway_internal_error",
        },
      ]),
      [],
      { value: 0 },
      "tab-gateway-internal",
    )
      [Symbol.asyncIterator]()
      .next()
      .then(
        () => undefined,
        (caught) => caught,
      );

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).errorInfo).toMatchObject({
      errorCode: "builder_gateway_internal_error",
      recoverable: true,
    });
    expect((err as AgentAutoContinueSignal).errorInfo?.details).toContain(
      "bebaeb5da13441539790834b63ff955a",
    );
    expect((err as AgentAutoContinueSignal).errorInfo?.message).not.toContain(
      "ERROR ID",
    );
  });

  it("surfaces run_budget_exhausted as a loud terminal error without auto-continuing", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    const giveUpMessage =
      "I ran out of time before finishing this step. " +
      "I stopped rather than leave things half-done — nothing was partially saved by me here. " +
      "Please retry, ideally as a single bulk action.";

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "error",
            error: giveUpMessage,
            errorCode: "run_budget_exhausted",
            recoverable: true,
          },
        ]),
        [],
        { value: 0 },
        "tab-budget",
      ),
    );

    const terminal = results.at(-1) as
      | {
          status?: { type: string; reason: string };
          metadata?: { custom?: { runError?: { recoverable?: boolean } } };
        }
      | undefined;
    expect(terminal?.status).toEqual({ type: "incomplete", reason: "error" });
    expect(terminal?.metadata?.custom?.runError?.recoverable).toBe(true);

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:run-error",
        detail: expect.objectContaining({
          message: giveUpMessage,
          errorCode: "run_budget_exhausted",
          recoverable: true,
        }),
      }),
    );
  });

  it.each([
    ["run_record_missing", "The agent run record is no longer available."],
    [
      "unknown_run_status",
      "The agent run ended in a state this app does not recognize.",
    ],
  ])(
    "does not auto-continue %s, whose outcome is unknown",
    async (errorCode, message) => {
      const dispatchEvent = vi.fn();
      vi.stubGlobal("window", { dispatchEvent });
      vi.stubGlobal(
        "CustomEvent",
        class CustomEvent {
          type: string;
          detail: unknown;
          constructor(type: string, init?: { detail?: unknown }) {
            this.type = type;
            this.detail = init?.detail;
          }
        },
      );

      const results = await drain(
        readSSEStream(
          eventStream([
            { type: "error", error: message, errorCode, recoverable: true },
          ]),
          [],
          { value: 0 },
          `tab-${errorCode}`,
        ),
      );

      const terminal = results.at(-1) as
        | {
            status?: { type: string; reason: string };
            metadata?: { custom?: { runError?: { recoverable?: boolean } } };
          }
        | undefined;
      expect(terminal?.status).toEqual({ type: "incomplete", reason: "error" });
      expect(terminal?.metadata?.custom?.runError?.recoverable).toBe(true);
      expect(dispatchEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "agent-chat:run-error",
          detail: expect.objectContaining({ errorCode, recoverable: true }),
        }),
      );
    },
  );

  it("does not auto-continue a deliberate abort reported as a recoverable aborted_* error", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "error",
            error: "The agent run was stopped before it finished.",
            errorCode: "aborted_slack_cancel",
            recoverable: true,
          },
        ]),
        [],
        { value: 0 },
        "tab-abort",
      ),
    );

    const terminal = results.at(-1) as
      | {
          status?: { type: string; reason: string };
          metadata?: { custom?: { runError?: { recoverable?: boolean } } };
        }
      | undefined;
    expect(terminal?.status).toEqual({ type: "incomplete", reason: "error" });
    expect(terminal?.metadata?.custom?.runError?.recoverable).toBe(true);
  });

  it("does not auto-continue a terminal stop message without an abort code", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "error",
            error: "The agent stopped before finishing.",
            recoverable: true,
          },
        ]),
        [],
        { value: 0 },
        "tab-stop-message",
      ),
    );

    const terminal = results.at(-1) as
      | {
          status?: { type: string; reason: string };
          metadata?: { custom?: { runError?: { recoverable?: boolean } } };
        }
      | undefined;
    expect(terminal?.status).toEqual({ type: "incomplete", reason: "error" });
    expect(terminal?.metadata?.custom?.runError?.recoverable).toBe(true);
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:run-error",
        detail: expect.objectContaining({
          message: "The agent stopped before finishing.",
          recoverable: true,
        }),
      }),
    );
  });

  it.each([
    "http_429",
    "http_529",
    "rate_limited",
    "too_many_concurrent_requests",
  ])("does not auto-continue a %s error", async (errorCode) => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "error",
            error: "Rate limited",
            errorCode,
            recoverable: true,
          },
        ]),
        [],
        { value: 0 },
        "tab-rate-limit-code",
      ),
    );

    const terminal = results.at(-1) as
      | {
          status?: { type: string; reason: string };
          metadata?: { custom?: { runError?: { recoverable?: boolean } } };
        }
      | undefined;
    expect(terminal?.status).toEqual({
      type: "incomplete",
      reason: "error",
    });
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:run-error",
        detail: expect.objectContaining({ errorCode }),
      }),
    );
  });

  it("does not auto-continue provider credential rejection", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "error",
            error:
              "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
            recoverable: true,
          },
        ]),
        [],
        { value: 0 },
        "tab-provider-credential",
      ),
    );

    const terminal = results.at(-1) as
      | {
          status?: { type: string; reason: string };
          metadata?: { custom?: { runError?: { recoverable?: boolean } } };
        }
      | undefined;
    expect(terminal?.status).toEqual({ type: "incomplete", reason: "error" });
    expect(terminal?.metadata?.custom?.runError?.recoverable).toBe(true);
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:run-error",
        detail: expect.objectContaining({
          message:
            "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
          recoverable: true,
        }),
      }),
    );
  });

  it("does not auto-continue a breaker stop that preserved its underlying transient code", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "error",
            error:
              "Sorry, we ran into an issue processing your request. ERROR ID: 0f3c9ab21d7e\n\nThis failed 2 times in a row without making any progress, so I stopped instead of retrying again.",
            errorCode: "builder_gateway_internal_error",
            recoverable: false,
          },
        ]),
        [],
        { value: 0 },
        "tab-no-progress-breaker",
      ),
    );

    const terminal = results.at(-1) as
      | {
          status?: { type: string; reason: string };
          metadata?: { custom?: { runError?: { errorCode?: string } } };
        }
      | undefined;
    expect(terminal?.status).toEqual({ type: "incomplete", reason: "error" });
    expect(terminal?.metadata?.custom?.runError?.errorCode).toBe(
      "builder_gateway_internal_error",
    );
  });

  it("does not auto-continue a repeat-guard stop whose message names a tool that matches the transient message sniff", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );

    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "error",
            error:
              "Stopped because `list-workspace-connections` was called 8 times with identical arguments without making progress.",
            errorCode: "repeated_tool_call",
            recoverable: false,
          },
        ]),
        [],
        { value: 0 },
        "tab-repeat-guard",
      ),
    );

    const terminal = results.at(-1) as
      | {
          status?: { type: string; reason: string };
          metadata?: { custom?: { runError?: { errorCode?: string } } };
        }
      | undefined;
    expect(terminal?.status).toEqual({ type: "incomplete", reason: "error" });
    expect(terminal?.metadata?.custom?.runError?.errorCode).toBe(
      "repeated_tool_call",
    );
  });
});

describe("SSE event processor tool id matching", () => {
  it("assigns tool_done result to the correct call when two same-name calls run in parallel and events carry ids", async () => {
    const content: any[] = [];
    const results = await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "search",
            id: "call-1",
            input: { q: "dogs" },
          },
          {
            type: "tool_start",
            tool: "search",
            id: "call-2",
            input: { q: "cats" },
          },
          {
            type: "tool_done",
            tool: "search",
            id: "call-2",
            result: "cats found",
          },
          {
            type: "tool_done",
            tool: "search",
            id: "call-1",
            result: "dogs found",
          },
          { type: "done" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    );

    const lastResult = results[results.length - 1];
    const parts = lastResult?.content ?? [];
    const call1 = parts.find(
      (p: any) => p.type === "tool-call" && p.toolCallId === "call-1",
    );
    const call2 = parts.find(
      (p: any) => p.type === "tool-call" && p.toolCallId === "call-2",
    );
    expect(call1?.result).toBe("dogs found");
    expect(call2?.result).toBe("cats found");
  });

  it("falls back to name matching when events lack an id", async () => {
    const content: any[] = [];
    const results = await drain(
      readSSEStream(
        eventStream([
          { type: "tool_start", tool: "lookup", input: { key: "a" } },
          { type: "tool_done", tool: "lookup", result: "value-a" },
          { type: "done" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    );

    const lastResult = results[results.length - 1];
    const part = lastResult?.content?.find(
      (p: any) => p.type === "tool-call" && p.toolName === "lookup",
    );
    expect(part?.result).toBe("value-a");
  });

  it("stores the server-assigned id as the toolCallId when the start event carries one", async () => {
    const content: any[] = [];
    await drain(
      readSSEStream(
        eventStream([
          { type: "tool_start", tool: "fetch", id: "srv-99", input: {} },
          { type: "done" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    );

    const part = content.find(
      (p: any) => p.type === "tool-call" && p.toolName === "fetch",
    );
    expect(part?.toolCallId).toBe("srv-99");
  });

  it("attaches approval metadata to the matching tool-call on approval_required", async () => {
    const content: any[] = [];
    await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "send-email",
            id: "approve-1",
            input: { to: "a@b.com" },
          },
          {
            type: "approval_required",
            tool: "send-email",
            id: "approve-1",
            approvalKey: 'send-email:{"to":"a@b.com"}',
            allowPersistentApproval: false,
            input: { to: "a@b.com" },
          },
          {
            type: "tool_done",
            tool: "send-email",
            id: "approve-1",
            result: "Awaiting human approval — did NOT execute.",
            approvalPause: true,
          },
          { type: "done" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    );

    const part = content.find(
      (p: any) => p.type === "tool-call" && p.toolCallId === "approve-1",
    );
    expect(part?.approval).toEqual({
      approvalKey: 'send-email:{"to":"a@b.com"}',
      allowPersistentApproval: false,
    });
    expect(part?.approvalPause).toBe(true);
  });

  it("updates a paused tool result when the approved execution reuses its call id", async () => {
    const content: any[] = [];
    await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "send-email",
            id: "call-approved",
            input: { to: "a@b.com" },
          },
          {
            type: "approval_required",
            tool: "send-email",
            id: "call-approved",
            approvalKey: 'send-email:{"to":"a@b.com"}',
            input: { to: "a@b.com" },
          },
          {
            type: "tool_done",
            tool: "send-email",
            id: "call-approved",
            result: "Awaiting human approval. This action did NOT execute.",
          },
          {
            type: "tool_start",
            tool: "send-email",
            id: "call-approved",
            input: { to: "a@b.com" },
          },
          {
            type: "tool_done",
            tool: "send-email",
            id: "call-approved",
            result:
              "Audit note: the report contains ‘awaiting human approval’ and ‘did not execute’.",
            completedSideEffect: true,
            approvalPause: false,
          },
          { type: "done" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    );

    const part = content.find(
      (candidate: any) =>
        candidate.type === "tool-call" &&
        candidate.toolCallId === "call-approved",
    );
    expect(part).toMatchObject({
      result:
        "Audit note: the report contains ‘awaiting human approval’ and ‘did not execute’.",
      completedSideEffect: true,
    });
    expect(part.approval).toBeUndefined();
    expect(part.approvalPause).toBeUndefined();
  });

  it("updates the pause result when an approved call pauses again", async () => {
    const content: any[] = [];
    await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "publish-release",
            id: "call-renewed-approval",
            input: { version: "1.2.3" },
          },
          {
            type: "approval_required",
            tool: "publish-release",
            id: "call-renewed-approval",
            approvalKey: 'publish-release:{"version":"1.2.3"}',
            askId: "ask-first",
            input: { version: "1.2.3" },
          },
          {
            type: "tool_done",
            tool: "publish-release",
            id: "call-renewed-approval",
            result: "Awaiting first approval. This action did NOT execute.",
            approvalPause: true,
          },
          {
            type: "tool_start",
            tool: "publish-release",
            id: "call-renewed-approval",
            input: { version: "1.2.3" },
          },
          {
            type: "approval_required",
            tool: "publish-release",
            id: "call-renewed-approval",
            approvalKey: 'publish-release:{"version":"1.2.3"}',
            askId: "ask-renewed",
            label: "Publish version 1.2.3?",
            input: { version: "1.2.3" },
          },
          {
            type: "tool_done",
            tool: "publish-release",
            id: "call-renewed-approval",
            result: "Awaiting renewed approval. This action did NOT execute.",
            approvalPause: true,
          },
          { type: "done" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    );

    expect(
      content.find((part: any) => part.type === "tool-call"),
    ).toMatchObject({
      result: "Awaiting renewed approval. This action did NOT execute.",
      approvalPause: true,
      approval: {
        askId: "ask-renewed",
        label: "Publish version 1.2.3?",
      },
    });
  });

  it("matches an id-less approval by its exact input", async () => {
    const content: any[] = [];
    await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "send-email",
            id: "call-1",
            input: { to: "first@example.test" },
          },
          {
            type: "tool_start",
            tool: "send-email",
            id: "call-2",
            input: { to: "second@example.test" },
          },
          {
            type: "approval_required",
            tool: "send-email",
            approvalKey: 'send-email:{"to":"second@example.test"}',
            input: { to: "second@example.test" },
          },
          { type: "done" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    );

    const byId = (id: string) =>
      content.find(
        (part: any) => part.type === "tool-call" && part.toolCallId === id,
      );
    expect(byId("call-1")?.approval).toBeUndefined();
    expect(byId("call-2")?.approval).toEqual({
      approvalKey: 'send-email:{"to":"second@example.test"}',
    });
  });

  it("does not attach a server-id approval to a reader-local call with different input", async () => {
    const content: any[] = [];
    await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "send-email",
            input: { to: "first@example.test" },
          },
          {
            type: "approval_required",
            tool: "send-email",
            toolCallId: "server-call-1",
            approvalKey: 'send-email:{"to":"second@example.test"}',
            input: { to: "second@example.test" },
          },
          { type: "done" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    );

    expect(content[0]).toMatchObject({
      type: "tool-call",
      toolCallId: "tc_1",
      toolName: "send-email",
      args: { to: "first@example.test" },
    });
    expect(content[0]?.approval).toBeUndefined();
  });

  it("matches a server-id approval to a reader-local call with the same input", async () => {
    const content: any[] = [];
    await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "send-email",
            input: { to: "second@example.test" },
          },
          {
            type: "approval_required",
            tool: "send-email",
            toolCallId: "server-call-1",
            approvalKey: 'send-email:{"to":"second@example.test"}',
            input: { to: "second@example.test" },
          },
          { type: "done" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    );

    expect(content[0]?.approval).toEqual({
      approvalKey: 'send-email:{"to":"second@example.test"}',
    });
  });

  it("matches id-less approvals with nested input values", async () => {
    const approvalInput = {
      recipients: ["first@example.test", { address: "second@example.test" }],
      options: { retry: 2, notify: false },
    };
    const otherInput = {
      recipients: ["first@example.test", { address: "other@example.test" }],
      options: { retry: 2, notify: false },
    };
    const content: any[] = [];
    await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "send-email",
            id: "call-1",
            input: otherInput,
          },
          {
            type: "tool_start",
            tool: "send-email",
            id: "call-2",
            input: approvalInput,
          },
          {
            type: "approval_required",
            tool: "send-email",
            approvalKey: "send-email:nested",
            input: approvalInput,
          },
          { type: "done" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    );

    const byId = (id: string) =>
      content.find(
        (part: any) => part.type === "tool-call" && part.toolCallId === id,
      );
    expect(byId("call-1")?.approval).toBeUndefined();
    expect(byId("call-2")?.approval).toEqual({
      approvalKey: "send-email:nested",
    });
  });

  it("leaves an id-less approval unmatched when identical calls are ambiguous", async () => {
    const content: any[] = [];
    await drain(
      readSSEStream(
        eventStream([
          {
            type: "tool_start",
            tool: "send-email",
            id: "call-1",
            input: { to: "same@example.test" },
          },
          {
            type: "tool_start",
            tool: "send-email",
            id: "call-2",
            input: { to: "same@example.test" },
          },
          {
            type: "approval_required",
            tool: "send-email",
            approvalKey: 'send-email:{"to":"same@example.test"}',
            input: { to: "same@example.test" },
          },
          { type: "done" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    );

    expect(
      content
        .filter((part: any) => part.type === "tool-call")
        .map((part: any) => part.approval),
    ).toEqual([undefined, undefined]);
  });

  it("prefers toolCallId over id when an approval carries both", async () => {
    const content: any[] = [];
    await drain(
      readSSEStream(
        eventStream([
          { type: "tool_start", tool: "send-email", id: "call-1", input: {} },
          { type: "tool_start", tool: "send-email", id: "call-2", input: {} },
          {
            type: "approval_required",
            tool: "send-email",
            approvalKey: "send-email:call-2",
            toolCallId: "call-2",
            id: "call-1",
            input: {},
          },
          { type: "done" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    );

    const byId = (id: string) =>
      content.find((p: any) => p.type === "tool-call" && p.toolCallId === id);
    expect(byId("call-2")?.approval).toEqual({
      approvalKey: "send-email:call-2",
    });
    expect(byId("call-1")?.approval).toBeUndefined();
  });

  it("does not attach a replayed approval to a different call of the same action", async () => {
    const content: any[] = [];
    await drain(
      readSSEStream(
        eventStream([
          { type: "tool_start", tool: "send-email", id: "call-1", input: {} },
          {
            type: "approval_required",
            tool: "send-email",
            approvalKey: "send-email:call-1",
            toolCallId: "call-1",
            input: {},
          },
          {
            type: "tool_done",
            tool: "send-email",
            id: "call-1",
            result: "Awaiting human approval — did NOT execute.",
            approvalPause: true,
          },
          { type: "tool_start", tool: "send-email", id: "call-2", input: {} },
          {
            type: "approval_required",
            tool: "send-email",
            approvalKey: "send-email:call-1",
            toolCallId: "call-1",
            input: {},
          },
          { type: "done" },
        ]),
        content,
        { value: 0 },
        undefined,
      ),
    );

    const byId = (id: string) =>
      content.find((p: any) => p.type === "tool-call" && p.toolCallId === id);
    expect(byId("call-1")?.approval).toEqual({
      approvalKey: "send-email:call-1",
    });
    expect(byId("call-2")?.approval).toBeUndefined();
  });
});

describe("SSE event processor activity-label clearing", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const stubWindow = () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );
    return dispatchEvent;
  };

  it("clears the running activity label when a tool finishes", async () => {
    const dispatchEvent = stubWindow();
    await drain(
      readSSEStream(
        eventStream([
          { type: "tool_start", tool: "generate-image", input: {} },
          { type: "tool_done", tool: "generate-image", result: "ok" },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-clear-tool",
      ),
    );
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:activity-clear",
        detail: { tabId: "tab-clear-tool" },
      }),
    );
  });

  it("clears the running activity label when visible text streams", async () => {
    const dispatchEvent = stubWindow();
    await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "Here is your answer." },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-clear-text",
      ),
    );
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:activity-clear",
        detail: { tabId: "tab-clear-text" },
      }),
    );
  });

  it("clears the running activity label when a terminal done follows preparation", async () => {
    const dispatchEvent = stubWindow();
    await drain(
      readSSEStream(
        eventStream([
          {
            type: "activity",
            label: "Preparing patch deck...",
            tool: "patch-deck",
          },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-clear-terminal",
      ),
    );
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:activity-clear",
        detail: { tabId: "tab-clear-terminal" },
      }),
    );
  });
});

describe("SSE event processor stream-progress signaling", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const stubWindow = () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "CustomEvent",
      class CustomEvent {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );
    return dispatchEvent;
  };

  function streamProgressCalls(dispatchEvent: ReturnType<typeof vi.fn>) {
    return dispatchEvent.mock.calls.filter(
      (call) => (call[0] as CustomEvent).type === "agent-chat:stream-progress",
    );
  }

  it("dispatches stream-progress once per chunk even across multiple text deltas", async () => {
    const dispatchEvent = stubWindow();
    await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "Hello" },
          { type: "text", text: " there" },
          { type: "text", text: "!" },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-progress",
      ),
    );

    expect(streamProgressCalls(dispatchEvent)).toHaveLength(1);
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent-chat:stream-progress",
        detail: { tabId: "tab-progress" },
      }),
    );
  });

  it("re-arms stream-progress after a server clear retries the draft", async () => {
    const dispatchEvent = stubWindow();
    await drain(
      readSSEStream(
        eventStream([
          { type: "text", text: "Rejected draft" },
          { type: "clear" },
          { type: "text", text: "Corrected answer" },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-rearm",
      ),
    );

    expect(streamProgressCalls(dispatchEvent)).toHaveLength(2);
  });

  it("dispatches stream-progress once per chunk for reasoning deltas too", async () => {
    const dispatchEvent = stubWindow();
    await drain(
      readSSEStream(
        eventStream([
          { type: "thinking", text: "Let me consider" },
          { type: "thinking", text: " this further." },
          { type: "done" },
        ]),
        [],
        { value: 0 },
        "tab-reasoning-progress",
      ),
    );

    expect(streamProgressCalls(dispatchEvent)).toHaveLength(1);
  });

  it("does not dispatch stream-progress for an empty text delta", async () => {
    const dispatchEvent = stubWindow();
    await drain(
      readSSEStream(
        eventStream([{ type: "text", text: "" }, { type: "done" }]),
        [],
        { value: 0 },
        "tab-empty",
      ),
    );

    expect(streamProgressCalls(dispatchEvent)).toHaveLength(0);
  });
});

describe("journal-recovery tool replay coalescing", () => {
  function eventsStream(events: object[]): ReadableStream<Uint8Array> {
    return new ReadableStream<Uint8Array>({
      start(controller) {
        const enc = new TextEncoder();
        for (const ev of events) {
          controller.enqueue(enc.encode(`data: ${JSON.stringify(ev)}\n\n`));
        }
        controller.close();
      },
    });
  }

  async function contentAfter(events: object[]) {
    const content: any[] = [];
    await readSSEStreamRaw(
      eventsStream([...events, { type: "done" }]),
      content,
      { value: 0 },
      undefined,
      () => {},
    ).catch(() => {
      // Terminal signals from the fixture stream are irrelevant here — the
      // assertions inspect the mutated content array.
    });
    return content;
  }

  const JOURNAL_MARKER =
    "(Already completed in an earlier interrupted attempt - not re-run to avoid a duplicate side effect.)\n\nreal result";
  const LEDGER_MARKER =
    "(Recovered from prior interrupted chunk — action already completed.)\n\nreal result";

  it("drops a journal-replayed pair when the original call already completed", async () => {
    const content = await contentAfter([
      { type: "tool_start", tool: "edit-screen", input: { a: 1 }, id: "srv_1" },
      {
        type: "tool_done",
        tool: "edit-screen",
        result: "real result",
        id: "srv_1",
      },
      { type: "tool_start", tool: "edit-screen", input: { a: 1 } },
      {
        type: "tool_done",
        tool: "edit-screen",
        result: JOURNAL_MARKER,
        artifacts: [{ kind: "design", id: "design_replayed", fileCount: 3 }],
      },
    ]);

    const toolCards = content.filter((p) => p.type === "tool-call");
    expect(toolCards).toHaveLength(1);
    expect(toolCards[0].result).toBe("real result");
    expect(toolCards[0].artifacts).toEqual([
      { kind: "design", id: "design_replayed", fileCount: 3 },
    ]);
  });

  it("resolves an interrupted spinner with the ledger-recovered result and removes the replay artifact", async () => {
    const content = await contentAfter([
      { type: "tool_start", tool: "edit-screen", input: { a: 1 }, id: "srv_1" },
      { type: "tool_start", tool: "edit-screen", input: { a: 1 } },
      {
        type: "tool_done",
        tool: "edit-screen",
        result: LEDGER_MARKER,
        artifacts: [
          {
            kind: "design",
            id: "design_recovered",
            fileCount: 2,
          },
        ],
      },
    ]);

    const toolCards = content.filter((p) => p.type === "tool-call");
    expect(toolCards).toHaveLength(1);
    expect(toolCards[0].result).toBe(LEDGER_MARKER);
    expect(toolCards[0].toolCallId).toBe("srv_1");
    expect(toolCards[0].artifacts).toEqual([
      { kind: "design", id: "design_recovered", fileCount: 2 },
    ]);
  });

  it("keeps genuinely repeated identical calls that are not journal replays", async () => {
    const content = await contentAfter([
      {
        type: "tool_start",
        tool: "db-query",
        input: { sql: "select 1" },
        id: "srv_1",
      },
      { type: "tool_done", tool: "db-query", result: "row A", id: "srv_1" },
      { type: "text", text: "checking again" },
      {
        type: "tool_start",
        tool: "db-query",
        input: { sql: "select 1" },
        id: "srv_2",
      },
      { type: "tool_done", tool: "db-query", result: "row B", id: "srv_2" },
    ]);

    const toolCards = content.filter((p) => p.type === "tool-call");
    expect(toolCards).toHaveLength(2);
    expect(toolCards.map((p) => p.result)).toEqual(["row A", "row B"]);
  });
});

describe("SSE thinking / reasoning events", () => {
  function eventsStream(events: object[]): ReadableStream<Uint8Array> {
    return new ReadableStream<Uint8Array>({
      start(controller) {
        const enc = new TextEncoder();
        for (const ev of events) {
          controller.enqueue(enc.encode(`data: ${JSON.stringify(ev)}\n\n`));
        }
        controller.close();
      },
    });
  }

  it("coalesces thinking deltas into a single reasoning part", async () => {
    const content: any[] = [];
    await readSSEStreamRaw(
      eventsStream([
        { type: "thinking", text: "First, " },
        { type: "reasoning", text: "check the schema." },
        { type: "text", text: "Here is the answer." },
        { type: "done" },
      ]),
      content,
      { value: 0 },
      undefined,
      () => {},
    ).catch(() => {});

    expect(content).toEqual([
      { type: "reasoning", text: "First, check the schema." },
      { type: "text", text: "Here is the answer." },
    ]);
  });

  it("clears in-flight reasoning on clear events", async () => {
    const content: any[] = [];
    await readSSEStreamRaw(
      eventsStream([
        { type: "thinking", text: "draft thought" },
        { type: "clear" },
        { type: "text", text: "retry" },
        { type: "done" },
      ]),
      content,
      { value: 0 },
      undefined,
      () => {},
    ).catch(() => {});

    expect(content).toEqual([{ type: "text", text: "retry" }]);
  });
});

function inFlightToolStream(
  terminalDelayMs: number,
  toolDoneDelayMs?: number,
): ReadableStream<Uint8Array> {
  const timers: ReturnType<typeof setTimeout>[] = [];
  const encode = (event: unknown) =>
    new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        encode({ type: "tool_start", tool: "run-report", id: "call-1" }),
      );
      if (toolDoneDelayMs !== undefined) {
        timers.push(
          setTimeout(() => {
            controller.enqueue(
              encode({
                type: "tool_done",
                tool: "run-report",
                id: "call-1",
                result: "ok",
              }),
            );
          }, toolDoneDelayMs),
        );
      }
      timers.push(
        setTimeout(() => {
          controller.enqueue(encode({ type: "done" }));
          controller.close();
        }, terminalDelayMs),
      );
    },
    cancel() {
      for (const timer of timers) clearTimeout(timer);
    },
  });
}

describe("SSE client watchdog ordering", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps the client no-progress window above the server backstop", () => {
    expect(SSE_NO_PROGRESS_TIMEOUT_MS).toBeGreaterThan(
      RUN_NO_PROGRESS_HARD_TIMEOUT_MS,
    );
    expect(SSE_IN_FLIGHT_WORK_TIMEOUT_MS).toBeGreaterThan(
      SSE_NO_PROGRESS_TIMEOUT_MS,
    );
  });

  it("suspends the no-progress watchdog while a tool call is in flight", async () => {
    vi.useFakeTimers();

    const donePromise = drain(
      readSSEStream(
        inFlightToolStream(SSE_NO_PROGRESS_TIMEOUT_MS + 120_000),
        [],
        { value: 0 },
        undefined,
      ),
    );

    await vi.advanceTimersByTimeAsync(SSE_NO_PROGRESS_TIMEOUT_MS + 120_000);

    await expect(donePromise).resolves.toBeDefined();
  });

  it("resumes the no-progress watchdog once the tool settles", async () => {
    vi.useFakeTimers();

    const errPromise = (async () => {
      try {
        await drain(
          readSSEStream(
            inFlightToolStream(SSE_NO_PROGRESS_TIMEOUT_MS * 3, 1_000),
            [],
            { value: 0 },
            undefined,
          ),
        );
      } catch (err) {
        return err;
      }
    })();

    await vi.advanceTimersByTimeAsync(1_000 + SSE_NO_PROGRESS_TIMEOUT_MS + 1);
    const err = await errPromise;

    expect(err).toBeInstanceOf(AgentAutoContinueSignal);
    expect((err as AgentAutoContinueSignal).reason).toBe("no_progress");
    expect((err as AgentAutoContinueSignal).clientWatchdog).toBe(true);
  });
});

describe("settleInterruptedToolCalls", () => {
  const pendingTool = (): ContentPart => ({
    type: "tool-call",
    toolCallId: "tc_1",
    toolName: "send-email",
    argsText: "{}",
    args: {},
  });

  it("records an interrupted side effect as unknown, not failed", () => {
    const content: ContentPart[] = [pendingTool()];

    expect(settleInterruptedToolCalls(content)).toBe(true);

    const part = content[0] as Extract<ContentPart, { type: "tool-call" }>;
    expect(part.result).toBeDefined();
    expect(part.outcome).toBe("unknown");
    expect(part.isError).toBeUndefined();
  });

  it("leaves a server-reported failure marked as an error", () => {
    const failed: ContentPart = {
      ...pendingTool(),
      result: "Boom",
      isError: true,
    };
    const content: ContentPart[] = [failed];

    expect(settleInterruptedToolCalls(content)).toBe(false);
    expect((content[0] as typeof failed).isError).toBe(true);
    expect((content[0] as typeof failed).outcome).toBeUndefined();
  });

  it("only settles activity placeholders when asked", () => {
    const content: ContentPart[] = [{ ...pendingTool(), activity: true }];

    expect(settleInterruptedToolCalls(content)).toBe(false);
    expect(
      settleInterruptedToolCalls(content, undefined, {
        includeActivity: true,
      }),
    ).toBe(true);
    expect(
      (content[0] as Extract<ContentPart, { type: "tool-call" }>).outcome,
    ).toBe("unknown");
  });
});

describe("auto-continue on a deployment that replaces the error message", () => {
  const VISITOR_LINE = "AI features aren't available on this site right now.";

  async function readError(event: Record<string, unknown>) {
    const content: ContentPart[] = [];
    try {
      const results = await drain(
        readSSEStream(
          eventStream([{ type: "error", error: VISITOR_LINE, ...event }]),
          content,
          { value: 0 },
          undefined,
        ),
      );
      return { continued: false, results };
    } catch (err) {
      if (err instanceof AgentAutoContinueSignal) {
        return { continued: true, signal: err };
      }
      throw err;
    }
  }

  it("continues on the engine's structural retry verdict", async () => {
    expect((await readError({ providerRetryable: true })).continued).toBe(true);
  });

  it("does not continue the same message without that verdict", async () => {
    expect((await readError({})).continued).toBe(false);
  });

  it("continues a truncated stream by its code", async () => {
    expect(
      (await readError({ errorCode: "builder_gateway_stream_ended" }))
        .continued,
    ).toBe(true);
  });

  it("keeps an invalid request terminal when the message says timeout", async () => {
    expect(
      (
        await readError({
          error: "Invalid request timed out",
          errorCode: "invalid_request",
          recoverable: true,
          providerRetryable: false,
        })
      ).continued,
    ).toBe(false);
  });

  it("keeps a typed attachment rejection terminal and records no retry recovery", async () => {
    const outcome = await readError({
      error: "Invalid 'image_url': image size exceeds limit.",
      errorCode: "invalid_attachment",
      providerRetryable: false,
    });

    expect(outcome.continued).toBe(false);
    const last = outcome.results?.at(-1) as any;
    expect(last.content.at(-1).text).toContain(
      "use a smaller PNG, JPEG, GIF, or WebP",
    );
    expect(last.content.at(-1).text).not.toMatch(/retry/i);
    expect(last.metadata.custom.runError).toMatchObject({
      errorCode: "invalid_attachment",
    });
    expect(last.metadata.custom.runError.recoverable).toBeUndefined();
  });

  it("continues a recoverable run timeout despite stop wording", async () => {
    const outcome = await readError({
      error: "The agent run was stopped before it finished.",
      errorCode: "run_timeout",
      recoverable: true,
    });

    expect(outcome.continued).toBe(true);
    if (outcome.continued) {
      expect(outcome.signal.reason).toBe("run_timeout");
    }
  });

  for (const errorCode of [
    "rate_limit_exceeded",
    "credits-limit-reached",
    "builder_auth_error",
    "builder_gateway_error",
    "gateway_not_enabled",
  ]) {
    it(`stays terminal for ${errorCode} even with the retry verdict set`, async () => {
      expect(
        (await readError({ errorCode, providerRetryable: true })).continued,
      ).toBe(false);
    });
  }

  it("renders the terminal rejection as the one line the server chose", async () => {
    const outcome = await readError({ errorCode: "builder_auth_error" });

    expect(outcome.continued).toBe(false);
    const last = outcome.results?.at(-1) as any;
    expect(last.content.at(-1)).toEqual({
      type: "text",
      text: `Error: ${VISITOR_LINE}`,
    });
    expect(last.metadata.custom.runError).toStrictEqual({
      message: VISITOR_LINE,
      errorCode: "builder_auth_error",
    });
  });

  it("tags a tool_done for an unknown tool so chat UIs can hide it", () => {
    const content: ContentPart[] = [];
    const state = {
      completedToolsAfterLastAssistantText: new Set<string>(),
      streamProgressDispatched: false,
    };
    for (const ev of [
      {
        type: "tool_start",
        id: "bad-call",
        tool: "tool-search_tool_bm25",
        input: {},
      },
      {
        type: "tool_done",
        id: "bad-call",
        tool: "tool-search_tool_bm25",
        result: 'Error: Unknown tool "tool-search_tool_bm25"',
        isError: true,
        errorCode: "unknown_tool",
      },
    ]) {
      processEvent(ev, content, { value: 0 }, undefined, state);
    }

    expect(content).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "bad-call",
        isError: true,
        errorCode: "unknown_tool",
      }),
    );
  });
});
