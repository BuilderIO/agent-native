import { describe, expect, it } from "vitest";

import { slugifyHeading } from "./heading-slug";
import {
  renderMarkdownToHtml,
  resolveRenderedMarkdownHtml,
  resolveCodeBlockLanguage,
} from "./MarkdownRenderer";

describe("renderMarkdownToHtml", () => {
  it("escapes raw HTML instead of rendering it", () => {
    const html = renderMarkdownToHtml('<img src=x onerror="alert(1)">');

    expect(html).toContain("&lt;img");
    expect(html).not.toContain("<img");
  });

  it("keeps legacy empty anchors as invisible fragment targets", () => {
    const html = renderMarkdownToHtml('<a id="legacy-section"></a>');

    expect(html).toContain('<span id="legacy-section"></span>');
    expect(html).not.toContain("&lt;a");
  });

  it("gives a heading the id its link in the contents list uses", () => {
    for (const heading of [
      "What's next",
      "Privacy & data",
      'The "Always allow" button',
      "`<DocsLink>` and `a > b`",
    ])
      expect(renderMarkdownToHtml(`## ${heading}`)).toContain(
        `<h2 id="${slugifyHeading(heading.replaceAll("`", ""))}">`,
      );
    expect(slugifyHeading("What's next")).toBe("whats-next");
  });

  it("drops unsafe markdown link and image URLs", () => {
    const html = renderMarkdownToHtml(
      "[run](javascript:alert(1)) ![bad](javascript:alert(1)) [encoded](javascript&#58;alert(1))",
    );

    expect(html).toContain("run");
    expect(html).toContain("encoded");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("javascript&#58;");
    expect(html).not.toContain("<img");
  });

  it("canonicalizes same-site links and isolates external tabs", () => {
    const html = renderMarkdownToHtml(
      "[docs](/docs) [policy](/legal/takedown) [site](https://x.test)",
      "es-ES",
    );

    expect(html).toContain('<a href="/es-es/docs/">docs</a>');
    expect(html).toContain('<a href="/es-es/legal/takedown/">policy</a>');
    expect(html).toContain(
      '<a href="https://x.test" target="_blank" rel="noopener noreferrer">site</a>',
    );
  });

  it("keeps local links, fragments and native schemes in place", () => {
    const html = renderMarkdownToHtml(
      "[local](https://www.agent-native.com/docs/) [part](#part) [email](mailto:a@example.org)",
    );
    expect(html).not.toContain('target="_blank"');
  });

  it("renders known docs images with reserved dimensions", () => {
    const html = renderMarkdownToHtml("![Mail inbox](/screenshots/mail.png)");

    expect(html).toContain('class="docs-image-frame"');
    expect(html).toContain("aspect-ratio: 1400 / 710");
    expect(html).toContain('class="docs-image"');
    expect(html).toContain('width="1400"');
    expect(html).toContain('height="710"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
  });

  it("renders Builder CDN images as responsive WebP", () => {
    const source =
      "https://cdn.builder.io/api/v1/image/assets%2Fspace%2Fasset-id";
    const html = renderMarkdownToHtml(`![Builder image](${source})`);

    expect(html).toContain(`${source}?format=webp&amp;width=800`);
    expect(html).toContain(`${source}?format=webp&amp;width=240 240w`);
    expect(html).toContain(`${source}?format=webp&amp;width=1200 1200w`);
    expect(html).toContain(`${source}?format=webp&amp;width=2400 2400w`);
    expect(html).not.toContain(" sizes=");
    expect(html).not.toContain(`src="${source}"`);
  });

  it("infers markdown highlighting for generic markdown-like snippets", () => {
    const html = renderMarkdownToHtml(`
\`\`\`text
<!-- context/company.md -->

# Company

- Company: Example Co
- Product: Agent-Native workspace for internal teams
\`\`\`
`);

    expect(html).toContain('class="language-markdown"');
    expect(html).not.toContain('class="language-text"');
  });

  it("infers useful languages for bare code fences", () => {
    expect(resolveCodeBlockLanguage(undefined, "pnpm test")).toBe("bash");
    expect(resolveCodeBlockLanguage(undefined, '{"ok": true}')).toBe("json");
    expect(
      resolveCodeBlockLanguage(undefined, "import { z } from 'zod';"),
    ).toBe("typescript");
  });

  it("normalizes explicit language aliases and metadata", () => {
    expect(resolveCodeBlockLanguage("md", "# Docs")).toBe("markdown");
    expect(
      resolveCodeBlockLanguage('ts title="example.ts"', "const x = 1"),
    ).toBe("typescript");
    expect(
      resolveCodeBlockLanguage("yaml maxLines=12", "services:\n  app:"),
    ).toBe("yaml");
  });

  it("collapses long code fences by default", () => {
    const code = Array.from(
      { length: 32 },
      (_, index) => `line ${index + 1}`,
    ).join("\n");
    const html = renderMarkdownToHtml(`\`\`\`text\n${code}\n\`\`\``);

    expect(html).toContain('data-collapsed="true"');
    expect(html).toContain('data-code-max-lines="17"');
    expect(html).toContain("Show 15 more lines");
  });

  it("renders a filename label bar for fences with a filename attribute", () => {
    const html = renderMarkdownToHtml(
      '```ts filename="actions/foo.ts"\nexport const foo = 1;\n```',
    );

    expect(html).toContain('data-filename="true"');
    expect(html).toContain('class="code-block-filename"');
    expect(html).toContain("actions/foo.ts");
    expect(html).toContain('class="language-typescript"');
  });

  it("supports bare (unquoted) filename attribute values", () => {
    const html = renderMarkdownToHtml(
      "```bash filename=scripts/setup.sh\necho hi\n```",
    );

    expect(html).toContain("scripts/setup.sh");
    expect(html).toContain('class="code-block-filename"');
  });

  it("omits the filename bar when no filename attribute is present", () => {
    const html = renderMarkdownToHtml("```ts\nconst x = 1;\n```");

    expect(html).not.toContain("code-block-filename");
    expect(html).not.toContain('data-filename="true"');
  });

  it("does not confuse filename with the language token", () => {
    expect(
      resolveCodeBlockLanguage('tsx filename="app/root.tsx"', "const x = 1"),
    ).toBe("tsx");
  });

  it("supports per-fence max line overrides and showAll", () => {
    const code = Array.from(
      { length: 12 },
      (_, index) => `line ${index + 1}`,
    ).join("\n");

    const collapsed = renderMarkdownToHtml(
      `\`\`\`bash maxLines=5\n${code}\n\`\`\``,
    );
    const expanded = renderMarkdownToHtml(
      `\`\`\`bash showAll\n${code}\n\`\`\``,
    );

    expect(collapsed).toContain('data-code-max-lines="5"');
    expect(collapsed).toContain("Show 7 more lines");
    expect(expanded).not.toContain("code-block-toggle");
  });
});

describe("resolveRenderedMarkdownHtml", () => {
  it("ignores highlighted HTML generated for a previous markdown render", () => {
    expect(
      resolveRenderedMarkdownHtml('<h2 id="second">Second</h2>', {
        sourceHtml: '<h2 id="first">First</h2>',
        html: '<h2 id="first" class="highlighted">First</h2>',
      }),
    ).toBe('<h2 id="second">Second</h2>');
  });
});
