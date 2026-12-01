import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  describeBlocksForAgent,
  renderBlockVocabularyReference,
} from "./agent.js";
import {
  prop,
  serializeSpecBlock,
  createAttrReader,
  parseSpecBlock,
  attributeValue,
  childCodeFenceFields,
  serializeChildCodeFenceFields,
  type MdxAttrNode,
  type MdxJsxNode,
} from "./mdx.js";
import { BlockRegistry, registerBlocks } from "./registry.js";
import { markdown, introspect } from "./schema-form/introspect.js";
import { restoreMdxExpressionSource } from "./server.js";
import { defineBlock, type BlockSpec } from "./types.js";

function calloutSpec(): BlockSpec<{ tone?: "info" | "risk"; body: string }> {
  return defineBlock({
    type: "callout",
    schema: z.object({
      tone: z.enum(["info", "risk"]).optional(),
      body: markdown(z.string().min(1)),
    }) as never,
    mdx: {
      tag: "Callout",
      childrenField: "body",
      toAttrs: (data) => ({ tone: data.tone }),
      fromAttrs: (attrs, children) => ({
        tone: attrs.string("tone") as "info" | "risk" | undefined,
        body: children,
      }),
    },
    Read: () => null,
    placement: ["block"],
    label: "Callout",
    description: "An emphasized note.",
  });
}

describe("block registry", () => {
  it("registers by type and tag", () => {
    const registry = new BlockRegistry();
    registerBlocks(registry, [calloutSpec()]);
    expect(registry.has("callout")).toBe(true);
    expect(registry.hasTag("Callout")).toBe(true);
    expect(registry.get("callout")?.label).toBe("Callout");
    expect(registry.getByTag("Callout")?.type).toBe("callout");
    expect([...registry.tags()]).toEqual(["Callout"]);
  });

  it("overrides on re-registration (last wins) instead of throwing", () => {
    const registry = new BlockRegistry();
    registerBlocks(registry, [calloutSpec()]);
    expect(() =>
      registry.register({ ...calloutSpec(), label: "Callout v2" }),
    ).not.toThrow();
    expect(registry.get("callout")?.label).toBe("Callout v2");
    expect([...registry.tags()]).toEqual(["Callout"]);

    registry.register({
      ...calloutSpec(),
      mdx: { ...calloutSpec().mdx, tag: "Note" },
    });
    expect(registry.getByTag("Note")?.type).toBe("callout");
    expect(registry.hasTag("Callout")).toBe(false);
  });

  it("lists only specs flagged as Notion-compatible", () => {
    const registry = new BlockRegistry();
    registerBlocks(registry, [
      {
        ...calloutSpec(),
        type: "checklist",
        mdx: { ...calloutSpec().mdx, tag: "Checklist" },
        notionCompatible: true,
      },
      {
        ...calloutSpec(),
        type: "wireframe",
        mdx: { ...calloutSpec().mdx, tag: "Wireframe" },
      },
    ]);

    expect([...registry.notionCompatibleTypes()]).toEqual(["checklist"]);
  });
});

describe("prop encoder", () => {
  it("matches the round-trip contract for the common value shapes", () => {
    expect(prop("id", "callout-1")).toBe(' id="callout-1"');
    expect(prop("tone", undefined)).toBe("");
    expect(prop("editable", true)).toBe(" editable");
    expect(prop("editable", false)).toBe(" editable={false}");
    expect(prop("count", 3)).toBe(" count={3}");
    expect(prop("body", 'has "quotes"')).toBe(' body={"has \\"quotes\\""}');
    expect(prop("items", ["a"])).toContain("items={");
  });
});

