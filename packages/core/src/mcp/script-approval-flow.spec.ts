import { randomUUID } from "node:crypto";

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
import type { McpScriptReadNote } from "../action.js";
import type { ActionEntry } from "../agent/production-agent.js";
import type { DbExec } from "../db/client.js";
import type { McpActionCallOutcome } from "./execute-action-call.js";
import {
  pauseScriptRun,
  resumeScriptRun,
  type ScriptApprovalCaller,
  type ScriptApprovalReply,
  scriptApprovalsFor,
  scriptContextHash,
  scriptSourceHash,
} from "./script-approval-flow.js";
import {
  claimScriptApprovalBatch,
  createScriptContinuationStorage,
  ensureScriptApprovalTables,
  insertScriptApprovalBatch,
  listScriptRunApprovals,
  SCRIPT_APPROVAL_RESUME_LEASE_MS,
  SCRIPT_APPROVAL_TTL_MS,
  sweepScriptApprovals,
  type ScriptContinuationBinding,
} from "./script-approval-store.js";
import type { McpScriptApprovalRequestState } from "./script-approvals.js";
import { ensureScriptLedgerTables } from "./script-ledger.js";
import {
  buildMcpScriptCatalog,
  MCP_SCRIPT_LIMITS,
  type McpScriptCatalog,
  type McpScriptResume,
  type McpScriptRunPayload,
  runMcpScript,
} from "./script-tools.js";
import { createScriptWriteGate, recoverScriptWrites } from "./script-writes.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
let failing: RegExp | undefined;
let failingAfter = 0;

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => executor,
}));

vi.mock("../audit/store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../audit/store.js")>()),
  insertAuditEventOnce: vi.fn(async () => {}),
}));

vi.mock("../server/action-change-marker-write.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/action-change-marker-write.js")
  >()),
  writeActionChangeMarker: vi.fn(async () => {}),
}));

type Statement = string | { sql: string; args?: unknown[] };

function failIfAsked(input: Statement) {
  const sql = typeof input === "string" ? input : input.sql;
  if (!failing?.test(sql)) return;
  if (failingAfter > 0) {
    failingAfter -= 1;
    return;
  }
  throw new Error("connection reset");
}

const executor = {
  execute: async (input: Statement) => {
    failIfAsked(input);
    const result =
      typeof input === "string"
        ? await pglite.query(input)
        : await pglite.query(input.sql, input.args ?? []);
    return {
      rows: result.rows as Record<string, unknown>[],
      rowsAffected: result.affectedRows ?? 0,
    };
  },
  transaction: <T>(work: (tx: DbExec) => Promise<T>): Promise<T> =>
    pglite.transaction((tx) =>
      work({
        execute: async (input) => {
          failIfAsked(input as Statement);
          return tx.execute(input);
        },
      }),
    ),
};

beforeAll(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  await ensureScriptLedgerTables();
  await ensureScriptApprovalTables();
});

afterAll(async () => {
  await pglite.close();
});

const owners = new Map<string, string>();
const revisions = new Map<string, string>();
const receipts = new Set<string>();
const ran: Array<{ action: string; args: unknown }> = [];

beforeEach(async () => {
  failing = undefined;
  failingAfter = 0;
  owners.clear();
  revisions.clear();
  receipts.clear();
  ran.length = 0;
  for (const table of [
    "mcp_script_calls",
    "mcp_script_outbox",
    "mcp_script_continuations",
    "mcp_script_approval_batches",
    "mcp_script_approval_items",
  ]) {
    await pglite.exec(`DELETE FROM ${table}`);
  }
});

const setOwner = {
  tool: { description: "Sets a row's owner", parameters: undefined },
  schema: z.object({
    key: z.string(),
    owner: z.string(),
    note: z.string().default("set by script"),
  }),
  readOnly: false,
  needsApproval: true,
  mcpScript: "write",
  mcpScriptWrite: {
    rowBound: () => 1,
    receiptLocator: (args: { key: string; owner: string }) => ({
      scope: "rows",
      idempotencyKey: `${args.key}:${args.owner}`,
      payloadDigest: `digest-${args.key}-${args.owner}`,
    }),
    reconcile: async (locator: { idempotencyKey: string }) => ({
      status: receipts.has(locator.idempotencyKey) ? "committed" : "absent",
    }),
    fence: async (locator: { idempotencyKey: string }) =>
      receipts.has(locator.idempotencyKey)
        ? { status: "committed", receipt: locator.idempotencyKey }
        : { status: "fenced" },
    destructive: false,
  },
  mcpScriptApproval: {
    preview: (args: { key: string; owner: string }) => [
      {
        target: `Row ${args.key}`,
        field: "Owner",
        now: owners.get(args.key) ?? "nobody",
        after: args.owner,
      },
    ],
    freshness: {
      reads: {
        "get-row": (result: unknown): McpScriptReadNote[] => {
          const row = result as { key: string; revision: string | null };
          return [{ key: row.key, label: row.key, revision: row.revision }];
        },
      },
      recheck: async (notes: readonly McpScriptReadNote[]) =>
        notes.map((note) => ({
          key: note.key,
          revision: revisions.get(note.key) ?? "0",
        })),
      written: (args: { key: string }): McpScriptReadNote[] => [
        {
          key: args.key,
          label: args.key,
          revision: revisions.get(args.key) ?? null,
        },
      ],
    },
  },
  run: async () => ({}),
} as unknown as ActionEntry;

const getRow = {
  tool: { description: "Reads a row", parameters: undefined },
  readOnly: true,
  mcpScript: "read",
  run: async () => ({}),
} as unknown as ActionEntry;

const plainWrite = {
  tool: { description: "Saves a note", parameters: undefined },
  schema: z.object({ key: z.string(), rows: z.number().int().default(1) }),
  readOnly: false,
  mcpScript: "write",
  mcpScriptWrite: {
    rowBound: (args: { rows: number }) => args.rows,
    receiptLocator: (args: { key: string }) => ({
      scope: "notes",
      idempotencyKey: args.key,
      payloadDigest: `digest-${args.key}`,
    }),
    reconcile: async () => ({ status: "absent" }),
    fence: async () => ({ status: "fenced" }),
    destructive: false,
  },
  run: async () => ({}),
} as unknown as ActionEntry;

