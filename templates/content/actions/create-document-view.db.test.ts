import { rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { embedApp } from "@agent-native/core";
import { registerLabs } from "@agent-native/core/labs/registry";
import {
  loadActionsFromStaticRegistry,
  loadAllLazyActions,
  runWithRequestContext,
} from "@agent-native/core/server";
import { setupCreativeContext } from "@agent-native/creative-context/server";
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

import {
  createMCPServerForRequest,
  type MCPConfig,
} from "../../../packages/core/src/mcp/build-server.js";
import { betterAuthStore } from "../../../packages/core/src/server/better-auth-migrations.js";
import { CHATGPT_DIRECTORY_PROFILE } from "../server/lib/chatgpt-directory-tools.js";
import { CONTENT_CREATIVE_CONTEXT, CONTENT_LABS } from "../shared/labs.js";
import { parsePageView } from "../shared/page-view.js";

const mint = vi.hoisted(() => vi.fn());

vi.mock(
  "../../../packages/core/src/server/embed-session.js",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("../../../packages/core/src/server/embed-session.js")
    >()),
    createEmbedSessionTicket: mint,
  }),
);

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

async function connect(
  inlineMcpApps = true,
  served: MCPConfig["actions"] = actions,
): Promise<MCPClient> {
  const server = await createMCPServerForRequest(
    {
      name: "Content",
      appId: "content",
      description: "Agent-Native Content",
      version: "1.0.0-test",
      actions: served,
      productionActions: served,
      builtinCrossAppTools: false,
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

  it("cuts a long page for the view and leaves the model's copy alone", async () => {
    const content = "A line of a very long page.\n\n".repeat(8_000).trimEnd();
    const result = await createPage(await connect(), {
      id: "page-view-3",
      content,
    });
    const answer = result._meta?.[VIEW_KEY] as {
      data: unknown;
      truncated?: boolean;
    };
    const page = parsePageView(answer.data);

    expect(answer.truncated).toBe(true);
    expect(page?.title).toBe("Plan");
    expect(page?.content.length).toBeGreaterThan(80_000);
    expect(content.startsWith(page?.content ?? "cut")).toBe(true);
    expect(result.structuredContent?.content).toBe(content);
  });

  it("reads again through get-document, whose answer the view accepts", async () => {
    const client = await connect();
    await createPage(client, { id: "page-view-4" });
    const { read } = actions["create-document"]?.mcpApp?.resource
      ?.resultView ?? { read: undefined };
    expect(read).toEqual({
      tool: "get-document",
      args: { id: ["input.id", "result.id", "link.documentId"] },
    });
    const { tools } = await client.listTools();
    const uri = tools.find(
      (tool: { name: string }) => tool.name === "create-document",
    )?._meta?.ui?.resourceUri;
    const { contents } = await client.readResource({ uri });
    expect(contents[0].text).toContain('"read":{"tool":"get-document"');

    const result = await client.callTool({
      name: "get-document",
      arguments: { id: "page-view-4" },
    });
    expect(parsePageView(JSON.parse(result.content[0].text))).toMatchObject({
      id: "page-view-4",
      title: "Plan",
      content: BODY,
    });
  });

  it("builds Content's MCP server only while get-document never writes", async () => {
    const { tools } = await (await connect()).listTools();
    expect(tools.map((tool: { name: string }) => tool.name)).toEqual(
      expect.arrayContaining(["create-document", "get-document"]),
    );

    const { "get-document": getDocument, ...others } = actions;
    const refused = `create-document's result view reads with "get-document"`;
    await expect(connect(true, others)).rejects.toThrow(refused);
    await expect(
      connect(true, {
        ...others,
        "get-document": { ...getDocument, readOnly: false },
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
