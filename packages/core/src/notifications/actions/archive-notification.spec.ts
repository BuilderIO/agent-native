import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ setNotificationArchived: vi.fn() }));
vi.mock("../store.js", () => mocks);

const action = (await import("./archive-notification.js")).default;

beforeEach(() => vi.clearAllMocks());

describe("archive-notification action", () => {
  it("archives the caller's notification instead of deleting it", async () => {
    mocks.setNotificationArchived.mockResolvedValue({
      id: "n-1",
      archivedAt: "2026-12-01T00:00:00.000Z",
    });

    await expect(
      action.run({ id: "n-1" }, { userEmail: "a@example.com" }),
    ).resolves.toEqual({ id: "n-1", archivedAt: "2026-12-01T00:00:00.000Z" });
    expect(mocks.setNotificationArchived).toHaveBeenCalledWith(
      "n-1",
      "a@example.com",
      true,
    );
  });

  it("fails with 404 for a notification the caller does not own", async () => {
    mocks.setNotificationArchived.mockResolvedValue(null);

    await expect(
      action.run({ id: "n-other" }, { userEmail: "a@example.com" }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("refuses an unauthenticated call before touching the store", async () => {
    await expect(action.run({ id: "n-1" }, {})).rejects.toMatchObject({
      statusCode: 401,
    });
    expect(mocks.setNotificationArchived).not.toHaveBeenCalled();
  });
});

it("is offered to the agent only with the other notification tools", async () => {
  const { filterFrameworkToolGroups } =
    await import("../../framework-tools.js");
  const tools = { "archive-notification": {}, "manage-notifications": {} };

  expect(
    Object.keys(filterFrameworkToolGroups(tools, new Set(["automation"]))),
  ).not.toContain("archive-notification");
});
