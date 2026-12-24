import { describe, expect, it, vi } from "vitest";

import type { EnqueueAgentTeamRunInput } from "./agent-teams-run-queue.js";
import { processAgentTeamRun, spawnTask } from "./agent-teams.js";
import { runWithRequestContext } from "./request-context.js";

const { rows, queued, loop } = vi.hoisted(() => ({
  rows: new Map<string, unknown>(),
  queued: new Map<string, EnqueueAgentTeamRunInput>(),
  loop: vi.fn(async (_options: { systemPrompt: string }) => {}),
}));

vi.mock("../application-state/script-helpers.js", () => ({
  readAppState: async (key: string) => structuredClone(rows.get(key) ?? null),
  writeAppState: async (key: string, value: unknown) => {
    rows.set(key, structuredClone(value));
  },
  compareAndSetAppState: async (
    key: string,
    expected: unknown,
    value: unknown,
  ) => {
    if (JSON.stringify(rows.get(key) ?? null) !== JSON.stringify(expected))
      return false;
    rows.set(key, structuredClone(value));
    return true;
  },
}));
vi.mock("../chat-threads/store.js", () => ({
  createThread: async () => ({ id: "child-thread" }),
}));
vi.mock("./agent-teams-dispatch.js", () => ({
  dispatchAgentTeamRun: async () => {},
}));
vi.mock("./agent-teams-run-queue.js", () => ({
  enqueueAgentTeamRun: async (input: EnqueueAgentTeamRunInput) => {
    queued.set(input.taskId, structuredClone(input));
  },
  claimAgentTeamRun: async (taskId: string) => {
    const row = queued.get(taskId);
    return row ? { ...row, attempts: 1, continuationCount: 0 } : null;
  },
  withCurrentAgentTeamRunAttempt: async (
    taskId: string,
    attempt: number,
    run: () => Promise<unknown>,
  ) => {
    if (!queued.has(taskId) || attempt !== 1) return { current: false };
    return { current: true, value: await run() };
  },
}));
vi.mock("../agent/run-manager.js", () => ({
  startRun: (
    _id: string,
    _thread: string,
    run: (
      send: () => void,
      signal: AbortSignal,
      control: { flushEvents: () => Promise<void> },
    ) => Promise<void>,
  ) => ({
    finalized: run(vi.fn(), new AbortController().signal, {
      flushEvents: async () => {},
    }),
  }),
}));
vi.mock("../agent/production-agent.js", () => ({
  actionsToEngineTools: () => [],
  filterInitialEngineTools: () => [],
  readPersistedAllowedActionNames: () => undefined,
  resolveAgentRequestReasoningEffort: () => undefined,
  runAgentLoop: loop,
}));
vi.mock("../observability/traces.js", () => ({
  getObservabilityConfig: async () => ({ enabled: false }),
}));

describe("queued sub-agent prompt", () => {
  it.each(["Custom brief", undefined])(
    "adds the owner resources to %s without losing task instructions",
    async (systemPrompt) => {
      loop.mockClear();
      const ownerEmail = "owner@example.test";
      const orgId = "org-a";
      const task = await runWithRequestContext(
        { userEmail: ownerEmail, orgId },
        () =>
          spawnTask({
            description: "Write a report",
            instructions: "Show the monthly totals",
            ownerEmail,
            quiet: true,
            ...(systemPrompt ? { systemPrompt } : {}),
            parentSend: () => {},
          }),
      );
      const result = await processAgentTeamRun({
        taskId: task.taskId,
        resolveConfig: async (owner) => ({
          baseSystemPrompt: "Deployment defaults",
          resourcePrompt:
            "\nResources for " + owner.ownerEmail + " in " + owner.orgId,
          actions: {},
          model: "test",
          engine: {
            name: "test",
            label: "Test",
            defaultModel: "test",
            supportedModels: ["test"],
            capabilities: {
              thinking: false,
              promptCaching: false,
              vision: false,
              computerUse: false,
              parallelToolCalls: false,
            },
            stream: vi.fn(),
          },
        }),
      });
      expect(result).toEqual({ ok: true });
      expect(loop).toHaveBeenCalledOnce();
      const prompt = loop.mock.calls.at(0)?.[0].systemPrompt;
      expect(prompt).toContain(systemPrompt ?? "Deployment defaults");
      expect(prompt?.includes("Deployment defaults")).toBe(
        systemPrompt === undefined,
      );
      expect(prompt).toContain("Resources for owner@example.test in org-a");
      expect(prompt).toContain("Show the monthly totals");
    },
  );
});
