import { createRequire } from "node:module";

import { drizzle } from "drizzle-orm/pglite";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as schema from "../db/schema.js";

const status = vi.hoisted(() => ({ creditsBilled: null as number | null }));

vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/server")>()),
  getBuilderBranchStatus: vi.fn(async () => ({ ...status })),
}));

const { assertCanCreateApp, assertWithinCreditLimits, recordBranchCredits } =
  await import("./an-studio-limits.js");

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

describe("AN Studio limits", () => {
  beforeEach(() => {
    status.creditsBilled = null;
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

    await pglite.exec("UPDATE design_credit_usage SET credits = 15");
    await expect(
      assertWithinCreditLimits(owner, { db, now }),
    ).rejects.toMatchObject({
      errorCode: "an_studio_limit_reached",
      details: { kind: "daily", resetsAt: "2026-12-03T00:00:00.000Z" },
    });
    await pglite.close();
  });

  it("refuses a sixth app", async () => {
    const { pglite, db } = await setup();
    for (let i = 0; i < 4; i++) {
      await pglite.query("INSERT INTO an_studio_apps VALUES ($1, $2)", [
        `d${i}`,
        owner.email,
      ]);
    }
    await expect(assertCanCreateApp(owner, { db })).resolves.toBeUndefined();

    await pglite.query("INSERT INTO an_studio_apps VALUES ('d4', $1)", [
      owner.email,
    ]);
    await expect(assertCanCreateApp(owner, { db })).rejects.toMatchObject({
      errorCode: "an_studio_limit_reached",
      details: { kind: "apps", count: 5 },
    });
    await pglite.close();
  });
});
