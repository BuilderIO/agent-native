import path from "node:path";

import { inject } from "vitest";

// Test files run in parallel processes, and only one process at a time can
// open the default ./data/pglite database, so each process gets its own.
if (!process.env.DATABASE_URL) {
  const dataDir = path.join(inject("pgliteRoot"), `process-${process.pid}`);
  process.env.DATABASE_URL = `pglite:${dataDir}`; // guard:allow-env-mutation — Vitest setup runs before any test code
}
