import type { CompleteTextOptions } from "@agent-native/core/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { InboxThreadItem } from "../../shared/inbox-threads.js";
import type { EmailMessage } from "../../shared/types.js";

vi.setConfig({ hookTimeout: 60_000, testTimeout: 60_000 });

const mocks = vi.hoisted(() => ({
  completeText: vi.fn(),
  recordUsage: vi.fn(),
  resolveModel: vi.fn(),
  gmailGetThread: vi.fn(),
  getClientsWithErrors: vi.fn(),
}));

vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/server")>()),
  completeText: mocks.completeText,
}));
vi.mock("@agent-native/core/usage", () => ({
  recordUsage: mocks.recordUsage,
}));
vi.mock("./automation-model.js", () => ({
  isUnavailableEngineError: () => false,
  resolveTextAutomationModelSettings: mocks.resolveModel,
}));
vi.mock("./google-api.js", () => ({
  gmailGetThread: mocks.gmailGetThread,
}));
vi.mock("./google-auth.js", () => ({
  getClientsWithErrors: mocks.getClientsWithErrors,
  gmailToEmailMessage: ({
    _accountEmail,
    ...message
  }: EmailMessage & {
    _accountEmail: string;
  }) => ({ ...message, accountEmail: _accountEmail }),
}));

type ListSummaries = typeof import("./list-summaries.js");
type Exec = {
  execute: (q: {
    sql: string;
    args?: unknown[];
  }) => Promise<{ rows: Record<string, unknown>[] }>;
};

let lists: ListSummaries;
let exec: Exec;

const OWNER = "owner@example.com";
const ACCOUNT = "work@example.com";
const HOUR = 60 * 60_000;

beforeEach(async () => {
  vi.stubEnv("DATABASE_URL", "pglite:memory");
  const [{ default: initializeMailDb }, core, listModule] = await Promise.all([
    import("../plugins/db.js"),
    import("@agent-native/core/db"),
    import("./list-summaries.js"),
  ]);
  await initializeMailDb({});
  exec = core.getDbExec() as unknown as Exec;
  lists = listModule;
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.resolveModel.mockResolvedValue({
    engine: "builder",
    model: "gpt-6-luna",
  });
  mocks.getClientsWithErrors.mockResolvedValue({
    clients: [
      { email: "Work@Example.com", accessToken: "token", refreshToken: "" },
    ],
    errors: [],
  });
  mocks.gmailGetThread.mockImplementation(async (_token, threadId) => ({
    messages: [message(threadId, `${threadId}-m1`)],
  }));
  mocks.completeText.mockImplementation(
    async (options: CompleteTextOptions) => {
      const dispatch = options.beforeModelDispatch
        ? await options.beforeModelDispatch(() => true)
        : { started: true };
      if (!dispatch.started) {
        return {
          text: "",
          content: [],
          engine: "builder",
          model: "gpt-6-luna",
        };
      }
      return {
        text: JSON.stringify({
          line: "Ana wants the launch moved",
          points: [],
        }),
        content: [],
        engine: "builder",
        model: "gpt-6-luna",
        usage: { inputTokens: 900, outputTokens: 60 },
      };
    },
  );
});

afterEach(async () => {
  const { closeDbExec } = await import("@agent-native/core/db");
  await closeDbExec();
  Reflect.deleteProperty(globalThis as object, "__agentNativePgliteClients");
  Reflect.deleteProperty(
    globalThis as object,
    "__agentNativePgliteProcessLocks",
  );
  Reflect.deleteProperty(
    globalThis as object,
    "__agentNativePgliteProcessExitCleanupRegistered",
  );
  vi.unstubAllEnvs();
  vi.resetModules();
});

function message(threadId: string, id: string): EmailMessage {
  return {
    id,
    threadId,
    from: { name: "Ana", email: "ana@example.com" },
    to: [{ name: "", email: ACCOUNT }],
    subject: "Launch plan",
    snippet: "Can we move the launch?",
    body: "Can we move the launch to Friday?",
    date: new Date().toISOString(),
    isRead: false,
    isStarred: false,
    isArchived: false,
    isTrashed: false,
    labelIds: ["INBOX"],
  };
}

function item(threadId: string, latestMessageId: string): InboxThreadItem {
  return {
    ...message(threadId, latestMessageId),
    accountEmail: ACCOUNT,
    messageCount: 1,
    unreadCount: 1,
    messageIds: [latestMessageId],
    isAutomated: false,
  };
}

