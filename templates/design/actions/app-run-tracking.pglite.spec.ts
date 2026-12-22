import {
  runActionWithExecutionOutcome,
  type ActionExecutionOutcome,
} from "@agent-native/core/action";
import { closeDbExec, type DbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server/request-context";
import {
  registerTrackingProvider,
  unregisterTrackingProvider,
  type TrackingEvent,
} from "@agent-native/core/tracking";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const fake = vi.hoisted(() => ({
  send: vi.fn(),
}));

vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/server")>()),
  isAnStudioFlagEnabled: async () => true,
  getAnStudioKey: async () => ({
    key: { id: "key-1", value: "fake-key" },
    anUserId: "an-user-1",
  }),
  getBuilderBranchStatus: async () => ({ creditsBilled: null }),
  sendFusionBranchMessage: fake.send,
  abortFusionBranchRun: async () => ({ aborted: true }),
}));
vi.mock("@agent-native/core/org", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/org")>()),
  resolveOrgIdForEmail: async () => null,
}));

import {
  agentToolContext,
  bootDesignDatabase,
  DESIGN_OWNER,
} from "../server/lib/failed-write-test-harness.js";
import sendBuilderMessage from "./send-builder-message.js";
import stopAgentRun from "./stop-agent-run.js";

const COLLABORATOR = "sam@example.com";
let exec: DbExec;
let events: TrackingEvent[];

async function seedStudioApp(designId: string): Promise<void> {
  await exec.execute({
    sql: "INSERT INTO designs (id, title, data, owner_email, visibility) VALUES (?, ?, ?, ?, ?)",
    args: [
      designId,
      "Studio app",
      JSON.stringify({
        fusionApp: {
          projectId: "p1",
          branchName: "main",
          draftBranchId: "draft-1",
          status: "ready",
          studio: true,
        },
      }),
      DESIGN_OWNER,
      "private",
    ],
  });
}

async function call(
  entry: typeof sendBuilderMessage | typeof stopAgentRun,
  actionName: string,
  args: Record<string, unknown>,
  as: string,
): Promise<{ error?: unknown }> {
  const outcome: ActionExecutionOutcome = { refused: false };
  return runWithRequestContext({ userEmail: as }, () =>
    runActionWithExecutionOutcome(
      entry.run as never,
      args,
      { ...agentToolContext(actionName), userEmail: as },
      outcome,
      entry,
    ),
  ).then(
    () => ({}),
    (error: unknown) => ({ error }),
  );
}

const send = (designId: string, as = DESIGN_OWNER) =>
  call(
    sendBuilderMessage,
    "send-builder-message",
    { designId, prompt: "add a settings page" },
    as,
  );

async function shareWith(designId: string, email: string): Promise<void> {
  await exec.execute({
    sql: "INSERT INTO design_shares (id, resource_id, principal_type, principal_id, role, created_by) VALUES (?, ?, ?, ?, ?, ?)",
    args: [
      `share-${designId}`,
      designId,
      "user",
      email,
      "editor",
      DESIGN_OWNER,
    ],
  });
}

async function runRows(designId: string) {
  const { rows } = await exec.execute({
    sql: "SELECT kind, outcome, requested_by FROM design_app_runs WHERE design_id = ?",
    args: [designId],
  });
  return rows;
}

const named = (name: string) => events.filter((event) => event.name === name);

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "pglite:memory://");
  vi.stubEnv("DATABASE_URL_UNPOOLED", "pglite:memory://");
  vi.stubEnv("DESIGN_DATABASE_URL", "pglite:memory://");
  vi.stubEnv("DESIGN_DATABASE_URL_UNPOOLED", "pglite:memory://");
  exec = await bootDesignDatabase();
});

beforeEach(() => {
  events = [];
  registerTrackingProvider({
    name: "app-run-tracking-capture",
    track(event) {
      events.push(event);
    },
  });
  fake.send.mockResolvedValue({
    sent: true,
    completed: true,
    response: "done",
  });
});

afterEach(() => {
  unregisterTrackingProvider("app-run-tracking-capture");
  fake.send.mockReset();
});

afterAll(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
});