const ACTIONS = {
  "set-owner": setOwner,
  "get-row": getRow,
  "save-note": plainWrite,
};

function bump(key: string) {
  const next = String(Number(revisions.get(key) ?? "0") + 1);
  revisions.set(key, next);
}

let callAction = async (
  action: string,
  args: unknown,
): Promise<McpActionCallOutcome> => {
  ran.push({ action, args });
  const input = args as { key: string; owner?: string; big?: boolean };
  if (action === "get-row") {
    return {
      status: "completed",
      value: {
        key: input.key,
        owner: owners.get(input.key),
        revision: revisions.get(input.key) ?? "0",
      },
      reportedError: false,
      effect: "none",
    };
  }
  if (action === "set-owner") {
    owners.set(input.key, String(input.owner));
    receipts.add(`${input.key}:${input.owner}`);
    bump(input.key);
  }
  return {
    status: "completed",
    value: { ok: true },
    reportedError: false,
    effect: "committed",
  };
};
const defaultCallAction = callAction;
beforeEach(() => {
  callAction = defaultCallAction;
});

function bindingFor(
  runId: string,
  fields: Partial<ScriptContinuationBinding> = {},
): ScriptContinuationBinding {
  return {
    appId: "app-a",
    runId,
    ownerEmail: "ada@example.com",
    orgId: "org-1",
    oauthClientId: "client-1",
    ...fields,
  };
}

function callerFor(binding: ScriptContinuationBinding): ScriptApprovalCaller {
  return {
    binding,
    verifiedUser: true,
    actionContext: (action) => ({
      userEmail: binding.ownerEmail ?? undefined,
      orgId: binding.orgId,
      caller: "mcp",
      actionName: action,
    }),
    asCaller: (work) => work(),
  };
}

function gate(
  binding: ScriptContinuationBinding,
  restore?: unknown,
  rowBudget = 200,
) {
  return createScriptWriteGate({
    owner: {
      appId: binding.appId,
      runId: binding.runId,
      ownerEmail: binding.ownerEmail,
      orgId: binding.orgId,
    },
    rowBudget,
    recoveryMs: 2 * 60_000,
    writesEnabled: () => true,
    ...(restore === undefined ? {} : { restore }),
  });
}

interface Session {
  code: string;
  binding: ScriptContinuationBinding;
  catalog: McpScriptCatalog;
  rowBudget: number;
}

function run(session: Session, resume?: McpScriptResume, restore?: unknown) {
  return runMcpScript({
    code: session.code,
    catalog: session.catalog,
    known: ACTIONS,
    runId: session.binding.runId,
    writes: gate(session.binding, restore, session.rowBudget),
    approvals: scriptApprovalsFor(
      callerFor(session.binding),
      session.code,
      resume,
    ),
    callAction: (action, args) => callAction(action, args),
    recordDenial: async () => {},
  });
}

async function start(
  code: string,
  options: { rowBudget?: number; canShowForm?: boolean } = {},
) {
  const session: Session = {
    code,
    binding: bindingFor(randomUUID()),
    catalog: buildMcpScriptCatalog(ACTIONS, { writes: true, approvals: true }),
    rowBudget: options.rowBudget ?? 200,
  };
  const payload = await run(session);
  const paused = await pauseScriptRun({
    payload,
    binding: session.binding,
    canShowForm: options.canShowForm ?? true,
  });
  return { session, payload, paused };
}

function approveAll(
  count: number,
  deny: readonly number[] = [],
): ScriptApprovalReply {
  return {
    kind: "elicit",
    action: "accept",
    content: Object.fromEntries(
      Array.from({ length: count }, (_, index) => [
        `change_${String(index + 1).padStart(2, "0")}`,
        deny.includes(index) ? "deny" : "approve",
      ]),
    ),
  };
}

function answer(
  session: Session,
  requestState: McpScriptApprovalRequestState,
  reply: ScriptApprovalReply,
  options: {
    binding?: ScriptContinuationBinding;
    catalog?: McpScriptCatalog;
    reauthorize?: () => string | undefined;
    now?: number;
    run?: (
      resume: McpScriptResume,
      restore: unknown,
    ) => Promise<McpScriptRunPayload>;
  } = {},
) {
  const binding = options.binding ?? session.binding;
  const catalog = options.catalog ?? session.catalog;
  return resumeScriptRun({
    requestState,
    reply,
    caller: callerFor(binding),
    code: session.code,
    reauthorize: (items) =>
      options.reauthorize?.() ??
      (items.some(
        (item) => catalog.byFunction.get(item.functionName) !== item.action,
      )
        ? "You can no longer call this action from a script."
        : undefined),
    entryFor: (action) => catalog.actions[action],
    run:
      options.run ??
      ((resume, restore) =>
        run({ ...session, binding, catalog }, resume, restore)),
    ...(options.now === undefined ? {} : { now: options.now }),
  });
}

function asked(paused: Awaited<ReturnType<typeof pauseScriptRun>>) {
  if (paused.kind !== "ask") {
    throw new Error(
      `expected a prompt, got ${JSON.stringify(paused.payload.error)}`,
    );
  }
  return paused;
}

async function items(runId: string) {
  const { rows } = await pglite.query(
    "SELECT interruption_id, seq, round, state, state_reason FROM mcp_script_approval_items WHERE run_id = $1 ORDER BY round, position",
    [runId],
  );
  return rows as Array<Record<string, unknown>>;
}

async function ledger(runId: string) {
  const { rows } = await pglite.query(
    "SELECT seq, kind, effect_status FROM mcp_script_calls WHERE run_id = $1 ORDER BY seq",
    [runId],
  );
  return rows as Array<Record<string, unknown>>;
}

