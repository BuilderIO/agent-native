import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  T3CodeToolError,
  T3CodeUnreachableError,
} from "@agent-native/core/mcp-client";
import { runWithRequestContext } from "@agent-native/core/server";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

// guard:allow-unscoped — isolated PGlite fixtures intentionally inspect rows directly.

const t3 = vi.hoisted(() => ({
  labOn: true,
  calls: [] as Array<{ name: string; args: Record<string, unknown> }>,
  reads: [] as unknown[],
  sent: { accepted: true } as Record<string, unknown>,
  launchHold: null as Promise<void> | null,
  thread: null as null | {
    launch: () => unknown;
    send: (args: Record<string, unknown>) => unknown;
    read: (args: Record<string, unknown>) => unknown;
  },
}));

vi.mock("../server/lib/comment-notifications.js", () => ({
  notifyDocumentComment: vi.fn(async () => ({ status: "no-recipients" })),
}));
vi.mock("@agent-native/core/user-profile/server", () => ({
  getUserProfiles: vi.fn(async () => new Map()),
}));
vi.mock("@agent-native/core/labs/server", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/labs/server")>();
  return {
    ...actual,
    getUserLabEnabled: vi.fn(async () => t3.labOn),
    assertLabEnabled: vi.fn(async () => {
      if (!t3.labOn) throw new Error("Lab off");
    }),
  };
});
vi.mock("@agent-native/core/mcp-client", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/mcp-client")>();
  return {
    ...actual,
    withT3Code: vi.fn(
      async (
        _email: string,
        fn: (
          call: (name: string, args: Record<string, unknown>) => unknown,
        ) => unknown,
      ) =>
        fn(async (name, args) => {
          t3.calls.push({ name, args });
          if (name === "orchestrator_capabilities") {
            return {
              providers: [
                {
                  providerInstanceId: "claude-main",
                  driverKind: "claudeAgent",
                  models: [{ id: "claude-opus-5-5" }],
                  constraints: [],
                },
              ],
            };
          }
          if (name === "t3_thread_launch") {
            if (t3.launchHold) await t3.launchHold;
            if (t3.thread) return t3.thread.launch();
            return { threadId: "t3-new", link: "t3://thread/t3-new" };
          }
          if (name === "t3_thread_send")
            return t3.thread ? t3.thread.send(args) : t3.sent;
          if (name === "t3_thread_read") {
            if (t3.thread) return t3.thread.read(args);
            const read = t3.reads.shift() ?? {};
            if (read instanceof Error) throw read;
            return read;
          }
          throw new Error(`unexpected ${name}`);
        }),
    ),
  };
});

const directory = mkdtempSync(join(tmpdir(), "content-t3-agent-requests-"));
const owner = "alice@example.com";
const documentId = "t3-doc";
let dbModule: typeof import("../server/db/index.js");
let addComment: typeof import("./add-comment.js").default;
let syncRequests: typeof import("./sync-t3-agent-requests.js").default;
let listRequests: typeof import("./list-t3-agent-requests.js").default;
let requestsLib: typeof import("../server/lib/t3-agent-requests.js");

const claudeCode = {
  kind: "agent",
  model: "claude-code",
  engine: "t3-code",
  provider: "T3 Code",
  name: "Claude Code",
};

const asAlice = <T>(run: () => Promise<T>) =>
  runWithRequestContext({ userEmail: owner, userName: "Alice" }, run);

const ctx = { caller: "frontend", userEmail: owner } as never;

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", `pglite:${join(directory, "db")}`);
  dbModule = await import("../server/db/index.js");
  const { runContentMigrations } = await import("../server/plugins/db.js");
  await runContentMigrations();
  addComment = (await import("./add-comment.js")).default;
  syncRequests = (await import("./sync-t3-agent-requests.js")).default;
  listRequests = (await import("./list-t3-agent-requests.js")).default;
  requestsLib = await import("../server/lib/t3-agent-requests.js");
  await dbModule.getDb().insert(dbModule.schema.documents).values({
    id: documentId,
    ownerEmail: owner,
    title: "Launch notes",
    content: "The launch moves to Thursday because the docs aren't ready.",
  });
}, 60_000);

afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true, force: true });
});

beforeEach(async () => {
  t3.labOn = true;
  t3.calls.length = 0;
  t3.reads.length = 0;
  t3.sent = { accepted: true };
  t3.launchHold = null;
  t3.thread = null;
  await dbModule.getDb().delete(dbModule.schema.t3AgentRequests);
});

async function replyTo(commentId: string) {
  const replies = await dbModule
    .getDb()
    .select()
    .from(dbModule.schema.documentComments)
    .where(
      and(
        eq(dbModule.schema.documentComments.parentId, commentId),
        eq(dbModule.schema.documentComments.actorKind, "agent"),
      ),
    );
  return replies.map((reply) => reply.content);
}

async function requestsFor(commentId: string) {
  return dbModule
    .getDb()
    .select()
    .from(dbModule.schema.t3AgentRequests)
    .where(eq(dbModule.schema.t3AgentRequests.commentId, commentId));
}

async function tag(content: string, mention: Record<string, unknown>) {
  return asAlice(() =>
    addComment.run(
      { documentId, content, mentions: JSON.stringify([mention]) },
      ctx,
    ),
  );
}

