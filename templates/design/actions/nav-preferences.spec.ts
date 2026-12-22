import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getRequestUserEmail: vi.fn<() => string | undefined>(),
  getUserSetting: vi.fn(),
  mutateUserSetting: vi.fn(),
}));

vi.mock("@agent-native/core/server", () => ({
  getRequestUserEmail: mocks.getRequestUserEmail,
}));
vi.mock("@agent-native/core/settings", () => ({
  getUserSetting: mocks.getUserSetting,
  mutateUserSetting: mocks.mutateUserSetting,
}));

import dismiss from "./dismiss-invite-card.js";
import get from "./get-nav-preferences.js";

let stored: unknown = null;

beforeEach(() => {
  vi.clearAllMocks();
  stored = null;
  mocks.getRequestUserEmail.mockReturnValue("designer@example.com");
  mocks.getUserSetting.mockImplementation(async () => stored);
  mocks.mutateUserSetting.mockImplementation(
    async (_email: string, _key: string, update: (c: unknown) => unknown) => {
      stored = update(stored);
    },
  );
});

describe("nav preferences", () => {
  it("starts with no dismissed organizations", async () => {
    await expect(get.run({})).resolves.toEqual({ dismissedInviteOrgIds: [] });
  });

  it("remembers each dismissed organization once", async () => {
    await dismiss.run({ orgId: "org-1" });
    await dismiss.run({ orgId: "org-1" });
    await expect(dismiss.run({ orgId: "org-2" })).resolves.toEqual({
      dismissedInviteOrgIds: ["org-1", "org-2"],
    });
    await expect(get.run({})).resolves.toEqual({
      dismissedInviteOrgIds: ["org-1", "org-2"],
    });
  });

  it("shows the card again when the stored value is unreadable", async () => {
    stored = { dismissedInviteOrgIds: "org-1" };
    await expect(get.run({})).resolves.toEqual({ dismissedInviteOrgIds: [] });
  });

  it("refuses a signed-out caller", async () => {
    mocks.getRequestUserEmail.mockReturnValue(undefined);
    await expect(dismiss.run({ orgId: "org-1" })).rejects.toMatchObject({
      statusCode: 401,
    });
    expect(mocks.mutateUserSetting).not.toHaveBeenCalled();
  });
});
