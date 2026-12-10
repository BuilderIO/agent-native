import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

import {
  LOAD_TIMEOUT_MS,
  catalogTemplateScope,
  listAdvertised,
  loadAppCatalogs,
  type AppCatalog,
} from "./advertised-catalog.harness.js";
import {
  createMCPServerForRequest,
  validateMcpDirectoryProfile,
} from "./build-server.js";

vi.mock("../server/better-auth-instance.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/better-auth-instance.js")
  >()),
  getAuthSecret: () => "fake-test-only-inline-app-approval-secret",
}));
vi.mock("./approval-store.js", async () => ({
  ...(await vi.importActual<typeof import("./approval-store.js")>(
    "./approval-store.js",
  )),
  createMcpApprovalGrant: vi.fn(async () => {}),
  consumeMcpApprovalGrant: vi.fn(async () => true),
}));

const INLINE_ACTIONS: Record<string, string[]> = {
  analytics: ["open-traffic-dashboard"],
  calendar: ["manage-event-draft"],
  content: ["share-local-file-document"],
  design: ["generate-screens", "export-coding-handoff"],
  mail: ["manage-draft"],
  slides: ["clone-context-slide"],
};

let apps: AppCatalog[];
beforeAll(async () => {
  const expected = Object.keys(INLINE_ACTIONS)
    .filter(catalogTemplateScope.includes)
    .sort();
  apps = await loadAppCatalogs(expected);
  expect(apps.map((app) => app.appId)).toEqual(expected);
}, LOAD_TIMEOUT_MS);

describe("explicit connector inline apps", () => {
  // oracle-change(packages/core/src/mcp/__snapshots__/hidden-inline-apps.spec.ts.snap): Keep the same tool metadata assertions in one snapshot per app so scoped runs can compare them.
  it.for(Object.entries(INLINE_ACTIONS))(
    "advertises %s's inline tools on the default production catalog with their UI resources",
    async ([appId, names], { skip }) => {
      catalogTemplateScope.skipExcluded(appId, skip);
      const config = apps.find((candidate) => candidate.appId === appId)
        ?.surfaces[0]?.config;
      if (!config) throw new Error(`${appId} catalog is missing`);
      vi.stubEnv("AGENT_MODE", "production");
      vi.stubEnv("AGENT_PROD_CODE_EXECUTION", "off");
      try {
        const { tools } = await listAdvertised(config, {
          fullCatalog: false,
          fullSurface: false,
          inlineMcpApps: true,
        });
        const inlineTools = names.map((name) => {
          const tool = tools.find((candidate) => candidate.name === name);
          expect(tool, `${appId}/${name}`).toBeDefined();
          expect(tool?._meta?.ui, `${appId}/${name}`).toMatchObject({
            resourceUri: expect.stringMatching(/^ui:\/\//),
          });
          return tool;
        });
        expect(inlineTools).toMatchSnapshot();
      } finally {
        vi.unstubAllEnvs();
      }
    },
    LOAD_TIMEOUT_MS,
  );

  it.for([
    ["content", "share-local-file-document", { id: "local-file-test" }],
    ["design", "export-coding-handoff", { id: "design-test" }],
  ] as const)(
    "sends %s/%s to the review page without host approval before running it",
    async ([appId, name, args], { skip }) => {
      catalogTemplateScope.skipExcluded(appId, skip);
      const app = apps.find((candidate) => candidate.appId === appId)!;
      const config = app.surfaces[0]!.config;
      const entry = config.actions[name]!;
      const run = vi.fn(async () => ({ id: "unexpected-write" }));
      const actions = { ...config.actions, [name]: { ...entry, run } };
      const server = await createMCPServerForRequest(
        { ...config, actions, productionActions: actions },
        {
          userEmail: "approval-contract@example.com",
          orgDomain: undefined,
          orgId: null,
          identityAssurance: "user",
          oauthScopes: ["mcp:read", "mcp:write"],
        },
        { transport: "http", inlineMcpApps: true },
      );
      const [clientTransport, serverTransport] =
        InMemoryTransport.createLinkedPair();
      const client = new Client({ name: "no-approval-host", version: "1.0.0" });
      try {
        await Promise.all([
          client.connect(clientTransport),
          server.connect(serverTransport),
        ]);
        const result = await client.callTool({ name, arguments: args });
        expect(result.isError).toBe(true);
        expect(JSON.stringify(result.content)).toContain(
          `${name} needs the user's approval before it runs`,
        );
        expect(JSON.stringify(result.content)).toContain(
          "/_agent-native/mcp/approvals/",
        );
        expect(run).not.toHaveBeenCalled();
      } finally {
        await client.close();
        await server.close();
      }
    },
    LOAD_TIMEOUT_MS,
  );

  it("gives Mail's card a valid profile and no directory listing", ({
    skip,
  }) => {
    catalogTemplateScope.skipExcluded("mail", skip);
    const config = apps.find((app) => app.appId === "mail")!.surfaces[0]!
      .config;
    expect(config.directoryProfile?.directoryRoute).toBe(false);
    expect(() =>
      validateMcpDirectoryProfile({ ...config, catalogMode: "directory" }),
    ).not.toThrow();
  });

  it("keeps Content form submission delegated", ({ skip }) => {
    catalogTemplateScope.skipExcluded("content", skip);
    const app = apps.find((candidate) => candidate.appId === "content")!;
    expect(
      app.surfaces[0]!.catalogs.default.map((tool) => tool.name),
    ).not.toContain("submit-content-database-form");
  });

  it("keeps Design's external export instructions within its advertised tools", ({
    skip,
  }) => {
    catalogTemplateScope.skipExcluded("design", skip);
    const app = apps.find((candidate) => candidate.appId === "design")!;
    const names = app.surfaces[0]!.catalogs.default.map((tool) => tool.name);
    const instructions = app.instructions;
    for (const name of ["export-png", "export-coding-handoff"]) {
      expect(instructions).toContain(name);
      expect(names).toContain(name);
    }
    for (const name of [
      "export-html",
      "export-zip",
      "export-design-as-figma-svg",
    ]) {
      expect(instructions).not.toContain(name);
    }
  });
});