async function batches(runId: string) {
  const { rows } = await pglite.query(
    "SELECT batch_id, round, state, state_reason FROM mcp_script_approval_batches WHERE run_id = $1 ORDER BY round",
    [runId],
  );
  return rows as Array<Record<string, unknown>>;
}

const writesOf = (action = "set-owner") =>
  ran.filter((call) => call.action === action);

const THIRTY = `return await Promise.all(Array.from({ length: 30 }, (_, i) => api.setOwner({ key: "k" + i, owner: "Grace" }).then(() => "ok", (e) => e.code)));`;

const TWENTY = `const keys = Array.from({ length: 20 }, (_, i) => "r" + i);
return await Promise.all(keys.map((key) => api.setOwner({ key, owner: "Grace" }).then(() => "ok", (e) => e.code)));`;

describe("pausing", () => {
  it("pauses calls started together into one batch, before any runs or enters the ledger", async () => {
    const { session, payload, paused } = await start(TWENTY);
    const prompt = asked(paused);
    expect(payload.paused?.calls).toHaveLength(20);
    expect(
      Object.keys(prompt.requestedSchema.properties as object),
    ).toHaveLength(20);
    expect(writesOf()).toEqual([]);
    expect(await ledger(session.binding.runId)).toEqual([]);
    expect(
      (await items(session.binding.runId)).map((row) => row.state),
    ).toEqual(Array.from({ length: 20 }, () => "waiting"));
    expect(prompt.requestState).toMatchObject({
      round: 1,
      runId: session.binding.runId,
    });
  });

  it("asks once per change when a loop awaits each call", async () => {
    const { paused, payload } = await start(
      `for (const key of ["a", "b"]) await api.setOwner({ key, owner: "Grace" }); return 1;`,
    );
    expect(asked(paused).requestedSchema.required).toEqual(["change_01"]);
    expect(payload.paused?.calls).toHaveLength(1);
  });

  it("forms one batch of 25 and refuses a 26th before it pauses", async () => {
    let release: () => void = () => {};
    const slow = new Promise<void>((resolve) => {
      release = resolve;
    });
    callAction = async (action, args) => {
      if ((args as { key?: string }).key === "slow") await slow;
      return defaultCallAction(action, args);
    };
    const session: Session = {
      code: `const writes = [];
        const set = (i) => writes.push(api.setOwner({ key: "k" + i, owner: "Grace" }).then(() => "ok", (e) => e.code));
        for (let i = 0; i < 23; i++) set(i);
        const slow = api.getRow({ key: "slow" });
        await api.getRow({ key: "fast" });
        for (let i = 23; i < 26; i++) set(i);
        await slow;
        return await Promise.all(writes);`,
      binding: bindingFor(randomUUID()),
      catalog: buildMcpScriptCatalog(ACTIONS, {
        writes: true,
        approvals: true,
      }),
      rowBudget: 200,
    };
    const approvals = scriptApprovalsFor(
      callerFor(session.binding),
      session.code,
    );
    let decided = 0;
    const payload = await runMcpScript({
      code: session.code,
      catalog: session.catalog,
      known: ACTIONS,
      runId: session.binding.runId,
      writes: gate(session.binding),
      approvals: {
        ...approvals,
        decide: async (...decision) => {
          const asks = await approvals.decide(...decision);
          decided += 1;
          if (decided === 26) release();
          return asks;
        },
      },
      callAction: (action, args) => callAction(action, args),
      recordDenial: async () => {},
    });
    const paused = asked(
      await pauseScriptRun({
        payload,
        binding: session.binding,
        canShowForm: true,
      }),
    );
    expect(payload.paused?.calls).toHaveLength(25);
    expect(paused.requestedSchema.required as string[]).toHaveLength(25);
    const refused = payload.calls.filter(
      (call) => call.code === "approval_batch_full",
    );
    expect(refused).toEqual([
      expect.objectContaining({ function: "setOwner", status: "refused" }),
    ]);
    expect(writesOf()).toEqual([]);
    expect(await items(session.binding.runId)).toHaveLength(25);
  });

  it("pauses 25 and refuses the other 5 before they pause when 30 start at once, running none", async () => {
    expect(MCP_SCRIPT_LIMITS.approvalInFlightCalls).toBeGreaterThanOrEqual(
      MCP_SCRIPT_LIMITS.calls,
    );
    const { session, payload, paused } = await start(THIRTY);
    const prompt = asked(paused);
    expect(payload.paused?.calls).toHaveLength(25);
    expect(prompt.requestedSchema.required as string[]).toHaveLength(25);
    expect(
      payload.calls.filter((call) => call.status === "waiting"),
    ).toHaveLength(25);
    expect(
      payload.calls.filter((call) => call.code === "approval_batch_full"),
    ).toEqual(
      Array.from({ length: 5 }, () =>
        expect.objectContaining({ function: "setOwner", status: "refused" }),
      ),
    );
    expect(writesOf()).toEqual([]);
    expect(await ledger(session.binding.runId)).toEqual([]);
    expect(await items(session.binding.runId)).toHaveLength(25);
    const result = await answer(session, prompt.requestState, approveAll(25));
    expect(
      (result.result as string[]).filter((code) => code === "ok"),
    ).toHaveLength(25);
    expect(
      (result.result as string[]).filter(
        (code) => code === "approval_batch_full",
      ),
    ).toHaveLength(5);
    expect(writesOf()).toHaveLength(25);
  });

  it("holds a paused place from before its preview, so previews that finish late never overshoot 25", async () => {
    const session: Session = {
      code: THIRTY,
      binding: bindingFor(randomUUID()),
      catalog: buildMcpScriptCatalog(ACTIONS, {
        writes: true,
        approvals: true,
      }),
      rowBudget: 200,
    };
    const approvals = scriptApprovalsFor(
      callerFor(session.binding),
      session.code,
    );
    let open: () => void = () => {};
    const opened = new Promise<void>((resolve) => {
      open = resolve;
    });
    let decided = 0;
    let previewed = 0;
    const payload = await runMcpScript({
      code: session.code,
      catalog: session.catalog,
      known: ACTIONS,
      runId: session.binding.runId,
      writes: gate(session.binding),
      approvals: {
        ...approvals,
        decide: async (...decision) => {
          const asks = await approvals.decide(...decision);
          decided += 1;
          if (decided === 30) open();
          return asks;
        },
        preview: async (...request) => {
          previewed += 1;
          await opened;
          return approvals.preview(...request);
        },
      },
      callAction: (action, args) => callAction(action, args),
      recordDenial: async () => {},
    });
    expect(decided).toBe(30);
    expect(previewed).toBe(25);
    expect(payload.paused?.calls).toHaveLength(25);
    expect(
      payload.calls.filter((call) => call.code === "approval_batch_full"),
    ).toHaveLength(5);
    expect(writesOf()).toEqual([]);
  });

  it("gives a paused place back when the call's preview fails", async () => {
    const code = `const first = await api.setOwner({ key: "bad", owner: "Grace" }).then(() => "ok", (e) => e.code);
      const rest = await Promise.all(Array.from({ length: 25 }, (_, i) => api.setOwner({ key: "k" + i, owner: "Grace" }).then(() => "ok", (e) => e.code)));
      return [first, ...rest];`;
    const session: Session = {
      code,
      binding: bindingFor(randomUUID()),
      catalog: buildMcpScriptCatalog(ACTIONS, {
        writes: true,
        approvals: true,
      }),
      rowBudget: 200,
    };
    const approvals = scriptApprovalsFor(callerFor(session.binding), code);
    const payload = await runMcpScript({
      code,
      catalog: session.catalog,
      known: ACTIONS,
      runId: session.binding.runId,
      writes: gate(session.binding),
      approvals: {
        ...approvals,
        preview: async (action, entry, args) => {
          if ((args as { key: string }).key === "bad") {
            throw new Error("no such row");
          }
          return approvals.preview(action, entry, args);
        },
      },
      callAction: (action, args) => callAction(action, args),
      recordDenial: async () => {},
    });
    expect(payload.calls[0]).toMatchObject({
      status: "failed",
      code: "approval_preview",
    });
    expect(payload.paused?.calls).toHaveLength(25);
    expect(
      payload.calls.filter((call) => call.code === "approval_batch_full"),
    ).toEqual([]);
  });

  it("refuses to store a batch of more than 25 paused calls, and stores none of it", async () => {
    const binding = bindingFor(randomUUID());
    await expect(
      insertScriptApprovalBatch({
        batchId: randomUUID(),
        binding,
        logicalRunId: "logical-1",
        round: 1,
        continuationKey: "never-stored",
        contextHash: scriptContextHash(binding),
        reads: [],
        runState: {},
        items: Array.from({ length: 26 }, (_, seq) => ({
          interruptionId: `interrupt-${seq + 1}`,
          seq,
          functionName: "setOwner",
          action: "set-owner",
          args: { key: `k${seq}`, owner: "Grace" },
          argumentsHash: `hash-${seq}`,
          preview: [
            {
              target: `Row ${seq}`,
              field: "Owner",
              now: "Ada",
              after: "Grace",
            },
          ],
          inlineOnly: false,
        })),
        expiresAt: Date.now() + SCRIPT_APPROVAL_TTL_MS,
      }),
    ).rejects.toThrow(RangeError);
    expect(await items(binding.runId)).toEqual([]);
    expect(await batches(binding.runId)).toEqual([]);
  });

  it("runs a call whose rule does not ask as an ordinary write, without pausing", async () => {
    const session: Session = {
      code: `return await api.setOwner({ key: "a", owner: "Grace" });`,
      binding: bindingFor(randomUUID()),
      catalog: buildMcpScriptCatalog(
        {
          "set-owner": {
            ...setOwner,
            needsApproval: () => false,
          } as ActionEntry,
        },
        { writes: true, approvals: true },
      ),
      rowBudget: 200,
    };
    const payload = await run(session);
    expect(payload.ok).toBe(true);
    expect(payload.paused).toBeUndefined();
    expect(writesOf()).toHaveLength(1);
  });
});

