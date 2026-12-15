import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import type { ActionRunContext } from "../action.js";
import type { ActionEntry } from "../agent/production-agent.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
let serverless = false;

const rawClient = {
  execute: vi.fn(async (input: string | { sql: string; args?: unknown[] }) => {
    if (typeof input === "string") {
      await pglite.exec(input);
      return { rows: [], rowsAffected: 0 };
    }
    const stmt = await pglite.prepare(input.sql);
    const args = (input.args ?? []) as unknown[];
    if (/^\s*select/i.test(input.sql)) {
      return { rows: await stmt.all(...args), rowsAffected: 0 };
    }
    const info = await stmt.run(...args);
    return { rows: [], rowsAffected: info.changes };
  }),
};

vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => rawClient,
  isProductionServerlessFunctionRuntime: () => false,
  retryOnDdlRace: (fn: () => unknown) => fn(),
  isServerlessRuntime: () => serverless,
  isLocalDatabase: () => true,
}));

const fireInternalDispatch = vi.fn(async () => {});
vi.mock("../server/self-dispatch.js", () => ({
  fireInternalDispatch: (...args: unknown[]) =>
    fireInternalDispatch(...(args as [])),
}));

const { createRunCodeEntry, createGetCodeExecutionEntry } =
  await import("./run-code.js");
const { getSandboxExecutionInternal, resetSandboxExecutionsStoreForTests } =
  await import("./sandbox/executions-store.js");
const { resetSandboxBackgroundForTests } =
  await import("./sandbox/background.js");
const { resetSandboxAdapterForTests } = await import("./sandbox/index.js");
const { runWithRequestContext } = await import("../server/request-context.js");

const OWNER = "alice@example.com";
const ctx: ActionRunContext = {
  caller: "tool",
  userEmail: OWNER,
  orgId: "org-1",
  threadId: "thread-1",
};

const tool = {
  description: "test action",
  parameters: { type: "object", properties: {} },
};

function makeActions(): Record<string, ActionEntry> {
  return {
    "read-things": {
      tool,
      readOnly: true,
      run: async () => ({ ok: true }),
    },
  };
}

const { __resetStoreLedgerSnapshotForTests } =
  await import("../db/store-registry.js");

beforeEach(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  await pglite.exec(`
    CREATE TABLE organizations (id TEXT PRIMARY KEY, identity_authority TEXT, identity_id TEXT);
    CREATE TABLE org_members (org_id TEXT, email TEXT, role TEXT, federation_removal_pending_at BIGINT);
    INSERT INTO organizations (id) VALUES ('org-1'), ('org-2');
    INSERT INTO org_members (org_id, email, role) VALUES ('org-1', 'alice@example.com', 'member');
  `);
  __resetStoreLedgerSnapshotForTests();
  serverless = false;
  resetSandboxExecutionsStoreForTests();
  resetSandboxBackgroundForTests();
  resetSandboxAdapterForTests();
  fireInternalDispatch.mockClear();
  vi.stubEnv("AGENT_USER_EMAIL", "");
});

afterEach(async () => {
  vi.unstubAllEnvs();
  resetSandboxAdapterForTests();
  resetSandboxBackgroundForTests();
  await pglite.close();
});

