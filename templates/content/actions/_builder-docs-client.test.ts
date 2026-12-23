import { appStateSessionIdForUser } from "@agent-native/core/application-state";
import { resolveBuilderCredential } from "@agent-native/core/server";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { documents } from "../server/db/schema.js";
import { documentRevisionToken } from "../server/lib/document-revision.js";
import { BUILDER_CMS_SAFE_WRITE_MODEL } from "../shared/api.js";
import {
  BUILDER_DOCS_MDX_SOURCE_MODE,
  builderSourceKindForModel,
  builderSourceRootPath,
} from "../shared/builder-docs-blocks.js";
import {
  builderEntryToMdxBundle,
  builderMdxToBuilderBlocks,
  stableHash,
  type BuilderContentEntry,
} from "../shared/builder-mdx.js";
import {
  DOCUMENT_FLUSH_PROTOCOL,
  flushAckKey,
  isDocumentFlushRequest,
  type DocumentFlushAck,
  type DocumentFlushRequest,
} from "../shared/document-flush-protocol.js";

const requestContextMock = vi.hoisted(() => ({
  orgId: null as string | null,
  userEmail: "owner@example.com",
}));

const resolveBuilderCredentialMock = vi.hoisted(() =>
  vi.fn(async (_key: string) => null as string | null),
);

const collabStateMock = vi.hoisted(() => ({
  hasCollabState: vi.fn(async () => false),
  loadAwarenessRowsStrict: vi.fn(
    async () =>
      [] as Array<{
        clientId: number;
        actorEmail: string;
        state: string;
        lastSeen: number;
      }>,
  ),
}));

const appStateMock = vi.hoisted(() => ({
  appStateCompareAndSet: vi.fn(
    async (_email: string, _key: string, _expected: unknown, _next: unknown) =>
      true,
  ),
  appStateDelete: vi.fn(async () => {}),
  appStateGet: vi.fn(async (_email: string, _key: string) => null as unknown),
  appStateGetManyEntries: vi.fn(
    async (_email: string, _keys: string[]) =>
      [] as Array<{ key: string; value: unknown }>,
  ),
  appStatePut: vi.fn(async () => {}),
  writeAppState: vi.fn(async () => {}),
}));

const builderWriteMock = vi.hoisted(() => ({
  executeBuilderCmsWrite: vi.fn(async () => ({
    ok: true,
    status: 200,
    entryId: "builder-entry-db",
    responseBody: { id: "builder-entry-db" },
  })),
}));

const liveCopyPages = vi.hoisted(() => new Set<string>());

let documentResource: Record<string, unknown> | null = null;
let sidecarRows: Array<{
  path: string;
  content: string;
  contentHash: string;
}> = [];

const fakeDb = {
  select: () => ({
    from: (table: unknown) => ({
      where: () =>
        Object.assign(
          // The body-write lock reads the page's body once it has locked it.
          Promise.resolve(
            table === documents
              ? documentResource
                ? [documentResource]
                : []
              : sidecarRows,
          ),
          {
            limit: async () => (documentResource ? [documentResource] : []),
            // The body-write lock and the agent-level check order their
            // reads, and both read the page.
            orderBy: () => ({
              for: async () => (documentResource ? [documentResource] : []),
              limit: async () => (documentResource ? [documentResource] : []),
            }),
          },
        ),
    }),
  }),
  update: () => ({
    set: (values: Record<string, unknown>) => ({
      where: async () => {
        documentResource = { ...(documentResource ?? {}), ...values };
      },
    }),
  }),
  delete: () => ({
    where: async () => {
      sidecarRows = [];
    },
  }),
  insert: () => ({
    values: async (
      values: Record<string, unknown> | Array<Record<string, unknown>>,
    ) => {
      const rows = Array.isArray(values) ? values : [values];
      if (
        rows.every(
          (row) => typeof row.path === "string" && "contentHash" in row,
        )
      ) {
        sidecarRows = rows.map((row) => ({
          path: String(row.path),
          content: typeof row.content === "string" ? row.content : "",
          contentHash:
            typeof row.contentHash === "string" ? row.contentHash : "",
        }));
      } else {
        documentResource = { ...rows[0] };
      }
    },
  }),
  transaction: async (run: (tx: unknown) => Promise<unknown>) => run(fakeDb),
};

vi.mock("../server/db/index.js", async () => {
  const schema = await vi.importActual<typeof import("../server/db/schema.js")>(
    "../server/db/schema.js",
  );
  return {
    getDb: () => fakeDb,
    schema,
  };
});

vi.mock("@agent-native/core/sharing", () => ({
  accessFilter: vi.fn(() => undefined),
  ROLE_RANK: {
    viewer: 0,
    editor: 1,
    admin: 2,
    owner: 3,
  },
  resolveAccess: vi.fn(async () =>
    documentResource ? { role: "owner", resource: documentResource } : null,
  ),
}));

vi.mock("@agent-native/core/server", () => ({
  resolveBuilderCredential: resolveBuilderCredentialMock,
}));

vi.mock("@agent-native/core/tracking", () => ({
  track: vi.fn(),
}));

vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestOrgId: vi.fn(() => requestContextMock.orgId),
  getRequestUserEmail: vi.fn(() => requestContextMock.userEmail),
}));