async function tagInReply(
  to: { id: string; threadId: string },
  content: string,
  mention: Record<string, unknown>,
) {
  return asAlice(() =>
    addComment.run(
      {
        documentId,
        threadId: to.threadId,
        parentId: to.id,
        content,
        mentions: JSON.stringify([mention]),
      },
      ctx,
    ),
  );
}

const sync = () => asAlice(() => syncRequests.run({ documentId }, ctx));

function fakeThread(threadId: string) {
  let ordinal = 1;
  const firstRun = { runId: "run-1", ordinal: 1, status: "completed" };
  const runs: Array<{
    runId: string;
    ordinal: number;
    status: string;
    completedAt?: string;
  }> = [firstRun];
  const items: Array<{ runId: string; type: string; text: string }> = [];
  const notices: Array<{ itemId: string; runId: string; type: string }> = [];
  const sends: Array<Record<string, unknown>> = [];
  const receipts = new Map<
    string,
    { result: Record<string, unknown> } | { rejected: string }
  >();
  const state = {
    waiting: false,
    endBeforeSend: null as string | null,
    endAsSteerLands: null as string | null,
    stopping: false,
    loseReply: false,
    hold: null as Promise<void> | null,
  };
  const running = () => runs.find((run) => run.status === "running");
  const newRun = (status: string) => {
    ordinal += 1;
    const run = { runId: `run-${ordinal}`, ordinal, status };
    runs.push(run);
    return run;
  };
  const finish = (answer: string) => {
    const run = running();
    if (!run) throw new Error("No turn is running");
    run.status = "completed";
    items.push({ runId: run.runId, type: "assistant_message", text: answer });
    const next = runs.find((candidate) => candidate.status === "queued");
    if (next) next.status = "running";
  };
  const restart = () => {
    const run = running();
    if (!run) throw new Error("No turn is running");
    run.status = "cancelled";
    run.completedAt = new Date().toISOString();
    const resumed = newRun("running");
    notices.push({
      itemId: continuationItem(run.runId),
      runId: resumed.runId,
      type: "notification",
    });
  };
  return {
    state,
    sends,
    finish,
    restart,
    launch() {
      firstRun.status = "running";
      return {
        threadId,
        link: `t3://thread/${threadId}`,
        runId: firstRun.runId,
        status: "running",
      };
    },
    async send(args: Record<string, unknown>) {
      sends.push(args);
      const hold = state.hold;
      state.hold = null;
      if (hold) await hold;
      const key = String(args.clientRequestId);
      const receipt = receipts.get(key);
      if (receipt && "rejected" in receipt)
        throw new T3CodeToolError(
          `Unable to send to thread ${threadId}: Command ${key} was previously rejected: ${receipt.rejected}`,
        );
      if (receipt) return receipt.result;
      if (state.endBeforeSend) {
        finish(state.endBeforeSend);
        state.endBeforeSend = null;
      }
      const current = running();
      let result: Record<string, unknown>;
      if (args.mode === "steer") {
        if (!current)
          throw new T3CodeToolError(
            `Thread ${threadId} has no running turn that can be steered.`,
          );
        if (state.stopping) {
          receipts.set(key, {
            rejected: `Failed to dispatch orchestration command message.dispatch (${key}).`,
          });
          throw new T3CodeToolError(
            `Unable to send to thread ${threadId}: Target run ${current.runId} is stopping and cannot be steered.`,
          );
        }
        if (state.endAsSteerLands) {
          finish(state.endAsSteerLands);
          state.endAsSteerLands = null;
          const run = newRun("running");
          result = { threadId, runId: run.runId, delivery: "started" };
        } else {
          result = { threadId, runId: current.runId, delivery: "steered" };
        }
      } else {
        const busy =
          Boolean(current) || runs.some((run) => run.status === "queued");
        const run = newRun(busy ? "queued" : "running");
        result = {
          threadId,
          runId: run.runId,
          delivery: busy ? "queued" : "started",
        };
      }
      receipts.set(key, { result });
      if (state.loseReply) {
        state.loseReply = false;
        throw new T3CodeUnreachableError();
      }
      return result;
    },
    read(args: Record<string, unknown>) {
      if (args.itemId)
        return {
          items: notices.filter((notice) => notice.itemId === args.itemId),
        };
      return {
        thread: {
          title: "Launch planning",
          status: state.waiting ? "waiting" : running() ? "running" : "idle",
          pendingRequestCount: state.waiting ? 1 : 0,
        },
        recentRuns: [...runs].reverse().map((run) => ({ ...run })),
        items: [...items],
      };
    },
  };
}

it("records a person's tag of their own agent, and never an agent's", async () => {
  const human = await tag("@Claude Code why Thursday?", claudeCode);
  const [request] = await requestsFor(human.id);
  expect(request).toMatchObject({
    ownerEmail: owner,
    documentId,
    threadId: human.threadId,
    agent: "claude-code",
    status: "sending",
    t3ThreadId: null,
  });

  const byAgent = await asAlice(() =>
    addComment.run(
      {
        documentId,
        content: "@Claude Code take a look",
        mentions: JSON.stringify([claudeCode]),
      },
      { caller: "mcp", userEmail: owner } as never,
    ),
  );
  expect(await requestsFor(byAgent.id)).toEqual([]);
});

