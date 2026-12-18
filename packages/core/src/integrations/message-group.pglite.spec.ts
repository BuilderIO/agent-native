import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import type { DbExec } from "../db/client.js";
import type { IncomingMessage } from "./types.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
const connection = {
  dropAfterNextCommit: false,
  staysDown: false,
  down: false,
};

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => ({
    execute: async (input: string | { sql: string; args?: unknown[] }) => {
      if (connection.down) throw new Error("connection lost");
      if (typeof input === "string") {
        await pglite.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const args = (input.args ?? []) as unknown[];
      if (/^\s*(SELECT|WITH)\b|\bRETURNING\b/i.test(input.sql)) {
        const rows = await pglite.prepare(input.sql).all(...args);
        return { rows, rowsAffected: 0 };
      }
      const { changes } = await pglite.prepare(input.sql).run(...args);
      return { rows: [], rowsAffected: changes };
    },
    transaction: async <T>(fn: (tx: DbExec) => Promise<T>): Promise<T> => {
      const statements: string[] = [];
      const result = await pglite.transaction((tx) =>
        fn({
          ...tx,
          execute: (input) => {
            if (typeof input !== "string") statements.push(input.sql);
            return tx.execute(input);
          },
        }),
      );
      const foldsTasks = statements.some((sql) =>
        /payload = \?\s+WHERE id = \? AND status = 'pending'/.test(sql),
      );
      if (foldsTasks && connection.dropAfterNextCommit) {
        connection.dropAfterNextCommit = false;
        connection.down = connection.staysDown;
        throw new Error("connection lost after COMMIT");
      }
      return result;
    },
  }),
}));

const {
  absorbPendingTasksIntoTask,
  claimPendingTask,
  ensurePendingTasksTable,
  getNextPendingTaskForThread,
  getPendingTask,
  insertPendingTask,
  markTaskRetryable,
} = await import("./pending-tasks-store.js");
const { collectMessageGroup, MessageGroupStateUnknownError } =
  await import("./message-group.js");
const { telegramAdapter } = await import("./adapters/telegram.js");

const THREAD = "chat:4242";
const instant = async () => {};
const savePayload = (incoming: IncomingMessage) => JSON.stringify({ incoming });

beforeAll(async () => {
  pglite = await createTestPglite();
  await ensurePendingTasksTable();
});

afterAll(async () => {
  await pglite.close();
});

beforeEach(async () => {
  Object.assign(connection, {
    dropAfterNextCommit: false,
    staysDown: false,
    down: false,
  });
  await pglite.exec("DELETE FROM integration_pending_tasks");
});

async function telegramMessage(
  messageId: number,
  message: Record<string, unknown>,
) {
  const incoming = await telegramAdapter().parseIncomingMessage({
    context: {
      __rawBody: {
        update_id: messageId,
        message: {
          message_id: messageId,
          date: 1_700_000_000,
          chat: { id: 4242, type: "private" },
          from: { id: 99, first_name: "QA" },
          ...message,
        },
      },
    },
  } as unknown as H3Event);
  if (!incoming) throw new Error("Telegram update was not parsed");
  return incoming;
}

function albumPhoto(messageId: number, caption?: string, group = "13579") {
  return telegramMessage(messageId, {
    media_group_id: group,
    ...(caption ? { caption } : {}),
    photo: [{ file_id: `photo-${messageId}`, width: 1280, height: 853 }],
  });
}

async function queue(
  id: string,
  incoming: Awaited<ReturnType<typeof telegramMessage>>,
) {
  await insertPendingTask({
    id,
    platform: "telegram",
    externalThreadId: incoming.externalThreadId,
    payload: JSON.stringify({ incoming }),
    ownerEmail: "dispatch+qa@integration.local",
    externalEventKey: `telegram:${incoming.externalThreadId}:${incoming.platformContext.messageId}`,
  });
}

async function claimed(id: string) {
  const task = await claimPendingTask(id);
  if (!task) throw new Error(`task ${id} could not be claimed`);
  return task;
}

async function stored(id: string) {
  const task = await getPendingTask(id);
  if (!task) throw new Error(`task ${id} is missing`);
  return task;
}

function incomingOf(task: { payload: string }) {
  return (JSON.parse(task.payload) as { incoming: IncomingMessage }).incoming;
}