vi.mock("@agent-native/core/collab", () => ({
  AGENT_CLIENT_ID: 0xffffffff,
  hasCollabState: collabStateMock.hasCollabState,
  loadAwarenessRowsStrict: collabStateMock.loadAwarenessRowsStrict,
}));

vi.mock("@agent-native/core/application-state", async (original) => ({
  appStateSessionIdForUser: (
    await original<typeof import("@agent-native/core/application-state")>()
  ).appStateSessionIdForUser,
  appStateCompareAndSet: appStateMock.appStateCompareAndSet,
  appStateDelete: appStateMock.appStateDelete,
  appStateGet: appStateMock.appStateGet,
  appStateGetManyEntries: appStateMock.appStateGetManyEntries,
  appStatePut: appStateMock.appStatePut,
  writeAppState: appStateMock.writeAppState,
}));

vi.mock("./_builder-cms-write-client.js", () => ({
  executeBuilderCmsWrite: builderWriteMock.executeBuilderCmsWrite,
}));

vi.mock("./_content-spaces.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./_content-spaces.js")>();
  return {
    ...actual,
    provisionContentSpaces: async (_db: unknown, email: string) => ({
      spaceIds: [actual.personalContentSpaceId(email)],
    }),
  };
});

vi.mock("./_content-files.js", () => ({
  ensureDocumentFilesMembership: async () => {},
}));

vi.mock("../server/lib/live-body-writer.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/lib/live-body-writer.js")
  >()),
  isLiveBodyWriterPage: async (documentId: string) =>
    liveCopyPages.has(documentId),
  liveBodyWriterGatesForRows: async (rows: Array<{ id: string }>) =>
    rows.map((row) =>
      liveCopyPages.has(row.id)
        ? { writePath: "live_copy" }
        : { writePath: "legacy", reason: "not_switched" },
    ),
}));

let resolveBuilderDocsSource: typeof import("./_builder-docs-client.js").resolveBuilderDocsSource;
let pullBuilderDocIntoContent: typeof import("./_builder-docs-client.js").pullBuilderDocIntoContent;
let readFullBuilderDocsEntry: typeof import("./_builder-docs-client.js").readFullBuilderDocsEntry;
let checkBuilderDocsSource: typeof import("./_builder-docs-client.js").checkBuilderDocsSource;
let listBuilderDocsEntries: typeof import("./_builder-docs-client.js").listBuilderDocsEntries;
let pushBuilderDocsSource: typeof import("./_builder-docs-client.js").pushBuilderDocsSource;

const entry: BuilderContentEntry = {
  id: "builder-entry-db",
  model: "docs-content",
  name: "DB Builder Doc",
  lastUpdated: "1700000000002",
  data: {
    urlPath: "/c/docs/db-builder-doc",
    pageTitle: "DB Builder Doc",
    blocks: [
      {
        "@type": "@builder.io/sdk:Element",
        "@version": 2,
        id: "text-db",
        component: {
          name: "Text",
          options: { text: "<p>DB backed text.</p>" },
        },
        responsiveStyles: {
          large: {
            marginTop: "12px",
            position: "relative",
          },
        },
      },
    ],
  },
};

beforeAll(async () => {
  const client = await import("./_builder-docs-client.js");
  resolveBuilderDocsSource = client.resolveBuilderDocsSource;
  pullBuilderDocIntoContent = client.pullBuilderDocIntoContent;
  readFullBuilderDocsEntry = client.readFullBuilderDocsEntry;
  checkBuilderDocsSource = client.checkBuilderDocsSource;
  listBuilderDocsEntries = client.listBuilderDocsEntries;
  pushBuilderDocsSource = client.pushBuilderDocsSource;
});

beforeEach(() => {
  documentResource = null;
  sidecarRows = [];
  liveCopyPages.clear();
  requestContextMock.orgId = null;
  requestContextMock.userEmail = "owner@example.com";
  vi.clearAllMocks();
  resolveBuilderCredentialMock.mockResolvedValue(null);
  collabStateMock.hasCollabState.mockResolvedValue(false);
  collabStateMock.loadAwarenessRowsStrict.mockResolvedValue([]);
  appStateMock.appStateGet.mockResolvedValue(null);
  appStateMock.appStateGetManyEntries.mockResolvedValue([]);
  appStateMock.appStateCompareAndSet.mockResolvedValue(true);
  builderWriteMock.executeBuilderCmsWrite.mockResolvedValue({
    ok: true,
    status: 200,
    entryId: "builder-entry-db",
    responseBody: { id: "builder-entry-db" },
  });
});

function mcpResponse(
  body: Record<string, unknown>,
  sessionId?: string,
): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: sessionId ? { "mcp-session-id": sessionId } : undefined,
  });
}

function mcpFetchForEntry(entry: BuilderContentEntry) {
  return mcpFetchForEntries([entry]);
}