describe("app run tracking through send-builder-message", () => {
  it("reports a completed chat run once, matching its row", async () => {
    await seedStudioApp("run-completed");

    expect(await send("run-completed")).toEqual({});

    expect(await runRows("run-completed")).toEqual([
      {
        kind: "interact-chat",
        outcome: "completed",
        requested_by: DESIGN_OWNER,
      },
    ]);
    expect(named("app_run_started")).toHaveLength(1);
    expect(named("app_run_finished")).toEqual([
      expect.objectContaining({
        properties: expect.objectContaining({
          output_id: "run-completed",
          run_kind: "interact-chat",
          outcome: "completed",
          is_owner: true,
          user_id: DESIGN_OWNER,
          caller: "tool",
          run_id: "run-1",
          turn_id: "turn-1",
          action_name: "send-builder-message",
        }),
      }),
    ]);
  });

  it("reports a run Builder failed as failed", async () => {
    await seedStudioApp("run-failed");
    fake.send.mockResolvedValue({ sent: false, error: "container is down" });

    await send("run-failed");

    expect(await runRows("run-failed")).toEqual([
      expect.objectContaining({ outcome: "failed" }),
    ]);
    expect(
      named("app_run_finished").map((event) => event.properties?.outcome),
    ).toEqual(["failed"]);
  });

  it("reports a run the owner stopped once, as stopped, for the person who started it", async () => {
    await seedStudioApp("run-stopped");
    await shareWith("run-stopped", COLLABORATOR);
    fake.send.mockImplementation(async () => {
      await call(
        stopAgentRun,
        "stop-agent-run",
        { designId: "run-stopped" },
        DESIGN_OWNER,
      );
      return { sent: true, completed: false, error: "aborted" };
    });

    await send("run-stopped", COLLABORATOR);

    expect(await runRows("run-stopped")).toEqual([
      expect.objectContaining({ outcome: "stopped" }),
    ]);
    expect(named("app_run_started")).toHaveLength(1);
    expect(named("app_run_finished")).toEqual([
      expect.objectContaining({
        properties: expect.objectContaining({
          outcome: "stopped",
          is_owner: false,
          user_id: COLLABORATOR,
        }),
      }),
    ]);
  });

  it("reports no second finish when Stop arrives after the run ended", async () => {
    await seedStudioApp("run-stopped-late");

    await send("run-stopped-late");
    await call(
      stopAgentRun,
      "stop-agent-run",
      { designId: "run-stopped-late" },
      DESIGN_OWNER,
    );

    expect(await runRows("run-stopped-late")).toEqual([
      expect.objectContaining({ outcome: "completed" }),
    ]);
    expect(
      named("app_run_finished").map((event) => event.properties?.outcome),
    ).toEqual(["completed"]);
  });

  it("credits a collaborator's run to the collaborator", async () => {
    await seedStudioApp("run-collaborator");
    await shareWith("run-collaborator", COLLABORATOR);

    expect(await send("run-collaborator", COLLABORATOR)).toEqual({});

    expect(named("app_run_finished")).toEqual([
      expect.objectContaining({
        properties: expect.objectContaining({
          is_owner: false,
          user_id: COLLABORATOR,
        }),
      }),
    ]);
  });

  it("reports a run refused at the daily limit as a limit hit, not a run", async () => {
    await seedStudioApp("run-limited");
    await exec.execute({
      sql: "INSERT INTO design_credit_usage (owner_email, org_id, day, credits) VALUES (?, ?, ?, ?)",
      args: [DESIGN_OWNER, "", new Date().toISOString().slice(0, 10), 5000],
    });

    try {
      const { error } = await send("run-limited");

      expect(error).toMatchObject({ errorCode: "an_studio_limit_reached" });
      expect(fake.send).not.toHaveBeenCalled();
      expect(await runRows("run-limited")).toEqual([]);
      expect(named("app_run_started")).toEqual([]);
      expect(
        named("an_studio_limit_hit").map((event) => event.properties?.limit),
      ).toEqual(["daily"]);
      expect(
        named("action_failed").map((event) => event.properties?.failure_code),
      ).toEqual(["an_studio_limit_reached"]);
    } finally {
      await exec.execute({
        sql: "DELETE FROM design_credit_usage WHERE owner_email = ?",
        args: [DESIGN_OWNER],
      });
    }
  });
});
