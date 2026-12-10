import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ resolveAccess: vi.fn() }));

vi.mock("@agent-native/core/sharing", () => ({
  resolveAccess: mocks.resolveAccess,
}));

import { designRoleFor } from "./design-roles.js";

describe("designRoleFor", () => {
  beforeEach(() => mocks.resolveAccess.mockReset());

  it.each([
    ["owner", "owner"],
    ["admin", "owner"],
    ["editor", "editor"],
    ["commenter", "commenter"],
  ])("maps %s access to %s", async (shareRole, expected) => {
    mocks.resolveAccess.mockResolvedValue({ role: shareRole });
    await expect(designRoleFor("d1")).resolves.toBe(expected);
  });

  it("gives viewers and strangers no role", async () => {
    mocks.resolveAccess.mockResolvedValueOnce({ role: "viewer" });
    await expect(designRoleFor("d1")).resolves.toBeNull();
    mocks.resolveAccess.mockResolvedValueOnce(null);
    await expect(designRoleFor("d1")).resolves.toBeNull();
  });
});