function mcpFetchForEntries(entries: BuilderContentEntry[]) {
  let readIndex = 0;
  return vi.fn(async (_input: URL | RequestInfo, init?: RequestInit) => {
    const body =
      typeof init?.body === "string"
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : {};
    if (body.method === "server/discover") {
      return mcpResponse({
        jsonrpc: "2.0",
        id: body.id,
        result: { supportedVersions: ["2026-07-28"] },
      });
    }
    if (body.method === "initialize") {
      return mcpResponse({ jsonrpc: "2.0", id: body.id, result: {} }, "s-1");
    }
    if (body.method === "notifications/initialized") {
      return mcpResponse({ jsonrpc: "2.0", result: {} });
    }
    const entry = entries[Math.min(readIndex, entries.length - 1)];
    readIndex += 1;
    return mcpResponse({
      jsonrpc: "2.0",
      id: body.id,
      result: {
        content: [
          {
            type: "text",
            text: JSON.stringify({ content: [entry] }),
          },
        ],
      },
    });
  });
}

async function seedPushableBuilderDocument() {
  resolveBuilderCredentialMock.mockImplementation(async (key: string) =>
    key === "BUILDER_PRIVATE_KEY" ? "private-key" : null,
  );
  const safeEntry = {
    ...entry,
    model: BUILDER_CMS_SAFE_WRITE_MODEL,
    data: {
      ...entry.data,
      handle: "db-builder-doc",
    },
  };
  const bundle = await builderEntryToMdxBundle(safeEntry);
  const sidecars = Object.fromEntries(
    Object.entries(bundle.files).filter(
      ([path]) => path.includes("/.raw/") && path.endsWith(".json"),
    ),
  );
  documentResource = {
    id: bundle.mdx.documentId,
    ownerEmail: "owner@example.com",
    orgId: null,
    title: bundle.mdx.title,
    content: bundle.mdx.body.replace("DB backed text.", "Local pushed text."),
    bodyRevision: 4,
    sourceMode: BUILDER_DOCS_MDX_SOURCE_MODE,
    sourceKind: builderSourceKindForModel(safeEntry.model),
    sourcePath: bundle.mdx.path,
    sourceRootPath: builderSourceRootPath({
      entryId: safeEntry.id,
      sourceHash: bundle.mdx.metadata.sourceHash,
      blocksHash: bundle.mdx.metadata.blocksHash,
    }),
    sourceUpdatedAt: bundle.mdx.metadata.lastUpdated,
  };
  sidecarRows = Object.entries(sidecars).map(([path, content]) => ({
    path,
    content,
    contentHash: stableHash(content),
  }));
  return { safeEntry, bundle };
}

