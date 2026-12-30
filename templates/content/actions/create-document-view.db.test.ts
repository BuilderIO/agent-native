import { rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { embedApp } from "@agent-native/core";
import { registerLabs } from "@agent-native/core/labs/registry";
import { createMCPServerForRequest as createBuiltMCPServer } from "@agent-native/core/mcp";
import {
  loadActionsFromStaticRegistry,
  loadAllLazyActions,
  runWithRequestContext,
} from "@agent-native/core/server";
import { setupCreativeContext } from "@agent-native/creative-context/server";
import { sql } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import { attachToolSearch } from "../../../packages/core/src/agent/tool-search.js";
import {
  createMCPServerForRequest,
  type MCPConfig,
} from "../../../packages/core/src/mcp/build-server.js";
import { betterAuthStore } from "../../../packages/core/src/server/better-auth-migrations.js";
import { CHATGPT_DIRECTORY_PROFILE } from "../server/lib/chatgpt-directory-tools.js";
import { CONTENT_CREATIVE_CONTEXT, CONTENT_LABS } from "../shared/labs.js";
import { parsePageView } from "../shared/page-view.js";

const { mint, tracked, refreshed, mediaLinks } = vi.hoisted(() => ({
  mint: vi.fn(),
  tracked: vi.fn(),
  refreshed: vi.fn(),
  mediaLinks: { fixed: false },
}));

// A new page's private images are bound on its next save, not when it is
// created. A test that needs their links sets `mediaLinks.fixed`, and every
// read then links each image the same way, so two answers compare whole.
vi.mock(
  "../server/lib/private-media-agent-links.js",
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import("../server/lib/private-media-agent-links.js")
      >();
    return {
      ...original,
      boundPrivateMediaAgentLinks: async (
        input: Parameters<typeof original.boundPrivateMediaAgentLinks>[0],
      ) => {
        if (!mediaLinks.fixed)
          return original.boundPrivateMediaAgentLinks(input);
        const ids = [...input.mediaIds];
        return ids.length === 0
          ? undefined
          : {
              expiresAt: "2026-12-15T00:00:00.000Z",
              links: ids.map((id) => ({
                src: `/api/private-media/${id}`,
                url: `https://content.example.test/api/private-media/${id}?agent_access=fixed`,
              })),
            };
      },
    };
  },
);

vi.mock(
  "../../../packages/core/src/server/embed-session.js",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("../../../packages/core/src/server/embed-session.js")
    >()),
    createEmbedSessionTicket: mint,
  }),
);

// get-document records a view and can refresh a page from its linked
// source. These spies see both and pass each call on.
vi.mock("@agent-native/core/tracking", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@agent-native/core/tracking")>();
  return {
    ...original,
    track: (...args: Parameters<typeof original.track>) => {
      tracked(...args);
      return original.track(...args);
    },
  };
});

vi.mock("./_github-source-freshness.js", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./_github-source-freshness.js")>();
  return {
    ...original,
    refreshGitHubPageBeforeRead: (
      ...args: Parameters<typeof original.refreshGitHubPageBeforeRead>
    ) => {
      refreshed(...args);
      return original.refreshGitHubPageBeforeRead(...args);
    },
  };
});

const requireFromCore = createRequire(
  new URL("../../../packages/core/package.json", import.meta.url),
);
const [{ Client }, { InMemoryTransport }] = await Promise.all([
  import(requireFromCore.resolve("@modelcontextprotocol/client")),
  import(requireFromCore.resolve("@modelcontextprotocol/server")),
]);
type MCPClient = InstanceType<typeof Client>;

const databasePath = join(
  tmpdir(),
  `content-document-view-${process.pid}-${Date.now()}.pglite`,
);
const owner = "page-view-owner@example.com";
const ORIGIN = "https://content.example.test";
const VIEW_KEY = "agent-native/resultView";
const BODY = "## Goals\n\nShip the first version.";
let actions: MCPConfig["actions"];