it("refuses a tag while the Lab is off", async () => {
  t3.labOn = false;
  await expect(tag("@Claude Code hello", claudeCode)).rejects.toThrow(/Lab/);
});

it("starts a new thread with the comment, the discussion and the page, then posts the answer once", async () => {
  const human = await tag("@Claude Code why Thursday?", claudeCode);
  const [request] = await requestsFor(human.id);

  await asAlice(() => syncRequests.run({ documentId }, ctx));
  const launch = t3.calls.find((call) => call.name === "t3_thread_launch");
  expect(launch?.args).toMatchObject({
    scratch: true,
    clientRequestId: request.id,
    modelSelection: { instanceId: "claude-main", model: "claude-opus-5-5" },
  });
  const message = String(launch?.args.message);
  expect(message).toContain(
    "Their comment is the request:\n\n@Claude Code why Thursday?",
  );
  expect(message).toContain("the docs aren't ready");
  const [working] = await requestsFor(human.id);
  expect(working).toMatchObject({
    status: "working",
    t3ThreadId: "t3-new",
    t3ThreadLink: "t3://thread/t3-new",
  });

  const finished = {
    thread: { title: "Content: Launch notes", status: "idle" },
    recentRuns: [{ runId: "run-1", ordinal: 1, status: "completed" }],
    items: [
      {
        runId: "run-1",
        type: "assistant_message",
        text: "Because the docs slipped.",
      },
    ],
  };
  t3.reads.push(finished, finished);
  const syncs = [
    await asAlice(() => syncRequests.run({ documentId }, ctx)),
    await asAlice(() => syncRequests.run({ documentId }, ctx)),
  ];
  expect(syncs.filter((sync) => sync.posted)).toHaveLength(1);

  const [answered] = await requestsFor(human.id);
  expect(answered.status).toBe("answered");
  const replies = await dbModule
    .getDb()
    .select()
    .from(dbModule.schema.documentComments)
    .where(eq(dbModule.schema.documentComments.parentId, human.id));
  expect(replies).toHaveLength(1);
  expect(replies[0]).toMatchObject({
    id: answered.replyCommentId,
    content: "Because the docs slipped.",
    authorEmail: owner,
    actorKind: "agent",
    authorModel: "claude-opus-5-5",
    authorClient: "claude-code",
    submissionSource: "t3-code",
    submissionThreadId: "t3-new",
  });
  expect(await requestsFor(replies[0].id)).toEqual([]);

  const followUp = await asAlice(() =>
    addComment.run(
      {
        documentId,
        threadId: human.threadId,
        parentId: human.id,
        content: "@Claude Code and the banner?",
        mentions: JSON.stringify([{ ...claudeCode, thread: "t3-new" }]),
      },
      ctx,
    ),
  );
  expect(await requestsFor(followUp.id)).toHaveLength(1);
  t3.calls.length = 0;
  t3.reads.length = 0;
  t3.reads.push({
    thread: { title: "Content: Launch notes", status: "idle" },
    recentRuns: [{ runId: "run-1", ordinal: 1, status: "completed" }],
  });
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  const sent = String(
    t3.calls.find((call) => call.name === "t3_thread_send")?.args.message,
  );
  expect(sent).toContain(
    "- Alice (the person asking): @Claude Code why Thursday?",
  );
  expect(sent).toContain("- Claude Code, for Alice: Because the docs slipped.");
  expect(sent).not.toContain("(the person asking): Because the docs slipped.");
});

it("messages a picked thread and says when the thread is waiting on its person", async () => {
  const human = await tag("@Claude Code check the dates", {
    ...claudeCode,
    thread: "t3-picked",
  });
  t3.reads.push({
    thread: { title: "Launch planning", status: "idle" },
    recentRuns: [{ runId: "run-4", ordinal: 4, status: "completed" }],
  });
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect(
    t3.calls.find((call) => call.name === "t3_thread_send")?.args,
  ).toMatchObject({ threadId: "t3-picked", mode: "queue" });
  const [working] = await requestsFor(human.id);
  expect(working).toMatchObject({
    status: "working",
    baseRunOrdinal: 4,
    t3ThreadTitle: "Launch planning",
  });

  t3.reads.push({
    thread: {
      title: "Launch planning",
      status: "waiting",
      pendingRequestCount: 1,
    },
    recentRuns: [
      { runId: "run-5", ordinal: 5, status: "running" },
      { runId: "run-4", ordinal: 4, status: "completed" },
    ],
  });
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect((await requestsFor(human.id))[0].status).toBe("needs-you");

  t3.reads.push({
    thread: { title: "Launch planning", status: "idle" },
    recentRuns: [{ runId: "run-5", ordinal: 5, status: "interrupted" }],
  });
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect((await requestsFor(human.id))[0]).toMatchObject({
    status: "failed",
    error: expect.stringContaining("stopped"),
  });
});

