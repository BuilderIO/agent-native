import { describe, expect, it } from "vitest";

import { appendAgentChatContextToMessage } from "../shared/agent-chat-context.js";
import { toolInputFingerprint } from "../shared/tool-inputs.js";
import { approvalKeyForHistory } from "./approval-key.js";
import { LLM_MISSING_CREDENTIALS_MESSAGE } from "./engine/credential-errors.js";
import { INTERRUPTED_TOOL_RESULT_MARKER } from "./engine/translate-anthropic.js";
import {
  buildAssistantMessage,
  buildRepositoryFromCodeAgentTranscript,
  buildUserMessage,
  containsInlineAttachmentPayload,
  applySubmittedUserMessage,
  extractThreadMeta,
  foldAssistantTurn,
  foldThreadRunSuggestions,
  foldUnstartedTurnFailure,
  hasPrivateRunProjections,
  mergeThreadDataForClientSave,
  normalizeThreadRepository,
  sanitizeThreadDataForPrivateActions,
  recoverThreadHistoryForRequest,
  threadDataToEngineMessages,
  upsertAssistantMessage,
  upsertUserMessage,
} from "./thread-data-builder.js";
import type { RunEvent } from "./types.js";

describe("recovered history for inline fallback", () => {
  it("excludes only the stored current submission, including attachment-only prompts", () => {
    const prior = [
      { role: "user", content: [{ type: "text", text: "Same prompt" }] },
      { role: "assistant", content: [{ type: "text", text: "Prior reply" }] },
    ];
    const current = {
      role: "user",
      content: [{ type: "text", text: "Same prompt" }],
      metadata: { custom: { submittedTurnId: "current" } },
    };
    const expected = [
      { role: "user", content: [{ type: "text", text: "Same prompt" }] },
      { role: "assistant", content: [{ type: "text", text: "Prior reply" }] },
    ];
    expect(
      recoverThreadHistoryForRequest(
        { messages: [...prior, current] },
        { excludeSubmittedTurnId: "current" },
      ),
    ).toEqual(expected);
    expect(
      recoverThreadHistoryForRequest(
        { messages: [...prior, { ...current, content: [] }] },
        { excludeSubmittedTurnId: "current" },
      ),
    ).toEqual(expected);
    expect(
      recoverThreadHistoryForRequest(
        { messages: prior },
        { excludeSubmittedTurnId: "current" },
      ),
    ).toEqual(expected);
  });
});

describe("foldUnstartedTurnFailure", () => {
  it("answers a refused turn with a typed notice and a failed run, once", () => {
    const failure = {
      runId: "turn-1",
      threadId: "thread-1",
      turnId: "turn-1",
      code: "AGENT_CHAT_AI_SETUP_REQUIRED",
      message: "Use Builder.io or a provider API key before chatting.",
    };
    const withPrompt = upsertUserMessage(
      {},
      buildUserMessage({
        text: "Make a deck",
        runId: "turn-1",
        turnId: "turn-1",
      }),
    );

    const repo = foldUnstartedTurnFailure(
      foldUnstartedTurnFailure(withPrompt, failure),
      failure,
    );

    expect(repo.messages.map((entry: any) => entry.message.role)).toEqual([
      "user",
      "assistant",
    ]);
    expect(repo.messages[1].message).toMatchObject({
      status: { type: "incomplete", reason: "error" },
      metadata: {
        runId: "turn-1",
        custom: {
          agentNativeRunNotStarted: true,
          runError: { errorCode: "AGENT_CHAT_AI_SETUP_REQUIRED" },
        },
      },
    });
    expect(repo.agentKit.runs).toEqual([
      expect.objectContaining({
        id: "turn-1",
        threadId: "thread-1",
        status: "failed",
        error: {
          code: "AGENT_CHAT_AI_SETUP_REQUIRED",
          message: failure.message,
          retryable: false,
        },
      }),
    ]);
    expect(extractThreadMeta(repo).preview).toBeTruthy();
  });
});

describe("foldThreadRunSuggestions for a turn that yielded to a connection request", () => {
  const yielded: RunEvent[] = [
    {
      seq: 0,
      event: {
        type: "tool_done",
        id: "call-1",
        tool: "provider-api-request",
        result: "google_drive requires an available workspace connection.",
        isError: true,
      },
    },
    {
      seq: 1,
      event: {
        type: "connection_required",
        requestId: "request-1",
        provider: "google_drive",
        reason: "connect",
      },
    },
  ];
  const fold = (status: "completed" | "truncated", tail: RunEvent["event"]) =>
    foldThreadRunSuggestions(
      {},
      {
        runId: "run-1",
        threadId: "thread-1",
        turnId: "turn-1",
        startedAt: Date.parse("2026-10-06T00:00:00.000Z"),
        status,
        events: [...yielded, { seq: yielded.length, event: tail }],
      },
    ).agentKit.runs[0].status;

  it("reads a completed run as waiting on the user", () => {
    expect(fold("completed", { type: "done" })).toBe("awaiting_input");
  });

  it("reads a run the manager cut off as failed, whatever it asked for", () => {
    expect(
      fold("truncated", { type: "auto_continue", reason: "stream_ended" }),
    ).toBe("failed");
  });
});

describe("foldThreadRunSuggestions protocol sequence", () => {
  it("discards a persisted cursor without protocol evidence", () => {
    const fold = (repo: any) =>
      foldThreadRunSuggestions(repo, {
        runId: "run-1",
        threadId: "thread-1",
        turnId: "turn-1",
        startedAt: Date.parse("2026-10-06T00:00:00.000Z"),
        status: "completed",
        events: [
          {
            seq: 80,
            event: { type: "done" },
          },
        ],
      });
    const contaminated = fold({
      agentKit: { runs: [{ id: "run-1", lastSequence: 67 }], events: [] },
    });
    expect(contaminated.agentKit.runs[0].lastSequence).toBe(0);
  });

  it("keeps a trusted cursor reset when run snapshots merge", () => {
    const existing = {
      messages: [],
      agentKit: {
        runs: [{ id: "run-1", lastSequence: 67 }],
        events: [],
      },
    };
    const folded = foldThreadRunSuggestions(existing, {
      runId: "run-1",
      threadId: "thread-1",
      turnId: "turn-1",
      startedAt: Date.parse("2026-10-06T00:00:00.000Z"),
      status: "completed",
      events: [{ seq: 80, event: { type: "done" } }],
    });

    const merged = mergeThreadDataForClientSave(existing, folded, {
      trustedRunSequenceResetIds: new Set(["run-1"]),
    });

    expect(merged.agentKit.runs[0].lastSequence).toBe(0);
  });

  it("uses persisted protocol sequence metadata instead of runtime sequences", () => {
    const fold = (agentKit: any) =>
      foldThreadRunSuggestions(
        { agentKit },
        {
          runId: "run-1",
          threadId: "thread-1",
          turnId: "turn-1",
          startedAt: Date.parse("2026-10-06T00:00:00.000Z"),
          status: "completed",
          events: [{ seq: 80, event: { type: "done" } }],
        },
      ).agentKit.runs[0].lastSequence;

    expect(
      fold({
        runs: [{ id: "run-1", lastSequence: 67 }],
        _eventRunWatermarks: { "run-1": 2 },
      }),
    ).toBe(2);
    expect(
      fold({
        runs: [{ id: "run-1", lastSequence: 67 }],
        events: [{ runId: "run-1", sequence: 3 }],
      }),
    ).toBe(0);
    expect(
      fold({
        runs: [{ id: "run-1", lastSequence: 67 }],
        _eventRunSnapshotCommits: {
          "run-1": [{ snapshotId: "snapshot-1", lastSequence: 4 }],
        },
      }),
    ).toBe(4);
  });

  it("does not advance the protocol cursor from runtime event sequences", () => {
    const repo = foldThreadRunSuggestions(
      {
        agentKit: {
          runs: [{ id: "run-1", lastSequence: 4 }],
          _eventRunWatermarks: { "run-1": 4 },
        },
      },
      {
        runId: "run-1",
        threadId: "thread-1",
        turnId: "turn-1",
        startedAt: Date.parse("2026-10-06T00:00:00.000Z"),
        status: "completed",
        events: [
          {
            seq: 80,
            event: { type: "done" },
          },
        ],
      },
    );

    expect(repo.agentKit.runs[0].lastSequence).toBe(4);
  });
});

describe("buildUserMessage for a refused turn", () => {
  it("stores what a retry resends and marks the prompt as refused", () => {
    const message = buildUserMessage({
      text: "Make a deck",
      runId: "turn-1",
      turnId: "turn-1",
      refusedRetry: {
        references: [{ id: "reference-1", type: "document" }],
        model: "model-original",
        effort: "high",
        requestMode: "plan",
      },
    });

    expect(message.metadata).toEqual({
      references: [{ id: "reference-1", type: "document" }],
      model: "model-original",
      effort: "high",
      requestMode: "plan",
      custom: {
        submittedRunId: "turn-1",
        submittedTurnId: "turn-1",
        agentNativeRunNotStarted: true,
      },
    });
  });

  it("leaves an ordinary prompt unmarked", () => {
    const { metadata } = buildUserMessage({ text: "Hi", runId: "run-1" });

    expect(metadata).toEqual({ custom: { submittedRunId: "run-1" } });
  });
});

describe("a client thread save after a refused turn", () => {
  it("keeps the refusal marker and retry context of the prompt it re-saves", () => {
    const retry = {
      references: [
        {
          type: "file" as const,
          path: "docs/brief.md",
          name: "brief.md",
          source: "workspace",
        },
      ],
      model: "model-original",
      effort: "high",
      requestMode: "plan" as const,
    };
    const existing = foldUnstartedTurnFailure(
      upsertUserMessage(
        {},
        buildUserMessage({
          text: "Make a deck",
          runId: "turn-1",
          turnId: "turn-1",
          refusedRetry: retry,
        }),
      ),
      {
        runId: "turn-1",
        threadId: "thread-1",
        turnId: "turn-1",
        code: "missing_credentials",
        message: "No LLM provider is connected.",
      },
    );
    // The client's copy of the same prompt, as it saves its own history.
    const incoming = {
      messages: [
        {
          message: {
            id: "client-user-1",
            role: "user",
            content: [{ type: "text", text: "Make a deck" }],
            metadata: { custom: {} },
          },
          parentId: null,
        },
      ],
    };

    const merged = mergeThreadDataForClientSave(existing, incoming);

    const users = merged.messages
      .map((entry: any) => entry.message)
      .filter((message: any) => message.role === "user");
    expect(users).toHaveLength(1);
    expect(users[0].metadata).toMatchObject({
      ...retry,
      custom: {
        submittedRunId: "turn-1",
        agentNativeRunNotStarted: true,
      },
    });
    expect(merged.agentKit.runs).toEqual([
      expect.objectContaining({ id: "turn-1", status: "failed" }),
    ]);
  });
});

describe("extractThreadMeta", () => {
  it("names a voice-only snapshot from completed prompts without exposing hidden context", () => {
    const prompt = (text: string) => ({
      role: "user",
      parts: [{ type: "text", text }],
    });
    const repo = {
      messages: [],
      agentKit: {
        messages: [
          { role: "assistant", parts: [{ type: "text", text: "Hello" }] },
          prompt("<context>Private</context>Compare two designs"),
          prompt("Show the changes"),
          { ...prompt("Partial"), status: "streaming" },
        ],
      },
    };
    expect(extractThreadMeta(repo)).toEqual({
      title: "Compare two designs",
      preview: "Show the changes",
    });
    expect(extractThreadMeta({ ...repo, _titleOverride: "Review" }).title).toBe(
      "Review",
    );
  });

  it.each([
    [
      "<context>Private instructions</context>\nPlan   next week",
      "Plan next week",
    ],
    [
      '<context source="legacy">Private instructions</context>\nPlan next week',
      "Plan next week",
    ],
    [
      "Question <context>private</context> still visible",
      "Question still visible",
    ],
    [
      "Use <context-menu>public</context-menu> and <Context.Provider>public</Context.Provider>.",
      "Use <context-menu>public</context-menu> and <Context.Provider>public</Context.Provider>.",
    ],
    [
      "<context>hidden </context>\nsecret tail\n</context>\nVisible prompt",
      "Visible prompt",
    ],
    ["<context>Only private instructions", ""],
    ["Ask @[Steve|private-id]   next week", "Ask @Steve next week"],
    ["<context>Only private instructions</context>", ""],
  ])(
    "strips hidden prompt context from titles and previews: %s",
    (prompt, visible) => {
      expect(
        extractThreadMeta({ messages: [{ role: "user", content: prompt }] }),
      ).toEqual({ title: visible.slice(0, 80), preview: visible });
    },
  );

  it("chooses the first visible prompt after a context-only user message", () => {
    expect(
      extractThreadMeta({
        messages: [
          {
            role: "user",
            content: "<context>Private instructions only</context>",
          },
          {
            role: "user",
            content: "Find flights to <context>private note</context>Tokyo",
          },
          { role: "user", content: "Book a return flight" },
        ],
      }),
    ).toEqual({
      title: "Find flights to Tokyo",
      preview: "Book a return flight",
    });
  });

  it("hides nested legacy blocks and ambiguous text between them", () => {
    const prompt =
      "Before\n<context>Outer private </context>\nCopied private between blocks\n<context>Inner private</context>\nAfter";

    expect(
      extractThreadMeta({ messages: [{ role: "user", content: prompt }] }),
    ).toEqual({ title: "Before After", preview: "Before After" });
  });

  it("treats multiple unencoded legacy blocks as one private span", () => {
    // Legacy blocks have no trustworthy inner boundary; text between them may be private.
    const prompt =
      "Before\n<context>First private block</context>\nBetween\n<context>Second private block</context>\nAfter";

    expect(
      extractThreadMeta({ messages: [{ role: "user", content: prompt }] }),
    ).toEqual({ title: "Before After", preview: "Before After" });
  });

  it("fails closed on an unclosed line-start legacy marker", () => {
    // Unencoded text is ambiguous here; the current producer escapes authored markup.
    const prompt = "Plan next week\n<context>Private trailing instructions";

    expect(
      extractThreadMeta({ messages: [{ role: "user", content: prompt }] }),
    ).toEqual({ title: "Plan next week", preview: "Plan next week" });
  });

  it("fails closed when a later legacy opener is unclosed", () => {
    const prompt =
      "Before\n<context>hidden</context>\n<context>second private remainder";

    expect(
      extractThreadMeta({ messages: [{ role: "user", content: prompt }] }),
    ).toEqual({ title: "Before", preview: "Before" });
  });

  it("uses the encoded producer boundary and restores authored markup", () => {
    const prompt = "<context>";
    const content = appendAgentChatContextToMessage(
      prompt,
      "private prefix </context> private suffix",
    );

    expect(
      extractThreadMeta({ messages: [{ role: "user", content }] }),
    ).toEqual({ title: prompt, preview: prompt });
  });

  it("fails closed on an inline unclosed exact context opener", () => {
    const prompt = "Question <context>private remainder";

    expect(
      extractThreadMeta({ messages: [{ role: "user", content: prompt }] }),
    ).toEqual({ title: "Question", preview: "Question" });
  });

  it("preserves a literal closing tag when there is no hidden context block", () => {
    const prompt = "How should I write the literal </context> tag?";

    expect(
      extractThreadMeta({ messages: [{ role: "user", content: prompt }] }),
    ).toEqual({ title: prompt, preview: prompt });
  });

  it("prefers a manual title override while keeping the message preview", () => {
    const meta = extractThreadMeta({
      _titleOverride: "  Renamed   chat ",
      messages: [
        {
          message: {
            role: "user",
            content: [{ type: "text", text: "what should we ship next?" }],
          },
        },
      ],
    });

    expect(meta).toEqual({
      title: "Renamed chat",
      preview: "what should we ship next?",
    });
  });
});

