import { createRequire } from "node:module";

import { runWithRequestContext } from "@agent-native/core/server/request-context";
import { drizzle } from "drizzle-orm/pglite";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import * as schema from "../db/schema.js";

const require = createRequire(
  new URL("../../../../packages/core/package.json", import.meta.url),
);
const { PGlite } = require("@electric-sql/pglite");

const mocks = vi.hoisted(() => ({
  pglite: undefined as any,
  db: undefined as any,
}));

vi.mock("../db/index.js", () => ({ getDb: () => mocks.db, schema }));

vi.mock("@agent-native/core/db", () => ({
  getDbExec: () => ({
    execute: async ({ sql, args }: { sql: string; args: unknown[] }) => {
      let index = 0;
      const result = await mocks.pglite.query(
        sql.replace(/\?/g, () => `$${++index}`),
        args,
      );
      return { rows: result.rows };
    },
  }),
}));

import {
  GETTING_STARTED_STEPS,
  hasBuiltApp,
  hasInvitedTeammate,
  hasMadeEdit,
  hasSharedDesign,
} from "./getting-started.js";

const ME = "me@example.com";
const SHARES = `
  id TEXT PRIMARY KEY, resource_id TEXT NOT NULL, principal_type TEXT NOT NULL,
  principal_id TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'viewer',
  created_by TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT '',
  notified_at TEXT`;
const OWNABLE = `owner_email TEXT NOT NULL, org_id TEXT, visibility TEXT NOT NULL DEFAULT 'private'`;

const ctx = (orgId: string | null = null) => ({
  sessionId: ME,
  userEmail: ME,
  orgId,
});
const as = <T>(work: () => Promise<T>, orgId?: string) =>
  runWithRequestContext({ userEmail: ME, orgId }, work);

describe("Getting started completion", () => {
  beforeAll(async () => {
    mocks.pglite = await PGlite.create("memory://");
    mocks.db = drizzle(mocks.pglite, { schema });
    await mocks.pglite.exec(`
      CREATE TABLE designs (id TEXT PRIMARY KEY, ${OWNABLE});
      CREATE TABLE design_shares (${SHARES});
      CREATE TABLE an_studio_apps (design_id TEXT PRIMARY KEY, owner_email TEXT NOT NULL);
      CREATE TABLE design_fusion_edits (id TEXT PRIMARY KEY, owner_email TEXT NOT NULL);
      CREATE TABLE org_members (
        id TEXT PRIMARY KEY, org_id TEXT NOT NULL, email TEXT NOT NULL,
        federation_removal_pending_at BIGINT);
      CREATE TABLE org_invitations (
        id TEXT PRIMARY KEY, org_id TEXT NOT NULL, status TEXT NOT NULL);
    `);
  });

  afterAll(async () => {
    await mocks.pglite.close();
  });

  beforeEach(async () => {
    await mocks.pglite.exec(`
      TRUNCATE designs, design_shares, an_studio_apps, design_fusion_edits,
        org_members, org_invitations;
    `);
  });

  const insert = (sql: string, ...args: unknown[]) =>
    mocks.pglite.query(sql, args);

  it("lists the four steps in order", () => {
    expect(GETTING_STARTED_STEPS.map((step) => step.id)).toEqual([
      "build-app",
      "make-edits",
      "share-feedback",
      "invite-teammate",
    ]);
  });

  // oracle-change: checklist steps create-design, use-real-data and save-template were removed
  it("counts only apps the user owns", async () => {
    await insert(
      `INSERT INTO an_studio_apps VALUES ('d1', 'other@example.com')`,
    );
    expect(await as(() => hasBuiltApp(ctx()))).toBe(false);
    await insert(`INSERT INTO an_studio_apps VALUES ('d2', 'ME@example.com')`);
    expect(await as(() => hasBuiltApp(ctx()))).toBe(true);
  });

  it("counts only edits the user owns", async () => {
    await insert(
      `INSERT INTO design_fusion_edits VALUES ('e1', 'other@example.com')`,
    );
    expect(await as(() => hasMadeEdit(ctx()))).toBe(false);
    await insert(`INSERT INTO design_fusion_edits VALUES ('e2', $1)`, ME);
    expect(await as(() => hasMadeEdit(ctx()))).toBe(true);
  });

  it("is false without a signed-in user instead of guessing", async () => {
    await insert(`INSERT INTO an_studio_apps VALUES ('d1', $1)`, ME);
    expect(await hasBuiltApp({ sessionId: "local" })).toBe(false);
  });

  it("does not treat default org visibility or a self grant as sharing", async () => {
    await insert(
      `INSERT INTO designs (id, owner_email, org_id, visibility) VALUES ('d1', $1, 'org-1', 'org')`,
      ME,
    );
    await insert(
      `INSERT INTO design_shares (id, resource_id, principal_type, principal_id, created_by) VALUES ('g1', 'd1', 'user', $1, $1)`,
      ME,
    );
    expect(await as(() => hasSharedDesign(ctx("org-1")), "org-1")).toBe(false);

    await insert(
      `INSERT INTO design_shares (id, resource_id, principal_type, principal_id, created_by) VALUES ('g2', 'd1', 'user', 'friend@example.com', $1)`,
      ME,
    );
    expect(await as(() => hasSharedDesign(ctx("org-1")), "org-1")).toBe(true);
  });

  it("counts a public link as sharing", async () => {
    await insert(
      `INSERT INTO designs (id, owner_email, visibility) VALUES ('d1', $1, 'public')`,
      ME,
    );
    expect(await as(() => hasSharedDesign(ctx()))).toBe(true);
  });

  it("is false for someone else's grant on a design the user does not own", async () => {
    await insert(
      `INSERT INTO designs (id, owner_email) VALUES ('d1', 'other@example.com')`,
    );
    await insert(
      `INSERT INTO design_shares (id, resource_id, principal_type, principal_id) VALUES ('g1', 'd1', 'user', $1)`,
      ME,
    );
    expect(await as(() => hasSharedDesign(ctx()))).toBe(false);
  });

  it("needs another member or a pending invitation in the organization", async () => {
    expect(await hasInvitedTeammate(ctx(null))).toBe(false);
    await insert(
      `INSERT INTO org_members (id, org_id, email) VALUES ('m1', 'org-1', $1)`,
      ME,
    );
    expect(await hasInvitedTeammate(ctx("org-1"))).toBe(false);
    await insert(
      `INSERT INTO org_invitations (id, org_id, status) VALUES ('i1', 'org-1', 'accepted')`,
    );
    expect(await hasInvitedTeammate(ctx("org-1"))).toBe(false);
    await insert(
      `INSERT INTO org_invitations (id, org_id, status) VALUES ('i2', 'org-1', 'pending')`,
    );
    expect(await hasInvitedTeammate(ctx("org-1"))).toBe(true);
    await mocks.pglite.exec(`TRUNCATE org_invitations`);
    await insert(
      `INSERT INTO org_members (id, org_id, email) VALUES ('m2', 'org-1', 'mate@example.com')`,
    );
    expect(await hasInvitedTeammate(ctx("org-1"))).toBe(true);
    expect(await hasInvitedTeammate(ctx("org-2"))).toBe(false);
  });

  it("rejects when the organization read fails instead of answering no", async () => {
    await mocks.pglite.exec(
      `ALTER TABLE org_members RENAME COLUMN org_id TO org`,
    );
    await expect(hasInvitedTeammate(ctx("org-1"))).rejects.toThrow();
    await mocks.pglite.exec(
      `ALTER TABLE org_members RENAME COLUMN org TO org_id`,
    );
  });
});