describe("answering", () => {
  it("runs exactly the approved changes, once each, with the arguments their previews showed", async () => {
    const { session, paused, payload } = await start(TWENTY);
    const prompt = asked(paused);
    const shown = payload.paused?.calls.map((call) => call.payload) ?? [];
    const result = await answer(
      session,
      prompt.requestState,
      approveAll(20, [0, 5, 10, 15, 19]),
    );
    expect(result.ok).toBe(true);
    expect(result.result).toEqual(
      Array.from({ length: 20 }, (_, i) =>
        [0, 5, 10, 15, 19].includes(i) ? "approval_denied" : "ok",
      ),
    );
    const writes = writesOf();
    expect(writes).toHaveLength(15);
    for (const write of writes) {
      const preview = shown.find(
        (call) =>
          (call.args as { key: string }).key ===
          (write.args as { key: string }).key,
      );
      expect(write.args).toEqual(preview?.args);
      expect(write.args).toEqual({
        key: (write.args as { key: string }).key,
        owner: "Grace",
        note: "set by script",
      });
    }
    expect(result.changes?.committed).toHaveLength(15);
    expect(result.changes?.notApplied).toHaveLength(5);
    const states = (await items(session.binding.runId)).map((row) => row.state);
    expect(states.filter((state) => state === "committed")).toHaveLength(15);
    expect(states.filter((state) => state === "denied")).toHaveLength(5);
    expect(
      (await ledger(session.binding.runId)).every(
        (row) => row.effect_status === "committed",
      ),
    ).toBe(true);
  });

  it("counts decline and cancel as none, tells the script, and runs nothing", async () => {
    for (const action of ["decline", "cancel"] as const) {
      ran.length = 0;
      const { session, paused } = await start(TWENTY);
      const result = await answer(session, asked(paused).requestState, {
        kind: "elicit",
        action,
      });
      expect(result.result).toEqual(
        Array.from({ length: 20 }, () => "approval_cancelled"),
      );
      expect(writesOf()).toEqual([]);
      expect(
        (await items(session.binding.runId)).every(
          (row) => row.state === "cancelled",
        ),
      ).toBe(true);
    }
  });

  it("fails the whole answer when a change is missing, and runs nothing", async () => {
    const { session, paused } = await start(TWENTY);
    const reply = approveAll(20);
    if (reply.kind === "elicit") delete reply.content?.change_07;
    const result = await answer(session, asked(paused).requestState, reply);
    expect(result.error?.code).toBe("approval_invalid");
    expect(writesOf()).toEqual([]);
    expect(
      (await items(session.binding.runId)).every(
        (row) => row.state === "cancelled",
      ),
    ).toBe(true);
  });

  it("asks nothing and runs nothing when a change is too long for the prompt", async () => {
    const { session, paused } = await start(
      `return await Promise.all([api.setOwner({ key: "a", owner: "Grace" }), api.setOwner({ key: "b", owner: "${"G".repeat(70)}" })]);`,
    );
    expect(paused.kind).toBe("done");
    if (paused.kind !== "done") return;
    expect(paused.payload.error?.code).toBe("approval_not_asked");
    expect(paused.payload.error?.message).toContain("Change 2 (api.setOwner)");
    expect(writesOf()).toEqual([]);
    expect(
      (await items(session.binding.runId)).every(
        (row) => row.state === "cancelled",
      ),
    ).toBe(true);
  });

  it("asks nothing and runs nothing when the client cannot show a form", async () => {
    const { paused } = await start(TWENTY, { canShowForm: false });
    expect(paused.kind === "done" && paused.payload.error?.code).toBe(
      "approval_not_asked",
    );
    expect(writesOf()).toEqual([]);
  });
});