// The server comes from core's source, so the embed-session mock above
// reaches it. Content's actions load core's built package, as they do
// in the app, so `build` can put the server on that copy too.
async function connect(
  inlineMcpApps = true,
  served: MCPConfig["actions"] = actions,
  build: typeof createMCPServerForRequest = createMCPServerForRequest,
): Promise<MCPClient> {
  const server = await build(
    {
      name: "Content",
      appId: "content",
      description: "Agent-Native Content",
      version: "1.0.0-test",
      actions: served,
      productionActions: served,
      builtinCrossAppTools: false,
      // As Content's server lists its tools: only the actions that ask to be
      // listed, with tool-search for the rest.
      connectorCatalog: [],
      externalAgents: { writes: "allowlisted" },
      directoryProfile: CHATGPT_DIRECTORY_PROFILE,
    },
    {
      userEmail: owner,
      orgId: null,
      orgDomain: undefined,
      oauthScopes: ["mcp:read", "mcp:write"],
      identityAssurance: "user",
      mcpCredentialIssuedAtMs: 1_790_000_000_000,
    },
    { origin: ORIGIN, transport: "http", inlineMcpApps },
  );
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "page-view-test", version: "1.0.0" });
  await Promise.all([
    client.connect(clientTransport),
    server.connect(serverTransport),
  ]);
  onTestFinished(async () => {
    await Promise.all([client.close(), server.close()]);
  });
  return client;
}

async function createPage(client: MCPClient, args: Record<string, unknown>) {
  const result = await client.callTool({
    name: "create-document",
    arguments: { title: "Plan", content: BODY, ...args },
  });
  if (result.isError) throw new Error(JSON.stringify(result.content));
  return result;
}

// The read the view makes when the host kept the page from it, as the
// shell makes it: the tool the view names, then its structured result.
async function readAgain(client: MCPClient, id: string): Promise<unknown> {
  const read = actions["create-document"]?.mcpApp?.resource?.resultView?.read;
  if (!read) throw new Error("create-document's view reads nothing again.");
  const result = await client.callTool({ name: read.tool, arguments: { id } });
  if (result.isError) throw new Error(JSON.stringify(result.content));
  return result.structuredContent ?? JSON.parse(result.content[0].text);
}

function rowsOf(result: unknown): Array<Record<string, unknown>> {
  return Array.isArray(result)
    ? result
    : (result as { rows: Array<Record<string, unknown>> }).rows;
}

