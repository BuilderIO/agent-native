import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getThread: vi.fn(),
  resolveThreadAccess: vi.fn(),
  loadContextDirectives: vi.fn(),
  getSettingsRaw: vi.fn(),
}));

vi.mock("../chat-threads/store.js", () => ({
  getThread: mocks.getThread,
  resolveThreadAccess: mocks.resolveThreadAccess,
}));
vi.mock("./context-xray/directives-store.js", () => ({
  loadContextDirectives: mocks.loadContextDirectives,
}));
vi.mock("../settings/store.js", () => ({
  getSettingsRaw: mocks.getSettingsRaw,
}));

import { runWithRequestContext } from "../server/request-context.js";
import {
  readContextDirectivesAtTurnStart,
  readThreadAtTurnStart,
  resolveEditableThreadAtTurnStart,
  resolveRunContext,
  runSettingKeys,
  takeContextDirectivesAtTurnStart,
} from "./run-context.js";

const thread = { id: "t1", ownerEmail: "a@example.com" };

function inRequest<T>(
  fn: () => Promise<T>,
  ctx: { userEmail?: string; orgId?: string } = {
    userEmail: "a@example.com",
  },
): Promise<T> {
  return Promise.resolve(runWithRequestContext(ctx, fn));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getThread.mockResolvedValue(thread);
  mocks.resolveThreadAccess.mockResolvedValue(thread);
  mocks.loadContextDirectives.mockImplementation(async () => new Map());
  mocks.getSettingsRaw.mockResolvedValue(new Map());
});

describe("runSettingKeys", () => {
  it("reads org-scoped rows in an org", () => {
    expect(
      runSettingKeys({
        owner: "a@example.com",
        orgId: "org1",
        personal: false,
        appId: "mail",
      }),
    ).toEqual([
      "agent-engine",
      "o:org1:agent-engine",
      "o:org1:agent-loop",
      "u:a@example.com:skill-switches",
      "o:org1:skill-marks",
      "o:org1:agent-app-model-default:mail",
    ]);
  });

  it("reads user-scoped rows for a personal owner", () => {
    expect(
      runSettingKeys({
        owner: "a@example.com",
        orgId: undefined,
        personal: true,
        appId: undefined,
      }),
    ).toEqual([
      "agent-engine",
      "u:a@example.com:agent-engine",
      "u:a@example.com:agent-loop",
      "u:a@example.com:skill-switches",
    ]);
  });

  it("reads only the global engine default with no owner", () => {
    expect(
      runSettingKeys({
        owner: undefined,
        orgId: undefined,
        personal: false,
        appId: "mail",
      }),
    ).toEqual(["agent-engine"]);
  });
});

describe("turn-start reads", () => {
  it("loads the turn's settings in one read", async () => {
    const settings = new Map([["agent-engine", "anthropic"]]);
    mocks.getSettingsRaw.mockResolvedValue(settings);

    const context = await inRequest(
      () => resolveRunContext({ appId: "mail" }),
      { userEmail: "a@example.com", orgId: "org1" },
    );

    expect(mocks.getSettingsRaw).toHaveBeenCalledTimes(1);
    expect(context.settings).toBe(settings);
    expect(context.scope).toEqual({
      owner: "a@example.com",
      orgId: "org1",
      personal: false,
      appId: "mail",
    });
  });

  it("shares one thread read between the thread and its access check", async () => {
    const result = await inRequest(async () => {
      await resolveRunContext({ appId: undefined });
      const first = await readThreadAtTurnStart("t1");
      const editable = await resolveEditableThreadAtTurnStart(
        "a@example.com",
        "t1",
        undefined,
      );
      const again = await resolveEditableThreadAtTurnStart(
        "a@example.com",
        "t1",
        undefined,
      );
      return { first, editable, again };
    });

    expect(result).toEqual({ first: thread, editable: thread, again: thread });
    expect(mocks.getThread).toHaveBeenCalledTimes(1);
    expect(mocks.resolveThreadAccess).toHaveBeenCalledTimes(1);
    expect(mocks.resolveThreadAccess).toHaveBeenCalledWith(
      "a@example.com",
      "t1",
      "editor",
      {},
      thread,
    );
  });

  it("reads again after a failed read instead of sharing the failure", async () => {
    mocks.getThread
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce(thread);

    const result = await inRequest(async () => {
      await resolveRunContext({ appId: undefined });
      const failed = await readThreadAtTurnStart("t1").catch(
        (error: unknown) => error,
      );
      const retried = await readThreadAtTurnStart("t1");
      return { failed, retried };
    });

    expect(result.failed).toBeInstanceOf(Error);
    expect(result.retried).toBe(thread);
    expect(mocks.getThread).toHaveBeenCalledTimes(2);
  });

  it("reads each time outside a resolved turn", async () => {
    await inRequest(async () => {
      await readThreadAtTurnStart("t1");
      await readThreadAtTurnStart("t1");
    });

    expect(mocks.getThread).toHaveBeenCalledTimes(2);
  });

  it("hands the turn-start directives to one taker, then reads fresh", async () => {
    const directives = new Map();
    mocks.loadContextDirectives.mockResolvedValueOnce(directives);

    const result = await inRequest(async () => {
      await resolveRunContext({ appId: undefined });
      const read = await readContextDirectivesAtTurnStart(
        "t1",
        "a@example.com",
      );
      const taken = await takeContextDirectivesAtTurnStart(
        "t1",
        "a@example.com",
      );
      const takenAgain = takeContextDirectivesAtTurnStart(
        "t1",
        "a@example.com",
      );
      return { read, taken, takenAgain };
    });

    expect(result.read).toBe(directives);
    expect(result.taken).toBe(directives);
    expect(result.takenAgain).toBeUndefined();
    expect(mocks.loadContextDirectives).toHaveBeenCalledTimes(1);
  });
});
