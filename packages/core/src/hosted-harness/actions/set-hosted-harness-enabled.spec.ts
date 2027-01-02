import { beforeEach, describe, expect, it, vi } from "vitest";

import { isAuthoredActionError } from "../../action.js";
import action from "./set-hosted-harness-enabled.js";

const mocks = vi.hoisted(() => ({
  getOrgRoleForEmail: vi.fn(),
  putOrgSetting: vi.fn(),
}));

vi.mock("../../mcp/actions/service-token-access.js", () => ({
  getOrgRoleForEmail: mocks.getOrgRoleForEmail,
}));

vi.mock("../../settings/org-settings.js", () => ({
  putOrgSetting: mocks.putOrgSetting,
}));

const run = (context: { userEmail?: string; orgId?: string }) =>
  Promise.resolve(
    action.run({ enabled: true }, { caller: "http", ...context }),
  ).then(
    () => undefined,
    (error: unknown) => error,
  );

describe("set-hosted-harness-enabled", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it.each([
    {
      name: "a missing sign-in",
      context: { orgId: "org-example" },
      statusCode: 401,
      message: "Sign in to manage hosted harnesses.",
    },
    {
      name: "no selected organization",
      context: { userEmail: "user@example.com" },
      statusCode: 400,
      message: "Select an organization to manage harnesses.",
    },
  ])("refuses $name", async ({ context, statusCode, message }) => {
    const error = await run(context);

    expect(isAuthoredActionError(error)).toBe(true);
    expect(error).toMatchObject({
      message,
      statusCode,
      errorCode: "action_failed",
    });
    expect(mocks.getOrgRoleForEmail).not.toHaveBeenCalled();
    expect(mocks.putOrgSetting).not.toHaveBeenCalled();
  });

  it.each(["member", null])("refuses the %s role", async (role) => {
    mocks.getOrgRoleForEmail.mockResolvedValue(role);

    const error = await run({
      userEmail: "user@example.com",
      orgId: "org-example",
    });

    expect(isAuthoredActionError(error)).toBe(true);
    expect(error).toMatchObject({
      message:
        "Only organization owners and admins can manage hosted harnesses.",
      statusCode: 403,
      errorCode: "action_failed",
    });
    expect(mocks.putOrgSetting).not.toHaveBeenCalled();
  });

  it("allows an admin through to the setting write", async () => {
    mocks.getOrgRoleForEmail.mockResolvedValue("admin");
    // The sentinel rejection ends the run at the write; the test asserts only
    // that the authorization gate passed, not what happens after the write.
    const written = new Error("written");
    mocks.putOrgSetting.mockRejectedValue(written);

    const error = await run({
      userEmail: "admin@example.com",
      orgId: "org-example",
    });

    expect(error).toBe(written);
    expect(mocks.putOrgSetting).toHaveBeenCalledWith(
      "org-example",
      expect.any(String),
      { enabled: true },
    );
  });
});
