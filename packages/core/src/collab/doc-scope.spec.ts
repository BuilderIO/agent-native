import { afterEach, describe, expect, it, vi } from "vitest";

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import { closeDbExec } from "../db/client.js";
import { loadAwarenessRows, writeAwarenessRow } from "./awareness-store.js";
import { scopeCollabDocId } from "./doc-scope.js";
import { loadYDocState, saveYDocState } from "./storage.js";

afterEach(async () => {
  await closeDbExec();
  resetAppConfigForTests();
  vi.unstubAllEnvs();
});

describe("collab per-app doc_id scoping", () => {
  it("leaves doc ids unprefixed for public and prefixes dedicated app schemas idempotently", () => {
    expect(scopeCollabDocId("doc-1", "public")).toBe("doc-1");
    expect(scopeCollabDocId("doc-1", "app_content")).toBe("app_content:doc-1");
    expect(scopeCollabDocId("app_content:doc-1", "app_content")).toBe(
      "app_content:doc-1",
    );
  });

  it("isolates _collab_docs and _collab_awareness rows for identical doc ids across apps", async () => {
    vi.stubEnv("DATABASE_URL", "pglite:memory");
    const contentBytes = new Uint8Array([1, 2, 3]);
    const slidesBytes = new Uint8Array([9, 8, 7]);
    const now = Date.now();

    defineAppConfig({ database: { schema: "app_content" } });
    await saveYDocState("doc-1", contentBytes, "content");
    await writeAwarenessRow("doc-1", 1, '{"app":"content"}', now, 1, false);

    resetAppConfigForTests();
    defineAppConfig({ database: { schema: "app_slides" } });
    await saveYDocState("doc-1", slidesBytes, "slides");
    await writeAwarenessRow("doc-1", 1, '{"app":"slides"}', now, 1, false);

    expect(await loadYDocState("doc-1")).toEqual(slidesBytes);
    expect((await loadAwarenessRows("doc-1", now))[0]?.state).toBe(
      '{"app":"slides"}',
    );

    resetAppConfigForTests();
    defineAppConfig({ database: { schema: "app_content" } });
    expect(await loadYDocState("doc-1")).toEqual(contentBytes);
    expect((await loadAwarenessRows("doc-1", now))[0]?.state).toBe(
      '{"app":"content"}',
    );
  });
});