it("queues a tag behind a busy thread's running turn and answers from its own turn", async () => {
  const human = await tag("@Claude Code check the dates", {
    ...claudeCode,
    thread: "t3-busy",
  });
  t3.sent = { runId: "run-8", delivery: "queued" };
  t3.reads.push({
    thread: { title: "Launch planning", status: "running" },
    recentRuns: [
      { runId: "run-7", ordinal: 7, status: "running" },
      { runId: "run-6", ordinal: 6, status: "completed" },
    ],
  });
  await sync();
  expect(
    t3.calls.find((call) => call.name === "t3_thread_send")?.args,
  ).toMatchObject({ threadId: "t3-busy", mode: "queue" });
  expect((await requestsFor(human.id))[0]).toMatchObject({
    status: "working",
    t3RunId: "run-8",
  });

  t3.reads.push({
    thread: { title: "Launch planning", status: "running" },
    recentRuns: [
      { runId: "run-8", ordinal: 8, status: "running" },
      { runId: "run-7", ordinal: 7, status: "completed" },
    ],
    items: [
      { runId: "run-7", type: "assistant_message", text: "Build finished." },
    ],
  });
  await sync();
  expect((await requestsFor(human.id))[0].status).toBe("working");
  expect(await replyTo(human.id)).toEqual([]);

  t3.reads.push({
    thread: { title: "Launch planning", status: "idle" },
    recentRuns: [
      { runId: "run-8", ordinal: 8, status: "completed" },
      { runId: "run-7", ordinal: 7, status: "completed" },
    ],
    items: [
      { runId: "run-7", type: "assistant_message", text: "Build finished." },
      { runId: "run-8", type: "assistant_message", text: "Dates checked." },
    ],
  });
  await sync();
  expect((await requestsFor(human.id))[0].status).toBe("answered");
  expect(await replyTo(human.id)).toEqual(["Dates checked."]);
});

it("queues a tag from another discussion behind the turn that's answering, and answers each from its own turn", async () => {
  const thread = fakeThread("t3-picked");
  t3.thread = thread;
  const picked = { ...claudeCode, thread: "t3-picked" };
  const first = await tag("@Claude Code why Thursday?", picked);
  await sync();
  const second = await tag("@Claude Code who owns the docs?", picked);
  await sync();

  expect(thread.sends.map((send) => send.mode)).toEqual(["queue", "queue"]);
  expect(String(thread.sends[1]?.message)).toContain(
    "Their comment is the request:\n\n@Claude Code who owns the docs?",
  );
  expect((await requestsFor(first.id))[0]).toMatchObject({
    status: "working",
    t3RunId: "run-2",
  });
  expect((await requestsFor(second.id))[0]).toMatchObject({
    status: "working",
    t3RunId: "run-3",
  });

  thread.state.waiting = true;
  await sync();
  expect((await requestsFor(first.id))[0].status).toBe("needs-you");
  expect((await requestsFor(second.id))[0].status).toBe("working");
  thread.state.waiting = false;

  thread.finish("Thursday, because the docs aren't ready.");
  await sync();
  expect(await replyTo(first.id)).toEqual([
    "Thursday, because the docs aren't ready.",
  ]);
  expect((await requestsFor(second.id))[0].status).toBe("working");
  expect(await replyTo(second.id)).toEqual([]);

  thread.finish("Sam owns the docs.");
  await sync();
  expect(await replyTo(first.id)).toEqual([
    "Thursday, because the docs aren't ready.",
  ]);
  expect(await replyTo(second.id)).toEqual(["Sam owns the docs."]);
});

it("steers the turn answering a discussion with a follow-up from that discussion, and posts one reply", async () => {
  const thread = fakeThread("t3-picked");
  t3.thread = thread;
  const picked = { ...claudeCode, thread: "t3-picked" };
  const first = await tag("@Claude Code why Thursday?", picked);
  await sync();
  const followUp = await tagInReply(
    first,
    "@Claude Code and could it be Friday?",
    picked,
  );
  await sync();

  const [asked] = await requestsFor(first.id);
  const [added] = await requestsFor(followUp.id);
  expect(thread.sends.map((send) => [send.mode, send.clientRequestId])).toEqual(
    [
      ["queue", asked.id],
      ["steer", added.id],
    ],
  );
  const steered = String(thread.sends[1]?.message);
  expect(steered).toContain(
    "added a comment to the discussion you're answering",
  );
  expect(steered).toContain("@Claude Code and could it be Friday?");
  expect(steered).not.toContain("The launch moves to Thursday");
  expect(added).toMatchObject({ status: "working", t3RunId: "run-2" });

  thread.finish("Thursday, and Friday works too.");
  await sync();
  const [answeredFirst] = await requestsFor(first.id);
  expect(answeredFirst.status).toBe("answered");
  expect((await requestsFor(followUp.id))[0]).toMatchObject({
    status: "answered",
    replyCommentId: answeredFirst.replyCommentId,
  });
  expect(await replyTo(first.id)).toEqual(["Thursday, and Friday works too."]);
  expect(await replyTo(followUp.id)).toEqual([]);
});

