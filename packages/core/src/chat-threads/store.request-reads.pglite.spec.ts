import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

const statements = vi.hoisted(() => [] as string[]);

vi.mock("../db/request-telemetry.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../db/request-telemetry.js")>();
  return {
    ...actual,
    recordDatabaseQueryResult: (sql: string, rowsReturned: number) => {
      statements.push(sql);
      actual.recordDatabaseQueryResult(sql, rowsReturned);
    },
  };
});

const { closeDbExec } = await import("../db/client.js");
const { runWithRequestContext } = await import("../server/request-context.js");
const { createRequestMemo } = await import("../server/request-memo.js");
const {
  createThread,
  ensureChatThreadTables,
  getThread,
  registerChatThreadsShareable,
  resolveThreadAccess,
  setThreadPinned,
} = await import("./store.js");

const ownerEmail = "owner@example.test";

function threadRowReads(): number {
  return statements.filter((sql) =>
    /SELECT id, owner_email, title,[\s\S]*FROM chat_threads WHERE id = \?/.test(
      sql,
    ),
  ).length;
}

function inRequest<T>(run: () => Promise<T>): Promise<T> {
  return runWithRequestContext(
    { userEmail: ownerEmail, requestMemo: createRequestMemo() },
    run,
  );
}

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("DATABASE_URL", "pglite:memory://");
  registerChatThreadsShareable();
  await ensureChatThreadTables();
});

afterAll(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
});

beforeEach(() => {
  statements.length = 0;
});

it("reads a thread row once per request until that request writes the thread", async () => {
  await createThread(ownerEmail, { id: "thread-read-once" });
  statements.length = 0;

  await inRequest(async () => {
    expect((await getThread("thread-read-once"))?.pinnedAt).toBeNull();
    await getThread("thread-read-once");
    await resolveThreadAccess(ownerEmail, "thread-read-once", "owner");
    expect(threadRowReads()).toBe(1);

    await setThreadPinned("thread-read-once", true, { ownerEmail });
    expect((await getThread("thread-read-once"))?.pinnedAt).toEqual(
      expect.any(Number),
    );
    expect(threadRowReads()).toBe(2);
  });

  await inRequest(() => getThread("thread-read-once"));
  expect(threadRowReads()).toBe(3);
});

it("sees a thread the same request creates after reading it as missing", async () => {
  await inRequest(async () => {
    expect(await getThread("thread-created-later")).toBeNull();
    await createThread(ownerEmail, { id: "thread-created-later" });
    expect((await getThread("thread-created-later"))?.id).toBe(
      "thread-created-later",
    );
  });
});
