import { expect, it, vi } from "vitest";

import { runWithRequestContext } from "../server/request-context.js";
import { createRequestMemo } from "../server/request-memo.js";
import { requestScopedMemo } from "./request-scoped-memo.js";

it("keeps a failed load a failure and loads again on the next read", async () => {
  const memo = requestScopedMemo();
  const load = vi
    .fn<() => Promise<{ value: string }>>()
    .mockRejectedValueOnce(new Error("database unavailable"))
    .mockResolvedValue({ value: "loaded" });

  await runWithRequestContext(
    { requestMemo: createRequestMemo() },
    async () => {
      await expect(memo.read("k", load)).rejects.toThrow(
        "database unavailable",
      );
      await expect(memo.read("k", load)).resolves.toEqual({ value: "loaded" });
      await expect(memo.read("k", load)).resolves.toEqual({ value: "loaded" });
    },
  );
  expect(load).toHaveBeenCalledTimes(2);
});

it("forgets what it read once a wrapped write settles, even when the write fails", async () => {
  const memo = requestScopedMemo();
  let stored = "before";
  const load = vi.fn(async () => stored);
  const write = memo.invalidatedBy(async (next: string) => {
    stored = next;
    throw new Error("commit outcome unknown");
  });

  await runWithRequestContext(
    { requestMemo: createRequestMemo() },
    async () => {
      expect(await memo.read("k", load)).toBe("before");
      await expect(write("after")).rejects.toThrow("commit outcome unknown");
      expect(await memo.read("k", load)).toBe("after");
    },
  );
});