it("steers the turn a tag's new thread started with a follow-up from its discussion, and posts one reply", async () => {
  const thread = fakeThread("t3-new");
  t3.thread = thread;
  const first = await tag("@Claude Code why Thursday?", claudeCode);
  await sync();
  const [asked] = await requestsFor(first.id);
  expect(asked).toMatchObject({
    status: "working",
    t3ThreadId: "t3-new",
    t3RunId: "run-1",
  });

  const followUp = await tagInReply(
    first,
    "@Claude Code and could it be Friday?",
    { ...claudeCode, thread: "t3-new" },
  );
  await sync();
  const [added] = await requestsFor(followUp.id);
  expect(thread.sends.map((send) => [send.mode, send.clientRequestId])).toEqual(
    [["steer", added.id]],
  );
  expect(added).toMatchObject({ status: "working", t3RunId: "run-1" });

  thread.finish("Thursday, and Friday works too.");
  await sync();
  const [answeredFirst] = await requestsFor(first.id);
  expect(answeredFirst.status).toBe("answered");
  expect((await requestsFor(followUp.id))[0]).toMatchObject({
    status: "answered",
    replyCommentId: answeredFirst.replyCommentId,
  });
  expect(await replyTo(first.id)).toEqual(["Thursday, and Friday works too."]);
  expect(await replyTo(followUp.id)).toEqual([]);
});

it("gives a follow-up its own turn when the turn it would steer ends first", async () => {
  const thread = fakeThread("t3-picked");
  t3.thread = thread;
  const picked = { ...claudeCode, thread: "t3-picked" };
  const first = await tag("@Claude Code why Thursday?", picked);
  await sync();
  const followUp = await tagInReply(
    first,
    "@Claude Code and could it be Friday?",
    picked,
  );
  thread.state.endBeforeSend = "Thursday, because the docs aren't ready.";
  await sync();

  const [added] = await requestsFor(followUp.id);
  expect(
    thread.sends.slice(1).map((send) => [send.mode, send.clientRequestId]),
  ).toEqual([
    ["steer", added.id],
    ["queue", added.id],
  ]);
  expect(String(thread.sends[2]?.message)).toContain(
    "Their comment is the request:\n\n@Claude Code and could it be Friday?",
  );
  expect(added).toMatchObject({ status: "working", t3RunId: "run-3" });

  thread.finish("Friday works too.");
  await sync();
  expect(await replyTo(first.id)).toEqual([
    "Thursday, because the docs aren't ready.",
  ]);
  expect(await replyTo(followUp.id)).toEqual(["Friday works too."]);
});

it("gives a follow-up its own turn when its steer lands in the next discussion's turn", async () => {
  const thread = fakeThread("t3-picked");
  t3.thread = thread;
  const picked = { ...claudeCode, thread: "t3-picked" };
  const first = await tag("@Claude Code why Thursday?", picked);
  await sync();
  const other = await tag("@Claude Code who owns the docs?", picked);
  await sync();
  const followUp = await tagInReply(
    first,
    "@Claude Code and could it be Friday?",
    picked,
  );
  thread.state.endBeforeSend = "Thursday, because the docs aren't ready.";
  await sync();

  const [added] = await requestsFor(followUp.id);
  expect(
    thread.sends.slice(2).map((send) => [send.mode, send.clientRequestId]),
  ).toEqual([
    ["steer", added.id],
    ["queue", `${added.id}:queue`],
  ]);
  expect(added).toMatchObject({ status: "working", t3RunId: "run-4" });

  thread.finish("Sam owns the docs.");
  await sync();
  thread.finish("Friday works too.");
  await sync();
  expect(await replyTo(first.id)).toEqual([
    "Thursday, because the docs aren't ready.",
  ]);
  expect(await replyTo(other.id)).toEqual(["Sam owns the docs."]);
  expect(await replyTo(followUp.id)).toEqual(["Friday works too."]);
});

it("sends a follow-up once when T3 starts it as a new turn because the turn it steered just ended", async () => {
  const thread = fakeThread("t3-picked");
  t3.thread = thread;
  const picked = { ...claudeCode, thread: "t3-picked" };
  const first = await tag("@Claude Code why Thursday?", picked);
  await sync();
  const followUp = await tagInReply(
    first,
    "@Claude Code and could it be Friday?",
    picked,
  );
  thread.state.endAsSteerLands = "Thursday, because the docs aren't ready.";
  await sync();

  const [added] = await requestsFor(followUp.id);
  expect(
    thread.sends.slice(1).map((send) => [send.mode, send.clientRequestId]),
  ).toEqual([["steer", added.id]]);
  expect(added).toMatchObject({ status: "working", t3RunId: "run-3" });

  thread.finish("Friday works too.");
  await sync();
  expect(await replyTo(first.id)).toEqual([
    "Thursday, because the docs aren't ready.",
  ]);
  expect(await replyTo(followUp.id)).toEqual(["Friday works too."]);
});

