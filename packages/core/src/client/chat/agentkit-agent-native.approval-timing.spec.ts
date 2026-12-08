import { AgentKitClient } from "@agent-native/agentkit/client";
import type { AgentMessage } from "@agent-native/agentkit/protocol";
import { AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID } from "@agent-native/agentkit/protocol";
import { describe, expect, it, vi } from "vitest";

import {
  buildAssistantMessage,
  buildUserMessage,
  foldAgentChatRunCompletion,
  mergeThreadDataForClientSave,
  upsertUserMessage,
} from "../../agent/thread-data-builder.js";
import type { AgentChatEvent } from "../../agent/types.js";
import { createAgentNativeAgentKitTransport } from "./agentkit-agent-native.js";
import { createAgentNativeChatRuntime } from "./runtime.js";

vi.mock("../use-agent-chat-running-threads.js", () => ({
  dispatchAgentChatRunning: vi.fn(),
}));

const apiUrl = "/_agent-native/agent-chat";
const threadId = "thread-approval-timing";
const startedAt = Date.parse("2026-12-04T10:00:00.000Z");
const waiting = "Waiting for your approval to run write-resource.";
const reply = "Created the shared skill at `skills/pop/SKILL.md`.";
const followUpReply = "It is called Pop Songwriting.";
const writeInput = { path: "skills/pop/SKILL.md" };

type RunRequest = {
  message?: string;
  turnId?: string;
  agentKitMessageId?: string;
  approvedToolCallAskIds?: string[];
};

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function sse(frames: AgentChatEvent[], runId: string, turnId?: string) {
  return new Response(
    frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join(""),
    {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream",
        "X-Run-Id": runId,
        ...(turnId ? { "X-Turn-Id": turnId } : {}),
      },
    },
  );
}

function pausedFrames(noteBeforeToolStart: boolean): AgentChatEvent[] {
  const note: AgentChatEvent = { type: "text", text: waiting };
  return [
    { type: "thinking", text: "Reading the workspace instructions." },
    ...(noteBeforeToolStart ? [note] : []),
    {
      type: "tool_start",
      tool: "write-resource",
      id: "call-write",
      input: writeInput,
    },
    {
      type: "approval_required",
      tool: "write-resource",
      input: writeInput,
      approvalKey: "write-resource:skills/pop/SKILL.md",
      toolCallId: "call-write",
      askId: "ask-write",
    },
    ...(noteBeforeToolStart ? [] : [note]),
    {
      type: "tool_done",
      tool: "write-resource",
      id: "call-write",
      input: writeInput,
      result: "Awaiting approval.",
      approvalPause: true,
    },
    { type: "done" },
  ];
}

const continuationFrames: AgentChatEvent[] = [
  { type: "thinking", text: "Writing the approved skill." },
  {
    type: "tool_start",
    tool: "write-resource",
    id: "call-write",
    input: writeInput,
  },
  {
    type: "tool_done",
    tool: "write-resource",
    id: "call-write",
    input: writeInput,
    result: "Wrote skills/pop/SKILL.md",
    approvalPause: false,
  },
  { type: "text", text: reply },
  { type: "done" },
];

const followUpFrames: AgentChatEvent[] = [
  { type: "text", text: followUpReply },
  { type: "done" },
];

