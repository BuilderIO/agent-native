import crypto from "node:crypto";

import { measureCpuMs } from "@agent-native/core/testing/cpu-time";
import { describe, expect, it } from "vitest";

import { canonicalizeNfm, docToNfm, nfmToDoc } from "./nfm";
import {
  isRegistryBlockTag,
  registryBlockSpecByTag,
  serializeRegistryBlockToMdx,
  parseRegistryBlockData,
} from "./nfm-registry";

function hashContent(content: string | null | undefined): string {
  return crypto
    .createHash("sha256")
    .update(canonicalizeNfm(content ?? ""))
    .digest("hex");
}

/**
 * T5 — content's NFM serializer round-trips registry-block MDX components
 * (the dev-doc / OpenAPI library shared with plan) INLINE in the single
 * `documents.content` string, with no sidecar table.
 *
 * The contract mirrors the core idempotency invariant: a document containing an
 * `<Endpoint …/>` / `<Checklist …/>` element must satisfy
 * `x === docToNfm(nfmToDoc(x))` (the verbatim element source survives as the
 * node's `__raw`), AND a document with NO registry blocks must stay byte-for-byte
 * identical to today (regression guard for the existing NFM fixpoint behavior).
 */
const L = (...lines: string[]) => lines.join("\n");

describe("nfm registry blocks — inline round-trip", () => {
  it("recognizes registered PascalCase tags, not lowercase Notion tags", () => {
    expect(isRegistryBlockTag("Endpoint")).toBe(true);
    expect(isRegistryBlockTag("Checklist")).toBe(true);
    expect(isRegistryBlockTag("DataModel")).toBe(true);
    expect(isRegistryBlockTag("InlineDatabase")).toBe(true);
    expect(isRegistryBlockTag("callout")).toBe(false);
    expect(isRegistryBlockTag("details")).toBe(false);
    expect(isRegistryBlockTag("table")).toBe(false);
    expect(isRegistryBlockTag("page")).toBe(false);
    expect(isRegistryBlockTag("column")).toBe(false);
    expect(isRegistryBlockTag("Nope")).toBe(false);
  });

  const REGISTRY_FIXTURES: Array<{ name: string; nfm: string }> = [
    {
      name: "self-closing Checklist",
      nfm: '<Checklist id="c1" items={[{"id":"a","label":"First"}]} />',
    },
    {
      name: "self-closing Endpoint (no body)",
      nfm: '<Endpoint id="e1" method="GET" path="/api/widgets" summary="List widgets" />',
    },
    {
      name: "multi-line Endpoint with prose description",
      nfm: L(
        '<Endpoint id="e2" method="POST" path="/api/widgets">',
        "",
        "Creates a widget.",
        "",
        "</Endpoint>",
      ),
    },
    {
      name: "multi-line self-closing Checklist (pretty-printed JSON attr)",
      nfm: L(
        '<Checklist id="c2" items={[',
        "  {",
        '    "id": "a",',
        '    "label": "First"',
        "  }",
        "]} />",
      ),
    },
    {
      name: "self-closing OpenApi",
      nfm: '<OpenApi id="o1" title="My API" spec="{}" />',
    },
    {
      name: "registry block between paragraphs",
      nfm: L(
        "Intro paragraph.",
        '<Endpoint id="e3" method="DELETE" path="/api/widgets/1" />',
        "Outro paragraph.",
      ),
    },
    {
      name: "registry block alongside plain Notion blocks",
      nfm: L(
        "# A document",
        "Some prose.",
        '<Endpoint id="e6" method="GET" path="/api/things" />',
        '<callout icon="💡">',
        "\tA callout after the endpoint.",
        "</callout>",
        "- a bullet",
      ),
    },
  ];

  for (const { name, nfm } of REGISTRY_FIXTURES) {
    it(`is a round-trip fixpoint: ${name}`, () => {
      expect(docToNfm(nfmToDoc(nfm))).toBe(nfm);
      expect(canonicalizeNfm(nfm)).toBe(nfm);
    });

    it(`parses into a registryBlock atom: ${name}`, () => {
      const doc = nfmToDoc(nfm);
      const block = doc.content.find((n) => n.type === "registryBlock");
      expect(block).toBeDefined();
      expect(typeof block?.attrs?.__raw).toBe("string");
      expect(block?.attrs?.blockId).toBeTruthy();
    });
  }

  it("preserves a registry block nested inside a callout (indented __raw)", () => {
    const nfm = L(
      '<callout icon="💡">',
      "\tIntro inside the callout.",
      '\t<Endpoint id="e4" method="GET" path="/nested" />',
      "</callout>",
    );
    expect(docToNfm(nfmToDoc(nfm))).toBe(nfm);
  });

  it("re-serializes an edited registry block from the threaded context", () => {
    const nfm = '<Endpoint id="e5" method="GET" path="/old" />';
    const doc = nfmToDoc(nfm);
    const edited =
      '<Endpoint id="e5" method="POST" path="/new" summary="Updated" />';
    const out = docToNfm(doc, {
      serializeRegistryBlock: (blockId) =>
        blockId === "e5" ? edited : undefined,
    });
    expect(out).toBe(edited);
  });

  it("falls back to __raw when the context returns nothing", () => {
    const nfm = '<Checklist id="c9" items={[]} />';
    const doc = nfmToDoc(nfm);
    const out = docToNfm(doc, {
      serializeRegistryBlock: () => undefined,
    });
    expect(out).toBe(nfm);
  });

  it("serializeRegistryBlockToMdx delegates to core serializeSpecBlock", () => {
    const mdx = serializeRegistryBlockToMdx("checklist", {
      id: "c1",
      data: { items: [{ id: "a", label: "First" }] },
    });
    expect(mdx).toContain("<Checklist");
    expect(mdx).toContain('id="c1"');
    expect(docToNfm(nfmToDoc(mdx))).toBe(mdx);
  });

  it("parseRegistryBlockData micro-parses __raw back to typed data", async () => {
    const raw = '<Checklist id="c1" items={[{"id":"a","label":"First"}]} />';
    const parsed = await parseRegistryBlockData(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.type).toBe("checklist");
    expect(parsed?.base.id).toBe("c1");
    const data = parsed?.data as { items: Array<{ label: string }> };
    expect(data.items[0].label).toBe("First");
  });

  it("parseRegistryBlockData reads prose children into a childrenField block", async () => {
    const raw = registryBlockSpecByTag("Endpoint")
      ? L(
          '<Endpoint id="e2" method="POST" path="/api/widgets">',
          "",
          "Creates a widget.",
          "",
          "</Endpoint>",
        )
      : "";
    const parsed = await parseRegistryBlockData(raw);
    expect(parsed?.type).toBe("api-endpoint");
    const data = parsed?.data as { description?: string; method: string };
    expect(data.method).toBe("POST");
    expect(data.description).toContain("Creates a widget.");
  });

  it("parseRegistryBlockData keeps the indentation of template-literal code", async () => {
    const code = L("if (ready) {", "  run({", "    step: 1,", "  });", "}");
    const raw = L(
      "<CodeTabs",
      '  id="t1"',
      "  tabs={[",
      "    {",
      '      id: "ts",',
      '      label: "TypeScript",',
      `      code: \`${code}\`,`,
      "    },",
      "  ]}",
      "/>",
    );
    const parsed = await parseRegistryBlockData(raw);
    expect(parsed?.type).toBe("code-tabs");
    expect(parsed?.data).toMatchObject({ tabs: [{ code }] });
  });

  it("round-trips inline database references byte-exact", async () => {
    const raw = serializeRegistryBlockToMdx("inline-database", {
      id: "inline-db-block-1",
      data: {
        databaseId: "db_123",
        databaseDocumentId: "doc_db_123",
        ownerBlockId: "inline-db-block-1",
      },
    });

    expect(raw).toBe(
      '<InlineDatabase id="inline-db-block-1" databaseId="db_123" databaseDocumentId="doc_db_123" ownerBlockId="inline-db-block-1" />',
    );
    expect(docToNfm(nfmToDoc(raw))).toBe(raw);

    const parsed = await parseRegistryBlockData(raw);
    expect(parsed?.type).toBe("inline-database");
    expect(parsed?.base.id).toBe("inline-db-block-1");
    expect(parsed?.data).toEqual({
      databaseId: "db_123",
      databaseDocumentId: "doc_db_123",
      ownerBlockId: "inline-db-block-1",
    });
    expect(
      serializeRegistryBlockToMdx(parsed!.type, {
        ...parsed!.base,
        data: parsed!.data,
      }),
    ).toBe(raw);
  });

  it("reads a block whose props run tens of thousands of lines, in time that grows with its length", () => {
    const checklist = (length: number) =>
      L(
        '<Checklist id="c-long" items={[',
        ...Array.from(
          { length },
          (_, index) => `  {"id": "item-${index}", "label": "Item ${index}"},`,
        ),
        "]} />",
      );
    const block = checklist(20_000);
    const nfm = L("Before.", block, "After.");

    const doc = nfmToDoc(nfm);

    expect(doc.content.map((node) => node.type)).toEqual([
      "paragraph",
      "registryBlock",
      "paragraph",
    ]);
    expect(doc.content[1]).toMatchObject({ attrs: { __raw: block } });
    expect(docToNfm(doc)).toBe(nfm);

    const cheapestCpuMs = (text: string) =>
      Math.min(
        ...Array.from({ length: 3 }, () => measureCpuMs(() => nfmToDoc(text))),
      );
    const shorter = cheapestCpuMs(L("Before.", checklist(5_000), "After."));
    const longer = cheapestCpuMs(nfm);
    expect(longer).toBeLessThan(shorter * 10);
  });

  it("carries a quote and its backslash from one line of a tag to the next", () => {
    const block = L(
      '<Checklist id="c-quote" summary="ends in a backslash \\',
      '> is still quoted" items={[]} />',
    );
    const doc = nfmToDoc(L(block, "After."));

    expect(doc.content.map((node) => node.type)).toEqual([
      "registryBlock",
      "paragraph",
    ]);
    expect(doc.content[0]).toMatchObject({ attrs: { __raw: block } });
  });
});

