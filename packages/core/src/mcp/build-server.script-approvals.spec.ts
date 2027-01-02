import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { z } from "zod";

import { createTestPglite } from "../a2a/test-pglite.js";
import { defineAction, type McpScriptReadNote } from "../action.js";
import type { DbExec } from "../db/client.js";
import {
  createMCPServerForRequest,
  type MCPCallerIdentity,
  type MCPConfig,
} from "./build-server.js";
import { handleMcpFetchRequest } from "./framework-fetch-handler.js";
import { MCP_PROGRESS_HEARTBEAT_MS } from "./progress.js";
import { ensureScriptApprovalTables } from "./script-approval-store.js";
import { ensureScriptLedgerTables } from "./script-ledger.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

const executor = {
  execute: async (input: string | { sql: string; args?: unknown[] }) => {
    const result =
      typeof input === "string"
        ? await pglite.query(input)
        : await pglite.query(input.sql, input.args ?? []);
    return {
      rows: result.rows as Record<string, unknown>[],
      rowsAffected: result.affectedRows ?? 0,
    };
  },
  transaction: <T>(work: (tx: DbExec) => Promise<T>): Promise<T> =>
    pglite.transaction(work),
};

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => executor,
}));
vi.mock("../org/service-principal-policy.js", async (importActual) => ({
  ...(await importActual<
    typeof import("../org/service-principal-policy.js")
  >()),
  evaluateServicePrincipal: async () => ({ status: "not-service" }),
}));
vi.mock("../audit/record.js", async (importActual) => ({
  ...(await importActual<typeof import("../audit/record.js")>()),
  recordActionAudit: async () => {},
}));
vi.mock("../audit/store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../audit/store.js")>()),
  insertAuditEventOnce: async () => {},
}));
vi.mock("../server/action-change-marker-write.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/action-change-marker-write.js")
  >()),
  writeActionChangeMarker: async () => {},
}));
vi.mock("../approval/no-approvals-mode.js", () => ({
  isNoApprovalsMode: async () => false,
}));
vi.mock("../server/org-admin.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../server/org-admin.js")>()),
  currentRequestUserIsOrgAdmin: async () => false,
}));
vi.mock("./analytics.js", async (importActual) => ({
  ...(await importActual<typeof import("./analytics.js")>()),
  trackMcpToolCall: () => {},
}));
vi.mock("../server/better-auth-instance.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/better-auth-instance.js")
  >()),
  findBetterAuthUserIdForEmail: async () => undefined,
}));

let onRecheck: (() => void) | undefined;
const owners = new Map<string, string>();
const receipts = new Set<string>();
const notes = new Set<string>();

function app(): MCPConfig {
  const setOwner = defineAction({
    description: "Set a row's owner",
    schema: z.object({ key: z.string(), owner: z.string() }),
    needsApproval: true,
    mcpTool: true,
    mcpScript: "write",
    mcpScriptWrite: {
      rowBound: () => 1,
      receiptLocator: (args) => ({
        scope: "rows",
        idempotencyKey: `${args.key}:${args.owner}`,
        payloadDigest: `digest-${args.key}-${args.owner}`,
      }),
      reconcile: async (locator) =>
        receipts.has(locator.idempotencyKey)
          ? { status: "committed", receipt: locator.idempotencyKey }
          : { status: "absent" },
      fence: async () => ({ status: "fenced" }),
      destructive: false,
    },
    mcpScriptApproval: {
      preview: (args) => [
        {
          target: `Row ${args.key}`,
          field: "Owner",
          now: owners.get(args.key) ?? "nobody",
          after: args.owner,
        },
      ],
      freshness: {
        reads: {
          "get-row": (result: unknown): McpScriptReadNote[] => {
            const row = result as { key: string };
            return [{ key: row.key, label: row.key, revision: "1" }];
          },
        },
        recheck: async (noted: readonly McpScriptReadNote[]) => {
          onRecheck?.();
          return noted.map((note) => ({
            key: note.key,
            revision: note.revision,
          }));
        },
      },
    },
    run: async (args) => {
      owners.set(args.key, args.owner);
      receipts.add(`${args.key}:${args.owner}`);
      return { key: args.key, owner: args.owner };
    },
  });
  const getRow = defineAction({
    description: "Read a row",
    schema: z.object({ key: z.string() }),
    readOnly: true,
    mcpTool: true,
    mcpScript: "read",
    run: async (args) => ({ key: args.key, owner: owners.get(args.key) }),
  });
  const saveNote = defineAction({
    description: "Save a note",
    schema: z.object({ key: z.string() }),
    mcpTool: true,
    mcpScript: "write",
    mcpScriptWrite: {
      rowBound: () => 1,
      receiptLocator: (args) => ({
        scope: "notes",
        idempotencyKey: args.key,
        payloadDigest: `digest-${args.key}`,
      }),
      reconcile: async (locator) =>
        notes.has(locator.idempotencyKey)
          ? { status: "committed", receipt: locator.idempotencyKey }
          : { status: "absent" },
      fence: async () => ({ status: "fenced" }),
      destructive: false,
    },
    run: async (args) => {
      notes.add(args.key);
      return { key: args.key };
    },
  });
  return {
    name: "Rows",
    appId: "rows",
    description: "Test app",
    builtinCrossAppTools: false,
    actions: {
      "set-owner": setOwner as never,
      "get-row": getRow as never,
      "save-note": saveNote as never,
    },
  };
}