function fakeServer(noteBeforeToolStart: boolean) {
  let repository: unknown = { messages: [] };
  let posts = 0;
  let inFlight = 0;
  const requests: string[] = [];
  let continuationGate: Promise<void> | undefined;
  let releaseContinuation = () => {};
  let continuationFolded = () => {};
  const folded = new Promise<void>((resolve) => {
    continuationFolded = resolve;
  });

  const trackRead = (response: Response) => {
    inFlight += 1;
    for (const method of ["json", "text"] as const) {
      const read = response[method].bind(response);
      response[method] = async () => {
        try {
          return await read();
        } finally {
          inFlight -= 1;
        }
      };
    }
    return response;
  };

  const handle = async (url: string, init?: RequestInit) => {
    const path = url.split("?")[0];
    const method = (init?.method ?? "GET").toUpperCase();
    if (url.includes("/_agent-native/agent-engine/status")) {
      return json({ configured: true, chatEligible: true });
    }
    if (path === `${apiUrl}/capabilities`) {
      return json({ [AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID]: true });
    }
    if (path === `${apiUrl}/threads/${threadId}` && method === "GET") {
      requests.push("GET");
      return trackRead(
        json({
          id: threadId,
          title: "",
          threadData: JSON.stringify(repository),
        }),
      );
    }
    if (path === `${apiUrl}/threads/${threadId}` && method === "PUT") {
      const body = JSON.parse(String(init?.body)) as { threadData: string };
      repository = mergeThreadDataForClientSave(
        repository,
        JSON.parse(body.threadData),
      );
      requests.push("PUT");
      return json({ ok: true });
    }
    if (path.endsWith("/runs/active")) return json({ active: false });
    if (path === apiUrl && method === "POST") {
      const body = JSON.parse(String(init?.body)) as RunRequest;
      const continuation = Boolean(body.approvedToolCallAskIds?.length);
      const runId = continuation
        ? "run-continuation"
        : posts === 0
          ? "run-paused"
          : "run-follow-up";
      posts += 1;
      requests.push("POST");
      const frames =
        runId === "run-paused"
          ? pausedFrames(noteBeforeToolStart)
          : continuation
            ? continuationFrames
            : followUpFrames;
      if (!continuation) {
        repository = upsertUserMessage(
          repository,
          buildUserMessage({
            text: body.message ?? "",
            runId,
            turnId: body.turnId,
            agentKitMessageId: body.agentKitMessageId,
          }),
        );
      }
      const events = frames.map((event, seq) => ({ seq, event }));
      repository = foldAgentChatRunCompletion(
        repository,
        buildAssistantMessage(events, runId, { turnId: body.turnId }),
        {
          runId,
          threadId,
          turnId: body.turnId,
          startedAt,
          status: "completed",
          events,
          agentKitApprovalContinuation: continuation,
        },
      );
      if (continuation) {
        continuationFolded();
        await continuationGate;
      }
      return sse(frames, runId, body.turnId);
    }
    return json({ error: "Not found" }, 404);
  };

  const fetcher = ((input: RequestInfo | URL, init?: RequestInit) =>
    handle(String(input), init)) as typeof fetch;

  return {
    fetcher,
    holdContinuation() {
      continuationGate = new Promise((resolve) => {
        releaseContinuation = resolve;
      });
    },
    releaseContinuation: () => releaseContinuation(),
    continuationFolded: folded,
    settledAfterRun() {
      const sinceRun = requests.slice(requests.lastIndexOf("POST") + 1);
      return (
        inFlight === 0 && sinceRun.includes("PUT") && sinceRun.at(-1) === "GET"
      );
    },
    repository: (): unknown => structuredClone(repository),
  };
}

function makeTransport(fetcher: typeof fetch) {
  return createAgentNativeAgentKitTransport({
    apiUrl,
    fetch: fetcher,
    runtime: createAgentNativeChatRuntime({ apiUrl, threadId, fetch: fetcher }),
  });
}

function shown(messages: readonly AgentMessage[] | undefined) {
  const texts = (messages ?? [])
    .filter((message) => message.role === "assistant")
    .flatMap((message) =>
      message.parts.flatMap((part) =>
        part.type === "text" ? [part.text] : [],
      ),
    );
  const replyIndex = texts.indexOf(reply);
  return {
    reply: replyIndex >= 0,
    waitingBelowReply:
      replyIndex >= 0 && texts.lastIndexOf(waiting) > replyIndex,
    waitingRepeated: texts.filter((text) => text === waiting).length > 1,
  };
}

async function reloadFrom(repository: unknown) {
  const threadData = JSON.stringify(repository);
  const transport = makeTransport((async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/_agent-native/agent-engine/status")) {
      return json({ configured: true, chatEligible: true });
    }
    if (url.split("?")[0] === `${apiUrl}/capabilities`) {
      return json({ [AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID]: true });
    }
    if (url.includes("/runs/active")) return json({ active: false });
    return json({ id: threadId, title: "", threadData });
  }) as typeof fetch);
  try {
    const snapshot = await transport.getThreadSnapshot?.({ threadId });
    return snapshot?.messages;
  } finally {
    await transport.dispose();
  }
}