describe("nfm registry blocks — content hash / conflict detection", () => {
  const DOC_WITH_REGISTRY = L(
    "# Release notes",
    "",
    "Intro prose before the structured blocks.",
    '<Endpoint id="e1" method="GET" path="/api/widgets" summary="List widgets" />',
    '<Checklist id="c1" items={[{"id":"a","label":"Ship it"}]} />',
    "",
    "Outro prose.",
  );

  it("produces a stable hash across repeated canonicalization (no phantom edits)", () => {
    const first = hashContent(DOC_WITH_REGISTRY);
    const second = hashContent(DOC_WITH_REGISTRY);
    const reCanonicalized = hashContent(canonicalizeNfm(DOC_WITH_REGISTRY));
    expect(second).toBe(first);
    expect(reCanonicalized).toBe(first);
    expect(canonicalizeNfm(DOC_WITH_REGISTRY)).toBe(
      canonicalizeNfm(canonicalizeNfm(DOC_WITH_REGISTRY)),
    );
  });

  it("hash is identical for byte-identical registry-bearing docs", () => {
    const a = DOC_WITH_REGISTRY;
    const b = [...DOC_WITH_REGISTRY];
    expect(hashContent(a)).toBe(hashContent(b.join("")));
  });

  it("hash changes only when content actually changes", () => {
    const base = hashContent(DOC_WITH_REGISTRY);
    const proseEdited = DOC_WITH_REGISTRY.replace(
      "Outro prose.",
      "Outro prose, revised.",
    );
    expect(hashContent(proseEdited)).not.toBe(base);
    const blockEdited = DOC_WITH_REGISTRY.replace(
      'path="/api/widgets"',
      'path="/api/widgets/v2"',
    );
    expect(hashContent(blockEdited)).not.toBe(base);
  });

  it("push serialization of a registry-bearing doc canonicalizes without throwing", () => {
    expect(() => canonicalizeNfm(DOC_WITH_REGISTRY)).not.toThrow();
    const pushPayload = canonicalizeNfm(DOC_WITH_REGISTRY);
    expect(pushPayload).toContain('<Endpoint id="e1"');
    expect(pushPayload).toContain('<Checklist id="c1"');
    expect(canonicalizeNfm(pushPayload)).toBe(pushPayload);
    expect(hashContent(pushPayload)).toBe(hashContent(DOC_WITH_REGISTRY));
  });
});

