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
import { RESULT_VIEW_DATA_MAX_CHARS } from "../shared/mcp-result-view-fit.js";
import { MCP_RESULT_VIEW_META_KEY } from "../shared/mcp-result-view.js";
import {
  createMCPServerForRequest,
  type MCPCallerIdentity,
  type MCPConfig,
  resolveMcpAppResourceSafely,
} from "./build-server.js";
import { embedApp, type EmbedResultViewOptions } from "./embed-app.js";

const mint = vi.hoisted(() => vi.fn());

vi.mock("../server/embed-session.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../server/embed-session.js")>()),
  createEmbedSessionTicket: mint,
}));
vi.mock("../org/service-principal-policy.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../org/service-principal-policy.js")
  >()),
  evaluateServicePrincipal: async (email: string) =>
    email === service.userEmail
      ? {
          status: "active",
          policy: { lifecycle: "active", allowedActions: ["create-page"] },
        }
      : { status: "not-service" },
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

const service: MCPCallerIdentity = {
  userEmail: "svc-ci@service.org_1",
  identityAssurance: "service",
  orgId: "org_1",
  orgDomain: undefined,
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

/** Declares the JSON its model reads beside the text. */
const createPageStructured = (resource?: Resource): ActionEntry => {
  const entry = createPage(resource);
  return {
    ...entry,
    mcpApp: { ...entry.mcpApp, structuredContent: true },
  } as ActionEntry;
};

/** Links to the path its result names for an embed, which no reader is shown. */
const createPageLinkedByTarget = (resource?: Resource): ActionEntry =>
  ({
    ...createPageStructured(resource),
    run: async (args: { title: string }) => ({
      id: "page-1",
      title: args.title,
      embedTargetPath: "/pages/page-1",
    }),
    link: ({ result }: { result: { embedTargetPath?: string } }) =>
      result.embedTargetPath
        ? { label: "Open page", url: result.embedTargetPath }
        : null,
  }) as unknown as ActionEntry;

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
  {
    identity = owner,
    ...request
  }: {
    identity?: MCPCallerIdentity;
    inlineMcpApps?: boolean;
    fullSurface?: boolean;
    origin?: string;
    basePath?: string;
  } = {},
) {
  const server = await createMCPServerForRequest(config, identity, {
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

  it.each([
    ["text", createPage],
    ["structured content", createPageStructured],
    ["a link made from a hidden field", createPageLinkedByTarget],
  ])(
    "tells the model exactly what the tool tells it without a view: %s",
    async (_name, entry) => {
      const answers = async (resource?: Resource) => {
        const config = notes({
          "create-page": entry(resource),
          "get-page": getPage,
        });
        const inline = await connect(config);
        const plain = await connect(config, { inlineMcpApps: false });
        return {
          inline: await createPlan(inline),
          plain: await createPlan(plain),
          tools: (await inline.listTools()).tools.map(
            ({ _meta, ...tool }) => tool,
          ),
        };
      };
      const before = await answers();
      const after = await answers(embedApp(pageView));

      expect(after.inline._meta?.[MCP_RESULT_VIEW_META_KEY]).toEqual({
        data: { title: "Plan", body: BODY },
      });
      expect(toldToModel(after.inline)).toEqual(toldToModel(before.inline));
      expect(JSON.stringify(toldToModel(after.inline))).not.toContain(
        "Ship the first version.",
      );
      expect(after.inline._meta?.["agent-native/openLink"]).toEqual(
        before.inline._meta?.["agent-native/openLink"],
      );
      expect(after.tools).toEqual(before.tools);

      expect(after.plain).toEqual(before.plain);
      expect(JSON.stringify(after.plain.content)).toContain("Open page →");
    },
  );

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

  it("hides a credential that only a field past the cut names", async () => {
    const client = await connect(
      notesWith(
        embedApp({
          ...pageView,
          data: () => ({
            rows: [
              `Copied fake-ticket here. ${"word ".repeat(40_000)}`,
              `${ORIGIN}/_agent-native/embed/start?ticket=fake-ticket`,
            ],
          }),
        }),
      ),
    );
    const result = await createPlan(client);
    expect(result._meta?.[MCP_RESULT_VIEW_META_KEY]).toMatchObject({
      data: { rows: ["[hidden embed ticket]", expect.any(String)] },
    });
    expect(JSON.stringify(result)).not.toContain("fake-ticket");
  });

  it("holds the limit after hiding credentials makes the answer longer", async () => {
    const client = await connect(
      notesWith(
        embedApp({
          ...pageView,
          data: () => ({
            preview: `${ORIGIN}/_agent-native/embed/start?ticket=fake-ticket`,
            rows: Array.from({ length: 6_000 }, () => "fake-ticket"),
          }),
        }),
      ),
    );
    const result = await createPlan(client);
    const answer = result._meta?.[MCP_RESULT_VIEW_META_KEY] as {
      data: { rows: string[] };
      truncated?: boolean;
    };
    expect(answer.truncated).toBe(true);
    expect(answer.data.rows.length).toBeGreaterThan(1_000);
    expect(JSON.stringify(answer.data).length).toBeLessThanOrEqual(
      RESULT_VIEW_DATA_MAX_CHARS,
    );
    expect(JSON.stringify(result)).not.toContain("fake-ticket");
  });

  it.each([
    [
      "a cycle",
      () => {
        const cycle: Record<string, unknown> = { title: "Plan" };
        cycle.self = cycle;
        return cycle;
      },
    ],
    ["a BigInt", () => ({ title: "Plan", count: 1n })],
    [
      "endless nesting",
      () => {
        let nested: unknown = "Plan";
        for (let depth = 0; depth < 50_000; depth += 1) nested = [nested];
        return nested;
      },
    ],
  ])(
    "answers the call as usual when its data holds %s",
    async (_name, data) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const before = await connect(notesWith());
      const client = await connect(notesWith(embedApp({ ...pageView, data })));
      const result = await createPlan(client);
      expect(result.isError).not.toBe(true);
      expect(toldToModel(result)).toEqual(
        toldToModel(await createPlan(before)),
      );
    },
  );

  it("hides credentials from a view that reads its item again", async () => {
    const client = await connect(
      notes({
        "create-page": createPage(embedApp(pageView)),
        "get-page": {
          ...getPage,
          run: async () => ({
            title: "Plan",
            body: "Copied fake-ticket here.",
            preview: `${ORIGIN}/_agent-native/embed/start?ticket=fake-ticket`,
          }),
        } as unknown as ActionEntry,
      }),
    );
    const read = await client.callTool({
      name: "get-page",
      arguments: { id: "page-1" },
    });
    expect(JSON.stringify(read.content)).toContain("Plan");
    expect(JSON.stringify(read)).not.toContain("fake-ticket");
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

  it("has no way to ask for an embed session", async () => {
    const client = await connect(notesWith(embedApp(pageView)));
    const appView = await connect(notesWith(embedApp({ title: "Page" })));
    expect(await readHtml(appView, await viewUri(appView))).toContain(
      "create_embed_session",
    );
    const html = await readHtml(client, await viewUri(client));
    expect(html).toContain("agent-native/resultView");
    expect(html).not.toContain("create_embed_session");
  });

  it("still answers a host that kept an older address", async () => {
    const appView = await connect(notesWith(embedApp({ title: "Page" })));
    const oldUri = await viewUri(appView);
    const client = await connect(notesWith(embedApp(pageView)));
    const uri = await viewUri(client);
    expect(uri).not.toBe(oldUri);
    for (const kept of [oldUri, uri.replace(/result-v\d+$/, "result-v0")]) {
      expect(await readHtml(client, kept)).toContain("/view/page");
    }
  });

  it("answers an older address that has a query after its version", async () => {
    const client = await connect(
      notesWith({
        ...embedApp(pageView),
        uri: "ui://notes/create-page?variant=wide",
      }),
    );
    const uri = await viewUri(client);
    expect(uri).toMatch(/\/result-v\d+\?variant=wide$/);
    const kept = uri.replace(/result-v\d+/, "result-v0");
    expect(await readHtml(client, kept)).toContain("/view/page");
  });

  it("leaves an app view's own address alone, even one that ends like its", async () => {
    const own = "ui://notes/view/result-v1";
    const client = await connect(
      notesWith({ ...embedApp({ title: "Page" }), uri: own }),
    );
    const uri = await viewUri(client);
    expect(uri).toMatch(/^ui:\/\/notes\/view\/result-v1\/shell-v\d+$/);
    expect(await readHtml(client, uri)).toContain("create_embed_session");
    expect(await readHtml(client, own)).toContain("create_embed_session");
    await expect(
      readHtml(client, uri.replace("/result-v1", "")),
    ).rejects.toThrow("not found");
  });

  const readTool = '"tool":"get-page"';
  const viewReading = (tool: string) =>
    createPage(embedApp({ ...pageView, read: { tool, args: {} } }));

  it.each([
    ["is missing", "get-page", undefined],
    ["can write", "get-page", { readOnly: false }],
    [
      "writes on some calls",
      "get-page",
      {
        planMode: {
          effect: ({ apply }: { apply?: boolean }) =>
            apply ? "write" : "read",
        },
      },
    ],
    [
      "tells hosts it can write",
      "get-page",
      { mcpAnnotations: { readOnlyHint: false } },
    ],
    ["is kept from external agents", "get-page", { agentTool: false }],
    ["has the name of the app's agent", "ask-agent", {}],
    ["has the name of a framework tool", "open_app", {}],
    ["has the name that calls other tools", "call-tool", {}],
    ["has the name of a script tool", "run-script", {}],
  ])("serves no one a view whose read tool %s", async (_name, tool, entry) => {
    const actions = {
      "create-page": viewReading(tool),
      ...(entry ? { [tool]: { ...getPage, ...entry } as ActionEntry } : {}),
    };
    await expect(
      connect({ ...notes(actions), askAgent: async () => "Done." }),
    ).rejects.toThrow(`create-page's result view reads with "${tool}"`);
  });

  it("offers the read tool only to a caller whose calls reach it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const served = { "create-page": createPage(embedApp(pageView)) };
    const config = {
      ...notes(served),
      productionActions: { ...served, "get-page": getPage },
    };

    const sparse = await connect(config);
    expect(await readHtml(sparse, await viewUri(sparse))).not.toContain(
      readTool,
    );
    const read = await sparse.callTool({ name: "get-page", arguments: {} });
    expect(read.isError).toBe(true);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('is not served a read-only "get-page"'),
    );

    const full = await connect(config, { fullSurface: true });
    expect(await readHtml(full, await viewUri(full))).toContain(readTool);
  });

  describe("with a read tool the sparse surface lets write", () => {
    const view = createPage(embedApp(pageView));
    const config: MCPConfig = {
      ...notes({
        "create-page": view,
        "get-page": { ...getPage, readOnly: false },
      }),
      productionActions: { "create-page": view, "get-page": getPage },
    };
    const denied = { ...config, externalAgents: { denyActions: ["get-page"] } };
    const full = { fullSurface: true };

    it.each([
      ["reaches that entry", config, {}],
      ["has no grant for the tool", config, { ...full, identity: service }],
      ["reaches an app whose operator denies it", denied, full],
    ])(
      "draws the answer, and reads nothing, for a caller who %s",
      async (_name, served, request) => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
        const client = await connect(served, request);
        const result = await createPlan(client);
        expect(result._meta).toHaveProperty([MCP_RESULT_VIEW_META_KEY]);
        const html = await readHtml(client, await viewUri(client));
        expect(html).toContain("/view/page");
        expect(html).not.toContain(readTool);
      },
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
