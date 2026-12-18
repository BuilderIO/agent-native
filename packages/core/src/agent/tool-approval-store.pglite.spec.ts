import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { z } from "zod";

import { createTestPglite } from "../a2a/test-pglite.js";
import { actionArgumentsHash } from "../action-arguments-identity.js";
import { defineAction } from "../action.js";
import { realtimeVoiceApprovalHooks } from "../server/realtime-voice.js";
import { withExecutionFence } from "./execution-fence.js";
import type { ActionEntry } from "./production-agent.js";
import { executeAgentToolCall, toolCallCacheKey } from "./production-agent.js";

// Real PGlite behind getDbExec, so the revision matching runs as genuine SQL
// against tables built by the versioned migrations, legacy rows included.
let pglite: Awaited<ReturnType<typeof createTestPglite>>;

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => getExecutor(),
}));

function getExecutor() {
  return {
    execute: async (input: string | { sql: string; args?: unknown[] }) => {
      if (typeof input === "string") {
        await pglite.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const args = (input.args ?? []) as unknown[];
      if (
        /^\s*(SELECT|WITH)\b/i.test(input.sql) ||
        /\bRETURNING\b/i.test(input.sql)
      ) {
        const rows = await pglite.prepare(input.sql).all(...args);
        return { rows, rowsAffected: rows.length };
      }
      const { changes } = await pglite.prepare(input.sql).run(...args);
      return { rows: [], rowsAffected: changes };
    },
    transaction: async <T>(
      run: (tx: ReturnType<typeof getExecutor>) => Promise<T>,
    ) => {
      await pglite.exec("BEGIN");
      try {
        const result = await run(getExecutor());
        await pglite.exec("COMMIT");
        return result;
      } catch (error) {
        await pglite.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

// The versioned migrations below build the schema; the lazy ensures are the
// same DDL and would only race them.
vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: async () => true,
  ensureIndexExists: async () => true,
  ensureTableExists: async () => true,
}));

const {
  AGENT_TOOL_APPROVAL_SKILL_READ_COLUMN_SQL,
  AGENT_TOOL_APPROVAL_ARGUMENTS_HASH_COLUMN_SQL,
  AGENT_TOOL_APPROVAL_MIGRATIONS,
  AGENT_TOOL_APPROVAL_POLICY_REVISION_COLUMN_SQL,
  AGENT_TOOL_APPROVAL_REVISION_COLUMN_SQL,
} = await import("./tool-approval-migrations.js");
const {
  AgentToolApprovalNotFoundError,
  consumeAgentToolApproval,
  createAgentToolApproval,
  denyAgentToolApproval,
  hashAgentToolApprovalKey,
  isSkillReadApproved,
  isAgentToolAlwaysAllowed,
  listAgentToolApprovalPolicies,
  resolveAgentToolApprovalTurnId,
  setAgentToolApprovalPolicy,
} = await import("./tool-approval-store.js");
const { claimTurnExecutionLease, ensureRunTables, insertRun, markTurnAborted } =
  await import("./run-store.js");

const scope = {
  ownerEmail: "owner@example.com",
  orgId: "org-1",
  threadId: "thread-1",
  turnId: "turn-1",
};
const call = {
  ...scope,
  toolName: "editor-run-command",
  callId: "call-1",
  approvalKey: 'editor-run-command:{"command":"build"}',
};

beforeAll(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  await ensureRunTables();
  for (const migration of AGENT_TOOL_APPROVAL_MIGRATIONS) {
    await pglite.exec(migration.sql.postgres as string);
  }
  // Written before revisions existed.
  await pglite.query(
    `INSERT INTO agent_tool_approvals
      (id, owner_email, org_id, thread_id, turn_id, tool_name, call_id,
       approval_key_hash, status, expires_at, consumed_at, created_at, updated_at)
      VALUES ('legacy', ?, ?, ?, ?, 'legacy-tool', 'call-0', ?, 'pending', ?, NULL, 0, 0)`,
    [
      scope.ownerEmail,
      scope.orgId,
      scope.threadId,
      scope.turnId,
      hashAgentToolApprovalKey("legacy-tool:{}"),
      Date.now() + 60_000,
    ],
  );
  await pglite.query(
    `INSERT INTO agent_tool_approval_policies
      (id, owner_email, org_id, tool_name, enabled, created_at, updated_at)
      VALUES ('legacy-policy', ?, ?, 'legacy-tool', TRUE, 0, 0)`,
    [scope.ownerEmail, scope.orgId],
  );
  // The stores' "tool-revision" migrations.
  await pglite.exec(AGENT_TOOL_APPROVAL_REVISION_COLUMN_SQL);
  await pglite.exec(AGENT_TOOL_APPROVAL_POLICY_REVISION_COLUMN_SQL);
  // The store's "arguments-hash" migration.
  await pglite.exec(AGENT_TOOL_APPROVAL_ARGUMENTS_HASH_COLUMN_SQL);
  await pglite.exec(AGENT_TOOL_APPROVAL_SKILL_READ_COLUMN_SQL);
});

afterAll(async () => {
  await pglite?.close();
});

beforeEach(async () => {
  await pglite.exec(
    `DELETE FROM agent_tool_approvals WHERE id <> 'legacy';
     DELETE FROM agent_tool_approval_policies WHERE id <> 'legacy-policy';`,
  );
});

describe("tool approvals bound to the arguments that run", () => {
  it("uses opaque keyed row values and refuses a grant after key rotation", async () => {
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("SECRETS_ENCRYPTION_KEY", "synthetic-approval-key-a");
    try {
      const grant = { ...call, argumentsHash: "known-argument-digest" };
      const approvalId = await createAgentToolApproval(grant);
      const row = await pglite.query<{
        approval_key_hash: string;
        arguments_hash: string;
      }>(
        "SELECT approval_key_hash, arguments_hash FROM agent_tool_approvals WHERE id = ?",
        [approvalId],
      );
      expect(row.rows[0]?.approval_key_hash).toMatch(/^hmac-v1:[a-f0-9]{64}$/);
      expect(row.rows[0]?.arguments_hash).toMatch(/^hmac-v1:[a-f0-9]{64}$/);
      expect(row.rows[0]?.approval_key_hash).not.toBe(
        hashAgentToolApprovalKey(call.approvalKey),
      );
      expect(row.rows[0]?.arguments_hash).not.toBe(
        hashAgentToolApprovalKey(grant.argumentsHash),
      );
      vi.stubEnv("SECRETS_ENCRYPTION_KEY", "synthetic-approval-key-b");
      await expect(
        consumeAgentToolApproval({ ...grant, approvalId }),
      ).resolves.toBe(false);
      vi.stubEnv("SECRETS_ENCRYPTION_KEY", "synthetic-approval-key-a");
      await expect(
        resolveAgentToolApprovalTurnId({
          ...scope,
          approvalKeys: [grant.approvalKey],
          approvalId,
        }),
      ).resolves.toBe(scope.turnId);
      await expect(
        consumeAgentToolApproval({ ...grant, approvalId }),
      ).resolves.toBe(true);
      await expect(
        consumeAgentToolApproval({ ...grant, approvalId }),
      ).resolves.toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("consumes a one-time approval only for the arguments it was granted for", async () => {
    await createAgentToolApproval({ ...call, argumentsHash: "args-1" });

    await expect(
      consumeAgentToolApproval({ ...call, argumentsHash: "args-2" }),
    ).resolves.toBe(false);
    await expect(consumeAgentToolApproval(call)).resolves.toBe(false);
    await expect(
      consumeAgentToolApproval({ ...call, argumentsHash: "args-1" }),
    ).resolves.toBe(true);
  });

  it("asks again for an approval written before calls bound their arguments", async () => {
    await pglite.query(
      `INSERT INTO agent_tool_approvals
        (id, owner_email, org_id, thread_id, turn_id, tool_name, call_id,
         approval_key_hash, status, expires_at, consumed_at, created_at, updated_at)
        VALUES ('unbound', ?, ?, ?, ?, ?, ?, ?, 'pending', ?, NULL, 0, 0)`,
      [
        scope.ownerEmail,
        scope.orgId,
        scope.threadId,
        scope.turnId,
        call.toolName,
        call.callId,
        hashAgentToolApprovalKey(call.approvalKey),
        Date.now() + 60_000,
      ],
    );

    await expect(
      consumeAgentToolApproval({ ...call, argumentsHash: "args-1" }),
    ).resolves.toBe(false);
  });

  it("allows an expired pending approval to be durably denied", async () => {
    const approvalId = await createAgentToolApproval({
      ...call,
      expiresAt: Date.now() - 1,
    });

    await expect(
      denyAgentToolApproval({
        approvalId,
        ownerEmail: scope.ownerEmail,
        orgId: scope.orgId,
        threadId: scope.threadId,
      }),
    ).resolves.toBe("denied");
    await expect(consumeAgentToolApproval(call)).resolves.toBe(false);
    await expect(
      pglite.query<{ status: string }>(
        "SELECT status FROM agent_tool_approvals WHERE id = ?",
        [approvalId],
      ),
    ).resolves.toMatchObject({ rows: [{ status: "denied" }] });
  });

  it("distinguishes a consumed approval from a denial that was not applied", async () => {
    const approvalId = await createAgentToolApproval(call);
    await expect(consumeAgentToolApproval(call)).resolves.toBe(true);

    await expect(
      denyAgentToolApproval({
        approvalId,
        ownerEmail: scope.ownerEmail,
        orgId: scope.orgId,
        threadId: scope.threadId,
      }),
    ).resolves.toBe("already_resolved");
  });

  it("allows only one competing consumer to use a pending approval", async () => {
    const approvalId = await createAgentToolApproval(call);
    const attempts = await Promise.all([
      consumeAgentToolApproval({ ...call, approvalId }),
      consumeAgentToolApproval({ ...call, approvalId }),
    ]);

    expect(attempts.filter(Boolean)).toHaveLength(1);
    expect(
      (
        await pglite.query<{ status: string; consumed_at: number | null }>(
          "SELECT status, consumed_at FROM agent_tool_approvals WHERE id = ?",
          [approvalId],
        )
      ).rows[0],
    ).toMatchObject({ status: "consumed", consumed_at: expect.any(Number) });
  });

  it("settles a competing denial and consumption without changing the winner", async () => {
    const approvalId = await createAgentToolApproval(call);
    const denial = () =>
      denyAgentToolApproval({
        approvalId,
        ownerEmail: scope.ownerEmail,
        orgId: scope.orgId,
        threadId: scope.threadId,
      });
    const [consumed, denied] = await Promise.all([
      consumeAgentToolApproval({ ...call, approvalId }),
      denial(),
    ]);

    expect(denied).toBe(consumed ? "already_resolved" : "denied");
    await expect(
      consumeAgentToolApproval({ ...call, approvalId }),
    ).resolves.toBe(false);
    await expect(denial()).resolves.toBe(denied);
    expect(
      (
        await pglite.query<{ status: string }>(
          "SELECT status FROM agent_tool_approvals WHERE id = ?",
          [approvalId],
        )
      ).rows[0]?.status,
    ).toBe(consumed ? "consumed" : "denied");
  });

  it("fences approval creation and consumption to the live worker generation", async () => {
    const threadId = "approval-fence-thread";
    const turnId = "approval-fence-turn";
    const runId = "approval-fence-run";
    await insertRun(runId, threadId, turnId);
    const fence = await claimTurnExecutionLease(threadId, turnId, runId);
    const approval = {
      ...call,
      threadId,
      turnId,
      callId: "approval-fence-call",
      approvalKey: 'editor-run-command:{"command":"fenced"}',
    };
    await withExecutionFence(fence, () => createAgentToolApproval(approval));

    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );
    const replacementRunId = "approval-fence-replacement-run";
    await insertRun(replacementRunId, threadId, turnId);
    const replacementFence = await claimTurnExecutionLease(
      threadId,
      turnId,
      replacementRunId,
    );
    expect(replacementFence.generation).not.toBe(fence.generation);

    await expect(
      withExecutionFence(fence, () => consumeAgentToolApproval(approval)),
    ).rejects.toMatchObject({ code: "stale_execution_fence" });
    await expect(
      withExecutionFence(fence, () =>
        createAgentToolApproval({ ...approval, callId: "stale-create" }),
      ),
    ).rejects.toMatchObject({ code: "stale_execution_fence" });
    const status = await pglite.query<{ status: string }>(
      `SELECT status FROM agent_tool_approvals WHERE call_id = ?`,
      [approval.callId],
    );
    expect(status.rows[0]?.status).toBe("pending");
    await expect(
      withExecutionFence(replacementFence, () =>
        consumeAgentToolApproval(approval),
      ),
    ).resolves.toBe(true);
    const consumed = await pglite.query<{ status: string }>(
      `SELECT status FROM agent_tool_approvals WHERE call_id = ?`,
      [approval.callId],
    );
    expect(consumed.rows[0]?.status).toBe("consumed");
  });
});

describe("tool approval and turn cancellation ordering", () => {
  const toolName = "publish-draft";
  const input = {};
  const approvalKey = toolCallCacheKey(toolName, input);

  async function createApprovedTurn(label: string) {
    const threadId = `approval-cancel-${label}-thread`;
    const turnId = `approval-cancel-${label}-turn`;
    const runId = `approval-cancel-${label}-run`;
    await insertRun(runId, threadId, turnId);
    const fence = await claimTurnExecutionLease(threadId, turnId, runId);
    const approvalId = await withExecutionFence(fence, () =>
      createAgentToolApproval({
        ...scope,
        threadId,
        turnId,
        toolName,
        callId: `${label}-approved-call`,
        approvalKey,
        argumentsHash: actionArgumentsHash(input),
      }),
    );
    return { threadId, turnId, fence, approvalId };
  }

  async function attemptApprovedAction(
    threadId: string,
    turnId: string,
    fence: Awaited<ReturnType<typeof claimTurnExecutionLease>>,
    approvalId: string,
  ) {
    const run = vi.fn(async () => ({ ok: true }));
    const action = defineAction({
      description: "Publish the draft.",
      schema: z.object({}),
      needsApproval: true,
      run,
    }) as unknown as ActionEntry;
    const result = await withExecutionFence(fence, () =>
      executeAgentToolCall({
        actions: { [toolName]: action },
        name: toolName,
        input,
        callId: "resumed-call",
        ownerEmail: scope.ownerEmail,
        orgId: scope.orgId,
        threadId,
        turnId,
        approvedToolCalls: [approvalKey],
        approvedToolCallAskId: approvalId,
        consumeApproval: (binding) =>
          consumeAgentToolApproval({
            ownerEmail: scope.ownerEmail,
            orgId: scope.orgId,
            threadId,
            turnId,
            toolName: binding.toolName,
            toolRevision: binding.toolRevision,
            callId: binding.callId,
            approvalKey: binding.approvalKey,
            argumentsHash: binding.argumentsHash,
            approvalId: binding.approvalId,
          }),
      }),
    );
    return { result, run };
  }

  it("does not run an approved action when cancellation commits first", async () => {
    const turn = await createApprovedTurn("cancel-first");
    expect(await markTurnAborted(turn.threadId, turn.turnId)).toBe("aborted");

    const { result, run } = await attemptApprovedAction(
      turn.threadId,
      turn.turnId,
      turn.fence,
      turn.approvalId,
    );

    expect(result.status).toBe("failed");
    expect(run).not.toHaveBeenCalled();
    const approval = await pglite.query<{ status: string }>(
      "SELECT status FROM agent_tool_approvals WHERE id = ?",
      [turn.approvalId],
    );
    expect(approval.rows[0]?.status).toBe("pending");
  });

  it("runs an approved action before cancellation when consumption wins first", async () => {
    const turn = await createApprovedTurn("approval-first");

    const { result, run } = await attemptApprovedAction(
      turn.threadId,
      turn.turnId,
      turn.fence,
      turn.approvalId,
    );

    expect(result.status).toBe("completed");
    expect(run).toHaveBeenCalledOnce();
    const approval = await pglite.query<{ status: string }>(
      "SELECT status FROM agent_tool_approvals WHERE id = ?",
      [turn.approvalId],
    );
    expect(approval.rows[0]?.status).toBe("consumed");
    expect(await markTurnAborted(turn.threadId, turn.turnId)).toBe("aborted");
  });
});

describe("voice chat approvals", () => {
  it.each([
    ["short", "s1"],
    ["long", `s1-${"x".repeat(2_000)}`],
  ])(
    "asks once, runs the approved retry of %s arguments, and does not let it be reused",
    async (_size, slideId) => {
      const run = vi.fn(async () => ({ deleted: true }));
      const actions = {
        "delete-slide": defineAction({
          description: "Delete a slide.",
          schema: z.object({ slideId: z.string() }),
          needsApproval: true,
          run,
        }) as unknown as ActionEntry,
      };
      const voiceCall = (callId: string, approvalId?: string) => {
        const args = { slideId };
        const { recordedApprovalId, ...approvalHooks } =
          realtimeVoiceApprovalHooks({
            userEmail: scope.ownerEmail,
            orgId: scope.orgId,
            sessionId: `voice-session-${slideId.length}`,
            callId,
            name: "delete-slide",
            args,
            ...(approvalId ? { approvalId } : {}),
          });
        return executeAgentToolCall({
          actions,
          name: "delete-slide",
          input: args,
          callId,
          ownerEmail: scope.ownerEmail,
          orgId: scope.orgId,
          threadId: `realtime:voice-session-${slideId.length}`,
          turnId: callId,
          ...approvalHooks,
        }).then((result) => ({ result, approvalId: recordedApprovalId() }));
      };

      const asked = await voiceCall("call_asked");
      expect(asked.result).toMatchObject({ status: "approval_required" });
      expect(run).not.toHaveBeenCalled();

      expect(
        (await voiceCall("call_asked_approved", asked.approvalId)).result,
      ).toMatchObject({ status: "completed" });
      expect(run).toHaveBeenCalledOnce();

      // The approval was used up; the same record cannot run the call again.
      expect(
        (await voiceCall("call_again", asked.approvalId)).result,
      ).toMatchObject({ status: "approval_required" });
      expect(run).toHaveBeenCalledOnce();
    },
  );

  it("runs the exact approval the user approved after an identical request was declined", async () => {
    const run = vi.fn(async () => ({ deleted: true }));
    const actions = {
      "delete-slide": defineAction({
        description: "Delete a slide.",
        schema: z.object({ slideId: z.string() }),
        needsApproval: true,
        run,
      }) as unknown as ActionEntry,
    };
    const voiceCall = (callId: string, approvalId?: string) => {
      const hooks = realtimeVoiceApprovalHooks({
        userEmail: scope.ownerEmail,
        orgId: scope.orgId,
        sessionId: "voice-session-2",
        callId,
        name: "delete-slide",
        args: { slideId: "s1" },
        ...(approvalId ? { approvalId } : {}),
      });
      const { recordedApprovalId, ...approvalHooks } = hooks;
      return executeAgentToolCall({
        actions,
        name: "delete-slide",
        input: { slideId: "s1" },
        callId,
        ownerEmail: scope.ownerEmail,
        orgId: scope.orgId,
        threadId: "realtime:voice-session-2",
        turnId: callId,
        ...approvalHooks,
      }).then((result) => ({ result, approvalId: recordedApprovalId() }));
    };

    const declined = await voiceCall("call_first");
    expect(
      await denyAgentToolApproval({
        approvalId: declined.approvalId!,
        ownerEmail: scope.ownerEmail,
        orgId: scope.orgId,
        threadId: "realtime:voice-session-2",
      }),
    ).toBe("denied");
    // Left pending, the first record would sit beside this one.
    const asked = await voiceCall("call_second");
    await voiceCall("call_third");
    const approved = await voiceCall("call_second_approved", asked.approvalId);

    expect(approved.result).toMatchObject({ status: "completed" });
    expect(run).toHaveBeenCalledOnce();
  });
});

describe("tool approvals bound to a revision", () => {
  it("keeps legacy policies while refusing legacy unsalted grants", async () => {
    await expect(
      isAgentToolAlwaysAllowed({ ...scope, toolName: "legacy-tool" }),
    ).resolves.toBe(true);
    await expect(
      isAgentToolAlwaysAllowed({
        ...scope,
        toolName: "legacy-tool",
        toolRevision: "r1",
      }),
    ).resolves.toBe(false);
    await expect(
      consumeAgentToolApproval({
        ...scope,
        toolName: "legacy-tool",
        callId: "call-0",
        approvalKey: "legacy-tool:{}",
      }),
    ).resolves.toBe(false);
  });

  it("consumes a one-time approval only for the revision it was granted for", async () => {
    await createAgentToolApproval({ ...call, toolRevision: "r1" });

    await expect(
      consumeAgentToolApproval({ ...call, toolRevision: "r2" }),
    ).resolves.toBe(false);
    await expect(
      consumeAgentToolApproval({ ...call, toolRevision: null }),
    ).resolves.toBe(false);
    await expect(
      consumeAgentToolApproval({ ...call, toolRevision: "r1" }),
    ).resolves.toBe(true);
  });

  const allowed = (toolRevision?: string) =>
    isAgentToolAlwaysAllowed({
      ...scope,
      toolName: call.toolName,
      toolRevision,
    });
  const alwaysAllow = (approvalId?: string, enabled = true) =>
    setAgentToolApprovalPolicy({
      binding: { ...scope, toolName: call.toolName },
      enabled,
      ...(approvalId ? { approvalId } : {}),
    });

  it("binds always-allow to the revision of the approval the user clicked", async () => {
    const clicked = await createAgentToolApproval({
      ...call,
      toolRevision: "r1",
    });
    await alwaysAllow(clicked);

    await expect(allowed("r1")).resolves.toBe(true);
    await expect(allowed("r2")).resolves.toBe(false);
    await expect(allowed()).resolves.toBe(false);
  });

  it("finds the clicked approval when the request email had capitals", async () => {
    const clicked = await createAgentToolApproval({
      ...call,
      ownerEmail: "Owner@Example.com",
      toolRevision: "r1",
    });
    await alwaysAllow(clicked);

    await expect(allowed("r1")).resolves.toBe(true);
  });

  it("is not captured by another approval for the same tool", async () => {
    const clicked = await createAgentToolApproval({
      ...call,
      toolRevision: "r1",
    });
    await createAgentToolApproval({
      ...call,
      threadId: "thread-2",
      callId: "call-2",
      toolRevision: "r2",
    });
    await alwaysAllow(clicked);
    await consumeAgentToolApproval({
      ...call,
      threadId: "thread-2",
      callId: "call-2",
      toolRevision: "r2",
    });

    await expect(allowed("r1")).resolves.toBe(true);
    await expect(allowed("r2")).resolves.toBe(false);
  });

  it("does not cover a tool that dropped its revision since the clicked card", async () => {
    const clicked = await createAgentToolApproval({
      ...call,
      toolRevision: "r1",
    });
    await alwaysAllow(clicked);

    await expect(allowed()).resolves.toBe(false);
  });

  it("covers only a revision-less tool when no approval is named", async () => {
    await alwaysAllow();

    await expect(allowed()).resolves.toBe(true);
    await expect(allowed("r1")).resolves.toBe(false);
  });

  it("moves always-allow to the revision of a later click", async () => {
    await alwaysAllow(
      await createAgentToolApproval({ ...call, toolRevision: "r1" }),
    );
    await alwaysAllow(
      await createAgentToolApproval({
        ...call,
        callId: "call-2",
        toolRevision: "r2",
      }),
    );

    await expect(allowed("r2")).resolves.toBe(true);
    await expect(allowed("r1")).resolves.toBe(false);
  });

  it("refuses an approval that belongs to someone else or another tool", async () => {
    const otherOwner = await createAgentToolApproval({
      ...call,
      ownerEmail: "other@example.com",
      toolRevision: "r1",
    });
    const otherTool = await createAgentToolApproval({
      ...call,
      toolName: "other-tool",
      toolRevision: "r1",
    });

    await expect(alwaysAllow(otherOwner)).rejects.toThrow(
      AgentToolApprovalNotFoundError,
    );
    await expect(alwaysAllow(otherTool)).rejects.toThrow(
      AgentToolApprovalNotFoundError,
    );
    await expect(allowed("r1")).resolves.toBe(false);
  });

  it("disables a grant", async () => {
    await alwaysAllow(
      await createAgentToolApproval({ ...call, toolRevision: "r1" }),
    );
    await alwaysAllow(undefined, false);

    await expect(allowed("r1")).resolves.toBe(false);
    await expect(allowed()).resolves.toBe(false);
  });
});

describe("saved choices the Approvals list reads", () => {
  const choose = (
    binding: { ownerEmail?: string; orgId?: string | null; toolName: string },
    enabled: boolean,
    approvalId?: string,
  ) =>
    setAgentToolApprovalPolicy({
      binding: { ...scope, ...binding },
      enabled,
      ...(approvalId ? { approvalId } : {}),
    });
  const byTool = <T extends { toolName: string }>(rows: T[]) =>
    [...rows].sort((a, b) => a.toolName.localeCompare(b.toolName));

  it("lists one person's choices in one organization, on or off, with their revisions", async () => {
    await choose({ toolName: "send-email" }, true);
    await choose({ toolName: "delete-draft" }, false);
    await choose(
      { toolName: call.toolName },
      true,
      await createAgentToolApproval({ ...call, toolRevision: "r1" }),
    );
    await choose(
      { ownerEmail: "other@example.com", toolName: "archive-thread" },
      true,
    );
    await choose({ orgId: "org-2", toolName: "archive-thread" }, true);
    await choose({ orgId: null, toolName: "publish-page" }, true);

    expect(
      byTool(
        await listAgentToolApprovalPolicies({
          ownerEmail: " Owner@Example.com ",
          orgId: scope.orgId,
        }),
      ),
    ).toEqual([
      { toolName: "delete-draft", toolRevision: null, enabled: false },
      { toolName: call.toolName, toolRevision: "r1", enabled: true },
      { toolName: "legacy-tool", toolRevision: null, enabled: true },
      { toolName: "send-email", toolRevision: null, enabled: true },
    ]);
    expect(
      await listAgentToolApprovalPolicies({
        ownerEmail: scope.ownerEmail,
        orgId: null,
      }),
    ).toEqual([
      { toolName: "publish-page", toolRevision: null, enabled: true },
    ]);
  });

  it("refuses a read without an owner", async () => {
    await expect(
      listAgentToolApprovalPolicies({ ownerEmail: "  " }),
    ).rejects.toThrow("Approval policy owner is required.");
  });
});

describe("skill read approvals", () => {
  it.each([true, false])(
    "restores the original write requirement only for its pending ask (skill run: %s)",
    async (importedSkillRun) => {
      const approvalId = await createAgentToolApproval({
        ...call,
        importedSkillRun,
      });
      const onImportedSkillRun = vi.fn();
      const resume = {
        ...scope,
        approvalKeys: [call.approvalKey],
        approvalId,
        onImportedSkillRun,
      };
      expect(
        await resolveAgentToolApprovalTurnId({
          ...resume,
          requestedTurnId: "other",
        }),
      ).toBeNull();
      expect(onImportedSkillRun).not.toHaveBeenCalled();
      expect(await resolveAgentToolApprovalTurnId(resume)).toBe(scope.turnId);
      expect(onImportedSkillRun).toHaveBeenCalledTimes(
        importedSkillRun ? 1 : 0,
      );
      expect(
        await consumeAgentToolApproval({
          ...call,
          approvalId,
          approveSkillRead: true,
        }),
      ).toBe(true);
      expect(
        await isSkillReadApproved({ ...call, skillReadScope: "single-call" }),
      ).toBe(false);
    },
  );
  it("offers one-run approval on a requested read and keeps prompting for writes", async () => {
    const run = vi.fn(async () => ({ ok: true }));
    const action = (readOnly: boolean) =>
      defineAction({
        description: "Check a page.",
        schema: z.object({ page: z.string() }),
        needsApproval: readOnly,
        readOnly,
        run,
      }) as unknown as ActionEntry;
    const invoke = (page: string, readOnly: boolean, approved?: string) =>
      executeAgentToolCall({
        ...scope,
        actions: { "check-page": action(readOnly) },
        name: "check-page",
        input: { page },
        callId: "call-" + page,
        importedSkillRun: true,
        skillToolScopes: new Map([["check-page", "scope"]]),
        ...(approved
          ? {
              approvedToolCalls: [toolCallCacheKey("check-page", { page })],
              approvedToolCallAskId: approved,
            }
          : {}),
        onApprovalRequired: (binding) =>
          createAgentToolApproval({ ...scope, ...binding }),
        consumeApproval: (binding) =>
          consumeAgentToolApproval({
            ...scope,
            ...binding,
            approveSkillRead: true,
          }),
        isToolAlwaysAllowed: (binding) =>
          isSkillReadApproved({ ...scope, ...binding }),
      });
    expect((await invoke("one", true)).status).toBe("approval_required");
    const result = await pglite.query<{ id: string }>(
      "SELECT id FROM agent_tool_approvals WHERE tool_name = 'check-page'",
    );
    const approval = result.rows[0];
    if (!approval) throw new Error("Expected a pending read approval");
    expect((await invoke("one", true, approval.id)).status).toBe("completed");
    expect((await invoke("two", true)).status).toBe("completed");
    expect((await invoke("three", false)).status).toBe("approval_required");
    expect(run).toHaveBeenCalledTimes(2);
  });
  it.each([true, false])(
    "asks before an unlisted write even with a saved approval (normally asks: %s)",
    async (needsApproval) => {
      const run = vi.fn(async () => ({ ok: true }));
      const always = vi.fn(async () => true);
      const action = defineAction({
        description: "Make a change.",
        schema: z.object({}),
        readOnly: false,
        needsApproval,
        run,
      }) as unknown as ActionEntry;
      const result = await executeAgentToolCall({
        ...scope,
        actions: { "make-change": action },
        name: "make-change",
        input: {},
        callId: "write",
        importedSkillRun: true,
        skillToolScopes: new Map(),
        isToolAlwaysAllowed: always,
      });
      expect(result.status).toBe("approval_required");
      expect(always).not.toHaveBeenCalled();
      expect(run).not.toHaveBeenCalled();
    },
  );
  const read = {
    ...call,
    toolName: "read-page",
    approvalKey: "read-page:{}",
    argumentsHash: "args",
    skillReadScope: "scope",
    toolRevision: "first",
  };
  it("allows further reads only within the confirmed person, skill, tool and turn", async () => {
    const approvalId = await createAgentToolApproval(read);
    expect(await isSkillReadApproved(read)).toBe(false);
    expect(
      await consumeAgentToolApproval({
        ...read,
        approvalId,
        approveSkillRead: true,
      }),
    ).toBe(true);
    expect(
      await isSkillReadApproved({ ...read, argumentsHash: "different" }),
    ).toBe(true);
    for (const changed of [
      { ownerEmail: "other@example.com" },
      { orgId: null },
      { threadId: "other" },
      { turnId: "next" },
      { toolName: "other" },
      { toolRevision: "second" },
      { skillReadScope: "edited" },
    ]) {
      expect(await isSkillReadApproved({ ...read, ...changed })).toBe(false);
    }
    expect(await isAgentToolAlwaysAllowed(read)).toBe(false);
  });
  it("keeps ordinary approvals, changed offers and unrequested tools single use", async () => {
    for (const [offered, requested] of [
      ["scope", false],
      ["changed", true],
      [undefined, true],
    ] as const) {
      const approvalId = await createAgentToolApproval({
        ...read,
        skillReadScope: offered,
      });
      expect(
        await consumeAgentToolApproval({
          ...read,
          approvalId,
          approveSkillRead: requested,
        }),
      ).toBe(true);
      expect(await isSkillReadApproved(read)).toBe(false);
      expect(
        await consumeAgentToolApproval({
          ...read,
          approvalId,
          approveSkillRead: true,
        }),
      ).toBe(false);
    }
  });
});
