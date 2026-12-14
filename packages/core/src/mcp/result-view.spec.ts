import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { z } from "zod";

import { defineAction } from "../action.js";
import type { ActionEntry } from "../agent/production-agent.js";
import { MCP_RESULT_VIEW_META_KEY } from "../shared/mcp-result-view.js";
import {
  createMCPServerForRequest,
  type MCPCallerIdentity,
  type MCPConfig,
  resolveMcpAppResourceSafely,
} from "./build-server.js";
import { embedApp, type EmbedResultViewOptions } from "./embed-app.js";
import {
  fitResultViewData,
  RESULT_VIEW_DATA_MAX_CHARS,
} from "./result-view.js";

const mint = vi.hoisted(() => vi.fn());

vi.mock("../server/embed-session.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../server/embed-session.js")>()),
  createEmbedSessionTicket: mint,
}));
vi.mock("../audit/record.js", () => ({
  recordActionAudit: vi.fn(async () => {}),
}));
vi.mock("../server/better-auth-instance.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/better-auth-instance.js")
  >()),
  findBetterAuthUserIdForEmail: vi.fn(async () => undefined),
}));
vi.mock("../agent/production-agent.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../agent/production-agent.js")>()),
  getJevContextCredentials: vi.fn(async () => ({})),
}));

const ORIGIN = "https://notes.example.test";
const BODY = "## Goals\n\nShip the first version.";
const SIGNUPS = [
  { week: "Nov 30", count: 12 },
  { week: "Dec 7", count: 19 },
];

const owner: MCPCallerIdentity = {
  userEmail: "owner@example.test",
  identityAssurance: "user",
  orgId: null,
  orgDomain: undefined,
  mcpCredentialIssuedAtMs: 1_790_000_000_000,
};

const pageView: EmbedResultViewOptions = {
  source: "result",
  title: "Page",
  openLabel: "Open in Notes",
  route: "/view/page",
  data: ({ args, result }) => ({
    ...z.object({ title: z.string() }).parse(result),
    body: args.body,
  }),
  read: { tool: "get-page", args: { id: ["result.id", "link.pageId"] } },
};

type Resource = NonNullable<ActionEntry["mcpApp"]>["resource"];

const embedded = (resource?: Resource) =>
  resource ? { mcpApp: { resource } } : {};

/** A write whose answer to the model leaves out the body it saved. */
const createPage = (resource?: Resource): ActionEntry =>
  ({
    tool: {
      description: "Create a page.",
      parameters: {
        type: "object",
        properties: { title: { type: "string" }, body: { type: "string" } },
        required: ["title"],
      },
    },
    run: async (args: { title: string }) => ({
      id: "page-1",
      title: args.title,
    }),
    link: ({ result }: { result: { id: string } }) => ({
      label: "Open page",
      view: "page",
      url: `/_agent-native/open?app=notes&view=page&pageId=${result.id}`,
    }),
    ...embedded(resource),
  }) as unknown as ActionEntry;

const getPage = {
  tool: {
    description: "Read a page.",
    parameters: { type: "object", properties: { id: { type: "string" } } },
  },
  readOnly: true,
  run: async () => ({ title: "Plan", body: BODY }),
} as unknown as ActionEntry;

/** A second app piece that shares nothing with the page but the helper. */
const listSignups = (resource?: Resource): ActionEntry =>
  ({
    tool: {
      description: "Count signups by week.",
      parameters: { type: "object", properties: {} },
    },
    readOnly: true,
    run: async () => ({ total: 31, internalQueryId: "query-9" }),
    link: () => ({ label: "Open report", url: "/reports/signups" }),
    ...embedded(resource),
  }) as unknown as ActionEntry;

const signupsView = embedApp({
  source: "result",
  title: "Signups",
  openLabel: "Open in Reports",
  route: "/view/signups",
  data: ({ result }) => ({
    ...z.object({ total: z.number() }).parse(result),
    weeks: SIGNUPS,
  }),
});

function notes(actions: Record<string, ActionEntry>): MCPConfig {
  return {
    name: "Notes",
    appId: "notes",
    description: "Notes app",
    builtinCrossAppTools: false,
    actions,
  };
}

const notesWith = (resource?: Resource) =>
  notes({ "create-page": createPage(resource), "get-page": getPage });

