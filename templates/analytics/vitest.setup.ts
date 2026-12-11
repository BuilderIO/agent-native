import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, vi } from "vitest";

const dataDir = mkdtempSync(path.join(os.tmpdir(), "analytics-vitest-"));
process.env.DATABASE_URL = `pglite:${dataDir}`; // guard:allow-env-mutation — Vitest setup runs once per test file, before any test code
afterAll(async () => {
  try {
    const { closeDbExec } = await vi.importActual<
      typeof import("@agent-native/core/db")
    >("@agent-native/core/db");
    await closeDbExec();
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    delete process.env.DATABASE_URL; // guard:allow-env-mutation — drop the per-file URL so a reused worker creates a fresh dir
  }
});
