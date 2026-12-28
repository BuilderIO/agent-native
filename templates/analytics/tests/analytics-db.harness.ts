import { PGlite } from "@electric-sql/pglite";
import { beforeAll, onTestFinished } from "vitest";

// For sequential SQL tests that do not manage their own transactions.
// Roll back DDL too, since different reads need different event schemas.
export function useAnalyticsTestDb() {
  let client: PGlite;
  beforeAll(async () => {
    client = await PGlite.create("memory://");
    return async () => {
      await client.close();
    };
  });
  return async () => {
    await client.exec("BEGIN");
    onTestFinished(async () => {
      await client.exec("ROLLBACK");
    });
    return client;
  };
}
