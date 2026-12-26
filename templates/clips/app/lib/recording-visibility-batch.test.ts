import { expect, it, vi } from "vitest";

import { sendRecordingVisibility } from "./recording-visibility-batch";

const refusal = (message: string, errorCode?: string) =>
  Object.assign(new Error(message), {
    status: 403,
    ...(errorCode ? { errorCode } : {}),
  });

const changed = (ids: string[]) => ({
  results: ids.map((resourceId) => ({
    resourceId,
    status: "changed" as const,
  })),
});

it("sends the whole selection in one call", async () => {
  const send = vi.fn(async (ids: string[]) => changed(ids));

  const outcome = await sendRecordingVisibility(
    [{ id: "a" }, { id: "b" }],
    "private",
    send,
  );

  expect(send).toHaveBeenCalledExactlyOnceWith(["a", "b"]);
  expect(outcome).toEqual({
    succeededIds: ["a", "b"],
    failedCount: 0,
    firstError: null,
    heldForRedactions: 0,
  });
});

it.each(["org", "public"] as const)(
  "does not open a recording with pending redactions to %s",
  async (visibility) => {
    const send = vi.fn(async (ids: string[]) => changed(ids));

    const outcome = await sendRecordingVisibility(
      [{ id: "a" }, { id: "b", pendingRedactions: 2 }],
      visibility,
      send,
    );

    expect(send).toHaveBeenCalledExactlyOnceWith(["a"]);
    expect(outcome.succeededIds).toEqual(["a"]);
    expect(outcome.failedCount).toBe(0);
    expect(outcome.heldForRedactions).toBe(1);
  },
);

it("makes a recording with pending redactions private", async () => {
  const send = vi.fn(async (ids: string[]) => changed(ids));

  const outcome = await sendRecordingVisibility(
    [{ id: "a", pendingRedactions: 2 }],
    "private",
    send,
  );

  expect(outcome.succeededIds).toEqual(["a"]);
  expect(outcome.heldForRedactions).toBe(0);
});

it("changes the rest when one recording in a call is refused", async () => {
  const send = vi.fn(async (ids: string[]) => {
    if (ids.includes("theirs")) throw refusal("Requires admin role");
    return changed(ids);
  });

  const outcome = await sendRecordingVisibility(
    [{ id: "a" }, { id: "theirs" }, { id: "b" }],
    "private",
    send,
  );

  expect(outcome).toEqual({
    succeededIds: ["a", "b"],
    failedCount: 1,
    firstError: "Requires admin role",
    heldForRedactions: 0,
  });
});

it("does not retry a refused call that named one recording", async () => {
  const send = vi.fn(async () => {
    throw refusal("Requires admin role");
  });

  const outcome = await sendRecordingVisibility(
    [{ id: "theirs" }],
    "private",
    send,
  );

  expect(send).toHaveBeenCalledTimes(1);
  expect(outcome.failedCount).toBe(1);
});

it.each([
  ["a failure that is not a refusal", new Error("Request timed out")],
  [
    "a refusal of the whole request",
    refusal("Requires approval", "ui_capability_required"),
  ],
])("does not retry clip by clip after %s", async (_name, error) => {
  const send = vi.fn(async () => {
    throw error;
  });

  const outcome = await sendRecordingVisibility(
    [{ id: "a" }, { id: "b" }],
    "private",
    send,
  );

  expect(send).toHaveBeenCalledTimes(1);
  expect(outcome.succeededIds).toEqual([]);
  expect(outcome.failedCount).toBe(2);
  expect(outcome.firstError).toBe(error.message);
});
