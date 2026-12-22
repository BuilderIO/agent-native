import {
  SSR_MAX_AGE_HEADER,
  SSR_QUERY_CACHE_KEY_HEADER,
} from "@agent-native/core/shared";
import { createElement } from "react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const resultQueue = vi.hoisted(() => ({ current: [] as unknown[][] }));
const limit = vi.hoisted(() =>
  vi.fn(async () => resultQueue.current.shift() ?? []),
);
const where = vi.hoisted(() => vi.fn(() => ({ limit })));
const from = vi.hoisted(() => vi.fn(() => ({ where })));
const select = vi.hoisted(() => vi.fn(() => ({ from })));
const configuredBasePath = vi.hoisted(() => ({ current: "" }));
const clipsAppUrl = vi.hoisted(() => ({
  current: "https://clips.example.test" as string | null,
}));
const mockVerifyScopedAgentAccessToken = vi.hoisted(() =>
  vi.fn((_token: unknown, _options: unknown) => ({ ok: false })),
);
const readerContext = vi.hoisted(() => ({
  icon: null,
  ancestors: [{ id: "parent-1", title: "Handbook", icon: null }],
  subPages: [{ id: "child-1", title: "Repair log", icon: null }],
  pageLinks: {},
}));
const mockLoadPublicReaderContext = vi.hoisted(() =>
  vi.fn(async (_doc: unknown) => readerContext),
);

vi.mock("@/components/editor/VisualEditor", () => ({
  VisualEditor: () => null,
}));

vi.mock("@agent-native/core/client/api-path", () => ({
  agentNativePath: (path: string) => path,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/core/server", () => ({
  AGENT_ACCESS_PARAM: "agent_access",
  getConfiguredAppBasePath: () => configuredBasePath.current,
  verifyScopedAgentAccessToken: (token: unknown, options: unknown) =>
    mockVerifyScopedAgentAccessToken(token, options),
}));

vi.mock("../../server/lib/clips-peer", () => ({
  resolveClipsAppUrl: () => clipsAppUrl.current,
}));

vi.mock("../../server/lib/public-reader", () => ({
  loadPublicReaderContext: (doc: unknown) => mockLoadPublicReaderContext(doc),
}));

vi.mock("drizzle-orm", () => ({
  and: (...conditions: unknown[]) => conditions,
  eq: (column: unknown, value: unknown) => ({ column, value }),
  isNull: (column: unknown) => ({ column, value: null }),
}));

vi.mock("../../server/db", () => ({
  getDb: () => ({ select }),
  schema: {
    contentDatabases: {
      id: "database_id_col",
      documentId: "database_document_id_col",
      deletedAt: "database_deleted_at_col",
    },
    documents: {
      id: "id_col",
      title: "title_col",
      content: "content_col",
      description: "description_col",
      updatedAt: "updated_at_col",
      visibility: "visibility_col",
      trashedAt: "trashed_at_col",
      parentId: "parent_id_col",
      icon: "icon_col",
    },
  },
}));

import { renderToStaticMarkup } from "react-dom/server";

import { ReadOnlyMarkdownContent } from "@/components/public-reader/ReadOnlyMarkdownContent";

import { messagesByLocale } from "../i18n-data";
import {
  AgentReadableDocumentDiscovery,
  headers,
  loader,
  meta,
  PUBLIC_DOCUMENT_CACHE_SECONDS,
} from "../routes/p.$id";

function firstPaint(
  content: string,
  appUrl: string | null,
  options: { blockIds?: Record<string, string>; basePath?: string } = {},
) {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(ReadOnlyMarkdownContent, {
        documentId: "doc-1",
        content,
        clipsAppUrl: appUrl,
        pageLinks: {},
        interactiveHtml: options.blockIds
          ? {
              blockIds: options.blockIds,
              displaySources: { imageSources: [], mediaSources: [] },
            }
          : null,
        basePath: options.basePath ?? "",
      }),
    ),
  );
}