async function connect(
  config: MCPConfig,
  request: { inlineMcpApps?: boolean; origin?: string; basePath?: string } = {},
) {
  const server = await createMCPServerForRequest(config, owner, {
    origin: ORIGIN,
    transport: "http",
    fullCatalog: true,
    inlineMcpApps: true,
    ...request,
  });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "result-view-test", version: "1.0.0" });
  await Promise.all([
    client.connect(clientTransport),
    server.connect(serverTransport),
  ]);
  onTestFinished(async () => {
    await Promise.all([client.close(), server.close()]);
  });
  return client;
}

const createPlan = (client: Client, body: string = BODY) =>
  client.callTool({
    name: "create-page",
    arguments: { title: "Plan", body },
  });

const toldToModel = (result: Awaited<ReturnType<typeof createPlan>>) => ({
  content: result.content,
  structuredContent: result.structuredContent,
  isError: result.isError,
});

beforeEach(() => {
  mint.mockReset();
  mint.mockResolvedValue({ ticket: "minted", expiresAt: 42 });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("a tool whose view draws its answer", () => {
  it("answers the view in _meta and mints no embed session", async () => {
    const client = await connect(notesWith(embedApp(pageView)));
    const result = await createPlan(client);

    expect(result._meta).toMatchObject({
      [MCP_RESULT_VIEW_META_KEY]: { data: { title: "Plan", body: BODY } },
      "agent-native/openLink": {
        webUrl: expect.stringContaining(`${ORIGIN}/_agent-native/open?`),
      },
    });
    expect(mint).not.toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toContain("embed/start");
    expect(result._meta).not.toHaveProperty("agent-native/embedStart");

    const appView = await connect(notesWith(embedApp({ title: "Page" })));
    await createPlan(appView);
    expect(mint).toHaveBeenCalledOnce();
  });

  it("tells the model exactly what the tool tells it without a view", async () => {
    const before = await connect(notesWith());
    const after = await connect(notesWith(embedApp(pageView)));

    const result = await createPlan(after);
    expect(toldToModel(result)).toEqual(toldToModel(await createPlan(before)));
    expect(JSON.stringify(toldToModel(result))).not.toContain(
      "Ship the first version.",
    );

    const described = async (client: Client) =>
      (await client.listTools()).tools.map(({ _meta, ...tool }) => tool);
    expect(await described(after)).toEqual(await described(before));
  });

  it("keeps the structured content an action asks for", async () => {
    const structured = (resource?: Resource) => {
      const entry = createPage(resource);
      return notes({
        "create-page": {
          ...entry,
          mcpApp: { ...entry.mcpApp, structuredContent: true },
        } as ActionEntry,
        "get-page": getPage,
      });
    };
    const before = await connect(structured());
    const after = await connect(structured(embedApp(pageView)));
    const result = await createPlan(after);
    expect(result.structuredContent).toMatchObject({ id: "page-1" });
    expect(toldToModel(result)).toEqual(toldToModel(await createPlan(before)));
  });

  it("gives a host without MCP Apps today's text and link", async () => {
    const before = await connect(notesWith(), { inlineMcpApps: false });
    const after = await connect(notesWith(embedApp(pageView)), {
      inlineMcpApps: false,
    });
    const result = await createPlan(after);
    expect(result).toEqual(await createPlan(before));
    expect(JSON.stringify(result.content)).toContain("Open page →");
    expect(result._meta).not.toHaveProperty(MCP_RESULT_VIEW_META_KEY);
  });

  it("cuts a long answer and says so", async () => {
    const client = await connect(notesWith(embedApp(pageView)));
    const line = "A line of a very long page.\n";
    const result = await createPlan(client, line.repeat(20_000));

    const answer = result._meta?.[MCP_RESULT_VIEW_META_KEY] as {
      data: { title: string; body: string };
      truncated?: boolean;
    };
    expect(answer.truncated).toBe(true);
    expect(answer.data.title).toBe("Plan");
    expect(line.repeat(20_000).startsWith(answer.data.body)).toBe(true);
    const size = JSON.stringify(answer.data).length;
    expect(size).toBeLessThanOrEqual(RESULT_VIEW_DATA_MAX_CHARS);
    expect(size).toBeGreaterThan(RESULT_VIEW_DATA_MAX_CHARS * 0.9);
  });

  it("sends the view nothing when the call failed", async () => {
    const data = vi.fn();
    const failing = {
      ...createPage(embedApp({ ...pageView, data })),
      run: async () => {
        throw new Error("The page was not saved.");
      },
    } as unknown as ActionEntry;
    const client = await connect(
      notes({ "create-page": failing, "get-page": getPage }),
    );
    const result = await createPlan(client);
    expect(result.isError).toBe(true);
    expect(result._meta ?? {}).not.toHaveProperty(MCP_RESULT_VIEW_META_KEY);
    expect(data).not.toHaveBeenCalled();
  });

  it("reports a finished write as finished when its view's data cannot be built", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const client = await connect(
      notesWith(
        embedApp({
          ...pageView,
          data: () => {
            throw new Error("No body to draw.");
          },
        }),
      ),
    );
    const before = await connect(notesWith());
    const result = await createPlan(client);
    expect(toldToModel(result)).toEqual(toldToModel(await createPlan(before)));
    expect(result._meta).not.toHaveProperty(MCP_RESULT_VIEW_META_KEY);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("create-page completed, but its view got no"),
    );
  });

  it("hides an embed credential a view's data carries", async () => {
    const client = await connect(
      notesWith(
        embedApp({
          ...pageView,
          data: () => ({
            title: "Plan",
            preview: `${ORIGIN}/_agent-native/embed/start?ticket=fake-ticket`,
          }),
        }),
      ),
    );
    const result = await createPlan(client);
    expect(result._meta?.[MCP_RESULT_VIEW_META_KEY]).toMatchObject({
      data: { title: "Plan" },
    });
    expect(JSON.stringify(result)).not.toContain("fake-ticket");
  });

  it("draws a second, unrelated piece through the same helper", async () => {
    const before = await connect(notes({ "list-signups": listSignups() }));
    const after = await connect(
      notes({ "list-signups": listSignups(signupsView) }),
    );
    const call = { name: "list-signups", arguments: {} };
    const result = await after.callTool(call);
    expect(result._meta?.[MCP_RESULT_VIEW_META_KEY]).toEqual({
      data: { total: 31, weeks: SIGNUPS },
    });
    expect(toldToModel(result)).toEqual(
      toldToModel(await before.callTool(call)),
    );
    expect(JSON.stringify(toldToModel(result))).not.toContain("Nov 30");
    expect(mint).not.toHaveBeenCalled();
  });
});