describe("nfm registry blocks — no-regression on plain NFM", () => {
  const PLAIN_FIXTURES: string[] = [
    "Just a paragraph.",
    'Colored paragraph {color="red"}',
    L("# Heading One", "## Heading Two"),
    L("- bullet one", "\t- nested bullet", "- bullet two"),
    L(
      '<callout icon="💡" color="blue_bg">',
      "\tCallout with **bold** and a nested list:",
      "\t- callout item one",
      "</callout>",
    ),
    L(
      "<details>",
      "<summary>A toggle</summary>",
      "\tHidden child",
      "</details>",
    ),
    L(
      "<columns>",
      "\t<column>",
      "\t\tLeft column text",
      "\t</column>",
      "</columns>",
    ),
    L('<table header-row="true">', "<tr>", "<td>H1</td>", "</tr>", "</table>"),
    '<page url="https://www.notion.so/abc">Child Page</page>',
    "<table_of_contents/>",
    "![A caption](https://cdn.example.com/x.png)",
  ];

  for (const nfm of PLAIN_FIXTURES) {
    it(`stays byte-identical: ${nfm.slice(0, 40).replace(/\n/g, "·")}`, () => {
      expect(docToNfm(nfmToDoc(nfm))).toBe(nfm);
      expect(canonicalizeNfm(nfm)).toBe(nfm);
    });
  }

  it("the combined plain document is a stable fixpoint", () => {
    const doc = PLAIN_FIXTURES.join("\n");
    expect(canonicalizeNfm(doc)).toBe(doc);
    expect(canonicalizeNfm(canonicalizeNfm(doc))).toBe(canonicalizeNfm(doc));
  });
});
