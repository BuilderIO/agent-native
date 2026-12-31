import { expect, it } from "vitest";

import { closePgliteClients, createDbExec } from "../db/client.js";
import { assertIdentityColumnsRegistered } from "./index.js";

it("validates only the public schema of the supplied database", async () => {
  const db = await createDbExec({ url: "pglite:memory" });
  try {
    await db.execute("CREATE SCHEMA external_data");
    await db.execute("CREATE TABLE external_data.contacts (email TEXT)");
    await expect(assertIdentityColumnsRegistered(db)).resolves.toBeUndefined();
    await db.execute("CREATE TABLE public.contacts (email TEXT)");
    await expect(assertIdentityColumnsRegistered(db)).rejects.toThrow(
      "contacts.email looks identity-bearing",
    );
  } finally {
    await closePgliteClients();
  }
});

it("includes owned non-app_* schemas registered via framework.database_identity: and framework.identity_columns:", async () => {
  const db = await createDbExec({ url: "pglite:memory" });
  try {
    await db.execute(
      "CREATE TABLE public.settings (key TEXT PRIMARY KEY, value TEXT)",
    );
    await db.execute("CREATE SCHEMA custom_crm");
    await db.execute("CREATE TABLE custom_crm.leads (email TEXT)");
    await db.execute({
      sql: "INSERT INTO public.settings (key, value) VALUES (?, ?)",
      args: ["framework.database_identity:custom_crm", "{}"],
    });
    await expect(assertIdentityColumnsRegistered(db)).rejects.toThrow(
      "custom_crm.leads.email looks identity-bearing",
    );

    await db.execute({
      sql: "INSERT INTO public.settings (key, value) VALUES (?, ?)",
      args: [
        "framework.identity_columns:custom_crm",
        JSON.stringify({
          schema: "custom_crm",
          columns: [
            {
              schema: "custom_crm",
              table: "leads",
              column: "email",
              emailChange: "rekey",
              offboard: "delete",
              reason: "Lead contact email",
            },
          ],
        }),
      ],
    });
    await expect(assertIdentityColumnsRegistered(db)).resolves.toBeUndefined();
  } finally {
    await closePgliteClients();
  }
});