describe("a result view's resource", () => {
  const viewUri = async (client: Client) => {
    const { tools } = await client.listTools();
    const tool = tools.find((candidate) => candidate.name === "create-page");
    return (tool?._meta?.ui as { resourceUri: string }).resourceUri;
  };
  const readHtml = async (client: Client, uri: string) => {
    const { contents } = await client.readResource({ uri });
    return (contents[0] as { text: string }).text;
  };

  it("loads the app's public route under its mount and holds no answer", async () => {
    const client = await connect(notesWith(embedApp(pageView)), {
      basePath: "/notes",
    });
    await createPlan(client);
    const uri = await viewUri(client);
    expect(uri).toMatch(/\/create-page\/result-v\d+$/);

    const html = await readHtml(client, uri);
    expect(html).toContain(`"src":"${ORIGIN}/notes/view/page"`);
    expect(html).not.toContain("Ship the first version.");
  });

  it("still answers a host that kept the app view's address", async () => {
    const appView = await connect(notesWith(embedApp({ title: "Page" })));
    const oldUri = await viewUri(appView);
    const client = await connect(notesWith(embedApp(pageView)));
    expect(await viewUri(client)).not.toBe(oldUri);
    expect(await readHtml(client, oldUri)).toContain("/view/page");
  });

  it("refuses a read tool that is not a read-only action", async () => {
    const entry = createPage(embedApp(pageView));
    for (const actions of [
      { "create-page": entry },
      { "create-page": entry, "get-page": { ...getPage, readOnly: false } },
    ]) {
      const client = await connect(notes(actions));
      await expect(readHtml(client, await viewUri(client))).rejects.toThrow(
        'reads with "get-page"',
      );
    }
  });

  it("finds the read tool on the full surface when dev serves a sparse one", async () => {
    const served = { "create-page": createPage(embedApp(pageView)) };
    const client = await connect({
      ...notes(served),
      productionActions: { ...served, "get-page": getPage },
    });
    expect(await readHtml(client, await viewUri(client))).toContain(
      '"tool":"get-page"',
    );
  });

  it("leaves the tool a link where its page has no trusted origin", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("APP_URL", "https://elsewhere.example.test");
    const client = await connect(notesWith(embedApp(pageView)));
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "create-page",
      "get-page",
    ]);
    const result = await createPlan(client);
    expect(result.isError).not.toBe(true);
    expect(result._meta).not.toHaveProperty(MCP_RESULT_VIEW_META_KEY);
    expect(JSON.stringify(result.content)).toContain("Open page →");
  });

  it("leaves a directory listing the scoped app view it reviews", async () => {
    const entry = createPage(embedApp(pageView));
    const resolved = await resolveMcpAppResourceSafely(
      {
        ...notes({ "create-page": entry, "get-page": getPage }),
        catalogMode: "directory",
        directoryProfile: {
          connectorCatalog: ["create-page"],
          widgetTargets: {
            "create-page": () => ({
              targetPath: "/",
              resourceIds: { id: "page-1" },
            }),
          },
        },
      },
      "create-page",
      entry,
      { origin: ORIGIN },
    );
    expect(resolved?.uri).not.toContain("result-v");
    const html = resolved?.html;
    if (typeof html !== "function") throw new Error("No app view.");
    const context = {
      actionName: "create-page",
      appId: "notes",
      catalogMode: "directory" as const,
    };
    const { source: _, route: __, data: ___, read: ____, ...app } = pageView;
    const appView = embedApp(app);
    expect(html(context)).toBe((appView.html as typeof html)(context));
  });

  it("takes defineAction's typed config", () => {
    const action = defineAction({
      description: "Create a page.",
      parameters: { title: { type: "string" } },
      run: async () => ({ id: "page-1" }),
      mcpApp: { resource: embedApp(pageView) },
    });
    expect(action.mcpApp?.resource).toMatchObject({
      requiresEmbedSession: false,
      resultView: { read: pageView.read },
    });
  });

  it.each(["view/page", "//elsewhere.example.test/view", "https://x.test/a"])(
    "refuses %s as the app's route",
    (route) => {
      expect(() => embedApp({ ...pageView, route })).toThrow("app route");
    },
  );
});

