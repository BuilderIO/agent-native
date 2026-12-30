import { beforeAll } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import { ensureTable as ensureAppSecretsTable } from "../secrets/storage.js";
import { withDbExec } from "./client.js";

export function useMigratedPglite() {
  let schema: Blob;
  beforeAll(async () => {
    const seed = await createTestPglite({ reuseEmptyBootstrap: false });
    try {
      // Opening a store installs the full schema and ledger before any case adds data.
      await withDbExec(seed, ensureAppSecretsTable);
      schema = await seed.db.dumpDataDir("none");
    } finally {
      await seed.close();
    }
  }, 30_000);
  return () => schema;
}
