import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../../a2a/test-pglite.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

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

vi.mock("../../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => rawClient,
  isProductionServerlessFunctionRuntime: () => false,
  retryOnDdlRace: (fn: () => unknown) => fn(),
  isServerlessRuntime: () => false,
}));

const {
  SANDBOX_EXECUTION_DEFAULT_MAX_ATTEMPTS,
  SANDBOX_EXECUTION_MAX_STORED_OUTPUT_CHARS,
  claimSandboxExecution,
  createSandboxExecution,
  discardSandboxExecutionOutput,
  failExpiredSandboxExecution,
  finalizeSandboxExecution,
  getSandboxExecutionForOwner,
  getSandboxExecutionInternal,
  listDueSandboxExecutions,
  renewSandboxExecutionLease,
  resetSandboxExecutionsStoreForTests,
} = await import("./executions-store.js");

const OWNER = "alice@example.com";

function baseInput(overrides: Record<string, unknown> = {}) {
  return {
    owner: OWNER,
    orgId: "org-1",
    threadId: "thread-1",
    code: "console.log(1)",
    timeoutMs: 600_000,
    maxOutputChars: 50_000,
    ...overrides,
  };
}

beforeEach(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  await pglite.exec(`
    CREATE TABLE organizations (id TEXT PRIMARY KEY, identity_authority TEXT, identity_id TEXT);
    CREATE TABLE org_members (org_id TEXT, email TEXT, role TEXT, federation_removal_pending_at BIGINT);
    INSERT INTO organizations (id) VALUES ('org-1'), ('org-2');
    INSERT INTO org_members (org_id, email, role) VALUES ('org-1', 'alice@example.com', 'member');
  `);
  resetSandboxExecutionsStoreForTests();
});

afterEach(async () => {
  await pglite.close();
});

