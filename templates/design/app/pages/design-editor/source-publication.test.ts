import { toCanvasImageUrl } from "@shared/canvas-image-url";
import {
  buildCodeLayerProjection,
  clearCodeLayerProjectionCache,
} from "@shared/code-layer";
import { expect, it, vi } from "vitest";

import {
  designFileCodeLayerSource,
  forgetPreparedSourcesExcept,
  prepareCanonicalSourceContent,
  preparedSourceProjection,
  resolveSourceBaseForPublication,
} from "@/pages/design-editor/source-publication";

it("maps duplicate source IDs to the exact projected nodes after repair", () => {
  const content =
    '<main><button data-agent-native-node-id="shared">A</button><button data-agent-native-node-id="shared">B</button></main>';
  const source = { kind: "design-file" as const, fileId: "screen-a" };
  const before = buildCodeLayerProjection(content, { source });
  const prepared = prepareCanonicalSourceContent(content, {
    fileId: "screen-a",
    fileType: "html",
  });
  const after = buildCodeLayerProjection(prepared.content, { source });
  expect(prepared.changed).toBe(true);
  expect(
    new Set(
      after.nodes.map(
        (node) => node.dataAttributes["data-agent-native-node-id"],
      ),
    ).size,
  ).toBe(after.nodes.length);
  expect(after.nodes).toHaveLength(before.nodes.length);
  for (const [index, node] of before.nodes.entries()) {
    const target = after.nodes[index];
    expect(target?.tag).toBe(node.tag);
    expect(target?.textSnippet).toBe(node.textSnippet);
    expect(prepared.nodeIdMap.get(node.id)).toBe(target?.id);
  }
});

it.each([
  ["css", "body { color: red }"],
  ["jsx", "export default () => <main />"],
  ["html", "https://example.com/"],
])(
  "leaves non-HTML or URL-backed source unchanged (%s)",
  (fileType, content) => {
    expect(
      prepareCanonicalSourceContent(content, { fileId: "screen-a", fileType }),
    ).toEqual({ content, changed: false, nodeIdMap: new Map() });
  },
);

it("reuses canonical preparation for unchanged screen content", () => {
  const content =
    '<main data-agent-native-node-id="screen"><button data-agent-native-node-id="cta">Continue</button></main>';

  const first = prepareCanonicalSourceContent(content, {
    fileId: "unchanged-screen-cache",
    fileType: "html",
  });
  const second = prepareCanonicalSourceContent(content, {
    fileId: "unchanged-screen-cache",
    fileType: "html",
  });

  expect(second).toBe(first);
});

it("does not scan an unchanged screen again", () => {
  const content =
    '<main data-agent-native-node-id="screen" data-an-primitive="text">Text</main>';
  const prepare = () =>
    prepareCanonicalSourceContent(content, {
      fileId: "unscanned-screen",
      fileType: "html",
    });
  const first = prepare();
  const includes = vi.spyOn(String.prototype, "includes");
  const second = prepare();
  const scans = includes.mock.calls.length;
  includes.mockRestore();
  expect(second).toBe(first);
  expect(scans).toBe(0);
});

it("keeps an oversized unchanged screen cached", () => {
  const content = `<main data-agent-native-node-id="screen">${" ".repeat(256 * 1024)}<button data-agent-native-node-id="cta">Continue</button></main>`;

  const first = prepareCanonicalSourceContent(content, {
    fileId: "oversized-screen-cache",
    fileType: "html",
  });
  const second = prepareCanonicalSourceContent(content, {
    fileId: "oversized-screen-cache",
    fileType: "html",
  });

  expect(second).toBe(first);
});

it("evicts oversized unchanged screens past the referenced-bytes budget", () => {
  const screen = (tag: string) =>
    `<main data-agent-native-node-id="${tag}">${" ".repeat(24 * 1024 * 1024)}</main>`;
  const prepare = (fileId: string, content: string) =>
    prepareCanonicalSourceContent(content, { fileId, fileType: "html" });
  const first = screen("a");
  const firstResult = prepare("referenced-a", first);
  prepare("referenced-b", screen("b"));
  prepare("referenced-c", screen("c"));

  expect(prepare("referenced-a", first)).not.toBe(firstResult);
});

