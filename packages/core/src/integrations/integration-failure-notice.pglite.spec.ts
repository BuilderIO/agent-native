import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => ({
    execute: async (input: string | { sql: string; args?: unknown[] }) => {
      if (typeof input === "string") {
        await pglite.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const args = (input.args ?? []) as unknown[];
      if (/^\s*(SELECT|WITH)\b|\bRETURNING\b/i.test(input.sql)) {
        const rows = await pglite.prepare(input.sql).all(...args);
        return { rows, rowsAffected: 0 };
      }
      const { changes } = await pglite.prepare(input.sql).run(...args);
      return { rows: [], rowsAffected: changes };
    },
  }),
}));

const a2aOutcomeMock = vi.hoisted(() => vi.fn());

vi.mock("./a2a-continuations-store.js", () => ({
  getA2AContinuationTaskOutcome: a2aOutcomeMock,
}));

const { queueIntegrationFailureNotice } =
  await import("./integration-failure-notice.js");
const { ensurePendingTasksTable, getPendingTask } =
  await import("./pending-tasks-store.js");
const {
  claimIntegrationCampaign,
  createIntegrationCampaign,
  ensureIntegrationCampaignsTable,
  getIntegrationCampaign,
  releaseIntegrationCampaign,
  retriesLostAttempt,
  scheduleNextIntegrationCampaign,
  waitForA2AIntegrationCampaign,
} = await import("./integration-campaigns-store.js");

const TASK_ID = "task-stalled";
const incoming = {
  platform: "slack",
  externalThreadId: "A1:T1:C1:1.0",
  text: "look into it",
  platformContext: { channelId: "C1", threadTs: "1.0" },
  timestamp: 1,
};

async function seedTask(payload: unknown, createdAt = Date.now()) {
  await pglite.query(
    `INSERT INTO integration_pending_tasks
       (id, platform, external_thread_id, payload, owner_email, status,
        attempts, created_at, updated_at)
     VALUES (?, 'slack', ?, ?, 'owner@example.com', 'processing', 2, ?, ?)`,
    [
      TASK_ID,
      incoming.externalThreadId,
      JSON.stringify(payload),
      createdAt,
      createdAt,
    ],
  );
}

async function storedPayload() {
  const task = await getPendingTask(TASK_ID);
  return JSON.parse(task?.payload ?? "null");
}

function createCampaign() {
  return createIntegrationCampaign({
    integrationTaskId: TASK_ID,
    threadId: "thread-1",
    turnId: "turn-1",
  });
}

let attempt = 0;

async function claim(id: string) {
  attempt += 1;
  const lease = { runId: `run-${attempt}`, leaseToken: `lease-${attempt}` };
  const result = await claimIntegrationCampaign(id, {
    ...lease,
    leaseDurationMs: 60_000,
    maxChunks: 4,
  });
  return {
    ...lease,
    result,
    retriesLost:
      result.kind === "claimed" && retriesLostAttempt(result.campaign),
  };
}

async function loseAttempt(id: string) {
  await pglite.query(
    `UPDATE integration_campaigns SET lease_expires_at = 1 WHERE id = ?`,
    [id],
  );
}

