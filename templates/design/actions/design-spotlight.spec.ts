import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.stubEnv("APP_NAME", "spotlight-test");
vi.stubEnv("SPOTLIGHT_TEST_DATABASE_URL", "pglite:memory://");

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  email: "ana@example.com",
  awareness: [] as string[],
}));

vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
  registerShareableResource: vi.fn(),
  resolveAccess: vi.fn(),
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: () => mocks.email,
  getRequestUserName: () => mocks.email.split("@")[0],
}));
vi.mock("@agent-native/core/collab", () => ({
  loadAwarenessRows: async () =>
    mocks.awareness.map((email) => ({
      cleared: false,
      state: JSON.stringify({ user: { email } }),
    })),
}));

import { closeDbExec, getDbExec } from "@agent-native/core/db";

import { getDb, schema } from "../server/db/index.js";
import {
  SPOTLIGHT_MAX_DURATION_MS,
  SPOTLIGHT_TAKEOVER_TTL_MS,
  describeSpotlight,
} from "./_design-spotlight.js";
import get from "./get-design-spotlight.js";
import requestTakeover from "./request-design-spotlight-takeover.js";
import respondTakeover from "./respond-design-spotlight-takeover.js";
import respond from "./respond-design-spotlight.js";
import start from "./start-design-spotlight.js";
import stop from "./stop-design-spotlight.js";

const D = "d1";
const as = (name: string) => {
  mocks.email = `${name}@example.com`;
};
const read = async (name: string) => {
  as(name);
  return (await get.run({ designId: D })).spotlight;
};
async function endCountdown() {
  const past = new Date(Date.now() - 60_000).toISOString();
  const [row] = await getDb().select().from(schema.designSpotlights);
  await getDb().update(schema.designSpotlights).set({ startedAt: past });
  await getDb()
    .update(schema.designSpotlightResponses)
    .set({ spotlightStartedAt: past });
  return row;
}

beforeAll(async () => {
  const exec = getDbExec();
  for (const sql of [
    `CREATE TABLE design_files (id TEXT PRIMARY KEY, design_id TEXT NOT NULL, filename TEXT NOT NULL, content TEXT NOT NULL, file_type TEXT NOT NULL, content_operation_source TEXT, content_operation_revision INTEGER, content_operation_result_hash TEXT, content_operation_revisions TEXT NOT NULL DEFAULT '{}', page_id TEXT, created_at TEXT, updated_at TEXT)`,
    `CREATE TABLE design_spotlights (design_id TEXT PRIMARY KEY, spotlighter_email TEXT NOT NULL, spotlighter_name TEXT NOT NULL, started_at TEXT NOT NULL, countdown_seconds INTEGER NOT NULL, expires_at TEXT NOT NULL)`,
    `CREATE TABLE design_spotlight_responses (design_id TEXT NOT NULL, spotlight_started_at TEXT NOT NULL, viewer_email TEXT NOT NULL, response TEXT NOT NULL, responded_at TEXT NOT NULL, PRIMARY KEY (design_id, spotlight_started_at, viewer_email))`,
    `CREATE TABLE design_spotlight_takeovers (design_id TEXT NOT NULL, requester_email TEXT NOT NULL, requester_name TEXT NOT NULL, requested_at TEXT NOT NULL, PRIMARY KEY (design_id, requester_email))`,
  ]) {
    // raw-sql-ok: fixed test DDL literals from the array above
    await exec.execute({ sql });
  }
});
afterAll(async () => {
  await closeDbExec();
});
beforeEach(async () => {
  const db = getDb();
  await db.delete(schema.designSpotlightResponses);
  await db.delete(schema.designSpotlightTakeovers);
  await db.delete(schema.designSpotlights);
  await db.delete(schema.designFiles);
  await db.insert(schema.designFiles).values({
    id: "f1",
    designId: D,
    filename: "a.html",
    content: "",
    fileType: "html",
  });
  mocks.awareness = ["ana@example.com", "vee@example.com", "jo@example.com"];
  mocks.assertAccess.mockReset();
  mocks.assertAccess.mockResolvedValue({ role: "viewer" });
  as("ana");
});

