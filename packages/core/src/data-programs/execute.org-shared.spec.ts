import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CredentialUse } from "../credentials/use-ledger.js";
import { DATA_PROGRAM_SENTINEL } from "./contract.js";
import type { DataProgramRow, DataProgramRunRow } from "./store.js";

const PROGRAM_ID = "dp_shared";
const OWNER = "owner@example.com";
const VIEWER = "viewer@example.com";
const ORG = "org_1";

function makeProgram(overrides: Partial<DataProgramRow> = {}): DataProgramRow {
  return {
    id: PROGRAM_ID,
    appId: "analytics",
    name: "repo-health",
    title: "Repo health",
    description: "",
    code: "emit([{a:1}])",
    paramsSchema: null,
    defaultParams: null,
    outputColumns: null,
    refreshMode: "ttl",
    refreshTtlMs: 300_000,
    background: false,
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
    archivedAt: null,
    ownerEmail: OWNER,
    orgId: ORG,
    visibility: "org",
    ...overrides,
  };
}

function makeRun(
  overrides: Partial<DataProgramRunRow> = {},
): DataProgramRunRow {
  return {
    id: "dpr_1",
    programId: PROGRAM_ID,
    paramsHash: "hash",
    paramsJson: "{}",
    status: "succeeded",
    rowsJson: JSON.stringify([{ a: 1 }]),
    schemaJson: JSON.stringify([{ name: "a", type: "number" }]),
    truncated: false,
    rowCount: 1,
    byteSize: 20,
    errorCode: null,
    errorMessage: null,
    logsTail: null,
    executionId: null,
    triggeredBy: "panel_view",
    startedAt: Date.now(),
    finishedAt: Date.now(),
    durationMs: 5,
    credentialUsesJson: null,
    ...overrides,
  };
}

const orgToken: CredentialUse = {
  kind: "stored",
  key: "GITHUB_TOKEN",
  scope: "org",
  scopeId: ORG,
};

const storeMocks = vi.hoisted(() => ({
  getDataProgram: vi.fn(),
  getLatestSuccessfulRun: vi.fn(),
  getLatestFinishedRunOutcome: vi.fn(),
  getLatestRun: vi.fn(),
  getLatestSharedRunRefusal: vi.fn(),
  getActiveRun: vi.fn(),
  recordDataProgramRun: vi.fn(),
  updateDataProgramRun: vi.fn(),
  MAX_PROGRAM_ROWS: 10_000,
  MAX_PROGRAM_RESULT_BYTES: 4 * 1024 * 1024,
  SHARED_RUN_NOT_SHAREABLE: "not_shareable",
  SHARED_RUN_FAILED: "shared_run_failed",
}));

const accessMocks = vi.hoisted(() => ({ resolveAccess: vi.fn() }));
const credentialMocks = vi.hoisted(() => ({
  resolveCredentialDetailed: vi.fn(),
}));

vi.mock("./store.js", () => storeMocks);
vi.mock("../sharing/access.js", () => accessMocks);
vi.mock("../credentials/index.js", () => credentialMocks);

interface SandboxCall {
  timeoutMs?: number;
  context?: { credentialScope?: "org" };
  credentialLedger?: {
    readsOnly: boolean;
    orgCredentialsOnly: boolean;
    bridgeTools: ReadonlySet<string> | null;
    record: (use: CredentialUse) => void;
  };
}

function sandboxOutput(
  rows: Record<string, unknown>[],
  bridgeToolsUsed: string[] = [],
) {
  return {
    stdout: DATA_PROGRAM_SENTINEL + JSON.stringify({ rows }),
    stderr: "",
    exitCode: 0,
    timedOut: false,
    bridgeToolsUsed,
  };
}

function mockSandbox(
  impl: (options: SandboxCall) => ReturnType<typeof sandboxOutput>,
) {
  const executeSandboxCode = vi.fn(async (options: SandboxCall) =>
    impl(options),
  );
  vi.doMock("../coding-tools/run-code.js", () => ({ executeSandboxCode }));
  return executeSandboxCode;
}

async function loadExecute() {
  return import("./execute.js");
}

