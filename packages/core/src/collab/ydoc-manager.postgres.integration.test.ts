import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, expect, it, vi } from "vitest";
import * as Y from "yjs";

import type { DbExec } from "../db/client.js";
import { SCHEMA_SNAPSHOT } from "../db/schema-snapshot.generated.js";

const executorContext = new AsyncLocalStorage<DbExec>();
vi.mock("../db/client.js", () => ({
  isLocalDatabase: () => false,
  isProductionServerlessFunctionRuntime: () => false,
  dbOpTimeoutMs: () => 8_000,
  getEnclosingTransactionDbExec: () => undefined,
  insideDbTransactionCallback: () => false,
  getDbExec: () => {
    const executor = executorContext.getStore();
    if (!executor)
      throw new Error("The integration test has no database scope");
    return executor;
  },
}));
vi.mock("./emitter.js", () => ({ emitCollabUpdate: () => {} }));

const { default: postgres } = await import("postgres");
type Sql = ReturnType<typeof postgres>;

const url = process.env.AGENT_RUN_POSTGRES_TEST_URL;
if (!url)
  throw new Error("A local PostgreSQL integration fixture URL is required");
const schema = `collab_lock_${randomUUID().replaceAll("-", "")}`;
const observer = postgres(url, { max: 1, onnotice: () => {} });
const connect = () =>
  postgres(url, {
    max: 1,
    connection: { search_path: schema },
    onnotice: () => {},
  });
const holder = connect();
const writer = connect();
const peer = connect();

function executor(sql: Pick<Sql, "unsafe">, begin?: Sql["begin"]): DbExec {
  // raw-sql-ok: test adapter forwards framework SQL with separate bound values to its isolated schema.
  const exec: DbExec = {
    async execute(input) {
      if (typeof input !== "string" && !("sql" in input))
        throw new TypeError("Unexpected SQL fragment");
      const query =
        typeof input === "string" ? { sql: input, args: [] } : input;
      const { storeLedgerResult } =
        await import("../db/store-ledger.test-helpers.js");
      const ledger = storeLedgerResult(query.sql);
      if (ledger) return ledger;
      let index = 0;
      const rows = await sql.unsafe(
        query.sql.replace(/\?/g, () => `$${++index}`),
        (query.args ?? []) as never[],
      );
      return { rows: Array.from(rows), rowsAffected: rows.count };
    },
  };
  if (begin) {
    exec.transaction = <T>(fn: (tx: DbExec) => Promise<T>) =>
      begin((tx) => fn(executor(tx))) as Promise<T>;
  }
  return exec;
}

const writerExec = executor(writer, writer.begin.bind(writer));
const peerExec = executor(peer, peer.begin.bind(peer));

async function instance() {
  vi.resetModules();
  return import("./ydoc-manager.js");
}

function storedText(state: string): string {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, new Uint8Array(Buffer.from(state, "base64")));
  return doc.getText("content").toString();
}

async function stored(docId: string): Promise<string> {
  const row = (
    await observer.unsafe(
      `SELECT yjs_state FROM ${schema}._collab_docs WHERE doc_id = $1`,
      [docId],
    )
  ).at(0);
  if (!row) throw new Error(`No stored row for ${docId}`);
  return storedText(String(row.yjs_state));
}

async function backendPid(sql: Sql): Promise<number> {
  const row = (await sql`SELECT pg_backend_pid() AS pid`).at(0);
  if (!row) throw new Error("PostgreSQL fixture backend is unavailable");
  return Number(row.pid);
}

beforeAll(async () => {
  await observer.unsafe(`CREATE SCHEMA ${schema}`);
  await observer.unsafe(`SET search_path TO ${schema}`);
  for (const statement of SCHEMA_SNAPSHOT.statements) {
    if (statement.includes('"_collab_docs"')) await observer.unsafe(statement);
  }
  const manager = await instance();
  await executorContext.run(peerExec, async () => {
    await manager.applyText("lock:seed-table", "ready", "content", "seed");
  });
});

afterAll(async () => {
  await observer.unsafe(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await Promise.all([observer, holder, writer, peer].map((sql) => sql.end()));
});

async function holdRowLock(docId: string) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let locked!: () => void;
  const isLocked = new Promise<void>((resolve) => (locked = resolve));
  const done = holder.begin(async (tx) => {
    await tx`SELECT version FROM _collab_docs WHERE doc_id = ${docId} FOR UPDATE`;
    locked();
    await released;
  });
  await isLocked;
  return { release, done };
}

it("makes a second instance's write wait for the row lock, then saves exactly what it asked for", async () => {
  const docId = "lock:waits";
  const first = await instance();
  const second = await instance();
  await executorContext.run(peerExec, () =>
    first.applyText(docId, "base", "content", "seed"),
  );
  await executorContext.run(writerExec, () => second.getText(docId));
  const writerPid = await backendPid(writer);
  const holderPid = await backendPid(holder);

  const lock = await holdRowLock(docId);
  const write = executorContext.run(writerExec, () =>
    second.applyText(docId, "base restored", "content", "restore"),
  );
  try {
    await expect
      .poll(async () => {
        const row = (
          await observer`SELECT ${holderPid} = ANY(pg_blocking_pids(${writerPid})) AS blocked`
        ).at(0);
        return row?.blocked;
      })
      .toBe(true);
    const waiting = (
      await observer`SELECT query FROM pg_stat_activity WHERE pid = ${writerPid}`
    ).at(0);
    expect(String(waiting?.query)).toMatch(/FOR UPDATE/);
    expect(await stored(docId)).toBe("base");
  } finally {
    lock.release();
    await lock.done;
  }
  await expect(write).resolves.toBe("base restored");
  expect(await stored(docId)).toBe("base restored");
});

it("gives up after the lock wait limit without saving", async () => {
  const docId = "lock:busy";
  const first = await instance();
  const second = await instance();
  await executorContext.run(peerExec, () =>
    first.applyText(docId, "base", "content", "seed"),
  );
  await executorContext.run(writerExec, () => second.getText(docId));

  const lock = await holdRowLock(docId);
  const write = executorContext.run(writerExec, () =>
    second.applyText(docId, "base edited", "content", "agent"),
  );
  try {
    await expect(write).rejects.toBeInstanceOf(second.CollabWriteBusyError);
  } finally {
    lock.release();
    await lock.done;
  }

  expect(await stored(docId)).toBe("base");
});
