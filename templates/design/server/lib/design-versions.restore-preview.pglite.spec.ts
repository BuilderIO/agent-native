import { closeDbExec, type DbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server/request-context";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { getDb, schema } from "../db/index.js";
import {
  createDesignVersionSnapshot,
  previewRestoreDesignVersion,
} from "./design-versions.js";
import { bootDesignDatabase, seedDesign } from "./failed-write-test-harness.js";

let exec: DbExec;

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "pglite:memory://");
  vi.stubEnv("DATABASE_URL_UNPOOLED", "pglite:memory://");
  vi.stubEnv("DESIGN_DATABASE_URL", "pglite:memory://");
  vi.stubEnv("DESIGN_DATABASE_URL_UNPOOLED", "pglite:memory://");
  exec = await bootDesignDatabase();
});

afterAll(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
});

it("lists what a restore would change, add back and remove", async () => {
  await seedDesign(exec, "design-preview", [
    { filename: "home.html", content: "<main>One</main>" },
    { filename: "old.html", content: "<main>Old</main>" },
  ]);
  await runWithRequestContext({ userEmail: "owner@example.com" }, async () => {
    const version = await createDesignVersionSnapshot("design-preview", {
      label: "v1",
    });
    const files = await getDb()
      .select()
      .from(schema.designFiles)
      .where(eq(schema.designFiles.designId, "design-preview"));
    const byName = new Map(files.map((f) => [f.filename, f]));
    const home = byName.get("home.html");
    const old = byName.get("old.html");
    if (!home || !old) throw new Error("Seed is missing");
    await getDb()
      .update(schema.designFiles)
      .set({ content: "<main>Two</main>" })
      .where(eq(schema.designFiles.id, home.id));
    await getDb()
      .delete(schema.designFiles)
      .where(eq(schema.designFiles.id, old.id));
    await getDb()
      .insert(schema.designFiles)
      .values({ ...old, id: "new-frame", filename: "new.html" });
    await getDb()
      .insert(schema.designFiles)
      .values({ ...old, id: "board", filename: "__board__.html" });
    await getDb()
      .update(schema.designs)
      .set({ title: "Renamed" })
      .where(eq(schema.designs.id, "design-preview"));
    await getDb()
      .insert(schema.designFrameElementEdits)
      .values([
        {
          id: "1",
          designId: "design-preview",
          frameId: home.id,
          target: "a",
          editedBy: "user",
          editedAt: "2026-01-01T00:00:00.000Z",
        },
        {
          id: "2",
          designId: "design-preview",
          frameId: home.id,
          target: "a",
          editedBy: "agent:run-1",
          editedAt: "2026-01-02T00:00:00.000Z",
        },
      ]);

    await expect(
      previewRestoreDesignVersion({
        designId: "design-preview",
        versionId: version.id,
      }),
    ).resolves.toEqual({
      changed: [{ name: "home.html", lastWriter: "agent" }],
      added: [{ name: "old.html", lastWriter: null }],
      removed: [{ name: "new.html", lastWriter: null }],
      board: true,
      settings: true,
    });
  });
});

it("reports a moved frame as a canvas change, not a settings change", async () => {
  await seedDesign(exec, "design-moved", [
    { filename: "home.html", content: "<main>One</main>" },
  ]);
  await runWithRequestContext({ userEmail: "owner@example.com" }, async () => {
    const version = await createDesignVersionSnapshot("design-moved", {
      label: "v1",
    });
    const files = await getDb()
      .select()
      .from(schema.designFiles)
      .where(eq(schema.designFiles.designId, "design-moved"));
    await getDb()
      .update(schema.designs)
      .set({
        data: JSON.stringify({
          canvasFrames: Object.fromEntries(
            files.map((file) => [file.id, { x: 40, y: 0 }]),
          ),
          visualEditBoard: true,
          tweakSourceBaseline: { accent: "#fff" },
          lastPrompt: "add a hero",
          generatedAt: "2026-01-01T00:00:00.000Z",
          fileCount: 2,
          breakpointSetUpdatedAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        }),
      })
      .where(eq(schema.designs.id, "design-moved"));

    await expect(
      previewRestoreDesignVersion({
        designId: "design-moved",
        versionId: version.id,
      }),
    ).resolves.toMatchObject({ board: true, settings: false });
  });
});