type Timing = {
  saveWhilePaused: boolean;
  loadWhilePaused: boolean;
  loadDuringContinuation: boolean;
};

async function runTurn(noteBeforeToolStart: boolean, timing: Timing) {
  const server = fakeServer(noteBeforeToolStart);
  const client = new AgentKitClient({
    transport: makeTransport(server.fetcher),
  });
  const thread = () => client.getSnapshot().threads[threadId];
  const settled = () =>
    vi.waitFor(
      () => {
        expect(thread().activeRunIds).toEqual([]);
        expect(server.settledAfterRun()).toBe(true);
      },
      { timeout: 5_000 },
    );
  try {
    await client.sendMessage({
      threadId,
      text: "Can you make me a shared skill to write a pop song?",
    });
    await vi.waitFor(
      () => expect(Object.keys(thread().approvals)).toHaveLength(1),
      { timeout: 5_000 },
    );
    if (timing.saveWhilePaused) await client.persistThreadSnapshot(threadId);
    if (timing.loadWhilePaused) await client.loadThread(threadId);

    const paused = thread();
    const [approvalId] = Object.keys(paused.approvals);
    const pausedRunId = approvalId && paused.approvalRunIds[approvalId];
    if (!approvalId || !pausedRunId) {
      throw new Error("The paused turn has no approval to answer.");
    }
    if (timing.loadDuringContinuation) server.holdContinuation();
    const approval = client.resolveApproval({
      threadId,
      runId: pausedRunId,
      approvalId,
      response: { decision: "approve", optionIds: ["approve"] },
    });
    if (timing.loadDuringContinuation) {
      await server.continuationFolded;
      await client.loadThread(threadId);
      server.releaseContinuation();
    }
    await approval;
    await settled();

    const savedByRun = server.repository();
    const live = thread().messages;
    await client.persistThreadSnapshot(threadId);
    const savedByUi = server.repository();
    const views = {
      live: shown(live),
      reloadAfterRun: shown(await reloadFrom(savedByRun)),
      reloadAfterSave: shown(await reloadFrom(savedByUi)),
    };

    const followUp = await client.sendMessage({
      threadId,
      text: "Thanks! In one sentence, what is the skill called?",
    });
    await followUp.completed;
    await settled();
    return {
      ...views,
      reloadAfterFollowUp: shown(await reloadFrom(server.repository())),
    };
  } finally {
    await client.shutdown();
  }
}

const timings: Array<[string, Timing]> = [
  [
    "with nothing else during the turn",
    {
      saveWhilePaused: false,
      loadWhilePaused: false,
      loadDuringContinuation: false,
    },
  ],
  [
    "after a save while paused",
    {
      saveWhilePaused: true,
      loadWhilePaused: false,
      loadDuringContinuation: false,
    },
  ],
  [
    "after a load while paused",
    {
      saveWhilePaused: false,
      loadWhilePaused: true,
      loadDuringContinuation: false,
    },
  ],
  [
    "after a load during the continuation",
    {
      saveWhilePaused: false,
      loadWhilePaused: false,
      loadDuringContinuation: true,
    },
  ],
  [
    "after a save while paused and a load during the continuation",
    {
      saveWhilePaused: true,
      loadWhilePaused: false,
      loadDuringContinuation: true,
    },
  ],
];

const expected = {
  reply: true,
  waitingBelowReply: false,
  waitingRepeated: false,
};

describe("approval reply across reloads", () => {
  describe.each([
    ["the waiting note follows the approval card", false],
    ["the waiting note precedes the tool call", true],
  ])("when %s", (_order, noteBeforeToolStart) => {
    it.each(timings)(
      "keeps the reply, below the waiting note, %s",
      async (_timing, timing) => {
        await expect(runTurn(noteBeforeToolStart, timing)).resolves.toEqual({
          live: expected,
          reloadAfterRun: expected,
          reloadAfterSave: expected,
          reloadAfterFollowUp: expected,
        });
      },
    );
  });
});