describe("resuming securely", () => {
  it("refuses another user, org or OAuth client, and leaves the approval for its owner", async () => {
    const { session, paused } = await start(TWENTY);
    const prompt = asked(paused);
    for (const other of [
      { ownerEmail: "eve@example.com" },
      { orgId: "org-2" },
      { oauthClientId: "client-2" },
    ]) {
      const result = await answer(
        session,
        prompt.requestState,
        approveAll(20),
        {
          binding: bindingFor(session.binding.runId, other),
        },
      );
      expect(result.error?.code).toBe("approval_invalid");
    }
    expect(writesOf()).toEqual([]);
    const result = await answer(session, prompt.requestState, approveAll(20));
    expect(result.ok).toBe(true);
    expect(writesOf()).toHaveLength(20);
  });

  it("refuses a continuation stored for one caller when another tries to claim it", async () => {
    const { session, payload } = await start(TWENTY);
    const key = payload.paused?.continuationKey ?? "";
    const theirs = createScriptContinuationStorage({
      binding: bindingFor(session.binding.runId, {
        ownerEmail: "eve@example.com",
      }),
      contextHash: scriptContextHash(session.binding),
      sourceHash: scriptSourceHash(session.code),
    });
    expect(await theirs.acquire(key, "claim-1")).toBeUndefined();
  });

  it("refuses an altered, expired or reused approval id", async () => {
    const { session, paused } = await start(TWENTY);
    const prompt = asked(paused);
    const altered = await answer(
      session,
      { ...prompt.requestState, batchId: randomUUID() },
      approveAll(20),
    );
    expect(altered.error?.code).toBe("approval_invalid");
    const expired = await answer(session, prompt.requestState, approveAll(20), {
      now: Date.now() + SCRIPT_APPROVAL_TTL_MS + 1,
    });
    expect(expired.error?.code).toBe("approval_expired");
    expect(writesOf()).toEqual([]);
    expect(
      (await items(session.binding.runId)).every(
        (row) => row.state === "expired",
      ),
    ).toBe(true);
    const reused = await answer(session, prompt.requestState, approveAll(20));
    expect(reused.error?.code).toBe("approval_invalid");
    expect(writesOf()).toEqual([]);
  });

  it("lets one of two answers sent at once resume, and writes nothing twice", async () => {
    const { session, paused } = await start(TWENTY);
    const prompt = asked(paused);
    const [first, second] = await Promise.all([
      answer(session, prompt.requestState, approveAll(20)),
      answer(session, prompt.requestState, approveAll(20)),
    ]);
    expect([first.ok, second.ok].sort()).toEqual([false, true]);
    expect([first, second].find((result) => !result.ok)?.error?.code).toBe(
      "approval_invalid",
    );
    expect(writesOf()).toHaveLength(20);
    expect(
      new Set(writesOf().map((write) => JSON.stringify(write.args))).size,
    ).toBe(20);
  });

  it("refuses a resume from a narrower connection that can no longer call the action", async () => {
    const { session, paused } = await start(TWENTY);
    const result = await answer(
      session,
      asked(paused).requestState,
      approveAll(20),
      {
        catalog: buildMcpScriptCatalog(
          { "get-row": getRow },
          { writes: true, approvals: true },
        ),
      },
    );
    expect(result.error?.code).toBe("approval_revoked");
    expect(writesOf()).toEqual([]);
  });

  it("runs nothing waiting when script writes went off or the org left the list", async () => {
    for (const reason of [
      "Script writes were turned off.",
      "This organization can no longer use scripts.",
    ]) {
      ran.length = 0;
      const { session, paused } = await start(
        `await api.saveNote({ key: "before" }); return await Promise.all([api.setOwner({ key: "a", owner: "Grace" })]);`,
      );
      const result = await answer(
        session,
        asked(paused).requestState,
        approveAll(1),
        {
          reauthorize: () => reason,
        },
      );
      expect(result.error).toEqual({
        code: "approval_revoked",
        message: reason,
      });
      expect(writesOf()).toEqual([]);
      expect(writesOf("save-note")).toHaveLength(1);
      expect(result.calls[0]).toMatchObject({
        function: "saveNote",
        status: "completed",
        change: "committed",
      });
      expect(result.changes?.committed).toEqual([0]);
      expect(result.changes?.notApplied).toEqual([1]);
    }
  });

  it("does not run an approved change whose permission was taken away mid-run", async () => {
    const { session, paused } = await start(TWENTY);
    callAction = async (action, args) => {
      if (action !== "set-owner") return defaultCallAction(action, args);
      return {
        status: "failed",
        stage: "authorization",
        message: "You no longer have access to this row.",
        errorCode: "forbidden",
        effect: "none",
      };
    };
    const result = await answer(
      session,
      asked(paused).requestState,
      approveAll(20),
    );
    expect(result.result).toEqual(
      Array.from({ length: 20 }, () => "forbidden"),
    );
    expect(owners.size).toBe(0);
    expect(
      (await items(session.binding.runId)).every(
        (row) => row.state === "not-applied",
      ),
    ).toBe(true);
  });
});

