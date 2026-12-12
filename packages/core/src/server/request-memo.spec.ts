import { afterEach, describe, expect, it, vi } from "vitest";

import { getRequestContext, runWithRequestContext } from "./request-context.js";
import { createRequestMemo, requestMemoKey } from "./request-memo.js";

describe("requestMemoKey", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("has no key outside a request", () => {
    expect(requestMemoKey()).toBeUndefined();
  });

  it("gives every context nested in one request the same key", async () => {
    await runWithRequestContext(
      { requestMemo: createRequestMemo() },
      async () => {
        const outer = requestMemoKey();
        expect(outer).toBeDefined();
        await runWithRequestContext(
          { userEmail: "nested@example.com", orgId: "org-nested" },
          () => {
            expect(getRequestContext()?.userEmail).toBe("nested@example.com");
            expect(requestMemoKey()).toBe(outer);
          },
        );
      },
    );
  });

  it("gives separate requests separate keys", async () => {
    const first = await runWithRequestContext(
      { userEmail: "a@example.com", requestMemo: createRequestMemo() },
      () => requestMemoKey(),
    );
    const second = await runWithRequestContext(
      { userEmail: "a@example.com", requestMemo: createRequestMemo() },
      () => requestMemoKey(),
    );
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(second).not.toBe(first);
  });

  it("lets a nested unit of work start its own memo", async () => {
    await runWithRequestContext(
      { requestMemo: createRequestMemo() },
      async () => {
        const request = requestMemoKey();
        await runWithRequestContext(
          { requestMemo: createRequestMemo() },
          () => {
            expect(requestMemoKey()).not.toBe(request);
          },
        );
        expect(requestMemoKey()).toBe(request);
      },
    );
  });

  it("keys a context without a memo on the context itself", async () => {
    await runWithRequestContext({ userEmail: "job@example.com" }, () => {
      expect(requestMemoKey()).toBe(getRequestContext());
    });
  });

  it("keeps the key for five seconds and replaces it after", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    await runWithRequestContext({ requestMemo: createRequestMemo() }, () => {
      const first = requestMemoKey();
      vi.advanceTimersByTime(5_000);
      expect(requestMemoKey()).toBe(first);
      vi.advanceTimersByTime(1);
      const second = requestMemoKey();
      expect(second).not.toBe(first);
      vi.advanceTimersByTime(4_999);
      expect(requestMemoKey()).toBe(second);
    });
  });
});
