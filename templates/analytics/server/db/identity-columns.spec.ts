import { createDbExec } from "@agent-native/core/db";
import { assertIdentityColumnsRegistered } from "@agent-native/core/org";
import { is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { expect, it } from "vitest";

import { schema } from "./index.js";

// Member offboarding and email change refuse to run while any identity-shaped
// column lacks a policy, so one undeclared column makes Remove member 500.
it("declares an identity policy for every identity-shaped Analytics column", async () => {
  const db = await createDbExec({ url: "pglite:memory" });
  for (const table of Object.values(schema)) {
    if (!is(table, PgTable)) continue;
    const { name, columns } = getTableConfig(table);
    const body = columns.map((column) => `"${column.name}" TEXT`).join(", ");
    // raw-sql-ok: identifiers come from the app's own Drizzle schema, in a throwaway PGlite database.
    await db.execute(`CREATE TABLE IF NOT EXISTS "${name}" (${body})`);
  }
  await expect(assertIdentityColumnsRegistered(db)).resolves.toBeUndefined();
});
