/**
 * Tests for the custom-provider registry's authorization guard.
 *
 * Plan 014 (advisor-plans/014-custom-registry-scope-authorization.md): any
 * authenticated org member could previously upsert/delete an ORG-scoped
 * custom API provider (base URL, allowed host suffixes, credential key
 * names) with no owner/admin check. These tests cover the defense-in-depth
 * guard added to close that gap — `assertCanMutateCustomProviderScope` and
 * its wiring into `upsertCustomProvider` / `deleteCustomProvider`.
 *
 * The negative cases below never reach `ensureTable()` / `getDbExec()` (the
 * guard is the first statement in both mutating functions). The address
 * approval tests run the genuine SQL against PGlite.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import type { DbExec } from "../db/client.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => ({
    execute: async (input: string | { sql: string; args?: unknown[] }) => {
      if (typeof input === "string") {
        await pglite.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const result = await pglite.query(input.sql, input.args ?? []);
      return {
        rows: result.rows as Record<string, unknown>[],
        rowsAffected: result.affectedRows ?? 0,
      };
    },
    transaction: <T>(fn: (tx: DbExec) => Promise<T>) => pglite.transaction(fn),
  }),
}));
vi.mock("../extensions/url-safety.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../extensions/url-safety.js")>()),
  isBlockedExtensionUrlWithDns: async () => false,
}));

const {
  assertCanMutateCustomProviderScope,
  CustomProviderAuthError,
  customApiProvidersStore,
  deleteCustomProvider,
  getCustomProvider,
  upsertCustomProvider,
} = await import("./custom-registry.js");

describe("assertCanMutateCustomProviderScope", () => {
  it("allows user-scope writes regardless of org role", () => {
    expect(() =>
      assertCanMutateCustomProviderScope("user", "someone@example.com", null),
    ).not.toThrow();
    expect(() =>
      assertCanMutateCustomProviderScope(
        "user",
        "someone@example.com",
        "member",
      ),
    ).not.toThrow();
  });

  it("allows org-scope writes for an owner or admin", () => {
    expect(() =>
      assertCanMutateCustomProviderScope("org", "org-1", "owner"),
    ).not.toThrow();
    expect(() =>
      assertCanMutateCustomProviderScope("org", "org-1", "admin"),
    ).not.toThrow();
  });

  it("rejects org-scope writes for a plain member", () => {
    expect(() =>
      assertCanMutateCustomProviderScope("org", "org-1", "member"),
    ).toThrow(CustomProviderAuthError);
  });

  it("rejects org-scope writes when no role could be resolved", () => {
    expect(() =>
      assertCanMutateCustomProviderScope("org", "org-1", null),
    ).toThrow(CustomProviderAuthError);
  });

  it("throws a 403 with an actionable message", () => {
    expect.assertions(3);
    try {
      assertCanMutateCustomProviderScope("org", "org-1", "member");
    } catch (err) {
      expect(err).toBeInstanceOf(CustomProviderAuthError);
      expect((err as CustomProviderAuthError).statusCode).toBe(403);
      expect((err as Error).message).toMatch(/owners and admins/i);
    }
  });
});

describe("upsertCustomProvider / deleteCustomProvider — defense in depth", () => {
  it("rejects an org-scope upsert from a non-admin before any table access", async () => {
    await expect(
      upsertCustomProvider({
        scope: "org",
        scopeId: "org-1",
        id: "my-api",
        label: "My API",
        baseUrl: "https://api.example.com",
        auth: { type: "none" },
        orgRole: "member",
      }),
    ).rejects.toThrow(CustomProviderAuthError);
  });

  it("rejects an org-scope delete from a non-admin before any table access", async () => {
    await expect(
      deleteCustomProvider("org", "org-1", "my-api", "member"),
    ).rejects.toThrow(CustomProviderAuthError);
  });

  it("rejects an org-scope delete when orgRole is null", async () => {
    await expect(
      deleteCustomProvider("org", "org-1", "my-api", null),
    ).rejects.toThrow(CustomProviderAuthError);
  });
});

describe("address approval", () => {
  const owner = "ada@example.com";
  const read = () => getCustomProvider("user", owner, "my-api");

  beforeAll(async () => {
    pglite = await createTestPglite();
  });
  afterAll(async () => {
    await pglite.close();
  });

  it("holds only for the address, hosts and keys that were saved", async () => {
    const save = () =>
      upsertCustomProvider({
        scope: "user",
        scopeId: owner,
        id: "my-api",
        label: "My API",
        baseUrl: "https://api.example.test/v1",
        auth: { type: "bearer", credentialKey: "MY_API_TOKEN" },
        orgRole: null,
      });
    await save();
    expect(await read()).toMatchObject({ addressApproved: true });

    for (const [column, value] of [
      ["base_url", "https://other.example.test"],
      ["allowed_host_suffixes_json", '["other.example.test"]'],
      ["auth_json", '{"type":"bearer","credentialKey":"OTHER_TOKEN"}'],
      ["approved_address", null],
    ]) {
      await pglite.query(
        `UPDATE custom_api_providers SET ${column} = ? WHERE id = ?`,
        [value, "my-api"],
      );
      expect(await read()).toMatchObject({ addressApproved: false });
      await save();
      expect(await read()).toMatchObject({ addressApproved: true });
    }
  });

  it("keeps a provider saved earlier approved for what it has now", async () => {
    const { getDbExec } = await import("../db/client.js");
    const backfill = customApiProvidersStore.migrations.find(
      (migration) => migration.name === "approve-saved-addresses",
    );
    await pglite.query("UPDATE custom_api_providers SET approved_address = ?", [
      null,
    ]);
    expect(await read()).toMatchObject({ addressApproved: false });

    await backfill!.run!(getDbExec());
    expect(await read()).toMatchObject({ addressApproved: true });

    await pglite.query("UPDATE custom_api_providers SET base_url = ?", [
      "https://other.example.test",
    ]);
    await backfill!.run!(getDbExec());
    expect(await read()).toMatchObject({ addressApproved: false });
  });
});