describe("fitResultViewData", () => {
  it("passes a short answer through without a flag", () => {
    expect(fitResultViewData({ title: "Plan", at: new Date(0) })).toEqual({
      data: { title: "Plan", at: "1970-01-01T00:00:00.000Z" },
    });
  });

  it.each([undefined, null])("has nothing to send for %s", (data) => {
    expect(fitResultViewData(data)).toBeUndefined();
  });

  it("keeps a list's first items and the small fields around it", () => {
    const rows = Array.from({ length: 100 }, (_, id) => ({ id, name: "row" }));
    const answer = fitResultViewData({ rows, total: 100 }, 500);
    const data = answer?.data as { rows: typeof rows; total: number };
    expect(answer?.truncated).toBe(true);
    expect(data.total).toBe(100);
    expect(data.rows.length).toBeGreaterThan(5);
    expect(data.rows).toEqual(rows.slice(0, data.rows.length));
    expect(JSON.stringify(data).length).toBeLessThanOrEqual(500);
  });

  it("cuts text between characters and counts what JSON escapes", () => {
    for (const body of ["🟢".repeat(400), '"'.repeat(800), "\n".repeat(800)]) {
      const answer = fitResultViewData({ body }, 300);
      const cut = (answer?.data as { body: string }).body;
      expect(cut.length).toBeGreaterThan(0);
      expect(body.startsWith(cut)).toBe(true);
      expect(cut.isWellFormed()).toBe(true);
      expect(JSON.stringify(answer?.data).length).toBeLessThanOrEqual(300);
    }
  });

  it("refuses data no cut can fit", () => {
    const keys = Object.fromEntries(
      Array.from({ length: 200 }, (_, id) => [`field-${id}`, id]),
    );
    expect(() => fitResultViewData(keys, 300)).toThrow("after cutting");
  });
});