const user: MCPCallerIdentity = {
  userEmail: "alice@example.com",
  identityAssurance: "user",
  orgId: "org_1",
  orgDomain: undefined,
};

interface FormRequest {
  message: string;
  requestedSchema: {
    properties: Record<string, { title: string; description: string }>;
    required: string[];
  };
}

type AnswerOption = ((request: FormRequest) => unknown) | undefined;

interface TextResult {
  content: Array<{ text: string }>;
}

async function clientPerRequest() {
  const transport = new StreamableHTTPClientTransport(
    new URL("http://localhost:8100/_agent-native/mcp"),
    {
      fetch: async (input, init) =>
        handleMcpFetchRequest(
          input instanceof Request ? input : new Request(input, init),
          app(),
          {
            identity: user,
            requestMeta: {
              origin: "http://localhost:8100",
              transport: "http",
              inlineMcpApps: false,
              scriptCatalog: true,
            } as never,
          },
        ),
    },
  );
  const client = new Client(
    { name: "test-client", version: "1.0.0" },
    {
      versionNegotiation: { mode: "auto" },
      inputRequired: { autoFulfill: false },
    },
  );
  client.registerCapabilities({ elicitation: { form: {} } } as never);
  await client.connect(transport);
  return client;
}

async function clientFor(options: { answer?: AnswerOption } = {}) {
  const server = await createMCPServerForRequest(app(), user, {
    origin: "http://localhost:8100",
    transport: "http",
    inlineMcpApps: false,
    scriptCatalog: true,
  } as never);
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test-client", version: "1.0.0" });
  const answer = options.answer;
  if (answer) {
    client.registerCapabilities({ elicitation: { form: {} } } as never);
    client.setRequestHandler(
      "elicitation/create",
      async (request: { params: FormRequest }) =>
        answer(request.params) as never,
    );
  }
  await Promise.all([
    client.connect(clientTransport),
    server.connect(serverTransport),
  ]);
  return client;
}

async function runScript(client: Client, code: string) {
  const result = (await client.callTool({
    name: "run-script",
    arguments: { code },
  })) as TextResult;
  return JSON.parse(result.content.map((c) => c.text).join(""));
}

const THREE = `return await Promise.all(["a", "b", "c"].map((key) =>
  api.setOwner({ key, owner: "Grace" }).then(() => "ok", (e) => e.code)));`;

beforeAll(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  await ensureScriptLedgerTables();
  await ensureScriptApprovalTables();
});

afterAll(async () => {
  await pglite.close();
});

