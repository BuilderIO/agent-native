import { runMigrations } from "@agent-native/core/db";
import { describe, expect, it, vi } from "vitest";

import { orderMigrationsByVersion } from "./migration-order";

vi.mock("@agent-native/core/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@agent-native/core/db")>();
  return { ...actual, runMigrations: vi.fn(actual.runMigrations) };
});

describe("orderMigrationsByVersion", () => {
  it("registers team vocabulary at its own version after the existing Clips migrations", async () => {
    await import("../plugins/db.js");
    const list = vi
      .mocked(runMigrations)
      .mock.calls.find(
        ([, options]) => options.table === "clips_migrations",
      )?.[0];
    if (!Array.isArray(list)) throw new Error("Clips migrations missing");
    const team = list.find((row) => row.name === "team-vocabulary-unique-term");
    if (!team) throw new Error("Missing team migration");
    expect(team.version).toBeGreaterThan(113);
    expect(list.filter((row) => row.version === team.version)).toHaveLength(1);
  });
  it("keeps newer numbered migrations after older entries from the base branch", () => {
    const ordered = orderMigrationsByVersion([
      { version: 91, name: "feature" },
      { version: 85, name: "base-tail" },
      { version: 86, name: "base-next" },
      { version: 90, name: "base-last" },
    ]);

    expect(ordered.map((migration) => migration.version)).toEqual([
      85, 86, 90, 91,
    ]);
    expect(ordered.map((migration) => migration.name)).toEqual([
      "base-tail",
      "base-next",
      "base-last",
      "feature",
    ]);
  });
});
