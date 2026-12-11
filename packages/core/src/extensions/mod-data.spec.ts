import { expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import type { ActionRunContext } from "../action.js";
import type { DbExec } from "../db/client.js";
import { getModData, setModData } from "./mod-data.js";
import {
  EXTENSION_DATA_CREATE_SQL,
  EXTENSION_DATA_ITEM_INDEX_SQL,
} from "./schema.js";

let fixtureDb: DbExec;

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => fixtureDb,
}));

vi.mock("./store.js", () => ({
  ensureExtensionsTables: async () => {
    // raw-sql-ok: constant fixture DDL from schema.ts with no interpolated values
    await fixtureDb.execute(EXTENSION_DATA_CREATE_SQL);
    // raw-sql-ok: constant fixture DDL from schema.ts with no interpolated values
    await fixtureDb.execute(EXTENSION_DATA_ITEM_INDEX_SQL);
  },
}));

it("keeps private mod data within its app, mod, user and organization and limits shared writes to admins", async () => {
  const db = await createTestPglite({ reuseEmptyBootstrap: true });
  try {
    await db.exec(`CREATE TABLE org_members (
      org_id TEXT, email TEXT, role TEXT, federation_removal_pending_at TEXT
    )`);
    await db.query(
      "INSERT INTO org_members (org_id, email, role) VALUES (?, ?, ?), (?, ?, ?), (?, ?, ?)",
      [
        "org-a",
        "owner@example.test",
        "owner",
        "org-a",
        "member@example.test",
        "member",
        "org-b",
        "owner@example.test",
        "owner",
      ],
    );
    await db.transaction(async (tx) => {
      fixtureDb = tx;
      const owner: ActionRunContext = {
        caller: "frontend",
        appId: "app-a",
        orgId: "org-a",
        userEmail: "Owner@example.test",
      };
      const member = { ...owner, userEmail: "member@example.test" };
      const otherOrg = { ...owner, orgId: "org-b" };
      const option = { modId: "pins", collection: "options", itemId: "color" };
      const record = {
        ...option,
        collection: "app-a.document",
        itemId: "document:1",
      };
      const shared = { ...record, scope: "org" as const };

      await setModData.run({ ...option, data: "blue" }, owner);
      await setModData.run({ ...record, data: { note: "Private" } }, owner);
      await setModData.run({ ...shared, data: null }, owner);
      await expect(getModData.run(shared, member)).resolves.toEqual({
        found: true,
        data: null,
      });
      await setModData.run({ ...shared, data: { note: "Shared" } }, owner);

      await expect(getModData.run(option, owner)).resolves.toEqual({
        found: true,
        data: "blue",
      });
      await expect(getModData.run(record, owner)).resolves.toEqual({
        found: true,
        data: { note: "Private" },
      });
      await expect(getModData.run(record, member)).resolves.toEqual({
        found: false,
      });
      await expect(getModData.run(record, otherOrg)).resolves.toEqual({
        found: false,
      });
      await expect(
        getModData.run({ ...record, modId: "another-mod" }, owner),
      ).resolves.toEqual({ found: false });
      await expect(
        getModData.run(record, { ...owner, appId: "app-b" }),
      ).resolves.toEqual({ found: false });
      await expect(getModData.run(shared, member)).resolves.toEqual({
        found: true,
        data: { note: "Shared" },
      });
      await expect(getModData.run(shared, otherOrg)).resolves.toEqual({
        found: false,
      });
      await expect(
        setModData.run({ ...shared, data: null }, member),
      ).rejects.toMatchObject({ statusCode: 403 });
    });
  } finally {
    await db.close();
  }
});
