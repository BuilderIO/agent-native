// @vitest-environment happy-dom
import {
  sanitizeDiagramHtml,
  sanitizeWireframeCss,
  sanitizeWireframeHtml,
  scopeDesignCss,
} from "@agent-native/toolkit/app/blocks";
import { describe, it, expect } from "vitest";

describe("sanitizeWireframeHtml", () => {
  it("drops <script> elements", () => {
    const out = sanitizeWireframeHtml(
      "<div>ok<script>window.x=1</script></div>",
    );
    expect(out).not.toMatch(/<script/i);
    expect(out).toContain("ok");
  });

  it("strips on* event handlers (img onerror)", () => {
    const out = sanitizeWireframeHtml('<img src="x" onerror="window.x=1">');
    expect(out).not.toMatch(/onerror/i);
  });

  it("removes a plain javascript: href", () => {
    const out = sanitizeWireframeHtml('<a href="javascript:alert(1)">x</a>');
    expect(out.toLowerCase()).not.toContain("javascript:");
    expect(out).toContain(">x<");
  });

  it("removes a TAB-obfuscated java\\tscript: href", () => {
    const out = sanitizeWireframeHtml('<a href="java\tscript:alert(1)">x</a>');
    expect(out.toLowerCase()).not.toContain("script:");
  });

  it("removes an HTML-entity-obfuscated &#106;avascript: href", () => {
    const out = sanitizeWireframeHtml(
      '<a href="&#106;avascript:alert(1)">x</a>',
    );
    expect(out.toLowerCase()).not.toContain("javascript:");
  });

  it("removes a vbscript: href", () => {
    const out = sanitizeWireframeHtml('<a href="vbscript:msgbox(1)">x</a>');
    expect(out.toLowerCase()).not.toContain("vbscript:");
  });

  it("drops <iframe> / <object> / <embed>", () => {
    const out = sanitizeWireframeHtml(
      '<iframe src="https://evil"></iframe><object data="x"></object><embed src="x">safe',
    );
    expect(out).not.toMatch(/<iframe|<object|<embed/i);
    expect(out).toContain("safe");
  });

  it("strips inline style with expression()/javascript:", () => {
    const out = sanitizeWireframeHtml(
      '<div style="width:expression(alert(1))">x</div>',
    );
    expect(out.toLowerCase()).not.toContain("expression(");
  });

  it("blocks data:text/html but keeps data:image/png", () => {
    const html = sanitizeWireframeHtml(
      '<img src="data:image/png;base64,AAAA"><a href="data:text/html,<script>1</script>">l</a>',
    );
    expect(html).toContain("data:image/png");
    expect(html.toLowerCase()).not.toContain("data:text/html");
  });

  it("preserves safe content + safe links + classes", () => {
    const out = sanitizeWireframeHtml(
      '<div class="wf-card"><a href="https://example.com">go</a><p>hello</p></div>',
    );
    expect(out).toContain("https://example.com");
    expect(out).toContain("hello");
    expect(out).toContain('class="wf-card"');
  });

  it("resolves link addresses the way a browser does", () => {
    const out = sanitizeWireframeHtml(
      '<a href="\u0001javascript:run()">one</a><a href="docs/page.html">two</a><a href="../up?q=1#part">three</a><a href="mailto:team@example.com">four</a>',
    );
    expect(out.toLowerCase()).not.toContain("javascript:");
    expect(out).toContain('href="docs/page.html"');
    expect(out).toContain('href="../up?q=1#part"');
    expect(out).toContain('href="mailto:team@example.com"');
  });

  it("strips theme-breaking Tailwind color and shadow classes from wireframes", () => {
    const out = sanitizeWireframeHtml(
      '<section class="bg-white text-zinc-950 shadow-xl flex gap-3 wf-card hover:bg-slate-800"><p class="text-sm text-slate-400">copy</p></section>',
    );

    expect(out).not.toContain("bg-white");
    expect(out).not.toContain("text-zinc-950");
    expect(out).not.toContain("shadow-xl");
    expect(out).not.toContain("hover:bg-slate-800");
    expect(out).not.toContain("text-slate-400");
    expect(out).toContain("flex");
    expect(out).toContain("gap-3");
    expect(out).toContain("wf-card");
    expect(out).toContain("text-sm");
  });

  it("preserves Tailwind theme classes when a design surface opts in", () => {
    const out = sanitizeWireframeHtml(
      '<section class="bg-white text-zinc-950 shadow-xl">Design</section>',
      { preserveThemeClasses: true },
    );

    expect(out).toContain("bg-white");
    expect(out).toContain("text-zinc-950");
    expect(out).toContain("shadow-xl");
  });

  it("preserves safe prototype runtime directives", () => {
    const out = sanitizeWireframeHtml(
      `<div x-data="{ draft: '', todos: [] }"><input x-model="draft" @keydown.enter="todos.push({ text: draft })"><button x-on:click="draft = ''" :class="{ primary: draft }" x-show="draft">Add</button></div>`,
    );

    expect(out).toContain("x-data");
    expect(out).toContain("x-model");
    expect(out).toContain("@keydown.enter");
    expect(out).toContain("x-on:click");
    expect(out).toContain(":class");
    expect(out).toContain("x-show");
  });

  it("handles empty / undefined", () => {
    expect(sanitizeWireframeHtml(undefined)).toBe("");
    expect(sanitizeWireframeHtml("")).toBe("");
  });
});

