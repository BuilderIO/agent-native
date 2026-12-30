import { isActionContractError } from "@agent-native/core/action";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  currentExecute: vi.fn(),
  createDbExec: vi.fn(),
  orgId: null as string | null,
  ownerEmail: "owner@example.com",
  delegatedOrgMember: false,
  dispatchConfig: {
    adminEmails: [] as string[],
    workspaceOwnerEmails: [] as string[],
    defaultOwnerEmail: undefined as string | undefined,
  },
  superOrgId: undefined as string | undefined,
}));

vi.mock("@agent-native/core/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/db")>()),
  createDbExec: mocks.createDbExec,
  getDbExec: () => ({ execute: mocks.currentExecute }),
}));

vi.mock("@agent-native/core/server", () => ({
  getRequestContext: () =>
    mocks.delegatedOrgMember
      ? {
          a2aIdentityAssurance: "org-member",
          userEmail: mocks.ownerEmail,
          orgId: mocks.orgId,
        }
      : undefined,
  getAppConfig: () => ({
    dispatch: mocks.dispatchConfig,
    observability: { superOrgId: mocks.superOrgId },
  }),
  readOrgMemberRole: async (orgId: string, email: string) => {
    const result = await mocks.currentExecute({
      sql: "SELECT role FROM org_members",
      args: [orgId, email.toLowerCase()],
    });
    const role = result.rows[0]?.role;
    if (mocks.delegatedOrgMember && (role === "owner" || role === "admin")) {
      return "member";
    }
    return typeof role === "string" ? role : null;
  },
}));

vi.mock("./dispatch-store.js", () => ({
  currentOrgId: () => mocks.orgId,
  currentOwnerEmail: () => mocks.ownerEmail,
}));

import {
  getAgentThreadDebug,
  listAgentRunFailures,
  listThreadDebugSources,
  searchAgentThreads,
} from "./thread-debug-store.js";

const thread = {
  id: "thread-1",
  owner_email: "owner@example.com",
  title: "A production run",
  preview: "Investigate this run",
  thread_data: JSON.stringify({ messages: [] }),
  message_count: 0,
  created_at: 1,
  updated_at: 2,
};

const run = {
  id: "run-prod-1",
  thread_id: "thread-1",
  turn_id: "turn-1",
  status: "errored",
  abort_reason: null,
  started_at: 1,
  completed_at: 12,
  heartbeat_at: 10,
  last_progress_at: 9,
  error_code: "provider_timeout",
  error_detail: "The provider did not respond.",
  terminal_reason: "provider_timeout",
  dispatch_mode: "background-processing",
  worker_stage: "model",
  diag_stage: '{"stage":"model"}',
  peak_rss_mb: 321,
  in_flight_since: 8,
  dispatch_payload: '{"request":"retained"}',
};

function rowsForThreadLookup(sql: string, args: unknown[]) {
  if (sql.includes("FROM org_members")) return [];
  if (sql.includes("FROM agent_runs") && sql.includes("WHERE id = ?")) {
    return [run];
  }
  if (
    sql.includes("FROM agent_runs r") &&
    sql.includes("r.thread_id = ?") &&
    !sql.includes("JOIN chat_threads")
  ) {
    return [run];
  }
  if (sql.includes("FROM chat_threads")) {
    return args[0] === "thread-1" || args[0] === "owner@example.com"
      ? [thread]
      : [];
  }
  return [];
}

function failureRow(
  id: string,
  completedAt: number,
  overrides: Record<string, unknown> = {},
) {
  return {
    ...run,
    id,
    completed_at: completedAt,
    debug_owner_email: "owner@example.com",
    debug_thread_title: `Thread for ${id}`,
    debug_thread_preview: "Preview",
    debug_terminal_event_data: JSON.stringify({
      type: "error",
      errorCode: "provider_timeout",
    }),
    ...overrides,
  };
}

