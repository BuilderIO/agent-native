import {
  parse as parseHtmlDocument,
  type DefaultTreeAdapterTypes,
} from "parse5";
import { describe, expect, it } from "vitest";

import {
  agentPlanContentPatchSchema,
  agentPlanContentSchema,
  agentPlanIncrementalContentPatchesSchema,
  applyPlanContentPatches,
  planAuthoringBlockSchema,
  planContentSchema,
  planContentPatchSchema,
  type PlanBlock,
  type PlanContent,
} from "../shared/plan-content.js";
import {
  normalizePlanContent,
  parsePlanContent,
  sanitizeCustomHtml,
  sanitizeDiagramHtml,
  sanitizeStoredPlanHtml,
  serializePlanContent,
} from "./plan-content.js";

const wireframeBlock = (html: string): PlanBlock => ({
  id: "wf",
  type: "wireframe",
  title: "Frame",
  data: { surface: "browser", html },
});

const customHtmlBlock = (html: string, css?: string): PlanBlock => ({
  id: "ch",
  type: "custom-html",
  data: { html, ...(css ? { css } : {}) },
});

const parseWireframeHtml = (html: string) =>
  planContentSchema.safeParse({
    version: 2,
    brief: "x",
    blocks: [wireframeBlock(html)],
  });

const parseCustomHtml = (html: string) =>
  planContentSchema.safeParse({
    version: 2,
    brief: "x",
    blocks: [customHtmlBlock(html)],
  });

describe("wireframe html sanitization (rendered live via dangerouslySetInnerHTML)", () => {
  const rejected = [
    ["script tag", "<div><script>alert(1)</script></div>"],
    ["svg onload", "<svg onload=alert(1)></svg>"],
    ["img onerror", '<img src=x onerror="alert(1)">'],
    ["inline handler", '<div onclick="alert(1)">x</div>'],
    ["iframe", '<iframe src="https://evil.test"></iframe>'],
    ["style tag", "<style>body{display:none}</style>"],
    ["full document", "<!doctype html><html><body>x</body></html>"],
    ["literal javascript: href", '<a href="javascript:alert(1)">x</a>'],
    ["UPPER JAVASCRIPT:", '<a href="JAVASCRIPT:alert(1)">x</a>'],
    ["leading-space javascript:", '<a href=" javascript:alert(1)">x</a>'],
    ["object data", '<object data="javascript:alert(1)"></object>'],
    ["embed", '<embed src="data:text/html,<script>1</script>">'],
    ["srcdoc", '<iframe srcdoc="<script>1</script>"></iframe>'],
    ["base tag", '<base href="//evil.test/">'],
    ["meta refresh", '<meta http-equiv="refresh" content="0;url=//evil">'],
    ["form", '<form action="//evil"><input></form>'],
  ] as const;

  for (const [label, html] of rejected) {
    it(`rejects ${label} in wireframe html`, () => {
      expect(parseWireframeHtml(html).success).toBe(false);
    });
  }

  it("rejects a javascript: url obfuscated with a tab (browsers strip the tab)", () => {
    const payload = '<a href="java\tscript:alert(document.domain)">Click</a>';
    expect(parseWireframeHtml(payload).success).toBe(false);
  });

  it("rejects a javascript: url obfuscated with a newline", () => {
    const payload = '<a href="java\nscript:alert(1)">Click</a>';
    expect(parseWireframeHtml(payload).success).toBe(false);
  });

  it("rejects an HTML-entity-encoded javascript: url", () => {
    const payload = '<a href="&#106;avascript:alert(1)">Click</a>';
    expect(parseWireframeHtml(payload).success).toBe(false);
  });

  it("does not let a tab-obfuscated javascript: url survive into stored content", () => {
    const payload = '<a href="java\tscript:alert(1)">Click</a>';
    const result = parseWireframeHtml(payload);
    if (!result.success) {
      expect(result.success).toBe(false);
      return;
    }
    const stored = JSON.parse(serializePlanContent(result.data));
    const html: string = stored.blocks[0].data.html;
    const collapsed = html.replace(/[\t\n\r]/g, "").toLowerCase();
    expect(collapsed).not.toContain("javascript:");
  });
});

