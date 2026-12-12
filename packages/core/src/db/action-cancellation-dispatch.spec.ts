import { expect, it, vi } from "vitest";

import {
  actionExecutionStorage,
  type ActionExecutionFrame,
} from "../action-frame.js";
import { withDbTimeout } from "./client.js";

it("does not dispatch an update when a completed read resumes after cancellation", async () => {
  if (!actionExecutionStorage) throw new Error("No AsyncLocalStorage.");
  const controller = new AbortController();
  const frame: ActionExecutionFrame = {
    key: {},
    run: async () => undefined,
    context: { caller: "tool", signal: controller.signal },
    handlerEntered: true,
    writeEntered: false,
    changeEntered: false,
    writeObserved: false,
  };
  let releaseRead!: () => void;
  const readReleased = new Promise<void>((resolve) => {
    releaseRead = resolve;
  });
  let readCompleted!: () => void;
  const readFinished = new Promise<void>((resolve) => {
    readCompleted = resolve;
  });
  const dispatch = vi.fn(async (sql: string) => {
    if (sql.startsWith("SELECT")) {
      readCompleted();
      await readReleased;
    }
    return { rows: [] };
  });
  const action = actionExecutionStorage.run(
    { frame, failures: new WeakMap() },
    async () => {
      await withDbTimeout(
        "query",
        () => dispatch("SELECT note FROM settings WHERE id = 1"),
        5_000,
        undefined,
        { sql: "SELECT note FROM settings WHERE id = 1" },
      );
      await withDbTimeout(
        "query",
        () => dispatch("UPDATE settings SET value = 1"),
        5_000,
        undefined,
        { sql: "UPDATE settings SET value = 1" },
      );
    },
  );

  await readFinished;
  controller.abort();
  releaseRead();
  await expect(action).rejects.toMatchObject({ name: "AbortError" });
  expect(dispatch.mock.calls.map(([sql]) => sql)).toEqual([
    "SELECT note FROM settings WHERE id = 1",
  ]);
});
