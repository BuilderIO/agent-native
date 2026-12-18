import { createRequire } from "node:module";

import {
  registerTrackingProvider,
  unregisterTrackingProvider,
} from "@agent-native/core/tracking";
import { drizzle } from "drizzle-orm/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as schema from "../db/schema.js";

const status = vi.hoisted(() => ({
  creditsBilled: null as number | null,
  unreadable: false,
  planDailyLimit: null as number | null,
  planMonthly: false,
}));

vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/server")>()),
  getBuilderBranchStatus: vi.fn(async () => {
    if (status.unreadable) throw new Error("fusion down");
    return { creditsBilled: status.creditsBilled };
  }),
  getBuilderCreditUsage: vi.fn(async () => {
    if (status.planDailyLimit === null) throw new Error("usage down");
    return {
      quota: status.planMonthly
        ? { period: "monthly", limit: 5000, remaining: 100 }
        : { period: "daily", limit: status.planDailyLimit },
    };
  }),
  getAnStudioKey: vi.fn(async () => ({
    key: { privateKey: "k", spaceId: "s", builderUserId: "b" },
    anUserId: "u",
  })),
}));

const { resetAppConfigForTests } = await import("@agent-native/core/server");
const {
  addChatCredits,
  assertWithinCreditLimits,
  findAppStartLimit,
  recordBranchCredits,
  releaseAnStudioApp,
  reserveAnStudioApp,
} = await import("./an-studio-limits.js");

const require = createRequire(
  new URL("../../../../packages/core/package.json", import.meta.url),
);
const { PGlite } = require("@electric-sql/pglite");

const owner = { email: "owner@example.com", orgId: "org-1" };
const branch = { projectId: "p1", branchName: "main", owner };
const now = new Date("2026-12-02T10:00:00Z");

async function setup() {
  const pglite = await PGlite.create("memory://");
  await pglite.exec(`
    CREATE TABLE design_credit_readings (
      owner_email TEXT NOT NULL,
      project_id TEXT NOT NULL, branch_name TEXT NOT NULL,
      credits_read DOUBLE PRECISION NOT NULL DEFAULT 0,
      PRIMARY KEY (project_id, branch_name));
    CREATE TABLE design_credit_usage (
      owner_email TEXT NOT NULL, org_id TEXT NOT NULL DEFAULT '',
      day TEXT NOT NULL, credits DOUBLE PRECISION NOT NULL DEFAULT 0,
      PRIMARY KEY (owner_email, org_id, day));
    CREATE TABLE an_studio_apps (
      design_id TEXT PRIMARY KEY, owner_email TEXT NOT NULL);
  `);
  return { pglite, db: drizzle(pglite, { schema }) as never };
}

const limitHits: unknown[] = [];
const limitUsers: unknown[] = [];

