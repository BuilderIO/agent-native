import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import { useMigratedPglite } from "../db/migrated-pglite.harness.js";
import type { A2AConfig, Message } from "./types.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

const migratedSchema = useMigratedPglite();

vi.mock("../db/client.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../db/client.js")>();
  return {
    ...actual,
    getDbExec: () => actual.getScopedDbExec() ?? pglite,
  };
});

function makeMessage(text: string, role: "user" | "agent" = "user"): Message {
  return { role, parts: [{ type: "text", text }] };
}

type Store = typeof import("./task-store.js");

async function loadStore(): Promise<Store> {
  return import("./task-store.js");
}

async function withTaskExecutionFence<T>(
  taskId: string,
  work: () => Promise<T>,
): Promise<T> {
  const { a2aTaskLeaseThreadId } = await loadStore();
  const { claimTaskExecutionLease, releaseTurnExecutionLease } =
    await import("../agent/run-store.js");
  const { withExecutionFence } = await import("../agent/execution-fence.js");
  const fence = await claimTaskExecutionLease(
    a2aTaskLeaseThreadId(taskId),
    taskId,
    `a2a-approval-test:${randomUUID()}`,
  );
  try {
    return await withExecutionFence(fence, work);
  } finally {
    await releaseTurnExecutionLease(fence).catch(() => {});
  }
}

