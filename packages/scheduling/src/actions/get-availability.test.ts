import { expect, it, vi } from "vitest";

import { aggregateBusy } from "../server/availability-engine.js";
import action from "./get-availability.js";

vi.mock("./_helpers.js", () => ({
  currentUserEmail: () => "alice@example.test",
}));
vi.mock("../server/availability-engine.js", () => ({
  aggregateBusy: vi.fn(async () => []),
}));

it("checks the caller before loading calendar data", async () => {
  const range = { from: "2026-12-01", to: "2026-12-02" };
  const ctx = { caller: "frontend" as const, userEmail: "alice@example.test" };
  await expect(
    action.run({ ...range, userEmail: "bob@example.test" }, ctx),
  ).rejects.toMatchObject({ statusCode: 403 });
  expect(aggregateBusy).not.toHaveBeenCalled();
  await action.run(range, ctx);
  expect(aggregateBusy).toHaveBeenCalledWith(
    expect.objectContaining({ userEmail: ctx.userEmail }),
  );
});