describe("sanitizeDiagramHtml", () => {
  it("preserves inert inline SVG for architecture diagrams", () => {
    const out = sanitizeDiagramHtml(
      '<svg viewBox="0 0 100 50" role="img"><defs><marker id="arrow"></marker></defs><path d="M10 10 L90 40" marker-end="url(#arrow)"></path><text x="12" y="16">route policy</text></svg>',
    );

    expect(out).toContain("<svg");
    expect(out).toMatch(/viewbox/i);
    expect(out).toContain("<path");
    expect(out).toContain("route policy");
  });

  it("strips script, event bindings, unsafe URLs, and foreignObject", () => {
    const out = sanitizeDiagramHtml(
      '<svg onload="alert(1)"><script>alert(1)</script><foreignObject><button x-on:click="evil()" @click="evil()" :onclick="evil()">x</button></foreignObject><a href="javascript:alert(1)">bad</a></svg>',
    );

    expect(out).not.toMatch(/script|onload|x-on:click|@click|:onclick/i);
    expect(out).not.toMatch(/foreignObject/i);
    expect(out.toLowerCase()).not.toContain("javascript:");
  });
});

describe("sanitizeDiagramHtml animation", () => {
  it("keeps drawing animations and leaves link targets fixed", () => {
    const out = sanitizeDiagramHtml(
      '<svg><a href="https://example.com"><set attributeName="href" to="https://example.com/other"></set><path d="M0 0 L9 9"><animate attributeName="stroke-dashoffset" from="10" to="0" dur="1s"></animate></path></a></svg>',
    );
    expect(out).toContain("https://example.com");
    expect(out).not.toContain("https://example.com/other");
    expect(out).toContain("stroke-dashoffset");
  });
});

describe("sanitizeWireframeCss", () => {
  it("drops dangerous CSS while keeping safe design rules", () => {
    const out = sanitizeWireframeCss(`
@import url("https://example.com/theme.css");
@font-face { font-family: Leaky; src: url(https://example.com/leaky.woff2); }
@keyframes pulse { from { opacity: 0; } to { opacity: 1; } }
.card { color: #111; }
.bad { background: url(javascript:alert(1)); }
.icon { background: url(data:image/svg+xml,<svg></svg>); }
.safe { border-radius: 10px; }
`);

    expect(out).not.toContain("@import");
    expect(out).not.toContain("@font-face");
    expect(out).not.toContain("@keyframes");
    expect(out).not.toContain("javascript");
    expect(out).not.toContain("image/svg+xml");
    expect(out).toContain(".card { color: #111; }");
    expect(out).toContain(".safe { border-radius: 10px; }");
  });

  it("drops CSS escape obfuscation and viewport-trapping declarations", () => {
    const out = sanitizeWireframeCss(String.raw`
.\69 mportant { color: #111; }
@\69mport url("https://example.com/theme.css");
.bad-url { background: url("\\6a avascript:alert(1)"); }
.fixed { position: fixed; inset: 0; }
.sticky { position: sticky; top: 0; }
.stack { z-index: 100000; }
.safe { color: #0f172a; }
`);

    expect(out).not.toMatch(/@\\?69?mport|javascript|position:\s*fixed/i);
    expect(out).not.toContain("position: sticky");
    expect(out).not.toContain("100000");
    expect(out).toContain(".safe { color: #0f172a; }");
  });
});

describe("scopeDesignCss", () => {
  it("scopes element and class selectors to one design artboard", () => {
    const scope = '[data-plan-design-scope="abc"]';
    const out = scopeDesignCss(
      '.hero, body, :root { color: #111; }\n[data-plan-design-scope="abc"] .pill { color: red; }',
      scope,
    );

    expect(out).toContain(`${scope} .hero`);
    expect(out).toContain(`${scope} { color: #111; }`);
    expect(out).toContain(`${scope} .pill { color: red; }`);
    expect(out).not.toContain(`${scope} ${scope} .pill`);
  });

  it("scopes selectors nested inside media queries", () => {
    const scope = '[data-plan-design-scope="responsive"]';
    const out = scopeDesignCss(
      "@media (max-width: 640px) { .hero, body { padding: 12px; } }",
      scope,
    );

    expect(out).toContain("@media (max-width: 640px) {");
    expect(out).toContain(`${scope} .hero`);
    expect(out).toContain(`${scope} { padding: 12px; }`);
    expect(out).not.toContain("{ .hero");
  });

  it("keeps commas inside pseudo-class arguments and attribute selectors", () => {
    const scope = '[data-plan-design-scope="selectors"]';
    const out = scopeDesignCss(
      ':is(.primary, .secondary), [data-label="A,B"] { color: #111; }',
      scope,
    );

    expect(out).toContain(`${scope} :is(.primary, .secondary)`);
    expect(out).toContain(`${scope} [data-label="A,B"]`);
    expect(out).not.toContain(`, ${scope} .secondary)`);
    expect(out).not.toContain(`A, ${scope} B`);
  });
});