describe("stalled integration requests", () => {
  beforeAll(async () => {
    pglite = await createTestPglite({ reuseEmptyBootstrap: true });
    await ensurePendingTasksTable();
    await ensureIntegrationCampaignsTable();
  });

  afterAll(async () => {
    await pglite.close();
  });

  beforeEach(async () => {
    await pglite.exec(`DELETE FROM integration_pending_tasks`);
    await pglite.exec(`DELETE FROM integration_campaigns`);
    a2aOutcomeMock.mockResolvedValue("missing");
  });

  it("retries one lost attempt and stops at a second in a row", async () => {
    const { id } = await createCampaign();

    const first = await claim(id);
    expect(first.result.kind).toBe("claimed");
    expect(first.retriesLost).toBe(false);
    expect((await claim(id)).result.kind).toBe("not-due");

    await loseAttempt(id);
    expect((await claim(id)).retriesLost).toBe(true);
    expect((await claim(id)).result.kind).toBe("not-due");

    await loseAttempt(id);
    expect((await claim(id)).result.kind).toBe("stalled");
  });

  it("starts counting again after an attempt reports back", async () => {
    const { id } = await createCampaign();
    await claim(id);
    await loseAttempt(id);
    const { runId, leaseToken } = await claim(id);
    await scheduleNextIntegrationCampaign(id, {
      runId,
      leaseToken,
      nextRunAt: Date.now(),
    });

    const third = await claim(id);
    expect(third.result.kind).toBe("claimed");
    expect(third.retriesLost).toBe(false);
    await loseAttempt(id);
    expect((await claim(id)).retriesLost).toBe(true);
  });

  it("starts a fresh message after a lost attempt", async () => {
    const { id } = await createCampaign();
    const first = await claim(id);
    await scheduleNextIntegrationCampaign(id, {
      runId: first.runId,
      leaseToken: first.leaseToken,
      nextRunAt: Date.now(),
      progressRef: "old-message",
    });

    await claim(id);
    expect((await getIntegrationCampaign(id))?.progressRef).toBe("old-message");
    await loseAttempt(id);
    await claim(id);
    expect((await getIntegrationCampaign(id))?.progressRef).toBeNull();
  });

  it("does not spend a try on an attempt handed back before it ran", async () => {
    const { id } = await createCampaign();
    const { runId, leaseToken } = await claim(id);
    const nextRunAt = Date.now() - 1;

    await expect(
      releaseIntegrationCampaign(id, { runId, leaseToken: "old", nextRunAt }),
    ).resolves.toBe(false);
    await expect(
      releaseIntegrationCampaign(id, { runId, leaseToken, nextRunAt }),
    ).resolves.toBe(true);
    expect(await getIntegrationCampaign(id)).toMatchObject({
      status: "pending",
      chunkCount: 0,
    });

    const next = await claim(id);
    expect(next.result).toMatchObject({
      kind: "claimed",
      campaign: { chunkCount: 1 },
    });
    expect(next.retriesLost).toBe(false);
  });

  it("does not count attempts that wait on another agent", async () => {
    const { id } = await createCampaign();
    const { runId, leaseToken } = await claim(id);
    await waitForA2AIntegrationCampaign(id, {
      runId,
      leaseToken,
      nextRunAt: Date.now(),
    });

    for (let check = 0; check < 3; check += 1) {
      const next = await claim(id);
      expect(next.result.kind).toBe("claimed");
      expect(next.retriesLost).toBe(false);
      await loseAttempt(id);
    }
  });

  it("swaps a stalled request for the plain failure message", async () => {
    await seedTask({ incoming, principalType: "service" });

    await expect(
      queueIntegrationFailureNotice(TASK_ID, "stalled twice"),
    ).resolves.toBe("queued");

    const task = await getPendingTask(TASK_ID);
    expect(task).toMatchObject({
      status: "pending",
      attempts: 0,
      errorMessage: "stalled twice",
    });
    expect(await storedPayload()).toEqual({
      kind: "response-delivery",
      incoming,
      userHistoryText: "look into it",
      message: {
        text: expect.stringContaining("I couldn’t finish this request"),
        platformContext: {},
      },
      principalType: "service",
      campaignTerminalStatus: "failed",
      failureReason: "stalled twice",
    });
  });

  it("keeps the file lines of a request without text for the history of its failure notice", async () => {
    const photo = {
      ...incoming,
      text: "",
      files: [{ id: "photo-7", mimetype: "image/jpeg" }],
    };
    await seedTask({ incoming: photo });

    await expect(
      queueIntegrationFailureNotice(TASK_ID, "stalled twice"),
    ).resolves.toBe("queued");

    expect(await storedPayload()).toMatchObject({
      kind: "response-delivery",
      incoming: photo,
      userHistoryText: "[file] photo-7 (image/jpeg)",
    });
  });

  it("keeps a stalled approval's own history text, not the context files its saved request carries", async () => {
    const approvalText =
      "The requester approved the pending action. Continue the task.";
    await seedTask({
      incoming: {
        ...incoming,
        text: approvalText,
        files: [{ id: "F-pinned", name: "pinned-plan.pdf" }],
      },
      userHistoryText: approvalText,
    });

    await expect(
      queueIntegrationFailureNotice(TASK_ID, "stalled twice"),
    ).resolves.toBe("queued");

    expect(await storedPayload()).toMatchObject({
      kind: "response-delivery",
      userHistoryText: approvalText,
    });
  });

  it("leaves a request alone while an attempt still owns it", async () => {
    await seedTask({ incoming });
    const { id } = await createCampaign();
    await claim(id);

    await expect(
      queueIntegrationFailureNotice(TASK_ID, "stalled twice"),
    ).resolves.toBe("busy");
    expect(await storedPayload()).toEqual({ incoming });
  });

  it("leaves a request alone once it has moved on since the sweep saw it", async () => {
    await seedTask({ incoming });
    const task = await getPendingTask(TASK_ID);
    const updatedAt = Number(task?.updatedAt);

    for (const seen of [
      { status: "processing", updatedAt: updatedAt - 1 },
      { status: "pending", updatedAt },
    ]) {
      await expect(
        queueIntegrationFailureNotice(TASK_ID, "stalled twice", seen),
      ).resolves.toBe("busy");
    }
    expect(await storedPayload()).toEqual({ incoming });
    await expect(
      queueIntegrationFailureNotice(TASK_ID, "stalled twice", {
        status: "processing",
        updatedAt,
      }),
    ).resolves.toBe("queued");
  });

  it.each([
    {
      name: "is already a saved message",
      payload: { kind: "response-delivery", incoming, message: { text: "Hi" } },
      a2aOutcome: "missing",
      age: 0,
      expected: "unavailable",
    },
    {
      name: "has no message to answer",
      payload: {},
      a2aOutcome: "missing",
      age: 0,
      expected: "unavailable",
    },
    {
      name: "waits on another agent",
      payload: { incoming },
      a2aOutcome: "active",
      age: 0,
      expected: "unavailable",
    },
    {
      name: "is more than a day old",
      payload: { incoming },
      a2aOutcome: "missing",
      age: 25 * 60 * 60 * 1000,
      expected: "busy",
    },
  ])(
    "does not replace a request that $name",
    async ({ payload, a2aOutcome, age, expected }) => {
      a2aOutcomeMock.mockResolvedValue(a2aOutcome);
      await seedTask(payload, Date.now() - age);

      await expect(
        queueIntegrationFailureNotice(TASK_ID, "stalled twice"),
      ).resolves.toBe(expected);
      expect(await storedPayload()).toEqual(payload);
    },
  );
});