describe("buildAssistantMessage", () => {
  it.each([
    { input: ["first", "second"] },
    { input: null },
    { input: true },
    { input: 17 },
    { input: "truncated input" },
  ])(
    "preserves recorded non-object input $input in unknown-outcome replay",
    ({ input }) => {
      const message = buildAssistantMessage(
        [
          {
            seq: 0,
            event: {
              type: "tool_start",
              id: "unknown-input",
              tool: "send-email",
              input,
            },
          },
        ],
        "raw-input-run",
      );
      const replay = threadDataToEngineMessages(
        JSON.stringify(upsertAssistantMessage({}, message!)),
        { includeToolCalls: true },
      );
      expect(replay.flatMap(({ content }) => content)).toContainEqual({
        type: "tool-call",
        id: "unknown-input",
        name: "send-email",
        input: { rawInput: input },
      });
    },
  );

  it("keeps an explicitly unknown write outcome when the user stops", () => {
    const result = "Interrupted before this tool returned a result.";
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            id: "email",
            tool: "send-email",
            input: {},
          },
        },
        {
          seq: 1,
          event: {
            type: "tool_done",
            id: "email",
            tool: "send-email",
            result,
            isError: true,
            outcomeUnknown: true,
          },
        },
        { seq: 2, event: { type: "done", reason: "user" } },
      ],
      "stopped-write",
    );
    expect(message?.content).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        result,
        outcome: "unknown",
      }),
    );
  });

  it("keeps an unknown side-effect outcome through persistence and model replay", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            id: "email-uncertain",
            tool: "send-email",
            input: { to: "customer@example.com" },
          },
        },
        {
          seq: 1,
          event: {
            type: "tool_done",
            id: "email-uncertain",
            tool: "send-email",
            result: "Error running send-email: connection reset",
            isError: true,
            outcomeUnknown: true,
          },
        },
      ],
      "uncertain-run",
    );
    const stored = JSON.stringify(upsertAssistantMessage({}, message!));
    expect(JSON.parse(stored).messages[0].message.content).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        outcome: "unknown",
        isError: true,
      }),
    );
    const replay = threadDataToEngineMessages(stored, {
      includeToolCalls: true,
    });
    const result = replay
      .flatMap(({ content }) => content)
      .find((part) => part.type === "tool-result");
    expect(
      result?.type === "tool-result" ? JSON.parse(result.content) : null,
    ).toEqual({
      outcome: "unknown",
      result: "Error running send-email: connection reset",
    });
  });
  it.each([
    ["rejection", "Error running send-email: upstream rejected it"],
    ["interruption", "Tool call timed out after 20 seconds"],
  ] as const)(
    "replays the recorded %s cause of an unknown outcome",
    (unknownCause, result) => {
      const message = buildAssistantMessage(
        [
          {
            seq: 0,
            event: {
              type: "tool_start",
              id: "email",
              tool: "send-email",
              input: {},
            },
          },
          {
            seq: 1,
            event: {
              type: "tool_done",
              id: "email",
              tool: "send-email",
              result,
              isError: true,
              outcomeUnknown: true,
              unknownCause,
            },
          },
        ],
        `cause-${unknownCause}`,
      );
      const stored = JSON.stringify(upsertAssistantMessage({}, message!));
      const replayed = threadDataToEngineMessages(stored, {
        includeToolCalls: true,
      })
        .flatMap(({ content }) => content)
        .find((part) => part.type === "tool-result");

      expect(replayed).toMatchObject({ outcome: "unknown", unknownCause });
    },
  );

  it("persists the resource scope used by the chat turn", () => {
    const message = buildAssistantMessage(
      [{ seq: 0, event: { type: "text", text: "Saved." } }],
      "run-scoped",
      { scope: { type: "deck", id: "deck-1" } },
    );

    expect(message?.metadata).toMatchObject({
      custom: { chatScope: { type: "deck", id: "deck-1" } },
    });
  });

  it("uses the terminal event duration when projecting the saved reply", () => {
    const message = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "Answer." } },
        { seq: 1, event: { type: "done", durationMs: 5_027 } },
      ],
      "run-timed",
      { runDurationMs: 19_193 },
    );
    expect(message?.metadata).toMatchObject({
      custom: { agentNativeRunDurationMs: 5_027 },
    });
  });

  it("persists typed artifact receipts with the completed tool part", () => {
    const artifacts = [
      {
        kind: "image" as const,
        id: "asset-1",
        url: "/asset/asset-1",
        title: "Launch illustration",
        runId: "generation-1",
      },
    ];
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            id: "call_generate",
            tool: "generate-image",
          },
        },
        {
          seq: 1,
          event: {
            type: "tool_done",
            id: "call_generate",
            tool: "generate-image",
            result: "...[truncated]",
            completedSideEffect: true,
            artifacts,
          },
        },
      ],
      "run-artifact-receipt",
    );

    expect(message?.content).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        toolName: "generate-image",
        result: "...[truncated]",
        completedSideEffect: true,
        artifacts,
      }),
    );
  });

  it("persists raw action widget data beside the transcript result", () => {
    const result = { deepLink: "/_agent-native/open?composeDraftId=draft-1" };
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            id: "call_draft",
            tool: "manage-draft",
            input: { action: "create" },
          },
        },
        {
          seq: 1,
          event: {
            type: "tool_done",
            id: "call_draft",
            tool: "manage-draft",
            result: JSON.stringify(result, null, 2),
            chatUI: { renderer: "mail.draft-created" },
            chatUIResult: result,
          },
        },
      ],
      "run-action-widget-result",
    );

    expect(message?.content).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        result: JSON.stringify(result, null, 2),
        chatUIResult: result,
      }),
    );
  });

  it("folds a replayed tool_start onto the original card instead of persisting a second one", () => {
    const events: RunEvent[] = [
      {
        seq: 0,
        event: {
          type: "tool_start",
          id: "call_a",
          tool: "query",
          input: { sql: "select 1" },
        },
      },
      {
        seq: 1,
        event: { type: "tool_done", id: "call_a", tool: "query", result: "1" },
      },
      {
        seq: 2,
        event: {
          type: "tool_start",
          id: "call_a",
          tool: "query",
          input: { sql: "select 1" },
        },
      },
      {
        seq: 3,
        event: {
          type: "tool_done",
          id: "call_a",
          tool: "query",
          replayed: true,
          result:
            "(Already completed in an earlier interrupted attempt - not re-run to avoid a duplicate side effect.)\n\n1",
        },
      },
    ];

    const message = buildAssistantMessage(events, "run-replay");
    const toolCalls = (message?.content ?? []).filter(
      (part: { type: string }) => part.type === "tool-call",
    );

    expect(toolCalls).toHaveLength(1);
    expect(toolCalls[0]).toMatchObject({ toolName: "query" });
  });

  it("preserves repeated identical legacy tool call occurrences and results", () => {
    const input = { sql: "select 1" };
    const events: RunEvent[] = [
      {
        seq: 0,
        event: { type: "tool_start", id: "same-id", tool: "query", input },
      },
      {
        seq: 1,
        event: {
          type: "tool_done",
          id: "same-id",
          tool: "query",
          input,
          result: "first result",
        },
      },
      {
        seq: 2,
        event: { type: "tool_start", id: "same-id", tool: "query", input },
      },
      {
        seq: 3,
        event: {
          type: "tool_done",
          id: "same-id",
          tool: "query",
          input,
          result: "second result",
        },
      },
    ];

    const message = buildAssistantMessage(events, "run-legacy-occurrences");
    const toolCalls = (message?.content ?? []).filter(
      (part: { type: string }) => part.type === "tool-call",
    );

    expect(toolCalls).toHaveLength(2);
    expect(toolCalls).toMatchObject([
      { toolCallId: "same-id", result: "first result" },
      { toolCallId: "same-id", result: "second result" },
    ]);
  });

  it("leaves a legacy result unresolved when repeated starts are both pending", () => {
    const input = { sql: "select 1" };
    const events: RunEvent[] = [
      {
        seq: 0,
        event: { type: "tool_start", id: "same-id", tool: "query", input },
      },
      {
        seq: 1,
        event: { type: "tool_start", id: "same-id", tool: "query", input },
      },
      {
        seq: 2,
        event: {
          type: "tool_done",
          id: "same-id",
          tool: "query",
          input,
          result: "Completed retried query",
        },
      },
    ];

    const message = buildAssistantMessage(
      events,
      "run-ambiguous-legacy-result",
    );
    const toolCalls = (message?.content ?? []).filter(
      (part: { type: string }) => part.type === "tool-call",
    );

    expect(toolCalls).toHaveLength(2);
    expect(toolCalls).toMatchObject([
      { result: INTERRUPTED_TOOL_RESULT_MARKER, outcome: "unknown" },
      { result: INTERRUPTED_TOOL_RESULT_MARKER, outcome: "unknown" },
    ]);
  });

  it("attaches a step-identified result to its unique legacy start", () => {
    const events: RunEvent[] = [
      {
        seq: 0,
        event: {
          type: "tool_start",
          id: "legacy-id",
          tool: "query",
          input: { sql: "select 1" },
        },
      },
      {
        seq: 1,
        event: {
          type: "tool_done",
          id: "resumed-id",
          executionStepId: "stable-step",
          tool: "query",
          input: { sql: "select 1" },
          result: "saved result",
        },
      },
    ];

    const message = buildAssistantMessage(events, "run-legacy-step-result");
    const toolCalls = (message?.content ?? []).filter(
      (part: { type: string }) => part.type === "tool-call",
    );

    expect(toolCalls).toHaveLength(1);
    expect(toolCalls[0]).toMatchObject({
      toolCallId: "legacy-id",
      executionStepId: "stable-step",
      result: "saved result",
    });
  });

  it("leaves a step-identified result unresolved when multiple legacy starts match", () => {
    const input = { sql: "select 1" };
    const events: RunEvent[] = [
      {
        seq: 0,
        event: {
          type: "tool_start",
          id: "legacy-first",
          tool: "query",
          input,
        },
      },
      {
        seq: 1,
        event: {
          type: "tool_start",
          id: "legacy-second",
          tool: "query",
          input,
        },
      },
      {
        seq: 2,
        event: {
          type: "tool_done",
          executionStepId: "unmatched-step",
          tool: "query",
          input,
          result: "ambiguous result",
        },
      },
    ];

    const message = buildAssistantMessage(events, "run-ambiguous-legacy-step");
    const toolCalls = (message?.content ?? []).filter(
      (part: { type: string }) => part.type === "tool-call",
    );

    expect(toolCalls).toHaveLength(2);
    expect(toolCalls.map((part: { outcome?: string }) => part.outcome)).toEqual(
      ["unknown", "unknown"],
    );
  });

  it("keeps two cards when one id is reused across different tools", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "tool_start", id: "dup", tool: "query" } },
      {
        seq: 1,
        event: { type: "tool_done", id: "dup", tool: "query", result: "1" },
      },
      { seq: 2, event: { type: "tool_start", id: "dup", tool: "write" } },
      {
        seq: 3,
        event: { type: "tool_done", id: "dup", tool: "write", result: "ok" },
      },
    ];

    const message = buildAssistantMessage(events, "run-id-reuse");
    const toolCalls = (message?.content ?? []).filter(
      (part: { type: string }) => part.type === "tool-call",
    );

    expect(toolCalls).toHaveLength(2);
  });

  it("keeps calls with a reused provider id when their inputs differ", () => {
    const events: RunEvent[] = [
      {
        seq: 0,
        event: {
          type: "tool_start",
          id: "reused",
          tool: "query",
          input: { id: "first" },
        },
      },
      {
        seq: 1,
        event: {
          type: "tool_done",
          id: "reused",
          tool: "query",
          input: { id: "first" },
          result: "first result",
        },
      },
      {
        seq: 2,
        event: {
          type: "tool_start",
          id: "reused",
          tool: "query",
          input: { id: "second" },
        },
      },
      {
        seq: 3,
        event: {
          type: "tool_done",
          id: "reused",
          tool: "query",
          input: { id: "second" },
          result: "second result",
        },
      },
    ];

    const message = buildAssistantMessage(events, "run-id-reuse");
    const toolCalls = (message?.content ?? []).filter(
      (part: { type: string }) => part.type === "tool-call",
    );

    expect(toolCalls).toHaveLength(2);
    expect(toolCalls).toMatchObject([
      { args: { id: "first" }, result: "first result" },
      { args: { id: "second" }, result: "second result" },
    ]);
  });

  it("clears rejected draft text while preserving completed tool results", () => {
    const events: RunEvent[] = [
      {
        seq: 0,
        event: {
          type: "tool_start",
          tool: "query",
          input: { sql: "select 1" },
        },
      },
      { seq: 1, event: { type: "tool_done", tool: "query", result: "1" } },
      { seq: 2, event: { type: "text", text: "Rejected draft" } },
      { seq: 3, event: { type: "clear" } },
      { seq: 4, event: { type: "text", text: "Corrected answer" } },
    ];

    const message = buildAssistantMessage(events, "run-clear");

    expect(message?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "query",
        result: "1",
      }),
      { type: "text", text: "Corrected answer" },
    ]);
  });

  it("keeps narration from before the last completed tool call", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "text", text: "Checked the schema." } },
      {
        seq: 1,
        event: {
          type: "tool_start",
          tool: "query",
          input: { sql: "select 1" },
        },
      },
      { seq: 2, event: { type: "tool_done", tool: "query", result: "1" } },
      { seq: 3, event: { type: "text", text: "Rejected draft" } },
      { seq: 4, event: { type: "clear" } },
      { seq: 5, event: { type: "text", text: "Corrected answer" } },
    ];

    const message = buildAssistantMessage(events, "run-clear-scoped");

    expect(message?.content).toEqual([
      { type: "text", text: "Checked the schema." },
      expect.objectContaining({
        type: "tool-call",
        toolName: "query",
        result: "1",
      }),
      { type: "text", text: "Corrected answer" },
    ]);
  });

  it("clears all rejected text across completed tools when requested", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "text", text: "Rejected earlier text" } },
      {
        seq: 1,
        event: {
          type: "tool_start",
          tool: "query",
          input: { sql: "select 1" },
        },
      },
      { seq: 2, event: { type: "tool_done", tool: "query", result: "1" } },
      { seq: 3, event: { type: "text", text: "Rejected later text" } },
      { seq: 4, event: { type: "clear", allText: true } },
      { seq: 5, event: { type: "text", text: "Corrected answer" } },
    ];
    expect(buildAssistantMessage(events, "run-clear-all")?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "query",
        result: "1",
      }),
      { type: "text", text: "Corrected answer" },
    ]);
  });

  it("ignores a trailing clear so a rebuild cannot wipe the transcript", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "text", text: "Here is the answer" } },
      { seq: 1, event: { type: "clear" } },
    ];

    const message = buildAssistantMessage(events, "run-trailing-clear");

    expect(message?.content).toEqual([
      { type: "text", text: "Here is the answer" },
    ]);
  });

  it("ignores a whole trailing run of clears, not just the last one", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "text", text: "Here is the answer" } },
      { seq: 1, event: { type: "clear" } },
      { seq: 2, event: { type: "clear" } },
      { seq: 3, event: { type: "clear" } },
    ];

    const message = buildAssistantMessage(events, "run-trailing-clear-streak");

    expect(message?.content).toEqual([
      { type: "text", text: "Here is the answer" },
    ]);
  });

  it("still persists an assistant message after a trailing clear streak", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "text", text: "Partial answer" } },
      { seq: 1, event: { type: "clear" } },
      { seq: 2, event: { type: "clear" } },
    ];

    expect(buildAssistantMessage(events, "run-no-reply")).not.toBeNull();
  });

  it("applies a clear that is followed by more content", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "text", text: "Discarded draft" } },
      { seq: 1, event: { type: "clear" } },
      { seq: 2, event: { type: "clear" } },
      { seq: 3, event: { type: "text", text: "Real answer" } },
    ];

    const message = buildAssistantMessage(events, "run-mid-clear");

    expect(message?.content).toEqual([{ type: "text", text: "Real answer" }]);
  });

  it("rebuilds streamed thinking as persisted reasoning parts", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "thinking", text: "First, " } },
      { seq: 1, event: { type: "thinking", text: "inspect state." } },
      { seq: 2, event: { type: "text", text: "Done." } },
    ];

    const message = buildAssistantMessage(events, "run-thinking");

    expect(message?.content).toEqual([
      { type: "reasoning", text: "First, inspect state." },
      { type: "text", text: "Done." },
    ]);
  });

  it("clears rejected draft reasoning on retry", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "thinking", text: "bad reasoning" } },
      { seq: 1, event: { type: "clear" } },
      { seq: 2, event: { type: "thinking", text: "correct reasoning" } },
      { seq: 3, event: { type: "text", text: "Corrected answer" } },
    ];

    const message = buildAssistantMessage(events, "run-clear-thinking");

    expect(message?.content).toEqual([
      { type: "reasoning", text: "correct reasoning" },
      { type: "text", text: "Corrected answer" },
    ]);
  });

  it("persists partial output from internal continuation boundaries", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "text", text: "partial answer" } },
      { seq: 1, event: { type: "auto_continue", reason: "run_timeout" } },
    ];

    const message = buildAssistantMessage(events, "run-timeout", {
      suppressInternalContinuation: true,
      turnId: "turn-timeout",
    });

    expect(message?.content).toEqual([
      { type: "text", text: "partial answer" },
    ]);
    expect(message?.metadata).toMatchObject({
      runId: "run-timeout",
      custom: {
        turnId: "turn-timeout",
        foldedRunIds: ["run-timeout"],
        continued: true,
      },
    });
  });

  it("separates text blocks across an auto-continue boundary", () => {
    const message = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "First block ends here." } },
        { seq: 1, event: { type: "auto_continue", reason: "run_timeout" } },
        { seq: 2, event: { type: "text", text: "Second block starts here." } },
      ],
      "run-sep",
    );

    expect(message?.content).toEqual([
      {
        type: "text",
        text: "First block ends here.\n\nSecond block starts here.",
      },
    ]);
  });

  it("does not carry the separator past reasoning that follows auto-continue", () => {
    const message = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "First." } },
        { seq: 1, event: { type: "auto_continue", reason: "run_timeout" } },
        { seq: 2, event: { type: "thinking", text: "hmm" } },
        { seq: 3, event: { type: "text", text: "Second " } },
        { seq: 4, event: { type: "text", text: "block." } },
      ],
      "run-sep2",
    );

    expect(message?.content).toEqual([
      { type: "text", text: "First." },
      { type: "reasoning", text: "hmm" },
      { type: "text", text: "Second block." },
    ]);
  });

  it("persists partial output from suppressed loop-limit boundaries", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "text", text: "partial answer" } },
      { seq: 1, event: { type: "loop_limit", maxIterations: 50 } },
    ];

    const message = buildAssistantMessage(events, "run-loop-limit", {
      suppressInternalContinuation: true,
      turnId: "turn-loop-limit",
    });

    expect(message?.content).toEqual([
      { type: "text", text: "partial answer" },
    ]);
    expect(message?.metadata).toMatchObject({
      custom: {
        turnId: "turn-loop-limit",
        foldedRunIds: ["run-loop-limit"],
        continued: true,
      },
    });
  });

  it("scopes rebuilt tool call ids by run id", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: { type: "tool_start", tool: "search", input: { q: "logs" } },
        },
        {
          seq: 1,
          event: { type: "tool_done", tool: "search", result: "found" },
        },
      ],
      "run-tools",
      { turnId: "turn-tools" },
    );

    expect(message?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "run-tools:tc_1",
        toolName: "search",
        result: "found",
      }),
    ]);
  });

  it("preserves stable tool call ids and pairs parallel same-name results by id", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            id: "search-call-1",
            tool: "search",
            input: { q: "first" },
          },
        },
        {
          seq: 1,
          event: {
            type: "tool_start",
            id: "search-call-2",
            tool: "search",
            input: { q: "second" },
          },
        },
        {
          seq: 2,
          event: {
            type: "tool_done",
            id: "search-call-1",
            tool: "search",
            result: "first result",
          },
        },
        {
          seq: 3,
          event: {
            type: "tool_done",
            id: "search-call-2",
            tool: "search",
            result: "second result",
          },
        },
      ],
      "run-parallel-tools",
    );

    expect(message?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "search-call-1",
        args: { q: "first" },
        result: "first result",
      }),
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "search-call-2",
        args: { q: "second" },
        result: "second result",
      }),
    ]);
  });

  it("persists the approval affordance after a gated tool pauses", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            id: "create-builder-branch-call",
            tool: "create-builder-branch",
            input: {
              projectId: "project-1",
              branchName: "remove-trash-icon",
              prompt: "Remove the trash can icon from the request queue",
            },
          },
        },
        {
          seq: 1,
          event: {
            type: "approval_required",
            tool: "create-builder-branch",
            toolCallId: "create-builder-branch-call",
            approvalKey: "create-builder-branch:approval",
            input: {
              projectId: "project-1",
              branchName: "remove-trash-icon",
              prompt: "Remove the trash can icon from the request queue",
            },
          },
        },
        {
          seq: 2,
          event: {
            type: "tool_done",
            id: "create-builder-branch-call",
            tool: "create-builder-branch",
            result:
              'Awaiting human approval to run "create-builder-branch". ' +
              "This action did NOT execute.",
            approvalPause: true,
          },
        },
      ],
      "run-create-builder-branch-approval",
    );

    expect(message?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "create-builder-branch",
        approvalPause: true,
        result:
          'Awaiting human approval to run "create-builder-branch". ' +
          "This action did NOT execute.",
        approval: {
          approvalKey: approvalKeyForHistory("create-builder-branch:approval"),
        },
      }),
    ]);
  });

  it("reconstructs private approval only from a server grant id", () => {
    const askId = "agent-tool-approval-11111111-2222-4333-8444-555555555555";
    const events = [
      {
        seq: 0,
        event: {
          type: "tool_start" as const,
          id: "private-call",
          tool: "send-email",
          input: {},
          executionStepId: "model-step:input-derived",
          inputFingerprint: "input-derived-fingerprint",
          omitFromPersistedHistory: true as const,
        },
      },
      {
        seq: 1,
        event: {
          type: "approval_required" as const,
          tool: "send-email",
          toolCallId: "private-call",
          input: {},
          approvalKey: "[Private approval unavailable]",
          askId,
          omitFromPersistedHistory: true as const,
        },
      },
      {
        seq: 2,
        event: {
          type: "tool_done" as const,
          id: "private-call",
          tool: "send-email",
          input: {},
          executionStepId: "model-step:input-derived",
          inputFingerprint: "input-derived-fingerprint",
          result: "[Private content omitted]",
          approvalPause: true,
          omitFromPersistedHistory: true as const,
        },
      },
    ];
    const resumed = buildAssistantMessage(events, "run-private-approval");
    expect(resumed?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        approval: { approvalKey: askId, askId },
      }),
    ]);
    expect(JSON.stringify(resumed)).not.toContain("model-step:input-derived");
    expect(JSON.stringify(resumed)).not.toContain("input-derived-fingerprint");
    const missingId = buildAssistantMessage(
      events.map((item) =>
        item.seq === 1
          ? { ...item, event: { ...item.event, askId: undefined } }
          : item,
      ),
      "run-private-approval-no-id",
    );
    expect(missingId?.content).toEqual([
      expect.objectContaining({ type: "tool-call" }),
    ]);
    expect(missingId?.content[0]).not.toHaveProperty("approval");
  });

  it.each([
    { boundary: "start", startPrivate: true, donePrivate: false },
    { boundary: "completion", startPrivate: false, donePrivate: true },
  ])(
    "removes identity metadata when $boundary marks a tool private",
    ({ startPrivate, donePrivate }) => {
      const message = buildAssistantMessage(
        [
          {
            seq: 0,
            event: {
              type: "tool_start",
              id: "call-1",
              tool: "private-write",
              input: { secret: "private-input-sentinel" },
              executionStepId: "model-step:input-derived",
              inputFingerprint: "input-derived-fingerprint",
              ...(startPrivate
                ? { omitFromPersistedHistory: true as const }
                : {}),
            },
          },
          {
            seq: 1,
            event: {
              type: "tool_done",
              id: "call-1",
              tool: "private-write",
              input: { secret: "private-input-sentinel" },
              result: "private result",
              executionStepId: "model-step:input-derived",
              inputFingerprint: "input-derived-fingerprint",
              ...(donePrivate
                ? { omitFromPersistedHistory: true as const }
                : {}),
            },
          },
        ],
        "run-private-completion",
      );
      const stored = JSON.stringify(message);
      expect(stored).not.toContain("private result");
      expect(stored).not.toContain("private-input-sentinel");
      expect(stored).not.toContain("model-step:input-derived");
      expect(stored).not.toContain("input-derived-fingerprint");
    },
  );

  it("reconstructs the approval pause from legacy journals", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            id: "send-email-call",
            tool: "send-email",
            input: { to: "first@example.test" },
          },
        },
        {
          seq: 1,
          event: {
            type: "approval_required",
            tool: "send-email",
            toolCallId: "send-email-call",
            approvalKey: 'send-email:{"to":"first@example.test"}',
            input: { to: "first@example.test" },
          },
        },
        {
          seq: 2,
          event: {
            type: "tool_done",
            id: "send-email-call",
            tool: "send-email",
            result: "Awaiting human approval.",
          },
        },
      ],
      "run-legacy-send-email-approval",
    );

    expect(message?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "send-email",
        approvalPause: true,
        approval: {
          approvalKey: approvalKeyForHistory(
            'send-email:{"to":"first@example.test"}',
          ),
        },
      }),
    ]);
  });

  it("keeps an explicit completion marker authoritative over approval_required", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            id: "send-email-call",
            tool: "send-email",
            input: { to: "first@example.test" },
          },
        },
        {
          seq: 1,
          event: {
            type: "approval_required",
            tool: "send-email",
            toolCallId: "send-email-call",
            approvalKey: 'send-email:{"to":"first@example.test"}',
            input: { to: "first@example.test" },
          },
        },
        {
          seq: 2,
          event: {
            type: "tool_done",
            id: "send-email-call",
            tool: "send-email",
            result: "The call completed after replay.",
            approvalPause: false,
          },
        },
      ],
      "run-replayed-send-email",
    );

    const [part] = message?.content ?? [];
    expect(part).toMatchObject({
      type: "tool-call",
      toolName: "send-email",
      result: "The call completed after replay.",
    });
    expect(part).not.toHaveProperty("approvalPause");
    expect(part).not.toHaveProperty("approval");
  });

  it("does not attach a reader-local approval to a call with different input", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            tool: "send-email",
            input: { to: "first@example.test" },
          },
        },
        {
          seq: 1,
          event: {
            type: "approval_required",
            tool: "send-email",
            toolCallId: "server-call-1",
            approvalKey: "send-email:second",
            input: { to: "second@example.test" },
          },
        },
      ],
      "run-reader-local-approval",
    );

    expect(message?.content).toHaveLength(1);
    expect(message?.content[0]).toMatchObject({
      type: "tool-call",
      toolCallId: "run-reader-local-approval:tc_1",
      toolName: "send-email",
    });
    expect(message?.content[0]?.approval).toBeUndefined();
  });

  it("persists per-call-only approval policy when rebuilding thread history", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            id: "send-email-call",
            tool: "send-email",
            input: { to: "person@example.com" },
          },
        },
        {
          seq: 1,
          event: {
            type: "approval_required",
            tool: "send-email",
            toolCallId: "send-email-call",
            approvalKey: "send-email:approval",
            allowPersistentApproval: false,
          },
        },
      ],
      "run-send-email-approval",
    );

    expect(message?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "send-email",
        approval: {
          approvalKey: approvalKeyForHistory("send-email:approval"),
          allowPersistentApproval: false,
        },
      }),
    ]);
  });

  it("falls back to legacy name matching when a done id has no matching start", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            tool: "search",
            input: { q: "legacy" },
          },
        },
        {
          seq: 1,
          event: {
            type: "tool_done",
            id: "new-server-id",
            tool: "search",
            result: "legacy result",
          },
        },
      ],
      "run-legacy-tool",
    );

    expect(message?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "run-legacy-tool:tc_1",
        result: "legacy result",
      }),
    ]);
  });

  it("settles unresolved tool calls on terminal rebuilt messages", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            tool: "save-analysis",
            input: { id: "stale-analysis" },
          },
        },
        { seq: 1, event: { type: "done" } },
      ],
      "run-stale-tool",
      { turnId: "turn-stale-tool" },
    );

    expect(message?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "save-analysis",
        result: "Interrupted before this tool returned a result.",
      }),
    ]);
  });

  it("keeps a user-stopped rebuilt message neutral", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            tool: "save-analysis",
            input: { id: "stopped-analysis" },
          },
        },
        { seq: 1, event: { type: "done", reason: "user" } },
      ],
      "run-user-stop",
      { turnId: "turn-user-stop" },
    );

    expect(message).toMatchObject({
      status: { type: "complete", reason: "stop" },
      metadata: { custom: { userStopped: true } },
    });
    expect(message?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "save-analysis",
        result: "",
      }),
    ]);
    expect(message?.content[0]).not.toHaveProperty("outcome");
  });

  it("keeps unresolved tool calls pending at internal continuation boundaries", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            tool: "save-analysis",
            input: { id: "continuing-analysis" },
          },
        },
        { seq: 1, event: { type: "auto_continue", reason: "run_timeout" } },
      ],
      "run-continuing-tool",
      { suppressInternalContinuation: true, turnId: "turn-continuing-tool" },
    );

    expect(message?.content).toEqual([
      expect.not.objectContaining({ result: expect.any(String) }),
    ]);
    expect(message?.metadata).toMatchObject({
      custom: { continued: true },
    });
  });

  it("folds a truncated gateway stream by its code, not its sentence", () => {
    for (const error of [
      "Builder gateway stream ended without a stop event",
      "AI features aren't available on this site right now.",
    ]) {
      const message = buildAssistantMessage(
        [
          { seq: 0, event: { type: "text", text: "partial answer" } },
          {
            seq: 1,
            event: {
              type: "error",
              error,
              errorCode: "builder_gateway_stream_ended",
            },
          },
        ],
        "run-stream-ended",
        { suppressInternalContinuation: true, turnId: "turn-stream-ended" },
      );

      expect(message?.content).toEqual([
        { type: "text", text: "partial answer" },
      ]);
      expect(message?.metadata).toMatchObject({
        custom: { continued: true },
      });
    }
  });

  it("folds the gateway internal-error envelope by its code, not its sentence", () => {
    for (const error of [
      "Sorry, we ran into an issue processing your request. ERROR ID: bebaeb5da13441539790834b63ff955a",
      "AI features aren't available on this site right now.",
    ]) {
      const message = buildAssistantMessage(
        [
          { seq: 0, event: { type: "text", text: "partial answer" } },
          {
            seq: 1,
            event: {
              type: "error",
              error,
              errorCode: "builder_gateway_internal_error",
            },
          },
        ],
        "run-gateway-internal",
        { suppressInternalContinuation: true, turnId: "turn-gateway-internal" },
      );

      expect(message?.content).toEqual([
        { type: "text", text: "partial answer" },
      ]);
      expect(message?.metadata).toMatchObject({
        custom: { continued: true },
      });
    }
  });

  it("keeps a breaker stop that preserved its underlying transient code", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "error",
            error:
              "Sorry, we ran into an issue processing your request. ERROR ID: bebaeb5da13441539790834b63ff955a\n\nThis failed 2 times in a row without making any progress, so I stopped instead of retrying again.",
            errorCode: "builder_gateway_internal_error",
            recoverable: false,
          },
        },
      ],
      "run-no-progress-breaker",
      {
        suppressInternalContinuation: true,
        turnId: "turn-no-progress-breaker",
      },
    );

    expect(message?.status).toEqual({ type: "incomplete", reason: "error" });
    expect(message?.metadata?.custom?.continued).toBeUndefined();
    expect(message?.metadata?.custom?.runError).toMatchObject({
      errorCode: "builder_gateway_internal_error",
      details: expect.stringContaining(
        "ERROR ID: bebaeb5da13441539790834b63ff955a",
      ),
    });
  });

  it("keeps an invalid request with timeout wording visible at continuation boundaries", () => {
    const message = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "partial answer" } },
        {
          seq: 1,
          event: {
            type: "error",
            error: "Invalid request timed out",
            errorCode: "invalid_request",
            providerRetryable: false,
          },
        },
      ],
      "run-invalid-request",
      {
        suppressInternalContinuation: true,
        turnId: "turn-invalid-request",
      },
    );

    expect(message?.status).toEqual({ type: "incomplete", reason: "error" });
    expect(message?.metadata?.custom?.continued).toBeUndefined();
    expect(message?.content).toEqual([
      {
        type: "text",
        text: "partial answer\n\nError: The model provider rejected this request as malformed, so it was not retried. Retry, or start a new chat if it keeps happening.",
      },
    ]);
  });

  it("ignores the engine's retry verdict when deciding continuation boundaries", () => {
    const message = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "partial answer" } },
        {
          seq: 1,
          event: {
            type: "error",
            error: "AI features aren't available on this site right now.",
            errorCode: "too_many_concurrent_requests",
            providerRetryable: true,
          },
        },
      ],
      "run-throttled",
      { suppressInternalContinuation: true, turnId: "turn-throttled" },
    );

    expect(message?.metadata).toMatchObject({ custom: { continued: true } });

    const unlisted = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "partial answer" } },
        {
          seq: 1,
          event: {
            type: "error",
            error: "AI features aren't available on this site right now.",
            errorCode: "upstream_unavailable",
            providerRetryable: true,
          },
        },
      ],
      "run-unlisted-throttle",
      {
        suppressInternalContinuation: true,
        turnId: "turn-unlisted-throttle",
      },
    );

    expect(unlisted?.status).toEqual({ type: "incomplete", reason: "error" });
    expect(unlisted?.metadata.custom).not.toHaveProperty("continued");
  });

  it("persists partial output from recoverable gateway errors when suppressed", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "text", text: "checking..." } },
      {
        seq: 1,
        event: {
          type: "error",
          error: "Builder gateway timed out after 45s",
          errorCode: "builder_gateway_timeout",
        },
      },
    ];

    const message = buildAssistantMessage(events, "run-gateway-timeout", {
      suppressInternalContinuation: true,
      turnId: "turn-gateway-timeout",
    });

    expect(message?.content).toEqual([{ type: "text", text: "checking..." }]);
    expect(message?.metadata).toMatchObject({
      custom: {
        turnId: "turn-gateway-timeout",
        foldedRunIds: ["run-gateway-timeout"],
        continued: true,
      },
    });
  });

  it("persists bare gateway stop errors when continuation errors are suppressed", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "text", text: "checking..." } },
      {
        seq: 1,
        event: {
          type: "error",
          error: "Gateway error (no detail)",
          errorCode: "builder_gateway_error",
          recoverable: true,
        },
      },
    ];

    const message = buildAssistantMessage(events, "run-gateway-error", {
      suppressInternalContinuation: true,
    });

    expect(message?.content).toEqual([
      {
        type: "text",
        text:
          "checking...\n\nError: The model gateway returned no error details and the chat couldn't recover. " +
          "Wait a moment and retry, or start a new chat if it keeps happening.\n\n" +
          "[Start new chat](agent-native:new-chat)",
      },
    ]);
    expect(message?.status).toEqual({ type: "incomplete", reason: "error" });
    expect(
      (message?.metadata.custom as { runError?: { details?: string } })
        ?.runError?.details,
    ).toBe("Gateway error (no detail)");
  });

  it("never persists a raw provider connection dump as user-visible text", () => {
    const rawSslError =
      "write EPROTO 140:error:1417C0C7:SSL routines:tls_process_client_certificate:" +
      "sslv3 alert bad certificate:../ssl/record/rec_layer_s3.c:1584:SSL alert number 42";
    const events: RunEvent[] = [
      { seq: 0, event: { type: "text", text: "switching provider..." } },
      {
        seq: 1,
        event: {
          type: "error",
          error: rawSslError,
          errorCode: "provider_network_error",
        },
      },
    ];

    const message = buildAssistantMessage(events, "run-ssl-alert");

    const textPart = message?.content.find((part) => part.type === "text");
    expect(textPart?.text).toBe(
      "switching provider...\n\nError: The model provider could not be reached. Check your connection and retry.",
    );
    expect(textPart?.text).not.toContain(rawSslError);
    expect(
      (message?.metadata.custom as { runError?: { details?: string } })
        ?.runError?.details,
    ).toBe(rawSslError);
  });

  it("persists recoverable errors by default for non-continuation server paths", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "text", text: "checking..." } },
      {
        seq: 1,
        event: {
          type: "error",
          error: "Builder gateway timed out after 45s",
          errorCode: "builder_gateway_timeout",
        },
      },
    ];

    const message = buildAssistantMessage(events, "run-gateway-timeout");

    expect(message?.content).toEqual([
      {
        type: "text",
        text: "checking...\n\nError: Builder gateway timed out after 45s",
      },
    ]);
    expect(message?.status).toEqual({ type: "incomplete", reason: "error" });
  });

  it("keeps missing-provider setup metadata without adding a generic error body", () => {
    const events: RunEvent[] = [
      { seq: 0, event: { type: "text", text: "checking..." } },
      {
        seq: 1,
        event: {
          type: "error",
          error: "Missing API key",
          errorCode: "missing_api_key",
        },
      },
    ];

    const message = buildAssistantMessage(events, "run-missing-key");

    expect(message?.content).toEqual([
      {
        type: "text",
        text: "checking...",
      },
    ]);
    expect(message?.status).toEqual({ type: "incomplete", reason: "error" });
    expect(message?.metadata.custom).toMatchObject({
      runError: {
        errorCode: "missing_api_key",
        message:
          "No LLM provider is connected. Open Settings > Agent > AI providers, then connect Builder.io or add a provider key.",
      },
    });
  });

  it("replaces a non-terminal partial assistant message for the same run", () => {
    const finalMessage = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "I can see there are " } },
        { seq: 1, event: { type: "text", text: "12 matching emails." } },
        { seq: 2, event: { type: "done" } },
      ],
      "run-archive",
    );
    expect(finalMessage).not.toBeNull();

    const repo = {
      messages: [
        {
          message: {
            id: "user-1",
            role: "user",
            content: [{ type: "text", text: "archive them" }],
          },
          parentId: null,
        },
        {
          message: {
            id: "assistant-partial",
            role: "assistant",
            content: [{ type: "text", text: "I can see there are " }],
            status: { type: "running" },
            metadata: { custom: { runId: "run-archive" } },
          },
          parentId: "user-1",
        },
      ],
    };

    const updated = upsertAssistantMessage(repo, finalMessage!);

    expect(updated.messages).toHaveLength(2);
    expect(updated.messages[1].parentId).toBe("user-1");
    expect(updated.messages[1].message).toMatchObject({
      id: "server-run-archive",
      role: "assistant",
      content: [
        { type: "text", text: "I can see there are 12 matching emails." },
      ],
      status: { type: "complete", reason: "stop" },
      metadata: { runId: "run-archive" },
    });
  });

  it("does not duplicate when the frontend already saved the final same-run message", () => {
    const finalMessage = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "Done." } },
        { seq: 1, event: { type: "done" } },
      ],
      "run-done",
    );
    expect(finalMessage).not.toBeNull();

    const repo = {
      messages: [
        {
          id: "user-1",
          role: "user",
          content: [{ type: "text", text: "do it" }],
        },
        {
          id: "client-run-done",
          role: "assistant",
          content: [{ type: "text", text: "Done." }],
          status: { type: "complete", reason: "stop" },
          metadata: { custom: { runId: "run-done" } },
        },
      ],
    };

    const updated = upsertAssistantMessage(repo, finalMessage!);

    expect(updated.messages).toHaveLength(2);
    expect(updated.messages[1].message).toMatchObject({
      id: "server-run-done",
      role: "assistant",
      content: [{ type: "text", text: "Done." }],
      status: { type: "complete", reason: "stop" },
      metadata: { runId: "run-done" },
    });
  });

  it("appends when the last assistant belongs to a different completed run", () => {
    const finalMessage = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "New answer." } },
        { seq: 1, event: { type: "done" } },
      ],
      "run-new",
    );
    expect(finalMessage).not.toBeNull();

    const repo = {
      messages: [
        {
          id: "server-run-old",
          role: "assistant",
          content: [{ type: "text", text: "Old answer." }],
          status: { type: "complete", reason: "stop" },
          metadata: { runId: "run-old" },
        },
      ],
    };

    const updated = upsertAssistantMessage(repo, finalMessage!);

    expect(updated.messages).toHaveLength(2);
    expect(updated.messages[1].message).toMatchObject({
      id: "server-run-new",
      content: [{ type: "text", text: "New answer." }],
    });
  });

  it("preserves an explicit root parent when appending an assistant message", () => {
    const finalMessage = buildAssistantMessage(
      [{ seq: 0, event: { type: "text", text: "Root answer." } }],
      "run-root",
    );
    expect(finalMessage).not.toBeNull();

    const updated = upsertAssistantMessage(
      {
        messages: [
          {
            id: "assistant-old",
            role: "assistant",
            content: [{ type: "text", text: "Old answer." }],
            status: { type: "complete", reason: "stop" },
          },
        ],
      },
      finalMessage!,
      null,
    );

    expect(updated.messages).toHaveLength(2);
    expect(updated.messages[1].parentId).toBeNull();
  });

  it("keeps the prior answer when a regeneration targets the same user branch", () => {
    const regenerated = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "Regenerated answer." } },
        { seq: 1, event: { type: "done" } },
      ],
      "run-regenerated",
      { turnId: "turn-regenerated" },
    );
    expect(regenerated).not.toBeNull();

    const updated = foldAssistantTurn(
      {
        messages: [
          {
            message: {
              id: "user-1",
              role: "user",
              content: [{ type: "text", text: "try again" }],
            },
            parentId: null,
          },
          {
            message: {
              id: "assistant-original",
              role: "assistant",
              content: [{ type: "text", text: "Original answer." }],
              status: { type: "complete", reason: "stop" },
            },
            parentId: "user-1",
          },
        ],
      },
      regenerated!,
      {
        turnId: "turn-regenerated",
        runId: "run-regenerated",
        parentId: "user-1",
      },
    );

    expect(updated.messages).toHaveLength(3);
    expect(updated.messages[1].message.content).toEqual([
      { type: "text", text: "Original answer." },
    ]);
    expect(updated.messages[2]).toMatchObject({
      parentId: "user-1",
      message: {
        content: [{ type: "text", text: "Regenerated answer." }],
      },
    });
  });

  it("does not replace a completed different-run answer with a prefix-matching recovery answer", () => {
    const finalMessage = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "text",
            text: "Let me start a subagent to analyze the data. Finished.",
          },
        },
        { seq: 1, event: { type: "done" } },
      ],
      "run-new",
    );
    expect(finalMessage).not.toBeNull();

    const repo = {
      messages: [
        {
          id: "server-run-old",
          role: "assistant",
          content: [
            {
              type: "text",
              text: "Let me start a subagent to analyze the data.",
            },
          ],
          status: { type: "complete", reason: "stop" },
          metadata: { runId: "run-old" },
        },
      ],
    };

    const updated = upsertAssistantMessage(repo, finalMessage!);

    expect(updated.messages).toHaveLength(2);
    expect(updated.messages[0].message).toMatchObject({
      metadata: { runId: "run-old" },
    });
    expect(updated.messages[1].message).toMatchObject({
      id: "server-run-new",
      content: [
        {
          type: "text",
          text: "Let me start a subagent to analyze the data. Finished.",
        },
      ],
    });
  });

  it("folds continuation chunks for one logical turn into one durable assistant message", () => {
    const firstChunk = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "First chunk. " } },
        { seq: 1, event: { type: "auto_continue", reason: "run_timeout" } },
      ],
      "run-fold-1",
      {
        suppressInternalContinuation: true,
        turnId: "turn-fold",
        runDurationMs: 40_000,
      },
    );
    const secondChunk = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "Second chunk." } },
        { seq: 1, event: { type: "done" } },
      ],
      "run-fold-2",
      {
        suppressInternalContinuation: true,
        turnId: "turn-fold",
        runDurationMs: 15_000,
      },
    );
    expect(firstChunk).not.toBeNull();
    expect(secondChunk).not.toBeNull();

    let repo = foldAssistantTurn(
      {
        messages: [
          {
            message: {
              id: "user-1",
              role: "user",
              content: [{ type: "text", text: "finish this" }],
            },
            parentId: null,
          },
        ],
      },
      firstChunk!,
      { turnId: "turn-fold", runId: "run-fold-1" },
    );
    repo = foldAssistantTurn(repo, secondChunk!, {
      turnId: "turn-fold",
      runId: "run-fold-2",
    });

    expect(repo.messages).toHaveLength(2);
    expect(repo.messages[1].message.content).toEqual([
      { type: "text", text: "First chunk. Second chunk." },
    ]);
    expect(repo.messages[1].message.metadata).toMatchObject({
      runId: "run-fold-2",
      custom: {
        turnId: "turn-fold",
        foldedRunIds: ["run-fold-1", "run-fold-2"],
        agentNativeRunDurationMs: 55_000,
      },
    });
    expect(repo.messages[1].message.metadata.custom.continued).toBeUndefined();

    repo = foldAssistantTurn(repo, secondChunk!, {
      turnId: "turn-fold",
      runId: "run-fold-2",
    });
    expect(
      repo.messages[1].message.metadata.custom.agentNativeRunDurationMs,
    ).toBe(55_000);
  });

  it("keeps the latest run metadata when an earlier folded run is replayed", () => {
    const earlierRun = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "First attempt." } },
        {
          seq: 1,
          event: {
            type: "error",
            error: "The first attempt failed.",
            errorCode: "first_attempt_failed",
          },
        },
      ],
      "run-earlier",
      { turnId: "turn-replayed", runDurationMs: 40_000 },
    );
    const latestRun = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "Recovery succeeded." } },
        { seq: 1, event: { type: "done" } },
      ],
      "run-latest",
      { turnId: "turn-replayed", runDurationMs: 15_000 },
    );
    expect(earlierRun).not.toBeNull();
    expect(latestRun).not.toBeNull();

    let repo = foldAssistantTurn(
      {
        messages: [
          {
            message: {
              id: "user-replayed",
              role: "user",
              content: [{ type: "text", text: "try again" }],
            },
            parentId: null,
          },
        ],
      },
      earlierRun!,
      { turnId: "turn-replayed", runId: "run-earlier" },
    );
    repo = foldAssistantTurn(repo, latestRun!, {
      turnId: "turn-replayed",
      runId: "run-latest",
    });
    repo = foldAssistantTurn(repo, earlierRun!, {
      turnId: "turn-replayed",
      runId: "run-earlier",
    });

    const assistant = repo.messages[1].message;
    expect(assistant.content).toEqual([
      {
        type: "text",
        text: "First attempt.\n\nError: The first attempt failed.\n\nRecovery succeeded.",
      },
    ]);
    expect(assistant.status).toEqual({ type: "complete", reason: "stop" });
    expect(assistant.metadata).toMatchObject({
      runId: "run-latest",
      custom: {
        turnId: "turn-replayed",
        foldedRunIds: ["run-earlier", "run-latest"],
        agentNativeRunDurationMs: 55_000,
      },
    });
    expect(assistant.metadata.custom).not.toHaveProperty("runError");
  });

  it("does not let a verbose older replay replace the latest transcript", () => {
    const earlierRun = buildAssistantMessage(
      [
        {
          seq: 0,
          event: { type: "text", text: "Earlier attempt. ".repeat(20) },
        },
        { seq: 1, event: { type: "done" } },
      ],
      "run-earlier-replay",
      { turnId: "turn-older-replay" },
    );
    expect(earlierRun).not.toBeNull();

    const latest = {
      id: "assistant-latest-replay",
      role: "assistant",
      content: [{ type: "text", text: "Latest answer." }],
      status: { type: "complete", reason: "stop" },
      metadata: {
        runId: "run-latest-replay",
        custom: {
          turnId: "turn-older-replay",
          foldedRunIds: ["run-earlier-replay", "run-latest-replay"],
        },
      },
    };
    const repo = {
      messages: [
        {
          message: {
            id: "user-older-replay",
            role: "user",
            content: [{ type: "text", text: "try again" }],
          },
          parentId: null,
        },
        { message: latest, parentId: null },
      ],
    };

    const folded = foldAssistantTurn(repo, earlierRun!, {
      turnId: "turn-older-replay",
      runId: "run-earlier-replay",
    });

    expect(folded.messages[1].message).toMatchObject({
      content: [{ type: "text", text: "Latest answer." }],
      status: { type: "complete", reason: "stop" },
      metadata: { runId: "run-latest-replay" },
    });
  });

  it("replaces a saved prefix with its full turn journal without duplicates", () => {
    const earlierRun = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "First attempt." } },
        { seq: 1, event: { type: "done" } },
      ],
      "run-prefix",
      { turnId: "turn-prefix" },
    );
    const latestRun = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "Recovery succeeded." } },
        { seq: 1, event: { type: "done" } },
      ],
      "run-prefix-successor",
      { turnId: "turn-prefix" },
    );
    expect(earlierRun).not.toBeNull();
    expect(latestRun).not.toBeNull();

    const user = {
      message: {
        id: "user-prefix",
        role: "user",
        content: [{ type: "text", text: "try again" }],
      },
      parentId: null,
    };
    const savedPrefix = foldAssistantTurn({ messages: [user] }, earlierRun!, {
      turnId: "turn-prefix",
      runId: "run-prefix",
    });
    let fullTurn = foldAssistantTurn({ messages: [] }, earlierRun!, {
      turnId: "turn-prefix",
      runId: "run-prefix",
    });
    fullTurn = foldAssistantTurn(fullTurn, latestRun!, {
      turnId: "turn-prefix",
      runId: "run-prefix-successor",
    });

    const canonical = fullTurn.messages.at(-1).message;
    const updated = foldAssistantTurn(savedPrefix, canonical, {
      turnId: "turn-prefix",
      runId: "run-prefix-successor",
    });

    expect(updated.messages.at(-1).message.content).toEqual(canonical.content);
    expect(
      updated.messages.at(-1).message.metadata.custom.foldedRunIds,
    ).toEqual(["run-prefix", "run-prefix-successor"]);
  });

  it("keeps the latest continuation marker when an earlier run is replayed", () => {
    const earlierRunId = "run-earlier-continuation-replay";
    const continuingRunId = "run-current-continuation-replay";
    const earlierRun = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "First attempt." } },
        { seq: 1, event: { type: "done" } },
      ],
      earlierRunId,
      { turnId: "turn-continuation-replay" },
    );
    const continuingRun = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "Recovery is continuing." } },
        {
          seq: 1,
          event: {
            type: "error",
            error: "AI features aren't available on this site right now.",
            errorCode: "too_many_concurrent_requests",
          },
        },
      ],
      continuingRunId,
      {
        suppressInternalContinuation: true,
        turnId: "turn-continuation-replay",
      },
    );
    expect(continuingRun?.metadata?.custom?.continued).toBe(true);

    let repo = foldAssistantTurn(
      {
        messages: [
          {
            message: {
              id: "user-continuation-replay",
              role: "user",
              content: [{ type: "text", text: "try again" }],
            },
            parentId: null,
          },
        ],
      },
      earlierRun!,
      { turnId: "turn-continuation-replay", runId: earlierRunId },
    );
    repo = foldAssistantTurn(repo, continuingRun!, {
      turnId: "turn-continuation-replay",
      runId: continuingRunId,
    });
    repo = foldAssistantTurn(repo, earlierRun!, {
      turnId: "turn-continuation-replay",
      runId: earlierRunId,
    });

    expect(repo.messages[1].message.metadata?.runId).toBe(continuingRunId);
    expect(repo.messages[1].message.metadata?.custom).toMatchObject({
      continued: true,
      foldedRunIds: [earlierRunId, continuingRunId],
    });
  });

  it("replaces a paused tool call when its approved replay completes", () => {
    const toolCallId = "approved-release-call";
    const turnId = "turn-approved-release";
    const paused = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            id: toolCallId,
            tool: "accept-agentkit-release",
            input: { release: "agentkit-acceptance" },
          },
        },
        {
          seq: 1,
          event: {
            type: "approval_required",
            tool: "accept-agentkit-release",
            toolCallId,
            approvalKey: "accept-agentkit-release:approval",
            askId: "approval-1",
            input: { release: "agentkit-acceptance" },
          },
        },
        {
          seq: 2,
          event: {
            type: "tool_done",
            id: toolCallId,
            tool: "accept-agentkit-release",
            result: "Awaiting human approval. This action did NOT execute.",
            approvalPause: true,
          },
        },
      ],
      "run-approval-pause",
      { turnId },
    );
    const completed = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            id: toolCallId,
            tool: "accept-agentkit-release",
            input: { release: "agentkit-acceptance" },
          },
        },
        {
          seq: 1,
          event: {
            type: "tool_done",
            id: toolCallId,
            tool: "accept-agentkit-release",
            result: "Release accepted.",
            approvalPause: false,
            completedSideEffect: true,
          },
        },
        { seq: 2, event: { type: "done" } },
      ],
      "run-approved-replay",
      { turnId },
    );

    expect(paused).not.toBeNull();
    expect(completed).not.toBeNull();
    let repo = foldAssistantTurn({ messages: [] }, paused!, {
      turnId,
      runId: "run-approval-pause",
    });
    repo = foldAssistantTurn(repo, completed!, {
      turnId,
      runId: "run-approved-replay",
    });

    const toolCalls = repo.messages[0].message.content.filter(
      (part: any) => part.type === "tool-call",
    );
    expect(toolCalls).toHaveLength(1);
    expect(toolCalls[0]).toMatchObject({
      toolCallId,
      toolName: "accept-agentkit-release",
      args: { release: "agentkit-acceptance" },
      result: "Release accepted.",
      completedSideEffect: true,
    });
    expect(toolCalls[0]).not.toHaveProperty("approvalPause");
    expect(toolCalls[0]).not.toHaveProperty("approval");

    const differentCall = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "tool_start",
            id: toolCallId,
            tool: "accept-agentkit-release",
            input: { release: "different-release" },
          },
        },
        {
          seq: 1,
          event: {
            type: "tool_done",
            id: toolCallId,
            tool: "accept-agentkit-release",
            result: "Different release accepted.",
            approvalPause: false,
          },
        },
        { seq: 2, event: { type: "done" } },
      ],
      "run-different-release",
      { turnId },
    );
    const pausedRepo = foldAssistantTurn({ messages: [] }, paused!, {
      turnId,
      runId: "run-approval-pause",
    });
    const mismatchRepo = foldAssistantTurn(pausedRepo, differentCall!, {
      turnId,
      runId: "run-different-release",
    });
    const mismatchCalls = mismatchRepo.messages[0].message.content.filter(
      (part: any) => part.type === "tool-call",
    );

    expect(mismatchCalls).toHaveLength(2);
    expect(mismatchCalls[0]).toMatchObject({
      toolCallId,
      args: { release: "agentkit-acceptance" },
      approvalPause: true,
    });
    expect(mismatchCalls[1]).toMatchObject({
      toolCallId: `${toolCallId}__dedup_2`,
      args: { release: "different-release" },
      result: "Different release accepted.",
    });
  });

  it("replaces a paused call with its renewed approval pause", () => {
    const toolCallId = "approved-release-call";
    const turnId = "turn-approved-release";
    const input = { release: "agentkit-acceptance" };
    const makePausedMessage = (
      runId: string,
      askId: string,
      approvalKey: string,
    ) =>
      buildAssistantMessage(
        [
          {
            seq: 0,
            event: {
              type: "tool_start",
              id: toolCallId,
              tool: "accept-agentkit-release",
              input,
            },
          },
          {
            seq: 1,
            event: {
              type: "approval_required",
              tool: "accept-agentkit-release",
              toolCallId,
              approvalKey,
              askId,
              input,
            },
          },
          {
            seq: 2,
            event: {
              type: "tool_done",
              id: toolCallId,
              tool: "accept-agentkit-release",
              result: "Awaiting human approval. This action did NOT execute.",
              approvalPause: true,
            },
          },
        ],
        runId,
        { turnId },
      );
    const firstPause = makePausedMessage(
      "run-first-approval",
      "approval-first",
      "accept-agentkit-release:first-approval",
    );
    const renewedPause = makePausedMessage(
      "run-renewed-approval",
      "approval-renewed",
      "accept-agentkit-release:renewed-approval",
    );

    expect(firstPause).not.toBeNull();
    expect(renewedPause).not.toBeNull();
    const firstRepo = foldAssistantTurn({ messages: [] }, firstPause!, {
      turnId,
      runId: "run-first-approval",
    });
    const renewedRepo = foldAssistantTurn(firstRepo, renewedPause!, {
      turnId,
      runId: "run-renewed-approval",
    });
    const toolCalls = renewedRepo.messages[0].message.content.filter(
      (part: any) => part.type === "tool-call",
    );

    expect(toolCalls).toHaveLength(1);
    expect(toolCalls[0]).toMatchObject({
      toolCallId,
      approvalPause: true,
      approval: {
        askId: "approval-renewed",
        approvalKey: approvalKeyForHistory(
          "accept-agentkit-release:renewed-approval",
        ),
      },
    });
  });

  it("keeps an AgentKit approval continuation out of the legacy placeholder", () => {
    const approvedToolCallId = "accept-release-call";
    const releaseMessage = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "Release accepted." } },
        {
          seq: 1,
          event: {
            type: "tool_start",
            id: approvedToolCallId,
            tool: "accept-agentkit-release",
            input: { release: "agentkit-acceptance" },
          },
        },
        {
          seq: 2,
          event: {
            type: "tool_done",
            id: approvedToolCallId,
            tool: "accept-agentkit-release",
            result: "Release accepted.",
          },
        },
      ],
      "runtime-continuation",
      { turnId: "turn-approval" },
    );
    const repo = {
      messages: [
        {
          message: {
            id: "server-run-approval",
            role: "assistant",
            content: [
              {
                type: "text",
                text: "Waiting for your approval to run accept-agentkit-release.",
              },
              {
                type: "tool-call",
                toolCallId: approvedToolCallId,
                toolName: "accept-agentkit-release",
                args: { release: "agentkit-acceptance" },
                result: "Awaiting human approval. This action did NOT execute.",
                approval: { approvalKey: "accept-agentkit-release:approval" },
              },
            ],
            metadata: {
              runId: "runtime-approval",
              custom: { turnId: "turn-approval" },
            },
          },
        },
      ],
      agentKit: {
        messages: [
          {
            id: "message-approval",
            role: "assistant",
            parts: [
              {
                type: "text",
                text: "Waiting for your approval to run accept-agentkit-release.",
              },
            ],
          },
          {
            id: "message-canonical",
            role: "assistant",
            parts: [{ type: "text", text: "Release accepted." }],
          },
        ],
        toolCalls: [
          {
            id: approvedToolCallId,
            name: "accept-agentkit-release",
            input: { release: "agentkit-acceptance" },
            output: "Release accepted.",
            status: "completed",
            messageId: "message-canonical",
          },
        ],
      },
    };

    const saved = foldAssistantTurn(repo, releaseMessage!, {
      turnId: "turn-approval",
      runId: "runtime-continuation",
      agentKitOwnsContinuation: true,
    });
    const restored = JSON.parse(JSON.stringify(saved));
    const releaseText = [
      ...restored.messages.flatMap((entry: any) =>
        entry.message.content.flatMap((part: any) =>
          part.type === "text" ? [part.text] : [],
        ),
      ),
      ...restored.agentKit.messages.flatMap((message: any) =>
        message.parts.flatMap((part: any) =>
          part.type === "text" ? [part.text] : [],
        ),
      ),
    ].filter((text: string) => text.includes("Release accepted"));

    expect(restored.messages[0].message.content).toHaveLength(2);
    expect(restored.messages[0].message.content[1]).toMatchObject({
      type: "tool-call",
      toolCallId: approvedToolCallId,
      result: "Awaiting human approval. This action did NOT execute.",
    });
    expect(restored.agentKit.toolCalls).toContainEqual(
      expect.objectContaining({
        id: approvedToolCallId,
        status: "completed",
        messageId: "message-canonical",
      }),
    );
    expect(releaseText).toEqual(["Release accepted."]);
  });

  it("keeps tool call ids unique when folding continuation chunks", () => {
    const firstChunk = buildAssistantMessage(
      [
        {
          seq: 0,
          event: { type: "tool_start", tool: "search", input: { q: "one" } },
        },
        {
          seq: 1,
          event: { type: "tool_done", tool: "search", result: "one" },
        },
        { seq: 2, event: { type: "auto_continue", reason: "run_timeout" } },
      ],
      "run-fold-tools-1",
      { suppressInternalContinuation: true, turnId: "turn-fold-tools" },
    );
    const secondChunk = buildAssistantMessage(
      [
        {
          seq: 0,
          event: { type: "tool_start", tool: "search", input: { q: "two" } },
        },
        {
          seq: 1,
          event: { type: "tool_done", tool: "search", result: "two" },
        },
        { seq: 2, event: { type: "done" } },
      ],
      "run-fold-tools-2",
      { suppressInternalContinuation: true, turnId: "turn-fold-tools" },
    );
    expect(firstChunk).not.toBeNull();
    expect(secondChunk).not.toBeNull();

    let repo = foldAssistantTurn({ messages: [] }, firstChunk!, {
      turnId: "turn-fold-tools",
      runId: "run-fold-tools-1",
    });
    repo = foldAssistantTurn(repo, secondChunk!, {
      turnId: "turn-fold-tools",
      runId: "run-fold-tools-2",
    });

    const toolCallIds = repo.messages[0].message.content
      .filter((part: any) => part.type === "tool-call")
      .map((part: any) => part.toolCallId);

    expect(toolCallIds).toEqual([
      "run-fold-tools-1:tc_1",
      "run-fold-tools-2:tc_1",
    ]);
    expect(new Set(toolCallIds).size).toBe(toolCallIds.length);
  });
});

