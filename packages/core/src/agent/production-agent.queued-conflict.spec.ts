import { randomUUID } from "node:crypto";

import { createApp } from "h3";
import { expect, it, vi } from "vitest";

import { QueuedSubmissionAdmissionError } from "../chat-threads/store.js";
import { runWithRequestContext } from "../server/request-context.js";
import type { AgentEngine } from "./engine/types.js";
import { createProductionAgentHandler } from "./production-agent.js";
import {
  claimBackgroundRun,
  listUnclaimedBackgroundRunRows,
  UNCLAIMED_BACKGROUND_RUN_GRACE_MS,
} from "./run-store.js";
import { claimSetupResume } from "./setup-resume-claim.js";

it("returns a non-retryable 409 when a submission conflicts during run preparation", async () => {
  const messageId = "conflicting-message";
  const stream = vi.fn();
  const engine: AgentEngine = {
    name: "test",
    label: "Test",
    defaultModel: "test-model",
    supportedModels: ["test-model"],
    capabilities: {
      thinking: false,
      promptCaching: false,
      vision: false,
      computerUse: false,
      parallelToolCalls: false,
    },
    stream,
  };
  const onRunPrepared = vi.fn(async () => {
    throw new QueuedSubmissionAdmissionError(
      "queued_message_id_conflict",
      messageId,
    );
  });
  const handler = createProductionAgentHandler({
    systemPrompt: "Test",
    engine,
    assertAiSetupReady: async () => {},
    onRunPrepared,
  });
  const app = createApp();
  app.use("/_agent-native/agent-chat", handler);
  const response = await runWithRequestContext(
    { userEmail: "owner@example.com", run: {} },
    () =>
      app.fetch(
        new Request("http://app.example.com/_agent-native/agent-chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ message: "Run", queuedMessageId: messageId }),
        }),
      ),
  );

  expect(onRunPrepared).toHaveBeenCalledOnce();
  expect(response.status).toBe(409);
  await expect(response.json()).resolves.toEqual({
    error: "This message ID was already used for a different submission",
    code: "queued_message_id_conflict",
    retryable: false,
  });
  expect(stream).not.toHaveBeenCalled();
});

it("keeps an aging run hidden from the background sweep during preparation", async () => {
  const messageId = randomUUID();
  const threadId = randomUUID();
  const stream = vi.fn();
  const engine: AgentEngine = {
    name: "test",
    label: "Test",
    defaultModel: "test-model",
    supportedModels: ["test-model"],
    capabilities: {
      thinking: false,
      promptCaching: false,
      vision: false,
      computerUse: false,
      parallelToolCalls: false,
    },
    stream,
  };
  const originalNow = Date.now;
  const dispatchClock = vi.spyOn(Date, "now");
  vi.stubEnv("AGENT_CHAT_DURABLE_BACKGROUND", "true");
  vi.stubEnv("A2A_SECRET", "fixture-a2a-dispatch");
  const onRunPrepared = vi.fn(async ({ runId }: { runId: string }) => {
    dispatchClock.mockReturnValue(
      originalNow() + UNCLAIMED_BACKGROUND_RUN_GRACE_MS + 1,
    );
    try {
      const sweepRows = await listUnclaimedBackgroundRunRows();
      expect.soft(sweepRows.map((row) => row.id)).not.toContain(runId);
      await expect.soft(claimBackgroundRun(runId)).resolves.toBe(false);
    } finally {
      dispatchClock.mockRestore();
    }
    throw new QueuedSubmissionAdmissionError(
      "queued_message_id_conflict",
      messageId,
    );
  });
  try {
    const app = createApp();
    app.use(
      "/_agent-native/agent-chat",
      createProductionAgentHandler({
        systemPrompt: "Test",
        engine,
        durableBackgroundRuns: true,
        assertAiSetupReady: async () => {},
        onRunPrepared,
      }),
    );
    const response = await runWithRequestContext(
      { userEmail: "owner@example.com", run: {} },
      () =>
        app.fetch(
          new Request("http://app.example.com/_agent-native/agent-chat", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              message: "Run",
              threadId,
              queuedMessageId: messageId,
            }),
          }),
        ),
    );
    expect(onRunPrepared).toHaveBeenCalledOnce();
    expect(response.status).toBe(409);
    expect(stream).not.toHaveBeenCalled();
  } finally {
    dispatchClock.mockRestore();
    vi.unstubAllEnvs();
  }
});

it("preserves an admitted resume claim when the same queued request loses the slot", async () => {
  const ownerEmail = "owner@example.com";
  const threadId = randomUUID();
  const turnId = randomUUID();
  const refusedRunId = randomUUID();
  const inPreparation = Promise.withResolvers<string>();
  const finishPreparation = Promise.withResolvers<void>();
  const engine: AgentEngine = {
    name: "test",
    label: "Test",
    defaultModel: "test-model",
    supportedModels: ["test-model"],
    capabilities: {
      thinking: false,
      promptCaching: false,
      vision: false,
      computerUse: false,
      parallelToolCalls: false,
    },
    async *stream() {
      yield { type: "stop", reason: "end_turn" };
    },
  };
  const handler = createProductionAgentHandler({
    systemPrompt: "Test",
    engine,
    durableBackgroundRuns: false,
    assertAiSetupReady: async () => {},
    onRunPrepared: async ({ runId }) => {
      inPreparation.resolve(runId);
      await finishPreparation.promise;
    },
  });
  const app = createApp();
  app.use("/_agent-native/agent-chat", handler);
  const body = JSON.stringify({
    message: "Resume",
    threadId,
    turnId,
    queuedMessageId: randomUUID(),
    metadata: {
      custom: {
        agentNativeResumeAfterSetup: true,
        agentNativeRecoveryOfRunId: refusedRunId,
      },
    },
  });
  const submit = () =>
    runWithRequestContext({ userEmail: ownerEmail, run: {} }, () =>
      app.fetch(
        new Request("http://app.example.com/_agent-native/agent-chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body,
        }),
      ),
    );
  const first = submit();
  const runId = await Promise.race([
    inPreparation.promise,
    first.then(async (response) => {
      throw new Error(
        `First POST returned ${response.status}: ${await response.clone().text()}`,
      );
    }),
  ]);
  try {
    await (await submit()).text();
    const competingClaim = await claimSetupResume({
      ownerEmail,
      threadId,
      refusedRunId,
      turnId: randomUUID(),
    });
    expect.soft(competingClaim).toBeNull();
    await competingClaim?.release();
  } finally {
    finishPreparation.resolve();
  }
  const response = await first;
  expect(response.status).toBe(200);
  expect(response.headers.get("X-Run-Id")).toBe(runId);
  await response.text();
});