describe("custom-html sanitizer bypasses", () => {
  it("strips obvious script/handler/url vectors (regression of existing behavior)", () => {
    expect(sanitizeCustomHtml("<div>ok<script>alert(1)</script></div>")).toBe(
      "<div>ok</div>",
    );
    expect(sanitizeCustomHtml('<img src="x" onerror="alert(1)">')).toBe(
      '<img src="x">',
    );
    expect(sanitizeCustomHtml('<a href="javascript:alert(1)">x</a>')).toBe(
      "<a>x</a>",
    );
  });

  it("neutralizes an entity-encoded javascript: scheme", () => {
    const out = sanitizeCustomHtml('<a href="&#106;avascript:alert(1)">x</a>');
    const decoded = out.replace(/&#106;/gi, "j").toLowerCase();
    expect(decoded).not.toContain("javascript:");
  });

  it("neutralizes a tab-obfuscated javascript: scheme", () => {
    const out = sanitizeCustomHtml('<a href="java\tscript:alert(1)">x</a>');
    const collapsed = out.replace(/[\t\n\r]/g, "").toLowerCase();
    expect(collapsed).not.toContain("javascript:");
  });

  it("collapses a split-tag script that re-forms after one pass", () => {
    const out = sanitizeCustomHtml(
      "<scr<script></script>ipt>alert(1)</script>",
    );
    expect(out.toLowerCase()).not.toContain("<script");
  });
});

describe("diagram html sanitizer", () => {
  it("preserves inert inline SVG while stripping active content", () => {
    const out = sanitizeDiagramHtml(
      '<div class="diagram-panel"><svg viewBox="0 0 100 40" onload="alert(1)"><path d="M5 20 L95 20" xlink:href="javascript:alert(1)" /><foreignObject><button x-on:click="evil()" @click="evil()" :onclick="evil()">x</button></foreignObject><script>alert(1)</script></svg></div>',
    );

    expect(out).toContain("<svg");
    expect(out).toContain("<path");
    expect(out).not.toMatch(/script|onload|foreignObject|x-on:click|@click/i);
    expect(out.toLowerCase()).not.toContain("javascript:");
  });
});

describe("block html link handling", () => {
  const sanitizers = [
    ["custom html", sanitizeCustomHtml],
    ["diagram", sanitizeDiagramHtml],
  ] as const;

  for (const [label, sanitize] of sanitizers) {
    it(`reads ${label} attributes the way a browser does`, () => {
      expect(
        sanitize('<a/href="&#1;&#106;avascript:run()"/onclick=run()>x</a>'),
      ).toBe("<a>x</a>");
    });

    it(`returns ordinary ${label} markup exactly as authored`, () => {
      const html =
        "<div class='row'><a href='docs/page.html'>Docs &amp; API</a><a href='C:\\decade\\x'>Notes</a><br/><img src=\"/a.png\" ></div>";
      expect(sanitize(html)).toBe(html);
    });
  }
});

describe("resource bounds and DoS protection", () => {
  function nestTabs(depth: number): PlanBlock {
    let block: PlanBlock = {
      id: "leaf",
      type: "rich-text",
      data: { markdown: "x" },
    };
    for (let i = 0; i < depth; i += 1) {
      block = {
        id: `t${i}`,
        type: "tabs",
        data: { tabs: [{ id: `tab${i}`, label: "L", blocks: [block] }] },
      } as PlanBlock;
    }
    return block;
  }

  function nestedTabsJson(depth: number) {
    let json = '{"id":"leaf","type":"rich-text","data":{"markdown":"x"}}';
    for (let i = 0; i < depth; i += 1) {
      json = `{"id":"t${i}","type":"tabs","data":{"tabs":[{"id":"tab${i}","label":"L","blocks":[${json}]}]}}`;
    }
    return `{"version":2,"brief":"x","blocks":[${json}]}`;
  }

  function nestContainer(type: "tabs" | "columns", depth: number): unknown {
    let block: unknown = {
      id: "leaf",
      type: "rich-text",
      data: { markdown: "x" },
    };
    for (let index = 0; index < depth; index += 1) {
      const group =
        type === "tabs"
          ? { id: `tab${index}`, label: "Tab", blocks: [block] }
          : { id: `column${index}`, label: "Column", blocks: [block] };
      block = {
        id: `${type}${index}`,
        type,
        data: { [type]: [group] },
      };
    }
    return block;
  }

  it("does not throw a RangeError on deeply nested tabs (safeParse must stay safe)", () => {
    expect(() =>
      planContentSchema.safeParse({
        version: 2,
        brief: "x",
        blocks: [nestTabs(800)],
      }),
    ).not.toThrow();
  });

  it("bounds all recursive authoring validators for tabs and columns", () => {
    for (const type of ["tabs", "columns"] as const) {
      const block = nestContainer(type, 800);
      const safeParses: Array<() => { success: boolean }> = [
        () => planAuthoringBlockSchema.safeParse(block),
        () => agentPlanContentSchema.safeParse({ version: 2, blocks: [block] }),
        () => planContentPatchSchema.safeParse({ op: "append-block", block }),
        () =>
          agentPlanContentPatchSchema.safeParse({ op: "append-block", block }),
        () =>
          agentPlanIncrementalContentPatchesSchema.safeParse([
            { op: "append-block", block },
          ]),
      ];

      for (const safeParse of safeParses) {
        let success: boolean | undefined;
        expect(() => {
          success = safeParse().success;
        }).not.toThrow();
        expect(success).toBe(false);
      }
    }

    expect(
      planAuthoringBlockSchema.safeParse(nestContainer("tabs", 40)).success,
    ).toBe(true);
    const shallowInvalid = planAuthoringBlockSchema.safeParse({
      id: "tabs",
      type: "tabs",
      data: {
        tabs: [
          {
            id: "tab",
            label: "Tab",
            blocks: [{ id: "questions", type: "question-form", data: {} }],
          },
        ],
      },
    });
    expect(shallowInvalid.success).toBe(false);
    if (!shallowInvalid.success) {
      expect(shallowInvalid.error.issues).toContainEqual(
        expect.objectContaining({
          path: ["data", "tabs", 0, "blocks", 0, "data", "questions"],
        }),
      );
    }
  });

  it("parsePlanContent returns null (never throws) on a deeply nested stored plan", () => {
    const json = nestedTabsJson(2000);
    let out: PlanContent | null = null;
    expect(() => {
      out = parsePlanContent(json);
    }).not.toThrow();
    expect(out).toBeNull();
  });

  it("caps top-level blocks at 200", () => {
    const blocks = Array.from({ length: 201 }, (_, i) => ({
      id: `b${i}`,
      type: "rich-text" as const,
      data: { markdown: "x" },
    }));
    expect(
      planContentSchema.safeParse({ version: 2, brief: "x", blocks }).success,
    ).toBe(false);
  });

  it("caps wireframe tree node count", () => {
    const children = Array.from({ length: 401 }, (_, i) => ({
      el: "box" as const,
      id: `n${i}`,
    }));
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [
        {
          id: "wf",
          type: "wireframe",
          data: {
            surface: "desktop",
            screen: [{ el: "screen", children }],
          },
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("caps wireframe tree depth", () => {
    let node: Record<string, unknown> = { el: "box" };
    for (let i = 0; i < 12; i += 1) node = { el: "box", children: [node] };
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [
        {
          id: "wf",
          type: "wireframe",
          data: { surface: "desktop", screen: [node] },
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an over-long rich-text markdown body", () => {
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [
        { id: "b", type: "rich-text", data: { markdown: "x".repeat(100_001) } },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects wireframe html longer than its 40k cap", () => {
    expect(parseWireframeHtml(`<p>${"a".repeat(40_001)}</p>`).success).toBe(
      false,
    );
  });
});

describe("structural validation", () => {
  it("rejects an unknown surface enum", () => {
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [
        {
          id: "wf",
          type: "wireframe",
          data: { surface: "hologram", screen: [] },
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown block type", () => {
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [{ id: "b", type: "wat", data: {} }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown wireframe kit element name", () => {
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [
        {
          id: "wf",
          type: "wireframe",
          data: { surface: "desktop", screen: [{ el: "blink", text: "x" }] },
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an empty block id and an over-long id", () => {
    expect(
      planContentSchema.safeParse({
        version: 2,
        brief: "x",
        blocks: [{ id: "", type: "rich-text", data: { markdown: "x" } }],
      }).success,
    ).toBe(false);
    expect(
      planContentSchema.safeParse({
        version: 2,
        brief: "x",
        blocks: [
          { id: "z".repeat(121), type: "rich-text", data: { markdown: "x" } },
        ],
      }).success,
    ).toBe(false);
  });

  it("rejects a diagram block without html or nodes", () => {
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [{ id: "d", type: "diagram", data: { nodes: [], edges: [] } }],
    });
    expect(result.success).toBe(false);
  });

  it("accepts a diagram block with local html/svg and no legacy nodes", () => {
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [
        {
          id: "d",
          type: "diagram",
          data: {
            html: '<div class="diagram-panel"><svg viewBox="0 0 100 40"><path d="M5 20 L95 20" /></svg></div>',
            css: ".diagram-panel { padding: 12px; }",
            caption: "Policy owns the unstable branch.",
          },
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects an image block with neither assetId nor url", () => {
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [{ id: "img", type: "image", data: { alt: "x" } }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an image block with a non-url url", () => {
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [
        { id: "img", type: "image", data: { alt: "x", url: "not a url" } },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects a titled artboard with no interior wireframe content", () => {
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      canvas: { frames: [{ id: "f", label: "Empty frame" }] },
      blocks: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects duplicate top-level block ids", () => {
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [
        { id: "dup", type: "rich-text", data: { markdown: "a" } },
        { id: "dup", type: "rich-text", data: { markdown: "b" } },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects a duplicate block id nested inside a tab", () => {
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [
        { id: "dup", type: "rich-text", data: { markdown: "a" } },
        {
          id: "wrap",
          type: "tabs",
          data: {
            tabs: [
              {
                id: "t",
                label: "L",
                blocks: [
                  { id: "dup", type: "rich-text", data: { markdown: "b" } },
                ],
              },
            ],
          },
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects a content version below the minimum", () => {
    expect(
      planContentSchema.safeParse({ version: 0, brief: "x", blocks: [] })
        .success,
    ).toBe(false);
  });

  it("rejects non-finite artboard coordinates", () => {
    expect(
      planContentSchema.safeParse({
        version: 2,
        brief: "x",
        canvas: {
          frames: [{ id: "f", label: "L", blockId: "b", x: Infinity }],
        },
        blocks: [],
      }).success,
    ).toBe(false);
  });

  it("rejects a wireframe data object with unknown extra keys (strict)", () => {
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [
        {
          id: "wf",
          type: "wireframe",
          data: { surface: "desktop", screen: [], evil: "x" },
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects a region (legacy) wireframe shape in a visual-question option preview", () => {
    const result = planContentSchema.safeParse({
      version: 2,
      brief: "x",
      blocks: [
        {
          id: "vq",
          type: "visual-questions",
          data: {
            questions: [
              {
                id: "q",
                title: "T",
                mode: "single",
                options: [
                  {
                    id: "o",
                    label: "L",
                    wireframe: { viewport: "desktop", regions: [] },
                  },
                ],
              },
            ],
          },
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe("patch surface stays safe", () => {
  const baseCustomHtml = (): PlanContent =>
    planContentSchema.parse({
      version: 2,
      brief: "x",
      blocks: [customHtmlBlock("<div>ok</div>")],
    });

  it("rejects smuggling a <script> through update-block raw data merge", () => {
    expect(() =>
      applyPlanContentPatches(baseCustomHtml(), [
        {
          op: "update-block",
          blockId: "ch",
          patch: { data: { html: "<script>alert(1)</script>" } },
        },
      ]),
    ).toThrow();
  });

  it("rejects mutating a wireframe surface to an invalid enum via update-block", () => {
    const wf = planContentSchema.parse({
      version: 2,
      brief: "x",
      blocks: [
        {
          id: "wf",
          type: "wireframe",
          data: { surface: "desktop", screen: [{ el: "title", text: "x" }] },
        },
      ],
    });
    expect(() =>
      applyPlanContentPatches(wf, [
        {
          op: "update-block",
          blockId: "wf",
          patch: { data: { surface: "x" } },
        },
      ]),
    ).toThrow();
  });

  it("rejects canvas frames that reference removed wireframe blocks", () => {
    expect(() =>
      planContentSchema.parse({
        version: 2,
        brief: "x",
        canvas: {
          frames: [
            {
              id: "frame-1",
              label: "Option 1",
              blockId: "removed-wireframe",
            },
          ],
        },
        blocks: [],
      }),
    ).toThrow(/missing or non-wireframe block/i);
  });

  it("does not let patch-wireframe-html inject a tab-obfuscated javascript: url", () => {
    const wf = planContentSchema.parse({
      version: 2,
      brief: "x",
      blocks: [wireframeBlock("<div>PLACEHOLDER</div>")],
    });
    let threw = false;
    let storedHtml = "";
    try {
      const next = applyPlanContentPatches(wf, [
        {
          op: "patch-wireframe-html",
          blockId: "wf",
          edits: [
            {
              find: "PLACEHOLDER",
              replace: '<a href="java\tscript:alert(1)">x</a>',
            },
          ],
        },
      ]);
      const block = next.blocks[0];
      if (block?.type === "wireframe") storedHtml = block.data.html ?? "";
    } catch {
      threw = true;
    }
    const collapsed = storedHtml.replace(/[\t\n\r]/g, "").toLowerCase();
    expect(threw || !collapsed.includes("javascript:")).toBe(true);
  });

  it("rejects a replacement that smuggles a script tag through patch-wireframe-html", () => {
    const wf = planContentSchema.parse({
      version: 2,
      brief: "x",
      blocks: [wireframeBlock("<div>x</div>")],
    });
    expect(() =>
      applyPlanContentPatches(wf, [
        {
          op: "patch-wireframe-html",
          blockId: "wf",
          edits: [{ find: "x", replace: "<script>alert(1)</script>" }],
        },
      ]),
    ).toThrow();
  });

  it("throws on update-wireframe-node against a missing node id", () => {
    const wf = planContentSchema.parse({
      version: 2,
      brief: "x",
      blocks: [
        {
          id: "wf",
          type: "wireframe",
          data: {
            surface: "desktop",
            screen: [{ id: "a", el: "title", text: "x" }],
          },
        },
      ],
    });
    expect(() =>
      applyPlanContentPatches(wf, [
        {
          op: "update-wireframe-node",
          blockId: "wf",
          nodeId: "ghost",
          patch: { text: "y" },
        },
      ]),
    ).toThrow(/not found/i);
  });

  it("throws when targeting a non-wireframe block with a wireframe patch", () => {
    const content = planContentSchema.parse({
      version: 2,
      brief: "x",
      blocks: [{ id: "rt", type: "rich-text", data: { markdown: "x" } }],
    });
    expect(() =>
      applyPlanContentPatches(content, [
        {
          op: "patch-wireframe-html",
          blockId: "rt",
          edits: [{ find: "x", replace: "y" }],
        },
      ]),
    ).toThrow();
  });

  it("re-runs custom-html sanitization on append-block so a fragment is cleaned", () => {
    const content = planContentSchema.parse({
      version: 2,
      brief: "x",
      blocks: [{ id: "rt", type: "rich-text", data: { markdown: "x" } }],
    });
    const next = applyPlanContentPatches(content, [
      {
        op: "append-block",
        block: customHtmlBlock("<button class='cta'>Go</button>"),
      },
    ]);
    const stored = JSON.parse(serializePlanContent(next));
    const ch = stored.blocks.find((b: { id: string }) => b.id === "ch");
    expect(ch?.data.html).not.toMatch(/<style/i);
  });
});

describe("parse and migration robustness", () => {
  it("returns null on malformed JSON, html, and empty inputs", () => {
    expect(parsePlanContent("{not json")).toBeNull();
    expect(parsePlanContent("")).toBeNull();
    expect(parsePlanContent(null)).toBeNull();
    expect(parsePlanContent("<!doctype html><html></html>")).toBeNull();
  });

  it("returns null (does not throw) on JSON that fails validation", () => {
    let out: PlanContent | null = null;
    expect(() => {
      out = parsePlanContent(JSON.stringify({ version: 2, blocks: "nope" }));
    }).not.toThrow();
    expect(out).toBeNull();
  });

  it("decodes a Buffer-stored content body instead of dropping it", () => {
    const json = JSON.stringify({
      version: 2,
      title: "Buffered",
      brief: "x",
      blocks: [{ id: "b", type: "rich-text", data: { markdown: "kept" } }],
    });
    const buffer = new TextEncoder().encode(json);
    const parsed = parsePlanContent(buffer);
    expect(parsed?.title).toBe("Buffered");
    expect(parsed?.blocks).toHaveLength(1);
  });

  it("normalizes (and rejects unsafe) content through normalizePlanContent", () => {
    expect(
      normalizePlanContent({
        version: 2,
        brief: "x",
        blocks: [customHtmlBlock("<div>ok</div>")],
      }),
    ).not.toBeNull();
    expect(() =>
      normalizePlanContent({
        version: 2,
        brief: "x",
        blocks: [customHtmlBlock("<script>alert(1)</script>")],
      } as never),
    ).toThrow();
  });
});

function elementNames(html: string): string[] {
  const names: string[] = [];
  const visit = (node: DefaultTreeAdapterTypes.ParentNode) => {
    for (const child of node.childNodes) {
      if (!("tagName" in child)) continue;
      names.push(child.tagName.toLowerCase());
      visit(child);
    }
  };
  visit(parseHtmlDocument(html));
  return names;
}

describe("sanitizeStoredPlanHtml (legacy full-document escape hatch)", () => {
  it("strips script execution while preserving document structure and styling", () => {
    const doc = [
      "<!doctype html>",
      "<html><head>",
      "<style>.brand{color:var(--accent)}</style>",
      '<link rel="stylesheet" href="https://cdn.example.com/app.css" />',
      "</head><body>",
      '<h1 class="brand">Imported plan</h1>',
      '<img src="https://cdn.example.com/logo.png" alt="logo" />',
      "<script>document.cookie</script>",
      '<button onclick="steal()">x</button>',
      '<a href="javascript:alert(1)">link</a>',
      "</body></html>",
    ].join("\n");

    const out = sanitizeStoredPlanHtml(doc);

    expect(out).not.toContain("<script");
    expect(out).not.toContain("onclick");
    expect(out).not.toMatch(/javascript:/i);

    expect(out).toContain("<html");
    expect(out).toContain("<style>");
    expect(out).toContain("<link");
    expect(out).toContain("https://cdn.example.com/logo.png");
    expect(out).toContain('class="brand"');
  });

  it("removes active-embedding elements (iframe/object/embed)", () => {
    const out = sanitizeStoredPlanHtml(
      '<div><iframe src="https://evil.example"></iframe>' +
        '<object data="x.swf"></object><embed src="y" /></div>',
    );
    expect(out).not.toContain("<iframe");
    expect(out).not.toContain("<object");
    expect(out).not.toContain("<embed");
    expect(out).toContain("<div>");
  });

  it("drops animation value lists with an unsafe entry", () => {
    const out = sanitizeStoredPlanHtml(
      '<svg><a><animate attributeName="href" values="https://example.test/;  javascript:run()"/>' +
        '<animate attributeName="href" values="https://example.test/a;https://example.test/b"/></a></svg>',
    );
    expect(out.toLowerCase()).not.toContain("javascript:");
    expect(out).toContain(
      'values="https://example.test/a;https://example.test/b"',
    );
  });

  it("removes base and form elements", () => {
    const out = sanitizeStoredPlanHtml(
      '<html><head><base href="https://other.example/"></head><body>' +
        '<form action="https://other.example/collect"><input name="note"><p>Notes</p></form>' +
        '<a href="next.html">Next</a></body></html>',
    );
    expect(elementNames(out)).not.toContain("base");
    expect(elementNames(out)).not.toContain("form");
    expect(out).not.toContain("other.example");
    expect(out).toContain('<a href="next.html">Next</a>');
  });

  it("drops event handlers the source-text patterns missed", () => {
    const out = sanitizeStoredPlanHtml(
      [
        "<svg/onload=run()>",
        "<img src=x/onerror=run()>",
        "<details open ontoggle=run()>",
        '<svg><a><animate attributeName="href" values="javascript:run()"/></a></svg>',
        '<math><mtext><table><mglyph><style><img src=x onerror="run()">',
        "<template><img src=x onerror=run()></template>",
        '<meta http-equiv="refresh" content="0;url=https://example.test">',
      ].join(""),
    );
    expect(out.toLowerCase()).not.toMatch(
      /\son[a-z]+=|javascript:|<math|refresh/,
    );
    expect(out).toContain("<details open=");
    expect(out).toContain("<svg>");
  });

  it("returns the same document when sanitized again", () => {
    const once = sanitizeStoredPlanHtml(
      '<!doctype html><html><body><h1 class="brand">Plan</h1><img src=x/onerror=run()></body></html>',
    );
    expect(sanitizeStoredPlanHtml(once)).toBe(once);
  });

  it("collapses nested/sequential script wrappers", () => {
    const out = sanitizeStoredPlanHtml(
      "<scr<script></script>ipt>alert(1)</script>",
    );
    expect(elementNames(out)).not.toContain("script");
  });
});