async function inboxThread(
  threadId: string,
  latestMessageId: string,
  latestDate = Date.now(),
) {
  const now = Date.now();
  await exec.execute({
    sql: `INSERT INTO mail_inbox_threads
      (id, owner_email, account_email, thread_id, in_inbox, latest_date,
       latest_message_id, label_ids_json, message_ids_json, synced_at, updated_at)
      VALUES ($1, $2, $3, $4, 1, $5, $6, '["INBOX"]', $7, $8, $8)
      ON CONFLICT (id) DO UPDATE SET latest_message_id = excluded.latest_message_id,
        latest_date = excluded.latest_date`,
    args: [
      `${OWNER}:${ACCOUNT}:${threadId}`,
      OWNER,
      ACCOUNT,
      threadId,
      latestDate,
      latestMessageId,
      JSON.stringify([latestMessageId]),
      now,
    ],
  });
}

function pass() {
  return lists.runListSummaryPass({ deadlineAt: Date.now() + 60_000 });
}

async function lineFor(threadId: string, latestMessageId: string) {
  const result = await lists.addListSummaryLines(OWNER, {
    items: [item(threadId, latestMessageId)],
  });
  return result.items[0]?.summaryLine;
}

async function dueNow(threadId: string) {
  await exec.execute({
    sql: `UPDATE mail_inbox_threads SET summary_retry_at = 0 WHERE thread_id = $1`,
    args: [threadId],
  });
}

describe("list summaries setting", () => {
  it("is unasked until answered, then stays on or off", async () => {
    await expect(lists.readListSummaries(OWNER)).resolves.toEqual({
      status: "unasked",
    });

    await expect(
      lists.writeListSummaries("Owner@Example.com", true),
    ).resolves.toEqual({ status: "on" });
    await expect(lists.readListSummaries(OWNER)).resolves.toEqual({
      status: "on",
    });

    await lists.writeListSummaries(OWNER, false);
    await expect(lists.readListSummaries(OWNER)).resolves.toEqual({
      status: "off",
    });
  });

  it("reports a missing model as soon as they are turned on", async () => {
    mocks.resolveModel.mockResolvedValue({});

    await expect(lists.writeListSummaries(OWNER, true)).resolves.toEqual({
      status: "on",
      blocked: "no_ai_model",
    });
    await expect(lists.readListSummaries(OWNER)).resolves.toEqual({
      status: "on",
      blocked: "no_ai_model",
    });

    mocks.resolveModel.mockResolvedValue({
      engine: "builder",
      model: "gpt-6-luna",
    });
    await expect(lists.readListSummaries(OWNER)).resolves.toEqual({
      status: "on",
    });
  });
});

