import { beforeEach, describe, expect, it, vi } from "vitest";

const { evaluateModuleLoadedMock, readLaunchDarklyFlagMock } = vi.hoisted(
  () => ({
    evaluateModuleLoadedMock: vi.fn(),
    readLaunchDarklyFlagMock: vi.fn(),
  }),
);

vi.mock("../../action.js", () => ({
  defineAction: (definition: unknown) => definition,
}));

vi.mock("../evaluate.js", () => {
  evaluateModuleLoadedMock();
  return {
    readLaunchDarklyFlag: (...args: unknown[]) =>
      readLaunchDarklyFlagMock(...args),
  };
});

const action = (await import("./get-launchdarkly-flags.js")).default;

beforeEach(() => {
  readLaunchDarklyFlagMock.mockReset();
});

describe("get-launchdarkly-flags action", () => {
  it("loads LaunchDarkly evaluation only when the action runs", async () => {
    expect(evaluateModuleLoadedMock).not.toHaveBeenCalled();
    readLaunchDarklyFlagMock.mockResolvedValue(false);

    await action.run(
      { keys: ["new-editor"] },
      { userEmail: "ada@example.com", caller: "frontend" },
    );

    expect(evaluateModuleLoadedMock).toHaveBeenCalledOnce();
  });

  it("evaluates each requested key for the caller's identity", async () => {
    readLaunchDarklyFlagMock.mockImplementation(
      async (key: string) => key === "new-editor",
    );

    const result = await action.run(
      { keys: ["new-editor", "beta-export"] },
      { userEmail: "ada@example.com", orgId: "org-1", caller: "frontend" },
    );

    expect(result).toEqual({
      flags: { "new-editor": true, "beta-export": false },
      errors: {},
    });
    expect(readLaunchDarklyFlagMock).toHaveBeenCalledWith(
      "new-editor",
      { userEmail: "ada@example.com", orgId: "org-1" },
      false,
    );
  });

  it("returns a failed key as an error without dropping the others", async () => {
    readLaunchDarklyFlagMock.mockImplementation(async (key: string) => {
      if (key === "bad") throw new Error("could not evaluate");
      return true;
    });

    const result = await action.run(
      { keys: ["good", "bad"] },
      { caller: "frontend" },
    );

    expect(result).toEqual({
      flags: { good: true },
      errors: { bad: "could not evaluate" },
    });
  });

  it("passes a custom defaultValue through to every evaluation", async () => {
    readLaunchDarklyFlagMock.mockResolvedValue(true);

    await action.run(
      { keys: ["new-editor"], defaultValue: true },
      { caller: "frontend" },
    );

    expect(readLaunchDarklyFlagMock).toHaveBeenCalledWith(
      "new-editor",
      { userEmail: undefined, orgId: undefined },
      true,
    );
  });

  it("de-duplicates repeated keys into a single evaluation", async () => {
    readLaunchDarklyFlagMock.mockResolvedValue(false);

    await action.run(
      { keys: ["new-editor", "new-editor"] },
      { caller: "frontend" },
    );

    expect(readLaunchDarklyFlagMock).toHaveBeenCalledTimes(1);
  });
});

it("keeps get-launchdarkly-flags in the app, off MCP", async () => {
  const { default: action } = await import("./get-launchdarkly-flags.js");
  expect(action.mcpTool).toBe(false);
});