describe("buildUserMessage", () => {
  it("persists display-only file and pasted-text chips without binary data", () => {
    const message = buildUserMessage({
      text: "make a deck from the reference",
      runId: "run-attachments",
      attachments: [
        {
          type: "file",
          name: "reference.pdf",
          contentType: "application/pdf",
          displayOnly: true,
        },
        {
          type: "file",
          name: "pasted-text-1.txt",
          contentType: "text/plain",
          displayOnly: true,
          text: "outline",
        },
      ],
    });

    expect(message.attachments).toEqual([
      expect.objectContaining({
        name: "reference.pdf",
        content: [],
        metadata: { displayOnly: true },
      }),
      expect.objectContaining({
        name: "pasted-text-1.txt",
        content: [
          {
            type: "text",
            text: expect.stringContaining("outline"),
          },
        ],
        metadata: { displayOnly: true },
      }),
    ]);
    expect(JSON.stringify(message.attachments)).not.toContain("data:");
  });
});

describe("mergeThreadDataForClientSave", () => {
  it("drops a saved assistant prefix when the same run completes its full reply", () => {
    const prompt = {
      id: "user-1",
      role: "user",
      parts: [{ type: "text", text: "Explain this result" }],
    };
    const earlierReply = {
      id: "assistant-earlier",
      role: "assistant",
      status: "complete",
      parts: [{ type: "text", text: "The result" }],
    };
    const partial = {
      id: "assistant-partial",
      role: "assistant",
      status: "complete",
      parts: [{ type: "text", text: "The result shows" }],
    };
    const completed = {
      id: "assistant-completed",
      role: "assistant",
      status: "complete",
      parts: [{ type: "text", text: "The result shows a clear increase." }],
    };
    const run = (
      status: "running" | "completed",
      lastSequence: number,
      activeMessageId: string,
    ) => ({
      id: "run-1",
      status,
      lastSequence,
      activeMessageId,
    });

    const merged = mergeThreadDataForClientSave(
      {
        agentKit: {
          messages: [prompt, earlierReply, partial],
          runs: [run("running", 168, partial.id)],
        },
      },
      {
        agentKit: {
          messages: [prompt, earlierReply, partial, completed],
          runs: [run("completed", 856, completed.id)],
          events: [
            {
              id: "run-1:852",
              runId: "run-1",
              sequence: 852,
              type: "message.completed",
              message: { id: completed.id, role: "assistant" },
            },
          ],
        },
      },
    );

    expect(merged.agentKit.messages).toEqual([prompt, earlierReply, completed]);
  });

  it("does not restore a superseded prefix from a late running snapshot", () => {
    const prompt = {
      id: "user-1",
      role: "user",
      parts: [{ type: "text", text: "Explain this result" }],
    };
    const earlierReply = {
      id: "assistant-earlier",
      role: "assistant",
      status: "complete",
      parts: [{ type: "text", text: "The result" }],
    };
    const partial = {
      id: "assistant-partial",
      role: "assistant",
      status: "complete",
      parts: [{ type: "text", text: "The result shows" }],
    };
    const completed = {
      id: "assistant-completed",
      role: "assistant",
      status: "complete",
      parts: [{ type: "text", text: "The result shows a clear increase." }],
    };
    const run = (
      status: "running" | "completed",
      lastSequence: number,
      activeMessageId: string,
    ) => ({
      id: "run-1",
      status,
      lastSequence,
      activeMessageId,
    });

    const merged = mergeThreadDataForClientSave(
      {
        agentKit: {
          messages: [prompt, earlierReply, completed],
          runs: [run("completed", 856, completed.id)],
          events: [
            {
              id: "run-1:852",
              runId: "run-1",
              sequence: 852,
              type: "message.completed",
              message: { id: completed.id, role: "assistant" },
            },
          ],
        },
      },
      {
        agentKit: {
          messages: [prompt, earlierReply, partial],
          runs: [run("running", 168, partial.id)],
        },
      },
    );

    expect(merged.agentKit.messages).toEqual([prompt, earlierReply, completed]);
    expect(merged.agentKit.runs).toEqual([
      expect.objectContaining({
        id: "run-1",
        status: "completed",
        lastSequence: 856,
        activeMessageId: completed.id,
      }),
    ]);
  });

  it("keeps a prefix that has its own completion event", () => {
    const prompt = {
      id: "user-1",
      role: "user",
      parts: [{ type: "text", text: "Explain this result" }],
    };
    const partial = {
      id: "assistant-first",
      role: "assistant",
      status: "complete",
      parts: [{ type: "text", text: "The result shows" }],
    };
    const completed = {
      id: "assistant-second",
      role: "assistant",
      status: "complete",
      parts: [{ type: "text", text: "The result shows a clear increase." }],
    };

    const run = (
      status: "running" | "completed",
      lastSequence: number,
      activeMessageId: string,
    ) => ({
      id: "run-1",
      status,
      lastSequence,
      activeMessageId,
    });

    const merged = mergeThreadDataForClientSave(
      {
        agentKit: {
          messages: [prompt, partial],
          runs: [run("running", 500, partial.id)],
          events: [
            {
              id: "run-1:500",
              runId: "run-1",
              sequence: 500,
              type: "message.completed",
              message: { id: partial.id, role: "assistant" },
            },
          ],
        },
      },
      {
        agentKit: {
          messages: [prompt, partial, completed],
          runs: [run("completed", 856, completed.id)],
          events: [
            {
              id: "run-1:852",
              runId: "run-1",
              sequence: 852,
              type: "message.completed",
              message: { id: completed.id, role: "assistant" },
            },
          ],
        },
      },
    );

    expect(merged.agentKit.messages).toEqual([prompt, partial, completed]);
  });

  it("keeps a completed tool call's later assistant message link", () => {
    const merged = mergeThreadDataForClientSave(
      {
        agentKit: {
          toolCalls: [
            {
              id: "call-1",
              name: "write",
              input: { path: "skills/example.md" },
              output: "saved",
              status: "completed",
            },
          ],
        },
      },
      {
        agentKit: {
          _snapshotDelta: true,
          toolCalls: [
            {
              id: "call-1",
              name: "write",
              input: { path: "skills/example.md" },
              output: "saved",
              status: "completed",
              messageId: "assistant-1",
            },
          ],
        },
      },
    );

    expect(merged.agentKit.toolCalls).toEqual([
      expect.objectContaining({ id: "call-1", messageId: "assistant-1" }),
    ]);
  });

  it("replaces a persisted approval pause with its matching replay result", () => {
    const input = { path: "skills/example.md" };
    const pausedRun = {
      id: "run-paused",
      startedAt: "2026-10-13T10:00:00.000Z",
      lastSequence: 4,
    };
    const replayRun = {
      id: "run-replay",
      startedAt: "2026-10-13T10:01:00.000Z",
      lastSequence: 3,
    };
    const existing = {
      id: "call-1",
      name: "write",
      input,
      output: "Awaiting human approval. This action did NOT execute.",
      status: "completed",
      runId: "run-paused",
      messageId: "assistant-paused",
    };
    const incoming = {
      ...existing,
      output: "saved",
      runId: "run-replay",
      messageId: "assistant-replay",
      metadata: { completedSideEffect: true },
    };

    const merged = mergeThreadDataForClientSave(
      {
        agentKit: { runs: [pausedRun], toolCalls: [existing] },
      },
      {
        agentKit: {
          _snapshotDelta: true,
          runs: [replayRun],
          toolCalls: [incoming],
        },
      },
    );

    expect(merged.agentKit.toolCalls).toEqual([
      expect.objectContaining({
        id: "call-1",
        output: "saved",
        status: "completed",
        runId: "run-replay",
        messageId: "assistant-replay",
        metadata: { completedSideEffect: true },
      }),
    ]);
  });

  it("matches an oversized persisted approval input by its fingerprint", () => {
    const input = { payload: "x".repeat(70_000) };
    const existing = {
      id: "call-1",
      name: "write",
      output: "Awaiting human approval. This action did NOT execute.",
      status: "completed",
      runId: "run-paused",
      metadata: {
        approvalPause: true,
        agentKitSnapshot: {
          toolCallResult: "omitted",
          reason: "size_limit",
          inputFingerprint: toolInputFingerprint(input),
        },
      },
    };
    const incoming = {
      ...existing,
      input,
      output: "saved",
      runId: "run-replay",
      metadata: { completedSideEffect: true },
    };

    const merged = mergeThreadDataForClientSave(
      {
        agentKit: {
          runs: [
            {
              id: "run-paused",
              startedAt: "2026-10-13T10:00:00.000Z",
              lastSequence: 4,
            },
          ],
          toolCalls: [existing],
        },
      },
      {
        agentKit: {
          _snapshotDelta: true,
          runs: [
            {
              id: "run-replay",
              startedAt: "2026-10-13T10:01:00.000Z",
              lastSequence: 3,
            },
          ],
          toolCalls: [incoming],
        },
      },
    );

    expect(merged.agentKit.toolCalls).toEqual([
      expect.objectContaining({
        id: "call-1",
        output: "saved",
        runId: "run-replay",
        metadata: { completedSideEffect: true },
      }),
    ]);
  });

  it.each([
    {
      label: "a different tool",
      incomingName: "write-other",
      incomingInput: { path: "skills/example.md" },
      incomingRunId: "run-replay",
      incomingMetadata: { completedSideEffect: true },
      incomingRunStartedAt: "2026-10-13T10:01:00.000Z",
    },
    {
      label: "different input",
      incomingName: "write",
      incomingInput: { path: "other.md" },
      incomingRunId: "run-replay",
      incomingMetadata: { completedSideEffect: true },
      incomingRunStartedAt: "2026-10-13T10:01:00.000Z",
    },
    {
      label: "no completed-side-effect proof",
      incomingName: "write",
      incomingInput: { path: "skills/example.md" },
      incomingRunId: "run-replay",
      incomingMetadata: undefined,
      incomingRunStartedAt: "2026-10-13T10:01:00.000Z",
    },
    {
      label: "an older replay run",
      incomingName: "write",
      incomingInput: { path: "skills/example.md" },
      incomingRunId: "run-replay",
      incomingMetadata: { completedSideEffect: true },
      incomingRunStartedAt: "2026-10-13T09:59:00.000Z",
    },
  ])(
    "preserves a persisted approval pause when the incoming call has $label",
    (options) => {
      const input = { path: "skills/example.md" };
      const existing = {
        id: "call-1",
        name: "write",
        input,
        output: "Awaiting human approval. This action did NOT execute.",
        status: "completed",
        runId: "run-paused",
        messageId: "assistant-paused",
      };
      const incoming = {
        ...existing,
        name: options.incomingName,
        input: options.incomingInput,
        output: "saved",
        runId: options.incomingRunId,
        messageId: "assistant-replay",
        ...(options.incomingMetadata
          ? { metadata: options.incomingMetadata }
          : {}),
      };
      const runs = [
        {
          id: "run-replay",
          startedAt: options.incomingRunStartedAt,
          lastSequence: 3,
        },
      ];

      const merged = mergeThreadDataForClientSave(
        {
          agentKit: {
            runs: [
              {
                id: "run-paused",
                startedAt: "2026-10-13T10:00:00.000Z",
                lastSequence: 4,
              },
            ],
            toolCalls: [existing],
          },
        },
        {
          agentKit: {
            _snapshotDelta: true,
            runs,
            toolCalls: [incoming],
          },
        },
      );

      expect(merged.agentKit.toolCalls).toEqual([
        expect.objectContaining({
          id: "call-1",
          output: existing.output,
          status: "completed",
          runId: "run-paused",
          messageId: "assistant-paused",
        }),
      ]);
    },
  );

  it("keeps a newer approval pause over a stale replay result", () => {
    const input = { path: "skills/example.md" };
    const currentPause = {
      id: "call-1",
      name: "write",
      input,
      output: "Awaiting human approval. This action did NOT execute.",
      status: "completed",
      runId: "run-reapproval",
      messageId: "assistant-reapproval",
      metadata: { approvalPause: true, approvalAskId: "approval-2" },
    };
    const staleReplay = {
      ...currentPause,
      output: "saved by the first replay",
      runId: "run-replay",
      messageId: "assistant-replay",
      metadata: { completedSideEffect: true },
    };

    const merged = mergeThreadDataForClientSave(
      {
        agentKit: {
          runs: [
            {
              id: "run-reapproval",
              startedAt: "2026-10-13T10:02:00.000Z",
              lastSequence: 4,
            },
          ],
          toolCalls: [currentPause],
        },
      },
      {
        agentKit: {
          _snapshotDelta: true,
          runs: [
            {
              id: "run-replay",
              startedAt: "2026-10-13T10:01:00.000Z",
              lastSequence: 3,
            },
          ],
          toolCalls: [staleReplay],
        },
      },
    );

    expect(merged.agentKit.toolCalls).toEqual([
      expect.objectContaining({
        id: "call-1",
        output: currentPause.output,
        status: "completed",
        runId: "run-reapproval",
        messageId: "assistant-reapproval",
        metadata: { approvalPause: true, approvalAskId: "approval-2" },
      }),
    ]);
  });

  it("keeps a newer running tool call over an older completed replay", () => {
    const currentRun = {
      id: "run-current",
      startedAt: "2026-10-13T10:02:00.000Z",
      lastSequence: 2,
    };
    const staleRun = {
      id: "run-stale",
      startedAt: "2026-10-13T10:01:00.000Z",
      lastSequence: 4,
    };
    const current = {
      id: "call-1",
      name: "write",
      input: { path: "skills/example.md" },
      status: "running",
      runId: "run-current",
    };
    const staleReplay = {
      ...current,
      output: "saved by old replay",
      status: "completed",
      runId: "run-stale",
      metadata: { completedSideEffect: true },
    };

    const merged = mergeThreadDataForClientSave(
      {
        agentKit: { runs: [currentRun], toolCalls: [current] },
      },
      {
        agentKit: {
          _snapshotDelta: true,
          runs: [staleRun],
          toolCalls: [staleReplay],
        },
      },
    );

    expect(merged.agentKit.toolCalls).toEqual([
      expect.objectContaining({
        id: "call-1",
        status: "running",
        runId: "run-current",
      }),
    ]);
  });

  it.each([
    {
      label: "a same-run snapshot with missing sequences",
      currentRun: { id: "run-current" },
      staleRun: { id: "run-current" },
      incomingRunId: "run-current",
    },
    {
      label: "different runs with missing start times",
      currentRun: { id: "run-current" },
      staleRun: { id: "run-stale" },
      incomingRunId: "run-stale",
    },
    {
      label: "an incoming run missing from its snapshot",
      currentRun: {
        id: "run-current",
        startedAt: "2026-10-13T10:02:00.000Z",
      },
      staleRun: undefined,
      incomingRunId: "run-stale",
    },
    {
      label: "an incoming call missing its run ID",
      currentRun: {
        id: "run-current",
        startedAt: "2026-10-13T10:02:00.000Z",
      },
      staleRun: {
        id: "run-stale",
        startedAt: "2026-10-13T10:01:00.000Z",
      },
      incomingRunId: undefined,
    },
  ])("preserves a running call with $label", (options) => {
    const current = {
      id: "call-1",
      name: "write",
      input: { path: "skills/example.md" },
      status: "running",
      runId: "run-current",
    };
    const staleReplay = {
      ...current,
      output: "saved by incomplete replay",
      status: "completed",
      ...(options.incomingRunId
        ? { runId: options.incomingRunId }
        : { runId: undefined }),
      metadata: { completedSideEffect: true },
    };

    const merged = mergeThreadDataForClientSave(
      {
        agentKit: {
          runs: [options.currentRun],
          toolCalls: [current],
        },
      },
      {
        agentKit: {
          _snapshotDelta: true,
          runs: options.staleRun ? [options.staleRun] : [],
          toolCalls: [staleReplay],
        },
      },
    );

    expect(merged.agentKit.toolCalls).toEqual([
      expect.objectContaining({
        id: "call-1",
        status: "running",
        runId: "run-current",
      }),
    ]);
  });

  it("keeps a running tool call's assistant link when a snapshot completes it", () => {
    const merged = mergeThreadDataForClientSave(
      {
        agentKit: {
          toolCalls: [
            {
              id: "call-1",
              name: "write",
              input: { path: "skills/example.md" },
              status: "running",
              messageId: "assistant-1",
            },
          ],
        },
      },
      {
        agentKit: {
          _snapshotDelta: true,
          toolCalls: [
            {
              id: "call-1",
              name: "write",
              input: { path: "skills/example.md" },
              output: "saved",
              status: "completed",
            },
          ],
        },
      },
    );

    expect(merged.agentKit.toolCalls).toEqual([
      expect.objectContaining({
        id: "call-1",
        output: "saved",
        status: "completed",
        messageId: "assistant-1",
      }),
    ]);
  });

  it("merges widgets by globally unique ID across message changes", () => {
    const existingWidget = {
      messageId: "assistant-before-continuation",
      widget: {
        id: "tool-1:chat-ui",
        kind: "release.summary",
        state: "active",
      },
    };
    const incomingWidget = {
      messageId: "assistant-after-continuation",
      widget: { id: "tool-1:chat-ui", kind: "release.summary", state: "ready" },
    };

    const merged = mergeThreadDataForClientSave(
      { agentKit: { widgets: [existingWidget] } },
      { agentKit: { widgets: [incomingWidget] } },
    );

    expect(merged.agentKit.widgets).toEqual([incomingWidget]);
  });

  describe("a peer approval card", () => {
    const run = (n: number) => ({
      id: `run-${n}`,
      threadId: "thread-1",
      status: "completed",
      startedAt: `2026-11-16T23:1${n}:00.000Z`,
      activeMessageId: `assistant-${n}`,
      lastSequence: 10,
    });
    const card = (n: number) => ({
      messageId: `assistant-${n}`,
      widget: {
        id: "Slides:approval:approval-1",
        kind: "agent-native/agent-call-approval",
        data: {
          agent: "Slides",
          id: "approval-1",
          tool: "delete-deck",
          url: "https://slides.example.com/_agent-native/a2a/approvals/approval-1",
          taskId: "task-child",
          callId: `call-${n}`,
        },
      },
    });
    const merge = (existing: number, incoming: number) =>
      mergeThreadDataForClientSave(
        { agentKit: { runs: [run(existing)], widgets: [card(existing)] } },
        { agentKit: { runs: [run(incoming)], widgets: [card(incoming)] } },
      ).agentKit.widgets;

    it("takes a later run's rewrite for the call still waiting", () => {
      expect(merge(1, 2)).toEqual([card(2)]);
    });

    it("keeps the newer card when an older run's save arrives late", () => {
      expect(merge(2, 1)).toEqual([card(2)]);
    });
  });

  it("keeps run status from the highest sequence across stale snapshots", () => {
    const run = (status: string, lastSequence: number) => ({
      id: "run-1",
      threadId: "thread-1",
      status,
      lastSequence,
    });
    const merge = (
      existingRun: ReturnType<typeof run>,
      incomingRun: ReturnType<typeof run>,
    ) =>
      mergeThreadDataForClientSave(
        {
          agentKit: { runs: [existingRun], activeRunIds: ["run-1"] },
        },
        {
          agentKit: { runs: [incomingRun], activeRunIds: ["run-1"] },
        },
      ).agentKit;

    expect(merge(run("running", 5), run("completed", 4))).toMatchObject({
      runs: [{ status: "running", lastSequence: 5 }],
      activeRunIds: ["run-1"],
    });
    expect(merge(run("completed", 4), run("running", 5))).toMatchObject({
      runs: [{ status: "running", lastSequence: 5 }],
      activeRunIds: ["run-1"],
    });
    expect(merge(run("running", 5), run("completed", 5))).toMatchObject({
      runs: [{ status: "completed", lastSequence: 5 }],
      activeRunIds: [],
    });
  });

  it("accepts suggestions only from a newer completed-run snapshot", () => {
    const run = (lastSequence: number) => ({
      id: "run-1",
      threadId: "thread-1",
      status: "completed",
      startedAt: "2026-10-01T00:00:00.000Z",
      lastSequence,
    });
    const previousSuggestions = [
      { id: "suggestion-old", runId: "run-1", label: "Old" },
    ];
    const existing = {
      messages: [],
      agentKit: {
        runs: [run(6)],
        suggestions: previousSuggestions,
      },
    };
    const save = (lastSequence: number, suggestions: unknown[]) =>
      mergeThreadDataForClientSave(existing, {
        messages: [],
        agentKit: {
          _snapshotDelta: true,
          runs: [run(lastSequence)],
          suggestions,
        },
      }).agentKit.suggestions;

    expect(
      save(7, [{ id: "suggestion-new", runId: "run-1", label: "New" }]),
    ).toEqual([{ id: "suggestion-new", runId: "run-1", label: "New" }]);
    expect(
      save(5, [{ id: "suggestion-stale", runId: "run-1", label: "Stale" }]),
    ).toEqual(previousSuggestions);
    expect(
      save(6, [{ id: "suggestion-retry", runId: "run-1", label: "Retry" }]),
    ).toEqual(previousSuggestions);

    const absentSuggestions = mergeThreadDataForClientSave(
      { messages: [], agentKit: { runs: [run(6)] } },
      {
        messages: [],
        agentKit: {
          _snapshotDelta: true,
          runs: [run(5)],
          suggestions: [
            { id: "suggestion-stale", runId: "run-1", label: "Stale" },
          ],
        },
      },
    ).agentKit;
    expect(absentSuggestions).not.toHaveProperty("suggestions");
  });

  it("upserts event deltas, restores contiguous run sequences, and keeps annotations", () => {
    const existing = {
      messages: [],
      agentKit: {
        events: [
          {
            id: "event-1",
            threadId: "thread-1",
            runId: "run-1",
            sequence: 1,
            occurredAt: "2026-10-01T00:00:00.000Z",
            type: "run.started",
          },
          {
            id: "event-2",
            threadId: "thread-1",
            runId: "run-1",
            sequence: 2,
            occurredAt: "2026-10-01T00:00:01.000Z",
            type: "run.status",
            status: "running",
          },
        ],
        annotations: [
          {
            messageId: "assistant-1",
            annotation: {
              id: "source-1",
              kind: "source",
              label: "First source",
            },
          },
        ],
      },
    };
    const delta = {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        annotationMessageIdsToReplace: [
          {
            messageId: "assistant-1",
            annotationsToRemove: [],
          },
        ],
        events: [
          {
            id: "event-1",
            threadId: "thread-1",
            runId: "run-1",
            sequence: 1,
            occurredAt: "2026-10-01T00:00:00.000Z",
            type: "run.started",
          },
          {
            id: "event-2",
            threadId: "thread-1",
            runId: "run-1",
            sequence: 2,
            occurredAt: "2026-10-01T00:00:01.000Z",
            type: "run.status",
            status: "running",
          },
          {
            id: "event-3",
            threadId: "thread-1",
            runId: "run-1",
            sequence: 3,
            occurredAt: "2025-10-01T00:00:02.000Z",
            type: "run.completed",
          },
        ],
        annotations: [
          {
            messageId: "assistant-1",
            annotation: {
              id: "source-1",
              kind: "source",
              label: "First source",
            },
          },
          {
            messageId: "assistant-1",
            annotation: {
              id: "source-2",
              kind: "source",
              label: "Second source",
            },
          },
        ],
      },
    };

    const merged = mergeThreadDataForClientSave(existing, delta);
    const retried = mergeThreadDataForClientSave(merged, delta);
    const initialized = mergeThreadDataForClientSave({}, delta);

    expect(retried.agentKit.events).toMatchObject([
      { id: "event-1", sequence: 1 },
      { id: "event-2", sequence: 2 },
      { id: "event-3", sequence: 3 },
    ]);
    expect(retried.agentKit.annotations).toHaveLength(2);
    expect(initialized.agentKit).not.toHaveProperty("_snapshotDelta");
    expect(initialized.agentKit).not.toHaveProperty(
      "annotationMessageIdsToReplace",
    );
  });

  it("replaces compacted events for represented runs and retains absent runs", () => {
    const existing = {
      messages: [],
      agentKit: {
        _eventRunWatermarks: { "run-1": 3, "run-2": 2 },
        events: [
          {
            id: "run-1-start",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
          {
            id: "run-1-compacted-event",
            runId: "run-1",
            sequence: 2,
            type: "activity.updated",
          },
          {
            id: "run-1-completed",
            runId: "run-1",
            sequence: 3,
            type: "run.completed",
          },
          {
            id: "run-2-start",
            runId: "run-2",
            sequence: 1,
            type: "run.started",
          },
          {
            id: "run-2-completed",
            runId: "run-2",
            sequence: 2,
            type: "run.completed",
          },
        ],
      },
    };

    const merged = mergeThreadDataForClientSave(existing, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunReplacements: [{ runId: "run-1", lastSequence: 3 }],
        events: [
          {
            id: "run-1-start",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
          {
            id: "run-1-new-event",
            runId: "run-1",
            sequence: 2,
            type: "activity.updated",
          },
          {
            id: "run-1-completed",
            runId: "run-1",
            sequence: 3,
            type: "run.completed",
          },
        ],
      },
    });

    expect(
      merged.agentKit.events
        .filter((event: any) => event.runId === "run-1")
        .map((event: any) => event.id),
    ).toEqual(["run-1-start", "run-1-new-event", "run-1-completed"]);
    expect(
      merged.agentKit.events
        .filter((event: any) => event.runId === "run-2")
        .map((event: any) => event.id),
    ).toEqual(["run-2-start", "run-2-completed"]);
  });

  it("keeps prior events until a complete legacy replacement arrives", () => {
    const existing = {
      messages: [],
      agentKit: {
        _eventRunWatermarks: { "run-1": 2 },
        events: [
          {
            id: "old-run-start",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
          {
            id: "old-run-event",
            runId: "run-1",
            sequence: 2,
            type: "activity.updated",
          },
        ],
      },
    };
    const firstChunk = mergeThreadDataForClientSave(existing, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunReplacements: [{ runId: "run-1", lastSequence: 2 }],
        events: [
          {
            id: "new-run-start",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
        ],
      },
    });
    expect(firstChunk.agentKit.events).toEqual(existing.agentKit.events);
    expect(firstChunk.agentKit._eventRunWatermarks).toEqual({ "run-1": 2 });
    const secondChunk = mergeThreadDataForClientSave(firstChunk, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunReplacements: [{ runId: "run-1", lastSequence: 2 }],
        events: [
          {
            id: "new-run-completed",
            runId: "run-1",
            sequence: 2,
            type: "run.completed",
          },
          {
            id: "new-run-start",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
        ],
      },
    });

    expect(secondChunk.agentKit.events.map((event: any) => event.id)).toEqual([
      "new-run-start",
      "new-run-completed",
    ]);
    expect(secondChunk.agentKit._eventRunWatermarks).toEqual({ "run-1": 2 });
  });

  it("keeps a run's prior events until all staged snapshot chunks arrive", () => {
    const existing = {
      messages: [],
      agentKit: {
        _eventRunWatermarks: { "run-1": 2 },
        events: [
          {
            id: "old-run-start",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
          {
            id: "old-run-event",
            runId: "run-1",
            sequence: 2,
            type: "activity.updated",
          },
        ],
      },
    };
    const batch = {
      runId: "run-1",
      snapshotId: "snapshot-1",
      lastSequence: 3,
      expectedEventCount: 3,
      complete: false,
    };
    const firstChunk = mergeThreadDataForClientSave(existing, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotBatches: [batch],
        events: [
          {
            id: "new-run-start",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
        ],
      },
    });

    expect(firstChunk.agentKit.events.map((event: any) => event.id)).toEqual([
      "old-run-start",
      "old-run-event",
    ]);
    expect(firstChunk.agentKit._eventRunWatermarks).toEqual({ "run-1": 2 });
    expect(
      firstChunk.agentKit._pendingEventRunSnapshots["run-1"]["snapshot-1"]
        .events,
    ).toHaveLength(1);

    const retriedFirstChunk = mergeThreadDataForClientSave(firstChunk, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotBatches: [batch],
        events: [
          {
            id: "new-run-start",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
        ],
      },
    });
    expect(
      retriedFirstChunk.agentKit._pendingEventRunSnapshots["run-1"][
        "snapshot-1"
      ].events,
    ).toHaveLength(1);
    expect(() =>
      mergeThreadDataForClientSave(retriedFirstChunk, {
        messages: [],
        agentKit: {
          _snapshotDelta: true,
          eventRunSnapshotBatches: [{ ...batch, complete: true }],
          events: [
            {
              id: "new-run-start",
              runId: "run-1",
              sequence: 1,
              type: "run.started",
            },
          ],
        },
      }),
    ).toThrow("Agent chat event snapshot ended before all events arrived.");

    const completed = mergeThreadDataForClientSave(retriedFirstChunk, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotBatches: [{ ...batch, complete: true }],
        events: [
          {
            id: "new-run-progress",
            runId: "run-1",
            sequence: 2,
            type: "run.status",
            status: "running",
          },
          {
            id: "new-run-completed",
            runId: "run-1",
            sequence: 3,
            type: "run.completed",
          },
        ],
      },
    });

    expect(completed.agentKit.events.map((event: any) => event.id)).toEqual([
      "new-run-start",
      "new-run-progress",
      "new-run-completed",
    ]);
    expect(completed.agentKit._eventRunWatermarks).toEqual({ "run-1": 3 });
    expect(completed.agentKit).not.toHaveProperty("_pendingEventRunSnapshots");
    expect(completed.agentKit).not.toHaveProperty("eventRunSnapshotBatches");

    const retriedFinalChunk = mergeThreadDataForClientSave(completed, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotBatches: [{ ...batch, complete: true }],
        events: [
          {
            id: "new-run-completed",
            runId: "run-1",
            sequence: 3,
            type: "run.completed",
          },
        ],
      },
    });
    expect(retriedFinalChunk.agentKit.events).toEqual(
      completed.agentKit.events,
    );
    expect(retriedFinalChunk.agentKit._eventRunSnapshotCommits).toEqual(
      completed.agentKit._eventRunSnapshotCommits,
    );
  });

  it("rejects a completed event batch whose cursor exceeds its events", () => {
    expect(() =>
      mergeThreadDataForClientSave(
        { messages: [], agentKit: { events: [] } },
        {
          messages: [],
          agentKit: {
            _snapshotDelta: true,
            eventRunSnapshotBatches: [
              {
                runId: "run-1",
                snapshotId: "snapshot-1",
                lastSequence: 100,
                expectedEventCount: 1,
                complete: true,
              },
            ],
            events: [
              {
                id: "run-1-started",
                runId: "run-1",
                sequence: 1,
                type: "run.started",
              },
            ],
          },
        },
      ),
    ).toThrow(
      "Agent chat event snapshot cursor 100 did not match its last event sequence 1.",
    );
    expect(() =>
      mergeThreadDataForClientSave(
        { messages: [], agentKit: { events: [] } },
        {
          messages: [],
          agentKit: {
            _snapshotDelta: true,
            eventRunSnapshotBatches: [
              {
                runId: "run-1",
                snapshotId: "forged-sequence",
                lastSequence: 100,
                expectedEventCount: 1,
                complete: true,
              },
            ],
            events: [
              {
                id: "forged-event",
                runId: "run-1",
                sequence: 100,
                type: "run.started",
              },
            ],
          },
        },
      ),
    ).toThrow(
      "Agent chat event snapshot did not include every sequence through its cursor.",
    );
  });

  it("rejects persisted omission ranges that exceed their bounded span", () => {
    expect(() =>
      mergeThreadDataForClientSave(
        { messages: [], agentKit: { events: [] } },
        {
          messages: [],
          agentKit: {
            _snapshotDelta: true,
            events: [
              {
                id: "oversized-omission-range",
                runId: "run-1",
                sequence: 1,
                type: "x-agent-native.persisted-event-omission-range",
                payload: { lastSequence: 257 },
              },
            ],
          },
        },
      ),
    ).toThrow(
      "Agent chat persisted omission ranges must cover at most 256 event sequences.",
    );
  });

  it("derives legacy watermarks from event cursors instead of client metadata", () => {
    const merged = mergeThreadDataForClientSave(
      { messages: [], agentKit: { events: [] } },
      {
        messages: [],
        agentKit: {
          _snapshotDelta: true,
          eventRunSnapshotWatermarks: [{ runId: "run-1", lastSequence: 100 }],
          events: [
            {
              id: "run-1-started",
              runId: "run-1",
              sequence: 1,
              type: "run.started",
              status: "running",
            },
            {
              id: "run-1-status",
              runId: "run-1",
              sequence: 2,
              type: "run.status",
              status: "running",
            },
          ],
        },
      },
    );

    expect(merged.agentKit._eventRunWatermarks).toEqual({ "run-1": 2 });
  });

  it("rejects an unbatched event that forges a high sequence cursor", () => {
    expect(() =>
      mergeThreadDataForClientSave(
        { messages: [], agentKit: { events: [] } },
        {
          messages: [],
          agentKit: {
            _snapshotDelta: true,
            eventRunSnapshotWatermarks: [{ runId: "run-1", lastSequence: 100 }],
            events: [
              {
                id: "forged-event",
                runId: "run-1",
                sequence: 100,
                type: "run.started",
              },
            ],
          },
        },
      ),
    ).toThrow(
      "Agent chat event snapshot did not contain a contiguous sequence range.",
    );
  });

  it("counts omission-range spans when validating an unbatched cursor", () => {
    const existing = {
      messages: [],
      agentKit: {
        _eventRunWatermarks: { "run-1": 1 },
        events: [
          {
            id: "run-started",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
        ],
      },
    };

    const merged = mergeThreadDataForClientSave(existing, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        events: [
          {
            id: "omitted-range",
            runId: "run-1",
            sequence: 2,
            type: "x-agent-native.persisted-event-omission-range",
            payload: { lastSequence: 257 },
          },
          {
            id: "run-completed",
            runId: "run-1",
            sequence: 258,
            type: "run.completed",
          },
        ],
      },
    });

    expect(merged.agentKit.events.map((event: any) => event.sequence)).toEqual([
      1, 2, 258,
    ]);
    expect(merged.agentKit.events[1].payload.lastSequence).toBe(257);
    expect(merged.agentKit._eventRunWatermarks).toEqual({ "run-1": 258 });
  });

  it("repairs a legacy event snapshot at the same sequence", () => {
    const existing = {
      messages: [],
      agentKit: {
        _eventRunWatermarks: { "run-1": 2 },
        events: [
          {
            id: "partial-old-event",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
        ],
      },
    };
    const batch = {
      runId: "run-1",
      snapshotId: "repair-snapshot",
      lastSequence: 2,
      expectedEventCount: 2,
      complete: false,
    };
    const partial = mergeThreadDataForClientSave(existing, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotBatches: [batch],
        events: [
          {
            id: "repaired-event-1",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
        ],
      },
    });
    const completed = mergeThreadDataForClientSave(partial, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotBatches: [{ ...batch, complete: true }],
        events: [
          {
            id: "repaired-event-2",
            runId: "run-1",
            sequence: 2,
            type: "run.completed",
          },
        ],
      },
    });

    expect(completed.agentKit.events.map((event: any) => event.id)).toEqual([
      "repaired-event-1",
      "repaired-event-2",
    ]);
    expect(completed.agentKit._eventRunWatermarks).toEqual({ "run-1": 2 });
  });

  it("drops incomplete older event batches after a newer snapshot commits", () => {
    const existing = {
      messages: [],
      agentKit: {
        _eventRunWatermarks: { "run-1": 2 },
        runs: [
          {
            id: "run-1",
            threadId: "thread-1",
            status: "running",
            lastSequence: 2,
          },
        ],
        events: [
          {
            id: "old-event",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
        ],
      },
    };
    const staleBatch = {
      runId: "run-1",
      snapshotId: "stale-snapshot",
      lastSequence: 3,
      expectedEventCount: 2,
      complete: false,
    };
    const staged = mergeThreadDataForClientSave(existing, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotBatches: [staleBatch],
        events: [
          {
            id: "stale-event-1",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
        ],
      },
    });
    const newer = mergeThreadDataForClientSave(staged, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunReplacements: [{ runId: "run-1", lastSequence: 4 }],
        eventRunSnapshotWatermarks: [{ runId: "run-1", lastSequence: 4 }],
        events: [
          {
            id: "newer-event-1",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
          {
            id: "newer-event-2",
            runId: "run-1",
            sequence: 2,
            type: "run.status",
          },
          {
            id: "newer-event-3",
            runId: "run-1",
            sequence: 3,
            type: "run.status",
          },
          {
            id: "newer-event-4",
            runId: "run-1",
            sequence: 4,
            type: "run.completed",
          },
        ],
        runs: [
          {
            id: "run-1",
            threadId: "thread-1",
            status: "completed",
            lastSequence: 4,
          },
        ],
      },
    });
    expect(newer.agentKit).not.toHaveProperty("_pendingEventRunSnapshots");
    const retriedOldBatch = mergeThreadDataForClientSave(newer, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotBatches: [{ ...staleBatch, complete: true }],
        events: [
          {
            id: "stale-event-2",
            runId: "run-1",
            sequence: 3,
            type: "run.status",
          },
        ],
      },
    });

    expect(
      retriedOldBatch.agentKit.events.map((event: any) => event.id),
    ).toEqual([
      "newer-event-1",
      "newer-event-2",
      "newer-event-3",
      "newer-event-4",
    ]);
    expect(retriedOldBatch.agentKit._eventRunWatermarks).toEqual({
      "run-1": 4,
    });
    expect(retriedOldBatch.agentKit).not.toHaveProperty(
      "_pendingEventRunSnapshots",
    );
  });

  it("replaces an abandoned partial event batch without mixing its events", () => {
    const partial = mergeThreadDataForClientSave(
      { messages: [], agentKit: { events: [] } },
      {
        messages: [],
        agentKit: {
          _snapshotDelta: true,
          eventRunSnapshotBatches: [
            {
              runId: "run-1",
              snapshotId: "abandoned",
              lastSequence: 2,
              expectedEventCount: 2,
              complete: false,
            },
          ],
          events: [
            {
              id: "abandoned-event",
              runId: "run-1",
              sequence: 1,
              type: "run.started",
            },
          ],
        },
      },
    );
    const retried = mergeThreadDataForClientSave(partial, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotBatches: [
          {
            runId: "run-1",
            snapshotId: "complete-retry",
            lastSequence: 2,
            expectedEventCount: 2,
            complete: true,
          },
        ],
        events: [
          {
            id: "retry-event-1",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
          {
            id: "retry-event-2",
            runId: "run-1",
            sequence: 2,
            type: "run.completed",
          },
        ],
      },
    });

    expect(retried.agentKit.events.map((event: any) => event.id)).toEqual([
      "retry-event-1",
      "retry-event-2",
    ]);
    expect(retried.agentKit._eventRunWatermarks).toEqual({ "run-1": 2 });
    expect(retried.agentKit).not.toHaveProperty("_pendingEventRunSnapshots");
  });

  it("does not let equal-sequence event batches replace one another", () => {
    const existing = {
      messages: [],
      agentKit: {
        _eventRunWatermarks: { "run-1": 2 },
        events: [
          {
            id: "old-event",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
        ],
      },
    };
    const batchA = {
      runId: "run-1",
      snapshotId: "snapshot-a",
      lastSequence: 3,
      expectedEventCount: 3,
      complete: false,
    };
    const batchB = {
      ...batchA,
      snapshotId: "snapshot-b",
    };
    const partialA = mergeThreadDataForClientSave(existing, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotBatches: [batchA],
        events: [
          {
            id: "snapshot-a-start",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
        ],
      },
    });
    const partialB = mergeThreadDataForClientSave(partialA, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotBatches: [batchB],
        events: [
          {
            id: "snapshot-b-start",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
        ],
      },
    });
    const completeB = mergeThreadDataForClientSave(partialB, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotBatches: [{ ...batchB, complete: true }],
        events: [
          {
            id: "snapshot-b-progress",
            runId: "run-1",
            sequence: 2,
            type: "run.status",
            status: "running",
          },
          {
            id: "snapshot-b-completed",
            runId: "run-1",
            sequence: 3,
            type: "run.completed",
          },
        ],
      },
    });
    const lateLegacyReplacement = mergeThreadDataForClientSave(completeB, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunReplacements: [{ runId: "run-1", lastSequence: 3 }],
        eventRunSnapshotWatermarks: [{ runId: "run-1", lastSequence: 3 }],
        events: [
          {
            id: "legacy-equal-sequence-event",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
          {
            id: "legacy-equal-sequence-event-2",
            runId: "run-1",
            sequence: 2,
            type: "run.status",
            status: "running",
          },
        ],
      },
    });
    expect(
      lateLegacyReplacement.agentKit.events.map((event: any) => event.id),
    ).toEqual([
      "snapshot-b-start",
      "snapshot-b-progress",
      "snapshot-b-completed",
    ]);

    const lateCompleteA = mergeThreadDataForClientSave(lateLegacyReplacement, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotBatches: [{ ...batchA, complete: true }],
        events: [
          {
            id: "snapshot-a-completed",
            runId: "run-1",
            sequence: 3,
            type: "run.completed",
          },
        ],
      },
    });

    expect(lateCompleteA.agentKit.events.map((event: any) => event.id)).toEqual(
      ["snapshot-b-start", "snapshot-b-progress", "snapshot-b-completed"],
    );
    expect(lateCompleteA.agentKit._eventRunWatermarks).toEqual({
      "run-1": 3,
    });
    expect(lateCompleteA.agentKit).not.toHaveProperty(
      "_pendingEventRunSnapshots",
    );
  });

  it("protects a committed event snapshot from a stale full thread save", () => {
    const runId = "run-committed-full-save";
    const committed = mergeThreadDataForClientSave(
      {
        messages: [],
        agentKit: {
          _eventRunWatermarks: { [runId]: 1 },
          events: [
            {
              id: "previous-event",
              runId,
              sequence: 1,
              type: "run.started",
            },
          ],
        },
      },
      {
        messages: [],
        agentKit: {
          _snapshotDelta: true,
          eventRunSnapshotBatches: [
            {
              runId,
              snapshotId: "committed-snapshot",
              lastSequence: 3,
              expectedEventCount: 3,
              complete: true,
            },
          ],
          events: [
            {
              id: "committed-event-1",
              runId,
              sequence: 1,
              type: "run.started",
            },
            {
              id: "committed-event-2",
              runId,
              sequence: 2,
              type: "run.status",
              status: "running",
            },
            {
              id: "committed-event-3",
              runId,
              sequence: 3,
              type: "run.completed",
            },
          ],
        },
      },
    );
    const staleFullSave = mergeThreadDataForClientSave(committed, {
      messages: [],
      agentKit: {
        runs: [
          {
            id: runId,
            threadId: "thread-1",
            status: "running",
            lastSequence: 2,
          },
        ],
        events: [
          {
            id: "stale-full-save-event",
            runId,
            sequence: 1,
            type: "run.started",
          },
        ],
      },
    });

    expect(staleFullSave.agentKit.events.map((event: any) => event.id)).toEqual(
      ["committed-event-1", "committed-event-2", "committed-event-3"],
    );
    expect(staleFullSave.agentKit._eventRunSnapshotCommits[runId]).toEqual(
      committed.agentKit._eventRunSnapshotCommits[runId],
    );
  });

  it("keeps newer same-run events when a stale snapshot retries after a write", () => {
    const latest = {
      messages: [],
      agentKit: {
        _eventRunWatermarks: { "run-1": 4 },
        runs: [
          {
            id: "run-1",
            threadId: "thread-1",
            status: "running",
            lastSequence: 4,
          },
        ],
        events: [
          {
            id: "latest-event-1",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
          {
            id: "latest-event-4",
            runId: "run-1",
            sequence: 4,
            type: "run.status",
          },
        ],
      },
    };

    const retried = mergeThreadDataForClientSave(latest, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunReplacements: [{ runId: "run-1", lastSequence: 3 }],
        events: [
          {
            id: "stale-event-1",
            runId: "run-1",
            sequence: 1,
            type: "run.started",
          },
          {
            id: "stale-event-3",
            runId: "run-1",
            sequence: 3,
            type: "run.status",
          },
        ],
      },
    });

    expect(retried.agentKit.events.map((event: any) => event.id)).toEqual([
      "latest-event-1",
      "latest-event-4",
    ]);
    expect(retried.agentKit._eventRunWatermarks).toEqual({ "run-1": 4 });
    expect(retried.agentKit).not.toHaveProperty("eventRunReplacements");
  });

  it("drops stale continuation events after a newer run snapshot is saved", () => {
    const latest = {
      messages: [],
      agentKit: {
        _eventRunWatermarks: { "run-1": 4 },
        runs: [
          {
            id: "run-1",
            threadId: "thread-1",
            status: "running",
            lastSequence: 4,
          },
        ],
        events: [
          {
            id: "run-1-event-2",
            runId: "run-1",
            sequence: 1,
            type: "activity.updated",
            label: "newer payload",
          },
          {
            id: "run-1-event-4",
            runId: "run-1",
            sequence: 2,
            type: "run.status",
          },
        ],
      },
    };

    const merged = mergeThreadDataForClientSave(latest, {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        eventRunSnapshotWatermarks: [{ runId: "run-1", lastSequence: 3 }],
        events: [
          {
            id: "run-1-event-2",
            runId: "run-1",
            sequence: 1,
            type: "activity.updated",
            label: "stale payload",
          },
          {
            id: "stale-only-event",
            runId: "run-1",
            sequence: 2,
            type: "activity.started",
          },
        ],
      },
    });

    expect(merged.agentKit.events).toEqual(latest.agentKit.events);
    expect(merged.agentKit._eventRunWatermarks).toEqual({ "run-1": 4 });
    expect(merged.agentKit).not.toHaveProperty("_snapshotDelta");
    expect(merged.agentKit).not.toHaveProperty("eventRunReplacements");
    expect(merged.agentKit).not.toHaveProperty("eventRunSnapshotWatermarks");
  });

  it("does not remove annotations changed or added during a snapshot retry", () => {
    const baseline = {
      messageId: "assistant-1",
      annotation: {
        id: "source-1",
        kind: "source",
        label: "Original source",
      },
    };
    const removal = {
      key: JSON.stringify(["id", "source-1"]),
      baseline,
    };
    const delta = {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        annotationMessageIdsToReplace: [
          {
            messageId: "assistant-1",
            annotationsToRemove: [removal],
          },
        ],
        annotations: [],
      },
    };
    const concurrentAddition = {
      messageId: "assistant-1",
      annotation: {
        id: "source-2",
        kind: "source",
        label: "Concurrent source",
      },
    };
    const concurrentEdit = {
      messageId: "assistant-1",
      annotation: {
        id: "source-1",
        kind: "source",
        label: "Updated source",
      },
    };

    const added = mergeThreadDataForClientSave(
      { agentKit: { annotations: [baseline, concurrentAddition] } },
      delta,
    );
    const edited = mergeThreadDataForClientSave(
      {
        agentKit: {
          annotations: [concurrentEdit, concurrentAddition],
        },
      },
      delta,
    );

    expect(added.agentKit.annotations).toEqual([concurrentAddition]);
    expect(edited.agentKit.annotations).toEqual([
      concurrentEdit,
      concurrentAddition,
    ]);
  });

  it("does not overwrite an annotation changed or added after its snapshot", () => {
    const baseline = {
      messageId: "assistant-1",
      annotation: {
        id: "source-1",
        kind: "source",
        label: "Original source",
      },
    };
    const desired = {
      messageId: "assistant-1",
      annotation: {
        id: "source-1",
        kind: "source",
        label: "Snapshot edit",
      },
    };
    const concurrentEdit = {
      messageId: "assistant-1",
      annotation: {
        id: "source-1",
        kind: "source",
        label: "Concurrent edit",
      },
    };
    const delta = {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        annotations: [],
        annotationUpserts: [{ entry: desired, baseline }],
      },
    };
    const added = mergeThreadDataForClientSave(
      { agentKit: { annotations: [concurrentEdit] } },
      {
        messages: [],
        agentKit: {
          _snapshotDelta: true,
          annotations: [],
          annotationUpserts: [{ entry: desired, baseline: null }],
        },
      },
    );
    const annotationConflicts: Array<{
      messageId: string;
      annotationId?: string;
      operation: "upsert" | "remove";
    }> = [];
    const edited = mergeThreadDataForClientSave(
      { agentKit: { annotations: [concurrentEdit] } },
      delta,
      {
        onAnnotationConflict: (conflict) => annotationConflicts.push(conflict),
      },
    );
    const applied = mergeThreadDataForClientSave(
      { agentKit: { annotations: [baseline] } },
      delta,
    );
    const retried = mergeThreadDataForClientSave(applied, delta);
    const concurrentlyDeleted = mergeThreadDataForClientSave(
      { agentKit: { annotations: [] } },
      delta,
    );

    expect(added.agentKit.annotations).toEqual([concurrentEdit]);
    expect(edited.agentKit.annotations).toEqual([concurrentEdit]);
    expect(annotationConflicts).toEqual([
      {
        messageId: "assistant-1",
        annotationId: "source-1",
        operation: "upsert",
      },
    ]);
    expect(applied.agentKit.annotations).toEqual([desired]);
    expect(retried.agentKit.annotations).toEqual([desired]);
    expect(concurrentlyDeleted.agentKit.annotations).toEqual([]);
    expect(applied.agentKit).not.toHaveProperty("annotationUpserts");
  });

  it("preserves a saved run duration when a later client copy omits it", () => {
    const existing = {
      messages: [
        {
          message: {
            id: "assistant-1",
            role: "assistant",
            content: [{ type: "text", text: "Done." }],
            status: { type: "complete", reason: "stop" },
            metadata: {
              runId: "run-1",
              custom: { agentNativeRunDurationMs: 12_000 },
            },
          },
          parentId: null,
        },
      ],
    };
    const incoming = {
      messages: [
        {
          message: {
            id: "assistant-1",
            role: "assistant",
            content: [{ type: "text", text: "Done." }],
            status: { type: "complete", reason: "stop" },
            metadata: { runId: "run-1" },
          },
          parentId: null,
        },
      ],
    };

    const merged = mergeThreadDataForClientSave(existing, incoming);

    expect(
      merged.messages[0].message.metadata.custom.agentNativeRunDurationMs,
    ).toBe(12_000);
  });

  it("preserves server-only assistant messages when a stale client save arrives", () => {
    const existing = {
      queuedMessages: [{ id: "queued", text: "next" }],
      messages: [
        {
          role: "user",
          id: "user-1",
          content: [{ type: "text", text: "start" }],
        },
        {
          role: "assistant",
          id: "server-run-1",
          content: [{ type: "text", text: "server answer" }],
          status: { type: "complete", reason: "stop" },
          metadata: { runId: "run-1" },
        },
      ],
    };
    const staleIncoming = {
      messages: [
        {
          role: "user",
          id: "user-1",
          content: [{ type: "text", text: "start" }],
        },
      ],
    };

    const merged = mergeThreadDataForClientSave(existing, staleIncoming);

    expect(merged.queuedMessages).toEqual([{ id: "queued", text: "next" }]);
    expect(merged.messages.map((entry: any) => entry.message.id)).toEqual([
      "user-1",
      "server-run-1",
    ]);
    expect(merged.messages[0].parentId).toBeNull();
    expect(merged.messages[1].parentId).toBe("user-1");
    expect(merged.headId).toBe("server-run-1");
  });

  it("keeps the newest server branch active when a stale branch is merged", () => {
    const existing = {
      messages: [
        {
          message: {
            id: "user-1",
            role: "user",
            createdAt: "2026-05-17T12:00:00.000Z",
            content: [{ type: "text", text: "start" }],
          },
          parentId: null,
        },
        {
          message: {
            id: "assistant-server",
            role: "assistant",
            createdAt: "2026-05-17T12:00:01.000Z",
            content: [{ type: "text", text: "server answer" }],
            status: { type: "complete", reason: "stop" },
          },
          parentId: "user-1",
        },
      ],
      headId: "assistant-server",
    };
    const staleIncoming = {
      messages: [
        {
          message: {
            id: "user-1",
            role: "user",
            createdAt: "2026-05-17T12:00:00.000Z",
            content: [{ type: "text", text: "start" }],
          },
          parentId: null,
        },
      ],
      headId: "user-1",
    };

    const merged = mergeThreadDataForClientSave(existing, staleIncoming);

    expect(merged.headId).toBe("assistant-server");
    expect(merged.messages.map((entry: any) => entry.message.id)).toEqual([
      "user-1",
      "assistant-server",
    ]);
  });

  it("drops empty assistant placeholders when the real server answer arrives", () => {
    const existing = {
      messages: [
        {
          message: {
            id: "user-1",
            role: "user",
            content: [{ type: "text", text: "test" }],
          },
          parentId: null,
        },
        {
          message: {
            id: "placeholder",
            role: "assistant",
            content: [],
          },
          parentId: "user-1",
        },
      ],
      headId: "placeholder",
    };
    const incoming = {
      messages: [
        {
          message: {
            id: "user-1",
            role: "user",
            content: [{ type: "text", text: "test" }],
          },
          parentId: null,
        },
        {
          message: {
            id: "server-run-1",
            role: "assistant",
            content: [{ type: "text", text: "Done." }],
            status: { type: "complete", reason: "stop" },
            metadata: { runId: "run-1" },
          },
          parentId: "user-1",
        },
      ],
      headId: "server-run-1",
    };

    const merged = mergeThreadDataForClientSave(existing, incoming);

    expect(merged.messages.map((entry: any) => entry.message.id)).toEqual([
      "user-1",
      "server-run-1",
    ]);
    expect(merged.messages[1].parentId).toBe("user-1");
    expect(merged.headId).toBe("server-run-1");
  });

  it("preserves non-runtime top-level thread metadata across stale client saves", () => {
    const existing = {
      engineMeta: { engineName: "builder", model: "claude-sonnet-4" },
      _debugRuns: [{ runId: "run-1" }],
      messages: [
        {
          id: "user-1",
          role: "user",
          content: [{ type: "text", text: "start" }],
        },
      ],
    };
    const staleIncoming = {
      messages: [
        {
          id: "user-1",
          role: "user",
          content: [{ type: "text", text: "start" }],
        },
      ],
    };

    const merged = mergeThreadDataForClientSave(existing, staleIncoming);

    expect(merged.engineMeta).toEqual({
      engineName: "builder",
      model: "claude-sonnet-4",
    });
    expect(merged._debugRuns).toEqual([{ runId: "run-1" }]);
  });

  it("can treat queued messages as authoritative when clearing the queue", () => {
    const existing = {
      queuedMessages: [{ id: "queued", text: "next" }],
      messages: [
        {
          id: "user-1",
          role: "user",
          content: [{ type: "text", text: "start" }],
        },
      ],
    };
    const incoming = {
      messages: [
        {
          id: "user-1",
          role: "user",
          content: [{ type: "text", text: "start" }],
        },
      ],
    };

    const merged = mergeThreadDataForClientSave(existing, incoming, {
      preserveExistingQueuedMessages: false,
    });

    expect(merged.queuedMessages).toBeUndefined();
  });

  // The chat UI saves AgentKit messages into `messages` under their own ids and
  // without a runId; only the AgentKit events say which run produced them.
  const clientSavedReply = (status: string, text: string) => ({
    message: {
      id: "agentkit-reply",
      role: "assistant",
      status,
      content: [{ type: "text", text }],
    },
    parentId: "user-1",
  });
  const userEntry = {
    message: {
      id: "user-1",
      role: "user",
      content: [{ type: "text", text: "Write forty lines" }],
    },
    parentId: null,
  };
  const replyEvents = {
    events: [
      {
        type: "message.completed",
        runId: "run-1",
        message: { id: "agentkit-reply", role: "assistant" },
      },
    ],
  };

  it("folds a finished run into the reply the chat UI already saved for it", () => {
    const serverReply = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "L1 one\nL40 forty" } },
        { seq: 1, event: { type: "done" } },
      ],
      "run-1",
      { turnId: "turn-1" },
    );

    const folded = foldAssistantTurn(
      {
        messages: [userEntry, clientSavedReply("streaming", "L1 one")],
        agentKit: replyEvents,
      },
      serverReply!,
      { turnId: "turn-1", runId: "run-1" },
    );

    const replies = folded.messages.filter(
      (entry: any) => entry.message.role === "assistant",
    );
    expect(replies).toHaveLength(1);
    expect(replies[0].message.status).toMatchObject({ type: "complete" });
    expect(replies[0].message.content).toEqual([
      { type: "text", text: "L1 one\nL40 forty" },
    ]);
  });

  it("drops a stale mid-stream copy the chat UI saves after the server folded the run", () => {
    const serverReply = {
      message: {
        id: "server-run-1",
        role: "assistant",
        status: { type: "complete", reason: "stop" },
        content: [{ type: "text", text: "L1 one\nL40 forty" }],
        metadata: { runId: "run-1", custom: { foldedRunIds: ["run-1"] } },
      },
      parentId: "user-1",
    };

    const merged = mergeThreadDataForClientSave(
      { messages: [userEntry, serverReply] },
      {
        messages: [userEntry, clientSavedReply("streaming", "L1 one")],
        agentKit: replyEvents,
      },
    );

    expect(
      merged.messages.filter(
        (entry: any) => entry.message.role === "assistant",
      ),
    ).toEqual([serverReply]);
  });

  it("leaves one reply for a run whose server and chat UI copies are both already stored", () => {
    const serverReply = {
      message: {
        id: "server-run-1",
        role: "assistant",
        status: { type: "complete", reason: "stop" },
        content: [{ type: "text", text: "L1 one\nL40 forty" }],
        metadata: { runId: "run-1", custom: { foldedRunIds: ["run-1"] } },
      },
      parentId: "user-1",
    };

    const merged = mergeThreadDataForClientSave(
      {
        messages: [
          userEntry,
          serverReply,
          clientSavedReply("streaming", "L1 one"),
        ],
      },
      {
        messages: [
          userEntry,
          clientSavedReply("complete", "L1 one\nL40 forty"),
        ],
        agentKit: replyEvents,
      },
    );

    expect(
      merged.messages.filter(
        (entry: any) => entry.message.role === "assistant",
      ),
    ).toEqual([serverReply]);
  });

  // Beta thread 57d652b5 (analytics): the page saved its reply mid-stream,
  // reloaded, replayed the run into a new message, and the stored partial
  // came back as a second reply next to the full one.
  const reloadUser = {
    id: "message-9f5d83d4",
    role: "user",
    parts: [{ type: "text", text: "Write exactly 40 lines." }],
  };
  const reloadPartial = {
    id: "message-2d1fbdfa",
    role: "assistant",
    status: "streaming",
    parts: [{ type: "text", text: "927A6CBCE7-L1: Number one begins" }],
  };
  const reloadReplayed = {
    id: "message-96e6985a",
    role: "assistant",
    status: "streaming",
    parts: [
      {
        type: "text",
        text: "927A6CBCE7-L1: Number one begins every counting sequence.\n927A6CBCE7-L2: Two",
      },
    ],
  };
  const runStarted = {
    id: "run-1:1",
    runId: "run-1",
    sequence: 1,
    type: "run.started",
  };
  const messageCreated = (id: string, runId = "run-1") => ({
    id: `${runId}:${id}`,
    runId,
    type: "message.created",
    message: { id, role: "assistant", parts: [] },
  });
  const entry = (message: any, parentId: string | null) => ({
    message: {
      id: message.id,
      role: message.role,
      status: message.status,
      content: message.parts,
    },
    parentId,
  });

  // As stored: only the prompt records its run; compacted events no longer
  // name the partial's.
  const submittedPrompt = {
    message: {
      ...entry(reloadUser, null).message,
      metadata: { custom: { submittedRunId: "run-1" } },
    },
    parentId: null,
  };

  it("drops the partial reply a reloaded page replaced by replaying the run", () => {
    const user = reloadUser;
    const partial = reloadPartial;
    const replayed = { ...reloadReplayed, status: "complete" };

    const beforeReload = {
      messages: [submittedPrompt, entry(partial, user.id)],
      agentKit: { messages: [user, partial], events: [runStarted] },
    };
    const afterReload = mergeThreadDataForClientSave(beforeReload, {
      messages: [submittedPrompt, entry(replayed, user.id)],
      agentKit: {
        messages: [user, replayed],
        events: [runStarted, messageCreated(replayed.id)],
      },
    });

    expect(afterReload.agentKit.messages.map((m: any) => m.id)).toEqual([
      user.id,
      replayed.id,
    ]);
    expect(afterReload.messages.map((e: any) => e.message.id)).toEqual([
      user.id,
      replayed.id,
    ]);
  });

  it("drops the partial reply once the replayed reply finishes, even when a save still carries both", () => {
    const finished = { ...reloadReplayed, status: "complete" };
    const merged = mergeThreadDataForClientSave(
      {
        messages: [
          entry(reloadUser, null),
          entry(reloadPartial, reloadUser.id),
        ],
        agentKit: {
          messages: [reloadUser, reloadPartial],
          events: [runStarted, messageCreated(reloadPartial.id)],
        },
      },
      {
        messages: [
          entry(reloadUser, null),
          entry(reloadPartial, reloadUser.id),
          entry(finished, reloadUser.id),
        ],
        agentKit: {
          messages: [reloadUser, reloadPartial, finished],
          events: [
            runStarted,
            messageCreated(reloadPartial.id),
            messageCreated(finished.id),
          ],
        },
      },
    );

    expect(merged.agentKit.messages.map((m: any) => m.id)).toEqual([
      reloadUser.id,
      finished.id,
    ]);
    expect(merged.messages.map((e: any) => e.message.id)).toEqual([
      reloadUser.id,
      finished.id,
    ]);
  });

  it("keeps a streaming reply a save carries while its prompt's newer reply is unfinished or from another run", () => {
    const otherRun = {
      ...reloadReplayed,
      id: "message-other-run",
      status: "complete",
    };
    const unfinished = { ...reloadReplayed, status: "streaming" };
    for (const [newer, runId] of [
      [otherRun, "run-2"],
      [unfinished, "run-1"],
    ] as const) {
      const merged = mergeThreadDataForClientSave(
        {
          messages: [
            entry(reloadUser, null),
            entry(reloadPartial, reloadUser.id),
          ],
          agentKit: {
            messages: [reloadUser, reloadPartial],
            events: [runStarted, messageCreated(reloadPartial.id)],
          },
        },
        {
          messages: [
            entry(reloadUser, null),
            entry(reloadPartial, reloadUser.id),
            entry(newer, reloadUser.id),
          ],
          agentKit: {
            messages: [reloadUser, reloadPartial, newer],
            events: [
              runStarted,
              messageCreated(reloadPartial.id),
              messageCreated(newer.id, runId),
            ],
          },
        },
      );

      expect(merged.agentKit.messages.map((m: any) => m.id)).toEqual([
        reloadUser.id,
        reloadPartial.id,
        newer.id,
      ]);
      expect(merged.messages.map((e: any) => e.message.id)).toEqual([
        reloadUser.id,
        reloadPartial.id,
        newer.id,
      ]);
    }
  });

  it("keeps the replayed reply when a stale tab saves the old partial after it", () => {
    for (const status of ["streaming", "complete"]) {
      const replayed = { ...reloadReplayed, status };
      const merged = mergeThreadDataForClientSave(
        {
          messages: [submittedPrompt, entry(replayed, reloadUser.id)],
          agentKit: {
            messages: [reloadUser, replayed],
            events: [runStarted, messageCreated(replayed.id)],
          },
        },
        {
          messages: [submittedPrompt, entry(reloadPartial, reloadUser.id)],
          agentKit: {
            messages: [reloadUser, reloadPartial],
            events: [runStarted, messageCreated(reloadPartial.id)],
          },
        },
      );

      const kept =
        status === "complete" ? [replayed.id] : [replayed.id, reloadPartial.id];
      expect(merged.agentKit.messages.map((m: any) => m.id)).toEqual([
        reloadUser.id,
        ...kept,
      ]);
      expect(merged.messages.map((e: any) => e.message.id)).toEqual([
        reloadUser.id,
        ...kept,
      ]);
    }
  });

  it("keeps an active reply when another run answers the same prompt", () => {
    const otherRun = {
      ...reloadReplayed,
      id: "message-other-run",
      status: "complete",
    };
    const merged = mergeThreadDataForClientSave(
      {
        messages: [submittedPrompt, entry(reloadPartial, reloadUser.id)],
        agentKit: {
          messages: [reloadUser, reloadPartial],
          events: [runStarted, messageCreated(reloadPartial.id)],
        },
      },
      {
        messages: [submittedPrompt, entry(otherRun, reloadUser.id)],
        agentKit: {
          messages: [reloadUser, otherRun],
          events: [messageCreated(otherRun.id, "run-2")],
        },
      },
    );

    expect(merged.agentKit.messages.map((m: any) => m.id)).toEqual([
      reloadUser.id,
      reloadPartial.id,
      otherRun.id,
    ]);
    expect(merged.messages.map((e: any) => e.message.id)).toEqual([
      reloadUser.id,
      reloadPartial.id,
      otherRun.id,
    ]);
  });

  it("keeps a stored mid-stream reply a save that never saw it does not answer", () => {
    const user = {
      id: "user-1",
      role: "user",
      parts: [{ type: "text", text: "Write forty lines" }],
    };
    const streaming = {
      id: "agentkit-reply",
      role: "assistant",
      status: "streaming",
      parts: [{ type: "text", text: "L1 one" }],
    };

    const merged = mergeThreadDataForClientSave(
      {
        messages: [userEntry, clientSavedReply("streaming", "L1 one")],
        agentKit: { messages: [user, streaming] },
      },
      { messages: [userEntry], agentKit: { messages: [user] } },
    );

    expect(merged.agentKit.messages.map((m: any) => m.id)).toEqual([
      "user-1",
      "agentkit-reply",
    ]);
    expect(merged.messages.map((e: any) => e.message.id)).toEqual([
      "user-1",
      "agentkit-reply",
    ]);
  });

  it("keeps the durable queue over a stale save's copy of it", () => {
    const existing = {
      _claimedQueuedMessageIds: ["queued-1"],
      queuedMessages: [],
      messages: [
        {
          id: "user-1",
          role: "user",
          content: [{ type: "text", text: "run the report" }],
        },
      ],
    };
    const staleIncoming = {
      queuedMessages: [
        { id: "queued-1", text: "run the report" },
        { id: "queued-2", text: "send the summary" },
      ],
      messages: existing.messages,
    };

    const merged = mergeThreadDataForClientSave(existing, staleIncoming);

    expect(merged._claimedQueuedMessageIds).toEqual(["queued-1"]);
    expect(merged.queuedMessages).toEqual([]);
  });

  it("does not allow a client save to create the server-owned queue", () => {
    const merged = mergeThreadDataForClientSave(
      { messages: [] },
      {
        messages: [],
        queuedMessages: [{ id: "forged", text: "Bypass readiness" }],
      },
    );

    expect(merged.queuedMessages).toBeUndefined();
  });

  it("dedupes a client-save user message against the server's submittedRunId copy of the same prompt", () => {
    const existing = {
      messages: [
        {
          message: {
            id: "server-user-run-2026-05-10",
            role: "user",
            content: [{ type: "text", text: "make me a deck about pumpkins" }],
            metadata: { custom: { submittedRunId: "run-2026-05-10" } },
          },
          parentId: null,
        },
      ],
    };
    const incoming = {
      messages: [
        {
          message: {
            id: "client-runtime-id",
            role: "user",
            content: [{ type: "text", text: "make me a deck about pumpkins" }],
            attachments: [],
            metadata: { custom: {} },
          },
          parentId: null,
        },
      ],
    };

    const merged = mergeThreadDataForClientSave(existing, incoming);

    expect(merged.messages).toHaveLength(1);
    expect(merged.messages[0].message.id).toBe("client-runtime-id");
  });

  it("keeps a terminal server message over a stale same-run partial", () => {
    const existing = {
      messages: [
        {
          role: "assistant",
          id: "server-run-1",
          content: [{ type: "text", text: "Final answer" }],
          status: { type: "complete", reason: "stop" },
          metadata: { runId: "run-1" },
        },
      ],
    };
    const staleIncoming = {
      messages: [
        {
          role: "assistant",
          id: "assistant-partial",
          content: [{ type: "text", text: "Final" }],
          status: { type: "running" },
          metadata: { custom: { runId: "run-1" } },
        },
      ],
    };

    const merged = mergeThreadDataForClientSave(existing, staleIncoming);

    expect(merged.messages).toHaveLength(1);
    expect(merged.messages[0].message.id).toBe("server-run-1");
    expect(merged.messages[0].message.content).toEqual([
      { type: "text", text: "Final answer" },
    ]);
  });

  it("dedupes a clean client tool-call turn against the server fold of the same turn", () => {
    const existing = {
      messages: [
        {
          message: {
            id: "server-run-1",
            role: "assistant",
            content: [
              {
                type: "tool-call",
                toolCallId: "run-1:tc_1",
                toolName: "bigquery",
                argsText: '{"sql":"select 1"}',
                args: { sql: "select 1" },
                result: "rows",
              },
            ],
            status: { type: "complete", reason: "stop" },
            metadata: { runId: "run-1", custom: { turnId: "turn-1" } },
          },
          parentId: null,
        },
      ],
    };
    const incoming = {
      messages: [
        {
          message: {
            id: "aui-abc",
            role: "assistant",
            content: [
              {
                type: "tool-call",
                toolCallId: "tc_1",
                toolName: "bigquery",
                argsText: '{"sql":"select 1"}',
                args: { sql: "select 1" },
                result: "rows",
              },
            ],
            status: { type: "complete", reason: "stop" },
            metadata: { custom: { requestMode: "chat" } },
          },
          parentId: null,
        },
      ],
    };

    const merged = mergeThreadDataForClientSave(existing, incoming);
    expect(merged.messages).toHaveLength(1);
  });

  it("matches server-persisted user attachments to later client saves by attachment metadata", () => {
    const existing = {
      messages: [
        buildUserMessage({
          text: "Use the attached context.",
          runId: "run-user",
          attachments: [
            {
              type: "file",
              name: "gong-transcript.txt",
              contentType: "text/plain",
              text: "truncated transcript",
            },
          ],
        }),
      ],
    };
    const incoming = {
      messages: [
        {
          id: "client-user",
          role: "user",
          content: [{ type: "text", text: "Use the attached context." }],
          attachments: [
            {
              id: "client-attachment",
              type: "file",
              name: "gong-transcript.txt",
              contentType: "text/plain",
              status: { type: "complete" },
              content: [
                {
                  type: "text",
                  text: '<attachment name="gong-transcript.txt">\nfull transcript\n</attachment>',
                },
              ],
            },
          ],
        },
      ],
    };

    const merged = mergeThreadDataForClientSave(existing, incoming);

    expect(merged.messages).toHaveLength(1);
    expect(merged.messages[0].message.id).toBe("client-user");
  });

  it("rewrites assistant parent links when a duplicate server user id is replaced by the client id", () => {
    const existing = {
      messages: [
        {
          message: {
            id: "server-user-run-1",
            role: "user",
            content: [{ type: "text", text: "make this slide punchier" }],
            metadata: { custom: { submittedRunId: "run-1" } },
          },
          parentId: null,
        },
        {
          message: {
            id: "server-run-1",
            role: "assistant",
            content: [{ type: "text", text: "Done." }],
            status: { type: "complete", reason: "stop" },
            metadata: { runId: "run-1" },
          },
          parentId: "server-user-run-1",
        },
      ],
    };
    const incoming = {
      messages: [
        {
          message: {
            id: "client-user-1",
            role: "user",
            content: [{ type: "text", text: "make this slide punchier" }],
            attachments: [],
            metadata: { custom: {} },
          },
          parentId: null,
        },
      ],
    };

    const merged = mergeThreadDataForClientSave(existing, incoming);

    expect(merged.messages.map((entry: any) => entry.message.id)).toEqual([
      "client-user-1",
      "server-run-1",
    ]);
    expect(merged.messages[1].parentId).toBe("client-user-1");
  });

  it("does not rewrite a child's parentId onto the wrong twin when two structurally identical messages are merged", () => {
    const existing = {
      messages: [
        {
          message: {
            id: "u1",
            role: "user",
            content: [{ type: "text", text: "the prompt" }],
            metadata: { custom: {} },
          },
          parentId: null,
        },
        {
          message: {
            id: "a1",
            role: "assistant",
            content: [{ type: "text", text: "identical reply" }],
            status: { type: "complete", reason: "stop" },
            metadata: { runId: "run-1", custom: { label: "first" } },
          },
          parentId: "u1",
        },
        {
          message: {
            id: "a2",
            role: "assistant",
            content: [{ type: "text", text: "identical reply" }],
            status: { type: "complete", reason: "stop" },
            metadata: { runId: "run-2", custom: { label: "second" } },
          },
          parentId: "u1",
        },
        {
          message: {
            id: "followup",
            role: "user",
            content: [{ type: "text", text: "thanks!" }],
            metadata: { custom: {} },
          },
          parentId: "a1",
        },
      ],
    };
    const incoming = {
      messages: [
        {
          message: {
            id: "u1",
            role: "user",
            content: [{ type: "text", text: "the prompt" }],
            metadata: { custom: {} },
          },
          parentId: null,
        },
        {
          message: {
            id: "ca2",
            role: "assistant",
            content: [{ type: "text", text: "identical reply" }],
            status: { type: "complete", reason: "stop" },
            metadata: { runId: "run-2", custom: { label: "second" } },
          },
          parentId: "u1",
        },
        {
          message: {
            id: "ca1",
            role: "assistant",
            content: [{ type: "text", text: "identical reply" }],
            status: { type: "complete", reason: "stop" },
            metadata: { runId: "run-1", custom: { label: "first" } },
          },
          parentId: "u1",
        },
      ],
    };

    const merged = mergeThreadDataForClientSave(existing, incoming);

    expect(merged.messages).toHaveLength(4);
    const byRunId = (runId: string) =>
      merged.messages.find(
        (entry: any) => entry.message.metadata?.runId === runId,
      );
    const followup = merged.messages.find(
      (entry: any) => entry.message.id === "followup",
    );
    expect(byRunId("run-1").message.metadata.custom.label).toBe("first");
    expect(byRunId("run-2").message.metadata.custom.label).toBe("second");
    expect(followup.parentId).toBe(byRunId("run-1").message.id);
  });
});