describe("run-code background param", () => {
  it("advertises background + executionId in the tool schema", () => {
    const entry = createRunCodeEntry(makeActions);
    expect(entry.dedupe).toBeUndefined();
    expect(entry.tool.description).toContain("background: true");
    const props = (
      entry.tool.parameters as { properties: Record<string, unknown> }
    ).properties;
    expect(props.background).toBeDefined();
    expect(props.executionId).toBeDefined();
  });

  it("still requires code for non-poll calls", async () => {
    const entry = createRunCodeEntry(makeActions);
    expect(await entry.run({}, ctx)).toBe("Error: code is required.");
  });

  it("returns a structured error when background is requested without identity", async () => {
    const entry = createRunCodeEntry(makeActions);
    const result = (await entry.run({
      code: "console.log(1)",
      background: "true",
    })) as string;
    const parsed = JSON.parse(result);
    expect(parsed.status).toBe("error");
    expect(parsed.error.code).toBe("identity_required");
    expect(result.startsWith("Error")).toBe(false);
  });

  it("enqueues, returns guidance, executes for real, and serves the result on poll", async () => {
    const entry = createRunCodeEntry(makeActions);
    const enqueueResult = (await entry.run(
      { code: "console.log('bg says ' + (40 + 2))", background: true as never },
      ctx,
    )) as string;
    const enqueued = JSON.parse(enqueueResult);
    expect(enqueued.status).toBe("queued");
    expect(enqueued.executionId).toMatch(/^sbx_/);
    expect(enqueued.timeoutMs).toBe(600_000);
    expect(enqueued.guidance).toContain(enqueued.executionId);
    expect(enqueued.guidance).toMatch(/continue other/i);
    expect(enqueued.guidance).toContain("run-code");

    const row = await getSandboxExecutionInternal(enqueued.executionId);
    expect(row!.owner).toBe(OWNER);
    expect(row!.orgId).toBe("org-1");
    expect(row!.code).toContain("40 + 2");

    await vi.waitFor(
      async () => {
        const updated = await getSandboxExecutionInternal(enqueued.executionId);
        if (updated?.status === "failed") {
          throw new Error(updated.error ?? updated.stderr);
        }
        expect(updated!.status).toBe("succeeded");
      },
      { timeout: 30_000, interval: 250 },
    );

    const pollResult = (await entry.run(
      { executionId: enqueued.executionId },
      ctx,
    )) as string;
    expect(pollResult).toContain('"status": "succeeded"');
    expect(pollResult).toContain("bg says 42");
  }, 40_000);

  it("persists the request action surface when enqueueing background code", async () => {
    serverless = true;
    const entry = createRunCodeEntry(makeActions);

    const enqueueResult = (await runWithRequestContext(
      {
        userEmail: OWNER,
        orgId: "org-1",
        run: { allowedActionNames: ["run-code"] },
      },
      () =>
        entry.run(
          {
            code: 'console.log(await appAction("omitted-reader", {}))',
            background: true as never,
          },
          ctx,
        ),
    )) as string;
    const enqueued = JSON.parse(enqueueResult);

    const updated = await getSandboxExecutionInternal(enqueued.executionId);
    expect(updated!.allowedActionNames).toEqual(["run-code"]);
  });

  it("keeps the caller and protocol that queued background code", async () => {
    serverless = true;
    const entry = createRunCodeEntry(makeActions);

    const enqueued = JSON.parse(
      (await entry.run(
        { code: "console.log(1)", background: true as never },
        { ...ctx, caller: "a2a", networkProtocol: "a2a" },
      )) as string,
    );

    const row = await getSandboxExecutionInternal(enqueued.executionId);
    expect(row).toMatchObject({ caller: "a2a", networkProtocol: "a2a" });
  });

  it("dispatches to the processor route instead of running inline on serverless", async () => {
    serverless = true;
    const entry = createRunCodeEntry(makeActions);
    const result = JSON.parse(
      (await entry.run(
        { code: "console.log('later')", background: "true" },
        ctx,
      )) as string,
    );
    expect(result.status).toBe("queued");
    expect(fireInternalDispatch).toHaveBeenCalledTimes(1);
    const row = await getSandboxExecutionInternal(result.executionId);
    expect(row!.status).toBe("queued");
  });

  it("queues every call when AGENT_NATIVE_SANDBOX=background", async () => {
    serverless = true;
    vi.stubEnv("AGENT_NATIVE_SANDBOX", "background");
    resetSandboxAdapterForTests();
    const entry = createRunCodeEntry(makeActions);
    const result = JSON.parse(
      (await entry.run({ code: "console.log('env queued')" }, ctx)) as string,
    );
    expect(result.status).toBe("queued");
    expect(result.executionId).toMatch(/^sbx_/);
  });

  it("honors a caller timeoutMs clamped to the background maximum", async () => {
    serverless = true;
    const entry = createRunCodeEntry(makeActions);
    const result = JSON.parse(
      (await entry.run(
        {
          code: "console.log(1)",
          background: "true",
          timeoutMs: 99_999_999 as never,
        },
        ctx,
      )) as string,
    );
    expect(result.timeoutMs).toBe(30 * 60_000);
  });
});