describe("storage failures", () => {
  it("asks nothing and keeps nothing waiting when the batch cannot be stored", async () => {
    failing = /INSERT INTO mcp_script_approval_batches/;
    const { session, paused, payload } = await start(TWENTY);
    failing = undefined;
    expect(paused.kind === "done" && paused.payload.error?.code).toBe(
      "approval_not_asked",
    );
    expect(writesOf()).toEqual([]);
    const storage = createScriptContinuationStorage({
      binding: session.binding,
      contextHash: scriptContextHash(session.binding),
      sourceHash: scriptSourceHash(session.code),
    });
    expect(
      await storage.acquire(payload.paused?.continuationKey ?? "", "c"),
    ).toBeUndefined();
  });

  it("stores none of a batch when its second item cannot be written, and asks nothing", async () => {
    failing = /INSERT INTO mcp_script_approval_items/;
    failingAfter = 1;
    const { session, paused, payload } = await start(TWENTY);
    failing = undefined;
    expect(paused.kind === "done" && paused.payload.error?.code).toBe(
      "approval_not_asked",
    );
    expect(paused.kind === "done" && paused.payload.changes).toEqual({
      committed: [],
      notApplied: Array.from({ length: 20 }, (_, seq) => seq),
      waiting: [],
      unknown: [],
    });
    expect(await batches(session.binding.runId)).toEqual([]);
    expect(await items(session.binding.runId)).toEqual([]);
    const storage = createScriptContinuationStorage({
      binding: session.binding,
      contextHash: scriptContextHash(session.binding),
      sourceHash: scriptSourceHash(session.code),
    });
    expect(
      await storage.acquire(payload.paused?.continuationKey ?? "", "c"),
    ).toBeUndefined();
    expect(writesOf()).toEqual([]);
  });

  it("runs none of the waiting changes when the continuation cannot be read at the resume, and lists them as the closed batch does", async () => {
    const { session, paused } = await start(
      `await api.saveNote({ key: "before" });
       return await Promise.all(Array.from({ length: 20 }, (_, i) => api.setOwner({ key: "r" + i, owner: "Grace" })));`,
    );
    failing = /SET claim_id = \?, claimed_until/;
    const result = await answer(
      session,
      asked(paused).requestState,
      approveAll(20),
    );
    failing = undefined;
    expect(result.error?.code).toBe("script_not_resumed");
    expect(writesOf()).toEqual([]);
    expect(
      (await items(session.binding.runId)).every(
        (row) => row.state === "not-applied",
      ),
    ).toBe(true);
    expect(result.calls[0]).toMatchObject({
      function: "saveNote",
      status: "completed",
      change: "committed",
    });
    expect(result.calls.slice(1)).toEqual(
      Array.from({ length: 20 }, () =>
        expect.objectContaining({
          function: "setOwner",
          status: "refused",
          code: "script_not_resumed",
          change: "not-applied",
        }),
      ),
    );
    expect(result.changes).toEqual({
      committed: [0],
      notApplied: Array.from({ length: 20 }, (_, i) => i + 1),
      waiting: [],
      unknown: [],
    });
  });

  it("moves a change to running only with its ledger row, so a stop between them leaves it approved, then closed", async () => {
    const { session, paused, payload } = await start(
      `return await Promise.all([api.setOwner({ key: "a", owner: "Grace" })]);`,
    );
    const call = payload.paused?.calls[0];
    if (call === undefined) throw new Error("expected a paused call");
    const itemState = async () =>
      (await items(session.binding.runId))[0]?.state;
    let late: (() => Promise<{ status: string; code?: string }>) | undefined;
    const resumed = answer(session, asked(paused).requestState, approveAll(1), {
      run: async (resume) => {
        const writes = gate(session.binding);
        const begin = () =>
          writes.begin(
            {
              seq: call.payload.seq,
              functionName: call.payload.functionName,
              action: call.payload.action,
              entry: setOwner,
              args: call.payload.args,
            },
            {
              argumentsHash: call.payload.argumentsHash,
              claim: (exec) => resume.start(call.interruptionId, exec),
            },
          );
        failing = /INSERT INTO mcp_script_calls/;
        expect(await begin()).toMatchObject({
          status: "refused",
          code: "ledger_unavailable",
        });
        failing = undefined;
        expect(await itemState()).toBe("approved");
        expect(await ledger(session.binding.runId)).toEqual([]);
        late = begin;
        throw new Error("the process stopped");
      },
    });
    await expect(resumed).rejects.toThrow("the process stopped");
    expect(await itemState()).toBe("not-applied");
    expect(await late?.()).toMatchObject({
      status: "refused",
      code: "approval_spent",
    });
    expect(await ledger(session.binding.runId)).toEqual([]);
    expect(writesOf()).toEqual([]);
  });

  it("lists an approved change as unknown, not as not applied, when the script stops before it starts and its batch cannot be closed", async () => {
    const { session, paused, payload } = await start(
      `return await Promise.all([api.setOwner({ key: "a", owner: "Grace" })]);`,
    );
    const call = payload.paused?.calls[0];
    if (call === undefined) throw new Error("expected a paused call");
    let late: (() => Promise<{ status: string }>) | undefined;
    const result = await answer(
      session,
      asked(paused).requestState,
      approveAll(1),
      {
        run: async (resume) => {
          const writes = gate(session.binding);
          late = () =>
            writes.begin(
              {
                seq: call.payload.seq,
                functionName: call.payload.functionName,
                action: call.payload.action,
                entry: setOwner,
                args: call.payload.args,
              },
              {
                argumentsHash: call.payload.argumentsHash,
                claim: (exec) => resume.start(call.interruptionId, exec),
              },
            );
          failing = /UPDATE mcp_script_approval_items/;
          return {
            ok: false,
            runId: session.binding.runId,
            error: {
              code: "script_timeout",
              message: "The script ran past its time limit.",
            },
            calls: [
              {
                function: "setOwner",
                status: "unfinished",
                ms: 0,
                seq: call.payload.seq,
              },
            ],
          };
        },
      },
    );
    failing = undefined;
    expect((await items(session.binding.runId))[0]?.state).toBe("approved");
    expect(result.calls[0]).toMatchObject({
      function: "setOwner",
      status: "unfinished",
      change: "unknown",
    });
    expect(result.changes).toMatchObject({
      notApplied: [],
      unknown: [call.payload.seq],
    });
    expect(await late?.()).toMatchObject({ status: "go" });
    expect(await ledger(session.binding.runId)).toHaveLength(1);
  });

  it("closes a resume that stopped after claiming its continuation, with what committed and what is unknown", async () => {
    const { session, paused, payload } = await start(
      `return await Promise.all(["a", "b", "c"].map((key) => api.setOwner({ key, owner: "Grace" })));`,
    );
    const prompt = asked(paused);
    const calls = payload.paused?.calls ?? [];
    let stopped: () => void = () => {};
    const resumed = answer(session, prompt.requestState, approveAll(3), {
      run: async (resume) => {
        const storage = createScriptContinuationStorage({
          binding: session.binding,
          contextHash: scriptContextHash(session.binding),
          sourceHash: scriptSourceHash(session.code),
        });
        expect(
          await storage.acquire(resume.continuationKey, "claim"),
        ).toBeDefined();
        await storage.consume(resume.continuationKey, "claim");
        const writes = gate(session.binding);
        for (const [index, call] of calls.slice(0, 2).entries()) {
          const begun = await writes.begin(
            {
              seq: call.payload.seq,
              functionName: call.payload.functionName,
              action: call.payload.action,
              entry: setOwner,
              args: call.payload.args,
            },
            {
              argumentsHash: call.payload.argumentsHash,
              claim: (exec) => resume.start(call.interruptionId, exec),
            },
          );
          expect(begun.status).toBe("go");
          if (index === 0) receipts.add("a:Grace");
        }
        await new Promise<void>((resolve) => {
          stopped = resolve;
        });
        throw new Error("the process stopped");
      },
    });
    await vi.waitFor(async () => {
      expect((await ledger(session.binding.runId)).length).toBe(2);
    });
    const again = await answer(session, prompt.requestState, approveAll(3));
    expect(again.error?.code).toBe("approval_invalid");
    const later = Date.now() + SCRIPT_APPROVAL_RESUME_LEASE_MS + 1;
    await sweepScriptApprovals("app-a", later);
    const record = async () =>
      (
        await listScriptRunApprovals("app-a", session.binding.runId, {
          email: "ada@example.com",
          orgId: "org-1",
          isOrgAdmin: false,
        })
      ).map((item) => item.change);
    expect(await record()).toEqual(["unknown", "unknown", "not-applied"]);
    await recoverScriptWrites({
      appId: "app-a",
      actions: ACTIONS,
      now: Date.now() + 3 * 60_000,
    });
    await sweepScriptApprovals("app-a", later);
    expect(await record()).toEqual(["committed", "not-applied", "not-applied"]);
    stopped();
    await expect(resumed).rejects.toThrow("the process stopped");
  });
});