describe("normalizeThreadRepository", () => {
  it("wraps legacy flat messages and repairs missing parent links", () => {
    const normalized = normalizeThreadRepository({
      headId: "missing-head",
      messages: [
        {
          id: "user-1",
          role: "user",
          content: [{ type: "text", text: "start" }],
        },
        {
          message: {
            id: "assistant-1",
            role: "assistant",
            content: [{ type: "text", text: "done" }],
            status: { type: "complete", reason: "stop" },
          },
          parentId: "does-not-exist",
        },
      ],
    });

    expect(normalized.headId).toBe("assistant-1");
    expect(normalized.messages).toEqual([
      expect.objectContaining({
        parentId: null,
        message: expect.objectContaining({ id: "user-1" }),
      }),
      expect.objectContaining({
        parentId: "user-1",
        message: expect.objectContaining({ id: "assistant-1" }),
      }),
    ]);
  });

  it("deduplicates message ids while keeping the latest message payload", () => {
    const normalized = normalizeThreadRepository({
      headId: "missing-head",
      messages: [
        {
          message: {
            id: "user-1",
            role: "user",
            content: [{ type: "text", text: "old prompt" }],
          },
          parentId: null,
        },
        {
          message: {
            id: "assistant-1",
            role: "assistant",
            content: [{ type: "text", text: "answer" }],
            status: { type: "complete", reason: "stop" },
          },
          parentId: "user-1",
        },
        {
          message: {
            id: "user-1",
            role: "user",
            content: [{ type: "text", text: "newer prompt" }],
          },
          parentId: null,
        },
      ],
    });

    expect(normalized.messages.map((entry: any) => entry.message.id)).toEqual([
      "user-1",
      "assistant-1",
    ]);
    expect(normalized.messages[0]).toEqual(
      expect.objectContaining({
        parentId: null,
        message: expect.objectContaining({
          id: "user-1",
          content: [{ type: "text", text: "newer prompt" }],
        }),
      }),
    );
    expect(normalized.messages[1]).toEqual(
      expect.objectContaining({
        parentId: "user-1",
        message: expect.objectContaining({ id: "assistant-1" }),
      }),
    );
    expect(normalized.headId).toBe("assistant-1");
  });

  it("deduplicates persisted assistant tool call ids", () => {
    const normalized = normalizeThreadRepository({
      messages: [
        {
          message: {
            id: "assistant-1",
            role: "assistant",
            content: [
              { type: "tool-call", toolCallId: "tc_1", toolName: "search" },
              { type: "tool-call", toolCallId: "tc_1", toolName: "search" },
              { type: "tool-call", toolCallId: "tc_1", toolName: "search" },
            ],
          },
          parentId: null,
        },
      ],
    });

    expect(
      normalized.messages[0].message.content.map(
        (part: any) => part.toolCallId,
      ),
    ).toEqual(["tc_1", "tc_1__dedup_2", "tc_1__dedup_3"]);
  });
});

