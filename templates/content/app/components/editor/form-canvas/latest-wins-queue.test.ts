import { describe, expect, it, vi } from "vitest";

import { createLatestWinsQueue } from "./latest-wins-queue";

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

describe("a latest-wins queue", () => {
  it("sends one value at a time and ends on the last value pushed", async () => {
    const calls: Array<{ value: string; done: ReturnType<typeof deferred> }> =
      [];
    const queue = createLatestWinsQueue<string, string>((_key, value) => {
      const done = deferred();
      calls.push({ value, done });
      return done.promise;
    }, vi.fn());

    queue.push("email", "W");
    queue.push("email", "Wh");
    queue.push("email", "What's your email?");
    expect(calls.map((call) => call.value)).toEqual(["W"]);

    calls[0]?.done.resolve();
    await vi.waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]?.value).toBe("What's your email?");
    expect(queue.pending("email")).toBe(true);

    calls[1]?.done.resolve();
    await queue.settled("email");
    expect(calls.map((call) => call.value)).toEqual([
      "W",
      "What's your email?",
    ]);
    expect(queue.pending("email")).toBe(false);
  });

  it("keeps lanes apart and goes on after a failed send", async () => {
    const sent: string[] = [];
    const failures: string[] = [];
    let failNext = true;
    const queue = createLatestWinsQueue<string, string>(
      async (key, value) => {
        sent.push(`${key}:${value}`);
        if (key === "a" && failNext) {
          failNext = false;
          throw new Error("offline");
        }
      },
      (key, value) => failures.push(`${key}:${value}`),
    );

    queue.push("a", "one");
    queue.push("b", "uno");
    queue.push("a", "two");
    await Promise.all([queue.settled("a"), queue.settled("b")]);

    expect(sent).toEqual(["a:one", "b:uno", "a:two"]);
    expect(failures).toEqual(["a:one"]);
  });
});