beforeEach(() => {
  vi.resetModules();
  for (const mock of [
    storeMocks.getDataProgram,
    storeMocks.getLatestSuccessfulRun,
    storeMocks.getLatestFinishedRunOutcome,
    storeMocks.getLatestRun,
    storeMocks.getLatestSharedRunRefusal,
    storeMocks.getActiveRun,
    storeMocks.recordDataProgramRun,
    storeMocks.updateDataProgramRun,
    accessMocks.resolveAccess,
    credentialMocks.resolveCredentialDetailed,
  ]) {
    mock.mockReset();
  }
  storeMocks.getDataProgram.mockResolvedValue(makeProgram());
  accessMocks.resolveAccess.mockResolvedValue({ role: "viewer" });
  storeMocks.getLatestSuccessfulRun.mockResolvedValue(null);
  storeMocks.getLatestFinishedRunOutcome.mockResolvedValue(null);
  storeMocks.getLatestRun.mockResolvedValue(null);
  storeMocks.getLatestSharedRunRefusal.mockResolvedValue(null);
  storeMocks.getActiveRun.mockResolvedValue(null);
  storeMocks.recordDataProgramRun
    .mockResolvedValueOnce(makeRun({ id: "dpr_first", status: "running" }))
    .mockResolvedValueOnce(makeRun({ id: "dpr_second", status: "running" }));
  storeMocks.updateDataProgramRun.mockResolvedValue(undefined);
  credentialMocks.resolveCredentialDetailed.mockResolvedValue({
    value: "org-secret",
    scope: "org",
    scopeId: ORG,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.doUnmock("../coding-tools/run-code.js");
  vi.doUnmock("../coding-tools/sandbox/index.js");
});

describe("org-shared data program runs", () => {
  it("serves a fresh shared run to a viewer whose own credentials resolve the same way", async () => {
    const execute = await loadExecute();
    const sharedHash = execute.hashOrgSharedDataProgramParams(undefined, ORG);
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === sharedHash
          ? makeRun({
              id: "dpr_shared",
              rowsJson: JSON.stringify([{ shared: true }]),
              credentialUsesJson: JSON.stringify([orgToken]),
            })
          : null,
    );
    const sandbox = mockSandbox(() => sandboxOutput([{ fresh: true }]));
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({
      ok: true,
      cacheHit: true,
      runId: "dpr_shared",
      rows: [{ shared: true }],
    });
    expect(sandbox).not.toHaveBeenCalled();
    expect(credentialMocks.resolveCredentialDetailed).toHaveBeenCalledWith(
      "GITHUB_TOKEN",
      { userEmail: VIEWER, orgId: ORG },
    );
  });

  it("never serves the shared run to a viewer whose own run would use their personal key", async () => {
    const execute = await loadExecute();
    const sharedHash = execute.hashOrgSharedDataProgramParams(undefined, ORG);
    const sharedRun = makeRun({
      id: "dpr_shared",
      rowsJson: JSON.stringify([{ shared: true }]),
      credentialUsesJson: JSON.stringify([orgToken]),
    });
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === sharedHash ? sharedRun : null,
    );
    storeMocks.getLatestRun.mockResolvedValue(sharedRun);
    credentialMocks.resolveCredentialDetailed.mockResolvedValue({
      value: "personal",
      scope: "user",
      scopeId: VIEWER,
    });
    const sandbox = mockSandbox(() => sandboxOutput([{ own: true }]));
    const { runDataProgram, hashDataProgramParams } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({ ok: true, rows: [{ own: true }] });
    expect(sandbox).toHaveBeenCalledTimes(1);
    expect(sandbox.mock.calls[0]?.[0].context?.credentialScope).toBeUndefined();
    expect(storeMocks.recordDataProgramRun).toHaveBeenCalledWith(
      expect.objectContaining({
        paramsHash: hashDataProgramParams(undefined, VIEWER, ORG),
      }),
    );
  });

  it("never gives a viewer who can't open the program its shared rows", async () => {
    accessMocks.resolveAccess.mockResolvedValue(null);
    storeMocks.getLatestSuccessfulRun.mockResolvedValue(
      makeRun({ credentialUsesJson: JSON.stringify([orgToken]) }),
    );
    const sandbox = mockSandbox(() => sandboxOutput([{ fresh: true }]));
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "access_denied" },
    });
    expect(storeMocks.getLatestSuccessfulRun).not.toHaveBeenCalled();
    expect(sandbox).not.toHaveBeenCalled();
  });

  it("runs org-only on a miss and shares the run when it read only org credentials", async () => {
    const sandbox = mockSandbox((options) => {
      options.credentialLedger?.record(orgToken);
      return sandboxOutput([{ n: 1 }], ["provider-api-request"]);
    });
    const { runDataProgram, hashOrgSharedDataProgramParams } =
      await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({ ok: true, rows: [{ n: 1 }] });
    expect(sandbox).toHaveBeenCalledTimes(1);
    expect(sandbox.mock.calls[0]?.[0].context?.credentialScope).toBe("org");
    expect(storeMocks.recordDataProgramRun).toHaveBeenCalledWith(
      expect.objectContaining({
        paramsHash: hashOrgSharedDataProgramParams(undefined, ORG),
      }),
    );
    expect(storeMocks.updateDataProgramRun).toHaveBeenCalledWith(
      "dpr_first",
      expect.objectContaining({
        status: "succeeded",
        credentialUsesJson: JSON.stringify([orgToken]),
      }),
    );
  });

  it("never shares a run that read a person's own key, and gives the viewer their own run", async () => {
    const sandbox = mockSandbox((options) => {
      if (options.context?.credentialScope === "org") {
        options.credentialLedger?.record({
          ...orgToken,
          scope: "user",
          scopeId: VIEWER,
        });
        return sandboxOutput([{ leaked: true }], ["provider-api-request"]);
      }
      return sandboxOutput([{ own: true }], ["provider-api-request"]);
    });
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({ ok: true, rows: [{ own: true }] });
    expect(sandbox).toHaveBeenCalledTimes(2);
    expect(storeMocks.updateDataProgramRun).toHaveBeenCalledWith(
      "dpr_first",
      expect.objectContaining({
        status: "failed",
        errorCode: "not_shareable",
      }),
    );
    for (const [, update] of storeMocks.updateDataProgramRun.mock.calls) {
      expect(JSON.stringify(update)).not.toContain("leaked");
    }
  });

  it("keeps a program that calls an app action per viewer", async () => {
    const sandbox = mockSandbox(() =>
      sandboxOutput([{ panel: 1 }], ["extension-data-get"]),
    );
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({ ok: true, rows: [{ panel: 1 }] });
    expect(sandbox).toHaveBeenCalledTimes(2);
    expect(storeMocks.updateDataProgramRun).toHaveBeenCalledWith(
      "dpr_first",
      expect.objectContaining({ errorCode: "not_shareable" }),
    );
    expect(storeMocks.updateDataProgramRun).toHaveBeenCalledWith(
      "dpr_second",
      expect.objectContaining({ status: "succeeded" }),
    );
  });

  it("doesn't try an org-only run again soon after one wasn't shareable", async () => {
    storeMocks.getLatestSharedRunRefusal.mockResolvedValue({
      status: "failed",
      errorCode: "not_shareable",
      errorMessage: null,
      startedAt: Date.now() - 2_000,
      finishedAt: Date.now() - 1_000,
    });
    const sandbox = mockSandbox(() => sandboxOutput([{ own: true }]));
    const { runDataProgram } = await loadExecute();

    await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(sandbox).toHaveBeenCalledTimes(1);
    expect(sandbox.mock.calls[0]?.[0].context?.credentialScope).toBeUndefined();
  });

  it("reads refusals back to the program's last save", async () => {
    const savedAt = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    storeMocks.getDataProgram.mockResolvedValue(
      makeProgram({ updatedAt: savedAt.toISOString() }),
    );
    mockSandbox(() => sandboxOutput([{ own: true }]));
    const { runDataProgram } = await loadExecute();

    await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(storeMocks.getLatestSharedRunRefusal).toHaveBeenCalledWith(
      PROGRAM_ID,
      savedAt.getTime(),
    );
  });

  it("stops trying an org-only run until the program is saved once a refusal took over half the time limit", async () => {
    const twoDaysAgo = Date.now() - 2 * 24 * 60 * 60 * 1000;
    const refusal = {
      status: "failed",
      errorCode: "not_shareable",
      errorMessage: null,
      startedAt: twoDaysAgo,
      finishedAt: twoDaysAgo + 6_000,
      durationMs: 6_000,
    };
    storeMocks.getLatestSharedRunRefusal.mockResolvedValue(refusal);
    const sandbox = mockSandbox(() => sandboxOutput([{ n: 1 }]));
    const { runDataProgram } = await loadExecute();
    const run = () =>
      runDataProgram({
        programId: PROGRAM_ID,
        ctx: { userEmail: VIEWER, orgId: ORG },
        triggeredBy: "panel_view",
        timeoutMs: 10_000,
      });

    await run();
    expect(sandbox).toHaveBeenCalledTimes(1);
    expect(sandbox.mock.calls[0]?.[0].context?.credentialScope).toBeUndefined();

    storeMocks.getLatestSharedRunRefusal.mockResolvedValue({
      ...refusal,
      finishedAt: twoDaysAgo + 4_000,
      durationMs: 4_000,
    });
    await run();
    expect(sandbox).toHaveBeenCalledTimes(2);
    expect(sandbox.mock.calls[1]?.[0].context?.credentialScope).toBe("org");
  });

  it("gives the viewer's own run only the time the org-only attempt left", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const sandbox = mockSandbox((options) => {
      if (options.context?.credentialScope === "org") {
        vi.setSystemTime(Date.now() + 4_000);
        return { ...sandboxOutput([]), stdout: "", exitCode: 1 };
      }
      return sandboxOutput([{ own: true }]);
    });
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
      timeoutMs: 10_000,
    });

    expect(result).toMatchObject({ ok: true, rows: [{ own: true }] });
    expect(sandbox).toHaveBeenCalledTimes(2);
    expect(sandbox.mock.calls[0]?.[0].timeoutMs).toBe(9_000);
    expect(sandbox.mock.calls[1]?.[0].timeoutMs).toBe(6_000);
  });

  it("times out instead of starting the viewer's own run when the org-only attempt used nearly all the time", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const sandbox = mockSandbox((options) => {
      if (options.context?.credentialScope === "org") {
        vi.setSystemTime(Date.now() + 9_500);
        return { ...sandboxOutput([]), stdout: "", exitCode: 1 };
      }
      return sandboxOutput([{ own: true }]);
    });
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
      timeoutMs: 10_000,
    });

    expect(result).toMatchObject({ ok: false, error: { code: "timeout" } });
    expect(sandbox).toHaveBeenCalledTimes(1);
    expect(storeMocks.recordDataProgramRun).toHaveBeenCalledTimes(1);
  });

  it("doesn't start a second org-only run while one may still be running for another caller", async () => {
    storeMocks.getLatestRun.mockResolvedValue(
      makeRun({ status: "running", startedAt: Date.now() - 30_000 }),
    );
    const sandbox = mockSandbox(() => sandboxOutput([{ own: true }]));
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({ ok: true, rows: [{ own: true }] });
    expect(sandbox).toHaveBeenCalledTimes(1);
    expect(sandbox.mock.calls[0]?.[0].context?.credentialScope).toBeUndefined();
  });

  it("runs the org-only attempt read-only and never shares a program that tried to write, even when it then failed", async () => {
    const sandbox = mockSandbox((options) => {
      if (options.context?.credentialScope === "org") {
        options.credentialLedger?.record({
          kind: "provider-effect",
          provider: "stripe",
        });
        return { ...sandboxOutput([]), stdout: "", exitCode: 1 };
      }
      return sandboxOutput([{ own: true }], ["provider-api-request"]);
    });
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({ ok: true, rows: [{ own: true }] });
    expect(sandbox).toHaveBeenCalledTimes(2);
    expect(sandbox.mock.calls[0]?.[0].credentialLedger?.readsOnly).toBe(true);
    expect(
      sandbox.mock.calls[0]?.[0].credentialLedger?.orgCredentialsOnly,
    ).toBe(true);
    expect(sandbox.mock.calls[1]?.[0].credentialLedger).toBeUndefined();
    expect(storeMocks.updateDataProgramRun).toHaveBeenCalledWith(
      "dpr_first",
      expect.objectContaining({ status: "failed", errorCode: "not_shareable" }),
    );
  });

  it("lets the org-only attempt call only provider API requests, and never shares one that tried another tool, even when it then failed", async () => {
    const sandbox = mockSandbox((options) =>
      options.context?.credentialScope === "org"
        ? { ...sandboxOutput([], ["web-request"]), stdout: "", exitCode: 1 }
        : sandboxOutput([{ own: true }], ["web-request"]),
    );
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({ ok: true, rows: [{ own: true }] });
    expect(sandbox).toHaveBeenCalledTimes(2);
    expect([
      ...(sandbox.mock.calls[0]?.[0].credentialLedger?.bridgeTools ?? []),
    ]).toEqual(["provider-api-request"]);
    expect(storeMocks.updateDataProgramRun).toHaveBeenCalledWith(
      "dpr_first",
      expect.objectContaining({ status: "failed", errorCode: "not_shareable" }),
    );
  });

  it("falls back to the viewer's own run when the org-only run fails", async () => {
    const sandbox = mockSandbox((options) =>
      options.context?.credentialScope === "org"
        ? { ...sandboxOutput([]), stdout: "", exitCode: 1 }
        : sandboxOutput([{ own: true }]),
    );
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({ ok: true, rows: [{ own: true }] });
    expect(sandbox).toHaveBeenCalledTimes(2);
    expect(storeMocks.updateDataProgramRun).toHaveBeenCalledWith(
      "dpr_first",
      expect.objectContaining({ errorCode: "shared_run_failed" }),
    );
  });

  it("refreshes an expired org run for a viewer whose credentials are all the org's, even after the org set a key it found unset", async () => {
    const expired = makeRun({
      id: "dpr_expired",
      startedAt: Date.now() - 600_000,
      finishedAt: Date.now() - 600_000,
      credentialUsesJson: JSON.stringify([
        { kind: "stored", key: "GITHUB_TOKEN", scope: null, scopeId: null },
      ]),
    });
    storeMocks.getLatestSuccessfulRun.mockResolvedValue(expired);
    storeMocks.getLatestRun.mockResolvedValue(expired);
    const sandbox = mockSandbox(() =>
      sandboxOutput([{ fresh: true }], ["provider-api-request"]),
    );
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({ ok: true, rows: [{ fresh: true }] });
    expect(sandbox).toHaveBeenCalledTimes(1);
    expect(sandbox.mock.calls[0]?.[0].context?.credentialScope).toBe("org");
  });

  it("leaves an expired org run for a viewer with their own key, who gets their own run", async () => {
    const expired = makeRun({
      id: "dpr_expired",
      startedAt: Date.now() - 600_000,
      finishedAt: Date.now() - 600_000,
      credentialUsesJson: JSON.stringify([orgToken]),
    });
    storeMocks.getLatestSuccessfulRun.mockResolvedValue(expired);
    storeMocks.getLatestRun.mockResolvedValue(expired);
    credentialMocks.resolveCredentialDetailed.mockResolvedValue({
      value: "personal",
      scope: "user",
      scopeId: VIEWER,
    });
    const sandbox = mockSandbox(() => sandboxOutput([{ own: true }]));
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({ ok: true, rows: [{ own: true }] });
    expect(sandbox).toHaveBeenCalledTimes(1);
    expect(sandbox.mock.calls[0]?.[0].context?.credentialScope).toBeUndefined();
  });

  it("refreshes a fresh org run when a viewer it serves forces a refresh", async () => {
    const fresh = makeRun({
      id: "dpr_fresh",
      credentialUsesJson: JSON.stringify([orgToken]),
    });
    storeMocks.getLatestSuccessfulRun.mockResolvedValue(fresh);
    storeMocks.getLatestRun.mockResolvedValue(fresh);
    const sandbox = mockSandbox((options) => {
      options.credentialLedger?.record(orgToken);
      return sandboxOutput([{ refreshed: true }], ["provider-api-request"]);
    });
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
      forceRefresh: true,
    });

    expect(result).toMatchObject({ ok: true, rows: [{ refreshed: true }] });
    expect(sandbox).toHaveBeenCalledTimes(1);
    expect(sandbox.mock.calls[0]?.[0].context?.credentialScope).toBe("org");
  });

  it("doesn't start or record an org-only run when checking the viewer left too little time", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const expired = makeRun({
      id: "dpr_expired",
      startedAt: Date.now() - 600_000,
      finishedAt: Date.now() - 600_000,
      credentialUsesJson: JSON.stringify([orgToken]),
    });
    storeMocks.getLatestSuccessfulRun.mockResolvedValue(expired);
    storeMocks.getLatestRun.mockResolvedValue(expired);
    credentialMocks.resolveCredentialDetailed.mockImplementation(async () => {
      vi.setSystemTime(Date.now() + 8_500);
      return { value: "org-secret", scope: "org", scopeId: ORG };
    });
    const sandbox = mockSandbox(() => sandboxOutput([{ own: true }]));
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
      timeoutMs: 10_000,
    });

    expect(result).toMatchObject({ ok: true, rows: [{ own: true }] });
    expect(sandbox).toHaveBeenCalledTimes(1);
    expect(sandbox.mock.calls[0]?.[0].context?.credentialScope).toBeUndefined();
    expect(sandbox.mock.calls[0]?.[0].timeoutMs).toBe(1_500);
    expect(storeMocks.recordDataProgramRun).toHaveBeenCalledTimes(1);
  });

  it("closes an org-only run without starting it when recording it left too little time", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    storeMocks.recordDataProgramRun
      .mockReset()
      .mockImplementationOnce(async () => {
        vi.setSystemTime(Date.now() + 8_500);
        return makeRun({ id: "dpr_first", status: "running" });
      })
      .mockResolvedValueOnce(makeRun({ id: "dpr_second", status: "running" }));
    const sandbox = mockSandbox(() => sandboxOutput([{ own: true }]));
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
      timeoutMs: 10_000,
    });

    expect(result).toMatchObject({ ok: true, rows: [{ own: true }] });
    expect(storeMocks.updateDataProgramRun).toHaveBeenCalledWith(
      "dpr_first",
      expect.objectContaining({ status: "timed_out", errorCode: "timeout" }),
    );
    expect(sandbox).toHaveBeenCalledTimes(1);
    expect(sandbox.mock.calls[0]?.[0].context?.credentialScope).toBeUndefined();
    expect(sandbox.mock.calls[0]?.[0].timeoutMs).toBe(1_500);
  });

  it("stops checking a viewer's credentials for the shared cache when the time limit runs out", async () => {
    const execute = await loadExecute();
    const sharedHash = execute.hashOrgSharedDataProgramParams(undefined, ORG);
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === sharedHash
          ? makeRun({ credentialUsesJson: JSON.stringify([orgToken]) })
          : null,
    );
    credentialMocks.resolveCredentialDetailed.mockReturnValue(
      new Promise(() => {}),
    );
    const sandbox = mockSandbox(() => sandboxOutput([{ own: true }]));
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
      timeoutMs: 30,
    });

    expect(result).toMatchObject({ ok: false, error: { code: "timeout" } });
    expect(sandbox).not.toHaveBeenCalled();
  });

  it("gives up checking a viewer for the shared cache after a quarter of the time limit and runs their own program", async () => {
    const execute = await loadExecute();
    const sharedHash = execute.hashOrgSharedDataProgramParams(undefined, ORG);
    const shared = makeRun({ credentialUsesJson: JSON.stringify([orgToken]) });
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === sharedHash ? shared : null,
    );
    storeMocks.getLatestRun.mockResolvedValue(shared);
    credentialMocks.resolveCredentialDetailed.mockReturnValue(
      new Promise(() => {}),
    );
    const sandbox = mockSandbox(() => sandboxOutput([{ own: true }]));
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
      timeoutMs: 2_000,
    });

    expect(result).toMatchObject({ ok: true, rows: [{ own: true }] });
    expect(sandbox).toHaveBeenCalledTimes(1);
    expect(sandbox.mock.calls[0]?.[0].context?.credentialScope).toBeUndefined();
    expect(sandbox.mock.calls[0]?.[0].timeoutMs).toBeGreaterThanOrEqual(1_000);
    expect(sandbox.mock.calls[0]?.[0].timeoutMs).toBeLessThanOrEqual(1_500);
  });

  it("keeps a per-viewer cache outside an org, for foreground and background programs", async () => {
    const sandbox = mockSandbox(() => sandboxOutput([{ own: true }]));
    const { runDataProgram } = await loadExecute();

    await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER },
      triggeredBy: "panel_view",
    });
    expect(sandbox).toHaveBeenCalledTimes(1);
    expect(storeMocks.getLatestSharedRunRefusal).not.toHaveBeenCalled();

    storeMocks.getDataProgram.mockResolvedValue(
      makeProgram({ background: true }),
    );
    const queue = mockQueue();
    await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER },
      triggeredBy: "panel_view",
    });
    expect(storeMocks.getLatestSharedRunRefusal).not.toHaveBeenCalled();
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);
    expect(
      queue.enqueueSandboxExecution.mock.calls[0]?.[0].credentialPolicy,
    ).toBeUndefined();
  });
});