it("gives a follow-up its own turn when T3 won't steer a turn that's stopping", async () => {
  const thread = fakeThread("t3-picked");
  t3.thread = thread;
  const picked = { ...claudeCode, thread: "t3-picked" };
  const first = await tag("@Claude Code why Thursday?", picked);
  await sync();
  const followUp = await tagInReply(
    first,
    "@Claude Code and could it be Friday?",
    picked,
  );
  thread.state.stopping = true;
  await sync();

  const [added] = await requestsFor(followUp.id);
  expect(
    thread.sends.slice(1).map((send) => [send.mode, send.clientRequestId]),
  ).toEqual([
    ["steer", added.id],
    ["queue", `${added.id}:queue`],
  ]);
  expect(added).toMatchObject({ status: "working", t3RunId: "run-3" });

  thread.finish("Thursday, because the docs aren't ready.");
  await sync();
  thread.finish("Friday works too.");
  await sync();
  expect(await replyTo(first.id)).toEqual([
    "Thursday, because the docs aren't ready.",
  ]);
  expect(await replyTo(followUp.id)).toEqual(["Friday works too."]);
});

it("doesn't send a follow-up again when T3 took the steer but its answer never reached Content", async () => {
  const thread = fakeThread("t3-picked");
  t3.thread = thread;
  const picked = { ...claudeCode, thread: "t3-picked" };
  const first = await tag("@Claude Code why Thursday?", picked);
  await sync();
  const followUp = await tagInReply(
    first,
    "@Claude Code and could it be Friday?",
    picked,
  );
  thread.state.loseReply = true;
  await sync();
  expect((await requestsFor(followUp.id))[0].status).toBe("sending");

  thread.finish("Thursday, and Friday works too.");
  await sync();
  await sync();

  const [added] = await requestsFor(followUp.id);
  expect(
    thread.sends.slice(1).map((send) => [send.mode, send.clientRequestId]),
  ).toEqual([
    ["steer", added.id],
    ["queue", added.id],
  ]);
  const [asked] = await requestsFor(first.id);
  expect(added).toMatchObject({
    status: "answered",
    t3RunId: "run-2",
    replyCommentId: asked.replyCommentId,
  });
  expect(await replyTo(first.id)).toEqual(["Thursday, and Friday works too."]);
  expect(await replyTo(followUp.id)).toEqual([]);
});

it("leaves a newer start alone when an older start of the same tag fails late", async () => {
  const thread = fakeThread("t3-picked");
  t3.thread = thread;
  const human = await tag("@Claude Code why Thursday?", {
    ...claudeCode,
    thread: "t3-picked",
  });
  let drop!: () => void;
  thread.state.hold = new Promise<void>((_resolve, reject) => {
    drop = () => reject(new T3CodeUnreachableError());
  });
  const firstTab = sync();
  await vi.waitFor(() => expect(thread.sends).toHaveLength(1));
  const [request] = await requestsFor(human.id);
  await dbModule
    .getDb()
    .update(dbModule.schema.t3AgentRequests)
    .set({ updatedAt: new Date(Date.now() - 120_000).toISOString() })
    .where(eq(dbModule.schema.t3AgentRequests.id, request.id));

  await sync();
  expect((await requestsFor(human.id))[0]).toMatchObject({
    status: "working",
    t3RunId: "run-2",
  });
  drop();
  await firstTab;
  expect((await requestsFor(human.id))[0]).toMatchObject({
    status: "working",
    t3RunId: "run-2",
  });
});

it("moves a discussion's steered tags together when a restart resumes their turn, and posts one reply", async () => {
  const thread = fakeThread("t3-picked");
  t3.thread = thread;
  const picked = { ...claudeCode, thread: "t3-picked" };
  const first = await tag("@Claude Code why Thursday?", picked);
  await sync();
  const followUp = await tagInReply(
    first,
    "@Claude Code and could it be Friday?",
    picked,
  );
  await sync();
  thread.restart();
  thread.finish("Thursday, and Friday works too.");

  const [added] = await requestsFor(followUp.id);
  await asAlice(() => requestsLib.syncT3AgentRequest(added, "Alice"));

  const [asked] = await requestsFor(first.id);
  expect(asked).toMatchObject({ status: "answered", t3RunId: "run-3" });
  expect((await requestsFor(followUp.id))[0]).toMatchObject({
    status: "answered",
    t3RunId: "run-3",
    replyCommentId: asked.replyCommentId,
  });
  expect(await replyTo(first.id)).toEqual(["Thursday, and Friday works too."]);
  expect(await replyTo(followUp.id)).toEqual([]);
});

it("doesn't say a queued tag needs you before its turn shows in the thread", async () => {
  const human = await tag("@Claude Code check the dates", {
    ...claudeCode,
    thread: "t3-busy",
  });
  t3.sent = { runId: "run-9", delivery: "queued" };
  t3.reads.push({
    thread: { title: "Launch planning", status: "running" },
    recentRuns: [{ runId: "run-8", ordinal: 8, status: "running" }],
  });
  await sync();
  t3.reads.push({
    thread: {
      title: "Launch planning",
      status: "waiting",
      pendingRequestCount: 1,
    },
    recentRuns: [{ runId: "run-8", ordinal: 8, status: "running" }],
  });
  await sync();
  expect((await requestsFor(human.id))[0]).toMatchObject({
    status: "working",
    t3RunId: "run-9",
  });
});

const continuationItem = (runId: string) =>
  `turn-item:message:${encodeURIComponent(`message:restart-continuation:${runId}`)}`;
const restartNotice = (runId: string) =>
  `turn-item:run:${encodeURIComponent(runId)}:signal:server-recovery`;