// Each table's row count and a hash of its rows, so a read that writes
// anything, a new row or a changed one, shows.
async function everyRow(): Promise<Record<string, unknown>> {
  const { getDb } = await import("../server/db/index.js");
  const db = getDb();
  const tables = rowsOf(
    await db.execute(
      sql`select table_schema, table_name from information_schema.tables where table_type = 'BASE TABLE' and table_schema not in ('pg_catalog', 'information_schema') order by table_schema, table_name`,
    ),
  );
  const seen: Record<string, unknown> = {};
  for (const table of tables) {
    const name = `"${String(table.table_schema)}"."${String(table.table_name)}"`;
    [seen[name]] = rowsOf(
      await db.execute(
        sql.raw(
          `select count(*)::int as count, md5(coalesce(string_agg(r::text, ',' order by r::text), '')) as hash from ${name} as r`,
        ),
      ),
    );
  }
  return seen;
}

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${databasePath}`;
  registerLabs(CONTENT_LABS);
  setupCreativeContext({
    appId: "content",
    labKey: CONTENT_CREATIVE_CONTEXT.key,
  });
  const { getDb } = await import("../server/db/index.js");
  await (await import("../server/plugins/db.js")).default(undefined as never);
  await betterAuthStore.ready();
  const { provisionContentSpaces } = await import("./_content-spaces.js");
  await runWithRequestContext({ userEmail: owner }, () =>
    provisionContentSpaces(getDb(), owner),
  );
  const { default: actionModules } =
    await import("../.generated/actions-registry.js");
  actions = loadActionsFromStaticRegistry(actionModules);
  await loadAllLazyActions();
}, 120_000);

beforeEach(() => {
  mint.mockReset();
  mint.mockResolvedValue({ ticket: "minted", expiresAt: 42 });
});

afterAll(() => rmSync(databasePath, { recursive: true, force: true }));

describe("create-document's view", () => {
  it("answers the view with the page and starts no embed session", async () => {
    const result = await createPage(await connect(), {
      id: "page-view-1",
      icon: "🪶",
    });

    expect(result._meta?.[VIEW_KEY]).toEqual({
      data: {
        id: "page-view-1",
        title: "Plan",
        icon: expect.stringContaining("🪶"),
        content: BODY,
      },
    });
    expect(mint).not.toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toContain("embed/start");
  });

  it("tells the model the page's title, id and link, and never its body", async () => {
    const result = await createPage(await connect(), { id: "page-view-2" });
    const text = result.content.map((block: { text: string }) => block.text);

    expect(text).toEqual([
      "Plan (page-view-2) is ready. /page/page-view-2",
      expect.stringMatching(
        /^\s*\[Open document →\]\(https:\/\/content[.]example[.]test\/\S+documentId=page-view-2\S*\)$/u,
      ),
    ]);
    expect(result.structuredContent).toMatchObject({
      id: "page-view-2",
      title: "Plan",
      urlPath: "/page/page-view-2",
      revision: expect.any(String),
    });
    expect(result.structuredContent).not.toHaveProperty("privateMediaLinks");
  });

  it("cuts a long page the same way for the view and for get-page-view, and leaves the model's copy alone", async () => {
    mediaLinks.fixed = true;
    onTestFinished(() => {
      mediaLinks.fixed = false;
    });
    const first = "11111111-1111-4111-8111-111111111111";
    const last = "22222222-2222-4222-8222-222222222222";
    const content = [
      `![](/api/private-media/${first})`,
      "A line of a very long page.\n\n".repeat(8_000).trimEnd(),
      `![](/api/private-media/${last})`,
    ].join("\n\n");
    const client = await connect();
    const result = await createPage(client, {
      id: "page-view-3",
      content,
    });
    const answer = result._meta?.[VIEW_KEY] as {
      data: unknown;
      truncated?: boolean;
    };
    const page = parsePageView(answer.data);

    // Content cut it, so core sent it as it was.
    expect(answer).not.toHaveProperty("truncated");
    expect(JSON.stringify(answer.data).length).toBeLessThanOrEqual(100_000);
    expect(page?.title).toBe("Plan");
    expect(page?.content.length).toBeGreaterThan(80_000);
    expect(content.startsWith(page?.content ?? "cut")).toBe(true);
    expect(page?.contentPage).toEqual({ nextOffset: page?.content.length });
    expect(page?.privateMediaLinks?.links.map((link) => link.src)).toEqual([
      `/api/private-media/${first}`,
    ]);
    expect(result.structuredContent?.content).toBe(content);

    // Read again, it is the same page, cut at the same place.
    expect(await readAgain(client, "page-view-3")).toEqual(answer.data);
  });

  it("reads again with get-page-view, which answers what the view first drew", async () => {
    const client = await connect();
    const created = await createPage(client, { id: "page-view-4" });
    const { read } = actions["create-document"]?.mcpApp?.resource
      ?.resultView ?? { read: undefined };
    expect(read).toEqual({
      tool: "get-page-view",
      args: { id: ["input.id", "result.id", "link.documentId"] },
    });
    const { tools } = await client.listTools();
    const uri = tools.find(
      (tool: { name: string }) => tool.name === "create-document",
    )?._meta?.ui?.resourceUri;
    const { contents } = await client.readResource({ uri });
    expect(contents[0].text).toContain('"read":{"tool":"get-page-view"');

    const first = created._meta?.[VIEW_KEY] as { data: unknown } | undefined;
    expect(await readAgain(client, "page-view-4")).toEqual(first?.data);
  });

  it("reads again without recording a view, refreshing a source or writing a row", async () => {
    const client = await connect();
    await createPage(client, { id: "page-view-6" });
    // A page under a parent is one get-document refreshes from its source.
    await createPage(client, { id: "page-view-7", parentId: "page-view-6" });
    // On the copy of core the actions run on, as in the app. Across two
    // copies core cannot see the read's own record, so it takes the call
    // for a possible write and leaves a change marker.
    const reader = await connect(true, actions, createBuiltMCPServer);
    // No content rule or webhook is set up, so creating the pages left no
    // work running that could write after it answered.
    const before = await everyRow();
    tracked.mockClear();
    refreshed.mockClear();

    const again = parsePageView(await readAgain(reader, "page-view-7"));

    expect(again).toMatchObject({ id: "page-view-7", content: BODY });
    expect(tracked.mock.calls.map(([name]) => name)).not.toContain(
      "document_viewed",
    );
    expect(refreshed).not.toHaveBeenCalled();
    expect(await everyRow()).toEqual(before);
  });

  it("lists get-page-view for the view alone, and builds the server only while it never writes", async () => {
    // Content's own server has tool-search, which takes the actions that are
    // not listed. A host that checks the list before the view calls a tool
    // finds get-page-view there, marked for the view and not the model.
    const client = await connect(true, attachToolSearch({ ...actions }));
    const { tools } = await client.listTools();
    const names = tools.map((tool: { name: string }) => tool.name);
    expect(names).toEqual(
      expect.arrayContaining(["create-document", "get-document"]),
    );
    const listed = tools.find(
      (tool: { name: string }) => tool.name === "get-page-view",
    );
    expect(listed).toMatchObject({
      inputSchema: { properties: { id: { type: "string" } }, required: ["id"] },
      annotations: { readOnlyHint: true, destructiveHint: false },
    });
    expect(listed?._meta?.ui).toEqual({ visibility: ["app"] });
    await createPage(client, { id: "page-view-8" });
    expect(parsePageView(await readAgain(client, "page-view-8"))).toMatchObject(
      { id: "page-view-8", content: BODY },
    );

    const { "get-page-view": getPageView, ...others } = actions;
    const refused = `create-document's result view reads with "get-page-view"`;
    await expect(connect(true, others)).rejects.toThrow(refused);
    await expect(
      connect(true, {
        ...others,
        "get-page-view": { ...getPageView, readOnly: false },
      }),
    ).rejects.toThrow(refused);
  });

  it("gives a host without MCP Apps the text and link only", async () => {
    const inline = await createPage(await connect(), { id: "page-view-5" });
    const plain = await createPage(await connect(false), {
      id: "page-view-5",
    });

    expect(plain.content).toEqual(inline.content);
    expect(JSON.stringify(plain.content)).toContain("documentId=page-view-5");
    expect(plain._meta ?? {}).not.toHaveProperty(VIEW_KEY);
    expect(mint).not.toHaveBeenCalled();
  });

  it("keeps the whole editor in the ChatGPT app directory", () => {
    const resource = actions["create-document"]?.mcpApp?.resource;
    const before = embedApp({
      title: "Open document",
      iframeTitle: "Agent-Native Content",
      openLabel: "Open in Content",
      height: 900,
    });
    const directory = resource?.resultView?.directoryResource;
    const context = {
      actionName: "create-document",
      appId: "content",
      requestOrigin: ORIGIN,
      catalogMode: "directory" as const,
    };
    const render = (view: typeof directory) => ({
      html: typeof view?.html === "function" ? view.html(context) : view?.html,
      csp: typeof view?.csp === "function" ? view.csp(context) : view?.csp,
    });
    expect(render(directory)).toEqual(render(before));
    expect(render(directory).html).not.toBe(render(resource).html);
  });
});