describe("run-code executionId polling", () => {
  it("returns a structured not-found for unknown ids", async () => {
    const entry = createRunCodeEntry(makeActions);
    const parsed = JSON.parse(
      (await entry.run({ executionId: "sbx_nope" }, ctx)) as string,
    );
    expect(parsed.status).toBe("error");
    expect(parsed.error.code).toBe("execution_not_found");
  });

  it("hides other users' executions (owner-scoped access)", async () => {
    serverless = true;
    const entry = createRunCodeEntry(makeActions);
    const enqueued = JSON.parse(
      (await entry.run(
        { code: "console.log('secret')", background: "true" },
        ctx,
      )) as string,
    );
    const other: ActionRunContext = {
      caller: "tool",
      userEmail: "mallory@example.com",
      orgId: "org-1",
    };
    const parsed = JSON.parse(
      (await entry.run({ executionId: enqueued.executionId }, other)) as string,
    );
    expect(parsed.status).toBe("error");
    expect(parsed.error.code).toBe("execution_not_found");
  });

  it("hides an execution across organizations and after membership removal", async () => {
    serverless = true;
    const entry = createRunCodeEntry(makeActions);
    const enqueued = JSON.parse(
      (await entry.run(
        { code: "console.log('private result')", background: "true" },
        ctx,
      )) as string,
    );
    const otherOrg = {
      ...ctx,
      orgId: "org-2",
    };
    const crossOrg = JSON.parse(
      (await entry.run(
        { executionId: enqueued.executionId },
        otherOrg,
      )) as string,
    );
    expect(crossOrg.error.code).toBe("execution_not_found");

    await pglite.exec("DELETE FROM org_members WHERE org_id = 'org-1'");
    const revoked = JSON.parse(
      (await entry.run({ executionId: enqueued.executionId }, ctx)) as string,
    );
    expect(revoked.error.code).toBe("execution_not_found");
  });

  it("reports queued status with poll guidance while pending", async () => {
    serverless = true;
    const entry = createRunCodeEntry(makeActions);
    const enqueued = JSON.parse(
      (await entry.run(
        { code: "console.log('pending')", background: "true" },
        ctx,
      )) as string,
    );
    const parsed = JSON.parse(
      (await entry.run({ executionId: enqueued.executionId }, ctx)) as string,
    );
    expect(parsed.status).toBe("queued");
    expect(parsed.guidance).toMatch(/poll again/i);
  });
});

describe("get-code-execution entry", () => {
  it("is a read-only tool that serves the same scoped poll surface", async () => {
    serverless = true;
    const runCode = createRunCodeEntry(makeActions);
    const getExec = createGetCodeExecutionEntry();
    expect(getExec.readOnly).toBe(true);
    expect(getExec.dedupe).toBe(false);

    const enqueued = JSON.parse(
      (await runCode.run(
        { code: "console.log('via get tool')", background: "true" },
        ctx,
      )) as string,
    );
    const parsed = JSON.parse(
      (await getExec.run({ executionId: enqueued.executionId }, ctx)) as string,
    );
    expect(parsed.status).toBe("queued");

    const missing = JSON.parse((await getExec.run({}, ctx)) as string);
    expect(missing.error.code).toBe("execution_id_required");
  });
});