async function startRunSeven(content: string) {
  const human = await tag(content, { ...claudeCode, thread: "t3-busy" });
  t3.sent = { runId: "run-7", delivery: "started" };
  t3.reads.push({
    thread: { title: "Launch planning", status: "idle" },
    recentRuns: [{ runId: "run-6", ordinal: 6, status: "completed" }],
  });
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect((await requestsFor(human.id))[0]).toMatchObject({
    status: "working",
    baseRunOrdinal: 6,
    t3RunId: "run-7",
  });
  return human;
}

it("follows the turn T3 resumes after a restart stops the tagged turn", async () => {
  const human = await startRunSeven("@Claude Code check the dates");

  t3.reads.push(
    {
      thread: { title: "Launch planning", status: "running" },
      recentRuns: [
        { runId: "run-8", ordinal: 8, status: "running" },
        {
          runId: "run-7",
          ordinal: 7,
          status: "cancelled",
          completedAt: new Date().toISOString(),
        },
      ],
    },
    {
      items: [
        {
          itemId: continuationItem("run-7"),
          runId: "run-8",
          type: "notification",
        },
      ],
    },
  );
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect(t3.calls.at(-1)?.args).toMatchObject({
    threadId: "t3-busy",
    itemId: continuationItem("run-7"),
  });
  expect((await requestsFor(human.id))[0]).toMatchObject({
    status: "working",
    baseRunOrdinal: 7,
    t3RunId: "run-8",
  });

  t3.reads.push({
    thread: { title: "Launch planning", status: "idle" },
    recentRuns: [
      { runId: "run-8", ordinal: 8, status: "completed" },
      { runId: "run-7", ordinal: 7, status: "cancelled" },
    ],
    items: [
      { runId: "run-8", type: "assistant_message", text: "Dates checked." },
    ],
  });
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect((await requestsFor(human.id))[0].status).toBe("answered");
  expect(await replyTo(human.id)).toEqual(["Dates checked."]);
});

it("waits a few minutes for T3 to resume a turn its restart stopped, then says it stopped", async () => {
  const human = await startRunSeven("@Claude Code check the dates");

  t3.reads.push(
    {
      thread: { title: "Launch planning", status: "idle" },
      recentRuns: [
        {
          runId: "run-7",
          ordinal: 7,
          status: "cancelled",
          completedAt: new Date().toISOString(),
        },
      ],
    },
    {},
    { items: [{ itemId: restartNotice("run-7"), type: "system_notice" }] },
  );
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect(t3.reads).toHaveLength(0);
  expect((await requestsFor(human.id))[0]).toMatchObject({
    status: "working",
    baseRunOrdinal: 6,
  });

  t3.reads.push({
    thread: { title: "Launch planning", status: "idle" },
    recentRuns: [
      {
        runId: "run-7",
        ordinal: 7,
        status: "cancelled",
        completedAt: new Date(Date.now() - 6 * 60_000).toISOString(),
      },
    ],
  });
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect((await requestsFor(human.id))[0]).toMatchObject({
    status: "failed",
    error: expect.stringContaining("stopped"),
  });
});

it("keeps a tag working when T3 says it resumed the turn but the resumed turn isn't in the read yet", async () => {
  const human = await startRunSeven("@Claude Code check the dates");

  t3.reads.push(
    {
      thread: { title: "Launch planning", status: "running" },
      recentRuns: [
        {
          runId: "run-7",
          ordinal: 7,
          status: "cancelled",
          completedAt: new Date(Date.now() - 6 * 60_000).toISOString(),
        },
      ],
    },
    {
      items: [
        {
          itemId: continuationItem("run-7"),
          runId: "run-8",
          type: "notification",
        },
      ],
    },
  );
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect((await requestsFor(human.id))[0]).toMatchObject({
    status: "working",
    t3RunId: "run-7",
  });
});

it("says a turn someone stopped stopped, without waiting for a resume", async () => {
  const human = await startRunSeven("@Claude Code check the dates");

  t3.reads.push({
    thread: { title: "Launch planning", status: "idle" },
    recentRuns: [
      {
        runId: "run-7",
        ordinal: 7,
        status: "cancelled",
        completedAt: new Date().toISOString(),
      },
    ],
  });
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect(
    t3.calls.filter((call) => call.args.itemId).map((call) => call.args.itemId),
  ).toEqual([continuationItem("run-7"), restartNotice("run-7")]);
  expect((await requestsFor(human.id))[0]).toMatchObject({
    status: "failed",
    error: expect.stringContaining("stopped"),
  });
});

