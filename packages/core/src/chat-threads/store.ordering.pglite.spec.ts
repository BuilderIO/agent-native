import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { closeDbExec } from "../db/client.js";
import { createThread, getThread, updateThreadData } from "./store.js";

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "pglite:memory");
  await closeDbExec();
});

afterAll(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
});

it("keeps metadata edits in place but reorders a conversation when its active answer changes", async () => {
  const messages = [
    {
      message: {
        id: "question",
        role: "user",
        content: [{ type: "text", text: "Pick a color" }],
      },
      parentId: null,
    },
    ...["red", "blue"].map((id, index) => ({
      message: {
        id,
        role: "assistant",
        createdAt: index + 1,
        content: [{ type: "text", text: id }],
        status: { type: "complete", reason: "stop" },
      },
      parentId: "question",
    })),
  ];
  const snapshot = (headId: string) => JSON.stringify({ headId, messages });
  const thread = await createThread("owner@example.test", {
    id: "change-answer",
    title: "Colors",
    initialData: {
      threadData: snapshot("red"),
      preview: "Pick a color",
      messageCount: messages.length,
    },
  });
  const save = (id: string) =>
    updateThreadData(
      thread.id,
      snapshot(id),
      "Palette",
      thread.preview,
      messages.length,
    );
  await expect(save("red")).resolves.toBe(true);
  expect(await getThread(thread.id)).toMatchObject({
    title: "Palette",
    updatedAt: thread.updatedAt,
  });
  await expect(save("blue")).resolves.toBe(true);
  const selected = await getThread(thread.id);
  expect(JSON.parse(selected?.threadData ?? "{}")).toMatchObject({
    headId: "blue",
  });
  expect(selected?.updatedAt).toBeGreaterThan(thread.updatedAt);
  await expect(save("blue")).resolves.toBe(true);
  expect((await getThread(thread.id))?.updatedAt).toBe(selected?.updatedAt);
}, 30_000);