beforeEach(() => {
  owners.clear();
  receipts.clear();
  notes.clear();
  vi.stubEnv("AGENT_NATIVE_MCP_SCRIPT_TOOLS", "true");
  vi.stubEnv("AGENT_NATIVE_MCP_SCRIPT_ORGS", "org_1");
  vi.stubEnv("AGENT_NATIVE_MCP_SCRIPT_WRITES", "true");
  vi.stubEnv("BETTER_AUTH_SECRET", "script-approval-secret-at-least-32-chars");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("script approvals over MCP", () => {
  it("asks once for every change started together, and runs exactly the approved ones", async () => {
    const asked: FormRequest[] = [];
    const client = await clientFor({
      answer: (request) => {
        asked.push(request);
        return {
          action: "accept",
          content: {
            change_01: "approve",
            change_02: "deny",
            change_03: "approve",
          },
        };
      },
    });
    const payload = await runScript(client, THREE);
    expect(asked).toHaveLength(1);
    const [request] = asked;
    expect(request.message.split("\n")).toHaveLength(2);
    expect(request.requestedSchema.required).toEqual([
      "change_01",
      "change_02",
      "change_03",
    ]);
    expect(request.requestedSchema.properties.change_01).toMatchObject({
      title: "Row a · Owner",
      description: "Now: nobody After: Grace",
      enum: ["approve", "deny"],
    });
    expect(payload.ok).toBe(true);
    expect(payload.result).toEqual(["ok", "approval_denied", "ok"]);
    expect([...owners]).toEqual([
      ["a", "Grace"],
      ["c", "Grace"],
    ]);
    expect(payload.changes).toMatchObject({
      committed: [0, 2],
      notApplied: [1],
    });
    const status = (await client.callTool({
      name: "get-script-run",
      arguments: { runId: payload.runId },
    })) as TextResult;
    const record = JSON.parse(status.content[0]?.text ?? "");
    expect(
      record.approvals.map(
        (item: { seq: number; state: string; change: string }) => [
          item.seq,
          item.state,
          item.change,
        ],
      ),
    ).toEqual([
      [0, "committed", "committed"],
      [1, "denied", "not-applied"],
      [2, "committed", "committed"],
    ]);
  });

  it("runs nothing when the person declines, as a client in YOLO mode does", async () => {
    const client = await clientFor({ answer: () => ({ action: "decline" }) });
    const payload = await runScript(client, THREE);
    expect(payload.result).toEqual([
      "approval_cancelled",
      "approval_cancelled",
      "approval_cancelled",
    ]);
    expect(owners.size).toBe(0);
  });

  it("asks nothing and runs nothing on a client that cannot show a form", async () => {
    const client = await clientFor();
    const payload = await runScript(client, THREE);
    expect(payload.ok).toBe(false);
    expect(payload.error.code).toBe("approval_not_asked");
    expect(owners.size).toBe(0);
  });

  it("runs none of the waiting changes when script writes go off or the org leaves the list while it waits", async () => {
    for (const [name, value] of [
      ["AGENT_NATIVE_MCP_SCRIPT_WRITES", "false"],
      ["AGENT_NATIVE_MCP_SCRIPT_ORGS", "org_2"],
    ] as const) {
      const client = await clientFor({
        answer: () => {
          vi.stubEnv(name, value);
          return {
            action: "accept",
            content: {
              change_01: "approve",
              change_02: "approve",
              change_03: "approve",
            },
          };
        },
      });
      const payload = await runScript(client, THREE);
      expect(payload.error.code).toBe("approval_revoked");
      expect(owners.size).toBe(0);
      vi.stubEnv("AGENT_NATIVE_MCP_SCRIPT_WRITES", "true");
      vi.stubEnv("AGENT_NATIVE_MCP_SCRIPT_ORGS", "org_1");
    }
  });

  it("names the reads in the prompt and lists every one in run status", async () => {
    const asked: FormRequest[] = [];
    const client = await clientFor({
      answer: (request) => {
        asked.push(request);
        return { action: "accept", content: { change_01: "approve" } };
      },
    });
    const payload = await runScript(
      client,
      `const rows = [await api.getRow({ key: "a" }), await api.getRow({ key: "b" })];
       return await Promise.all([api.setOwner({ key: rows[0].key, owner: "Grace" })]);`,
    );
    expect(payload.ok).toBe(true);
    expect(asked[0]?.message.split("\n")[1]).toMatch(
      /^Read (at )?[\d:-]+ UTC: get-row \(2\)\.$/,
    );
    const status = (await client.callTool({
      name: "get-script-run",
      arguments: { runId: payload.runId },
    })) as TextResult;
    const record = JSON.parse(status.content[0]?.text ?? "");
    expect(record.approvalReads).toEqual([
      {
        round: 1,
        reads: [
          expect.objectContaining({
            action: "get-row",
            count: 2,
            notRechecked: 0,
          }),
        ],
      },
    ]);
  });

  it("sends progress while a resumed run rechecks what it read", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    onRecheck = () => vi.advanceTimersByTime(MCP_PROGRESS_HEARTBEAT_MS);
    try {
      const client = await clientFor({
        answer: () => ({ action: "accept", content: { change_01: "approve" } }),
      });
      const events: string[] = [];
      await client
        .callTool(
          {
            name: "run-script",
            arguments: {
              code: `const row = await api.getRow({ key: "a" });
                return await api.setOwner({ key: row.key, owner: "Grace" });`,
            },
          },
          { onprogress: ({ message }) => events.push(`progress:${message}`) },
        )
        .then(() => events.push("result"));
      expect(events).toEqual(["progress:still running", "result"]);
      expect(owners.get("a")).toBe("Grace");
    } finally {
      onRecheck = undefined;
      vi.useRealTimers();
    }
  });

  it("closes an answer that reaches a rebuilt server after script writes go off or the org leaves the list, listing the earlier write", async () => {
    for (const [name, value] of [
      ["AGENT_NATIVE_MCP_SCRIPT_WRITES", "false"],
      ["AGENT_NATIVE_MCP_SCRIPT_ORGS", "org_2"],
    ] as const) {
      notes.clear();
      const code = `await api.saveNote({ key: "before" });
        return await Promise.all(["a", "b"].map((key) => api.setOwner({ key, owner: "Grace" })));`;
      const client = await clientPerRequest();
      const first = (await client.callTool(
        { name: "run-script", arguments: { code } },
        { allowInputRequired: true } as never,
      )) as unknown as { resultType: string; requestState: string };
      expect(first.resultType).toBe("input_required");
      expect([...notes]).toEqual(["before"]);
      vi.stubEnv(name, value);
      const answer = {
        name: "run-script",
        arguments: { code },
        requestState: first.requestState,
        inputResponses: {
          script_approval: {
            action: "accept",
            content: { change_01: "approve", change_02: "approve" },
          },
        },
      };
      const result = (await client.callTool(answer as never)) as TextResult;
      const payload = JSON.parse(result.content.map((c) => c.text).join(""));
      expect(payload.error.code).toBe("approval_revoked");
      expect(owners.size).toBe(0);
      expect(payload.calls[0]).toMatchObject({
        function: "saveNote",
        change: "committed",
      });
      expect(payload.changes).toMatchObject({
        committed: [0],
        notApplied: [1, 2],
        waiting: [],
      });
      const { rows } = await pglite.query(
        "SELECT b.state AS batch, i.state AS item FROM mcp_script_approval_batches b JOIN mcp_script_approval_items i ON i.batch_id = b.batch_id WHERE b.run_id = $1",
        [payload.runId],
      );
      expect(rows).toEqual([
        { batch: "cancelled", item: "cancelled" },
        { batch: "cancelled", item: "cancelled" },
      ]);
      vi.stubEnv("AGENT_NATIVE_MCP_SCRIPT_WRITES", "true");
      vi.stubEnv("AGENT_NATIVE_MCP_SCRIPT_ORGS", "org_1");
      const again = (await client.callTool(answer as never)) as TextResult;
      expect(
        JSON.parse(again.content.map((c) => c.text).join("")).error.code,
      ).toBe("approval_invalid");
      expect(owners.size).toBe(0);
      expect([...notes]).toEqual(["before"]);
    }
  });

  it("offers nothing that asks for approval to a connection without script writes", async () => {
    vi.stubEnv("AGENT_NATIVE_MCP_SCRIPT_WRITES", "false");
    const client = await clientFor({
      answer: () => ({ action: "accept", content: {} }),
    });
    const tools = await client.listTools();
    const run = tools.tools.find((tool) => tool.name === "run-script");
    expect(run?.description).not.toContain("setOwner");
    const payload = await runScript(client, THREE);
    expect(payload.result).toEqual(["mutating", "mutating", "mutating"]);
    expect(owners.size).toBe(0);
  });
});
