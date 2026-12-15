import { afterEach, describe, expect, it, vi } from "vitest";

const getRun = vi.fn();
const getRunById = vi.fn();
const getThread = vi.fn();
const hasThreadAccess = vi.fn();

vi.mock("./run-manager.js", () => ({ getRun: (...a: any[]) => getRun(...a) }));
vi.mock("./run-store.js", () => ({
  getRunById: (...a: any[]) => getRunById(...a),
}));
vi.mock("../chat-threads/store.js", () => ({
  getThread: (...a: any[]) => getThread(...a),
  hasThreadAccess: (...a: any[]) => hasThreadAccess(...a),
}));

import {
  resolveRunThreadId,
  callerOwnsThread,
  callerOwnsOrMayStartThread,
  callerOwnsRun,
  callerHasThreadAccess,
  callerHasRunAccess,
} from "./run-ownership.js";

afterEach(() => {
  vi.clearAllMocks();
});

// oracle-change(packages/core/src/agent/run-ownership.runtime-contract.spec.ts): This suite already runs every case from the deleted duplicate with the same assertions.
describe("run-ownership", () => {
  describe("resolveRunThreadId", () => {
    it("prefers the in-memory run and does not hit SQL", async () => {
      getRun.mockReturnValue({ threadId: "t-mem" });
      expect(await resolveRunThreadId("r1")).toBe("t-mem");
      expect(getRunById).not.toHaveBeenCalled();
    });

    it("falls back to SQL when not in memory", async () => {
      getRun.mockReturnValue(null);
      getRunById.mockResolvedValue({ threadId: "t-sql" });
      expect(await resolveRunThreadId("r1")).toBe("t-sql");
    });

    it("returns null for an unknown run", async () => {
      getRun.mockReturnValue(null);
      getRunById.mockResolvedValue(null);
      expect(await resolveRunThreadId("nope")).toBeNull();
    });
  });

  describe("callerOwnsThread", () => {
    it("true when the thread owner matches", async () => {
      getThread.mockResolvedValue({ ownerEmail: "a@x.com" });
      expect(await callerOwnsThread("a@x.com", "t1")).toBe(true);
    });

    it("false for a different owner (cross-tenant)", async () => {
      getThread.mockResolvedValue({ ownerEmail: "a@x.com" });
      expect(await callerOwnsThread("b@x.com", "t1")).toBe(false);
    });

    it("false for a missing/deleted thread", async () => {
      getThread.mockResolvedValue(null);
      expect(await callerOwnsThread("a@x.com", "t1")).toBe(false);
    });

    it("false when no threadId is given", async () => {
      expect(await callerOwnsThread("a@x.com", null)).toBe(false);
      expect(await callerOwnsThread("a@x.com", undefined)).toBe(false);
      expect(getThread).not.toHaveBeenCalled();
    });
  });

  describe("callerOwnsOrMayStartThread", () => {
    it("true when the caller owns the thread", async () => {
      getThread.mockResolvedValue({ ownerEmail: "a@x.com" });
      expect(await callerOwnsOrMayStartThread("a@x.com", "t1")).toBe(true);
      expect(getThread).toHaveBeenCalledWith("t1");
    });

    it("true for a thread that doesn't exist yet", async () => {
      getThread.mockResolvedValue(null);
      expect(await callerOwnsOrMayStartThread("a@x.com", "t-new")).toBe(true);
    });

    it("false for someone else's thread", async () => {
      getThread.mockResolvedValue({ ownerEmail: "a@x.com" });
      expect(await callerOwnsOrMayStartThread("b@x.com", "t1")).toBe(false);
    });
  });

  describe("callerOwnsRun", () => {
    it("true when the caller owns the run's thread", async () => {
      getRun.mockReturnValue({ threadId: "t1" });
      getThread.mockResolvedValue({ ownerEmail: "a@x.com" });
      expect(await callerOwnsRun("a@x.com", "r1")).toBe(true);
    });

    it("false when another tenant requests the run", async () => {
      getRun.mockReturnValue({ threadId: "t1" });
      getThread.mockResolvedValue({ ownerEmail: "a@x.com" });
      expect(await callerOwnsRun("attacker@evil.com", "r1")).toBe(false);
    });

    it("false for an unknown run (no thread to own)", async () => {
      getRun.mockReturnValue(null);
      getRunById.mockResolvedValue(null);
      expect(await callerOwnsRun("a@x.com", "ghost")).toBe(false);
      expect(getThread).not.toHaveBeenCalled();
    });

    it("resolves ownership via the SQL fallback (cross-isolate)", async () => {
      getRun.mockReturnValue(null);
      getRunById.mockResolvedValue({ threadId: "t-sql" });
      getThread.mockResolvedValue({ ownerEmail: "a@x.com" });
      expect(await callerOwnsRun("a@x.com", "r1")).toBe(true);
    });
  });

  describe("callerHasThreadAccess", () => {
    it("true when the caller has the requested shared role", async () => {
      hasThreadAccess.mockResolvedValue(true);
      expect(await callerHasThreadAccess("b@x.com", "t1", "editor")).toBe(true);
      expect(hasThreadAccess).toHaveBeenCalledWith(
        "b@x.com",
        "t1",
        "editor",
        {},
      );
    });

    it("false when the caller lacks shared access", async () => {
      hasThreadAccess.mockResolvedValue(false);
      expect(await callerHasThreadAccess("b@x.com", "t1")).toBe(false);
    });
  });

  describe("callerHasRunAccess", () => {
    it("checks shared access on the run's thread", async () => {
      getRun.mockReturnValue({ threadId: "t1" });
      hasThreadAccess.mockResolvedValue(true);
      expect(await callerHasRunAccess("b@x.com", "r1", "viewer")).toBe(true);
    });
  });

  describe("local app scope", () => {
    it.each(["app-b", null, "", " app-a "])(
      "denies foreign or unattributed provenance %s",
      async (appId) => {
        hasThreadAccess.mockResolvedValue(true);
        getThread.mockResolvedValue({
          source: appId === null ? null : { appId },
        });
        expect(
          await callerHasThreadAccess(
            "a@x.com",
            "t1",
            "viewer",
            {},
            { sourceAppId: "app-a" },
          ),
        ).toBe(false);
      },
    );

    it("preserves same-app role and organization checks", async () => {
      getThread.mockResolvedValue({ source: { appId: "app-a" } });
      hasThreadAccess.mockResolvedValue(true);
      expect(
        await callerHasThreadAccess(
          "a@x.com",
          "t1",
          "editor",
          { orgId: "org-a" },
          { sourceAppId: "app-a" },
        ),
      ).toBe(true);
      expect(hasThreadAccess).toHaveBeenLastCalledWith(
        "a@x.com",
        "t1",
        "editor",
        { orgId: "org-a" },
      );
      hasThreadAccess.mockResolvedValue(false);
      expect(
        await callerHasThreadAccess(
          "a@x.com",
          "t1",
          "editor",
          {},
          { sourceAppId: "app-a" },
        ),
      ).toBe(false);
    });

    it.each([null, "", "   "])(
      "denies missing trusted app %s",
      async (sourceAppId) => {
        hasThreadAccess.mockResolvedValue(true);
        getThread.mockResolvedValue({ source: { appId: "app-a" } });
        expect(
          await callerHasThreadAccess(
            "a@x.com",
            "t1",
            "viewer",
            {},
            { sourceAppId },
          ),
        ).toBe(false);
      },
    );

    it("applies the app boundary to SQL and in-memory run resolution", async () => {
      hasThreadAccess.mockResolvedValue(true);
      getThread.mockResolvedValue({ source: { appId: "app-b" } });
      getRun.mockReturnValue({ threadId: "t1" });
      expect(
        await callerHasRunAccess(
          "a@x.com",
          "r1",
          "editor",
          {},
          { sourceAppId: "app-a" },
        ),
      ).toBe(false);
      getRun.mockReturnValue(null);
      getRunById.mockResolvedValue({ threadId: "t1" });
      expect(
        await callerHasRunAccess(
          "a@x.com",
          "r1",
          "viewer",
          {},
          { sourceAppId: "app-a" },
        ),
      ).toBe(false);
      getThread.mockResolvedValue({ source: { appId: "app-a" } });
      expect(
        await callerHasRunAccess(
          "a@x.com",
          "r1",
          "viewer",
          {},
          { sourceAppId: "app-a" },
        ),
      ).toBe(true);
    });
  });
});
