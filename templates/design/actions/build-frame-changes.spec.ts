import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  enabled: vi.fn(),
  assertAccess: vi.fn(),
  collect: vi.fn(),
  run: vi.fn(),
  inFlight: vi.fn(),
  inserted: [] as unknown[],
  updated: [] as unknown[],
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
  isOutsideAgentCall: () => false,
  fail: (message: string, opts: { errorCode: string }) => {
    throw Object.assign(new Error(message), { errorCode: opts.errorCode });
  },
}));
vi.mock("@agent-native/core/server", () => ({
  createFusionAgentFeed: () => ({
    onEvent: () => undefined,
    finish: () => ({ changedFiles: ["src/Card.tsx"], text: "" }),
  }),
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("../server/db/index.js", () => {
  const chain = {
    from: () => chain,
    where: () => chain,
    limit: async () => mocks.inFlight(),
  };
  return {
    schema: {
      designFusionEdits: {
        id: "id",
        designId: "designId",
        status: "status",
        updatedAt: "updatedAt",
        batchId: "batchId",
      },
    },
    getDb: () => ({
      select: () => chain,
      insert: () => ({
        values: async (rows: unknown) => mocks.inserted.push(rows),
      }),
      update: () => ({
        set: (values: unknown) => ({
          where: async () => mocks.updated.push(values),
        }),
      }),
    }),
  };
});
vi.mock("../server/lib/an-studio.js", () => ({
  requireAnStudio: async () => {
    if (!(await mocks.enabled())) {
      throw Object.assign(new Error("off"), {
        errorCode: "an_studio_disabled",
      });
    }
  },
}));
vi.mock("../server/lib/app-runs.js", () => ({
  APP_RUN_MAX_WAIT_MS: 900_000,
  runFusionAgent: mocks.run,
}));
vi.mock("../server/lib/build-frame-changes.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/lib/build-frame-changes.js")
  >()),
  collectPendingChanges: mocks.collect,
}));
vi.mock("../server/lib/frame-captures.js", () => ({}));

import action from "./build-frame-changes.js";

const change = {
  frameId: "f1",
  nodeId: "a",
  anchor: { file: "src/Card.tsx", line: 4, column: 6 },
  property: "color",
  before: "red",
  after: "blue",
  scope: "all-copies" as const,
};
const design = {
  data: JSON.stringify({
    fusionApp: { projectId: "p1", branchName: "dev", status: "ready" },
  }),
};

describe("build-frame-changes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.inserted.length = 0;
    mocks.updated.length = 0;
    mocks.enabled.mockResolvedValue(true);
    mocks.assertAccess.mockResolvedValue({ resource: design });
    mocks.collect.mockResolvedValue([change]);
    mocks.inFlight.mockResolvedValue([]);
    mocks.run.mockResolvedValue({ completed: true, sent: true });
  });

  it("sends every pending change in one run naming its code location, and logs them", async () => {
    await expect(action.run({ designId: "d1" }, {})).resolves.toMatchObject({
      sentCount: 1,
      changedFiles: ["src/Card.tsx"],
    });
    expect(mocks.run).toHaveBeenCalledTimes(1);
    expect(mocks.run.mock.calls[0]?.[1].prompt).toContain(
      'src/Card.tsx:4:6: color "red" → "blue"',
    );
    expect(mocks.inserted).toHaveLength(1);
    expect(mocks.updated).toContainEqual(
      expect.objectContaining({ status: "sent" }),
    );
  });

  it("refuses when an-studio is off, when access is denied, and while a Build is running", async () => {
    mocks.enabled.mockResolvedValue(false);
    await expect(action.run({ designId: "d1" }, {})).rejects.toMatchObject({
      errorCode: "an_studio_disabled",
    });

    mocks.enabled.mockResolvedValue(true);
    mocks.assertAccess.mockRejectedValue(new Error("forbidden"));
    await expect(action.run({ designId: "d1" }, {})).rejects.toThrow(
      "forbidden",
    );

    mocks.assertAccess.mockResolvedValue({ resource: design });
    mocks.inFlight.mockResolvedValue([{ id: "e1" }]);
    await expect(action.run({ designId: "d1" }, {})).rejects.toMatchObject({
      errorCode: "build_in_progress",
    });
    expect(mocks.run).not.toHaveBeenCalled();
  });

  it("leaves the changes pending when the run fails", async () => {
    mocks.run.mockResolvedValue({
      completed: false,
      sent: true,
      error: "boom",
    });
    await expect(action.run({ designId: "d1" }, {})).rejects.toMatchObject({
      errorCode: "build_dispatch_failed",
    });
    expect(mocks.updated).toContainEqual(
      expect.objectContaining({ status: "error", error: "boom" }),
    );
  });
});