describe("sandbox executions store", () => {
  it("creates a queued row with defaults and scoping columns", async () => {
    const row = await createSandboxExecution(baseInput());
    expect(row.id).toMatch(/^sbx_/);
    expect(row.status).toBe("queued");
    expect(row.owner).toBe(OWNER);
    expect(row.orgId).toBe("org-1");
    expect(row.threadId).toBe("thread-1");
    expect(row.attemptCount).toBe(0);
    expect(row.maxAttempts).toBe(SANDBOX_EXECUTION_DEFAULT_MAX_ATTEMPTS);
    expect(row.timeoutMs).toBe(600_000);
    expect(row.claimToken).toBeNull();
    expect(row.leaseExpiresAt).toBeNull();
    expect(row.allowedActionNames).toBeUndefined();
    expect(row.caller).toBeNull();
    expect(row.networkProtocol).toBeNull();
  });

  it("keeps the caller and network protocol that queued the run", async () => {
    const row = await createSandboxExecution(
      baseInput({ caller: "mcp", networkProtocol: "mcp" }),
    );
    expect(row.caller).toBe("mcp");
    expect(row.networkProtocol).toBe("mcp");
  });

  it("persists an explicit action surface and fails malformed data closed", async () => {
    const row = await createSandboxExecution(
      baseInput({ allowedActionNames: ["run-code", "read-things"] }),
    );
    expect(row.allowedActionNames).toEqual(["run-code", "read-things"]);

    await pglite
      .prepare(
        "UPDATE sandbox_executions SET allowed_action_names = ? WHERE id = ?",
      )
      .run("not-json", row.id);
    const malformed = await getSandboxExecutionInternal(row.id);
    expect(malformed!.allowedActionNames).toEqual([]);
  });

  it("keeps an org-shared read policy and what the run read, and reads a damaged policy as the strictest", async () => {
    const plain = await createSandboxExecution(baseInput());
    expect(plain.credentialPolicy).toBeNull();
    expect(plain.credentialUsesJson).toBeNull();

    const row = await createSandboxExecution(
      baseInput({
        credentialPolicy: {
          credentialScope: "org",
          readsOnly: true,
          orgCredentialsOnly: true,
          bridgeTools: ["provider-api-request", "provider-api-request"],
        },
      }),
    );
    expect(row.credentialPolicy).toEqual({
      credentialScope: "org",
      readsOnly: true,
      orgCredentialsOnly: true,
      bridgeTools: ["provider-api-request"],
    });

    const use = {
      kind: "stored" as const,
      key: "GITHUB_TOKEN",
      scope: "org",
      scopeId: "org-1",
    };
    await claimSandboxExecution(row.id, "token-a", 90_000);
    await finalizeSandboxExecution(row.id, "token-a", {
      status: "succeeded",
      stdout: "rows",
      exitCode: 0,
      credentialUses: [use],
    });
    expect(await getSandboxExecutionInternal(row.id)).toMatchObject({
      credentialUsesJson: JSON.stringify([use]),
    });

    for (const damaged of ["not-json", '{"bridgeTools":[1]}', "{}"]) {
      await pglite
        .prepare(
          "UPDATE sandbox_executions SET credential_policy = ? WHERE id = ?",
        )
        .run(damaged, row.id);
      expect(await getSandboxExecutionInternal(row.id)).toMatchObject({
        credentialPolicy: {
          credentialScope: "org",
          readsOnly: true,
          orgCredentialsOnly: true,
          bridgeTools: [],
        },
      });
    }
  });

  it("scopes owner reads: another owner cannot see the row", async () => {
    const row = await createSandboxExecution(baseInput());
    const personal = await createSandboxExecution(baseInput({ orgId: null }));
    expect(
      await getSandboxExecutionForOwner(row.id, OWNER, "org-1"),
    ).not.toBeNull();
    expect(
      await getSandboxExecutionForOwner(row.id, OWNER, "org-2"),
    ).toBeNull();
    expect(await getSandboxExecutionForOwner(row.id, OWNER, null)).toBeNull();
    expect(
      await getSandboxExecutionForOwner(personal.id, OWNER, null),
    ).not.toBeNull();
    expect(
      await getSandboxExecutionForOwner(personal.id, OWNER, "org-1"),
    ).toBeNull();
    expect(
      await getSandboxExecutionForOwner(row.id, "mallory@example.com", "org-1"),
    ).toBeNull();
    await pglite.exec("DELETE FROM org_members WHERE org_id = 'org-1'");
    expect(
      await getSandboxExecutionForOwner(row.id, OWNER, "org-1"),
    ).toBeNull();
    expect(await getSandboxExecutionInternal(row.id)).not.toBeNull();
  });

  it("claims a queued row exactly once", async () => {
    const row = await createSandboxExecution(baseInput());
    const now = Date.now();

    const first = await claimSandboxExecution(row.id, "token-a", 90_000, now);
    expect(first).not.toBeNull();
    expect(first!.status).toBe("running");
    expect(first!.attemptCount).toBe(1);
    expect(first!.claimToken).toBe("token-a");
    expect(first!.leaseExpiresAt).toBe(now + 90_000);

    const second = await claimSandboxExecution(row.id, "token-b", 90_000, now);
    expect(second).toBeNull();
  });

  it("reclaims a running row only after the lease expires, within the attempt budget", async () => {
    const row = await createSandboxExecution(baseInput());
    const t0 = Date.now();
    await claimSandboxExecution(row.id, "token-a", 90_000, t0);

    expect(
      await claimSandboxExecution(row.id, "token-b", 90_000, t0 + 60_000),
    ).toBeNull();

    const reclaimed = await claimSandboxExecution(
      row.id,
      "token-b",
      90_000,
      t0 + 90_001,
    );
    expect(reclaimed).not.toBeNull();
    expect(reclaimed!.attemptCount).toBe(2);
    expect(reclaimed!.claimToken).toBe("token-b");

    expect(
      await claimSandboxExecution(row.id, "token-c", 90_000, t0 + 300_000),
    ).toBeNull();
  });

  it("renews the lease only for the live claim token", async () => {
    const row = await createSandboxExecution(baseInput());
    const t0 = Date.now();
    await claimSandboxExecution(row.id, "token-a", 90_000, t0);

    expect(
      await renewSandboxExecutionLease(row.id, "token-a", 90_000, t0 + 30_000),
    ).toBe(true);
    const renewed = await getSandboxExecutionInternal(row.id);
    expect(renewed!.leaseExpiresAt).toBe(t0 + 30_000 + 90_000);

    expect(
      await renewSandboxExecutionLease(row.id, "stale-token", 90_000),
    ).toBe(false);
  });

  it("finalizes only with the matching claim token (single-writer)", async () => {
    const row = await createSandboxExecution(baseInput());
    const t0 = Date.now();
    await claimSandboxExecution(row.id, "token-a", 90_000, t0);
    await claimSandboxExecution(row.id, "token-b", 90_000, t0 + 90_001);

    expect(
      await finalizeSandboxExecution(row.id, "token-a", {
        status: "succeeded",
        stdout: "stale result",
        exitCode: 0,
      }),
    ).toBe(false);

    expect(
      await finalizeSandboxExecution(row.id, "token-b", {
        status: "succeeded",
        stdout: "fresh result",
        stderr: "",
        exitCode: 0,
        bridgeToolsUsed: ["web-request"],
      }),
    ).toBe(true);

    const done = await getSandboxExecutionForOwner(row.id, OWNER, "org-1");
    expect(done!.status).toBe("succeeded");
    expect(done!.stdout).toBe("fresh result");
    expect(done!.exitCode).toBe(0);
    expect(done!.bridgeToolsUsed).toEqual(["web-request"]);
    expect(done!.finishedAt).not.toBeNull();
    expect(done!.leaseExpiresAt).toBeNull();

    expect(
      await finalizeSandboxExecution(row.id, "token-b", {
        status: "failed",
        error: "late",
      }),
    ).toBe(false);
  });

  it("caps stored stdout/stderr at maxOutputChars with truncation flags", async () => {
    const row = await createSandboxExecution(
      baseInput({ maxOutputChars: 100 }),
    );
    await claimSandboxExecution(row.id, "token-a", 90_000);
    await finalizeSandboxExecution(row.id, "token-a", {
      status: "succeeded",
      stdout: "x".repeat(500),
      stderr: "y".repeat(50),
      exitCode: 0,
    });
    const done = await getSandboxExecutionInternal(row.id);
    expect(done!.stdout).toHaveLength(100);
    expect(done!.stdoutTruncated).toBe(true);
    expect(done!.stderr).toBe("y".repeat(50));
    expect(done!.stderrTruncated).toBe(false);
    expect(done!.stdout.length).toBeLessThanOrEqual(
      SANDBOX_EXECUTION_MAX_STORED_OUTPUT_CHARS,
    );
  });

  it("keeps a data program's whole result and the evaluator's truncation flag", async () => {
    const maxOutputChars = 4 * 1024 * 1024 + 512 * 1024;
    const row = await createSandboxExecution(baseInput({ maxOutputChars }));
    await claimSandboxExecution(row.id, "token-a", 90_000);
    await finalizeSandboxExecution(row.id, "token-a", {
      status: "succeeded",
      stdout: "x".repeat(maxOutputChars),
      stdoutTruncated: true,
      exitCode: 0,
    });
    const done = await getSandboxExecutionInternal(row.id);
    expect(done?.stdout).toHaveLength(maxOutputChars);
    expect(done?.stdoutTruncated).toBe(true);
  });

  it("discards a finished execution's output and keeps its outcome", async () => {
    const row = await createSandboxExecution(baseInput());
    await claimSandboxExecution(row.id, "token-a", 90_000);
    await finalizeSandboxExecution(row.id, "token-a", {
      status: "succeeded",
      stdout: "result",
      stderr: "log",
      exitCode: 0,
    });

    await discardSandboxExecutionOutput(row.id);

    expect(await getSandboxExecutionInternal(row.id)).toMatchObject({
      status: "succeeded",
      exitCode: 0,
      stdout: "",
      stderr: "",
    });
  });

  it("reaps an expired row to failed only after the attempt budget is exhausted", async () => {
    const row = await createSandboxExecution(baseInput());
    const t0 = Date.now();
    await claimSandboxExecution(row.id, "token-a", 90_000, t0);

    expect(await failExpiredSandboxExecution(row.id, "lost", t0 + 90_001)).toBe(
      false,
    );

    await claimSandboxExecution(row.id, "token-b", 90_000, t0 + 90_002);
    expect(await failExpiredSandboxExecution(row.id, "lost", t0 + 90_003)).toBe(
      false,
    );
    expect(
      await failExpiredSandboxExecution(row.id, "executor lost", t0 + 200_000),
    ).toBe(true);
    const done = await getSandboxExecutionInternal(row.id);
    expect(done!.status).toBe("failed");
    expect(done!.error).toBe("executor lost");
  });

  it("lists due rows: stale queued and lease-expired running, not fresh or terminal", async () => {
    const now = Date.now();
    const staleQueued = await createSandboxExecution(baseInput());
    const freshQueued = await createSandboxExecution(baseInput());
    const expiredRunning = await createSandboxExecution(baseInput());
    const liveRunning = await createSandboxExecution(baseInput());
    const finished = await createSandboxExecution(baseInput());

    await pglite
      .prepare(`UPDATE sandbox_executions SET updated_at = ? WHERE id = ?`)
      .run(now - 120_000, staleQueued.id);
    await claimSandboxExecution(expiredRunning.id, "t1", 1_000, now - 60_000);
    await claimSandboxExecution(liveRunning.id, "t2", 600_000, now);
    await claimSandboxExecution(finished.id, "t3", 600_000, now);
    await finalizeSandboxExecution(finished.id, "t3", {
      status: "succeeded",
      exitCode: 0,
    });

    const due = await listDueSandboxExecutions({
      limit: 10,
      queuedOlderThanMs: 30_000,
      now,
    });
    const ids = due.map((d) => d.id).sort();
    expect(ids).toEqual([staleQueued.id, expiredRunning.id].sort());
    expect(ids).not.toContain(freshQueued.id);
    expect(ids).not.toContain(liveRunning.id);
    expect(ids).not.toContain(finished.id);
  });
});
