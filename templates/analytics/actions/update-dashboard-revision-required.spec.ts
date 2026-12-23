import { expect, it, vi } from "vitest";

import updateDashboard from "./update-dashboard";

const store = vi.hoisted(() => ({ retry: vi.fn() }));
vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/server")>()),
  getRequestOrgId: () => null,
  getRequestUserEmail: () => "fixture@example.test",
}));
vi.mock("../server/lib/dashboards-store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../server/lib/dashboards-store")>()),
  upsertDashboardWithRetryOutcome: store.retry,
}));

it("rejects an unfenced tool removal before entering the store retry loop", async () => {
  store.retry.mockRejectedValue(
    new Error("unsafe removal reached the retry loop"),
  );
  await expect(
    updateDashboard.run(
      {
        dashboardId: "fixture",
        ops: [{ op: "remove", path: "/panels/0" }],
      },
      { caller: "tool" },
    ),
  ).rejects.toMatchObject({
    statusCode: 400,
    errorCode: "expected_updated_at_required",
  });
  expect(store.retry).not.toHaveBeenCalled();
});
