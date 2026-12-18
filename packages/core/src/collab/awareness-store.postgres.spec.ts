import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

const rawClient = {
  execute: async (input: string | { sql: string; args?: unknown[] }) => {
    if (typeof input === "string") {
      await pglite.exec(input);
      return { rows: [], rowsAffected: 0 };
    }
    const result = await pglite.query(input.sql, input.args ?? []);
    return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
  },
};

vi.mock("../db/client.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../db/client.js")>();
  return {
    ...actual,
    getDbExec: () => rawClient,
    getEnclosingTransactionDbExec: () => undefined,
  };
});

const { writeAwarenessRow } = await import("./awareness-store.js");

async function storedRow(docId: string, clientId: number) {
  const { rows } = await pglite.query(
    "SELECT state, client_sequence, cleared FROM _collab_awareness WHERE doc_id = ? AND client_id = ?",
    [docId, clientId],
  );
  return rows[0] as
    | { state: string; client_sequence: string | number; cleared: boolean }
    | undefined;
}

beforeAll(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
});

afterAll(async () => {
  await pglite.close();
});

describe("writeAwarenessRow on Postgres", () => {
  it("accepts a client resuming past its own clear without waiting for the purge", async () => {
    const write = (seq: number, cleared = false) =>
      writeAwarenessRow(
        "doc-resume",
        41,
        cleared ? "" : `{"seq":${seq}}`,
        1_000 + seq,
        seq,
        cleared,
        "owner@example.com",
      );
    for (const seq of [1, 2, 3]) await expect(write(seq)).resolves.toBe(true);
    await expect(write(4, true)).resolves.toBe(true);

    await expect(write(5)).resolves.toBe(true);

    const row = await storedRow("doc-resume", 41);
    expect(row).toMatchObject({ state: '{"seq":5}', cleared: false });
    expect(Number(row?.client_sequence)).toBe(5);
  });

  it("still refuses a write sent before the clear", async () => {
    const write = (seq: number, cleared = false) =>
      writeAwarenessRow(
        "doc-stale",
        42,
        cleared ? "" : `{"seq":${seq}}`,
        1_000 + seq,
        seq,
        cleared,
        "owner@example.com",
      );
    await write(1);
    await write(2);
    await expect(write(3, true)).resolves.toBe(true);

    await expect(write(2)).resolves.toBe(false);
    await expect(write(3)).resolves.toBe(false);

    expect(await storedRow("doc-stale", 42)).toMatchObject({
      state: "",
      cleared: true,
    });
  });

  it("bounds the resume to the usual advance past the clear", async () => {
    await writeAwarenessRow("doc-bound", 44, "{}", 1_000, 1, false, "o@x.test");
    await writeAwarenessRow("doc-bound", 44, "", 1_001, 4, true, "o@x.test");

    await expect(
      writeAwarenessRow("doc-bound", 44, "{}", 1_002, 261, false, "o@x.test"),
    ).resolves.toBe(false);
    await expect(
      writeAwarenessRow("doc-bound", 44, "{}", 1_003, 260, false, "o@x.test"),
    ).resolves.toBe(true);
  });

  it("refuses the owner's in-flight write after the tab's token clear under another actor", async () => {
    const owner = (seq: number) =>
      writeAwarenessRow(
        "doc-token",
        45,
        `{"seq":${seq}}`,
        1_000 + seq,
        seq,
        false,
        "owner@x.test",
        "tab-token-hash",
      );
    await owner(1);
    await owner(2);
    await owner(3);
    await expect(
      writeAwarenessRow(
        "doc-token",
        45,
        "",
        1_005,
        5,
        true,
        "other@x.test",
        "tab-token-hash",
      ),
    ).resolves.toBe(true);

    await expect(owner(4)).resolves.toBe(false);

    expect(await storedRow("doc-token", 45)).toMatchObject({
      state: "",
      cleared: true,
    });
  });

  it("does not let another actor resume over a cleared row", async () => {
    await writeAwarenessRow("doc-actor", 43, "{}", 1_000, 1, false, "a@x.test");
    await writeAwarenessRow("doc-actor", 43, "", 1_001, 2, true, "a@x.test");

    await expect(
      writeAwarenessRow("doc-actor", 43, "{}", 1_002, 3, false, "b@x.test"),
    ).resolves.toBe(false);
  });
});