it("bounds repaired-screen cache retention by UTF-8 bytes", () => {
  const content = `<main>${"😀".repeat(70_000)}</main>`;

  const first = prepareCanonicalSourceContent(content, {
    fileId: "unicode-screen-cache",
    fileType: "html",
  });
  const second = prepareCanonicalSourceContent(content, {
    fileId: "unicode-screen-cache",
    fileType: "html",
  });

  expect(second).not.toBe(first);
});

it("keeps a whole design cached across repeated prepare passes", () => {
  const screens = Array.from({ length: 100 }, (_, index) => ({
    fileId: `whole-design-${index}`,
    content: `<main data-agent-native-node-id="screen-${index}">${"x".repeat(200_000)}</main>`,
  }));
  const first = screens.map(({ fileId, content }) =>
    prepareCanonicalSourceContent(content, { fileId, fileType: "html" }),
  );
  const second = screens.map(({ fileId, content }) =>
    prepareCanonicalSourceContent(content, { fileId, fileType: "html" }),
  );
  second.forEach((result, index) => expect(result).toBe(first[index]));
});

it("bounds unchanged canonical entries by count", () => {
  const prepare = (index: number) =>
    prepareCanonicalSourceContent(
      `<main data-agent-native-node-id="screen-${index}"></main>`,
      { fileId: `count-bound-${index}`, fileType: "html" },
    );
  const first = prepare(0);
  for (let index = 1; index <= 4096; index += 1) prepare(index);
  expect(prepare(0)).not.toBe(first);
});

it("maps an already-canonical screen's nodes to themselves", () => {
  const content =
    '<main data-agent-native-node-id="screen"><button data-agent-native-node-id="cta">Continue</button></main>';
  const prepared = prepareCanonicalSourceContent(content, {
    fileId: "canonical-identity",
    fileType: "html",
  });
  const ids = buildCodeLayerProjection(content, {
    source: { kind: "design-file", fileId: "canonical-identity" },
  }).nodes.map((node) => node.id);

  expect(prepared.changed).toBe(false);
  expect(prepared.content).toBe(content);
  expect(prepared.nodeIdMap).toEqual(new Map(ids.map((id) => [id, id])));
});

it("keeps an identity migration's raw bytes as the CAS base for a follow-up edit", () => {
  const raw = "<main><button>Listen now</button></main>";
  const canonical = prepareCanonicalSourceContent(raw, {
    fileId: "screen-a",
    fileType: "html",
  }).content;

  expect(canonical).not.toBe(raw);
  expect(
    resolveSourceBaseForPublication({
      fileId: "screen-a",
      fileType: "html",
      pending: {
        content: canonical,
        identityMigrationSourceContent: raw,
      },
      collabContent: raw,
      persistedContent: raw,
      beforeContent: canonical,
    }),
  ).toBe(raw);
});

it("uses canonical pending bytes once identity migration is durable", () => {
  const raw = "<main><button>Listen now</button></main>";
  const canonical = prepareCanonicalSourceContent(raw, {
    fileId: "screen-a",
    fileType: "html",
  }).content;

  expect(
    resolveSourceBaseForPublication({
      fileId: "screen-a",
      fileType: "html",
      pending: {
        content: canonical,
        identityMigrationSourceContent: raw,
      },
      persistedContent: canonical,
      beforeContent: canonical,
    }),
  ).toBe(canonical);
});

it("does not use an unaccepted deferred upload as a publication base", () => {
  const uploadCandidate = "<main>uploaded image URL</main>";
  const remoteContent = "<main>remote collaborator source</main>";

  expect(
    resolveSourceBaseForPublication({
      fileId: "screen-a",
      fileType: "html",
      pending: {
        content: uploadCandidate,
        deferCollabReconcile: true,
      },
      collabContent: remoteContent,
      persistedContent: "<main>stored source</main>",
      beforeContent: remoteContent,
    }),
  ).toBe(remoteContent);
});

it("hands the Layers model the projection it built for the editor's source", () => {
  const content =
    '<main data-agent-native-node-id="screen"><p>Hi</p><p>There</p></main>';
  const source = designFileCodeLayerSource(
    "design-1",
    "reuse-screen",
    "a.html",
  );
  const prepared = prepareCanonicalSourceContent(content, {
    fileId: "reuse-screen",
    fileType: "html",
    source,
  });
  expect(prepared.changed).toBe(true);

  const reused = preparedSourceProjection("reuse-screen", prepared.content, {
    ...source,
  });
  clearCodeLayerProjectionCache();
  const fresh = buildCodeLayerProjection(prepared.content, { source });
  expect(reused).toBeDefined();
  expect(reused).not.toBe(fresh);
  expect(reused).toEqual(fresh);
  expect([...prepared.nodeIdMap.values()]).toEqual(
    fresh.nodes.map((node) => node.id),
  );

  expect(
    preparedSourceProjection("reuse-screen", content, source),
  ).toBeUndefined();
  expect(
    preparedSourceProjection(
      "reuse-screen",
      prepared.content,
      designFileCodeLayerSource("design-1", "reuse-screen", "renamed.html"),
    ),
  ).toBeUndefined();
});

