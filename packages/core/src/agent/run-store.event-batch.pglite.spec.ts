import { afterAll, beforeAll, expect, it, vi } from "vitest";

const { closeDbExec, getDbExec } = await import("../db/client.js");
const {
  AgentRunEventNotPersistedError,
  ensureRunTables,
  insertRunEvents,
  tryClaimRunSlot,
} = await import("./run-store.js");

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("DATABASE_URL", "pglite:memory://");
  await ensureRunTables();
});

afterAll(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
});

async function claimRun(runId: string) {
  const claim = await tryClaimRunSlot(`thread-${runId}`, runId, undefined, {
    turnId: `turn-${runId}`,
  });
  expect(claim.claimed).toBe(true);
  await getDbExec().execute({
    sql: "UPDATE agent_runs SET last_progress_at = ? WHERE id = ?",
    args: [1, runId],
  });
}

async function runRow(runId: string) {
  const { rows } = await getDbExec().execute({
    sql: "SELECT status, last_progress_at FROM agent_runs WHERE id = ?",
    args: [runId],
  });
  return rows[0] as { status: string; last_progress_at: number | string };
}

async function storedSeqs(runId: string) {
  const { rows } = await getDbExec().execute({
    sql: "SELECT seq FROM agent_run_events WHERE run_id = ? ORDER BY seq",
    args: [runId],
  });
  return rows.map((row) => Number(row.seq));
}

const textEvent = (seq: number) => ({
  seq,
  eventAt: 1_000 + seq,
  eventData: JSON.stringify({ type: "text", text: `chunk ${seq}` }),
});

it("advances last_progress_at in the same write when the batch carries progress", async () => {
  await claimRun("run-carried");

  await insertRunEvents("run-carried", [textEvent(0), textEvent(1)], {
    bumpProgress: true,
  });

  expect(await storedSeqs("run-carried")).toEqual([0, 1]);
  expect(
    Number((await runRow("run-carried")).last_progress_at),
  ).toBeGreaterThan(1);
});

it("leaves last_progress_at alone for a batch without progress", async () => {
  await claimRun("run-plain");

  await insertRunEvents("run-plain", [textEvent(0)]);

  expect(await storedSeqs("run-plain")).toEqual([0]);
  expect(Number((await runRow("run-plain")).last_progress_at)).toBe(1);
});

it("refuses a carried batch for a run that is no longer running", async () => {
  await claimRun("run-ended");
  await getDbExec().execute({
    sql: "UPDATE agent_runs SET status = 'completed' WHERE id = ?",
    args: ["run-ended"],
  });

  const write = insertRunEvents("run-ended", [textEvent(0)], {
    bumpProgress: true,
  });

  await expect(write).rejects.toBeInstanceOf(AgentRunEventNotPersistedError);
  await expect(write).rejects.toMatchObject({ terminalRun: true });
  expect(await storedSeqs("run-ended")).toEqual([]);
  const ended = await runRow("run-ended");
  expect(ended.status).toBe("completed");
  expect(Number(ended.last_progress_at)).toBe(1);
});