describe("buildRepositoryFromCodeAgentTranscript", () => {
  it("builds assistant-ui repository entries from Code transcript turns", () => {
    const repo = buildRepositoryFromCodeAgentTranscript([
      {
        id: "evt-user",
        runId: "run-code",
        kind: "user",
        message: "Fix the bug",
        createdAt: "2026-05-17T12:00:00.000Z",
        metadata: {
          attachments: [
            {
              name: "notes.txt",
              type: "text/plain",
              text: "stack trace",
            },
          ],
        },
      },
      {
        id: "evt-assistant",
        runId: "run-code",
        kind: "system",
        message: "I found the issue.",
        createdAt: "2026-05-17T12:00:01.000Z",
        metadata: { role: "assistant" },
      },
      {
        id: "evt-thinking",
        runId: "run-code",
        kind: "status",
        message: "I should run the focused test.",
        createdAt: "2026-05-17T12:00:01.500Z",
        metadata: { type: "thinking" },
      },
      {
        id: "evt-tool-start",
        runId: "run-code",
        kind: "status",
        message: "Running tests.",
        createdAt: "2026-05-17T12:00:02.000Z",
        metadata: { type: "tool_start", tool: "test", input: { file: "x" } },
      },
      {
        id: "evt-tool-done",
        runId: "run-code",
        kind: "status",
        message: "Finished tests.",
        createdAt: "2026-05-17T12:00:03.000Z",
        metadata: { type: "tool_done", tool: "test", result: "ok" },
      },
    ]);

    expect(repo.messages).toHaveLength(2);
    expect(repo.messages[0]?.message.role).toBe("user");
    expect(repo.messages[0]?.message.attachments?.[0]?.name).toBe("notes.txt");
    expect(repo.messages[1]?.message.role).toBe("assistant");
    expect(repo.messages[1]?.message.content).toEqual([
      { type: "text", text: "I found the issue." },
      { type: "reasoning", text: "I should run the focused test." },
      {
        type: "tool-call",
        toolCallId: "code-tool-evt-tool-start",
        toolName: "test",
        argsText: '{\n  "file": "x"\n}',
        args: { file: "x" },
        result: "ok",
      },
    ]);
    expect(repo.headId).toBe(repo.messages[1]?.message.id);
  });

  it("attaches an approval key to a historical bash tool-call still awaiting approval", () => {
    const repo = buildRepositoryFromCodeAgentTranscript([
      {
        id: "evt-tool-start",
        runId: "run-code",
        kind: "status",
        message: "Running bash.",
        createdAt: "2026-05-17T12:00:02.000Z",
        metadata: {
          type: "tool_start",
          tool: "bash",
          input: { command: "rm -rf tmp" },
        },
      },
      {
        id: "evt-tool-done",
        runId: "run-code",
        kind: "status",
        message: "Finished bash.",
        createdAt: "2026-05-17T12:00:03.000Z",
        metadata: {
          type: "tool_done",
          tool: "bash",
          result: [
            "Approval required before running this command: destructive recursive delete.",
            "Approval id: approval-20260710120000",
            "Command: rm -rf tmp",
          ].join("\n"),
        },
      },
    ]);

    expect(repo.messages[0]?.message.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolName: "bash",
        approval: { approvalKey: "approval-20260710120000" },
      }),
    ]);
  });

  it("does not attach an approval key to a historical tool-call once resolved", () => {
    const repo = buildRepositoryFromCodeAgentTranscript([
      {
        id: "evt-tool-start",
        runId: "run-code",
        kind: "status",
        message: "Running bash.",
        createdAt: "2026-05-17T12:00:02.000Z",
        metadata: {
          type: "tool_start",
          tool: "bash",
          input: { command: "rm -rf tmp" },
        },
      },
      {
        id: "evt-tool-done",
        runId: "run-code",
        kind: "status",
        message: "Finished bash.",
        createdAt: "2026-05-17T12:00:03.000Z",
        metadata: {
          type: "tool_done",
          tool: "bash",
          result: [
            "Approval required before running this command: destructive recursive delete.",
            "Approval id: approval-20260710120000",
            "Command: rm -rf tmp",
          ].join("\n"),
        },
      },
      {
        id: "evt-approved",
        runId: "run-code",
        kind: "status",
        message: "Approved command; running now.",
        createdAt: "2026-05-17T12:00:04.000Z",
        metadata: {
          status: "running",
          phase: "approval-running",
          approvalId: "approval-20260710120000",
        },
      },
    ]);

    const toolPart = repo.messages[0]?.message.content?.[0];
    expect(toolPart).toMatchObject({ type: "tool-call", toolName: "bash" });
    expect(toolPart.approval).toBeUndefined();
  });

  it("can hide credential status messages from imported Code history", () => {
    const repo = buildRepositoryFromCodeAgentTranscript(
      [
        {
          id: "evt-status",
          runId: "run-code",
          kind: "status",
          message: "Missing credentials for a provider.",
          createdAt: "2026-05-17T12:00:00.000Z",
          metadata: { type: "error" },
        },
      ],
      { hideCredentialMessages: true },
    );

    expect(repo.messages).toEqual([]);
  });

  it("hides credential events via the structured signal even with neutral message text", () => {
    const repo = buildRepositoryFromCodeAgentTranscript(
      [
        {
          id: "evt-status",
          runId: "run-code",
          kind: "status",
          message: "Provider unavailable.",
          createdAt: "2026-05-17T12:00:00.000Z",
          metadata: { type: "error" },
          signal: "credential-gap",
        },
      ],
      { hideCredentialMessages: true },
    );

    expect(repo.messages).toEqual([]);
  });
});