it("refuses a projection source that names another file", () => {
  expect(() =>
    prepareCanonicalSourceContent("<main><p>x</p></main>", {
      fileId: "screen-a",
      fileType: "html",
      source: designFileCodeLayerSource("design-1", "screen-b", undefined),
    }),
  ).toThrow("same file");
});

it("forgets prepared sources for files that left the design", () => {
  const html = '<div data-agent-native-node-id="kept">kept</div>';
  const deleted = prepareCanonicalSourceContent(html, { fileId: "deleted" });
  const kept = prepareCanonicalSourceContent(html, { fileId: "kept" });

  forgetPreparedSourcesExcept(new Set(["kept"]));

  expect(prepareCanonicalSourceContent(html, { fileId: "kept" })).toBe(kept);
  expect(prepareCanonicalSourceContent(html, { fileId: "deleted" })).not.toBe(
    deleted,
  );
});

it("stores the original URL of an image the canvas showed resized", () => {
  const photo = "https://images.example.com/a/photo.jpg?w=5350&fit=crop";
  const resized =
    toCanvasImageUrl(photo, {
      origin: "https://design.example.com",
      pageOrigin: "https://design.example.com",
      route: "/api/canvas-image",
      auth: { subject: "subj_-1", exp: 1893456000, token: "tok_-1" },
    }) ?? "";
  const authored = `<main data-agent-native-node-id="m"><img data-agent-native-node-id="i" src="${photo.replace(/&/g, "&amp;")}"></main>`;
  const fromFrame = authored.replace(
    photo.replace(/&/g, "&amp;"),
    resized.replace(/&/g, "&amp;"),
  );
  expect(fromFrame).not.toBe(authored);
  vi.stubGlobal("location", { origin: "https://design.example.com" });
  try {
    const prepared = prepareCanonicalSourceContent(fromFrame, {
      fileId: "screen-resized",
      fileType: "html",
    });
    expect(prepared.content).toBe(authored);
    expect(prepared.content).not.toMatch(/[?&;](?:u|exp|t)=/);
    expect(prepared.changed).toBe(true);
    expect(
      prepareCanonicalSourceContent(authored, {
        fileId: "screen-resized-authored",
        fileType: "html",
      }).changed,
    ).toBe(false);
    expect(
      prepareCanonicalSourceContent(fromFrame, {
        fileId: "screen-resized-authored",
        fileType: "html",
      }),
    ).toMatchObject({ content: authored, changed: true });
  } finally {
    vi.unstubAllGlobals();
  }
});

it("reports restored image URLs as a change when the clean content is already cached", () => {
  const photo = "https://images.example.com/a/photo.jpg";
  const resized =
    toCanvasImageUrl(photo, {
      origin: "https://design.example.com",
      pageOrigin: "https://design.example.com",
      route: "/api/canvas-image",
      auth: { subject: "subj_-1", exp: 1893456000, token: "tok_-1" },
    }) ?? "";
  const authored = `<main data-agent-native-node-id="m"><img data-agent-native-node-id="i" src="${photo}"></main>`;
  const fromFrame = authored.replace(photo, resized);
  vi.stubGlobal("location", { origin: "https://design.example.com" });
  try {
    const clean = prepareCanonicalSourceContent(authored, {
      fileId: "screen-cached-clean",
    });
    expect(clean.changed).toBe(false);
    const restored = prepareCanonicalSourceContent(fromFrame, {
      fileId: "screen-cached-clean",
    });
    expect(restored.content).toBe(authored);
    expect(restored.changed).toBe(true);
    expect(restored.nodeIdMap.size).toBe(clean.nodeIdMap.size);
    expect(
      prepareCanonicalSourceContent(authored, {
        fileId: "screen-cached-clean",
      }).changed,
    ).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});