describe("task-store lifecycle (real pglite)", () => {
  beforeEach(async () => {
    pglite = await createTestPglite({ loadDataDir: migratedSchema() });
    vi.resetModules();
  });

  afterEach(async () => {
    await pglite.close();
  });

  it.each([false, true])(
    "resumes only the caller's paused task through message/send (async reply: %s)",
    async (asyncReply) => {
      const { handleJsonRpcH3, processA2ATaskFromQueue } =
        await import("./handlers.js");
      const dispatch = vi
        .spyOn(
          await import("../server/self-dispatch.js"),
          "fireInternalDispatch",
        )
        .mockResolvedValue(undefined);
      const { getTask, listTasks } = await loadStore();
      const owner = "alice@example.org";
      const calls: string[] = [];
      const config: A2AConfig = {
        name: "test",
        description: "test",
        skills: [],
        handler: async (message, ctx) => {
          calls.push(ctx.taskId);
          if (calls.length === 1)
            return {
              taskState: "input-required",
              message: makeMessage("Which color?", "agent"),
            };
          if (calls.length === 2)
            return {
              taskState: "input-required",
              message: makeMessage("Which size?", "agent"),
            };
          return { message: { role: "agent", parts: message.parts } };
        },
      };
      const send = (message: Message & { contextId?: string }, email = owner) =>
        handleJsonRpcH3(
          {
            jsonrpc: "2.0",
            id: 1,
            method: "message/send",
            params: {
              message,
              contextId: message.contextId ?? "ctx",
              async: asyncReply && "taskId" in message,
            },
          },
          { context: { __a2aVerifiedEmail: email } },
          config,
        );
      const first = await send(makeMessage("Choose a color"));
      const taskId = calls[0];
      expect(first.result).toMatchObject({
        id: taskId,
        status: { state: "input-required" },
      });
      if (!taskId) throw new Error("Expected the initial handler to run");
      const reply = {
        ...makeMessage("blue"),
        taskId,
        contextId: "ctx",
        messageId: randomUUID(),
      };
      expect((await send(reply, "bob@example.org")).error?.code).toBe(-32001);
      expect((await send({ ...reply, parts: [] })).error?.code).toBe(-32602);
      expect((await send({ ...reply, contextId: "another" })).error?.code).toBe(
        -32602,
      );
      const result = await send(reply);
      expect(result.result).toMatchObject({
        id: taskId,
        contextId: "ctx",
        status: { state: asyncReply ? "working" : "input-required" },
      });
      if (asyncReply) await processA2ATaskFromQueue(taskId, config);
      expect((await send(reply)).result).toMatchObject({
        id: taskId,
        status: {
          state: "input-required",
          message: makeMessage("Which size?", "agent"),
        },
      });
      expect(dispatch).toHaveBeenCalledTimes(asyncReply ? 1 : 0);
      expect(calls).toEqual([taskId, taskId]);
      const size = {
        ...reply,
        ...makeMessage("large"),
        messageId: randomUUID(),
      };
      await send(size);
      if (asyncReply) await processA2ATaskFromQueue(taskId, config);
      expect((await send(size)).result).toMatchObject({
        status: { state: "completed", message: makeMessage("large", "agent") },
      });
      expect(calls).toEqual([taskId, taskId, taskId]);
      expect(await listTasks("ctx")).toHaveLength(1);
      expect((await getTask(taskId))?.history).toEqual([
        makeMessage("Choose a color"),
        makeMessage("Which color?", "agent"),
        reply,
        makeMessage("Which size?", "agent"),
        size,
        makeMessage("large", "agent"),
      ]);
    },
  );

  it("excludes a long input pause from queued and processing lifetimes", async () => {
    const store = await loadStore();
    const scope = {
      ownerEmail: "alice@example.org",
      ownerScope: store.A2A_PERSONAL_OWNER_SCOPE,
    };
    const { id } = await store.createTask(
      makeMessage("Choose a color"),
      "ctx",
      undefined,
      scope.ownerEmail,
      scope.ownerScope,
    );
    const paused = await store.updateTask(id, {
      state: "input-required",
      message: makeMessage("Which color?", "agent"),
    });
    if (!paused) throw new Error("Expected a paused task");
    const minute = 60_000;
    const now = Date.now();
    const beforePause = now - 31 * minute;
    await pglite.execute({
      sql: "UPDATE a2a_tasks SET created_at = ?, updated_at = ? WHERE id = ?",
      args: [beforePause, beforePause, id],
    });
    const resumed = await store.resumeA2ATaskWithInput(
      paused,
      scope,
      makeMessage("blue"),
      { __a2a_processor: {} },
    );
    expect(resumed).toMatchObject({ id, status: { state: "working" } });
    expect(
      await store.failStuckQueuedA2ATask(id, now - 3 * minute, "queue expired"),
    ).toBe(false);
    expect(await store.claimA2ATaskForProcessing(id)).toMatchObject({
      id,
      status: { state: "processing" },
    });
    expect(
      await store.failStuckA2ATask(
        id,
        now - minute,
        "run expired",
        now - 30 * minute,
      ),
    ).toBe(false);
    expect(
      await store.failStuckA2ATask(id, now - minute, "run expired", Date.now()),
    ).toBe(true);
  });

  describe("createTask owner scoping", () => {
    it("records the verified owner email and exposes it via getTaskOwner", async () => {
      const { createTask, getTaskOwner } = await loadStore();
      const task = await createTask(
        makeMessage("hi"),
        "ctx",
        { foo: "bar" },
        "owner@example.com",
      );
      expect(await getTaskOwner(task.id)).toBe("owner@example.com");
    });

    it("treats a null owner (legacy/unauthenticated) as unscoped", async () => {
      const { createTask, getTaskOwner } = await loadStore();
      const task = await createTask(makeMessage("hi"));
      expect(await getTaskOwner(task.id)).toBeNull();
    });

    it("coerces an empty-string owner_email to null (no matchable owner)", async () => {
      // Security: an empty owner must never read back as the empty string,
      // which an empty/spoofed caller email could otherwise match in the
      // handleGet/handleCancel IDOR check. ensureTable has run via createTask.
      const { createTask, getTaskOwner } = await loadStore();
      const task = await createTask(makeMessage("hi"));
      await pglite.execute({
        sql: `UPDATE a2a_tasks SET owner_email = ? WHERE id = ?`,
        args: ["", task.id],
      });
      expect(await getTaskOwner(task.id)).toBeNull();
    });

    it("getTaskOwner returns null for a missing task", async () => {
      const { getTaskOwner } = await loadStore();
      expect(await getTaskOwner("does-not-exist")).toBeNull();
    });

    it("round-trips metadata through getTask", async () => {
      const { createTask, getTask } = await loadStore();
      const task = await createTask(makeMessage("hi"), undefined, {
        kind: "demo",
        n: 7,
      });
      const loaded = await getTask(task.id);
      expect(loaded!.metadata).toEqual({ kind: "demo", n: 7 });
    });

    it("round-trips verified org ownership for task access checks", async () => {
      const { createTask, getTaskOwnership } = await loadStore();
      const task = await createTask(
        makeMessage("hi"),
        undefined,
        undefined,
        "owner@example.com",
        "acme.test",
      );

      await expect(getTaskOwnership(task.id)).resolves.toEqual({
        ownerEmail: "owner@example.com",
        ownerScope: "acme.test",
      });
    });

    it("scopes task reads and updates by owner email and stable org id", async () => {
      const { createTask, getTask, updateTask } = await loadStore();
      const task = await createTask(
        makeMessage("hi"),
        undefined,
        undefined,
        "owner@example.com",
        "__a2a_org_id__:org-acme",
      );

      await expect(
        getTask(task.id, {
          ownerEmail: "owner@example.com",
          ownerScope: "__a2a_org_id__:org-other",
        }),
      ).resolves.toBeNull();
      await expect(
        updateTask(
          task.id,
          { state: "canceled" },
          {
            ownerEmail: "owner@example.com",
            ownerScope: "__a2a_org_id__:org-other",
          },
        ),
      ).resolves.toBeNull();
      await expect(getTask(task.id)).resolves.toMatchObject({
        status: { state: "submitted" },
      });
      await expect(
        updateTask(
          task.id,
          { state: "canceled" },
          {
            ownerEmail: "OWNER@example.com",
            ownerScope: "__a2a_org_id__:org-acme",
          },
        ),
      ).resolves.toMatchObject({ status: { state: "canceled" } });
    });

    it("keeps scoped access to owner-backed legacy tasks with an empty scope", async () => {
      const { createTask, getTask, updateTask } = await loadStore();
      const task = await createTask(
        makeMessage("legacy"),
        undefined,
        undefined,
        "owner@example.com",
      );
      const accessScope = { ownerEmail: "owner@example.com", ownerScope: null };

      await expect(getTask(task.id, accessScope)).resolves.toMatchObject({
        id: task.id,
      });
      await expect(
        updateTask(task.id, { state: "canceled" }, accessScope),
      ).resolves.toMatchObject({ status: { state: "canceled" } });
    });
  });

  describe("createOrReuseTask idempotency", () => {
    it("uses the verified org scope in the unique submission key", async () => {
      const { createOrReuseTask } = await loadStore();
      const acme = await createOrReuseTask(
        makeMessage("go"),
        undefined,
        undefined,
        "owner@example.com",
        "acme.test",
        "v1:stable",
      );
      const other = await createOrReuseTask(
        makeMessage("go"),
        undefined,
        undefined,
        "owner@example.com",
        "other.test",
        "v1:stable",
      );

      expect(acme.reused).toBe(false);
      expect(other.reused).toBe(false);
      expect(other.task.id).not.toBe(acme.task.id);
    });

    it("releases a failed submission key for one fresh retry", async () => {
      const { createOrReuseTask, updateTask } = await loadStore();
      const first = await createOrReuseTask(
        makeMessage("go"),
        undefined,
        undefined,
        "owner@example.com",
        "acme.test",
        "v1:stable",
      );
      await updateTask(first.task.id, { state: "failed" });
      const retry = await createOrReuseTask(
        makeMessage("go"),
        undefined,
        undefined,
        "owner@example.com",
        "acme.test",
        "v1:stable",
      );

      expect(retry.reused).toBe(false);
      expect(retry.task.id).not.toBe(first.task.id);
    });
  });

  describe("inline file payload persistence", () => {
    it("rejects incoming inline file bytes before creating a task", async () => {
      const { createTask, listTasks } = await loadStore();
      const message: Message = {
        role: "user",
        parts: [
          {
            type: "file",
            file: {
              name: "reference.png",
              mimeType: "image/png",
              bytes: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB",
            },
          },
        ],
      };

      await expect(createTask(message)).rejects.toMatchObject({
        name: "A2APersistencePayloadError",
        code: "A2A_INLINE_FILE_BYTES_NOT_PERSISTABLE",
      });
      await expect(listTasks()).resolves.toEqual([]);
    });

    it("rejects a FilePart bytes field even when its payload is empty", async () => {
      const { createTask } = await loadStore();
      const message: Message = {
        role: "user",
        parts: [{ type: "file", file: { name: "empty.png", bytes: "" } }],
      };

      await expect(createTask(message)).rejects.toMatchObject({
        name: "A2APersistencePayloadError",
      });
    });

    it("rejects a data URL or raw-base64 fileId in incoming structured data", async () => {
      const { createTask, listTasks } = await loadStore();
      const messages: Message[] = [
        {
          role: "user",
          parts: [
            {
              type: "data",
              data: { fileId: "data:image/png;base64,iVBORw0KGgo=" },
            },
          ],
        },
        {
          role: "user",
          parts: [
            { type: "data", data: { image: "iVBORw0KGgoAAAANSUhEUg==" } },
          ],
        },
        {
          role: "user",
          parts: [
            {
              type: "data",
              data: { fileId: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB" },
            },
          ],
        },
      ];

      for (const message of messages) {
        await expect(createTask(message)).rejects.toMatchObject({
          name: "A2APersistencePayloadError",
        });
      }
      await expect(listTasks()).resolves.toEqual([]);
    });

    it("rejects file bytes in follow-up messages and artifacts without changing the task", async () => {
      const { createTask, getTask, updateTask } = await loadStore();
      const task = await createTask(makeMessage("start"));
      const fileMessage: Message = {
        role: "agent",
        parts: [
          {
            type: "file",
            file: { name: "result.png", bytes: "iVBORw0KGgoAAAANSUhEUg==" },
          },
        ],
      };

      await expect(
        updateTask(task.id, { state: "working", message: fileMessage }),
      ).rejects.toMatchObject({
        name: "A2APersistencePayloadError",
      });
      await expect(
        updateTask(task.id, {
          artifacts: [
            {
              name: "result",
              parts: [
                {
                  type: "data",
                  data: { image: "data:image/png;base64,iVBORw0KGgo=" },
                },
              ],
            },
          ],
        }),
      ).rejects.toMatchObject({
        name: "A2APersistencePayloadError",
      });

      await expect(getTask(task.id)).resolves.toMatchObject({
        status: { state: "submitted" },
        history: [makeMessage("start")],
        artifacts: [],
      });
    });

    it("rejects unsafe status and settled artifacts before writing them", async () => {
      const {
        claimA2ATaskForProcessing,
        createTask,
        getTask,
        settleProcessingA2ATask,
        updateTaskStatusMessage,
      } = await loadStore();
      const task = await createTask(makeMessage("start"));
      const unsafeStatus: Message = {
        role: "agent",
        parts: [
          { type: "data", data: { fileId: "data:image/png;base64,abc" } },
        ],
      };

      await expect(
        updateTaskStatusMessage(task.id, unsafeStatus),
      ).rejects.toMatchObject({
        name: "A2APersistencePayloadError",
      });
      await claimA2ATaskForProcessing(task.id);
      await expect(
        settleProcessingA2ATask(task.id, {
          state: "completed",
          artifacts: [
            {
              parts: [
                {
                  type: "file",
                  file: {
                    name: "reference.png",
                    bytes: "iVBORw0KGgoAAAANSUhEUg==",
                  },
                },
              ],
            },
          ],
        }),
      ).rejects.toMatchObject({
        name: "A2APersistencePayloadError",
      });

      await expect(getTask(task.id)).resolves.toMatchObject({
        status: { state: "processing", message: undefined },
        artifacts: [],
      });
    });

    it("persists uploaded file artifact URIs without inline file bytes", async () => {
      const {
        claimA2ATaskForProcessing,
        createTask,
        getTask,
        settleProcessingA2ATask,
      } = await loadStore();
      const task = await createTask(makeMessage("create a report"));
      await claimA2ATaskForProcessing(task.id);
      const artifact = {
        name: "report.png",
        parts: [
          {
            type: "file" as const,
            file: {
              name: "report.png",
              mimeType: "image/png",
              uri: "https://storage.agent-native.test/artifacts/report.png",
            },
          },
        ],
      };

      await settleProcessingA2ATask(task.id, {
        state: "completed",
        message: makeMessage("Created report.png", "agent"),
        artifacts: [artifact],
      });

      await expect(getTask(task.id)).resolves.toMatchObject({
        status: { state: "completed" },
        artifacts: [artifact],
      });
      const { rows } = await pglite.execute({
        sql: `SELECT artifacts FROM a2a_tasks WHERE id = ?`,
        args: [task.id],
      });
      const serialized = String(rows[0]?.artifacts);
      expect(serialized).toContain(
        "https://storage.agent-native.test/artifacts/report.png",
      );
      expect(serialized).not.toContain("base64");
      expect(serialized).not.toContain("data:image");
    });
  });

  describe("claimA2ATaskForProcessing", () => {
    it("claims a freshly submitted task and flips it to processing", async () => {
      const { createTask, claimA2ATaskForProcessing, getTask } =
        await loadStore();
      const task = await createTask(makeMessage("go"));

      const claimed = await claimA2ATaskForProcessing(task.id);
      expect(claimed).not.toBeNull();
      expect(claimed!.status.state).toBe("processing");
      expect((await getTask(task.id))!.status.state).toBe("processing");
    });

    it("claims a task still in 'working' state", async () => {
      const { createTask, updateTask, claimA2ATaskForProcessing } =
        await loadStore();
      const task = await createTask(makeMessage("go"));
      await updateTask(task.id, { state: "working" });

      const claimed = await claimA2ATaskForProcessing(task.id);
      expect(claimed!.status.state).toBe("processing");
    });

    it("returns null on a second claim — prevents duplicate processing (concurrency guard)", async () => {
      const { createTask, claimA2ATaskForProcessing } = await loadStore();
      const task = await createTask(makeMessage("go"));

      const first = await claimA2ATaskForProcessing(task.id);
      const second = await claimA2ATaskForProcessing(task.id);
      expect(first).not.toBeNull();
      expect(second).toBeNull();
    });

    it("refuses to claim a completed task", async () => {
      const { createTask, updateTask, claimA2ATaskForProcessing } =
        await loadStore();
      const task = await createTask(makeMessage("go"));
      await updateTask(task.id, { state: "completed" });

      expect(await claimA2ATaskForProcessing(task.id)).toBeNull();
    });

    it("returns null for a missing task", async () => {
      const { claimA2ATaskForProcessing } = await loadStore();
      expect(await claimA2ATaskForProcessing("nope")).toBeNull();
    });
  });

  describe("A2A human approvals", () => {
    it("does not persist inline file bytes in approval action inputs", async () => {
      const { createA2AApproval, createTask } = await loadStore();
      const task = await createTask(makeMessage("send it"));

      await expect(
        createA2AApproval({
          taskId: task.id,
          ownerEmail: "owner@example.com",
          tool: "send-email",
          toolInput: {
            attachments: [{ fileId: "data:application/pdf;base64,JVBERi0=" }],
          },
          approvalKey: "private-key",
          callId: "call-1",
        }),
      ).rejects.toMatchObject({
        name: "A2APersistencePayloadError",
      });
      const { rows } = await pglite.execute({
        sql: `SELECT id FROM a2a_approvals WHERE task_id = ?`,
        args: [task.id],
      });
      expect(rows).toEqual([]);
    });

    it("binds approval to owner and org, claims it once, and settles the paused task", async () => {
      const {
        claimA2AApproval,
        claimA2ATaskForProcessing,
        createA2AApproval,
        createTask,
        getA2AApprovalForOwner,
        getTask,
        pauseProcessingA2ATask,
        settleA2AApproval,
      } = await loadStore();
      const task = await createTask(
        makeMessage("send it"),
        undefined,
        undefined,
        "owner@example.com",
      );
      await claimA2ATaskForProcessing(task.id);
      const approval = await createA2AApproval({
        taskId: task.id,
        ownerEmail: "owner@example.com",
        orgId: "org-1",
        tool: "send-email",
        toolInput: { to: "recipient@example.com" },
        approvalKey: "private-key",
        callId: "call-1",
      });
      await pauseProcessingA2ATask(
        task.id,
        makeMessage("Approval required", "agent"),
      );

      expect(
        await getA2AApprovalForOwner(approval.id, "other@example.com"),
      ).toBeNull();
      expect(
        await claimA2AApproval(approval.id, "owner@example.com", "wrong-org"),
      ).toBeNull();
      await withTaskExecutionFence(task.id, async () => {
        expect(
          await claimA2AApproval(approval.id, "owner@example.com", "org-1"),
        ).toMatchObject({ status: "processing", approvalKey: "private-key" });
      });

      await withTaskExecutionFence(task.id, async () => {
        expect(
          await claimA2AApproval(approval.id, "owner@example.com", "org-1"),
        ).toMatchObject({ status: "processing", approvalKey: "private-key" });
        await settleA2AApproval(approval.id, "completed", "Email sent");
      });
      expect(await getTask(task.id)).toMatchObject({
        status: {
          state: "completed",
          message: { parts: [{ type: "text", text: "Email sent" }] },
        },
      });
    });

    it("settles an approval as failed when its result cannot be persisted", async () => {
      const {
        claimA2AApproval,
        claimA2ATaskForProcessing,
        createA2AApproval,
        createTask,
        getA2AApprovalForOwner,
        getTask,
        pauseProcessingA2ATask,
        settleA2AApproval,
      } = await loadStore();
      const task = await createTask(
        makeMessage("send it"),
        undefined,
        undefined,
        "owner@example.com",
      );
      await claimA2ATaskForProcessing(task.id);
      const approval = await createA2AApproval({
        taskId: task.id,
        ownerEmail: "owner@example.com",
        tool: "send-email",
        toolInput: { to: "recipient@example.com" },
        approvalKey: "private-key",
        callId: "call-1",
      });
      await pauseProcessingA2ATask(
        task.id,
        makeMessage("Approval required", "agent"),
      );
      await withTaskExecutionFence(task.id, async () => {
        await claimA2AApproval(approval.id, "owner@example.com");
        await settleA2AApproval(
          approval.id,
          "completed",
          "data:image/png;base64,iVBORw0KGgo=",
        );
      });

      const failureText =
        "The approved action result could not be safely stored. Verify its outcome before retrying.";
      expect(await getTask(task.id)).toMatchObject({
        status: {
          state: "failed",
          message: { parts: [{ type: "text", text: failureText }] },
        },
        history: expect.arrayContaining([
          { role: "agent", parts: [{ type: "text", text: failureText }] },
        ]),
      });
      expect(
        await getA2AApprovalForOwner(approval.id, "owner@example.com"),
      ).toMatchObject({ status: "failed", result: failureText });
      const { rows } = await pglite.execute({
        sql: `SELECT history, status_message FROM a2a_tasks WHERE id = ?`,
        args: [task.id],
      });
      expect(JSON.stringify(rows)).not.toContain("data:image");
    });

    it("rejects stale approval settlement and reclaims processing work under a new lease", async () => {
      const {
        a2aTaskLeaseThreadId,
        claimA2AApproval,
        claimA2ATaskForProcessing,
        createA2AApproval,
        createTask,
        pauseProcessingA2ATask,
        settleA2AApproval,
      } = await loadStore();
      const { claimTaskExecutionLease, releaseTurnExecutionLease } =
        await import("../agent/run-store.js");
      const { withExecutionFence } =
        await import("../agent/execution-fence.js");
      const task = await createTask(
        makeMessage("send it"),
        undefined,
        undefined,
        "owner@example.com",
      );
      await claimA2ATaskForProcessing(task.id);
      const approval = await createA2AApproval({
        taskId: task.id,
        ownerEmail: "owner@example.com",
        tool: "send-email",
        toolInput: { to: "recipient@example.com" },
        approvalKey: "private-key",
        callId: "call-1",
      });
      await pauseProcessingA2ATask(
        task.id,
        makeMessage("Approval required", "agent"),
      );

      const threadId = a2aTaskLeaseThreadId(task.id);
      const staleFence = await claimTaskExecutionLease(
        threadId,
        task.id,
        "a2a-approval:first-attempt",
      );
      await withExecutionFence(staleFence, () =>
        claimA2AApproval(approval.id, "owner@example.com"),
      );
      await releaseTurnExecutionLease(staleFence);
      const currentFence = await claimTaskExecutionLease(
        threadId,
        task.id,
        "a2a-approval:recovery",
      );

      await expect(
        withExecutionFence(staleFence, () =>
          settleA2AApproval(approval.id, "completed", "Email sent"),
        ),
      ).rejects.toMatchObject({ code: "stale_execution_fence" });
      await withExecutionFence(currentFence, async () => {
        await expect(
          claimA2AApproval(approval.id, "owner@example.com"),
        ).resolves.toMatchObject({ status: "processing" });
        await settleA2AApproval(approval.id, "completed", "Email sent");
      });
      await releaseTurnExecutionLease(currentFence);
    });

    it("refuses an expired approval", async () => {
      const { claimA2AApproval, createA2AApproval, createTask } =
        await loadStore();
      const task = await createTask(
        makeMessage("send it"),
        undefined,
        undefined,
        "owner@example.com",
      );
      const approval = await createA2AApproval({
        taskId: task.id,
        ownerEmail: "owner@example.com",
        tool: "send-email",
        toolInput: {},
        approvalKey: "private-key",
        callId: "call-1",
        ttlMs: -1,
      });
      expect(
        await claimA2AApproval(approval.id, "owner@example.com"),
      ).toBeNull();
    });

    it("does not create an approval from a replaced worker generation", async () => {
      const { createA2AApproval, createTask, a2aTaskLeaseThreadId } =
        await loadStore();
      const { claimTaskExecutionLease, releaseTurnExecutionLease } =
        await import("../agent/run-store.js");
      const { withExecutionFence } =
        await import("../agent/execution-fence.js");
      const task = await createTask(makeMessage("send it"));
      const threadId = a2aTaskLeaseThreadId(task.id);
      const oldFence = await claimTaskExecutionLease(
        threadId,
        task.id,
        "a2a:first-worker",
      );
      await releaseTurnExecutionLease(oldFence);
      await claimTaskExecutionLease(threadId, task.id, "a2a:replacement");

      await expect(
        withExecutionFence(oldFence, () =>
          createA2AApproval({
            taskId: task.id,
            ownerEmail: "owner@example.com",
            tool: "send-email",
            toolInput: {},
            approvalKey: "private-key",
            callId: "call-1",
          }),
        ),
      ).rejects.toMatchObject({ code: "stale_execution_fence" });
      const { rows } = await pglite.execute({
        sql: `SELECT id FROM a2a_approvals WHERE task_id = ?`,
        args: [task.id],
      });
      expect(rows).toEqual([]);
    });

    it("refuses approval after the linked task is canceled", async () => {
      const {
        claimA2AApproval,
        claimA2ATaskForProcessing,
        createA2AApproval,
        createTask,
        pauseProcessingA2ATask,
        updateTask,
      } = await loadStore();
      const task = await createTask(
        makeMessage("send it"),
        undefined,
        undefined,
        "owner@example.com",
      );
      await claimA2ATaskForProcessing(task.id);
      const approval = await createA2AApproval({
        taskId: task.id,
        ownerEmail: "owner@example.com",
        tool: "send-email",
        toolInput: {},
        approvalKey: "private-key",
        callId: "call-1",
      });
      await pauseProcessingA2ATask(
        task.id,
        makeMessage("Approval required", "agent"),
      );
      await updateTask(task.id, { state: "canceled" });

      await withTaskExecutionFence(task.id, async () => {
        expect(
          await claimA2AApproval(approval.id, "owner@example.com"),
        ).toBeNull();
      });
    });
  });

  describe("getA2ATaskDispatchState", () => {
    it("returns id/state/metadata/updatedAt/createdAt for an existing task", async () => {
      const { createTask, getA2ATaskDispatchState } = await loadStore();
      const task = await createTask(makeMessage("go"), undefined, {
        route: "x",
      });

      const dispatch = await getA2ATaskDispatchState(task.id);
      expect(dispatch).not.toBeNull();
      expect(dispatch!.id).toBe(task.id);
      expect(dispatch!.statusState).toBe("submitted");
      expect(dispatch!.metadata).toEqual({ route: "x" });
      expect(typeof dispatch!.updatedAt).toBe("number");
      expect(dispatch!.updatedAt).toBeGreaterThan(0);
      expect(typeof dispatch!.createdAt).toBe("number");
      expect(dispatch!.createdAt).toBeGreaterThan(0);
    });

    it("returns undefined metadata when none was stored", async () => {
      const { createTask, getA2ATaskDispatchState } = await loadStore();
      const task = await createTask(makeMessage("go"));
      const dispatch = await getA2ATaskDispatchState(task.id);
      expect(dispatch!.metadata).toBeUndefined();
    });

    it("returns null for a missing task", async () => {
      const { getA2ATaskDispatchState } = await loadStore();
      expect(await getA2ATaskDispatchState("missing")).toBeNull();
    });
  });

  describe("touchQueuedA2ATaskDispatch", () => {
    it("touches a queued (submitted/working) task and returns true", async () => {
      const { createTask, touchQueuedA2ATaskDispatch } = await loadStore();
      const task = await createTask(makeMessage("go"));
      expect(await touchQueuedA2ATaskDispatch(task.id)).toBe(true);
    });

    it("does NOT touch a task already in processing (out of queued set)", async () => {
      const {
        createTask,
        claimA2ATaskForProcessing,
        touchQueuedA2ATaskDispatch,
      } = await loadStore();
      const task = await createTask(makeMessage("go"));
      await claimA2ATaskForProcessing(task.id);
      expect(await touchQueuedA2ATaskDispatch(task.id)).toBe(false);
    });

    it("returns false for a missing task", async () => {
      const { touchQueuedA2ATaskDispatch } = await loadStore();
      expect(await touchQueuedA2ATaskDispatch("missing")).toBe(false);
    });
  });

  describe("touchProcessingA2ATask", () => {
    it("touches only tasks in processing state", async () => {
      const { createTask, claimA2ATaskForProcessing, touchProcessingA2ATask } =
        await loadStore();
      const task = await createTask(makeMessage("go"));
      expect(await touchProcessingA2ATask(task.id)).toBe(false);
      await claimA2ATaskForProcessing(task.id);
      expect(await touchProcessingA2ATask(task.id)).toBe(true);
    });
  });

  describe("resetStuckA2ATaskForRetry", () => {
    it("resets a processing task back to 'working' when last touch is at/under the cutoff", async () => {
      const {
        createTask,
        claimA2ATaskForProcessing,
        resetStuckA2ATaskForRetry,
        getTask,
      } = await loadStore();
      const task = await createTask(makeMessage("go"));
      await claimA2ATaskForProcessing(task.id);

      const ok = await resetStuckA2ATaskForRetry(task.id, Date.now() + 60_000);
      expect(ok).toBe(true);
      expect((await getTask(task.id))!.status.state).toBe("working");
    });

    it("does NOT reset when the task was touched after the cutoff (not stuck)", async () => {
      const {
        createTask,
        claimA2ATaskForProcessing,
        resetStuckA2ATaskForRetry,
        getTask,
      } = await loadStore();
      const task = await createTask(makeMessage("go"));
      await claimA2ATaskForProcessing(task.id);

      const ok = await resetStuckA2ATaskForRetry(task.id, Date.now() - 60_000);
      expect(ok).toBe(false);
      expect((await getTask(task.id))!.status.state).toBe("processing");
    });

    it("does NOT reset a task that is not in processing state", async () => {
      const { createTask, resetStuckA2ATaskForRetry } = await loadStore();
      const task = await createTask(makeMessage("go"));
      expect(
        await resetStuckA2ATaskForRetry(task.id, Date.now() + 60_000),
      ).toBe(false);
    });
  });

  describe("failStuckA2ATask", () => {
    it("fails a stuck processing task and records the reason message", async () => {
      const {
        createTask,
        claimA2ATaskForProcessing,
        failStuckA2ATask,
        getTask,
      } = await loadStore();
      const task = await createTask(makeMessage("go"));
      await claimA2ATaskForProcessing(task.id);

      const ok = await failStuckA2ATask(
        task.id,
        Date.now() + 60_000,
        "processor timed out",
      );
      expect(ok).toBe(true);
      const loaded = await getTask(task.id);
      expect(loaded!.status.state).toBe("failed");
      expect(loaded!.status.message).toEqual({
        role: "agent",
        parts: [{ type: "text", text: "processor timed out" }],
      });
    });

    it("does NOT fail a task touched after the cutoff", async () => {
      const { createTask, claimA2ATaskForProcessing, failStuckA2ATask } =
        await loadStore();
      const task = await createTask(makeMessage("go"));
      await claimA2ATaskForProcessing(task.id);
      expect(await failStuckA2ATask(task.id, Date.now() - 60_000, "nope")).toBe(
        false,
      );
    });

    it("does NOT fail a task that is not processing", async () => {
      const { createTask, failStuckA2ATask } = await loadStore();
      const task = await createTask(makeMessage("go"));
      expect(await failStuckA2ATask(task.id, Date.now() + 60_000, "nope")).toBe(
        false,
      );
    });

    it("fails via createdAtCutoff even when updated_at is fresh (heartbeat kept it alive)", async () => {
      const {
        createTask,
        claimA2ATaskForProcessing,
        touchProcessingA2ATask,
        failStuckA2ATask,
        getTask,
      } = await loadStore();
      const task = await createTask(makeMessage("go"));
      await claimA2ATaskForProcessing(task.id);
      await touchProcessingA2ATask(task.id);

      const ok = await failStuckA2ATask(
        task.id,
        Date.now() - 60_000,
        "exceeded max run time",
        Date.now() + 60_000,
      );
      expect(ok).toBe(true);
      const loaded = await getTask(task.id);
      expect(loaded!.status.state).toBe("failed");
      expect(loaded!.status.message).toEqual({
        role: "agent",
        parts: [{ type: "text", text: "exceeded max run time" }],
      });
    });

    it("revokes the worker generation when a live-heartbeat task exceeds its lifetime", async () => {
      const {
        createTask,
        claimA2ATaskForProcessing,
        failStuckA2ATask,
        touchProcessingA2ATask,
        a2aTaskLeaseThreadId,
      } = await loadStore();
      const { claimTaskExecutionLease, renewTaskExecutionLease } =
        await import("../agent/run-store.js");
      const { withExecutionFence } =
        await import("../agent/execution-fence.js");
      const task = await createTask(makeMessage("go"));
      await claimA2ATaskForProcessing(task.id);
      const fence = await claimTaskExecutionLease(
        a2aTaskLeaseThreadId(task.id),
        task.id,
        "a2a:expired-worker",
      );
      await withExecutionFence(fence, () => touchProcessingA2ATask(task.id));

      expect(
        await failStuckA2ATask(
          task.id,
          Date.now() - 60_000,
          "exceeded max run time",
          Date.now() + 60_000,
        ),
      ).toBe(true);
      await expect(renewTaskExecutionLease(fence)).rejects.toMatchObject({
        code: "stale_execution_fence",
      });
      await expect(
        withExecutionFence(fence, () => touchProcessingA2ATask(task.id)),
      ).rejects.toMatchObject({ code: "stale_execution_fence" });
    });

    it("does NOT fail when neither updated_at nor created_at cutoff is met", async () => {
      const { createTask, claimA2ATaskForProcessing, failStuckA2ATask } =
        await loadStore();
      const task = await createTask(makeMessage("go"));
      await claimA2ATaskForProcessing(task.id);

      const ok = await failStuckA2ATask(
        task.id,
        Date.now() - 60_000, // updated_at (just touched by claim) is after this
        "nope",
        Date.now() - 60_000, // created_at (just now) is after this too
      );
      expect(ok).toBe(false);
    });
  });

  describe("cancelA2ATask", () => {
    it("revokes the active worker generation with the cancellation", async () => {
      const {
        cancelA2ATask,
        claimA2ATaskForProcessing,
        createTask,
        a2aTaskLeaseThreadId,
      } = await loadStore();
      const {
        beginAgentExecutionStep,
        claimTaskExecutionLease,
        claimTurnExecutionLease,
        insertRun,
        renewTaskExecutionLease,
      } = await import("../agent/run-store.js");
      const { withExecutionFence } =
        await import("../agent/execution-fence.js");
      const task = await createTask(makeMessage("go"));
      await claimA2ATaskForProcessing(task.id);
      const taskFence = await claimTaskExecutionLease(
        a2aTaskLeaseThreadId(task.id),
        task.id,
        "a2a:canceled-worker",
      );
      await insertRun(task.id, task.id, task.id);
      const runFence = await claimTurnExecutionLease(task.id, task.id, task.id);
      const step = {
        ...runFence,
        stepId: "before-cancel",
        operationId: "test:canceled-task",
        toolName: "canceled-task",
        inputJson: "{}",
        replayPolicy: "never" as const,
      };

      await expect(
        withExecutionFence(taskFence, () =>
          withExecutionFence(runFence, () => beginAgentExecutionStep(step)),
        ),
      ).resolves.toEqual({ status: "execute", wasDispatched: false });

      await expect(cancelA2ATask(task.id)).resolves.toMatchObject({
        status: "canceled",
        task: { id: task.id, status: { state: "canceled" } },
      });
      await expect(renewTaskExecutionLease(taskFence)).rejects.toMatchObject({
        code: "stale_execution_fence",
      });
      await expect(
        withExecutionFence(taskFence, () =>
          withExecutionFence(runFence, () =>
            beginAgentExecutionStep({ ...step, stepId: "after-cancel" }),
          ),
        ),
      ).rejects.toMatchObject({ code: "stale_execution_fence" });
    });

    it("cancels a working task, and a second cancel reports it is already canceled", async () => {
      const { cancelA2ATask, createTask, updateTask } = await loadStore();
      const task = await createTask(makeMessage("go"));
      await updateTask(task.id, { state: "working" });

      await expect(cancelA2ATask(task.id)).resolves.toMatchObject({
        status: "canceled",
        task: { id: task.id, status: { state: "canceled" } },
      });
      await expect(cancelA2ATask(task.id)).resolves.toEqual({
        status: "not_cancelable",
        state: "canceled",
      });
    });

    it("leaves a completed task's state, result, and artifacts unchanged", async () => {
      const {
        cancelA2ATask,
        claimA2ATaskForProcessing,
        createTask,
        getTask,
        settleProcessingA2ATask,
      } = await loadStore();
      const task = await createTask(makeMessage("go"));
      await claimA2ATaskForProcessing(task.id);
      await settleProcessingA2ATask(task.id, {
        state: "completed",
        message: makeMessage("done", "agent"),
        artifacts: [{ name: "report", parts: [{ type: "text", text: "42" }] }],
      });
      const before = await getTask(task.id);

      await expect(cancelA2ATask(task.id)).resolves.toEqual({
        status: "not_cancelable",
        state: "completed",
      });
      await expect(getTask(task.id)).resolves.toEqual(before);
      expect(before?.status.state).toBe("completed");
      expect(before?.artifacts).toHaveLength(1);
    });

    it("reports a missing or inaccessible task as not found", async () => {
      const { cancelA2ATask, createTask } = await loadStore();
      const task = await createTask(makeMessage("go"));

      await expect(cancelA2ATask("no-such-task")).resolves.toEqual({
        status: "not_found",
      });
      await expect(
        cancelA2ATask(task.id, {
          ownerEmail: "someone-else@example.com",
          ownerScope: null,
        }),
      ).resolves.toEqual({ status: "not_found" });
    });
  });

  describe("settleProcessingA2ATask", () => {
    it("atomically settles a task while it remains processing", async () => {
      const {
        createTask,
        claimA2ATaskForProcessing,
        getTask,
        settleProcessingA2ATask,
      } = await loadStore();
      const task = await createTask(makeMessage("go"));
      await claimA2ATaskForProcessing(task.id);

      const settled = await settleProcessingA2ATask(task.id, {
        state: "completed",
        message: makeMessage("done", "agent"),
      });

      expect(settled?.status.state).toBe("completed");
      expect((await getTask(task.id))?.status.state).toBe("completed");
    });

    it("does not overwrite a timeout failure when the processor finishes late", async () => {
      const {
        createTask,
        claimA2ATaskForProcessing,
        failStuckA2ATask,
        getTask,
        settleProcessingA2ATask,
      } = await loadStore();
      const task = await createTask(makeMessage("go"));
      await claimA2ATaskForProcessing(task.id);
      await failStuckA2ATask(
        task.id,
        Date.now() + 60_000,
        "processor exceeded its lifetime",
      );

      const settled = await settleProcessingA2ATask(task.id, {
        state: "completed",
        message: makeMessage("late success", "agent"),
      });

      expect(settled).toBeNull();
      const loaded = await getTask(task.id);
      expect(loaded?.status.state).toBe("failed");
      expect(loaded?.status.message?.parts[0]).toEqual({
        type: "text",
        text: "processor exceeded its lifetime",
      });
      expect(loaded?.history).not.toContainEqual(
        makeMessage("late success", "agent"),
      );
    });
  });

  describe("failStuckQueuedA2ATask", () => {
    it("fails a submitted task whose age exceeds the cutoff and records the reason", async () => {
      const { createTask, failStuckQueuedA2ATask, getTask } = await loadStore();
      const task = await createTask(makeMessage("go"));

      const ok = await failStuckQueuedA2ATask(
        task.id,
        Date.now() + 60_000,
        "dispatch kept failing",
      );
      expect(ok).toBe(true);
      const loaded = await getTask(task.id);
      expect(loaded!.status.state).toBe("failed");
      expect(loaded!.status.message).toEqual({
        role: "agent",
        parts: [{ type: "text", text: "dispatch kept failing" }],
      });
    });

    it("fails a task still in 'working' state", async () => {
      const { createTask, updateTask, failStuckQueuedA2ATask } =
        await loadStore();
      const task = await createTask(makeMessage("go"));
      await updateTask(task.id, { state: "working" });

      expect(
        await failStuckQueuedA2ATask(task.id, Date.now() + 60_000, "nope"),
      ).toBe(true);
    });

    it("does NOT fail a task younger than the cutoff", async () => {
      const { createTask, failStuckQueuedA2ATask } = await loadStore();
      const task = await createTask(makeMessage("go"));

      expect(
        await failStuckQueuedA2ATask(task.id, Date.now() - 60_000, "nope"),
      ).toBe(false);
    });

    it("atomically fails only old queued tasks, leaving fresh ones alone", async () => {
      const { createTask, failStuckQueuedA2ATask, getTask } = await loadStore();
      const old = await createTask(makeMessage("old"));
      const fresh = await createTask(makeMessage("fresh"));
      await pglite.execute({
        sql: `UPDATE a2a_tasks SET created_at = ? WHERE id = ?`,
        args: [Date.now() - 120_000, old.id],
      });
      const cutoff = Date.now() - 60_000;

      expect(
        await failStuckQueuedA2ATask(old.id, cutoff, "dispatch failed"),
      ).toBe(true);
      expect(
        await failStuckQueuedA2ATask(fresh.id, cutoff, "dispatch failed"),
      ).toBe(false);
      expect((await getTask(old.id))!.status.state).toBe("failed");
      expect((await getTask(fresh.id))!.status.state).toBe("submitted");
    });

    it("does NOT fail an old task already claimed for processing (out of queued set)", async () => {
      const {
        createTask,
        claimA2ATaskForProcessing,
        failStuckQueuedA2ATask,
        getTask,
      } = await loadStore();
      const task = await createTask(makeMessage("go"));
      await pglite.execute({
        sql: `UPDATE a2a_tasks SET created_at = ? WHERE id = ?`,
        args: [Date.now() - 120_000, task.id],
      });
      await claimA2ATaskForProcessing(task.id);

      expect(
        await failStuckQueuedA2ATask(task.id, Date.now() - 60_000, "nope"),
      ).toBe(false);
      expect((await getTask(task.id))!.status.state).toBe("processing");
    });

    it("returns false for a missing task", async () => {
      const { failStuckQueuedA2ATask } = await loadStore();
      expect(
        await failStuckQueuedA2ATask("missing", Date.now() + 60_000, "nope"),
      ).toBe(false);
    });
  });

  describe("updateTaskStatusMessage", () => {
    it("updates the status message while the task is in-flight", async () => {
      const { createTask, updateTaskStatusMessage, getTask } =
        await loadStore();
      const task = await createTask(makeMessage("go"));
      const progress = makeMessage("halfway", "agent");

      await updateTaskStatusMessage(task.id, progress);
      const loaded = await getTask(task.id);
      expect(loaded!.status.message).toEqual(progress);
      expect(loaded!.status.state).toBe("submitted");
    });

    it("is a no-op once the task has reached a terminal state", async () => {
      const { createTask, updateTask, updateTaskStatusMessage, getTask } =
        await loadStore();
      const task = await createTask(makeMessage("go"));
      await updateTask(task.id, { state: "completed" });

      await updateTaskStatusMessage(task.id, makeMessage("late note", "agent"));
      const loaded = await getTask(task.id);
      expect(loaded!.status.message).toBeUndefined();
    });
  });

  describe("listTasks ordering", () => {
    it("orders tasks by created_at descending (newest first)", async () => {
      const { createTask, listTasks } = await loadStore();
      const oldest = await createTask(makeMessage("a"));
      const middle = await createTask(makeMessage("b"));
      const newest = await createTask(makeMessage("c"));

      await pglite.execute({
        sql: `UPDATE a2a_tasks SET created_at = ? WHERE id = ?`,
        args: [1000, oldest.id],
      });
      await pglite.execute({
        sql: `UPDATE a2a_tasks SET created_at = ? WHERE id = ?`,
        args: [2000, middle.id],
      });
      await pglite.execute({
        sql: `UPDATE a2a_tasks SET created_at = ? WHERE id = ?`,
        args: [3000, newest.id],
      });

      const ids = (await listTasks()).map((t) => t.id);
      expect(ids).toEqual([newest.id, middle.id, oldest.id]);
    });

    it("scopes a context listing to that context only", async () => {
      const { createTask, listTasks } = await loadStore();
      await createTask(makeMessage("a"), "ctx-1");
      await createTask(makeMessage("b"), "ctx-2");
      await createTask(makeMessage("c"), "ctx-1");

      const scoped = await listTasks("ctx-1");
      expect(scoped).toHaveLength(2);
      expect(scoped.every((t) => t.contextId === "ctx-1")).toBe(true);
    });
  });

  describe("cancel racing a synchronous send", () => {
    it("keeps the task canceled when the handler completes after the cancel", async () => {
      const {
        A2ATaskCanceledError,
        cancelA2ATask,
        createTask,
        getTask,
        updateTask,
      } = await loadStore();
      const task = await createTask(
        makeMessage("slow"),
        undefined,
        undefined,
        "owner@example.com",
      );
      await updateTask(task.id, { state: "working" });

      await expect(cancelA2ATask(task.id)).resolves.toMatchObject({
        status: "canceled",
      });
      const completion = updateTask(task.id, {
        state: "completed",
        message: makeMessage("late result", "agent"),
      });
      await expect(completion).rejects.toBeInstanceOf(A2ATaskCanceledError);
      await expect(completion).rejects.toMatchObject({
        task: { id: task.id, status: { state: "canceled" } },
      });
      await expect(getTask(task.id)).resolves.toMatchObject({
        status: { state: "canceled" },
      });
    });
  });
});