it("pages back to the answer when later turns push it off the newest messages", async () => {
  const human = await tag("@Claude Code check the dates", {
    ...claudeCode,
    thread: "t3-picked",
  });
  t3.sent = { runId: "run-5", delivery: "started" };
  t3.reads.push({
    thread: { title: "Launch planning", status: "idle" },
    recentRuns: [{ runId: "run-4", ordinal: 4, status: "completed" }],
  });
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect((await requestsFor(human.id))[0].baseRunOrdinal).toBe(4);

  const later = Array.from({ length: 20 }, (_, index) => ({
    runId: "run-6",
    type: "assistant_message",
    text: `Later step ${index}.`,
  }));
  t3.reads.push(
    {
      thread: { title: "Launch planning", status: "idle" },
      recentRuns: [
        { runId: "run-6", ordinal: 6, status: "completed" },
        { runId: "run-5", ordinal: 5, status: "completed" },
        { runId: "run-4", ordinal: 4, status: "completed" },
      ],
      items: later,
      hasMore: true,
      earlierPosition: 80,
    },
    {
      items: [
        { runId: "run-4", type: "assistant_message", text: "Old answer." },
        { runId: "run-5", type: "assistant_message", text: "Dates checked." },
        { runId: "run-6", type: "assistant_message", text: "Starting." },
      ],
      hasMore: true,
      earlierPosition: 10,
    },
  );
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect(t3.calls).toContainEqual({
    name: "t3_thread_read",
    args: expect.objectContaining({
      threadId: "t3-picked",
      beforePosition: 80,
    }),
  });
  expect(await replyTo(human.id)).toEqual(["Dates checked."]);
});

it("stops paging once it reaches turns older than the tag's", async () => {
  const human = await tag("@Claude Code check the dates", {
    ...claudeCode,
    thread: "t3-picked",
  });
  t3.sent = { runId: "run-5", delivery: "started" };
  t3.reads.push({
    thread: { title: "Launch planning", status: "idle" },
    recentRuns: [{ runId: "run-4", ordinal: 4, status: "completed" }],
  });
  await asAlice(() => syncRequests.run({ documentId }, ctx));

  t3.reads.push({
    thread: { title: "Launch planning", status: "idle" },
    recentRuns: [
      { runId: "run-5", ordinal: 5, status: "completed" },
      { runId: "run-4", ordinal: 4, status: "completed" },
    ],
    items: [{ runId: "run-4", type: "assistant_message", text: "Old answer." }],
    hasMore: true,
    earlierPosition: 3,
  });
  t3.calls.length = 0;
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect(t3.calls.map((call) => call.name)).toEqual(["t3_thread_read"]);
  expect((await requestsFor(human.id))[0]).toMatchObject({
    status: "failed",
    error: "The thread finished without an answer.",
  });
  expect(await replyTo(human.id)).toEqual([]);
});

it("says the thread gave no answer when an older T3 can't page back", async () => {
  const human = await tag("@Claude Code check the dates", {
    ...claudeCode,
    thread: "t3-picked",
  });
  t3.sent = { runId: "run-5", delivery: "started" };
  t3.reads.push({
    thread: { title: "Launch planning", status: "idle" },
    recentRuns: [{ runId: "run-4", ordinal: 4, status: "completed" }],
  });
  await asAlice(() => syncRequests.run({ documentId }, ctx));

  t3.reads.push(
    {
      thread: { title: "Launch planning", status: "idle" },
      recentRuns: [
        { runId: "run-6", ordinal: 6, status: "completed" },
        { runId: "run-5", ordinal: 5, status: "completed" },
      ],
      items: [{ runId: "run-6", type: "assistant_message", text: "Later." }],
      hasMore: true,
      earlierPosition: 40,
    },
    new T3CodeToolError("Unexpected property beforePosition"),
  );
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  expect((await requestsFor(human.id))[0]).toMatchObject({
    status: "failed",
    error: "The thread finished without an answer.",
  });
});

it("keeps a person's tags and their T3 threads from a teammate on the same page", async () => {
  const teammate = "sam@example.com";
  await dbModule
    .getDb()
    .insert(dbModule.schema.documentShares)
    .values({
      id: `share-${crypto.randomUUID()}`,
      resourceId: documentId,
      principalType: "user",
      principalId: teammate,
      role: "editor",
      createdBy: owner,
      createdAt: new Date().toISOString(),
    })
    .onConflictDoNothing();
  const human = await tag("@Claude Code mine only", claudeCode);
  const asSam = <T>(run: () => Promise<T>) =>
    runWithRequestContext({ userEmail: teammate, userName: "Sam" }, run);
  const samCtx = { caller: "frontend", userEmail: teammate } as never;

  expect(await asSam(() => listRequests.run({ documentId }, samCtx))).toEqual({
    requests: [],
  });
  await asSam(() => syncRequests.run({ documentId }, samCtx));
  expect(t3.calls).toEqual([]);
  expect((await requestsFor(human.id))[0].status).toBe("sending");
});

it("starts each tag once when two tabs sync at the same time", async () => {
  const human = await tag("@Claude Code once only", claudeCode);
  let release!: () => void;
  t3.launchHold = new Promise<void>((resolve) => {
    release = resolve;
  });
  const firstTab = asAlice(() => syncRequests.run({ documentId }, ctx));
  await vi.waitFor(() =>
    expect(t3.calls.map((call) => call.name)).toContain("t3_thread_launch"),
  );
  await asAlice(() => syncRequests.run({ documentId }, ctx));
  release();
  await firstTab;
  const [request] = await requestsFor(human.id);
  const launches = t3.calls.filter(
    (call) =>
      call.name === "t3_thread_launch" &&
      call.args.clientRequestId === request.id,
  );
  expect(launches).toHaveLength(1);
});
