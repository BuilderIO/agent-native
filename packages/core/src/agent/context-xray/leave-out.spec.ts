import { afterEach, describe, expect, it, vi } from "vitest";

import { resetAppConfigForTests } from "../../app-config/index.js";
import { closeDbExec } from "../../db/client.js";
import { runWithRequestContext } from "../../server/request-context.js";
import listLeaveOut from "./actions/context-leave-out-list.js";
import setLeaveOut from "./actions/context-leave-out-set.js";
import {
  loadContextDirectives,
  loadContextLeaveOut,
} from "./directives-store.js";
import { isContextLeftOut } from "./leave-out.js";

vi.mock("../../chat-threads/store.js", () => ({
  getThread: vi.fn(async (id: string) =>
    id === "anas-chat" ? { id, ownerEmail: "ana@example.test" } : null,
  ),
  hasThreadAccess: vi.fn(async () => false),
}));

afterEach(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
  resetAppConfigForTests();
});

async function freshDatabase() {
  vi.stubEnv("DATABASE_URL", "pglite:memory");
  resetAppConfigForTests();
  await closeDbExec();
}

function asUser<T>(userEmail: string, fn: () => Promise<T>): Promise<T> {
  return Promise.resolve(runWithRequestContext({ userEmail }, fn));
}

describe("leaving context out of a chat", () => {
  it("keeps an item out of that chat for its owner until it is put back", async () => {
    await freshDatabase();

    expect(
      await asUser("ana@example.test", () =>
        setLeaveOut.run({
          threadId: "anas-chat",
          item: "memory",
          leftOut: true,
        }),
      ),
    ).toEqual({ items: ["memory"] });
    expect(
      await asUser("ana@example.test", () =>
        listLeaveOut.run({ threadId: "anas-chat" }),
      ),
    ).toEqual({ items: ["memory"] });
    expect(await loadContextLeaveOut("anas-chat", "ana@example.test")).toEqual(
      new Set(["memory"]),
    );
    expect(await loadContextLeaveOut("a-new-chat", "ana@example.test")).toEqual(
      new Set(),
    );
    expect(await loadContextLeaveOut("anas-chat", "ben@example.test")).toEqual(
      new Set(),
    );

    expect(
      await asUser("ana@example.test", () =>
        setLeaveOut.run({
          threadId: "anas-chat",
          item: "memory",
          leftOut: false,
        }),
      ),
    ).toEqual({ items: [] });
    expect(await loadContextLeaveOut("anas-chat", "ana@example.test")).toEqual(
      new Set(),
    );
  });

  it("stores an item left out under its own segment, apart from the chat's messages", async () => {
    await freshDatabase();
    await asUser("ana@example.test", () =>
      setLeaveOut.run({
        threadId: "anas-chat",
        item: "personal-instructions",
        leftOut: true,
      }),
    );

    const directives = await loadContextDirectives("anas-chat", {
      ownerEmail: "ana@example.test",
    });
    expect([...directives.keys()]).toEqual(["leave-out:personal-instructions"]);
  });

  it("lets a chat with no message yet leave something out, but not someone else's chat", async () => {
    await freshDatabase();

    await expect(
      asUser("ben@example.test", () =>
        setLeaveOut.run({
          threadId: "anas-chat",
          item: "memory",
          leftOut: true,
        }),
      ),
    ).rejects.toThrow("Thread not found.");
    await expect(
      asUser("ben@example.test", () =>
        listLeaveOut.run({ threadId: "anas-chat" }),
      ),
    ).rejects.toThrow("Thread not found.");
    expect(
      await asUser("ben@example.test", () =>
        setLeaveOut.run({
          threadId: "bens-new-chat",
          item: "pages-above",
          leftOut: true,
        }),
      ),
    ).toEqual({ items: ["pages-above"] });
  });

  it("reads what is left out from the current message's run", () => {
    const leaveOutMemory = { run: { contextLeaveOut: new Set(["memory"]) } };

    expect(
      runWithRequestContext(leaveOutMemory, () => isContextLeftOut("memory")),
    ).toBe(true);
    expect(
      runWithRequestContext(leaveOutMemory, () =>
        isContextLeftOut("personal-instructions"),
      ),
    ).toBe(false);
    expect(isContextLeftOut("memory")).toBe(false);
  });
});