describe("Builder docs list and conflict safety", () => {
  it("lists published entries through the public Content API only", async () => {
    resolveBuilderCredentialMock.mockImplementation(async (key: string) =>
      key === "BUILDER_PUBLIC_KEY"
        ? "public-key"
        : key === "BUILDER_PRIVATE_KEY"
          ? "private-key"
          : null,
    );
    const fetchImpl = vi.fn(async (input: URL, init?: RequestInit) => {
      expect(input.href).toContain("/api/v3/content/docs-content");
      expect(input.searchParams.get("apiKey")).toBe("public-key");
      expect(input.searchParams.get("includeUnpublished")).toBeNull();
      expect(input.searchParams.get("limit")).toBe("25");
      expect(init?.headers).toMatchObject({
        accept: "application/json",
      });
      expect(init?.headers).not.toHaveProperty("authorization");
      return new Response(
        JSON.stringify({
          results: [
            {
              id: "published-doc",
              name: "Published Doc",
              lastUpdated: "2026-06-28T12:00:00.000Z",
              data: {
                title: "Published Doc",
                urlPath: "/c/docs/published-doc",
              },
            },
          ],
        }),
        { status: 200 },
      );
    });

    const result = await listBuilderDocsEntries({
      model: "docs-content",
      limit: 25,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(result).toMatchObject({
      state: "live",
      entries: [
        {
          id: "published-doc",
          model: "docs-content",
          title: "Published Doc",
          urlPath: "/c/docs/published-doc",
        },
      ],
    });
    expect(resolveBuilderCredential).toHaveBeenCalledWith("BUILDER_PUBLIC_KEY");
    expect(resolveBuilderCredential).not.toHaveBeenCalledWith(
      "BUILDER_PRIVATE_KEY",
    );
    expect(resolveBuilderCredential).not.toHaveBeenCalledWith(
      "BUILDER_CMS_PRIVATE_KEY",
    );
  });

  it("blocks push/check when remote Builder blocks changed since pull", async () => {
    resolveBuilderCredentialMock.mockImplementation(async (key: string) =>
      key === "BUILDER_PRIVATE_KEY" ? "private-key" : null,
    );
    const bundle = await builderEntryToMdxBundle(entry);
    const remoteEntry = JSON.parse(
      JSON.stringify(entry),
    ) as BuilderContentEntry;
    const [firstBlock] = (remoteEntry.data?.blocks ?? []) as Array<
      Record<string, unknown>
    >;
    firstBlock.component = {
      name: "Text",
      options: { text: "<p>Remote changed text.</p>" },
    };

    const result = await checkBuilderDocsSource({
      files: bundle.files,
      fetchImpl: mcpFetchForEntry(remoteEntry) as typeof fetch,
    });

    expect(result.ok).toBe(false);
    expect(result.blockers).toContain(
      "Remote Builder blocks changed since pull.",
    );
    expect(result.remoteBlocksHash).not.toBe(bundle.mdx.metadata.blocksHash);
  });
});

describe("Builder docs DB-backed source", () => {
  it("reconstructs MDX metadata and raw sidecars from a pulled document", async () => {
    const bundle = await builderEntryToMdxBundle(entry);
    const sidecars = Object.fromEntries(
      Object.entries(bundle.files).filter(
        ([path]) => path.includes("/.raw/") && path.endsWith(".json"),
      ),
    );
    documentResource = {
      id: bundle.mdx.documentId,
      title: bundle.mdx.title,
      content: bundle.mdx.body,
      sourceMode: BUILDER_DOCS_MDX_SOURCE_MODE,
      sourceKind: builderSourceKindForModel(entry.model),
      sourcePath: bundle.mdx.path,
      sourceRootPath: builderSourceRootPath({
        entryId: entry.id,
        sourceHash: bundle.mdx.metadata.sourceHash,
        blocksHash: bundle.mdx.metadata.blocksHash,
      }),
      sourceUpdatedAt: bundle.mdx.metadata.lastUpdated,
    };
    sidecarRows = Object.entries(sidecars).map(([path, content]) => ({
      path,
      content,
      contentHash: stableHash(content),
    }));

    const resolved = await resolveBuilderDocsSource({
      documentId: bundle.mdx.documentId,
    });
    const local = await builderMdxToBuilderBlocks({
      path: resolved.mdx.path,
      source: resolved.mdx.source,
      sidecars: resolved.sidecars,
    });

    expect(resolved.mdx.metadata.sourceHash).toBe(
      bundle.mdx.metadata.sourceHash,
    );
    expect(resolved.mdx.metadata.blocksHash).toBe(
      bundle.mdx.metadata.blocksHash,
    );
    expect(resolved.sidecars).toEqual(sidecars);
    expect(local.blocks).toEqual(entry.data?.blocks);
  });

  it("flushes a live editor before reconstructing DB-backed MDX", async () => {
    const bundle = await builderEntryToMdxBundle(entry);
    documentResource = {
      id: bundle.mdx.documentId,
      ownerEmail: "owner@example.com",
      orgId: null,
      title: bundle.mdx.title,
      content: bundle.mdx.body,
      bodyRevision: 1,
      updatedAt: "2026-10-22T00:00:00.000Z",
      sourceMode: BUILDER_DOCS_MDX_SOURCE_MODE,
      sourceKind: builderSourceKindForModel(entry.model),
      sourcePath: bundle.mdx.path,
      sourceRootPath: builderSourceRootPath({
        entryId: entry.id,
        sourceHash: bundle.mdx.metadata.sourceHash,
        blocksHash: bundle.mdx.metadata.blocksHash,
      }),
      sourceUpdatedAt: bundle.mdx.metadata.lastUpdated,
    };
    collabStateMock.hasCollabState.mockResolvedValue(true);
    collabStateMock.loadAwarenessRowsStrict.mockResolvedValue([
      {
        clientId: 123,
        actorEmail: "owner@example.com",
        state: JSON.stringify({
          canFlushDocument: true,
          documentFlushProtocol: DOCUMENT_FLUSH_PROTOCOL,
          editorSessionId: "builder-editor-session",
          activeOrgId: null,
          visible: true,
          user: { email: "owner@example.com" },
        }),
        lastSeen: Date.now(),
      },
    ]);
    const stored = new Map<string, unknown>();
    const requests: DocumentFlushRequest[] = [];
    const verification = Promise.withResolvers<DocumentFlushRequest>();
    const savedBody = bundle.mdx.body.replace(
      "DB backed text.",
      "Fresh local text.",
    );
    expect(savedBody).not.toBe(bundle.mdx.body);
    appStateMock.appStateGet.mockImplementation(
      async (_email, key) => stored.get(key) ?? null,
    );
    appStateMock.appStateGetManyEntries.mockImplementation(
      async (_email, keys) =>
        keys.map((key) => ({ key, value: stored.get(key) ?? null })),
    );
    appStateMock.appStateCompareAndSet.mockImplementation(
      async (_email, key, expected, next) => {
        if ((stored.get(key) ?? null) !== expected) return false;
        if (next === null) stored.delete(key);
        else stored.set(key, next);
        if (isDocumentFlushRequest(next)) {
          requests.push(next);
          if (next.phase === "prepare") {
            documentResource = {
              ...documentResource,
              content: savedBody,
              bodyRevision: 2,
            };
            const ack: DocumentFlushAck = {
              protocol: DOCUMENT_FLUSH_PROTOCOL,
              id: next.id,
              requestId: next.requestId,
              phase: next.phase,
              phaseToken: next.phaseToken,
              clientId: 123,
              editorSessionId: "builder-editor-session",
              status: "prepared",
              stabilityToken: "saved-builder-draft",
              claim: {
                kind: "document",
                save: {
                  revision: documentRevisionToken(2, savedBody),
                  title: bundle.mdx.title,
                  titleUpdatedAt: "2026-10-22T00:00:00.000Z",
                },
              },
            };
            stored.set(flushAckKey(next, 123), ack);
          } else verification.resolve(next);
        }
        return true;
      },
    );

    let settled = false;
    const reading = resolveBuilderDocsSource({
      documentId: bundle.mdx.documentId,
    }).then((result) => {
      settled = true;
      return result;
    });
    const verify = await Promise.race([
      verification.promise,
      reading.then(() => {
        throw new Error(
          "MDX reconstruction completed before editor verification.",
        );
      }),
    ]);
    expect(settled).toBe(false);
    expect(requests.map((request) => request.phase)).toEqual([
      "prepare",
      "verify",
    ]);
    expect(verify.phaseToken).not.toBe(verify.prepareToken);
    expect(verify.prepareToken).toBe(requests[0]!.phaseToken);
    expect(verify.targets).toEqual([
      { clientId: 123, editorSessionId: "builder-editor-session" },
    ]);
    stored.set(flushAckKey(verify, 123), {
      protocol: DOCUMENT_FLUSH_PROTOCOL,
      id: verify.id,
      requestId: verify.requestId,
      phase: verify.phase,
      phaseToken: verify.phaseToken,
      clientId: 123,
      editorSessionId: "builder-editor-session",
      status: "verified",
      stabilityToken: "saved-builder-draft",
    } satisfies DocumentFlushAck);
    const resolved = await reading;
    expect(resolved.mdx.body).toBe(savedBody);
    expect(resolved.mdx.source).toContain(savedBody);
    expect(stored.size).toBe(0);

    expect(appStateMock.appStateCompareAndSet).toHaveBeenCalledWith(
      appStateSessionIdForUser("owner@example.com", null),
      `flush-request-${bundle.mdx.documentId}`,
      null,
      expect.objectContaining({ id: bundle.mdx.documentId }),
      { requestSource: "agent" },
    );
  });

  it("fails legacy DB documents that have no durable blocksHash", async () => {
    const bundle = await builderEntryToMdxBundle(entry);
    documentResource = {
      id: bundle.mdx.documentId,
      title: bundle.mdx.title,
      content: bundle.mdx.body,
      sourceMode: BUILDER_DOCS_MDX_SOURCE_MODE,
      sourceKind: builderSourceKindForModel(entry.model),
      sourcePath: bundle.mdx.path,
      sourceRootPath: `${entry.id}#${bundle.mdx.metadata.sourceHash}`,
      sourceUpdatedAt: bundle.mdx.metadata.lastUpdated,
    };

    await expect(
      resolveBuilderDocsSource({ documentId: bundle.mdx.documentId }),
    ).rejects.toThrow("missing Builder blocksHash metadata");
  });

  it("refreshes DB metadata and sidecars after a successful document push", async () => {
    const { safeEntry, bundle } = await seedPushableBuilderDocument();

    const pushedEntry = JSON.parse(
      JSON.stringify(safeEntry),
    ) as BuilderContentEntry;
    pushedEntry.lastUpdated = "1700000000003";
    const [firstBlock] = pushedEntry.data.blocks as Array<
      Record<string, unknown>
    >;
    firstBlock.component = {
      name: "Text",
      options: { text: "<p>Local pushed text.</p>" },
    };

    const result = await pushBuilderDocsSource({
      documentId: bundle.mdx.documentId,
      dryRun: false,
      fetchImpl: mcpFetchForEntries([safeEntry, pushedEntry]) as typeof fetch,
    });

    expect(result.executed).toBe(true);
    expect(builderWriteMock.executeBuilderCmsWrite).toHaveBeenCalledWith(
      expect.objectContaining({
        legacyOnly: true,
        request: expect.objectContaining({
          method: "PATCH",
          body: {
            data: {
              blocksString: expect.stringContaining("Local pushed text."),
            },
          },
        }),
      }),
    );
    expect(documentResource).toMatchObject({
      content: expect.stringContaining("Local pushed text."),
      sourceUpdatedAt: "1700000000003",
      sourceRootPath: builderSourceRootPath({
        entryId: safeEntry.id,
        sourceHash: result.refreshedDocument?.metadata.sourceHash ?? "",
        blocksHash: result.refreshedDocument?.metadata.blocksHash ?? "",
      }),
    });
    expect(result.refreshedDocument?.metadata.lastUpdated).toBe(
      "1700000000003",
    );
    expect(result).not.toHaveProperty("refreshRefused");
    expect(sidecarRows.length).toBeGreaterThan(0);
    expect(appStateMock.writeAppState).toHaveBeenCalledWith(
      "refresh-signal",
      expect.objectContaining({ ts: expect.any(Number) }),
    );
  });

  it("requires a private Builder credential for full docs reads", async () => {
    await expect(
      readFullBuilderDocsEntry({
        model: "docs-content",
        entryId: "builder-entry-db",
      }),
    ).rejects.toThrow("requires a Builder private credential");
    expect(resolveBuilderCredential).toHaveBeenCalledWith(
      "BUILDER_PRIVATE_KEY",
    );
  });

  it("falls back to the 2024 MCP protocol when 2025 initialize is rejected", async () => {
    resolveBuilderCredentialMock.mockImplementation(async (key: string) =>
      key === "BUILDER_PRIVATE_KEY" ? "private-key" : null,
    );
    const initializeVersions: string[] = [];
    const fetchImpl = vi.fn(
      async (_input: URL | RequestInfo, init?: RequestInit) => {
        const body = JSON.parse(
          typeof init?.body === "string"
            ? init.body
            : (JSON.stringify(init?.body) ?? ""),
        ) as {
          method: string;
          params?: {
            protocolVersion?: string;
            _meta?: Record<string, unknown>;
          };
          id?: string;
        };
        const headers = init?.headers as Record<string, string>;
        if (body.method === "server/discover") {
          expect(headers).not.toHaveProperty("mcp-method");
          expect(headers).not.toHaveProperty("mcp-protocol-version");
          expect(body.params?._meta).toBeUndefined();
          return new Response("method not allowed", { status: 405 });
        }
        if (body.method === "initialize") {
          const protocolVersion = String(body.params?.protocolVersion);
          initializeVersions.push(protocolVersion);
          if (protocolVersion === "2025-11-25") {
            return mcpResponse({
              jsonrpc: "2.0",
              id: body.id,
              error: { code: -32602, message: "Unsupported protocol version" },
            });
          }
          return mcpResponse(
            { jsonrpc: "2.0", id: body.id, result: {} },
            "legacy-session",
          );
        }
        if (body.method === "notifications/initialized") {
          expect(headers["mcp-session-id"]).toBe("legacy-session");
          return mcpResponse({ jsonrpc: "2.0", result: {} });
        }
        expect(headers["mcp-session-id"]).toBe("legacy-session");
        expect(headers).not.toHaveProperty("mcp-protocol-version");
        return mcpResponse({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify({ content: [entry] }),
              },
            ],
          },
        });
      },
    );

    await expect(
      readFullBuilderDocsEntry({
        model: "docs-content",
        entryId: entry.id,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).resolves.toMatchObject({ id: entry.id });
    expect(initializeVersions).toEqual(["2025-11-25", "2024-11-05"]);
  });

  it("scopes pulled document ids to the caller owner and org", async () => {
    resolveBuilderCredentialMock.mockImplementation(async (key: string) =>
      key === "BUILDER_PRIVATE_KEY" ? "private-key" : null,
    );
    const first = await pullBuilderDocIntoContent({
      model: "docs-content",
      entryId: "builder-entry-db",
      dryRun: true,
      fetchImpl: mcpFetchForEntry(entry) as typeof fetch,
    });

    requestContextMock.userEmail = "other@example.com";
    requestContextMock.orgId = "org-2";
    const second = await pullBuilderDocIntoContent({
      model: "docs-content",
      entryId: "builder-entry-db",
      dryRun: true,
      fetchImpl: mcpFetchForEntry(entry) as typeof fetch,
    });

    expect(first.documentId).not.toBe(second.documentId);
    expect(first.bundle.mdx.documentId).toBe(first.documentId);
    expect(second.bundle.mdx.documentId).toBe(second.documentId);
  });
});

describe("Builder docs on a page locked against agents", () => {
  const agent = { caller: "mcp" as const, userEmail: "owner@example.com" };
  const person = {
    caller: "frontend" as const,
    userEmail: "owner@example.com",
  };
  const locked = { errorCode: "AGENT_TEXT_LOCKED", statusCode: 403 };
  const changedEntry = (from: BuilderContentEntry) => ({
    ...from,
    data: {
      ...from.data,
      blocks: [
        {
          "@type": "@builder.io/sdk:Element",
          "@version": 2,
          id: "text-db",
          component: {
            name: "Text",
            options: { text: "<p>Builder's later text.</p>" },
          },
        },
      ],
    },
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refuses an agent's pull and leaves the page as it was, and a person's lands", async () => {
    resolveBuilderCredentialMock.mockImplementation(async (key: string) =>
      key === "BUILDER_PRIVATE_KEY" ? "private-key" : null,
    );
    const pullAction = (await import("./pull-builder-doc.js")).default;
    const args = { model: "docs-content", entryId: entry.id };
    vi.stubGlobal("fetch", mcpFetchForEntry(entry));
    await pullAction.run(args, person);
    documentResource = { ...documentResource, agentTextLocked: 1 };
    const page = { ...documentResource };

    vi.stubGlobal("fetch", mcpFetchForEntry(changedEntry(entry)));
    await expect(pullAction.run(args, agent)).rejects.toMatchObject(locked);
    expect(documentResource).toEqual(page);

    await pullAction.run(args, person);
    expect(documentResource.content).toContain("Builder's later text.");
  });

  it("still previews a pull for an agent", async () => {
    resolveBuilderCredentialMock.mockImplementation(async (key: string) =>
      key === "BUILDER_PRIVATE_KEY" ? "private-key" : null,
    );
    const { documentId } = await pullBuilderDocIntoContent({
      model: "docs-content",
      entryId: entry.id,
      fetchImpl: mcpFetchForEntry(entry) as typeof fetch,
    });
    documentResource = { ...documentResource, agentTextLocked: 1 };

    await expect(
      pullBuilderDocIntoContent({
        model: "docs-content",
        entryId: entry.id,
        dryRun: true,
        fetchImpl: mcpFetchForEntry(entry) as typeof fetch,
        ctx: agent,
      }),
    ).resolves.toMatchObject({ documentId, dryRun: true });
  });

  it("refuses an agent's push before it reaches Builder", async () => {
    const { safeEntry, bundle } = await seedPushableBuilderDocument();
    documentResource = { ...documentResource, agentTextLocked: 1 };
    const page = { ...documentResource };
    const pushAction = (await import("./push-builder-doc.js")).default;
    vi.stubGlobal("fetch", mcpFetchForEntry(safeEntry));

    await expect(
      pushAction.run(
        { documentId: bundle.mdx.documentId, dryRun: false },
        agent,
      ),
    ).rejects.toMatchObject(locked);
    expect(builderWriteMock.executeBuilderCmsWrite).not.toHaveBeenCalled();
    expect(documentResource).toEqual(page);
  });

  it("refuses an agent's own files for an entry a locked page follows", async () => {
    const { safeEntry, bundle } = await seedPushableBuilderDocument();
    documentResource = { ...documentResource, agentTextLocked: 1 };
    const pushAction = (await import("./push-builder-doc.js")).default;
    vi.stubGlobal("fetch", mcpFetchForEntry(safeEntry));

    await expect(
      pushAction.run({ files: bundle.files, dryRun: false }, agent),
    ).rejects.toMatchObject(locked);
    expect(builderWriteMock.executeBuilderCmsWrite).not.toHaveBeenCalled();
  });

  it("refuses an agent's own files for another entry when it names a locked page", async () => {
    const { safeEntry, bundle } = await seedPushableBuilderDocument();
    documentResource = { ...documentResource, agentTextLocked: 1 };
    const otherEntry = { ...safeEntry, id: "builder-entry-other" };
    const other = await builderEntryToMdxBundle(otherEntry);
    const pushAction = (await import("./push-builder-doc.js")).default;
    vi.stubGlobal("fetch", mcpFetchForEntry(otherEntry));

    await expect(
      pushAction.run(
        {
          documentId: bundle.mdx.documentId,
          files: other.files,
          dryRun: false,
        },
        agent,
      ),
    ).rejects.toMatchObject(locked);
    expect(builderWriteMock.executeBuilderCmsWrite).not.toHaveBeenCalled();
  });

  it("still previews a push for an agent", async () => {
    const { safeEntry, bundle } = await seedPushableBuilderDocument();
    documentResource = { ...documentResource, agentTextLocked: 1 };
    const pushAction = (await import("./push-builder-doc.js")).default;
    vi.stubGlobal("fetch", mcpFetchForEntry(safeEntry));

    await expect(
      pushAction.run(
        { documentId: bundle.mdx.documentId, dryRun: true },
        agent,
      ),
    ).resolves.toMatchObject({ dryRun: true, executed: false });
  });

  it("keeps the page's text when a lock arrives during an agent's push", async () => {
    const { safeEntry, bundle } = await seedPushableBuilderDocument();
    const sidecars = [...sidecarRows];
    const pushAction = (await import("./push-builder-doc.js")).default;
    const page = { ...documentResource, agentTextLocked: 1 };
    builderWriteMock.executeBuilderCmsWrite.mockImplementationOnce(async () => {
      documentResource = { ...documentResource, agentTextLocked: 1 };
      return {
        ok: true,
        status: 200,
        entryId: safeEntry.id,
        responseBody: { id: safeEntry.id },
      };
    });
    vi.stubGlobal(
      "fetch",
      mcpFetchForEntries([safeEntry, changedEntry(safeEntry)]),
    );

    const result = await pushAction.run(
      { documentId: bundle.mdx.documentId, dryRun: false },
      agent,
    );

    expect(result.executed).toBe(true);
    expect(result).toMatchObject({
      refreshedDocument: null,
      refreshRefused: {
        errorCode: "AGENT_TEXT_LOCKED",
        documentId: bundle.mdx.documentId,
        message: expect.stringContaining("locked the text"),
      },
    });
    expect(documentResource).toEqual(page);
    expect(sidecarRows).toEqual(sidecars);
  });

  it("refreshes the page after a person's push", async () => {
    const { safeEntry, bundle } = await seedPushableBuilderDocument();
    documentResource = { ...documentResource, agentTextLocked: 1 };
    const pushAction = (await import("./push-builder-doc.js")).default;
    vi.stubGlobal(
      "fetch",
      mcpFetchForEntries([safeEntry, changedEntry(safeEntry)]),
    );

    const result = await pushAction.run(
      { documentId: bundle.mdx.documentId, dryRun: false },
      person,
    );

    expect(result.refreshedDocument).toMatchObject({
      documentId: bundle.mdx.documentId,
    });
    expect(documentResource.content).toContain("Builder's later text.");
  });
});

describe("Builder docs on a page that takes body writes through its live copy", () => {
  it("refuses a pull into the existing page and leaves it as it was", async () => {
    resolveBuilderCredentialMock.mockImplementation(async (key: string) =>
      key === "BUILDER_PRIVATE_KEY" ? "private-key" : null,
    );
    const { documentId } = await pullBuilderDocIntoContent({
      model: "docs-content",
      entryId: entry.id,
      dryRun: true,
      fetchImpl: mcpFetchForEntry(entry) as typeof fetch,
    });
    documentResource = {
      id: documentId,
      ownerEmail: "owner@example.com",
      orgId: null,
      title: "Local title",
      content: "Local body",
      bodyRevision: 4,
    };
    const page = { ...documentResource };
    liveCopyPages.add(documentId);

    await expect(
      pullBuilderDocIntoContent({
        model: "docs-content",
        entryId: entry.id,
        fetchImpl: mcpFetchForEntry(entry) as typeof fetch,
      }),
    ).rejects.toMatchObject({
      errorCode: "LIVE_BODY_WRITER_UNSUPPORTED",
      statusCode: 409,
      details: { documentId, operation: "pull-builder-doc" },
    });

    expect(documentResource).toEqual(page);
    expect(sidecarRows).toEqual([]);
    expect(appStateMock.writeAppState).not.toHaveBeenCalled();
  });

  it("applies a pull that leaves the body as it is, so its title and source still land", async () => {
    resolveBuilderCredentialMock.mockImplementation(async (key: string) =>
      key === "BUILDER_PRIVATE_KEY" ? "private-key" : null,
    );
    const { documentId, bundle } = await pullBuilderDocIntoContent({
      model: "docs-content",
      entryId: entry.id,
      dryRun: true,
      fetchImpl: mcpFetchForEntry(entry) as typeof fetch,
    });
    documentResource = {
      id: documentId,
      ownerEmail: "owner@example.com",
      orgId: null,
      title: "Local title",
      content: bundle.mdx.body,
      bodyRevision: 4,
    };
    liveCopyPages.add(documentId);

    await pullBuilderDocIntoContent({
      model: "docs-content",
      entryId: entry.id,
      fetchImpl: mcpFetchForEntry(entry) as typeof fetch,
    });

    expect(documentResource).toMatchObject({
      title: bundle.mdx.title,
      content: bundle.mdx.body,
      sourceUpdatedAt: bundle.mdx.metadata.lastUpdated,
    });
    expect(sidecarRows.length).toBeGreaterThan(0);
  });

  it("reports a push that Builder took while the page took its live copy, and keeps the page and its sidecars", async () => {
    const { safeEntry, bundle } = await seedPushableBuilderDocument();
    const page = { ...documentResource };
    const sidecars = [...sidecarRows];
    const pushedEntry = JSON.parse(
      JSON.stringify(safeEntry),
    ) as BuilderContentEntry;
    pushedEntry.lastUpdated = "1700000000003";
    const [firstBlock] = pushedEntry.data.blocks as Array<
      Record<string, unknown>
    >;
    firstBlock.component = {
      name: "Text",
      options: { text: "<p>Builder's copy of the pushed text.</p>" },
    };
    builderWriteMock.executeBuilderCmsWrite.mockImplementationOnce(async () => {
      liveCopyPages.add(bundle.mdx.documentId);
      return {
        ok: true,
        status: 200,
        entryId: "builder-entry-db",
        responseBody: { id: "builder-entry-db" },
      };
    });

    const result = await pushBuilderDocsSource({
      documentId: bundle.mdx.documentId,
      dryRun: false,
      fetchImpl: mcpFetchForEntries([safeEntry, pushedEntry]) as typeof fetch,
    });

    expect(result.executed).toBe(true);
    expect(result.refreshedDocument).toBeNull();
    expect(result).toMatchObject({
      refreshRefused: {
        errorCode: "LIVE_BODY_WRITER_UNSUPPORTED",
        documentId: bundle.mdx.documentId,
      },
    });
    expect(documentResource).toEqual(page);
    expect(sidecarRows).toEqual(sidecars);
    expect(appStateMock.writeAppState).not.toHaveBeenCalled();
  });

  it("refuses a live push before it writes to Builder", async () => {
    const { safeEntry, bundle } = await seedPushableBuilderDocument();
    const page = { ...documentResource };
    const sidecars = [...sidecarRows];
    liveCopyPages.add(bundle.mdx.documentId);

    await expect(
      pushBuilderDocsSource({
        documentId: bundle.mdx.documentId,
        dryRun: false,
        fetchImpl: mcpFetchForEntry(safeEntry) as typeof fetch,
      }),
    ).rejects.toMatchObject({
      errorCode: "LIVE_BODY_WRITER_UNSUPPORTED",
      statusCode: 409,
      details: {
        documentId: bundle.mdx.documentId,
        operation: "push-builder-doc",
      },
    });

    expect(builderWriteMock.executeBuilderCmsWrite).not.toHaveBeenCalled();
    expect(documentResource).toEqual(page);
    expect(sidecarRows).toEqual(sidecars);
    expect(appStateMock.writeAppState).not.toHaveBeenCalled();
  });

  it("still previews a dry-run push", async () => {
    const { safeEntry, bundle } = await seedPushableBuilderDocument();
    const page = { ...documentResource };
    liveCopyPages.add(bundle.mdx.documentId);

    const result = await pushBuilderDocsSource({
      documentId: bundle.mdx.documentId,
      dryRun: true,
      fetchImpl: mcpFetchForEntry(safeEntry) as typeof fetch,
    });

    expect(result).toMatchObject({
      dryRun: true,
      executed: false,
      check: { ok: true },
      request: {
        method: "PATCH",
        body: {
          data: {
            blocksString: expect.stringContaining("Local pushed text."),
          },
        },
      },
    });
    expect(builderWriteMock.executeBuilderCmsWrite).not.toHaveBeenCalled();
    expect(documentResource).toEqual(page);
  });
});
