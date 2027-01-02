import { sql, type SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { closeDbExec, getDbExec } from "../db/client.js";
import {
  directShareRoles,
  directSharesSince,
  forgetDirectShares,
  noDirectRoleAbove,
  recordDirectShare,
  recordDirectShares,
  restoreDirectShare,
  shareRowPredates,
} from "./direct-shares.js";

const previousUrl = process.env.DATABASE_URL;

beforeAll(async () => {
  await closeDbExec();
  process.env.DATABASE_URL = "pglite:memory";
});

afterAll(async () => {
  vi.restoreAllMocks();
  await closeDbExec();
  if (previousUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = previousUrl;
});

async function rolesOf(resourceType: string, ...ids: string[]) {
  const roles = await directShareRoles(resourceType, ids);
  return ids.map((id) => roles.get(id) ?? null);
}

async function holds(condition: SQL | undefined) {
  if (!condition) return "always";
  const query = new PgDialect().sqlToQuery(
    sql`select 1 as held where ${condition}`,
  );
  // raw-sql-ok: the text is drizzle's own compiled query, with its numbered placeholders turned into the question marks the executor binds; every value stays a bound argument.
  const { rows } = await getDbExec().execute({
    sql: query.sql.replace(/\$\d+/g, "?"),
    args: query.params,
  });
  return rows.length === 1;
}

describe("directSharesSince", () => {
  it("sets the start the first time and keeps it after", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1_765_000_000_000);
    expect(await directSharesSince()).toBe(1_765_000_000_000);

    vi.spyOn(Date, "now").mockReturnValue(1_766_000_000_000);
    expect(await directSharesSince()).toBe(1_765_000_000_000);
    vi.restoreAllMocks();
  });
});

describe("shareRowPredates", () => {
  const since = Date.parse("2026-12-14T12:00:00.000Z");

  it("reads ISO times with a zone", () => {
    expect(shareRowPredates("2026-12-14T11:59:59.999Z", since)).toBe(true);
    expect(shareRowPredates("2026-12-14T12:00:00.000Z", since)).toBe(false);
    expect(shareRowPredates("2026-12-14T12:00:00.001Z", since)).toBe(false);
    expect(shareRowPredates("2026-12-14T12:30:00+01:00", since)).toBe(true);
    expect(shareRowPredates("2026-12-14T13:30:00+01:00", since)).toBe(false);
  });

  it("reads Postgres text times", () => {
    expect(shareRowPredates("2026-12-14 11:59:59.123456+00", since)).toBe(true);
    expect(shareRowPredates("2026-12-14 12:00:00.500123+00", since)).toBe(
      false,
    );
    expect(shareRowPredates("2026-12-14 12:30:00+01", since)).toBe(true);
    expect(shareRowPredates("2026-12-14 13:30:00+01", since)).toBe(false);
  });

  it("reads a time with no zone as UTC", () => {
    expect(shareRowPredates("2026-12-14 11:59:59", since)).toBe(true);
    expect(shareRowPredates("2026-12-14 12:00:01", since)).toBe(false);
    expect(shareRowPredates(" 2026-12-14T12:00:01Z ", since)).toBe(false);
  });

  it("counts a time it can't read as before", () => {
    expect(shareRowPredates("not a time", since)).toBe(true);
    expect(shareRowPredates(Date.parse("2026-12-15"), since)).toBe(true);
    expect(shareRowPredates(null, since)).toBe(true);
  });
});

