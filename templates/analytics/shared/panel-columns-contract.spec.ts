import { projectTableColumns } from "@agent-native/toolkit/dashboard/panel-columns";
import { unknownPanelConfigKeys } from "@agent-native/toolkit/dashboard/panel-render-contract";
import { describe, expect, it } from "vitest";

describe("config.columns on save", () => {
  it("rejects an object keyed by column name", () => {
    const issues = unknownPanelConfigKeys({
      id: "p",
      title: "Rates",
      sql: "SELECT 1",
      source: "bigquery",
      chartType: "table",
      width: 6,
      config: { columns: { discount_rate: { format: "percent" } } },
    });
    expect(issues).toEqual([
      expect.objectContaining({ kind: "invalid-value", key: "columns" }),
    ]);
  });
});

describe("table column projection", () => {
  const keys = new Set(["name", "amount", "level"]);
  it("infers columns only for an unconfigured table and excludes rollup levels", () => {
    expect(projectTableColumns(undefined, keys, "level").visible).toEqual([
      { key: "name" },
      { key: "amount" },
    ]);
    for (const configured of [
      null,
      {},
      [],
      [null, 42],
      [{ key: "unmatched" }],
      [{ key: "level" }],
    ]) {
      expect(projectTableColumns(configured, keys, "level").visible).toEqual(
        [],
      );
    }
  });
  it("keeps an all-hidden table editable without changing its visible projection", () => {
    const config = [
      { key: "name", width: 125.6 },
      { key: "amount", hidden: true, width: -1 },
      null,
      { key: "name", hidden: true },
    ];
    expect(projectTableColumns(config, keys)).toEqual({
      editable: [
        { key: "name", width: 126, hidden: true },
        { key: "amount", hidden: true },
      ],
      visible: [],
    });
  });
});
