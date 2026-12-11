import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  run: vi.fn(),
  linkPending: false,
}));

vi.mock("@agent-native/core/action", () => ({ fail: vi.fn() }));
vi.mock("@agent-native/core/org", () => ({}));
vi.mock("@agent-native/core/server", () => ({}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestContext: () => undefined,
}));
vi.mock("../../shared/builder-app.js", () => ({
  resolveBuilderStatus: async () => ({ connected: true }),
}));
vi.mock("./an-studio-limits.js", () => ({}));
vi.mock("./owner-access.js", () => ({
  withOwnerBuilderAccess: (
    _designId: string,
    fn: (caller: string, studioLinkPending: boolean) => unknown,
  ) => fn("owner@example.com", mocks.linkPending),
}));
vi.mock("./app-runs.js", () => ({ runFusionAgent: mocks.run }));
vi.mock("./design-data-mutation.js", () => ({
  mutateDesignData: async (options: {
    mutate: (current: Record<string, unknown>) => Record<string, unknown>;
  }) => {
    mocks.data = JSON.parse(JSON.stringify(options.mutate(mocks.data)));
    return { data: mocks.data };
  },
}));

import { readFusionApp, writeFusionApp } from "../../shared/full-app.js";
import {
  createDesignAppProject,
  sendPendingFirstPrompt,
  surfaceFirstPrompt,
} from "./create-design-app-project.js";

const app = {
  projectId: "p1",
  branchName: "b1",
  status: "ready" as const,
  pendingPrompt: "Build a todo app",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

// oracle-change(templates/design/actions/sync-builder-app.spec.ts): sync no longer sends the first prompt; the claim-once behaviour is covered here
describe("sendPendingFirstPrompt", () => {
  it("sends once across concurrent syncs and keeps a failed prompt to retry", async () => {
    mocks.data = writeFusionApp({}, app);
    mocks.run.mockResolvedValueOnce({ sent: true, error: "fetch failed" });

    const results = await Promise.all([
      sendPendingFirstPrompt("d1", app, {}),
      sendPendingFirstPrompt("d1", app, {}),
    ]);
    expect(mocks.run).toHaveBeenCalledTimes(1);
    expect(results).toContainEqual({ sent: true, error: "fetch failed" });
    expect(results).toContain(null);
    expect(readFusionApp(mocks.data)).toMatchObject({
      pendingPrompt: app.pendingPrompt,
      status: "error",
    });

    mocks.run.mockResolvedValueOnce({ sent: true });
    expect(await sendPendingFirstPrompt("d1", app, {})).toEqual({ sent: true });
    expect(mocks.run).toHaveBeenCalledTimes(2);
    expect(readFusionApp(mocks.data)?.pendingPrompt).toBeUndefined();
  });
});

describe("createDesignAppProject", () => {
  it("asks a connected owner to link Studio instead of using their old space", async () => {
    mocks.linkPending = true;
    const result = await createDesignAppProject({
      designId: "d1",
      title: "App",
      prompt: "Build it",
    });
    expect(result).toMatchObject({
      status: "not-configured",
      cta: { kind: "connect-builder" },
    });
  });
});

describe("surfaceFirstPrompt", () => {
  it("hands the first prompt over once", async () => {
    mocks.data = writeFusionApp({}, app);
    expect(await surfaceFirstPrompt("d1", "Build a todo app")).toBe(
      "Build a todo app",
    );
    expect(await surfaceFirstPrompt("d1", "Build a todo app")).toBeNull();
  });
});
