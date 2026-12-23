import { closeDbExec, getDbExec, runMigrations } from "@agent-native/core/db";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

import { viewerCopyMigration } from "./viewer-copy-schema.js";
import { discardCopies, resolveViewerCopy } from "./viewer-copy.js";

const mock = vi.hoisted(() => ({
  render: vi.fn(),
  remove: vi.fn(),
  jobs: [] as Promise<void>[],
  row: {
    id: "demo",
    ownerEmail: "owner@example.com",
    editsJson: "",
    status: "ready",
    durationMs: 3000,
    videoUrl: "original.mp4",
    storageMode: "own",
  },
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: async () => ({ resource: mock.row }),
}));
vi.mock("../db/index.js", () => ({
  schema: { recordings: { id: "id", ownerEmail: "owner_email" } },
  getDb: () => ({
    select: () => ({
      from: () => ({ where: () => ({ limit: () => [mock.row] }) }),
    }),
  }),
}));
vi.mock("./render-viewer-copy.js", () => ({ renderViewerCopy: mock.render }));
vi.mock("./recording-media-cleanup.js", () => ({
  deleteStoredMediaUrl: mock.remove,
}));
vi.mock("@agent-native/core/server", () => ({
  getRequestRunContext: () => undefined,
  runWithRequestContext: (_: unknown, run: () => Promise<void>) => {
    const job = run();
    mock.jobs.push(job);
    return job;
  },
}));
const raw = JSON.stringify({
  viewerCopyId: "revision",
  trims: [{ startMs: 1000, endMs: 2000, excluded: true }],
});
const output = { video: "kept.mp4", poster: "kept.jpg", animation: "kept.gif" };
beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "pglite:memory");
  await getDbExec().execute("CREATE TABLE recordings (id TEXT PRIMARY KEY)");
  await getDbExec().execute("INSERT INTO recordings VALUES ('demo')");
  await runMigrations([viewerCopyMigration], { table: "clips_migrations" })({});
}, 60000);
beforeEach(async () => {
  await getDbExec().execute("DELETE FROM clips_viewer_copies");
  mock.jobs.length = 0;
  mock.row.editsJson = raw;
  mock.remove.mockReset().mockResolvedValue(true);
  mock.render.mockReset().mockImplementation(async (_, uploaded: string[]) => {
    uploaded.push(...Object.values(output));
    return output;
  });
});
afterAll(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
});
const read = (retry = false) =>
  resolveViewerCopy("demo", raw, retry, "owner@example.com");
it("claims a single job and removes all viewer files on undo", async () => {
  await Promise.all([read(), read(), read()]);
  await Promise.all(mock.jobs);
  expect(mock.render).toHaveBeenCalledTimes(1);
  expect(await read()).toMatchObject({ state: "ready", ...output });
  mock.row.editsJson = "{}";
  await discardCopies("demo", raw);
  expect(mock.remove.mock.calls.map((call) => call[0])).toEqual(
    Object.values(output),
  );
  expect(await read()).toEqual({ state: "failed" });
});
it("requires an explicit retry after failure", async () => {
  mock.render.mockRejectedValueOnce(new Error("test failure"));
  await read();
  await Promise.allSettled(mock.jobs);
  expect(await read()).toEqual({ state: "failed" });
  expect(mock.render).toHaveBeenCalledTimes(1);
  await read(true);
  await Promise.allSettled(mock.jobs);
  expect(await read()).toMatchObject({ state: "ready" });
});
it("discards an obsolete completion", async () => {
  mock.render.mockImplementationOnce(async (_, files: string[]) => {
    mock.row.editsJson = "{}";
    files.push(output.video);
    return output;
  });
  await read();
  await Promise.all(mock.jobs);
  expect(mock.remove).toHaveBeenCalledWith(output.video, expect.anything());
  expect(
    (await getDbExec().execute("SELECT state FROM clips_viewer_copies")).rows[0]
      .state,
  ).toBe("failed");
});
