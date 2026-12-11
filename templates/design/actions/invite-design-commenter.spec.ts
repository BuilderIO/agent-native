import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  grant: vi.fn(),
  announce: vi.fn(),
  requireAnStudio: vi.fn(),
}));

vi.mock("@agent-native/core/sharing", () => ({
  grantResourceAccess: mocks.grant,
  announceResourceAccessChange: mocks.announce,
}));
vi.mock("../server/lib/an-studio.js", () => ({
  requireAnStudio: mocks.requireAnStudio,
}));
vi.mock("../server/db/index.js", () => ({}));

import inviteDesignCommenter from "./invite-design-commenter.js";

describe("invite-design-commenter", () => {
  beforeEach(() => {
    mocks.grant.mockReset().mockResolvedValue({
      role: "commenter",
      extensionTargetsBefore: [],
    });
    mocks.announce.mockReset();
    mocks.requireAnStudio.mockReset().mockResolvedValue(undefined);
  });

  it("grants only the commenter role, as an editor, never lowering a role", async () => {
    await inviteDesignCommenter.run({ designId: "d1", email: "a@b.co" }, {});
    expect(mocks.grant).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "commenter",
        keepStrongerRole: true,
        actorMinRole: "editor",
      }),
    );
  });

  it("does nothing when the flag is off", async () => {
    mocks.requireAnStudio.mockRejectedValue(new Error("off"));
    await expect(
      inviteDesignCommenter.run({ designId: "d1", email: "a@b.co" }, {}),
    ).rejects.toThrow("off");
    expect(mocks.grant).not.toHaveBeenCalled();
  });
});
