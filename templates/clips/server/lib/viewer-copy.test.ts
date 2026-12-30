import { closeDbExec, getDbExec, runMigrations } from "@agent-native/core/db";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

import { viewerCopyMigration } from "./viewer-copy-schema.js";
import {
  discardCopies,
  resolveViewerCopy,
  runViewerCopy,
} from "./viewer-copy.js";

const mock = vi.hoisted(() => ({
  dispatch: vi.fn(),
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
vi.mock("./post-finalize-dispatch.js", () => ({
  dispatchPostFinalizeJob: mock.dispatch,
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
  vi.stubEnv("CLIPS_VIEWER_COPIES", "1");
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
  vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", "release-verified");
  mock.dispatch.mockReset().mockResolvedValue(undefined);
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
const work = () => runViewerCopy("demo", mock.row.ownerEmail);
it.each([undefined, "", "0", "1", "release-verified "])(
  "holds queued jobs with setting %s",
  async (hold) => {
    await read();
    vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", hold);
    await work();
    expect(mock.render).not.toHaveBeenCalled();
    expect(mock.remove).not.toHaveBeenCalled();
    expect(
      (await getDbExec().execute("SELECT state FROM clips_viewer_copies")).rows,
    ).toMatchObject([{ state: "queued" }]);
  },
);
it("withholds even a completed copy when the release setting is removed", async () => {
  await read();
  await work();
  expect(await read()).toMatchObject({ state: "ready", ...output });
  vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", undefined);
  expect(await read()).toEqual({ state: "failed" });
  expect(mock.remove).not.toHaveBeenCalled();
});

it("ignores an existing job for a different owner", async () => {
  await read();
  vi.stubEnv("CLIPS_VIEWER_COPIES", "selected@example.com");
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
  await work();
  expect(mock.render).not.toHaveBeenCalled();
  expect(
    (await getDbExec().execute("SELECT state FROM clips_viewer_copies")).rows,
  ).toMatchObject([{ state: "queued" }]);
});
it("claims a single job and removes all viewer files on undo", async () => {
  await Promise.all([read(), read(), read()]);
  expect(mock.dispatch).toHaveBeenCalledTimes(1);
  expect(mock.render).not.toHaveBeenCalled();
  await Promise.all([work(), work()]);
  expect(mock.render).toHaveBeenCalledTimes(1);
  expect(await read()).toMatchObject({ state: "ready", ...output });
  mock.row.editsJson = "{}";
  await discardCopies("demo", raw);
  expect(mock.remove.mock.calls.map((call) => call[0])).toEqual(
    Object.values(output),
  );
  expect(await read()).toEqual({ state: "failed" });
});
it("caps automatic retries and accepts an explicit retry", async () => {
  for (let n = 0; n < 3; n++)
    mock.render.mockRejectedValueOnce(new Error("test failure"));
  await read();
  await work();
  await work();
  await work();
  expect(await read()).toEqual({ state: "failed" });
  expect(mock.dispatch).toHaveBeenCalledTimes(3);
  await read(true);
  await work();
  expect(await read()).toMatchObject({ state: "ready" });
});
it("reclaims a dead worker without waiting for an editor", async () => {
  await read();
  await getDbExec().execute(
    "UPDATE clips_viewer_copies SET state='preparing',started_at=0",
  );
  await Promise.all([read(), read()]);
  expect(mock.dispatch).toHaveBeenCalledTimes(2);
  await work();
  expect(await read()).toMatchObject({ state: "ready" });
});
it("discards an obsolete completion", async () => {
  mock.render.mockImplementationOnce(async (_, files: string[]) => {
    mock.row.editsJson = "{}";
    files.push(output.video);
    return output;
  });
  await read();
  await work();
  expect(mock.remove).toHaveBeenCalledWith(output.video, expect.anything());
  expect(
    (await getDbExec().execute("SELECT state FROM clips_viewer_copies")).rows[0]
      .state,
  ).toBe("failed");
});