function requestFor(id = "doc-1", token?: string) {
  const url = new URL(`https://content.example.test/p/${id}`);
  if (token) url.searchParams.set("agent_access", token);
  return {
    params: { id },
    request: new Request(url),
  } as any;
}

function documentRows(
  visibility: "public" | "private" | "org",
  overrides: { content?: string; description?: string } = {},
) {
  return [
    {
      id: "doc-1",
      title: "Launch notes",
      content: overrides.content ?? "## Summary\n\n- Ship it",
      description: overrides.description ?? "",
      updatedAt: "2026-01-02T03:04:05.000Z",
      visibility,
      parentId: "parent-1",
      icon: null,
      ownerEmail: "owner@example.test",
    },
  ];
}

describe("public document route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    configuredBasePath.current = "";
    clipsAppUrl.current = "https://clips.example.test";
    resultQueue.current = [];
    mockVerifyScopedAgentAccessToken.mockReturnValue({ ok: false });
  });

  it("emits hidden MCP guidance without adding an accessible control", () => {
    const html = renderToStaticMarkup(
      createElement(AgentReadableDocumentDiscovery, {
        document: { id: "doc-1" },
        basePath: "/content",
        origin: "https://content.example.test",
        accessState: "authentication-required",
      }),
    );

    expect(html).toContain('class="hidden"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("https://content.example.test/content/mcp/connect");
    expect(html).toContain("get-document");
    expect(html).toContain("Agent-Native Content access record");
    expect(html).toContain(
      "https://www.agent-native.com/docs/external-agents/#private-content-links",
    );
    expect(html).toContain(
      "Adding a connection changes the user&#x27;s agent configuration and is the user&#x27;s choice",
    );
    expect(html).toContain(
      "does not grant new document access. The connected account&#x27;s permission for this document has not been evaluated",
    );
    expect(html).not.toContain("add this instance");
    expect(html).not.toContain("and retry");
    expect(html).not.toContain("tell the user");
    expect(html).not.toContain("Do not ask");
    expect(html).not.toContain("button");
    expect(html).not.toContain("Launch notes");
    expect(html).not.toContain("Ship it");
  });

  it.each(["private", "org"] as const)(
    "does not disclose a %s page's fields to an anonymous share-page request",
    async (visibility) => {
      resultQueue.current = [
        documentRows(visibility, { description: "Org-only plans" }),
      ];

      const result = (await loader(requestFor())).data;

      expect(result).toMatchObject({
        document: null,
        unavailable: {
          reason: "private",
          id: "doc-1",
        },
      });
      const shared = JSON.stringify([
        result,
        meta({ loaderData: result } as never),
      ]);
      expect(shared).not.toContain("Launch notes");
      expect(shared).not.toContain("Ship it");
      expect(shared).not.toContain("Org-only plans");
      expect(shared.toLowerCase()).not.toContain("public");
      expect(mockLoadPublicReaderContext).not.toHaveBeenCalled();
      expect(result).not.toHaveProperty("reader");
      // Its preview never asks whether it is a database.
      expect(limit).toHaveBeenCalledTimes(1);
    },
  );

  it("advertises the agent context endpoint for private share pages", () => {
    const descriptors = meta({
      loaderData: {
        document: null,
        agentAccessToken: null,
        basePath: "/content",
        origin: "https://content.example.test",
        unavailable: {
          reason: "private",
          id: "doc-1",
          basePath: "/content",
        },
      },
    } as never);

    expect(descriptors).toContainEqual({
      tagName: "link",
      rel: "alternate",
      type: "application/agent-native+json",
      href: "/content/api/document-agent-context.json?id=doc-1",
      title: "Agent-readable Content document",
    });
  });

  it("titles a page it can't show as the editor does, never as public", () => {
    const appMeta = messagesByLocale["en-US"].root;
    const privateMeta =
      meta({
        loaderData: {
          document: null,
          agentAccessToken: null,
          basePath: "/content",
          origin: "https://content.example.test",
          unavailable: {
            reason: "private",
            id: "doc-1",
            basePath: "/content",
          },
        },
      } as never) ?? [];

    expect(privateMeta).toContainEqual({ title: appMeta.metaTitle });
    expect(privateMeta).toContainEqual({
      property: "og:title",
      content: appMeta.metaTitle,
    });
    expect(privateMeta).toContainEqual({
      name: "description",
      content: appMeta.metaDescription,
    });
    expect(JSON.stringify(privateMeta).toLowerCase()).not.toContain("public");
  });

  it("uses document-aware social images only for public documents", () => {
    const publicMeta =
      meta({
        loaderData: {
          document: {
            id: "doc-1",
            title: "Launch notes",
            content: "## Summary\n\n- Ship it",
            visibility: "public",
          },
          agentAccessToken: null,
          basePath: "/content",
          origin: "https://content.example.test",
        },
      } as never) ?? [];
    const imageDescriptor = publicMeta.find(
      (item): item is { property: string; content: string } =>
        "property" in item && "content" in item && item.property === "og:image",
    );
    if (!imageDescriptor) throw new Error("Public document image is missing");
    const image = new URL(imageDescriptor.content);

    expect(image.pathname).toBe("/content/_agent-native/og-image.png");
    expect(image.searchParams.get("title")).toBe("Launch notes");
    expect(image.searchParams.get("accentText")).toContain("Ship it");

    const privateMeta =
      meta({
        loaderData: {
          document: null,
          agentAccessToken: null,
          basePath: "/content",
          origin: "https://content.example.test",
          unavailable: {
            reason: "private",
            id: "doc-1",
            basePath: "/content",
          },
        },
      } as never) ?? [];

    expect(
      privateMeta.some(
        (item) => "property" in item && item.property === "og:image",
      ),
    ).toBe(false);
    expect(JSON.stringify(privateMeta)).not.toContain("Launch notes");
  });

  function publicPreview(document: Record<string, unknown>) {
    return (
      meta({
        loaderData: {
          document: {
            id: "doc-1",
            title: "Launch notes",
            visibility: "public",
            ...document,
          },
          agentAccessToken: null,
          basePath: "/content",
          origin: "https://content.example.test",
        },
      } as never) ?? []
    );
  }

  it("previews a public page with its own description and the site's name", () => {
    const preview = publicPreview({
      content: "## Summary\n\n- Ship it",
      description: "What ships in March, and why.",
      kind: "page",
    });

    expect(preview).toContainEqual({
      property: "og:description",
      content: "What ships in March, and why.",
    });
    expect(preview).toContainEqual({
      name: "twitter:description",
      content: "What ships in March, and why.",
    });
    expect(preview).toContainEqual({
      property: "og:site_name",
      content: "Agent-Native Content",
    });
  });

  it("previews a public database by its description, or names it a database", () => {
    expect(
      publicPreview({
        content: "",
        description: "37 article ideas, sorted by status.",
        kind: "database",
      }),
    ).toContainEqual({
      property: "og:description",
      content: "37 article ideas, sorted by status.",
    });

    expect(
      publicPreview({ content: "", description: "", kind: "database" }),
    ).toContainEqual({
      property: "og:description",
      content: "A database in Agent-Native Content.",
    });
  });

  it("tells the preview a public page is a database", async () => {
    resultQueue.current = [
      documentRows("public", {
        content: "",
        description: "37 article ideas, sorted by status.",
      }),
      [{ id: "db-1" }],
    ];

    const result = (await loader(requestFor())).data;

    expect(result.document).toMatchObject({
      description: "37 article ideas, sorted by status.",
      kind: "database",
    });
  });

  it("tells the preview a public page without a database is a page", async () => {
    resultQueue.current = [documentRows("public")];

    const result = (await loader(requestFor())).data;

    expect(result.document).toMatchObject({ kind: "page" });
  });

  it("renders a Clip as a link to it on Clips before the editor mounts", () => {
    const html = firstPaint(
      `Before.

<ClipEmbed id="clip-embed-1" recordingId="rec_1" origin="link" title="Quarterly demo" />

<ClipEmbed id="clip-embed-2" recordingId="rec_2" origin="link" />

After.`,
      "https://clips.example.test",
    );
    expect(html).toContain('<a href="https://clips.example.test/share/rec_1"');
    expect(html).toContain(">Quarterly demo</a>");
    expect(html).toContain('<a href="https://clips.example.test/share/rec_2"');
    expect(html).toContain(">clipEmbed.openInClips</a>");
    expect(html).toContain("Before.");
    expect(html).toContain("After.");
    expect(html).not.toContain("ClipEmbed");
    expect(html).not.toContain("aria-hidden");
  });

  it("names a Clip without a link when this Content has no Clips", () => {
    const html = firstPaint(
      '<ClipEmbed id="clip-embed-1" recordingId="rec_1" origin="link" />',
      null,
    );
    expect(html).not.toContain("<a ");
    expect(html).toContain(">Clip<");
    expect(html).not.toContain("ClipEmbed");
  });

  it("names other registry blocks by their saved title or registry label", () => {
    const html = firstPaint(
      `<Callout id="callout-1" title="Rollout note">

First part

Second part

</Callout>

<Diagram id="diagram-1" caption="Flow" />

## Next

- one
- two`,
      "https://clips.example.test",
    );
    expect(html).toContain(">Rollout note<");
    expect(html).toContain(">Diagram<");
    expect(html).not.toContain("Callout");
    expect(html).not.toContain("&lt;");
    expect(html).toContain(">Next</h2>");
    expect(html).toContain("<li>one</li><li>two</li>");
  });

  it("captions interactive blocks with their links, at any depth, and never their source", () => {
    const html = firstPaint(
      [
        "Before.",
        "```html interactive",
        "<title>Tap counter</title><button>0</button>",
        "```",
        "- item",
        "  ```html interactive",
        "  <title>In a list</title>",
        "  ```",
        '<callout icon="💡">',
        "\tRead this",
        "\t```html interactive",
        "\t<button>Unnamed</button>",
        "\t```",
        "</callout>",
      ].join("\n"),
      null,
      {
        blockIds: { "1": "block_a", "2.0.1": "block_b" },
        basePath: "/content",
      },
    );
    const links = [
      ...html.matchAll(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/g),
    ].map(([, href, label]) => [href, label]);

    expect(links).toEqual([
      ["/content/page/doc-1?block=block_a&amp;full=1", "Tap counter"],
      ["/content/page/doc-1?block=block_b&amp;full=1", "In a list"],
    ]);
    expect(html).toContain("Before.");
    expect(html).toContain("item");
    expect(html).toContain("Read this");
    expect(html).toContain(">editor.interactiveHtml.untitled</span>");
    expect(html).not.toContain("button");
  });

  it("hands the public page the Clips URL from deployment config", async () => {
    resultQueue.current = [documentRows("public")];
    await expect(loader(requestFor())).resolves.toMatchObject({
      data: { clipsAppUrl: "https://clips.example.test" },
    });
  });

  it("serves a public document cached for seconds, without private loader headers", async () => {
    resultQueue.current = [documentRows("public")];

    const result = await loader(requestFor());

    expect(result.data).toMatchObject({
      document: {
        id: "doc-1",
        title: "Launch notes",
      },
      reader: readerContext,
      agentAccessToken: null,
      basePath: "",
      origin: "https://content.example.test",
    });
    expect(mockLoadPublicReaderContext).toHaveBeenCalledWith({
      id: "doc-1",
      parentId: "parent-1",
      icon: null,
      content: "## Summary\n\n- Ship it",
      ownerEmail: "owner@example.test",
    });
    // The parent's id reaches the reader only through its public path, and
    // the owner stays unnamed.
    expect(result.data.document).not.toHaveProperty("parentId");
    expect(JSON.stringify(result.data)).not.toContain("owner@example.test");
    expect(result.init?.headers).toEqual({
      [SSR_MAX_AGE_HEADER]: String(PUBLIC_DOCUMENT_CACHE_SECONDS),
    });
    expect(where).toHaveBeenCalledWith([
      { column: "id_col", value: "doc-1" },
      { column: "trashed_at_col", value: null },
    ]);
  });

  it("uses a query-specific cache key for token-authorized document pages", async () => {
    mockVerifyScopedAgentAccessToken.mockReturnValue({ ok: true });
    resultQueue.current = [documentRows("private")];

    const result = (await loader(requestFor("doc-1", "tok+1"))) as any;

    expect(mockVerifyScopedAgentAccessToken).toHaveBeenCalledWith("tok+1", {
      resourceKind: "content:document",
      resourceId: "doc-1",
    });
    expect(result.type).toBe("DataWithResponseInit");
    expect(result.init.headers).toEqual({
      "Cache-Control": "private, max-age=0, no-store",
      "Referrer-Policy": "no-referrer",
      [SSR_QUERY_CACHE_KEY_HEADER]: "query",
      [SSR_MAX_AGE_HEADER]: "0",
    });
    expect(result.data).toMatchObject({
      document: { id: "doc-1", title: "Launch notes" },
      agentAccessToken: "tok+1",
      basePath: "",
      origin: "https://content.example.test",
    });
  });

  it("does not load trashed documents for public previews", async () => {
    resultQueue.current = [[]];

    await expect(loader(requestFor())).rejects.toMatchObject({ status: 404 });
    expect(where).toHaveBeenCalledWith([
      { column: "id_col", value: "doc-1" },
      { column: "trashed_at_col", value: null },
    ]);
  });

  it("keeps the short window on private notices", async () => {
    resultQueue.current = [documentRows("private")];

    const result = await loader(requestFor());

    expect(result.data).toMatchObject({ document: null });
    expect(result.init?.headers).toEqual({
      [SSR_MAX_AGE_HEADER]: String(PUBLIC_DOCUMENT_CACHE_SECONDS),
    });
  });

  it("keeps the short window on a thrown not-found", () => {
    const answer = headers({
      loaderHeaders: new Headers(),
      parentHeaders: new Headers(),
      actionHeaders: new Headers(),
      errorHeaders: new Headers(),
    });

    // Restoring a page from Trash brings its public link back within seconds.
    expect(answer.get(SSR_MAX_AGE_HEADER)).toBe(
      String(PUBLIC_DOCUMENT_CACHE_SECONDS),
    );
  });

  it("keeps a loader answer's own headers and window", () => {
    const answer = headers({
      loaderHeaders: new Headers({
        "Referrer-Policy": "no-referrer",
        [SSR_MAX_AGE_HEADER]: "0",
      }),
      parentHeaders: new Headers(),
      actionHeaders: new Headers(),
      errorHeaders: undefined,
    });

    expect(answer.get("Referrer-Policy")).toBe("no-referrer");
    expect(answer.get(SSR_MAX_AGE_HEADER)).toBe("0");
  });

  it("keeps every answer out of search engines", () => {
    for (const answer of [
      headers({
        loaderHeaders: new Headers(),
        parentHeaders: new Headers(),
        actionHeaders: new Headers(),
        errorHeaders: undefined,
      }),
      headers({
        loaderHeaders: new Headers(),
        parentHeaders: new Headers(),
        actionHeaders: new Headers(),
        errorHeaders: new Headers(),
      }),
    ]) {
      expect(answer.get("X-Robots-Tag")).toBe("noindex");
    }

    const loaded = {
      agentAccessToken: null,
      basePath: "/content",
      origin: "https://content.example.test",
    };
    for (const loaderData of [
      {
        ...loaded,
        document: {
          id: "doc-1",
          title: "Launch notes",
          content: "",
          visibility: "public",
        },
      },
      {
        ...loaded,
        document: null,
        unavailable: { reason: "private", id: "doc-1", basePath: "/content" },
      },
      undefined,
    ]) {
      expect(meta({ loaderData } as never)).toContainEqual({
        name: "robots",
        content: "noindex",
      });
    }
  });
});
