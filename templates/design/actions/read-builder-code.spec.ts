import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  assertAccess: vi.fn(),
  fusionApp: vi.fn(),
}));
const { BuilderBranchFilesError } = vi.hoisted(() => ({
  BuilderBranchFilesError: class extends Error {
    constructor(
      public code: string,
      message: string,
    ) {
      super(message);
    }
  },
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
  fail: (message: string, opts: { errorCode: string; statusCode: number }) => {
    throw Object.assign(new Error(message), opts);
  },
}));
vi.mock("@agent-native/core/server", () => ({
  BuilderBranchFilesError,
  readBuilderBranchFiles: mocks.read,
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("../server/db/index.js", () => ({ schema: {} }));
vi.mock("../server/lib/an-studio.js", () => ({ requireAnStudio: vi.fn() }));
vi.mock("../server/lib/fusion-errors.js", () => ({
  failureMessage: (e: Error) => e.message,
}));
vi.mock("../server/lib/owner-access.js", () => ({
  withOwnerBuilderAccess: (_id: string, fn: () => Promise<unknown>) => fn(),
}));
vi.mock("../shared/full-app.js", () => ({ readFusionApp: mocks.fusionApp }));

import action from "./read-builder-code.js";

const bytes = (s: string) => new TextEncoder().encode(s);

describe("read-builder-code", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertAccess.mockResolvedValue({ resource: { data: "{}" } });
    mocks.fusionApp.mockReturnValue({ projectId: "p1", branchName: "b1" });
    mocks.read.mockResolvedValue({
      files: [
        { path: "src/a.ts", content: bytes("hi") },
        { path: "logo.png", content: new Uint8Array([0xff, 0xfe, 0x00]) },
      ],
      skipped: [{ path: "link", reason: "symlink" }],
    });
  });

  it("lists files with the skipped ones, then reads text and flags binary", async () => {
    await expect(action.run({ designId: "d1" }, {})).resolves.toEqual({
      files: [
        { path: "src/a.ts", size: 2 },
        { path: "logo.png", size: 3 },
      ],
      skipped: [{ path: "link", reason: "symlink" }],
    });
    await expect(
      action.run({ designId: "d1", path: "src/a.ts" }, {}),
    ).resolves.toMatchObject({ file: { path: "src/a.ts", content: "hi" } });
    await expect(
      action.run({ designId: "d1", path: "logo.png" }, {}),
    ).resolves.toMatchObject({ file: { content: null } });
    expect(mocks.read).toHaveBeenCalledWith(
      expect.objectContaining({ appPath: "." }),
    );
  });

  it("refuses without read access before touching Builder", async () => {
    mocks.assertAccess.mockRejectedValue(new Error("forbidden"));
    await expect(action.run({ designId: "d1" }, {})).rejects.toThrow(
      "forbidden",
    );
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("answers 409 while the agent is working and 404 for an unknown file", async () => {
    mocks.read.mockRejectedValueOnce(
      new BuilderBranchFilesError("unverified", "agent busy"),
    );
    await expect(action.run({ designId: "d1" }, {})).rejects.toMatchObject({
      errorCode: "code_unavailable",
      statusCode: 409,
    });
    await expect(
      action.run({ designId: "d1", path: "nope" }, {}),
    ).rejects.toMatchObject({ errorCode: "not_found" });
  });
});