describe("schema introspection", () => {
  it("classifies fields and detects the markdown() tag", () => {
    const fields = introspect(calloutSpec().schema);
    const byKey = Object.fromEntries(fields.map((f) => [f.key, f]));
    expect(byKey.tone.kind).toBe("enum");
    expect(byKey.tone.optional).toBe(true);
    expect(byKey.tone.enumValues).toEqual(["info", "risk"]);
    expect(byKey.body.kind).toBe("markdown");
    expect(byKey.body.optional).toBe(false);
  });

  it("classifies scalar field kinds", () => {
    const fields = introspect(
      z.object({
        name: z.string().max(80),
        note: z.string().max(4000),
        count: z.number(),
        done: z.boolean(),
      }),
    );
    const byKey = Object.fromEntries(fields.map((f) => [f.key, f.kind]));
    expect(byKey.name).toBe("text");
    expect(byKey.note).toBe("longtext");
    expect(byKey.count).toBe("number");
    expect(byKey.done).toBe("boolean");
  });
});

describe("registry MDX round-trip", () => {
  it("serializes a callout in the legacy <Callout tone>…body…</Callout> form", () => {
    const spec = calloutSpec();
    const mdx = serializeSpecBlock(spec, {
      id: "callout-1",
      data: { tone: "risk", body: "Be **careful**." },
    });
    expect(mdx).toBe(
      [
        '<Callout id="callout-1" tone="risk">',
        "",
        "Be **careful**.",
        "",
        "</Callout>",
      ].join("\n"),
    );
  });

  it("parses an MDX node back to data via the spec", () => {
    const registry = new BlockRegistry();
    registerBlocks(registry, [calloutSpec()]);
    const node: MdxJsxNode = {
      type: "mdxJsxFlowElement",
      name: "Callout",
      attributes: [
        { type: "mdxJsxAttribute", name: "id", value: "callout-1" },
        { type: "mdxJsxAttribute", name: "tone", value: "risk" },
      ],
      children: [],
    };
    const parsed = parseSpecBlock(
      registry,
      node,
      { id: "callout-1" },
      "Be **careful**.",
      "block",
    );
    expect(parsed?.type).toBe("callout");
    expect(parsed?.data).toEqual({ tone: "risk", body: "Be **careful**." });
  });

  it("maps named child code fences into data fields", () => {
    expect(
      childCodeFenceFields<{ html?: string; css?: string }>(
        [
          { type: "code", lang: "html", value: "<div>Hi</div>" },
          { type: "code", lang: "css live", value: ".x { color: red; }" },
          { type: "code", lang: "json", value: "{}" },
        ],
        { html: "html", css: "css" },
      ),
    ).toEqual({
      html: "<div>Hi</div>",
      css: ".x { color: red; }",
    });
  });

  it("serializes named data fields as child code fences", () => {
    expect(
      serializeChildCodeFenceFields(
        {
          html: "<div>`tick`</div>",
          css: ".x { color: red; }",
        },
        { html: "html", css: "css" },
      ),
    ).toBe(
      [
        "",
        "```html",
        "<div>`tick`</div>",
        "```",
        "",
        "```css",
        ".x { color: red; }",
        "```",
        "",
      ].join("\n"),
    );
  });

  function exprAttr(
    name: string,
    source: string,
    expression: Record<string, unknown>,
  ): MdxAttrNode {
    return {
      type: "mdxJsxAttribute",
      name,
      value: {
        type: "mdxJsxAttributeValueExpression",
        value: source,
        data: {
          estree: {
            type: "Program",
            body: [{ type: "ExpressionStatement", expression }],
          },
        },
      },
    } as MdxAttrNode;
  }

  it("resolves a template-literal attribute with no expressions to its cooked string", () => {
    const attr = exprAttr("html", "`<div>hi</div>`", {
      type: "TemplateLiteral",
      expressions: [],
      quasis: [
        {
          type: "TemplateElement",
          value: { cooked: "<div>hi</div>", raw: "<div>hi</div>" },
        },
      ],
    });
    expect(attributeValue(attr)).toBe("<div>hi</div>");
  });

  it("throws on a template-literal attribute that interpolates ${…}", () => {
    const attr = exprAttr("html", "`<div>${value}</div>`", {
      type: "TemplateLiteral",
      expressions: [{ type: "Identifier", name: "value" }],
      quasis: [
        { type: "TemplateElement", value: { cooked: "<div>", raw: "<div>" } },
        { type: "TemplateElement", value: { cooked: "</div>", raw: "</div>" } },
      ],
    });
    expect(() => attributeValue(attr)).toThrow(/template literal|\$\{/i);
  });

  it("still resolves plain string-literal and JSON expression attributes", () => {
    expect(
      attributeValue({
        type: "mdxJsxAttribute",
        name: "html",
        value: "<div>x</div>",
      } as MdxAttrNode),
    ).toBe("<div>x</div>");
    expect(
      attributeValue(
        exprAttr("widths", "[1, 2, 3]", {
          type: "ArrayExpression",
          elements: [
            { type: "Literal", value: 1 },
            { type: "Literal", value: 2 },
            { type: "Literal", value: 3 },
          ],
        }),
      ),
    ).toEqual([1, 2, 3]);
  });

  it("createAttrReader resolves string/array/object attributes", () => {
    const node: MdxJsxNode = {
      type: "mdxJsxFlowElement",
      name: "Demo",
      attributes: [{ type: "mdxJsxAttribute", name: "tone", value: "ok" }],
    };
    const reader = createAttrReader(node);
    expect(reader.string("tone")).toBe("ok");
    expect(reader.string("missing")).toBeUndefined();
  });
});

describe("agent schema export", () => {
  it("describes registered blocks for the agent", () => {
    const registry = new BlockRegistry();
    registerBlocks(registry, [calloutSpec()]);
    const docs = describeBlocksForAgent(registry);
    expect(docs).toHaveLength(1);
    expect(docs[0]).toMatchObject({
      type: "callout",
      mdxTag: "Callout",
      placement: ["block"],
    });
    expect(docs[0].dataSchema).toBeDefined();
  });

  it("renders a compact markdown vocabulary reference from the registry", () => {
    const registry = new BlockRegistry();
    registerBlocks(registry, [calloutSpec()]);
    const ref = renderBlockVocabularyReference(registry, {
      heading: "## Blocks",
    });
    expect(ref).toContain("## Blocks");
    expect(ref).toContain("| type | mdx tag | placement |");
    expect(ref).toContain("`callout`");
    expect(ref).toContain("`<Callout>`");
    expect(ref).toContain("block");
    expect(ref).toContain("`body`");
    expect(ref).toContain("An emphasized note.");
  });
});

function templateCodeAttribute(
  source: string,
  parsedCode: string,
  parsedCooked = parsedCode,
): MdxAttrNode {
  const start = source.indexOf("`") + 1;
  const end = source.lastIndexOf("`");
  return {
    type: "mdxJsxAttribute",
    name: "code",
    value: {
      type: "mdxJsxAttributeValueExpression",
      value: `\`${parsedCode}\``,
      data: {
        estree: {
          type: "Program",
          start: start - 1,
          end: end + 1,
          body: [
            {
              type: "ExpressionStatement",
              expression: {
                type: "TemplateLiteral",
                expressions: [],
                quasis: [
                  {
                    type: "TemplateElement",
                    start,
                    end,
                    value: { raw: parsedCode, cooked: parsedCooked },
                  },
                ],
              },
            },
          ],
        },
      },
    },
  };
}

function templateExpression(quasis: unknown[], value = "") {
  return {
    type: "mdxFlowExpression",
    value,
    data: {
      estree: { type: "Program", body: [{ type: "TemplateLiteral", quasis }] },
    },
  };
}

describe("restoreMdxExpressionSource", () => {
  it("puts back the indentation remark-mdx strips from template literal lines", () => {
    const code = [
      "run({",
      "  step: 1,",
      "    nested: true,",
      "\tdone: true,",
      "});",
    ].join("\n");
    const source = `<CodeTabs code={\`${code}\`} />`;
    const attr = templateCodeAttribute(
      source,
      code.replace(/^(?: {1,2}|\t)/gm, ""),
    );
    const id: MdxAttrNode = {
      type: "mdxJsxAttribute",
      name: "id",
      value: "tabs",
    };
    const wrap: MdxAttrNode = {
      type: "mdxJsxAttribute",
      name: "wrap",
      value: null,
    };
    const node: MdxJsxNode = {
      type: "mdxJsxFlowElement",
      name: "CodeTabs",
      attributes: [id, attr, wrap],
      children: [],
    };

    restoreMdxExpressionSource({ type: "root", children: [node] }, source);

    expect(attributeValue(attr)).toBe(code);
    expect(attr.value).toMatchObject({ value: `\`${code}\`` });
    expect(id.value).toBe("tabs");
    expect(wrap.value).toBeNull();
  });

  it("reads escapes in template literals the way JavaScript does", () => {
    const code = [
      "a\\b\\f\\n\\r\\t\\v\\0",
      "  \\u0041\\u{1F600}\\x41",
      "    \\`\\$\\\\ \\",
      "  end",
    ].join("\n");
    const source = `<CodeTabs code={\`${code}\`} />`;
    const attr = templateCodeAttribute(
      source,
      code.replace(/^ {1,2}/gm, ""),
      "a\b\f\n\r\t\v\0\nA\u{1F600}A\n  `$\\ end",
    );

    restoreMdxExpressionSource(attr, source);

    expect(attributeValue(attr)).toBe(
      "a\b\f\n\r\t\v\0\n  A\u{1F600}A\n    `$\\   end",
    );
  });

  it("reads CRLF and CR line endings as the parser reports them", () => {
    const source =
      "<CodeTabs code={`run({\r\n  step: 1,\r    done: true,\n});`} />";
    const attr = templateCodeAttribute(
      source,
      "run({\nstep: 1,\n  done: true,\n});",
    );

    restoreMdxExpressionSource(attr, source);

    expect(attributeValue(attr)).toBe(
      "run({\n  step: 1,\n    done: true,\n});",
    );
  });

  it("only reads the source for nodes with both offsets", () => {
    const source = "a\n  b";
    const quasis = [{}, { start: 0 }, { end: source.length }].map(
      (offsets) => ({
        type: "TemplateElement",
        ...offsets,
        value: { raw: "a\nb", cooked: "a\nb" },
      }),
    );
    const expression = templateExpression(quasis, "`a\nb`");

    restoreMdxExpressionSource(expression, source);

    expect(expression.value).toBe("`a\nb`");
    expect(quasis.map((quasi) => quasi.value.raw)).toEqual([
      "a\nb",
      "a\nb",
      "a\nb",
    ]);
  });

  it("keeps template text it cannot read back exactly", () => {
    const uncooked = "\\8\n  b";
    const source = `${uncooked}a  b`;
    const quasis = [
      {
        type: "TemplateElement",
        start: 0,
        end: uncooked.length,
        value: { raw: "\\8\nb", cooked: null },
      },
      {
        type: "TemplateElement",
        start: uncooked.length,
        end: source.length,
        value: { raw: "a b", cooked: "a b" },
      },
    ];

    restoreMdxExpressionSource(templateExpression(quasis), source);

    expect(quasis.map((quasi) => quasi.value.raw)).toEqual(["\\8\nb", "a b"]);
  });

  it("leaves expressions alone when the source differs by more than indentation", () => {
    const source = "> <CodeTabs code={`in\n>     quote`} />";
    const attr = templateCodeAttribute(source, "in\n  quote");

    restoreMdxExpressionSource(
      {
        type: "root",
        children: [
          {
            type: "blockquote",
            children: [{ type: "mdxJsxFlowElement", attributes: [attr] }],
          },
        ],
      },
      source,
    );

    expect(attributeValue(attr)).toBe("in\n  quote");
    expect(attr.value).toMatchObject({ value: "`in\n  quote`" });
  });
});