describe("the sweep", () => {
  it("records expired approvals and discards their continuations with no client", async () => {
    const { session, payload } = await start(TWENTY);
    const result = await sweepScriptApprovals(
      "app-a",
      Date.now() + SCRIPT_APPROVAL_TTL_MS + 1,
    );
    expect(result.expired).toBe(1);
    expect(
      (await items(session.binding.runId)).every(
        (row) => row.state === "expired",
      ),
    ).toBe(true);
    const { rows } = await pglite.query(
      "SELECT state_json, consumed_at FROM mcp_script_continuations WHERE continuation_key = $1",
      [payload.paused?.continuationKey],
    );
    expect(rows[0]).toMatchObject({ state_json: null });
  });

  it("waits past the ledger's recovery window without fencing or writing twice", async () => {
    const { session, paused } = await start(TWENTY);
    await recoverScriptWrites({
      appId: "app-a",
      actions: ACTIONS,
      now: Date.now() + 9 * 60_000,
    });
    expect(await ledger(session.binding.runId)).toEqual([]);
    const result = await answer(
      session,
      asked(paused).requestState,
      approveAll(20),
    );
    expect(result.ok).toBe(true);
    expect(writesOf()).toHaveLength(20);
    expect(
      (await ledger(session.binding.runId)).every(
        (row) => row.effect_status === "committed",
      ),
    ).toBe(true);
  });
});