describe("upsertUserMessage", () => {
  it("flags inline image data in attachments but allows plain chat examples", () => {
    expect(
      containsInlineAttachmentPayload({
        messages: [
          {
            message: {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "A short example: data:image/png;base64,AA==",
                },
              ],
            },
          },
        ],
      }),
    ).toBe(false);
    expect(
      containsInlineAttachmentPayload({
        messages: [
          {
            message: {
              role: "user",
              content: [
                {
                  type: "text",
                  text: `Full image payload: data:image/png;base64,${"A".repeat(128)}`,
                },
              ],
            },
          },
        ],
      }),
    ).toBe(false);
    expect(
      containsInlineAttachmentPayload({
        type: "image",
        name: "reference.png",
        data: "A".repeat(128),
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        type: "image",
        name: "tiny.gif",
        contentType: "image/gif",
        data: "R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        type: "image",
        name: "reference.png",
        url: "data:image/png;base64,INLINE_BYTES",
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        type: "image",
        name: "reference.png",
        dataURL: "data:image/png;base64,INLINE_BYTES",
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        type: "image",
        name: "reference.png",
        dataURL: "A".repeat(128),
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        type: "image",
        name: "reference.png",
        url: "A".repeat(128),
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        type: "image",
        name: "tiny.gif",
        contentType: "image/gif",
        url: "R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        type: "image",
        name: "reference.png",
        metadata: { preview: `data:image/png;base64,${"A".repeat(128)}` },
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        type: "image",
        name: "reference.png",
        metadata: { base64: "A".repeat(128) },
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        type: "image",
        name: "reference.png",
        metadata: { bytes: [0, 1, 2, 255] },
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        type: "file",
        data: "hello",
      }),
    ).toBe(false);
    expect(
      containsInlineAttachmentPayload({
        attachments: [
          {
            data: `data:image/png;base64,${"A".repeat(128)}`,
          },
        ],
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        metadata: {
          attachments: [
            {
              nested: {
                payload: {
                  data: `data:image/png;base64,${"A".repeat(128)}`,
                },
              },
            },
          ],
        },
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        attachments: [{ data: "A".repeat(128) }],
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        attachments: [{ data: "hello" }],
      }),
    ).toBe(false);
    expect(
      containsInlineAttachmentPayload({
        attachments: [{ metadata: { preview: "A".repeat(128) } }],
      }),
    ).toBe(true);
    expect(
      containsInlineAttachmentPayload({
        attachments: [{ bytes: new Uint8Array([0, 1, 2, 255]) }],
      }),
    ).toBe(true);
  });

  it("allows inline-like content in assistant text and tool inputs", () => {
    expect(
      containsInlineAttachmentPayload({
        messages: [
          {
            message: {
              role: "assistant",
              content: [
                {
                  type: "text",
                  text: `Generated example: data:image/png;base64,${"A".repeat(128)}`,
                },
                {
                  type: "tool-call",
                  argsText: `data:image/png;base64,${"A".repeat(128)}`,
                },
              ],
            },
          },
        ],
      }),
    ).toBe(false);
  });

  it("reconciles an already persisted queue submission without duplicating it", () => {
    const user = buildUserMessage({
      text: "Run once",
      runId: "run-1",
      queuedMessageId: "queued-1",
    });
    const result = applySubmittedUserMessage(
      {
        messages: [
          { message: user, parentId: null },
          {
            message: {
              id: "later-user",
              role: "user",
              content: [{ type: "text", text: "Later message" }],
            },
            parentId: user.id,
          },
        ],
        queuedMessages: [{ id: "queued-1", text: "Run once" }],
      },
      user,
      { id: "queued-1", claimId: "tab-1" },
    );

    expect(result.status).toBe("already_submitted");
    if (
      result.status === "already_claimed" ||
      result.status === "claim_expired" ||
      result.status === "submission_expired"
    ) {
      throw new Error("Expected an already-submitted result.");
    }
    expect(result.repo.messages).toHaveLength(2);
    expect(result.repo.queuedMessages).toEqual([]);
  });

  it("rejects deadline-bound prompts that expire before durable submission", () => {
    const submissionExpiresAt = Date.now() - 1;
    const direct = applySubmittedUserMessage(
      {},
      buildUserMessage({
        text: "Retry this deck prompt",
        runId: "run-direct",
        submissionExpiresAt,
      }),
    );
    expect(direct).toEqual({ status: "submission_expired" });

    const queued = applySubmittedUserMessage(
      {
        queuedMessages: [
          {
            id: "queued-retry",
            text: "Retry this deck prompt",
            promotionClaim: { id: "tab-1", expiresAt: Date.now() + 60_000 },
          },
        ],
      },
      buildUserMessage({
        text: "Retry this deck prompt",
        runId: "run-queued",
        queuedMessageId: "queued-retry",
        submissionExpiresAt,
      }),
      { id: "queued-retry", claimId: "tab-1" },
    );
    expect(queued).toEqual({ status: "submission_expired" });
  });

  it("accepts an expired direct replay only when its run was already saved", () => {
    const first = applySubmittedUserMessage(
      {},
      buildUserMessage({
        text: "Retry this deck prompt",
        runId: "run-direct",
        submissionExpiresAt: Date.now() + 60_000,
      }),
    );
    if (!("repo" in first)) throw new Error("Expected a submitted result.");

    const later = applySubmittedUserMessage(
      first.repo,
      buildUserMessage({ text: "A later prompt", runId: "run-later" }),
    );
    if (!("repo" in later)) throw new Error("Expected a submitted result.");

    const replay = applySubmittedUserMessage(
      later.repo,
      buildUserMessage({
        text: "Retry this deck prompt",
        runId: "run-direct",
        submissionExpiresAt: Date.now() - 1,
      }),
    );

    expect(replay).toEqual({ status: "already_submitted", repo: later.repo });
    if (!("repo" in replay)) throw new Error("Expected an idempotent replay.");
    expect(replay.repo.messages).toHaveLength(2);
  });

  it("removes a same-ID queued retry when a direct run commits", () => {
    const queued = { id: "message-direct-race", text: "Run once" };
    const userMessage = buildUserMessage({
      text: queued.text,
      runId: "run-direct-race",
      agentKitMessageId: queued.id,
    });

    const result = applySubmittedUserMessage(
      { messages: [], queuedMessages: [queued] },
      userMessage,
    );

    expect(result.status).toBe("submitted");
    if (!("repo" in result)) throw new Error("Expected a submitted result.");
    expect(result.repo.queuedMessages).toEqual([]);
    expect(result.repo.messages).toHaveLength(1);
    expect(result.repo._claimedQueuedMessageIds).toContain(queued.id);
  });

  it("submits a background operation once and reports a later run as already claimed", () => {
    const operation = {
      kind: "background-operation" as const,
      id: "operation-1",
    };
    const first = applySubmittedUserMessage(
      {},
      buildUserMessage({
        text: "Suggest changes",
        runId: "run-1",
        queuedMessageId: operation.id,
      }),
      operation,
    );
    if (!("repo" in first)) throw new Error("Expected a submitted result.");

    const retry = applySubmittedUserMessage(
      first.repo,
      buildUserMessage({
        text: "Suggest changes",
        runId: "run-2",
        queuedMessageId: operation.id,
      }),
      operation,
    );

    expect(first.status).toBe("submitted");
    expect(first.repo.messages).toHaveLength(1);
    expect(retry).toEqual({ status: "already_claimed" });
  });

  it("holds a background operation id that names a queued message to its promotion claim", () => {
    const repo = {
      queuedMessages: [
        {
          id: "queued-1",
          text: "Run once",
          promotionClaim: { id: "tab-1", expiresAt: Date.now() + 60_000 },
        },
      ],
    };

    const result = applySubmittedUserMessage(
      repo,
      buildUserMessage({
        text: "Run once",
        runId: "run-1",
        queuedMessageId: "queued-1",
      }),
      { kind: "background-operation", id: "queued-1" },
    );

    expect(result).toEqual({ status: "claim_expired" });
  });

  it("persists submitted AgentKit and queue identities on a user message", () => {
    const message = buildUserMessage({
      text: "Run the report",
      runId: "run-submit",
      agentKitMessageId: "message-agentkit-1",
      queuedMessageId: "queued-1",
    });

    expect(message.metadata).toEqual({
      custom: {
        submittedRunId: "run-submit",
        agentKitMessageId: "message-agentkit-1",
        agentNativeQueuedMessageId: "queued-1",
      },
    });
  });

  it("persists submitted text attachments in assistant-ui attachment shape", () => {
    const message = buildUserMessage({
      text: "Summarize this",
      runId: "run-submit",
      attachments: [
        {
          type: "file",
          name: "notes.txt",
          contentType: "text/plain",
          text: "Call notes",
        },
      ],
    });

    const updated = upsertUserMessage({}, message);

    expect(updated.messages).toEqual([
      expect.objectContaining({
        parentId: null,
        message: expect.objectContaining({
          id: "server-user-run-submit",
          role: "user",
          content: [{ type: "text", text: "Summarize this" }],
          attachments: [
            expect.objectContaining({
              name: "notes.txt",
              contentType: "text/plain",
              content: [
                {
                  type: "text",
                  text: '<attachment name="notes.txt" contentType="text/plain" type="file">\nCall notes\n</attachment>',
                },
              ],
            }),
          ],
        }),
      }),
    ]);
    expect(updated.headId).toBe("server-user-run-submit");
  });

  it("does not duplicate the latest same submitted user message", () => {
    const message = buildUserMessage({
      text: "Use the attached context.",
      runId: "run-submit",
      attachments: [
        {
          type: "file",
          name: "source.txt",
          contentType: "text/plain",
          text: "Source",
        },
      ],
    });

    const updated = upsertUserMessage({ messages: [message] }, message);

    expect(updated.messages).toHaveLength(1);
  });

  it("still appends a repeated prompt after an assistant reply", () => {
    const message = buildUserMessage({
      text: "continue",
      runId: "run-repeat",
    });
    const repo = {
      messages: [
        buildUserMessage({ text: "continue", runId: "run-old" }),
        {
          id: "assistant-old",
          role: "assistant",
          content: [{ type: "text", text: "Sure." }],
          status: { type: "complete", reason: "stop" },
        },
      ],
    };

    const updated = upsertUserMessage(repo, message);

    expect(updated.messages).toHaveLength(3);
    expect(updated.messages[2].message).toMatchObject({
      id: "server-user-run-repeat",
      role: "user",
    });
  });

  it("parents a submitted message to the repository head, not an array sibling", () => {
    const message = buildUserMessage({
      text: "latest request",
      runId: "run-latest",
    });
    const repo = {
      messages: [
        {
          message: buildUserMessage({
            text: "active request",
            runId: "run-active",
          }),
          parentId: null,
        },
        {
          message: buildUserMessage({
            text: "stale sibling",
            runId: "run-stale",
          }),
          parentId: "server-user-run-active",
        },
      ],
      headId: "server-user-run-active",
    };

    const updated = upsertUserMessage(repo, message);

    expect(updated.messages.at(-1)?.parentId).toBe("server-user-run-active");
    expect(updated.headId).toBe("server-user-run-latest");
  });

  it("stores image attachments as URL references when a hosted URL exists", () => {
    const attWithUrl = {
      type: "image",
      name: "screenshot.png",
      contentType: "image/png",
      data: "data:image/png;base64,abc123",
    };
    (attWithUrl as any).url = "https://cdn.example.com/screenshot.png";
    (attWithUrl as any).uploadProvider = "builder";

    const message = buildUserMessage({
      text: "Describe this image",
      runId: "run-url-img",
      attachments: [attWithUrl as any],
    });

    const updated = upsertUserMessage({}, message);
    const storedAtt = updated.messages[0].message.attachments?.[0];
    expect(storedAtt).toBeDefined();
    expect(storedAtt.content[0]).toEqual({
      type: "image",
      image: "https://cdn.example.com/screenshot.png",
    });
    expect(storedAtt.metadata).toMatchObject({
      uploadUrl: "https://cdn.example.com/screenshot.png",
      uploadProvider: "builder",
    });
  });

  it.each([
    {
      name: "data and a data URL",
      attachment: {
        type: "image",
        name: "image.png",
        contentType: "image/png",
        data: "data:image/png;base64,INLINE_THREAD_SQL_IMAGE_BYTES",
        url: "data:image/png;base64,INLINE_THREAD_SQL_IMAGE_BYTES",
      },
    },
    {
      name: "a reference-only data URL",
      attachment: {
        type: "image",
        name: "reference.png",
        contentType: "image/png",
        referenceOnly: true,
        url: "data:image/png;base64,INLINE_THREAD_SQL_IMAGE_BYTES",
      },
    },
    {
      name: "an untyped data URL",
      attachment: {
        name: "unknown.png",
        url: "data:image/png;base64,INLINE_THREAD_SQL_IMAGE_BYTES",
      },
    },
  ])("never persists an inline URL for $name", ({ attachment }) => {
    const message = buildUserMessage({
      text: "Keep the attachment visible without storing its bytes",
      runId: "run-inline-image-url",
      attachments: [attachment as any],
    });

    const storedAttachment = message.attachments?.[0];
    expect(storedAttachment).toBeDefined();
    expect(storedAttachment.content[0]).toMatchObject({
      type: "text",
      text: expect.stringContaining("inline data URLs cannot be stored"),
    });
    expect(JSON.stringify(message)).not.toContain("data:image/");
    expect(JSON.stringify(message)).not.toContain(
      "INLINE_THREAD_SQL_IMAGE_BYTES",
    );
  });

  it("does not persist nested unknown attachment payload fields", () => {
    const message = buildUserMessage({
      text: "Keep the visible text without storing nested bytes",
      runId: "run-nested-inline-image",
      attachments: [
        {
          type: "file",
          name: "notes.txt",
          text: "Visible notes",
          metadata: {
            attachments: [
              {
                url: "data:image/png;base64,NESTED_THREAD_SQL_IMAGE_BYTES",
              },
            ],
          },
        } as any,
      ],
    });

    expect(message.attachments?.[0].content[0]).toMatchObject({
      type: "text",
      text: expect.stringContaining("Visible notes"),
    });
    expect(JSON.stringify(message)).not.toContain("data:image/");
    expect(JSON.stringify(message)).not.toContain(
      "NESTED_THREAD_SQL_IMAGE_BYTES",
    );
  });

  it("keeps short legacy text data without requiring binary storage", () => {
    const message = buildUserMessage({
      text: "Use these legacy notes",
      runId: "run-legacy-text-data",
      attachments: [
        {
          type: "file",
          name: "legacy.txt",
          contentType: "text/plain",
          data: "hello",
        } as any,
      ],
    });

    expect(message.attachments?.[0].content[0]).toMatchObject({
      type: "text",
      text: expect.stringContaining("\nhello\n"),
    });
    expect(JSON.stringify(message)).not.toContain("connect object storage");
  });

  it("does not persist raw base64 attachment data without storage", () => {
    const base64 = "A".repeat(128);
    const message = buildUserMessage({
      text: "Keep the attachment visible without storing its bytes",
      runId: "run-raw-base64-attachment",
      attachments: [
        {
          type: "file",
          name: "encoded.bin",
          data: base64,
        } as any,
      ],
    });

    expect(message.attachments?.[0].content[0]).toMatchObject({
      type: "text",
      text: expect.stringContaining("connect object storage"),
    });
    expect(JSON.stringify(message)).not.toContain(base64);
  });

  it("stores file attachments as URL references when a hosted URL exists", () => {
    const attWithUrl = {
      type: "file",
      name: "report.pdf",
      contentType: "application/pdf",
      data: "data:application/pdf;base64,JVBERi0x",
    };
    (attWithUrl as any).url = "https://cdn.example.com/report.pdf";
    (attWithUrl as any).uploadProvider = "builder";

    const message = buildUserMessage({
      text: "Summarize this PDF",
      runId: "run-url-file",
      attachments: [attWithUrl as any],
    });

    const updated = upsertUserMessage({}, message);
    const storedAtt = updated.messages[0].message.attachments?.[0];
    expect(storedAtt).toBeDefined();
    expect(storedAtt.content[0]).toMatchObject({
      type: "file",
      url: "https://cdn.example.com/report.pdf",
    });
    expect(storedAtt.metadata).toMatchObject({
      uploadUrl: "https://cdn.example.com/report.pdf",
    });
  });

  it("stores reference-only uploaded SVGs as file URL references", () => {
    const attWithUrl = {
      type: "image",
      name: "logo.svg",
      contentType: "image/svg+xml",
      data: "data:image/svg+xml;base64,PHN2Zy8+",
    };
    (attWithUrl as any).url = "https://cdn.example.com/logo.svg";
    (attWithUrl as any).uploadProvider = "builder";
    (attWithUrl as any).referenceOnly = true;
    (attWithUrl as any).securityNote =
      "SVG content may contain active markup; use this URL as a file reference unless the target app sanitizes it.";

    const message = buildUserMessage({
      text: "Use this logo",
      runId: "run-url-svg",
      attachments: [attWithUrl as any],
    });

    const updated = upsertUserMessage({}, message);
    const storedAtt = updated.messages[0].message.attachments?.[0];
    expect(storedAtt).toBeDefined();
    expect(storedAtt.type).toBe("file");
    expect(storedAtt.content[0]).toMatchObject({
      type: "file",
      url: "https://cdn.example.com/logo.svg",
      mimeType: "image/svg+xml",
    });
    expect(storedAtt.metadata).toMatchObject({
      uploadUrl: "https://cdn.example.com/logo.svg",
      uploadProvider: "builder",
      referenceOnly: true,
      securityNote: expect.stringContaining("active markup"),
    });
  });

  it("does not persist base64 image data when storage is required", () => {
    const bigB64 = "A".repeat(3_000_000);
    const att = {
      type: "image",
      name: "big.png",
      contentType: "image/png",
      data: `data:image/png;base64,${bigB64}`,
      storageRequired: true,
    };

    const message = buildUserMessage({
      text: "big image",
      runId: "run-big-img",
      attachments: [att as any],
    });

    const storedAtt = message.attachments?.[0];
    expect(storedAtt).toBeDefined();
    expect(storedAtt.content[0]).toEqual({
      type: "text",
      text: expect.stringContaining("connect object storage"),
    });
    expect(JSON.stringify(storedAtt)).not.toContain("A".repeat(100));
    expect(storedAtt.metadata).toEqual({ storageRequired: true });
  });

  it("preserves a distinct marker when a configured provider upload fails", () => {
    const message = buildUserMessage({
      text: "Keep this failed upload visible",
      runId: "run-upload-failed",
      attachments: [
        {
          type: "image",
          name: "failed.png",
          contentType: "image/png",
          data: "data:image/png;base64,AAAA",
          storageRequired: true,
          storageUploadFailed: true,
        } as any,
      ],
    });

    const storedAtt = message.attachments?.[0];
    expect(storedAtt?.content[0]).toEqual({
      type: "text",
      text: expect.stringContaining("configured object-storage upload failed"),
    });
    expect(storedAtt?.metadata).toEqual({
      storageRequired: true,
      storageUploadFailed: true,
    });
  });

  it("tells history to reconnect Builder instead of retrying the upload", () => {
    const message = buildUserMessage({
      text: "Keep this failed upload visible",
      runId: "run-upload-reconnect",
      attachments: [
        {
          type: "image",
          name: "failed.png",
          contentType: "image/png",
          data: "data:image/png;base64,AAAA",
          storageRequired: true,
          storageUploadFailed: true,
          storageReconnectRequired: true,
        },
      ],
    });

    const text = (message.attachments?.[0]?.content[0] as { text: string })
      .text;
    expect(text).toContain("Reconnect Builder");
    expect(text).not.toContain("Retry the upload");
  });

  it("shows reconnect guidance for an inline URL in history", () => {
    const message = buildUserMessage({
      text: "Keep this failed upload visible",
      runId: "run-inline-url-reconnect",
      attachments: [
        {
          type: "image",
          name: "failed.png",
          contentType: "image/png",
          url: "data:image/png;base64,AAAA",
          storageRequired: true,
          storageUploadFailed: true,
          storageReconnectRequired: true,
        },
      ],
    });

    const text = (message.attachments?.[0]?.content[0] as { text: string })
      .text;
    expect(text).toContain("Reconnect Builder");
    expect(text).not.toContain("Retry the upload");
  });

  it("preserves bounded text attachments when storage is required", () => {
    const message = buildUserMessage({
      text: "Keep these notes in the thread",
      runId: "run-text-attachment",
      attachments: [
        {
          type: "file",
          name: "notes.txt",
          contentType: "text/plain",
          text: "Important notes",
          storageRequired: true,
        } as any,
      ],
    });

    const storedAtt = message.attachments?.[0];
    expect(storedAtt).toBeDefined();
    expect(storedAtt.content[0]).toEqual({
      type: "text",
      text: expect.stringContaining("Important notes"),
    });
    expect(storedAtt.metadata).toBeUndefined();
  });
});