describe("spotlight lifecycle", () => {
  it("counts down for the spotlighter, then asks viewers", async () => {
    as("ana");
    const { spotlight } = await start.run({ designId: D, countdownSeconds: 3 });
    expect(spotlight).toMatchObject({
      phase: "countdown",
      isMine: true,
      secondsRemaining: 3,
      myResponse: "accepted",
    });
    expect(await read("vee")).toMatchObject({
      isMine: false,
      phase: "countdown",
      myResponse: "pending",
      progress: null,
    });
    await endCountdown();
    expect(await read("vee")).toMatchObject({ phase: "live" });
  });

  it("defaults the countdown to 3 seconds", async () => {
    expect((await start.run({ designId: D })).spotlight.countdownSeconds).toBe(
      3,
    );
  });

  it("allows one spotlight at a time but lets the owner restart and clears answers", async () => {
    await start.run({ designId: D });
    await endCountdown();
    await respond.run({ designId: D, response: "accepted" }).catch(() => {});
    as("vee");
    await expect(start.run({ designId: D })).rejects.toThrow(
      "ana is already spotlighting",
    );
    as("vee");
    await respond.run({ designId: D, response: "accepted" });
    as("ana");
    await start.run({ designId: D, countdownSeconds: 2 });
    expect(
      await getDb().select().from(schema.designSpotlightResponses),
    ).toEqual([]);
  });

  it("lets anyone replace an expired spotlight and hides it from reads", async () => {
    await getDb()
      .insert(schema.designSpotlights)
      .values({
        designId: D,
        spotlighterEmail: "ana@example.com",
        spotlighterName: "ana",
        startedAt: new Date(
          Date.now() - SPOTLIGHT_MAX_DURATION_MS - 5000,
        ).toISOString(),
        countdownSeconds: 3,
        expiresAt: new Date(Date.now() - 5000).toISOString(),
      });
    expect(await read("vee")).toBeNull();
    await expect(start.run({ designId: D })).resolves.toBeTruthy();
  });

  it("stops for everyone and drops answers and requests; only the spotlighter or an editor may stop", async () => {
    await start.run({ designId: D });
    await endCountdown();
    as("vee");
    await respond.run({ designId: D, response: "accepted" });
    await requestTakeover.run({ designId: D });
    await expect(stop.run({ designId: D })).rejects.toThrow(
      "Only the spotlighter",
    );
    mocks.assertAccess.mockResolvedValue({ role: "editor" });
    expect(await stop.run({ designId: D })).toEqual({ stopped: true });
    expect(await read("ana")).toBeNull();
    expect(
      await getDb().select().from(schema.designSpotlightResponses),
    ).toEqual([]);
    expect(
      await getDb().select().from(schema.designSpotlightTakeovers),
    ).toEqual([]);
    expect(await stop.run({ designId: D })).toEqual({ stopped: false });
  });
});

describe("per-viewer responses", () => {
  beforeEach(async () => {
    as("ana");
    await start.run({ designId: D });
  });

  it("refuses answers during the countdown and from the spotlighter", async () => {
    as("vee");
    expect(await respond.run({ designId: D, response: "accepted" })).toEqual({
      recorded: false,
    });
    await endCountdown();
    as("ana");
    expect(await respond.run({ designId: D, response: "accepted" })).toEqual({
      recorded: false,
    });
  });

  it("keeps each viewer's answer private to them and counts accepted for the spotlighter", async () => {
    await endCountdown();
    as("vee");
    await respond.run({ designId: D, response: "accepted" });
    as("jo");
    await respond.run({ designId: D, response: "denied" });
    expect(await read("vee")).toMatchObject({ myResponse: "accepted" });
    expect(await read("jo")).toMatchObject({ myResponse: "denied" });
    expect(await read("ana")).toMatchObject({
      progress: { accepted: 1, total: 2 },
    });
    as("vee");
    await respond.run({ designId: D, response: "denied" });
    expect((await read("ana"))?.progress).toEqual({ accepted: 0, total: 2 });
  });

  it("counts a responder who left the canvas", async () => {
    await endCountdown();
    mocks.awareness = ["ana@example.com"];
    as("vee");
    await respond.run({ designId: D, response: "accepted" });
    expect((await read("ana"))?.progress).toEqual({ accepted: 1, total: 1 });
  });

  it("ignores another spotlight's answers", async () => {
    await endCountdown();
    as("vee");
    await respond.run({ designId: D, response: "accepted" });
    as("ana");
    await getDb().delete(schema.designSpotlightResponses);
    await getDb().insert(schema.designSpotlightResponses).values({
      designId: D,
      spotlightStartedAt: "2020-01-01T00:00:00.000Z",
      viewerEmail: "vee@example.com",
      response: "accepted",
      respondedAt: "2020-01-01T00:00:00.000Z",
    });
    expect((await read("ana"))?.progress).toEqual({ accepted: 0, total: 2 });
  });
});