describe("AN Studio limits", () => {
  beforeEach(() => {
    vi.stubEnv("DESIGN_AN_STUDIO_DAILY_CREDITS", "15");
    resetAppConfigForTests();
    status.creditsBilled = null;
    status.unreadable = false;
    status.planDailyLimit = null;
    status.planMonthly = false;
    limitHits.length = 0;
    limitUsers.length = 0;
    registerTrackingProvider({
      name: "an-studio-limit-hits",
      track(event) {
        if (event.name !== "an_studio_limit_hit") return;
        limitHits.push(event.properties?.limit);
        limitUsers.push(event.properties?.user_id);
      },
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetAppConfigForTests();
    unregisterTrackingProvider("an-studio-limit-hits");
  });

  it("counts a branch's credit growth once, even when two runs read at the same time", async () => {
    const { pglite, db } = await setup();
    status.creditsBilled = 4;
    await Promise.all([
      recordBranchCredits(branch, { db, now }),
      recordBranchCredits(branch, { db, now }),
    ]);
    status.creditsBilled = 6;
    await recordBranchCredits(branch, { db, now });

    const { rows } = await pglite.query(
      "SELECT credits FROM design_credit_usage",
    );
    expect(rows).toEqual([{ credits: 6 }]);
    await pglite.close();
  });

  it("records nothing until Fusion has billed the branch", async () => {
    const { pglite, db } = await setup();
    await recordBranchCredits(branch, { db, now });
    const { rows } = await pglite.query("SELECT 1 FROM design_credit_usage");
    expect(rows).toEqual([]);
    await pglite.close();
  });

  it("allows runs under 15 credits and refuses at 15 with the next UTC midnight", async () => {
    const { pglite, db } = await setup();
    await pglite.exec(
      "INSERT INTO design_credit_usage VALUES ('owner@example.com', 'org-1', '2026-12-02', 14.5)",
    );
    await expect(
      assertWithinCreditLimits(owner, { db, now }),
    ).resolves.toBeUndefined();
    expect(limitHits).toEqual([]);

    await pglite.exec("UPDATE design_credit_usage SET credits = 15");
    await expect(
      assertWithinCreditLimits(owner, { db, now }),
    ).rejects.toMatchObject({
      errorCode: "an_studio_limit_reached",
      message:
        "Daily credit limit reached. It resets at 2026-12-03T00:00:00.000Z.",
      details: { kind: "daily", resetsAt: "2026-12-03T00:00:00.000Z" },
    });
    expect(limitHits).toEqual(["daily"]);
    expect(limitUsers).toEqual([owner.email]);
    await pglite.close();
  });

  it("reports the workspace's later monthly reset when the daily cap is also used up", async () => {
    const { pglite, db } = await setup();
    vi.stubEnv("DESIGN_AN_STUDIO_MONTHLY_CREDITS_PER_ORG", "15");
    resetAppConfigForTests();
    await pglite.exec(
      "INSERT INTO design_credit_usage VALUES ('owner@example.com', 'org-1', '2026-12-02', 15)",
    );
    await expect(
      assertWithinCreditLimits(owner, { db, now }),
    ).rejects.toMatchObject({
      details: { kind: "monthly", resetsAt: "2027-01-01T00:00:00.000Z" },
    });
    vi.unstubAllEnvs();
    resetAppConfigForTests();
    await pglite.close();
  });

  it("lets a larger Builder plan allowance raise the daily cap, and falls back to the env cap when the lookup fails", async () => {
    const { pglite, db } = await setup();
    await pglite.exec(
      "INSERT INTO design_credit_usage VALUES ('owner@example.com', 'org-1', '2026-12-02', 20)",
    );
    status.planDailyLimit = 5000;
    await expect(
      assertWithinCreditLimits(owner, { db, now }),
    ).resolves.toBeUndefined();

    status.planMonthly = true;
    await expect(
      assertWithinCreditLimits(owner, { db, now }),
    ).resolves.toBeUndefined();

    status.planMonthly = false;
    status.planDailyLimit = null;
    await expect(
      assertWithinCreditLimits(owner, { db, now }),
    ).rejects.toMatchObject({ errorCode: "an_studio_limit_reached" });
    await pglite.close();
  });

  it("counts chat credits toward the same daily total", async () => {
    const { pglite, db } = await setup();
    await addChatCredits(owner, 10, { db, now });
    await addChatCredits(owner, 5, { db, now });
    await expect(
      assertWithinCreditLimits(owner, { db, now }),
    ).rejects.toMatchObject({ details: { kind: "daily" } });
    await pglite.close();
  });

  it("lets only one of two simultaneous creates take the last app slot, and a released slot frees up", async () => {
    const { pglite, db } = await setup();
    for (let i = 0; i < 4; i++) {
      await pglite.query("INSERT INTO an_studio_apps VALUES ($1, $2)", [
        `d${i}`,
        owner.email,
      ]);
    }
    const results = await Promise.allSettled([
      reserveAnStudioApp("d4", owner, { db }),
      reserveAnStudioApp("d5", owner, { db }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
    const refused = results.find((r) => r.status === "rejected");
    expect(refused?.reason).toMatchObject({
      errorCode: "an_studio_limit_reached",
      details: { kind: "apps", count: 5 },
    });
    expect(limitHits).toEqual(["apps"]);

    await releaseAnStudioApp("d0", { db });
    await expect(
      reserveAnStudioApp("d6", owner, { db }),
    ).resolves.toBeUndefined();
    await pglite.close();
  });

  it("reports what would stop a new app, credits before apps, without reserving a slot", async () => {
    const { pglite, db } = await setup();
    for (let i = 0; i < 5; i++) {
      await pglite.query("INSERT INTO an_studio_apps VALUES ($1, $2)", [
        `d${i}`,
        owner.email,
      ]);
    }
    await pglite.exec(
      "INSERT INTO design_credit_usage VALUES ('owner@example.com', 'org-1', '2026-12-02', 15)",
    );
    await expect(findAppStartLimit(owner, { db, now })).resolves.toEqual({
      kind: "daily",
      resetsAt: "2026-12-03T00:00:00.000Z",
    });

    await pglite.exec("UPDATE design_credit_usage SET credits = 1");
    await expect(findAppStartLimit(owner, { db, now })).resolves.toEqual({
      kind: "apps",
      count: 5,
    });
    expect(limitHits).toEqual(["daily", "apps"]);

    await releaseAnStudioApp("d0", { db });
    await expect(findAppStartLimit(owner, { db, now })).resolves.toBeNull();
    const { rows } = await pglite.query(
      "SELECT count(*)::int AS n FROM an_studio_apps",
    );
    expect(rows).toEqual([{ n: 4 }]);
    expect(limitHits).toEqual(["daily", "apps"]);
    await pglite.close();
  });

  it("blocks with a typed error when Fusion's credit reading can't be fetched", async () => {
    const { pglite, db } = await setup();
    status.unreadable = true;
    await expect(
      recordBranchCredits(branch, { db, now }),
    ).rejects.toMatchObject({ errorCode: "credit_usage_unavailable" });
    await pglite.close();
  });

  it("skips the monthly cap for an owner with no workspace", async () => {
    const { pglite, db } = await setup();
    vi.stubEnv("DESIGN_AN_STUDIO_MONTHLY_CREDITS_PER_ORG", "1");
    resetAppConfigForTests();
    await pglite.exec(
      "INSERT INTO design_credit_usage VALUES ('someone@example.com', '', '2026-12-01', 5)",
    );
    await expect(
      assertWithinCreditLimits(
        { email: "x@example.com", orgId: null },
        { db, now },
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertWithinCreditLimits(
        { email: "x@example.com", orgId: "org-1" },
        { db, now },
      ),
    ).resolves.toBeUndefined();
    await pglite.exec(
      "INSERT INTO design_credit_usage VALUES ('someone@example.com', 'org-1', '2026-12-01', 5)",
    );
    await expect(
      assertWithinCreditLimits(
        { email: "x@example.com", orgId: "org-1" },
        { db, now },
      ),
    ).rejects.toMatchObject({ details: { kind: "monthly" } });
    expect(limitHits).toEqual(["monthly"]);
    vi.unstubAllEnvs();
    resetAppConfigForTests();
    await pglite.close();
  });
});