describe("thread-debug-store", () => {
  beforeEach(() => {
    mocks.orgId = null;
    mocks.ownerEmail = "owner@example.com";
    mocks.delegatedOrgMember = false;
    mocks.dispatchConfig.adminEmails = [];
    mocks.dispatchConfig.workspaceOwnerEmails = [];
    mocks.dispatchConfig.defaultOwnerEmail = undefined;
    mocks.superOrgId = undefined;
    mocks.currentExecute.mockReset();
    mocks.createDbExec.mockReset();
    mocks.currentExecute.mockImplementation(async ({ sql, args }) => ({
      rows: rowsForThreadLookup(sql, args),
    }));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("finds a thread when search input is an exact run id", async () => {
    const result = await searchAgentThreads({ query: run.id });

    expect(result.threads).toHaveLength(1);
    expect(result.threads[0]?.id).toBe(thread.id);
  });

  it("matches owner email from the main search query", async () => {
    const result = await searchAgentThreads({ query: "owner@example.com" });

    expect(result.threads).toHaveLength(1);
    const searchRequest = mocks.currentExecute.mock.calls.find(
      ([request]) =>
        typeof request?.sql === "string" &&
        request.sql.includes("LOWER(owner_email) LIKE"),
    )?.[0];
    expect(searchRequest?.sql).toContain("LOWER(owner_email) LIKE");
    expect(searchRequest?.args).toContain("%owner@example.com%");
  });

  it("resolves a run id and returns rich run diagnostics", async () => {
    const result = await getAgentThreadDebug({ runId: run.id });

    expect(result.lookup).toEqual({
      requestedId: run.id,
      threadId: thread.id,
      runId: run.id,
    });
    expect(result.runs[0]).toMatchObject({
      id: run.id,
      turnId: "turn-1",
      status: "errored",
      errorCode: "provider_timeout",
      errorDetail: "The provider did not respond.",
      terminalReason: "provider_timeout",
      lastProgressAt: 9,
      dispatchMode: "background-processing",
      workerStage: "model",
      diagStage: '{"stage":"model"}',
      peakRssMb: 321,
      inFlightSince: 8,
      hasDispatchPayload: true,
    });
    expect(
      mocks.currentExecute.mock.calls.some(([request]) =>
        request.sql.includes("SELECT r.*"),
      ),
    ).toBe(true);
  });

  it("keeps legacy failure rows readable when additive diagnostics are absent", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-30T12:00:00Z"));
    mocks.currentExecute.mockImplementation(async ({ sql }) => ({
      rows: sql.includes("JOIN chat_threads")
        ? [
            failureRow("run-legacy", Date.now() - 1_000, {
              turn_id: undefined,
              error_code: undefined,
              error_detail: undefined,
              terminal_reason: undefined,
              dispatch_mode: undefined,
              worker_stage: undefined,
              diag_stage: undefined,
              peak_rss_mb: undefined,
              debug_terminal_event_data: null,
            }),
          ]
        : [],
    }));

    const result = await listAgentRunFailures({ sourceId: "current" });

    expect(result.failures[0]).toMatchObject({
      id: "run-legacy",
      turnId: null,
      errorCode: null,
      errorDetail: null,
      terminalReason: null,
      dispatchMode: null,
      workerStage: null,
      diagStage: null,
      peakRssMb: null,
      terminalEvent: null,
    });
  });

  it("separates interactive and scheduled populations and attaches the measured taxonomy", async () => {
    mocks.currentExecute.mockImplementation(async ({ sql }) => {
      if (!sql.includes("JOIN chat_threads")) return { rows: [] };
      if (sql.includes("r.id NOT LIKE 'job-%'")) {
        return {
          rows: [
            failureRow("run-interactive", Date.now(), {
              error_code: null,
              error_detail: "Missing Authentication header",
              terminal_reason: null,
            }),
          ],
        };
      }
      if (sql.includes("r.id LIKE 'job-%'")) {
        return {
          rows: [
            failureRow("job-analytics-1", Date.now(), {
              error_code: null,
              error_detail:
                '{"error":{"type":"overloaded_error","message":"Overloaded"}}',
              terminal_reason: null,
            }),
          ],
        };
      }
      return [];
    });

    const interactive = await listAgentRunFailures({
      sourceId: "current",
      regime: "interactive",
    });
    const scheduled = await listAgentRunFailures({
      sourceId: "current",
      regime: "scheduled",
    });

    expect(interactive).toMatchObject({
      regime: "interactive",
      failures: [
        {
          id: "run-interactive",
          regime: "interactive",
          failureTaxonomy: { code: "authentication_error" },
        },
      ],
    });
    expect(scheduled).toMatchObject({
      regime: "scheduled",
      failures: [
        {
          id: "job-analytics-1",
          regime: "scheduled",
          failureTaxonomy: { code: "overloaded_error" },
        },
      ],
    });
  });

  it("merges all admin-visible sources, sorts globally, limits, and preserves partial health", async () => {
    mocks.dispatchConfig.defaultOwnerEmail = "Owner@Example.com";
    vi.stubEnv("REMOTE_A_DATABASE_URL", "postgres://remote-a/db");
    vi.stubEnv("REMOTE_B_DATABASE_URL", "postgres://remote-b/db");
    vi.stubEnv("REMOTE_C_DATABASE_URL", "postgres://remote-c/db");

    mocks.currentExecute.mockImplementation(async ({ sql }) => ({
      rows: sql.includes("JOIN chat_threads")
        ? [failureRow("run-current", 100)]
        : [],
    }));
    mocks.createDbExec.mockImplementation(async ({ url }) => ({
      execute: async ({ sql }: { sql: string }) => {
        if (url === "postgres://remote-a/db") {
          return {
            rows: sql.includes("JOIN chat_threads")
              ? [failureRow("run-a-new", 300), failureRow("run-a-old", 200)]
              : [],
          };
        }
        if (url === "postgres://remote-b/db") {
          throw new Error('relation "agent_runs" does not exist');
        }
        throw new Error("connect ECONNREFUSED 127.0.0.1");
      },
    }));

    const result = await listAgentRunFailures({
      sourceId: "all",
      limit: 2,
    });

    expect(result.failures.map((failure) => failure.id)).toEqual([
      "run-a-new",
      "run-a-old",
    ]);
    expect(result.failures[0]?.source.id).toBe("remote-a");
    expect(result.partial).toBe(true);
    expect(result.sources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: expect.objectContaining({ id: "current" }),
          status: "ok",
        }),
        expect.objectContaining({
          source: expect.objectContaining({ id: "remote-a" }),
          status: "ok",
        }),
        expect.objectContaining({
          source: expect.objectContaining({ id: "remote-b" }),
          status: "unsupported",
          errorCode: "thread_debug_schema_unsupported",
        }),
        expect.objectContaining({
          source: expect.objectContaining({ id: "remote-c" }),
          status: "unavailable",
          errorCode: "thread_debug_source_unavailable",
        }),
      ]),
    );
    expect(
      mocks.createDbExec.mock.calls.every(
        ([config]) => !JSON.stringify(config).includes("owner@example.com"),
      ),
    ).toBe(true);
  });

  it("retains disconnected configured sources without attempting a connection", async () => {
    mocks.dispatchConfig.adminEmails = ["owner@example.com"];
    vi.stubEnv(
      "AGENT_NATIVE_THREAD_DEBUG_DATABASES",
      JSON.stringify([
        {
          id: "missing-prod",
          label: "Missing Prod",
          databaseUrlEnv: "MISSING_PROD_DATABASE_URL",
        },
      ]),
    );
    mocks.currentExecute.mockResolvedValue({ rows: [] });

    const listed = await listThreadDebugSources();
    expect(listed.sources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "missing-prod",
          connected: false,
          databaseUrlEnv: "MISSING_PROD_DATABASE_URL",
        }),
      ]),
    );

    const result = await listAgentRunFailures({ sourceId: "all" });
    expect(result.sources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: expect.objectContaining({ id: "missing-prod" }),
          status: "disconnected",
          errorCode: "thread_debug_source_disconnected",
        }),
      ]),
    );
    expect(mocks.createDbExec).not.toHaveBeenCalled();
    // Asking for that one source is a deploy misconfiguration, not a user
    // state: an untyped error the action boundary captures as a 500.
    const disconnected = await listAgentRunFailures({
      sourceId: "missing-prod",
    }).catch((error: unknown) => error);
    expect(disconnected).toBeInstanceOf(Error);
    expect((disconnected as Error).message).toContain(
      "configured but disconnected",
    );
    expect(isActionContractError(disconnected)).toBe(false);
    expect(
      (disconnected as { statusCode?: unknown }).statusCode,
    ).toBeUndefined();
  });

  it("does not misclassify a missing additive column as a missing table", async () => {
    mocks.currentExecute.mockRejectedValue(
      new Error('column "worker_stage" does not exist'),
    );

    const result = await listAgentRunFailures({ sourceId: "current" });

    expect(result.sources).toEqual([
      expect.objectContaining({
        status: "unavailable",
        errorCode: "thread_debug_source_unavailable",
      }),
    ]);
  });

  it("limits all-source requests to the current database for non-admins", async () => {
    vi.stubEnv("REMOTE_DATABASE_URL", "postgres://remote/db");
    mocks.currentExecute.mockImplementation(async ({ sql }) => ({
      rows: sql.includes("JOIN chat_threads")
        ? [failureRow("run-current", Date.now())]
        : [],
    }));

    const result = await listAgentRunFailures({ sourceId: "all" });

    expect(result.sources).toEqual([
      expect.objectContaining({
        source: expect.objectContaining({ id: "current" }),
        status: "ok",
      }),
    ]);
    expect(result.failures.map((failure) => failure.id)).toEqual([
      "run-current",
    ]);
    expect(mocks.createDbExec).not.toHaveBeenCalled();
  });

  it("limits admin searches and direct reads to the active organization", async () => {
    mocks.orgId = "org-1";
    mocks.currentExecute.mockImplementation(async ({ sql }) => {
      if (sql.includes("SELECT role FROM org_members"))
        return { rows: [{ role: "admin" }] };
      if (sql.includes("SELECT email FROM org_members"))
        return { rows: [{ email: "owner@example.com" }] };
      return { rows: [] };
    });
    await searchAgentThreads({});
    await expect(
      getAgentThreadDebug({
        threadId: "other",
        ownerEmail: "owner@example.com",
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
    const requests = mocks.currentExecute.mock.calls.filter(([request]) =>
      request.sql.includes("FROM chat_threads"),
    );
    expect(requests.length).toBeGreaterThanOrEqual(2);
    for (const [request] of requests) {
      expect(request.sql).toContain("org_id = ?");
      expect(request.args).toContain("org-1");
    }
  });

  it("lets super-org admins inspect owners outside the Dispatch roster", async () => {
    mocks.orgId = "super-org";
    mocks.superOrgId = "super-org";
    mocks.currentExecute.mockImplementation(async ({ sql, args }) => {
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "admin" }] };
      }
      if (sql.includes("SELECT email FROM org_members")) {
        return { rows: [{ email: "owner@example.com" }] };
      }
      if (sql.includes("FROM chat_threads")) {
        return {
          rows:
            sql.includes("1 = 1") && args[0] === "thread-1"
              ? [{ ...thread, owner_email: "outsider@example.com" }]
              : [],
        };
      }
      return { rows: rowsForThreadLookup(sql, args) };
    });

    const result = await getAgentThreadDebug({ threadId: "thread-1" });

    expect(result.thread.ownerEmail).toBe("outsider@example.com");
  });

  it("scopes a delegated owner assertion to its own transcripts", async () => {
    mocks.orgId = "org-1";
    mocks.ownerEmail = "owner@example.com";
    mocks.delegatedOrgMember = true;
    mocks.currentExecute.mockImplementation(async ({ sql, args }) => {
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "owner" }] };
      }
      if (sql.includes("FROM chat_threads")) {
        expect(sql).toContain("owner_email = ?");
        expect(args).toContain("owner@example.com");
        return { rows: [] };
      }
      return { rows: [] };
    });

    await expect(
      getAgentThreadDebug({ threadId: "other-members-thread" }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("keeps explicit remote sources admin-only", async () => {
    vi.stubEnv("REMOTE_DATABASE_URL", "postgres://remote/db");

    await expect(
      listAgentRunFailures({ sourceId: "remote" }),
    ).rejects.toMatchObject({
      statusCode: 403,
      message:
        "Only Dispatch admins can inspect thread databases from other apps.",
    });
    expect(mocks.createDbExec).not.toHaveBeenCalled();
  });

  it("does not let an environment admin assertion inspect remote transcripts", async () => {
    mocks.orgId = "org-1";
    mocks.ownerEmail = "platform-admin@example.com";
    mocks.delegatedOrgMember = true;
    mocks.dispatchConfig.adminEmails = ["platform-admin@example.com"];
    mocks.currentExecute.mockImplementation(async ({ sql }) =>
      sql.includes("SELECT role FROM org_members")
        ? { rows: [{ role: "owner" }] }
        : { rows: [] },
    );
    vi.stubEnv("REMOTE_DATABASE_URL", "postgres://remote/db");

    await expect(
      listAgentRunFailures({ sourceId: "remote" }),
    ).rejects.toMatchObject({
      statusCode: 403,
      message:
        "Only Dispatch admins can inspect thread databases from other apps.",
    });
    expect(mocks.createDbExec).not.toHaveBeenCalled();
  });

  it("prevents organization admins from requesting an owner outside their organization", async () => {
    mocks.orgId = "org-1";
    mocks.currentExecute.mockImplementation(async ({ sql }) => {
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "admin" }] };
      }
      if (sql.includes("SELECT email FROM org_members")) {
        return { rows: [{ email: "owner@example.com" }] };
      }
      return { rows: [] };
    });

    await expect(
      listAgentRunFailures({
        sourceId: "current",
        ownerEmail: "outsider@example.com",
      }),
    ).rejects.toThrow("not a member of the current organization");
  });
});