describe("budgets and rounds across resumes", () => {
  it("keeps the result bytes a resume would otherwise reset", async () => {
    const big = MCP_SCRIPT_LIMITS.callResultBytes - 1024;
    callAction = async (action, args) =>
      action === "get-row"
        ? {
            status: "completed",
            value: {
              key: (args as { key: string }).key,
              revision: "0",
              blob: "x".repeat(big),
            },
            reportedError: false,
            effect: "none",
          }
        : defaultCallAction(action, args);
    const { session, paused } = await start(
      `await api.getRow({ key: "a" });
       await api.getRow({ key: "b" });
       await Promise.all([api.setOwner({ key: "a", owner: "Grace" })]);
       return await api.getRow({ key: "c" }).then(() => "ok", (e) => e.code);`,
    );
    const result = await answer(
      session,
      asked(paused).requestState,
      approveAll(1),
    );
    expect(Math.floor(MCP_SCRIPT_LIMITS.readBytes / big)).toBe(2);
    expect(result.result).toBe("read_limit");
    expect(writesOf()).toHaveLength(1);
  });

  it("keeps the call and row budgets a resume would otherwise reset", async () => {
    const calls = MCP_SCRIPT_LIMITS.calls;
    const { session, paused } = await start(
      `for (let i = 0; i < ${calls - 3}; i++) await api.getRow({ key: "k" });
       await api.saveNote({ key: "big", rows: 6 });
       await Promise.all([api.setOwner({ key: "a", owner: "Grace" })]).catch(() => null);
       const after = [];
       for (let i = 0; i < 3; i++) after.push(await api.getRow({ key: "k" }).then(() => "ok", (e) => e.code));
       return after;`,
      { rowBudget: 6 },
    );
    const prompt = asked(paused);
    const result = await answer(session, prompt.requestState, approveAll(1));
    expect(writesOf()).toEqual([]);
    const refusedWrite = result.calls.find(
      (call) => call.function === "setOwner",
    );
    expect(refusedWrite).toMatchObject({
      code: "write_budget",
      change: "not-applied",
    });
    expect(result.result).toEqual(["ok", "call_limit", "call_limit"]);
    expect(result.calls).toHaveLength(calls + 2);
  });

  it("refuses a third approval round before it is shown, and reports the earlier writes", async () => {
    const code = `const out = [];
      for (const key of ["a", "b", "c"]) out.push(await api.setOwner({ key, owner: "Grace" }).then(() => "ok", (e) => e.code));
      return out;`;
    const { session, paused } = await start(code);
    const first = await answer(
      session,
      asked(paused).requestState,
      approveAll(1),
    );
    const second = asked(
      await pauseScriptRun({
        payload: first,
        binding: session.binding,
        canShowForm: true,
      }),
    );
    expect(second.requestState.round).toBe(2);
    const third = await answer(session, second.requestState, approveAll(1));
    const refused = await pauseScriptRun({
      payload: third,
      binding: session.binding,
      canShowForm: true,
    });
    expect(refused.kind).toBe("done");
    if (refused.kind !== "done") return;
    expect(refused.payload.error?.code).toBe("approval_round_limit");
    expect(refused.payload.changes).toEqual({
      committed: [0, 1],
      notApplied: [2],
      waiting: [],
      unknown: [],
    });
    expect(
      writesOf().map((write) => (write.args as { key: string }).key),
    ).toEqual(["a", "b"]);
    expect(
      (await items(session.binding.runId)).map((row) => [row.round, row.state]),
    ).toEqual([
      [1, "committed"],
      [2, "committed"],
      [3, "cancelled"],
    ]);
  });

  it("reports a change whose result was too large to return as committed", async () => {
    const { session, paused } = await start(
      `return await Promise.all([api.setOwner({ key: "a", owner: "Grace" }).then(() => "ok", (e) => e.code)]);`,
    );
    callAction = async (action, args) => {
      await defaultCallAction(action, args);
      return {
        status: "completed",
        value: { blob: "x".repeat(MCP_SCRIPT_LIMITS.callResultBytes + 1) },
        reportedError: false,
        effect: "committed",
      };
    };
    const result = await answer(
      session,
      asked(paused).requestState,
      approveAll(1),
    );
    expect(result.result).toEqual(["result_withheld"]);
    expect(result.calls[0]).toMatchObject({
      status: "completed",
      change: "committed",
    });
    expect(result.changes?.committed).toEqual([0]);
    expect((await items(session.binding.runId))[0]?.state).toBe("committed");
  });
});

describe("freshness", () => {
  it("runs no approved change when data the script read changed while it waited", async () => {
    revisions.set("a", "1");
    const { session, paused } = await start(
      `const row = await api.getRow({ key: "a" });
       return await Promise.all([api.setOwner({ key: row.key, owner: "Grace" }).then(() => "ok", (e) => e.code)]);`,
    );
    const prompt = asked(paused);
    expect(prompt.message.split("\n")[1]).toMatch(
      /^Read at \d\d:\d\d:\d\d UTC: get-row\.$/,
    );
    revisions.set("a", "2");
    const result = await answer(session, prompt.requestState, approveAll(1));
    expect(result.result).toEqual(["data_changed"]);
    expect(writesOf()).toEqual([]);
    expect((await items(session.binding.runId))[0]).toMatchObject({
      state: "not-applied",
      state_reason: "data_changed",
    });
  });

  it("expects the script's own earlier writes, so a run does not trip on them", async () => {
    revisions.set("a", "1");
    const code = `const row = await api.getRow({ key: "a" });
      await api.setOwner({ key: "a", owner: "Grace" });
      return await Promise.all([api.setOwner({ key: "a", owner: "Lin" }).then(() => "ok", (e) => e.code)]);`;
    const { session, paused } = await start(code);
    const first = await answer(
      session,
      asked(paused).requestState,
      approveAll(1),
    );
    const second = asked(
      await pauseScriptRun({
        payload: first,
        binding: session.binding,
        canShowForm: true,
      }),
    );
    const result = await answer(session, second.requestState, approveAll(1));
    expect(result.result).toEqual(["ok"]);
    expect(owners.get("a")).toBe("Lin");
  });

  it("asks claimBatch to find only the binding it paused under", async () => {
    const { session, paused } = await start(TWENTY);
    const prompt = asked(paused);
    expect(
      (
        await claimScriptApprovalBatch(
          prompt.batchId,
          bindingFor(session.binding.runId, { orgId: null }),
        )
      ).status,
    ).toBe("not-found");
  });
});