const SHARED_READ_POLICY = {
  credentialScope: "org",
  readsOnly: true,
  orgCredentialsOnly: true,
  bridgeTools: ["provider-api-request"],
};

interface QueuedExecution {
  id: string;
  status: string;
  orgId: string | null;
  stdout: string;
  stderr: string;
  stdoutTruncated: boolean;
  error: string | null;
  bridgeToolsUsed: string[];
  credentialPolicy: typeof SHARED_READ_POLICY | null;
  credentialUsesJson: string | null;
  startedAt: number | null;
  finishedAt: number | null;
}

function makeExecution(
  overrides: Partial<QueuedExecution> = {},
): QueuedExecution {
  return {
    id: "exec_shared",
    status: "succeeded",
    orgId: ORG,
    stdout: DATA_PROGRAM_SENTINEL + JSON.stringify({ rows: [{ landed: 1 }] }),
    stderr: "",
    stdoutTruncated: false,
    error: null,
    bridgeToolsUsed: ["provider-api-request"],
    credentialPolicy: SHARED_READ_POLICY,
    credentialUsesJson: JSON.stringify([orgToken]),
    startedAt: Date.now() - 2_000,
    finishedAt: Date.now() - 1_000,
    ...overrides,
  };
}

function mockQueue(
  execution: QueuedExecution | null = null,
  own: QueuedExecution | null = null,
) {
  let queued = 0;
  const queue = {
    enqueueSandboxExecution: vi.fn(
      async (_input: {
        owner: string;
        orgId: string | null;
        credentialPolicy?: typeof SHARED_READ_POLICY | null;
        allowedActionNames?: readonly string[];
      }) => ({ execution: { id: `exec_${++queued}` } }),
    ),
    getSandboxExecutionInternal: vi.fn(async () => execution),
    getSandboxExecutionForOwner: vi.fn(async () => own),
    discardSandboxExecutionOutput: vi.fn(async () => undefined),
  };
  vi.doMock("../coding-tools/sandbox/index.js", () => queue);
  return queue;
}