describe("list summary pass", () => {
  it("sends no email text while list summaries are unasked or off", async () => {
    await inboxThread("t1", "t1-m1");

    await pass();
    await lists.writeListSummaries(OWNER, false);
    await pass();

    expect(mocks.gmailGetThread).not.toHaveBeenCalled();
    expect(mocks.completeText).not.toHaveBeenCalled();
    await expect(lineFor("t1", "t1-m1")).resolves.toBeUndefined();
  });

  it("summarizes new inbox mail and shows the line until a newer message arrives", async () => {
    await lists.writeListSummaries(OWNER, true);
    await inboxThread("t1", "t1-m1");

    await expect(pass()).resolves.toMatchObject({ summarized: 1, failed: 0 });

    expect(mocks.completeText).toHaveBeenCalledTimes(1);
    expect(mocks.recordUsage).toHaveBeenCalledWith(
      expect.objectContaining({ label: "summary", app: "mail" }),
    );
    await expect(lineFor("t1", "t1-m1")).resolves.toBe(
      "Ana wants the launch moved",
    );

    await inboxThread("t1", "t1-m2");
    await expect(lineFor("t1", "t1-m2")).resolves.toBeUndefined();
  });

  it("leaves mail from more than a day before they were turned on", async () => {
    await lists.writeListSummaries(OWNER, true);
    await inboxThread("old", "old-m1", Date.now() - 30 * HOUR);

    await expect(pass()).resolves.toMatchObject({ summarized: 0, failed: 0 });
    expect(mocks.completeText).not.toHaveBeenCalled();
  });

  it("retries a failed summary after a wait and gives up after three tries", async () => {
    mocks.completeText.mockRejectedValue(new Error("provider is down"));
    await lists.writeListSummaries(OWNER, true);
    await inboxThread("t1", "t1-m1");

    await expect(pass()).resolves.toMatchObject({ failed: 1 });
    await expect(pass()).resolves.toMatchObject({ failed: 0 });
    expect(mocks.completeText).toHaveBeenCalledTimes(1);

    await dueNow("t1");
    await pass();
    await dueNow("t1");
    await pass();
    await dueNow("t1");
    await pass();

    expect(mocks.completeText).toHaveBeenCalledTimes(3);
  });

  it("sends nothing once they are turned off while Gmail is still answering", async () => {
    await lists.writeListSummaries(OWNER, true);
    await inboxThread("t1", "t1-m1");
    mocks.gmailGetThread.mockImplementationOnce(async (_token, threadId) => {
      await lists.writeListSummaries(OWNER, false);
      return { messages: [message(threadId, `${threadId}-m1`)] };
    });

    await expect(pass()).resolves.toMatchObject({ summarized: 0, failed: 0 });
    expect(mocks.recordUsage).not.toHaveBeenCalled();

    await lists.writeListSummaries(OWNER, true);
    await expect(pass()).resolves.toMatchObject({ summarized: 1 });
  });

  it("sends nothing once they are turned off while the model is being chosen", async () => {
    await lists.writeListSummaries(OWNER, true);
    await inboxThread("t1", "t1-m1");
    let lookups = 0;
    mocks.resolveModel.mockImplementation(async () => {
      lookups += 1;
      if (lookups === 2) await lists.writeListSummaries(OWNER, false);
      return { engine: "builder", model: "gpt-6-luna" };
    });

    await expect(pass()).resolves.toMatchObject({ summarized: 0, failed: 0 });
    expect(mocks.recordUsage).not.toHaveBeenCalled();

    await lists.writeListSummaries(OWNER, true);
    await expect(pass()).resolves.toMatchObject({ summarized: 1 });
    expect(mocks.recordUsage).toHaveBeenCalledTimes(1);
  });

  it("summarizes the message Gmail received last, whatever its Date header says", async () => {
    await lists.writeListSummaries(OWNER, true);
    await inboxThread("t1", "t1-late");
    const now = Date.now();
    mocks.gmailGetThread.mockResolvedValueOnce({
      messages: [
        {
          ...message("t1", "t1-late"),
          date: new Date(now - 2 * HOUR).toISOString(),
          internalDate: String(now),
        },
        {
          ...message("t1", "t1-early"),
          date: new Date(now).toISOString(),
          internalDate: String(now - HOUR),
        },
      ],
    });

    await pass();

    await expect(lineFor("t1", "t1-late")).resolves.toBe(
      "Ana wants the launch moved",
    );
  });

  it("does not summarize a thread that left the inbox before Gmail answered", async () => {
    await lists.writeListSummaries(OWNER, true);
    await inboxThread("t1", "t1-m1");
    mocks.gmailGetThread.mockResolvedValueOnce({
      messages: [{ ...message("t1", "t1-m1"), labelIds: [] }],
    });

    await pass();

    expect(mocks.completeText).not.toHaveBeenCalled();
  });

  it("summarizes again when an older run replaces the newest summary", async () => {
    await lists.writeListSummaries(OWNER, true);
    await inboxThread("t1", "t1-m1");
    await pass();
    await exec.execute({
      sql: `UPDATE mail_thread_summaries SET last_message_id = 't1-m0' WHERE thread_id = 't1'`,
    });

    await pass();

    expect(mocks.completeText).toHaveBeenCalledTimes(2);
    await expect(lineFor("t1", "t1-m1")).resolves.toBe(
      "Ana wants the launch moved",
    );
  });

  it("summarizes a thread once when two passes overlap", async () => {
    await lists.writeListSummaries(OWNER, true);
    await inboxThread("t1", "t1-m1");

    await Promise.all([pass(), pass()]);

    expect(mocks.completeText).toHaveBeenCalledTimes(1);
  });

  it("marks the owner blocked while no model is connected and clears it after", async () => {
    await lists.writeListSummaries(OWNER, true);
    await inboxThread("t1", "t1-m1");
    mocks.resolveModel.mockResolvedValue({});

    await expect(pass()).resolves.toMatchObject({ blockedOwners: 1 });
    expect(mocks.gmailGetThread).not.toHaveBeenCalled();
    await expect(lists.readListSummaries(OWNER)).resolves.toEqual({
      status: "on",
      blocked: "no_ai_model",
    });

    mocks.resolveModel.mockResolvedValue({
      engine: "builder",
      model: "gpt-6-luna",
    });
    await expect(pass()).resolves.toMatchObject({
      blockedOwners: 0,
      summarized: 1,
    });
    await expect(lists.readListSummaries(OWNER)).resolves.toEqual({
      status: "on",
    });
  });
});
