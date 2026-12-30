import { missingKeysFromColumns } from "@agent-native/toolkit/dashboard/panel-render-contract";
import { expect, it } from "vitest";

import {
  mocks,
  captureDashboardPanel,
  dashboard,
  result,
  CTX,
} from "./__tests__/panel-capture-fixtures";

it("captures legacy columns consistently with the renderer and verification", async () => {
  const panel = {
    id: "accounts",
    title: "Accounts",
    source: "bigquery",
    chartType: "table" as const,
    width: 2,
    sql: "SELECT name, private FROM accounts",
    config: {
      columns: [
        null,
        { key: "name", linkKey: {} },
        { key: "private", hidden: "true" },
      ] as never,
    },
  };
  mocks.getDashboard.mockResolvedValue(dashboard([panel]));
  mocks.resolvePanel.mockResolvedValue(
    result([{ name: "Acme", private: "secret" }]),
  );

  const capture = await captureDashboardPanel(
    { dashboardId: "growth", panelId: "accounts" },
    CTX,
  );

  expect(capture.columns).toEqual(["name"]);
  expect(capture.rows).toEqual([["Acme"]]);
  expect(missingKeysFromColumns(["name", "private"], panel)).toEqual([]);
});
