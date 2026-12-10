import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import type { DbExec } from "../db/client.js";

vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => countingClient,
  isProductionServerlessFunctionRuntime: () => false,
  retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
}));

vi.mock("../settings/index.js", () => ({
  getSetting: vi.fn().mockResolvedValue(null),
  putSetting: vi.fn(),
}));

vi.mock("../mcp/org-directory.js", () => ({
  fetchOrgAppsResult: vi
    .fn()
    .mockResolvedValue({ status: "unavailable", reason: "not-configured" }),
}));

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
const resourceStatements: string[] = [];
let countingClient: DbExec;

beforeAll(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  countingClient = {
    async execute(input) {
      const text = typeof input === "string" ? input : input.sql;
      if (/\bresources\b/.test(text)) resourceStatements.push(text);
      if (typeof input === "string") {
        await pglite.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const result = await pglite.query(input.sql, [...(input.args ?? [])]);
      return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
    },
    transaction: pglite.transaction,
  };
});

afterAll(async () => {
  await pglite.close();
});

function manifest(id: string, url = `https://${id}.example.test`): string {
  return JSON.stringify({ id, name: `Agent ${id}`, url });
}

describe("agent discovery resource reads", () => {
  it("reads every connected agent manifest in one statement, however many there are", async () => {
    const { resourcePut, SHARED_OWNER, organizationResourceOwner } =
      await import("../resources/store.js");
    const { discoverAgentsWithDirectoryStatus } =
      await import("./agent-discovery.js");
    const { runWithRequestContext } = await import("./request-context.js");

    const orgOwner = organizationResourceOwner("org-a");
    const otherOrgOwner = organizationResourceOwner("org-b");
    const email = "pat@example.test";
    for (let index = 0; index < 8; index += 1) {
      await resourcePut(
        orgOwner,
        `remote-agents/org-${index}.json`,
        manifest(`org-${index}`),
      );
      await resourcePut(
        SHARED_OWNER,
        `agents/legacy-${index}.json`,
        manifest(`legacy-${index}`),
      );
      await resourcePut(
        email,
        `remote-agents/mine-${index}.json`,
        manifest(`mine-${index}`),
      );
    }
    await resourcePut(
      otherOrgOwner,
      "remote-agents/theirs.json",
      manifest("theirs"),
    );
    await resourcePut(
      SHARED_OWNER,
      "remote-agents/tagged-other-org.json",
      manifest("tagged-other-org"),
      undefined,
      {
        metadata: {
          source: "workspace-files",
          scope: "org",
          scopeId: "org-b",
        },
      },
    );
    await resourcePut(
      orgOwner,
      "remote-agents/scratch.json",
      manifest("scratch"),
      undefined,
      { visibility: "agent_scratch" },
    );
    await resourcePut(orgOwner, "remote-agents/notes.md", "not a manifest");
    // Same id in two owners: the active organization's copy wins.
    await resourcePut(
      SHARED_OWNER,
      "remote-agents/dup.json",
      manifest("dup", "https://shared-dup.example.test"),
    );
    await resourcePut(
      orgOwner,
      "remote-agents/dup.json",
      manifest("dup", "https://org-dup.example.test"),
    );

    // Warm the store's one-time schema and seed work so the count below is
    // what each later turn pays.
    await runWithRequestContext({ userEmail: email, orgId: "org-a" }, () =>
      discoverAgentsWithDirectoryStatus(undefined, {
        includePersonalAgents: true,
        workspaceAppsManifest: null,
      }),
    );
    resourceStatements.length = 0;

    const { agents } = await runWithRequestContext(
      { userEmail: email, orgId: "org-a" },
      () =>
        discoverAgentsWithDirectoryStatus(undefined, {
          includePersonalAgents: true,
          workspaceAppsManifest: null,
        }),
    );

    const remoteIds = agents
      .filter((agent) => agent.source === "remote-agent")
      .map((agent) => agent.id);
    expect(remoteIds).toEqual(
      expect.arrayContaining(
        Array.from({ length: 8 }, (_, i) => [
          `org-${i}`,
          `legacy-${i}`,
          `mine-${i}`,
        ]).flat(),
      ),
    );
    for (const hidden of ["theirs", "tagged-other-org", "scratch", "notes"]) {
      expect(remoteIds).not.toContain(hidden);
    }
    expect(agents.find((agent) => agent.id === "dup")?.url).toBe(
      "https://org-dup.example.test",
    );
    expect(
      resourceStatements.filter((sql) => /^\s*SELECT/i.test(sql)),
    ).toHaveLength(1);
  });
});