describe("org-shared background data program runs", () => {
  const STALE_AT = Date.now() - 60 * 60_000;

  async function hashes() {
    const execute = await loadExecute();
    return {
      shared: execute.hashOrgSharedDataProgramParams(undefined, ORG),
      viewer: execute.hashDataProgramParams(undefined, VIEWER, ORG),
    };
  }

  function sharedRun(overrides: Partial<DataProgramRunRow> = {}) {
    return makeRun({
      id: "dpr_shared",
      rowsJson: JSON.stringify([{ shared: true }]),
      credentialUsesJson: JSON.stringify([orgToken]),
      ...overrides,
    });
  }

  beforeEach(() => {
    storeMocks.getDataProgram.mockResolvedValue(
      makeProgram({ background: true }),
    );
    storeMocks.recordDataProgramRun.mockReset();
    storeMocks.recordDataProgramRun.mockImplementation(
      async (input: { status: string }) =>
        makeRun({ id: "dpr_queued", status: input.status as "queued" }),
    );
    storeMocks.updateDataProgramRun.mockResolvedValue(true);
  });

  it("queues one org-only run carrying the shared read policy when the org has no run yet", async () => {
    const { shared } = await hashes();
    const queue = mockQueue();
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "background_pending" },
    });
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: VIEWER,
        orgId: ORG,
        credentialPolicy: SHARED_READ_POLICY,
      }),
    );
    expect(storeMocks.recordDataProgramRun).toHaveBeenCalledTimes(1);
    expect(storeMocks.recordDataProgramRun).toHaveBeenCalledWith(
      expect.objectContaining({
        paramsHash: shared,
        status: "queued",
        executionId: "exec_1",
      }),
    );
  });

  it("serves a fresh shared run to another viewer without queueing anything", async () => {
    const { shared } = await hashes();
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared ? sharedRun() : null,
    );
    const queue = mockQueue();
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({
      ok: true,
      stale: false,
      cacheHit: true,
      runId: "dpr_shared",
      rows: [{ shared: true }],
    });
    expect(queue.enqueueSandboxExecution).not.toHaveBeenCalled();
    expect(storeMocks.recordDataProgramRun).not.toHaveBeenCalled();
  });

  it("serves the last shared rows while one shared run is queued, and queues no second one", async () => {
    const { shared } = await hashes();
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? sharedRun({ startedAt: STALE_AT, finishedAt: STALE_AT })
          : null,
    );
    const queue = mockQueue(makeExecution({ status: "running" }));
    const { runDataProgram } = await loadExecute();

    const first = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });
    expect(first).toMatchObject({
      ok: true,
      stale: true,
      refreshPending: true,
      rows: [{ shared: true }],
    });
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);

    storeMocks.getActiveRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? makeRun({
              id: "dpr_queued",
              status: "queued",
              executionId: "exec_1",
              rowsJson: null,
            })
          : null,
    );
    const second = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: OWNER, orgId: ORG },
      triggeredBy: "panel_view",
    });
    expect(second).toMatchObject({
      ok: true,
      stale: true,
      refreshPending: true,
      rows: [{ shared: true }],
    });
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);
    expect(storeMocks.updateDataProgramRun).not.toHaveBeenCalled();
  });

  it("saves a finished org-only run for the org with what it read, then serves it", async () => {
    const { shared } = await hashes();
    let saved: DataProgramRunRow | null = null;
    storeMocks.getActiveRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared && !saved
          ? makeRun({
              id: "dpr_queued",
              status: "queued",
              executionId: "exec_shared",
              rowsJson: null,
              startedAt: Date.now() - 5_000,
            })
          : null,
    );
    storeMocks.updateDataProgramRun.mockImplementation(
      async (id: string, update: Partial<DataProgramRunRow>) => {
        saved = makeRun({ ...update, id });
        return true;
      },
    );
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) => (hash === shared ? saved : null),
    );
    const queue = mockQueue(makeExecution());
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(storeMocks.updateDataProgramRun).toHaveBeenCalledWith(
      "dpr_queued",
      expect.objectContaining({
        status: "succeeded",
        credentialUsesJson: JSON.stringify([orgToken]),
        onlyIfActive: true,
      }),
    );
    expect(queue.discardSandboxExecutionOutput).toHaveBeenCalledWith(
      "exec_shared",
    );
    expect(result).toMatchObject({
      ok: true,
      stale: false,
      cacheHit: true,
      runId: "dpr_queued",
      rows: [{ landed: 1 }],
    });
    expect(queue.enqueueSandboxExecution).not.toHaveBeenCalled();
  });

  it.each([
    [
      "read a personal credential",
      makeExecution({
        credentialUsesJson: JSON.stringify([
          {
            kind: "stored",
            key: "GITHUB_TOKEN",
            scope: "user",
            scopeId: VIEWER,
          },
        ]),
      }),
    ],
    [
      "called a bridge tool the org can't share",
      makeExecution({
        bridgeToolsUsed: ["provider-api-request", "web-request"],
      }),
    ],
    [
      "ran without the shared read policy",
      makeExecution({ credentialPolicy: null }),
    ],
    ["ran for another org", makeExecution({ orgId: "org_2" })],
  ])(
    "never keeps a run for the org that %s, and the viewer queues their own",
    async (_label, execution) => {
      const { shared, viewer } = await hashes();
      let refused = false;
      storeMocks.getActiveRun.mockImplementation(
        async (_id: string, hash: string) =>
          hash === shared && !refused
            ? makeRun({
                id: "dpr_queued",
                status: "queued",
                executionId: "exec_shared",
                rowsJson: null,
              })
            : null,
      );
      storeMocks.updateDataProgramRun.mockImplementation(async () => {
        refused = true;
        return true;
      });
      storeMocks.getLatestSharedRunRefusal.mockImplementation(async () =>
        refused
          ? makeRun({
              status: "failed",
              errorCode: "not_shareable",
              finishedAt: Date.now(),
            })
          : null,
      );
      const queue = mockQueue(execution);
      const { runDataProgram } = await loadExecute();

      await runDataProgram({
        programId: PROGRAM_ID,
        ctx: { userEmail: VIEWER, orgId: ORG },
        triggeredBy: "panel_view",
      });

      expect(storeMocks.updateDataProgramRun).toHaveBeenCalledWith(
        "dpr_queued",
        expect.objectContaining({
          status: "failed",
          errorCode: "not_shareable",
          onlyIfActive: true,
        }),
      );
      expect(storeMocks.updateDataProgramRun).not.toHaveBeenCalledWith(
        "dpr_queued",
        expect.objectContaining({ status: "succeeded" }),
      );
      expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);
      expect(
        queue.enqueueSandboxExecution.mock.calls[0]?.[0].credentialPolicy,
      ).toBeUndefined();
      expect(storeMocks.recordDataProgramRun).toHaveBeenCalledWith(
        expect.objectContaining({ paramsHash: viewer, status: "queued" }),
      );
    },
  );

  it("records a shareable run that failed as a shared failure, retried after the refresh interval", async () => {
    const { shared } = await hashes();
    storeMocks.getActiveRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? makeRun({
              id: "dpr_queued",
              status: "queued",
              executionId: "exec_shared",
              rowsJson: null,
            })
          : null,
    );
    mockQueue(
      makeExecution({
        status: "failed",
        stdout: "",
        stderr: "Error: GitHub said no",
      }),
    );
    const { runDataProgram } = await loadExecute();

    await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(storeMocks.updateDataProgramRun).toHaveBeenCalledWith(
      "dpr_queued",
      expect.objectContaining({
        status: "failed",
        errorCode: "shared_run_failed",
        onlyIfActive: true,
      }),
    );
  });

  it("gives a viewer whose own credentials differ their own queued run, never the org's", async () => {
    const { shared, viewer } = await hashes();
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? sharedRun({ startedAt: STALE_AT, finishedAt: STALE_AT })
          : null,
    );
    credentialMocks.resolveCredentialDetailed.mockResolvedValue({
      value: "personal",
      scope: "user",
      scopeId: VIEWER,
    });
    const queue = mockQueue();
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).not.toMatchObject({ rows: [{ shared: true }] });
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);
    expect(
      queue.enqueueSandboxExecution.mock.calls[0]?.[0].credentialPolicy,
    ).toBeUndefined();
    expect(storeMocks.recordDataProgramRun).toHaveBeenCalledWith(
      expect.objectContaining({ paramsHash: viewer }),
    );
  });

  it("queues at most one shared run for a forced refresh", async () => {
    const { shared } = await hashes();
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared ? sharedRun() : null,
    );
    const queue = mockQueue(makeExecution({ status: "queued" }));
    const { runDataProgram } = await loadExecute();

    const first = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "manual_refresh",
      forceRefresh: true,
    });
    expect(first).toMatchObject({
      ok: true,
      stale: true,
      refreshPending: true,
      rows: [{ shared: true }],
    });

    storeMocks.getActiveRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? makeRun({
              id: "dpr_queued",
              status: "queued",
              executionId: "exec_1",
              rowsJson: null,
            })
          : null,
    );
    await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: OWNER, orgId: ORG },
      triggeredBy: "manual_refresh",
      forceRefresh: true,
    });
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);
  });

  it("queues a new shared run when the program was saved after the last one, and runs nothing once it's archived", async () => {
    const { shared } = await hashes();
    storeMocks.getDataProgram.mockResolvedValue(
      makeProgram({ background: true, updatedAt: new Date().toISOString() }),
    );
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? sharedRun({
              startedAt: Date.now() - 60_000,
              finishedAt: Date.now() - 59_000,
            })
          : null,
    );
    const queue = mockQueue();
    const { runDataProgram } = await loadExecute();

    const saved = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });
    expect(saved).toMatchObject({
      ok: true,
      stale: true,
      refreshPending: true,
    });
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);

    storeMocks.getDataProgram.mockResolvedValue(
      makeProgram({
        background: true,
        archivedAt: new Date().toISOString(),
      }),
    );
    const archived = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });
    expect(archived).toMatchObject({ ok: false, error: { code: "archived" } });
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);
  });

  it("sends a viewer with their own key to their own run, which reports the refresh they queued", async () => {
    const { shared, viewer } = await hashes();
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? sharedRun({ startedAt: STALE_AT, finishedAt: STALE_AT })
          : hash === viewer
            ? makeRun({ id: "dpr_own", rowsJson: JSON.stringify([{ own: 1 }]) })
            : null,
    );
    storeMocks.getActiveRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === viewer
          ? makeRun({
              id: "dpr_own_queued",
              status: "queued",
              executionId: "exec_own",
              rowsJson: null,
            })
          : null,
    );
    credentialMocks.resolveCredentialDetailed.mockResolvedValue({
      value: "personal",
      scope: "user",
      scopeId: VIEWER,
    });
    const queue = mockQueue(null, makeExecution({ status: "running" }));
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({
      ok: true,
      stale: true,
      refreshPending: true,
      rows: [{ own: 1 }],
    });
    expect(queue.enqueueSandboxExecution).not.toHaveBeenCalled();
  });

  it("answers with the org run's failure and its last rows when the org's last refresh failed", async () => {
    const { shared } = await hashes();
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? sharedRun({
              startedAt: Date.now() - 20_000,
              finishedAt: Date.now() - 19_000,
            })
          : null,
    );
    const failedRun = makeRun({
      status: "failed",
      errorCode: "shared_run_failed",
      errorMessage: "program_error",
      startedAt: Date.now() - 10_000,
      finishedAt: Date.now() - 9_000,
    });
    storeMocks.getLatestFinishedRunOutcome.mockImplementation(
      async (_id: string, hash: string) => (hash === shared ? failedRun : null),
    );
    const queue = mockQueue();
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "program_error" },
      lastGoodRun: { rows: [{ shared: true }] },
    });

    failedRun.errorMessage = "Error: token ghp_secret rejected";
    const unreadable = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });
    expect(unreadable).toMatchObject({
      ok: false,
      error: { code: "sandbox_error" },
    });
    expect(JSON.stringify(unreadable)).not.toContain("ghp_secret");
    expect(queue.enqueueSandboxExecution).not.toHaveBeenCalled();
  });

  it("records the org's queued run as starting when the program was read, not after", async () => {
    const { shared } = await hashes();
    vi.useFakeTimers({ now: 1_000_000, toFake: ["Date"] });
    storeMocks.getDataProgram.mockImplementation(async () => {
      vi.setSystemTime(1_005_000);
      return makeProgram({ background: true });
    });
    mockQueue();
    const { runDataProgram } = await loadExecute();

    await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(storeMocks.recordDataProgramRun).toHaveBeenCalledWith(
      expect.objectContaining({ paramsHash: shared, startedAt: 1_000_000 }),
    );
  });

  it("queues a new org run when the one in flight started before the program was saved", async () => {
    const { shared } = await hashes();
    storeMocks.getDataProgram.mockResolvedValue(
      makeProgram({
        background: true,
        updatedAt: new Date(Date.now() - 1_000).toISOString(),
      }),
    );
    storeMocks.getActiveRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? makeRun({
              id: "dpr_before_save",
              status: "queued",
              executionId: "exec_before_save",
              rowsJson: null,
              startedAt: Date.now() - 5_000,
            })
          : null,
    );
    const queue = mockQueue(makeExecution({ status: "running" }));
    const { runDataProgram } = await loadExecute();

    await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);
    expect(storeMocks.recordDataProgramRun).toHaveBeenCalledWith(
      expect.objectContaining({ paramsHash: shared, status: "queued" }),
    );
  });

  it("tries the org run again after a save, whatever the credentials the run before it read", async () => {
    const { shared } = await hashes();
    storeMocks.getDataProgram.mockResolvedValue(
      makeProgram({
        background: true,
        updatedAt: new Date(Date.now() - 1_000).toISOString(),
      }),
    );
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? sharedRun({
              startedAt: Date.now() - 60_000,
              finishedAt: Date.now() - 59_000,
            })
          : null,
    );
    credentialMocks.resolveCredentialDetailed.mockResolvedValue({
      value: "personal",
      scope: "user",
      scopeId: VIEWER,
    });
    const queue = mockQueue();
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).not.toMatchObject({ rows: [{ shared: true }] });
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledWith(
      expect.objectContaining({ credentialPolicy: SHARED_READ_POLICY }),
    );
    expect(storeMocks.recordDataProgramRun).toHaveBeenCalledWith(
      expect.objectContaining({ paramsHash: shared }),
    );
  });

  it("keeps the request's allowed actions on the org's queued run and a viewer's own", async () => {
    const queue = mockQueue();
    const { runDataProgram } = await loadExecute();
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const allowed = { run: { allowedActionNames: ["list-repos"] } };

    await runWithRequestContext(
      { userEmail: VIEWER, orgId: ORG, ...allowed },
      () =>
        runDataProgram({
          programId: PROGRAM_ID,
          ctx: { userEmail: VIEWER, orgId: ORG },
          triggeredBy: "panel_view",
        }),
    );
    await runWithRequestContext({ userEmail: VIEWER, ...allowed }, () =>
      runDataProgram({
        programId: PROGRAM_ID,
        ctx: { userEmail: VIEWER, orgId: null },
        triggeredBy: "panel_view",
      }),
    );

    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(2);
    expect(queue.enqueueSandboxExecution).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        credentialPolicy: SHARED_READ_POLICY,
        allowedActionNames: ["list-repos"],
      }),
    );
    expect(queue.enqueueSandboxExecution).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        orgId: null,
        allowedActionNames: ["list-repos"],
      }),
    );
  });

  it("retires an org run whose sandbox execution is gone and queues a new one", async () => {
    const { shared } = await hashes();
    let retired = false;
    storeMocks.getActiveRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared && !retired
          ? makeRun({
              id: "dpr_lost",
              status: "queued",
              executionId: "exec_lost",
              rowsJson: null,
            })
          : null,
    );
    storeMocks.updateDataProgramRun.mockImplementation(async () => {
      retired = true;
      return true;
    });
    const queue = mockQueue(null);
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(storeMocks.updateDataProgramRun).toHaveBeenCalledWith(
      "dpr_lost",
      expect.objectContaining({
        status: "failed",
        errorCode: "sandbox_error",
        onlyIfActive: true,
      }),
    );
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      ok: false,
      error: { code: "background_pending" },
    });
  });

  it("queues nothing and reports no refresh while the org's queued run can't be checked", async () => {
    const { shared } = await hashes();
    storeMocks.getActiveRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? makeRun({
              id: "dpr_queued",
              status: "queued",
              executionId: "exec_shared",
              rowsJson: null,
            })
          : null,
    );
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? sharedRun({ startedAt: STALE_AT, finishedAt: STALE_AT })
          : null,
    );
    const queue = mockQueue();
    queue.getSandboxExecutionInternal.mockRejectedValue(new Error("db down"));
    const { runDataProgram } = await loadExecute();

    const withRows = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });
    expect(withRows).toMatchObject({
      ok: true,
      stale: true,
      rows: [{ shared: true }],
    });
    expect(withRows).not.toHaveProperty("refreshPending");

    storeMocks.getLatestSuccessfulRun.mockResolvedValue(null);
    const withoutRows = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });
    expect(withoutRows).toMatchObject({
      ok: false,
      error: { code: "sandbox_error" },
    });
    expect(queue.enqueueSandboxExecution).not.toHaveBeenCalled();
  });

  it("serves a viewer their own queued Refresh before the org's rows, for as long as it can still be running", async () => {
    const { shared, viewer } = await hashes();
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? sharedRun()
          : hash === viewer
            ? makeRun({
                id: "dpr_own",
                rowsJson: JSON.stringify([{ own: 1 }]),
                startedAt: STALE_AT,
                finishedAt: STALE_AT,
              })
            : null,
    );
    let ownStartedAt = Date.now();
    storeMocks.getActiveRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === viewer
          ? makeRun({
              id: "dpr_own_queued",
              status: "queued",
              executionId: "exec_own",
              rowsJson: null,
              startedAt: ownStartedAt,
            })
          : null,
    );
    const queue = mockQueue(null, makeExecution({ status: "running" }));
    const { runDataProgram } = await loadExecute();

    const pending = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });
    expect(pending).toMatchObject({
      ok: true,
      refreshPending: true,
      rows: [{ own: 1 }],
    });
    expect(queue.getSandboxExecutionForOwner).toHaveBeenCalledTimes(1);

    ownStartedAt = Date.now() - 11 * 60_000;
    const fromOrg = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });
    expect(fromOrg).toMatchObject({
      ok: true,
      stale: false,
      rows: [{ shared: true }],
    });
    expect(queue.getSandboxExecutionForOwner).toHaveBeenCalledTimes(1);
  });

  it("lets a Refresh after the org's run failed queue the org's run again", async () => {
    const { shared } = await hashes();
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? sharedRun({ startedAt: STALE_AT, finishedAt: STALE_AT })
          : null,
    );
    const failedRun = makeRun({
      status: "failed",
      errorCode: "shared_run_failed",
      errorMessage: "program_error",
      startedAt: Date.now() - 10_000,
      finishedAt: Date.now() - 9_000,
    });
    storeMocks.getLatestFinishedRunOutcome.mockImplementation(
      async (_id: string, hash: string) => (hash === shared ? failedRun : null),
    );
    storeMocks.getLatestSharedRunRefusal.mockResolvedValue(failedRun);
    const queue = mockQueue();
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "manual_refresh",
      forceRefresh: true,
    });

    expect(result).toMatchObject({
      ok: true,
      stale: true,
      refreshPending: true,
      rows: [{ shared: true }],
    });
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledWith(
      expect.objectContaining({ credentialPolicy: SHARED_READ_POLICY }),
    );
  });

  it("tries the org's run again once a failure's wait is over for a viewer with none of its rows", async () => {
    storeMocks.getDataProgram.mockResolvedValue(
      makeProgram({ background: true, refreshMode: "manual" }),
    );
    const { shared } = await hashes();
    const failedRun = makeRun({
      status: "failed",
      errorCode: "shared_run_failed",
      errorMessage: "program_error",
      startedAt: Date.now() - 10 * 60_000,
      finishedAt: Date.now() - 10 * 60_000,
    });
    storeMocks.getLatestFinishedRunOutcome.mockImplementation(
      async (_id: string, hash: string) => (hash === shared ? failedRun : null),
    );
    storeMocks.getLatestSharedRunRefusal.mockResolvedValue(failedRun);
    const queue = mockQueue();
    const { runDataProgram } = await loadExecute();

    await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(queue.enqueueSandboxExecution).toHaveBeenCalledTimes(1);
    expect(queue.enqueueSandboxExecution).toHaveBeenCalledWith(
      expect.objectContaining({ credentialPolicy: SHARED_READ_POLICY }),
    );
  });

  it("keeps a viewer waiting on the org's run in flight even after a refusal for other params", async () => {
    const { shared } = await hashes();
    storeMocks.getLatestSuccessfulRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? sharedRun({ startedAt: STALE_AT, finishedAt: STALE_AT })
          : null,
    );
    storeMocks.getActiveRun.mockImplementation(
      async (_id: string, hash: string) =>
        hash === shared
          ? makeRun({
              id: "dpr_queued",
              status: "queued",
              executionId: "exec_shared",
              rowsJson: null,
            })
          : null,
    );
    storeMocks.getLatestSharedRunRefusal.mockResolvedValue(
      makeRun({
        status: "failed",
        errorCode: "not_shareable",
        finishedAt: Date.now(),
      }),
    );
    const queue = mockQueue(makeExecution({ status: "running" }));
    const { runDataProgram } = await loadExecute();

    const result = await runDataProgram({
      programId: PROGRAM_ID,
      ctx: { userEmail: VIEWER, orgId: ORG },
      triggeredBy: "panel_view",
    });

    expect(result).toMatchObject({
      ok: true,
      stale: true,
      refreshPending: true,
      rows: [{ shared: true }],
    });
    expect(queue.enqueueSandboxExecution).not.toHaveBeenCalled();
  });
});
