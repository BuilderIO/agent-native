import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll } from "vitest";

if (!process.env.DATABASE_URL) {
  const dataDir = mkdtempSync(path.join(os.tmpdir(), "analytics-vitest-"));
  process.env.DATABASE_URL = `pglite:${dataDir}`; // guard:allow-env-mutation — Vitest setup runs once per test file, before any test code
  afterAll(() => rmSync(dataDir, { recursive: true, force: true }));
}