describe("recording direct shares", () => {
  it("records each share row's role", async () => {
    await recordDirectShare("record-type", "share-a", "viewer");
    await recordDirectShares("record-type", [
      { id: "share-b", role: "editor" },
      { id: "share-c", role: "commenter" },
    ]);

    expect(
      await rolesOf("record-type", "share-a", "share-b", "share-c", "share-d"),
    ).toEqual(["viewer", "editor", "commenter", null]);
    expect(await rolesOf("other-type", "share-a")).toEqual([null]);
  });

  it("overwrites a row's role, unless told to keep it", async () => {
    await recordDirectShare("overwrite-type", "share-a", "viewer");
    await recordDirectShare("overwrite-type", "share-a", "admin");
    await recordDirectShare("overwrite-type", "share-b", "viewer");

    await recordDirectShares(
      "overwrite-type",
      [
        { id: "share-b", role: "editor" },
        { id: "share-c", role: "commenter" },
      ],
      { keepExisting: true },
    );

    expect(
      await rolesOf("overwrite-type", "share-a", "share-b", "share-c"),
    ).toEqual(["admin", "viewer", "commenter"]);
  });

  it("takes the last role given for a row listed twice", async () => {
    await recordDirectShares("twice-type", [
      { id: "share-a", role: "viewer" },
      { id: "share-a", role: "editor" },
    ]);

    expect(await rolesOf("twice-type", "share-a")).toEqual(["editor"]);
  });

  it("records, reads and forgets more rows than fit in one query", async () => {
    const ids = Array.from({ length: 450 }, (_, i) => `share-${i}`);
    await recordDirectShares(
      "many-type",
      ids.map((id) => ({ id, role: "viewer" as const })),
    );

    const recorded = await directShareRoles("many-type", ids);
    expect(recorded.size).toBe(450);
    expect([...recorded.values()].every((role) => role === "viewer")).toBe(
      true,
    );

    await forgetDirectShares("many-type", ids.slice(0, 430));
    expect(
      [...(await directShareRoles("many-type", ids)).keys()].sort(),
    ).toEqual(ids.slice(430).sort());
  });

  it("does nothing with no rows", async () => {
    await recordDirectShares("empty-type", []);
    await forgetDirectShares("empty-type", []);
    expect((await directShareRoles("empty-type", [])).size).toBe(0);
  });

  it("ignores a stored role it doesn't know", async () => {
    await getDbExec().execute({
      sql: "INSERT INTO resource_direct_shares (resource_type, share_id, role) VALUES (?, ?, ?), (?, ?, ?)",
      args: [
        "odd-type",
        "share-a",
        "owner",
        "odd-type",
        "share-b",
        "commenter",
      ],
    });

    expect(await rolesOf("odd-type", "share-a", "share-b")).toEqual([
      null,
      "commenter",
    ]);
  });

  it("forgets only the rows and type named", async () => {
    await recordDirectShares("forget-type", [
      { id: "share-a", role: "viewer" },
      { id: "share-b", role: "editor" },
    ]);
    await recordDirectShare("kept-type", "share-a", "admin");

    await forgetDirectShares("forget-type", ["share-a"]);

    expect(await rolesOf("forget-type", "share-a", "share-b")).toEqual([
      null,
      "editor",
    ]);
    expect(await rolesOf("kept-type", "share-a")).toEqual(["admin"]);
  });
});

describe("restoreDirectShare", () => {
  it("puts the previous role back while the written one is still there", async () => {
    await recordDirectShare("restore-type", "share-a", "editor");
    await recordDirectShare("restore-type", "share-b", "admin");

    await restoreDirectShare("restore-type", "share-a", "viewer", "editor");
    await restoreDirectShare("restore-type", "share-b", "viewer", "editor");

    expect(await rolesOf("restore-type", "share-a", "share-b")).toEqual([
      "viewer",
      "admin",
    ]);
  });

  it("takes the entry away when there was none, unless it changed", async () => {
    await recordDirectShare("unrecord-type", "share-a", "editor");
    await recordDirectShare("unrecord-type", "share-b", "admin");
    await recordDirectShare("other-unrecord-type", "share-a", "editor");

    await restoreDirectShare("unrecord-type", "share-a", null, "editor");
    await restoreDirectShare("unrecord-type", "share-b", null, "editor");

    expect(await rolesOf("unrecord-type", "share-a", "share-b")).toEqual([
      null,
      "admin",
    ]);
    expect(await rolesOf("other-unrecord-type", "share-a")).toEqual(["editor"]);
  });
});

describe("noDirectRoleAbove", () => {
  it("has no condition when no role is stronger", () => {
    expect(noDirectRoleAbove("above-type", "share-a", "admin")).toBeUndefined();
  });

  it("holds while the row gives no direct role above the one named", async () => {
    await recordDirectShare("above-type", "share-viewer", "viewer");
    await recordDirectShare("above-type", "share-commenter", "commenter");
    await recordDirectShare("above-type", "share-editor", "editor");
    await recordDirectShare("above-type", "share-admin", "admin");
    await recordDirectShare("elsewhere-type", "share-none", "admin");

    const check = (
      id: string,
      role: "viewer" | "commenter" | "editor" | null,
    ) => holds(noDirectRoleAbove("above-type", id, role));

    expect(await check("share-none", null)).toBe(true);
    expect(await check("share-viewer", null)).toBe(false);
    expect(await check("share-viewer", "viewer")).toBe(true);
    expect(await check("share-commenter", "viewer")).toBe(false);
    expect(await check("share-commenter", "commenter")).toBe(true);
    expect(await check("share-editor", "commenter")).toBe(false);
    expect(await check("share-editor", "editor")).toBe(true);
    expect(await check("share-admin", "editor")).toBe(false);
    expect(await check("share-none", "viewer")).toBe(true);
  });
});