describe("Telegram albums in the integration task queue", () => {
  it("folds a three-photo album into the first task and leaves other messages queued", async () => {
    await queue("album-1", await albumPhoto(10));
    await queue("album-2", await albumPhoto(11, "receipts for March"));
    await queue("album-3", await albumPhoto(12));
    await queue("other-album", await albumPhoto(13, undefined, "24680"));
    await queue("text", await telegramMessage(14, { text: "and one more" }));
    await queue("other-scope", {
      ...(await albumPhoto(15, "separate account")),
      integrationScopeId: "another-installation",
    });
    const delivery = JSON.stringify({
      kind: "response-delivery",
      incoming: await albumPhoto(16, "already answered"),
      message: { text: "sent" },
    });
    await insertPendingTask({
      id: "retry-delivery",
      platform: "telegram",
      externalThreadId: THREAD,
      payload: delivery,
      ownerEmail: "dispatch+qa@integration.local",
    });

    const leader = await claimed("album-1");
    expect(await claimPendingTask("album-2")).toBeNull();

    const merged = await collectMessageGroup(
      leader,
      incomingOf(leader),
      telegramAdapter(),
      savePayload,
      { sleep: instant },
    );

    expect(merged?.text).toBe("receipts for March");
    expect(merged?.files?.map((file) => file.id)).toEqual([
      "photo-10",
      "photo-11",
      "photo-12",
    ]);
    expect((await getPendingTask("album-2"))?.status).toBe("completed");
    expect((await getPendingTask("album-3"))?.status).toBe("completed");
    expect((await getPendingTask("album-2"))?.payload).toBe("{}");
    expect((await getPendingTask("other-album"))?.status).toBe("pending");
    expect((await stored("other-scope")).status).toBe("pending");
    expect((await stored("retry-delivery")).payload).toBe(delivery);
    expect((await getPendingTask("text"))?.status).toBe("pending");
    expect(await claimPendingTask("album-2")).toBeNull();
    expect(await claimPendingTask("album-3")).toBeNull();
    expect((await getNextPendingTaskForThread("telegram", THREAD))?.id).toBe(
      "other-album",
    );
    expect(
      incomingOf(await stored("album-1")).files?.map((file) => file.id),
    ).toEqual(["photo-10", "photo-11", "photo-12"]);
  });

  it("folds an album without a caption into one message of files", async () => {
    await queue("album-1", await albumPhoto(20));
    await queue("album-2", await albumPhoto(21));
    const leader = await claimed("album-1");

    const merged = await collectMessageGroup(
      leader,
      incomingOf(leader),
      telegramAdapter(),
      savePayload,
      { sleep: instant },
    );

    expect(merged?.text).toBe("");
    expect(merged?.files?.map((file) => file.id)).toEqual([
      "photo-20",
      "photo-21",
    ]);
    expect((await getPendingTask("album-2"))?.status).toBe("completed");
  });

  it("waits for album updates that are still arriving", async () => {
    await queue("album-1", await albumPhoto(30));
    const leader = await claimed("album-1");
    let polls = 0;

    const merged = await collectMessageGroup(
      leader,
      incomingOf(leader),
      telegramAdapter(),
      savePayload,
      {
        sleep: async () => {
          polls += 1;
          if (polls === 1) await queue("album-2", await albumPhoto(31, "both"));
          if (polls === 3) await queue("album-3", await albumPhoto(32));
        },
      },
    );

    expect(merged?.text).toBe("both");
    expect(merged?.files?.map((file) => file.id)).toEqual([
      "photo-30",
      "photo-31",
      "photo-32",
    ]);
  });

  it("stops waiting after the longest wait even if updates keep arriving", async () => {
    await queue("album-1", await albumPhoto(40));
    const leader = await claimed("album-1");
    let next = 41;

    const merged = await collectMessageGroup(
      leader,
      incomingOf(leader),
      telegramAdapter(),
      savePayload,
      {
        maxWaitMs: 1_000,
        sleep: async () => {
          await queue(`album-${next}`, await albumPhoto(next));
          next += 1;
        },
      },
    );

    expect(merged?.files).toHaveLength(6);
  });

  it("returns null for a single photo of an album and for a normal message", async () => {
    await queue("album-1", await albumPhoto(50, "just one"));
    await queue("text", await telegramMessage(51, { text: "hello" }));
    const leader = await claimed("album-1");
    expect(
      await collectMessageGroup(
        leader,
        incomingOf(leader),
        telegramAdapter(),
        savePayload,
        {
          sleep: instant,
        },
      ),
    ).toBeNull();
    expect((await getPendingTask("text"))?.status).toBe("pending");

    const sleep = vi.fn(instant);
    const text = await stored("text");
    expect(
      await collectMessageGroup(
        text,
        incomingOf(text),
        telegramAdapter(),
        savePayload,
        {
          sleep,
        },
      ),
    ).toBeNull();
    expect(sleep).not.toHaveBeenCalled();
  });

  it("rejects a stale claim even if the next worker took all remaining photos", async () => {
    await queue("album-1", await albumPhoto(50));
    await queue("album-2", await albumPhoto(51));
    const first = await claimed("album-1");
    await markTaskRetryable(first.id, "interrupted");
    const next = await claimed(first.id);
    await collectMessageGroup(
      next,
      incomingOf(next),
      telegramAdapter(),
      savePayload,
      { sleep: instant },
    );
    await expect(
      collectMessageGroup(
        first,
        incomingOf(first),
        telegramAdapter(),
        savePayload,
        { sleep: instant },
      ),
    ).rejects.toThrow("no longer processing");
  });

  it("does not requeue a successor after a failed album read-back", async () => {
    await queue("album-1", await albumPhoto(55));
    const first = await claimed("album-1");
    await markTaskRetryable(first.id, "interrupted");
    const next = await claimed(first.id);
    await markTaskRetryable(first.id, "read-back failed", {
      expectedAttempts: first.attempts,
    });
    expect(await stored(next.id)).toEqual(next);
    await markTaskRetryable(next.id, "read-back failed", {
      expectedAttempts: next.attempts,
    });
    expect((await stored(next.id)).status).toBe("pending");
  });

  it("takes a queued task only once", async () => {
    await queue("album-1", await albumPhoto(60));
    await queue("album-2", await albumPhoto(61));
    const leader = await claimed("album-1");
    const payload = vi.fn(() => savePayload(incomingOf({ payload: "{}" })));
    expect(
      await absorbPendingTasksIntoTask(leader, ["album-2"], payload),
    ).toEqual(["album-2"]);
    const savedPayload = (await stored("album-1")).payload;
    expect(
      await absorbPendingTasksIntoTask(leader, ["album-2"], payload),
    ).toEqual([]);
    expect(payload).toHaveBeenCalledTimes(1);
    expect((await stored("album-1")).payload).toBe(savedPayload);
  });

  it("keeps a saved album intact on retry when a late item arrives", async () => {
    await queue("album-1", await albumPhoto(10, "first"));
    await queue("album-2", await albumPhoto(12, "last"));
    const leader = await claimed("album-1");
    await collectMessageGroup(
      leader,
      incomingOf(leader),
      telegramAdapter(),
      savePayload,
      { sleep: instant },
    );
    await queue("late", await albumPhoto(11, "middle"));
    const retry = await stored("album-1");
    const merged = await collectMessageGroup(
      retry,
      incomingOf(retry),
      telegramAdapter(),
      savePayload,
      { sleep: instant },
    );
    expect(merged).toBeNull();
    expect((await stored("late")).status).toBe("pending");
    expect(incomingOf(await stored("album-1"))).toMatchObject({
      text: "first\n\nlast",
      platformContext: { mediaGroupMessageIds: [10, 12] },
    });
  });

  it("leaves the album queued when the merged message cannot be saved", async () => {
    await queue("album-1", await albumPhoto(70));
    await queue("album-2", await albumPhoto(71, "both pages"));
    await queue("album-3", await albumPhoto(72));
    const leader = await claimed("album-1");
    const queuedPayload = (await stored("album-2")).payload;

    await expect(
      collectMessageGroup(
        leader,
        incomingOf(leader),
        telegramAdapter(),
        (merged) =>
          JSON.stringify({
            incoming: {
              ...merged,
              text: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg",
            },
          }),
        { sleep: instant },
      ),
    ).rejects.toThrow();

    expect((await stored("album-2")).status).toBe("pending");
    expect((await stored("album-2")).payload).toBe(queuedPayload);
    expect((await stored("album-3")).status).toBe("pending");
    expect(
      incomingOf(await stored("album-1")).files?.map((file) => file.id),
    ).toEqual(["photo-70"]);
  });

  it("leaves the album queued when the task is no longer processing", async () => {
    await queue("album-1", await albumPhoto(80));
    await queue("album-2", await albumPhoto(81));
    const leader = await claimed("album-1");
    await pglite.exec(
      "UPDATE integration_pending_tasks SET status = 'pending' WHERE id = 'album-1'",
    );

    await expect(
      collectMessageGroup(
        leader,
        incomingOf(leader),
        telegramAdapter(),
        savePayload,
        { sleep: instant },
      ),
    ).rejects.toThrow("no longer processing");

    expect((await stored("album-2")).status).toBe("pending");
    expect(
      incomingOf(await stored("album-1")).files?.map((file) => file.id),
    ).toEqual(["photo-80"]);
  });

  it("rolls back when another worker reclaims the album before the save", async () => {
    await queue("album-1", await albumPhoto(80));
    await queue("album-2", await albumPhoto(81));
    const leader = await claimed("album-1");
    await pglite.exec(
      "UPDATE integration_pending_tasks SET attempts = attempts + 1 WHERE id = 'album-1'",
    );

    await expect(
      collectMessageGroup(
        leader,
        incomingOf(leader),
        telegramAdapter(),
        savePayload,
        { sleep: instant },
      ),
    ).rejects.toThrow("no longer processing");
    expect((await stored("album-2")).status).toBe("pending");
    expect((await stored("album-1")).payload).toBe(leader.payload);
  });

  it("folds a mixed album of photos and videos with every file in order", async () => {
    await queue("album-1", await albumPhoto(90));
    await queue(
      "album-2",
      await telegramMessage(91, {
        media_group_id: "13579",
        video: {
          file_id: "video-91",
          file_name: "walkthrough.mp4",
          mime_type: "video/mp4",
        },
      }),
    );
    await queue("album-3", await albumPhoto(92, "front and back"));
    const leader = await claimed("album-1");

    const merged = await collectMessageGroup(
      leader,
      incomingOf(leader),
      telegramAdapter(),
      savePayload,
      { sleep: instant },
    );

    expect(merged?.text).toBe("front and back");
    expect(merged?.files?.map((file) => [file.id, file.mimetype])).toEqual([
      ["photo-90", "image/jpeg"],
      ["video-91", "video/mp4"],
      ["photo-92", "image/jpeg"],
    ]);
  });
  it("answers with the saved album when the connection drops right after the fold commits", async () => {
    await queue("album-1", await albumPhoto(100));
    await queue("album-2", await albumPhoto(101, "both pages"));
    await queue("album-3", await albumPhoto(102));
    const leader = await claimed("album-1");
    connection.dropAfterNextCommit = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const merged = await collectMessageGroup(
        leader,
        incomingOf(leader),
        telegramAdapter(),
        savePayload,
        { sleep: instant },
      );

      expect(merged?.text).toBe("both pages");
      expect(merged?.files?.map((file) => file.id)).toEqual([
        "photo-100",
        "photo-101",
        "photo-102",
      ]);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("answering with the saved group"),
        expect.objectContaining({ message: "connection lost after COMMIT" }),
      );
    } finally {
      warn.mockRestore();
    }
    expect((await stored("album-2")).status).toBe("completed");
    expect((await stored("album-3")).status).toBe("completed");
  });

  it("reports an unknown album state when the saved album cannot be read back", async () => {
    await queue("album-1", await albumPhoto(110));
    await queue("album-2", await albumPhoto(111));
    const leader = await claimed("album-1");
    connection.dropAfterNextCommit = true;
    connection.staysDown = true;

    const failure = await collectMessageGroup(
      leader,
      incomingOf(leader),
      telegramAdapter(),
      savePayload,
      { sleep: instant },
    ).then(
      () => null,
      (error: unknown) => error,
    );

    expect(failure).toBeInstanceOf(MessageGroupStateUnknownError);
    expect(failure).toMatchObject({
      message: expect.stringContaining("connection lost after COMMIT"),
      cause: expect.objectContaining({
        message: "connection lost after COMMIT",
      }),
    });
    connection.down = false;
    expect(
      incomingOf(await stored("album-1")).files?.map((file) => file.id),
    ).toEqual(["photo-110", "photo-111"]);
  });
});