// oracle-change: source-twin checks moved intact to the dedicated source-only spec; behavioral folding coverage remains here.
describe("live-client marker", () => {
  it("keeps the interrupted-tool-result marker identical to the live client copy", async () => {
    const [{ INTERRUPTED_TOOL_RESULT }, { INTERRUPTED_TOOL_RESULT_MARKER }] =
      await Promise.all([
        import("../client/sse-event-processor.js"),
        import("./engine/translate-anthropic.js"),
      ]);

    expect(INTERRUPTED_TOOL_RESULT_MARKER).toBe(INTERRUPTED_TOOL_RESULT);
  });
});

describe("private run projections survive snapshot sanitizing", () => {
  it("keeps assistant text when sanitizing, saving and reloading a folded private run", () => {
    const privateActions = new Set(["private-action"]);
    const repo = {
      messages: [
        {
          message: {
            id: "folded",
            role: "assistant",
            content: [
              { type: "text", text: "The reply.", result: "hidden text field" },
              { type: "reasoning", text: "hidden reasoning" },
              {
                type: "tool-call",
                toolName: "private-action",
                args: { input: "hidden input" },
                result: { type: "text", text: "hidden tool result" },
              },
              {
                type: "text",
                text: "hidden marked text",
                omitFromPersistedHistory: true,
              },
              {
                type: "text",
                toolName: "private-action",
                text: "hidden tool text",
              },
            ],
            metadata: {
              runId: "later-run",
              custom: { foldedRunIds: ["private-run", "later-run"] },
            },
          },
        },
      ],
    };
    expect(hasPrivateRunProjections(repo, ["private-run"])).toBe(true);
    expect(hasPrivateRunProjections(repo, ["unknown-run"])).toBe(false);
    const sanitized = sanitizeThreadDataForPrivateActions(
      repo,
      privateActions,
      [{ runId: "private-run", omitFromPersistedHistory: true }],
    );
    expect(hasPrivateRunProjections(sanitized, ["private-run"])).toBe(true);
    expect(sanitized).toMatchObject({
      messages: [
        {
          message: {
            content: [
              { type: "text", text: "The reply.", omitFromModelHistory: true },
            ],
            metadata: {
              runId: "later-run",
              custom: { foldedRunIds: ["private-run", "later-run"] },
            },
          },
        },
      ],
    });
    expect(JSON.stringify(sanitized)).not.toContain("hidden");
    const saved = mergeThreadDataForClientSave(sanitized, repo, {
      privateActionNames: privateActions,
    });
    const reloaded = sanitizeThreadDataForPrivateActions(
      JSON.parse(JSON.stringify(saved)),
      privateActions,
    );
    expect(reloaded).toEqual(saved);
    expect(saved.messages[0].message.content).toEqual([
      { type: "text", text: "The reply.", omitFromModelHistory: true },
    ]);
    expect(JSON.stringify(reloaded)).not.toContain("hidden");
    expect(JSON.stringify(threadDataToEngineMessages(reloaded))).not.toContain(
      "The reply.",
    );
  });

  it.each([false, true])(
    "stores assistant text and applies tool privacy when private is %s",
    (privateTurn) => {
      const privateFlag = privateTurn
        ? { omitFromPersistedHistory: true as const }
        : {};
      const input = { value: "action input" };
      const message = buildAssistantMessage(
        [
          { seq: 0, event: { type: "text", text: "Starting." } },
          {
            seq: 1,
            event: {
              type: "tool_start",
              id: "call",
              tool: "action",
              input,
              ...privateFlag,
            },
          },
          {
            seq: 2,
            event: {
              type: "tool_done",
              id: "call",
              tool: "action",
              result: "action result",
              ...privateFlag,
            },
          },
          {
            seq: 3,
            event: { type: "thinking", text: "Thinking.", ...privateFlag },
          },
          { seq: 4, event: { type: "text", text: "Finished." } },
        ],
        "run",
      );
      expect(message?.content).toEqual([
        { type: "text", text: "Starting." },
        {
          type: "tool-call",
          toolCallId: "call",
          toolName: "action",
          args: privateTurn ? {} : input,
          argsText: privateTurn ? "{}" : JSON.stringify(input),
          result: privateTurn ? "[Private content omitted]" : "action result",
          ...privateFlag,
        },
        ...(privateTurn ? [] : [{ type: "reasoning", text: "Thinking." }]),
        {
          type: "text",
          text: "Finished.",
          ...(privateTurn ? { omitFromModelHistory: true } : {}),
        },
      ]);
      const replay = threadDataToEngineMessages({ messages: [{ message }] });
      expect(replay).toEqual([
        {
          role: "assistant",
          content: [
            {
              type: "text",
              text: privateTurn ? "Starting." : "Starting.\nFinished.",
            },
          ],
        },
      ]);
    },
  );

  it("still attributes a redacted server-projected reply to its private run", () => {
    const message = buildAssistantMessage(
      [
        {
          seq: 1,
          event: {
            type: "tool_start",
            tool: "private-action",
            input: {},
            omitFromPersistedHistory: true,
          },
        },
        {
          seq: 2,
          event: {
            type: "text",
            text: "done",
            omitFromPersistedHistory: true,
          },
        },
      ] as RunEvent[],
      "run-1",
    );
    const repo = {
      messages: [
        { message: { id: "u1", role: "user", content: [] }, parentId: null },
        { message, parentId: "u1" },
      ],
    };
    const sanitized = sanitizeThreadDataForPrivateActions(
      JSON.parse(JSON.stringify(repo)),
      new Set(["private-action"]),
    );
    expect(hasPrivateRunProjections(sanitized, ["run-1"])).toBe(true);
  });

  it("keeps the span of omission-range events when redacting a private run", () => {
    const repo = {
      messages: [],
      agentKit: {
        _snapshotDelta: true,
        toolCalls: [
          {
            id: "tool-1",
            name: "private-action",
            runId: "run-1",
            output: "secret",
          },
        ],
        events: [
          {
            id: "run-1:1",
            threadId: "thread-1",
            runId: "run-1",
            sequence: 1,
            occurredAt: "2026-11-19T00:00:00.000Z",
            type: "run.started",
          },
          {
            id: "run-1:2",
            threadId: "thread-1",
            runId: "run-1",
            sequence: 2,
            occurredAt: "2026-11-19T00:00:00.000Z",
            type: "x-agent-native.persisted-event-omission-range",
            payload: { sourceType: "reasoning.delta", lastSequence: 44 },
          },
        ],
      },
    };
    const sanitized = sanitizeThreadDataForPrivateActions(
      JSON.parse(JSON.stringify(repo)),
      new Set(["private-action"]),
    ) as typeof repo;
    expect(sanitized.agentKit.events[1]?.payload).toEqual({ lastSequence: 44 });
    expect(JSON.stringify(sanitized)).not.toContain("reasoning.delta");
    expect(JSON.stringify(sanitized)).not.toContain("secret");
    expect(() =>
      mergeThreadDataForClientSave(
        { messages: [], agentKit: { events: [] } },
        JSON.parse(JSON.stringify(repo)),
        { privateActionNames: new Set(["private-action"]) },
      ),
    ).not.toThrow();
  });

  it("projects private auto_continue and allowlisted private errors safely without leaking raw details", () => {
    const continued = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "text",
            text: "Visible step",
          },
        },
        {
          seq: 1,
          event: {
            type: "text",
            text: "private draft body",
            omitFromPersistedHistory: true,
          },
        },
        {
          seq: 2,
          event: {
            type: "auto_continue",
            reason: "stream_ended",
            omitFromPersistedHistory: true,
          },
        },
      ],
      "run-private-continue",
      {
        suppressInternalContinuation: true,
        turnId: "turn-private-continue",
      },
    );
    expect(continued?.content).toEqual([
      { type: "text", text: "Visible step" },
    ]);
    expect(continued?.metadata).toMatchObject({
      custom: { continued: true },
    });
    expect(JSON.stringify(continued)).not.toContain("private draft body");

    const allowedWithPriorText = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "Visible prelude" } },
        {
          seq: 1,
          event: {
            type: "error",
            error: "raw secret error",
            errorCode: "private_history_unrecoverable",
            details: "secret stack trace",
            upgradeUrl: "https://example.test/secret-upgrade",
            omitFromPersistedHistory: true,
          },
        },
      ],
      "run-private-allowed-error",
    );
    expect(allowedWithPriorText?.status).toEqual({
      type: "incomplete",
      reason: "error",
    });
    expect(allowedWithPriorText?.metadata.custom).toMatchObject({
      runError: {
        errorCode: "private_history_unrecoverable",
        message:
          "I stopped because this turn's private steps could not be safely resumed, so I could not confirm whether an earlier step already finished. Check what was saved before sending the request again.",
      },
    });
    expect(allowedWithPriorText?.content).toEqual([
      {
        type: "text",
        text: "Visible prelude\n\nError: I stopped because this turn's private steps could not be safely resumed, so I could not confirm whether an earlier step already finished. Check what was saved before sending the request again.",
      },
    ]);
    const allowedJson = JSON.stringify(allowedWithPriorText);
    expect(allowedJson).not.toContain("raw secret error");
    expect(allowedJson).not.toContain("secret stack trace");
    expect(allowedJson).not.toContain("secret-upgrade");

    const allowedStandalone = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "error",
            error: "raw secret error",
            errorCode: "write_tool_outcome_unknown",
            omitFromPersistedHistory: true,
          },
        },
      ],
      "run-private-allowed-standalone",
    );
    expect(allowedStandalone?.content).toEqual([
      {
        type: "text",
        text: "Error: I stopped before running a write action again because an earlier attempt may have already saved changes and I could not confirm the result. Check what was saved before retrying.",
      },
    ]);

    const blockedPrivateError = buildAssistantMessage(
      [
        {
          seq: 0,
          event: {
            type: "error",
            error: "No LLM provider is connected: raw secret key",
            errorCode: "missing_credentials",
            omitFromPersistedHistory: true,
          },
        },
      ],
      "run-private-blocked-error",
    );
    expect(blockedPrivateError).toBeNull();

    const publicMissingCredentials = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "checking..." } },
        {
          seq: 1,
          event: {
            type: "error",
            error: "Credentials missing",
            errorCode: "missing_credentials",
          },
        },
      ],
      "run-public-missing-credentials",
    );
    expect(publicMissingCredentials?.content).toEqual([
      { type: "text", text: "checking..." },
    ]);
    expect(publicMissingCredentials?.metadata.custom).toMatchObject({
      runError: { errorCode: "missing_credentials" },
    });
  });
});