describe("takeover requests", () => {
  beforeEach(async () => {
    as("ana");
    await start.run({ designId: D });
    await endCountdown();
  });

  it("shows the request only to the spotlighter, who can approve it", async () => {
    as("vee");
    expect(await requestTakeover.run({ designId: D })).toMatchObject({
      requested: true,
      spotlighterName: "ana",
    });
    expect(await read("vee")).toMatchObject({
      takeover: null,
      takeoverRequestedByMe: true,
    });
    expect(await read("jo")).toMatchObject({ takeover: null });
    expect((await read("ana"))?.takeover).toMatchObject({
      requesterEmail: "vee@example.com",
    });
    as("jo");
    await expect(
      respondTakeover.run({ designId: D, approve: true }),
    ).rejects.toThrow("Only the spotlighter");
    as("ana");
    expect(await respondTakeover.run({ designId: D, approve: true })).toEqual({
      handled: true,
      approved: true,
      newSpotlighterEmail: "vee@example.com",
    });
    expect(await read("vee")).toMatchObject({
      isMine: true,
      phase: "countdown",
      secondsRemaining: 3,
    });
    expect(await read("ana")).toMatchObject({ isMine: false });
    await endCountdown();
    expect(await read("ana")).toMatchObject({ myResponse: "accepted" });
  });

  it("denying changes nothing and tells the requester nothing", async () => {
    as("vee");
    await requestTakeover.run({ designId: D });
    as("ana");
    expect(await respondTakeover.run({ designId: D, approve: false })).toEqual({
      handled: true,
      approved: false,
      newSpotlighterEmail: null,
    });
    expect(await read("ana")).toMatchObject({ isMine: true, takeover: null });
    expect(await read("vee")).toMatchObject({ takeoverRequestedByMe: false });
    as("ana");
    expect(await respondTakeover.run({ designId: D, approve: true })).toEqual({
      handled: false,
      approved: false,
      newSpotlighterEmail: null,
    });
  });

  it("lapses after 10 seconds and queues a second request behind the first", async () => {
    as("vee");
    await requestTakeover.run({ designId: D });
    as("jo");
    await requestTakeover.run({ designId: D });
    await getDb()
      .update(schema.designSpotlightTakeovers)
      .set({
        requestedAt: new Date(
          Date.now() - SPOTLIGHT_TAKEOVER_TTL_MS + 2000,
        ).toISOString(),
      })
      .where(
        (await import("drizzle-orm")).eq(
          schema.designSpotlightTakeovers.requesterEmail,
          "vee@example.com",
        ),
      );
    expect((await read("ana"))?.takeover?.requesterEmail).toBe(
      "vee@example.com",
    );
    await getDb()
      .update(schema.designSpotlightTakeovers)
      .set({
        requestedAt: new Date(
          Date.now() - SPOTLIGHT_TAKEOVER_TTL_MS - 1000,
        ).toISOString(),
      })
      .where(
        (await import("drizzle-orm")).eq(
          schema.designSpotlightTakeovers.requesterEmail,
          "vee@example.com",
        ),
      );
    expect((await read("ana"))?.takeover?.requesterEmail).toBe(
      "jo@example.com",
    );
  });

  it("refuses a request from the spotlighter or when nobody spotlights", async () => {
    as("ana");
    await expect(requestTakeover.run({ designId: D })).rejects.toThrow(
      "already spotlighting",
    );
    await stop.run({ designId: D });
    as("vee");
    await expect(requestTakeover.run({ designId: D })).rejects.toThrow(
      "Nobody is spotlighting",
    );
  });
});

describe("access scoping", () => {
  it("never touches a design the caller cannot access", async () => {
    mocks.assertAccess.mockRejectedValue(new Error("forbidden"));
    for (const run of [
      () => start.run({ designId: D }),
      () => get.run({ designId: D }),
      () => stop.run({ designId: D }),
      () => respond.run({ designId: D, response: "accepted" }),
      () => requestTakeover.run({ designId: D }),
      () => respondTakeover.run({ designId: D, approve: true }),
    ]) {
      await expect(run()).rejects.toThrow("forbidden");
    }
    expect(await getDb().select().from(schema.designSpotlights)).toEqual([]);
    expect(mocks.assertAccess).toHaveBeenCalledWith("design", D, "viewer");
  });
});

describe("describeSpotlight", () => {
  it("hides an expired row", () => {
    const row = {
      designId: D,
      spotlighterEmail: "a@x.com",
      spotlighterName: "A",
      startedAt: "2026-01-01T00:00:00.000Z",
      countdownSeconds: 3,
      expiresAt: "2026-01-01T00:30:00.000Z",
    };
    const ctx = { responses: new Map(), presentEmails: [], takeovers: [] };
    expect(
      describeSpotlight(row, "b@x.com", new Date("2026-01-01T00:31:00Z"), ctx),
    ).toBeNull();
  });
});
