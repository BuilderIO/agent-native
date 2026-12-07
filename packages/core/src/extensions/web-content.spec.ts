import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const html = `<!doctype html><html><head><title>Example</title></head><body>
  <article><h1>Story title</h1><p>Readable content.</p><script>unsafe()</script></article>
</body></html>`;
const appShell =
  "<!doctype html><html><body><div id='root'></div>" +
  "<script src='/app.js'></script></body></html>";
const emptyStructuredOutput = [
  ["links", "(none)"],
  ["metadata", '{\n  "contentType": "text/html"\n}'],
] as const;

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.doUnmock("linkedom/worker");
  vi.doUnmock("turndown");
  vi.resetModules();
});

describe("processWebContent", () => {
  it("keeps HTML extraction output while loading its parsers on demand", async () => {
    const { processWebContent } = await import("./web-content.js");
    const result = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "markdown",
    });

    expect(result.title).toBe("Example");
    expect(result.content).toContain("# Story title");
    expect(result.content).toContain("Readable content.");
    expect(result.content).not.toContain("unsafe");
  });

  it("does not load HTML parser peers when the raw body is requested", async () => {
    vi.doMock("linkedom/worker", () => {
      throw new Error("The HTML parser should not be loaded.");
    });
    const { processWebContent } = await import("./web-content.js");

    await expect(
      processWebContent({
        url: "https://example.com/story",
        body: html,
        contentType: "text/html",
        responseMode: "raw",
      }),
    ).resolves.toMatchObject({ content: html });
  });

  it.each([
    "Access denied",
    "(response too large - 1200009 bytes, max 1048576)",
  ])("keeps an HTML-labeled text response readable: %s", async (body) => {
    const { processWebContent } = await import("./web-content.js");

    await expect(
      processWebContent({
        url: "https://example.com/",
        body,
        contentType: "text/html",
      }),
    ).resolves.toMatchObject({ content: body });
  });

  it("labels an empty HTML response instead of returning an empty result", async () => {
    const { processWebContent } = await import("./web-content.js");

    await expect(
      processWebContent({
        url: "https://example.com/",
        body: "",
        contentType: "text/html",
      }),
    ).resolves.toMatchObject({ content: "(empty response body)" });
  });

  it("propagates unrelated HTML extraction failures", async () => {
    vi.doMock("linkedom/worker", () => ({
      parseHTML: () => {
        throw new Error("Optional peer linkedom is not installed.");
      },
    }));
    const { processWebContent } = await import("./web-content.js");

    await expect(
      processWebContent({
        url: "https://example.com/",
        body: "Access denied",
        contentType: "text/html",
      }),
    ).rejects.toThrow("Optional peer linkedom is not installed.");
  });

  it.each(["links", "metadata"] as const)(
    "preserves the raw body when HTML parser rejection leaves %s mode without extraction",
    async (responseMode) => {
      vi.doMock("linkedom/worker", () => ({
        parseHTML: () => {
          throw new Error(
            "Cannot destructure property 'firstElementChild' of 'documentElement' as it is null.",
          );
        },
      }));
      const { processWebContent, formatWebContentResult } =
        await import("./web-content.js");

      const result = await processWebContent({
        url: "https://example.com/",
        body: "Access denied",
        contentType: "text/html",
        responseMode,
      });

      expect(result).toMatchObject({ content: "Access denied" });
      const formatted = formatWebContentResult(result);
      expect(formatted).toContain("Access denied");
      expect(formatted).not.toContain("showing extracted text");
      if (responseMode === "links") {
        expect(result.links).toBeUndefined();
        expect(formatted).toContain("Links unavailable.");
        expect(formatted).not.toContain("(none)");
      }
    },
  );

  it.each(emptyStructuredOutput)(
    "keeps %s mode to its own fields when a parsed page has no visible text",
    async (responseMode, expected) => {
      const { processWebContent, formatWebContentResult } =
        await import("./web-content.js");

      const result = await processWebContent({
        url: "https://example.com/app",
        body: appShell,
        contentType: "text/html",
        responseMode,
      });

      expect(result.content).toBeUndefined();
      expect(result.rawBodyFallback).toBeUndefined();
      expect(formatWebContentResult(result)).toBe(expected);
    },
  );

  it.each(emptyStructuredOutput)(
    "adds no Markdown notice to %s mode on a page with no visible text when Turndown is missing",
    async (responseMode, expected) => {
      vi.doMock("turndown", () => {
        const error = new Error("Cannot find module 'turndown'");
        (error as Error & { code: string }).code = "ERR_MODULE_NOT_FOUND";
        throw error;
      });
      const { processWebContent, formatWebContentResult } =
        await import("./web-content.js");

      const result = await processWebContent({
        url: "https://example.com/app",
        body: appShell,
        contentType: "text/html",
        responseMode,
        search: { query: "root" },
      });

      expect(result.markdownUnavailable).toBe(true);
      expect(formatWebContentResult(result)).toBe(expected);
    },
  );

  it("notes raw HTML only where it is shown when the HTML parser rejects the page", async () => {
    vi.doMock("linkedom/worker", () => ({
      parseHTML: () => {
        throw new Error(
          "Cannot destructure property 'firstElementChild' of 'documentElement' as it is null.",
        );
      },
    }));
    const { processWebContent, formatWebContentResult } =
      await import("./web-content.js");
    const body = "<frameset><frame src='/main'></frameset>";

    const markdown = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "markdown",
    });
    const raw = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "raw",
      search: { query: "frame" },
    });
    const unboundedMatches = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "matches",
      search: { query: "absent-token" },
      maxChars: null,
    });

    expect(unboundedMatches.content).toBeUndefined();
    expect(unboundedMatches.rawBodyFallback).toBeUndefined();
    expect(formatWebContentResult(unboundedMatches)).toBe(
      "Matches: 0 shown of 0 [source: raw]",
    );
    expect(markdown).toMatchObject({
      content: body,
      rawBodyFallback: true,
      markdownUnavailable: true,
    });
    expect(formatWebContentResult(markdown)).toBe(
      `${body}\n\nMarkdown conversion unavailable; showing raw HTML.`,
    );
    expect(raw.searchSource).toBe("raw");
    expect(formatWebContentResult(raw)).not.toContain(
      "Markdown conversion unavailable",
    );
  });

  it("keeps extracted noframes text when Turndown rejects a frameset", async () => {
    const { processWebContent, formatWebContentResult } =
      await import("./web-content.js");
    const body =
      "<!doctype html><html><head><title>Login</title></head>" +
      "<frameset cols='200,*'><frame src='/nav'><frame src='/main'>" +
      "<noframes><p>Readable fallback with a <a href='https://example.com/alt'>link</a>.</p></noframes>" +
      "</frameset></html>";

    const markdown = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "markdown",
      extract: "none",
      includeLinks: true,
    });
    const text = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "text",
      extract: "none",
    });
    const matches = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "matches",
      extract: "none",
      search: { query: "Readable fallback" },
    });

    expect(markdown.rawBodyFallback).toBeUndefined();
    expect(text.rawBodyFallback).toBeUndefined();
    expect(markdown.content).toContain("Readable fallback");
    expect(text.content).toContain("Readable fallback");
    expect(markdown.content).toBe(text.content);
    expect(markdown.content).not.toContain("<frameset");
    expect(text.content).not.toContain("<frameset");
    expect(markdown.title).toBe("Login");
    expect(
      markdown.links?.some((link) => link.url === "https://example.com/alt"),
    ).toBe(true);
    expect(matches.searchSource).toBe("extracted");
    expect(matches.matches?.length).toBeGreaterThan(0);
    expect(markdown.markdownUnavailable).toBe(true);
    expect(formatWebContentResult(matches)).not.toContain("<frameset");
    const formattedMarkdown = formatWebContentResult(markdown);
    expect(formattedMarkdown).not.toContain("<frameset");
    expect(formattedMarkdown).toContain(
      "Markdown conversion unavailable; showing extracted text.",
    );
    expect(formattedMarkdown).not.toContain("showing raw HTML");
    expect(formattedMarkdown).not.toContain("Links unavailable.");
    expect(formattedMarkdown).not.toContain("(none)");

    const readable = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "markdown",
    });
    expect(readable.content).toContain("Readable fallback");
    expect(readable.content).not.toContain("<frameset");
  });

  it("falls back to raw text when a real frameset body makes the HTML-to-markdown parser reject it", async () => {
    const { processWebContent, formatWebContentResult } =
      await import("./web-content.js");
    const body =
      "<!doctype html><html><head><title>Login</title></head>" +
      "<frameset cols='200,*'><frame src='/nav'><frame src='/main'></frameset></html>";

    const result = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "markdown",
      extract: "none",
    });

    expect(result.content).toBe(body);
    expect(result.truncated).toBe(false);
    expect(result.rawBodyFallback).toBe(true);
    expect(result.markdownUnavailable).toBe(true);
    const formatted = formatWebContentResult(result);
    expect(formatted).toContain("frameset");
    expect(formatted).toContain(
      "Markdown conversion unavailable; showing raw HTML.",
    );
    expect(formatted).not.toContain("showing extracted text");
  });

  it("distinguishes extracted text, raw HTML, and unavailable links when Turndown rejects a frameset", async () => {
    const { processWebContent, formatWebContentResult } =
      await import("./web-content.js");
    const withNoframes =
      "<!doctype html><html><head><title>Login</title></head>" +
      "<frameset cols='200,*'><frame src='/nav'><frame src='/main'>" +
      "<noframes><p>Readable fallback with a <a href='https://example.com/alt'>link</a>.</p></noframes>" +
      "</frameset></html>";
    const withoutNoframes =
      "<!doctype html><html><head><title>Login</title></head>" +
      "<frameset cols='200,*'><frame src='/nav'><frame src='/main'></frameset></html>";

    const extracted = await processWebContent({
      url: "https://example.com/",
      body: withNoframes,
      contentType: "text/html",
      responseMode: "markdown",
      extract: "none",
      includeLinks: true,
    });
    expect(extracted.markdownUnavailable).toBe(true);
    expect(extracted.rawBodyFallback).toBeUndefined();
    const extractedNotice = formatWebContentResult(extracted);
    expect(extractedNotice).toContain(
      "Markdown conversion unavailable; showing extracted text.",
    );
    expect(extractedNotice).toContain("https://example.com/alt");
    expect(extractedNotice).not.toContain("showing raw HTML");
    expect(extractedNotice).not.toContain("Links unavailable.");

    const rawHtml = await processWebContent({
      url: "https://example.com/",
      body: withoutNoframes,
      contentType: "text/html",
      responseMode: "markdown",
      extract: "none",
    });
    expect(rawHtml.markdownUnavailable).toBe(true);
    expect(rawHtml.rawBodyFallback).toBe(true);
    const rawNotice = formatWebContentResult(rawHtml);
    expect(rawNotice).toContain(
      "Markdown conversion unavailable; showing raw HTML.",
    );
    expect(rawNotice).not.toContain("showing extracted text");

    vi.resetModules();
    vi.doMock("linkedom/worker", () => ({
      parseHTML: () => {
        throw new Error(
          "Cannot destructure property 'firstElementChild' of 'documentElement' as it is null.",
        );
      },
    }));
    const {
      processWebContent: processAfterRejection,
      formatWebContentResult: formatAfterRejection,
    } = await import("./web-content.js");
    const unavailable = await processAfterRejection({
      url: "https://example.com/",
      body: withoutNoframes,
      contentType: "text/html",
      responseMode: "links",
    });
    const unavailableNotice = formatAfterRejection(unavailable);
    expect(unavailable.links).toBeUndefined();
    expect(unavailableNotice).toContain("Links unavailable.");
    expect(unavailableNotice).not.toContain("(none)");
    expect(unavailableNotice).not.toContain("showing extracted text");
  });

  it("attaches the raw body and labels searchSource raw when matches mode hits a real parser rejection", async () => {
    const { processWebContent, formatWebContentResult } =
      await import("./web-content.js");
    const body =
      "<!doctype html><html><frameset rows='80,*'>" +
      "<frame src='/top' name='topbar'><frame src='/body' name='content'></frameset></html>";

    const result = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "matches",
      extract: "none",
      search: { query: "topbar" },
    });

    expect(result.content).toBe(body);
    expect(result.searchSource).toBe("raw");
    expect(result.matches?.length).toBeGreaterThan(0);

    const formatted = formatWebContentResult(result);
    expect(formatted).toContain("[source: raw]");
    expect(formatted).toContain("topbar");
    expect(formatted).toContain(body);
  });

  it("forces the search source to raw when extraction failed even if the request explicitly asks for extracted", async () => {
    vi.doMock("linkedom/worker", () => ({
      parseHTML: () => {
        throw new Error(
          "Cannot destructure property 'firstElementChild' of 'documentElement' as it is null.",
        );
      },
    }));
    const { processWebContent } = await import("./web-content.js");
    const body = "<frameset><frame name='topbar'></frameset>";

    const result = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "matches",
      extract: "none",
      search: { query: "topbar", source: "extracted" },
    });

    expect(result.searchSource).toBe("raw");
    expect(result.matches?.length).toBeGreaterThan(0);
  });

  it("forces the search source to raw when a non-HTML body is searched with source: extracted", async () => {
    const { processWebContent } = await import("./web-content.js");
    const body = "Population estimate: 331000000 in this report.";

    const result = await processWebContent({
      url: "https://example.com/data",
      body,
      contentType: "text/plain",
      responseMode: "matches",
      search: { query: "Population estimate", source: "extracted" },
    });

    expect(result.searchSource).toBe("raw");
    expect(result.matches?.length).toBeGreaterThan(0);
  });

  it("labels the saved fullContent as raw when HTML extraction fails on the save path", async () => {
    vi.doMock("linkedom/worker", () => ({
      parseHTML: () => {
        throw new Error(
          "Cannot destructure property 'firstElementChild' of 'documentElement' as it is null.",
        );
      },
    }));
    const { processWebContent } = await import("./web-content.js");
    const body =
      "<!doctype html><html><frameset cols='200,*'><frame src='/nav'><frame src='/main'></frameset></html>";

    const markdownResult = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "markdown",
      saveContentFormat: "markdown",
    });
    expect(markdownResult.fullContent).toBe(body);
    expect(markdownResult.fullContentFormat).toBe("raw");

    const textResult = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "text",
      saveContentFormat: "text",
    });
    expect(textResult.fullContent).toBe(body);
    expect(textResult.fullContentFormat).toBe("raw");
  });

  it("includes a search summary when a raw-mode search finds no hits", async () => {
    const { processWebContent, formatWebContentResult } =
      await import("./web-content.js");
    const result = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "raw",
      search: { query: "no-such-token" },
    });

    expect(result.matches).toEqual([]);
    expect(result.totalMatches).toBe(0);
    expect(result.searchSource).toBe("extracted");
    expect(formatWebContentResult(result)).toContain(
      "Matches: 0 shown of 0 [source: extracted]",
    );
  });

  it("uses the raw body in text mode when extraction yields no usable text", async () => {
    const { processWebContent } = await import("./web-content.js");
    const body =
      "<!doctype html><html><body><div id='only-markup-token'></div></body></html>";

    const result = await processWebContent({
      url: "https://example.com/empty",
      body,
      contentType: "text/html",
      responseMode: "text",
    });

    expect(result.content).toBe(body);
    expect(result.rawBodyFallback).toBe(true);
  });

  it("labels truncated text-mode output as a raw fallback when only markdown extraction succeeded", async () => {
    const { processWebContent, formatWebContentResult } =
      await import("./web-content.js");
    const body =
      `<!doctype html><html><body>` +
      `<img src="https://example.com/${"p".repeat(80)}.png" alt="">` +
      `</body></html>`;
    const maxChars = 40;

    const markdown = await processWebContent({
      url: "https://example.com/photo",
      body,
      contentType: "text/html",
      responseMode: "markdown",
      extract: "none",
    });
    expect(markdown.content).toMatch(
      /!\[.*]\(https:\/\/example.com\/p+\.png\)/,
    );
    expect(markdown.rawBodyFallback).toBeUndefined();

    const result = await processWebContent({
      url: "https://example.com/photo",
      body,
      contentType: "text/html",
      responseMode: "text",
      extract: "none",
      search: { query: "no-such-token" },
      maxChars,
    });

    expect(result.content).toBe(`${body.slice(0, maxChars)}\n... (truncated)`);
    expect(result.truncated).toBe(true);
    expect(result.rawBodyFallback).toBe(true);
    const formatted = formatWebContentResult(result);
    expect(formatted).toContain(
      `Full raw response: ${body.length} characters.`,
    );
    expect(formatted).not.toContain("extracted content");
  });

  it.each(["markdown", "text"] as const)(
    "saves the raw body instead of an empty %s file when extraction yields no usable text",
    async (saveContentFormat) => {
      const { processWebContent } = await import("./web-content.js");
      const body =
        "<!doctype html><html><body><div id='only-markup-token'></div></body></html>";

      const result = await processWebContent({
        url: "https://example.com/empty",
        body,
        contentType: "text/html",
        responseMode: saveContentFormat,
        saveContentFormat,
      });

      expect(result.fullContent).toBe(body);
      expect(result.fullContentFormat).toBe("raw");
      expect(result.rawBodyFallback).toBe(true);
      expect(result.contentType).toBe("text/html");
    },
  );

  it("labels the saved fullContent with the requested format when extraction succeeds", async () => {
    const { processWebContent } = await import("./web-content.js");
    const result = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "markdown",
      saveContentFormat: "markdown",
    });
    expect(result.fullContentFormat).toBe("markdown");
    expect(result.fullContent).toContain("# Story title");
  });

  it.each(["links", "metadata"] as const)(
    "truncates the structured-mode fallback body for %s when maxChars is set",
    async (responseMode) => {
      vi.doMock("linkedom/worker", () => ({
        parseHTML: () => {
          throw new Error(
            "Cannot destructure property 'firstElementChild' of 'documentElement' as it is null.",
          );
        },
      }));
      const { processWebContent, formatWebContentResult } =
        await import("./web-content.js");
      const body = `Access denied ${"x".repeat(40)}`;
      const maxChars = 20;

      const result = await processWebContent({
        url: "https://example.com/",
        body,
        contentType: "text/html",
        responseMode,
        maxChars,
      });

      expect(result.truncated).toBe(true);
      expect(result.contentLength).toBe(body.length);
      expect(result.content).toBe(
        `${body.slice(0, maxChars)}\n... (truncated)`,
      );
      expect(formatWebContentResult(result)).toContain("... (truncated)");
    },
  );

  it("defaults a raw-mode search to extracted text and searches markup only when asked", async () => {
    const { processWebContent } = await import("./web-content.js");
    const byDefault = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "raw",
      search: { query: "Readable content" },
    });
    expect(byDefault.searchSource).toBe("extracted");
    expect(
      byDefault.matches?.some((match) => match.match === "Readable content"),
    ).toBe(true);

    const markupByDefault = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "raw",
      search: { query: "unsafe()" },
    });
    expect(markupByDefault.searchSource).toBe("extracted");
    expect(markupByDefault.matches ?? []).toHaveLength(0);
    expect(markupByDefault.totalMatches).toBe(0);

    const explicitRaw = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "raw",
      search: { query: "unsafe()", source: "raw" },
    });
    expect(explicitRaw.searchSource).toBe("raw");
    expect(
      explicitRaw.matches?.some((match) => match.match === "unsafe()"),
    ).toBe(true);
  });

  it("searches extracted text when responseMode is raw and source is extracted", async () => {
    const { processWebContent } = await import("./web-content.js");
    const extracted = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "raw",
      search: { query: "Readable content", source: "extracted" },
    });
    expect(extracted.searchSource).toBe("extracted");
    expect(
      extracted.matches?.some((match) => match.match === "Readable content"),
    ).toBe(true);

    const rawOnly = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "raw",
      search: { query: "unsafe()", source: "extracted" },
    });
    expect(rawOnly.searchSource).toBe("extracted");
    expect(rawOnly.matches ?? []).toHaveLength(0);
  });

  it("uses the same extracted corpus for raw+search and matches", async () => {
    const { processWebContent } = await import("./web-content.js");
    const body = `<!doctype html><html><head><title>Parity</title></head><body>
<article><p>See <a href="https://example.com/target-unique">click here</a> and file_name_with_underscores.</p></article>
</body></html>`;
    const markdown = await processWebContent({
      url: "https://example.com/parity",
      body,
      contentType: "text/html",
      responseMode: "markdown",
    });
    const plain = await processWebContent({
      url: "https://example.com/parity",
      body,
      contentType: "text/html",
      responseMode: "text",
    });
    expect(markdown.content).toContain("target-unique");
    expect(markdown.content).toContain("file\\_name");
    expect(plain.content).not.toContain("target-unique");
    expect(plain.content).toContain("file_name_with_underscores");

    for (const query of [
      "target-unique",
      "file_name_with_underscores",
    ] as const) {
      const viaRaw = await processWebContent({
        url: "https://example.com/parity",
        body,
        contentType: "text/html",
        responseMode: "raw",
        search: { query },
      });
      const viaMatches = await processWebContent({
        url: "https://example.com/parity",
        body,
        contentType: "text/html",
        responseMode: "matches",
        search: { query, source: "extracted" },
      });
      expect(viaRaw.searchSource).toBe("extracted");
      expect(viaMatches.searchSource).toBe("extracted");
      expect(viaRaw.totalMatches).toBe(viaMatches.totalMatches);
      expect(viaRaw.totalMatches).toBeGreaterThan(0);
      expect(viaRaw.matches).toEqual(viaMatches.matches);
    }
  });

  it("does not return markdown-only link targets from a text-mode search", async () => {
    const { processWebContent } = await import("./web-content.js");
    const body = `<!doctype html><html><head><title>Parity</title></head><body>
<article><p>See <a href="https://example.com/target-unique">click here</a>.</p></article>
</body></html>`;

    const text = await processWebContent({
      url: "https://example.com/parity",
      body,
      contentType: "text/html",
      responseMode: "text",
      search: { query: "target-unique" },
    });
    expect(text.content).not.toContain("target-unique");
    expect(text.content).toContain("click here");
    expect(text.matches ?? []).toHaveLength(0);
    expect(text.totalMatches).toBe(0);

    const visible = await processWebContent({
      url: "https://example.com/parity",
      body,
      contentType: "text/html",
      responseMode: "text",
      search: { query: "click here" },
    });
    expect(visible.totalMatches).toBeGreaterThan(0);

    const markdown = await processWebContent({
      url: "https://example.com/parity",
      body,
      contentType: "text/html",
      responseMode: "markdown",
      search: { query: "target-unique" },
    });
    expect(markdown.content).toContain("target-unique");
    expect(markdown.totalMatches).toBeGreaterThan(0);
  });

  it("searches the saved plain-text corpus when saveContentFormat is text", async () => {
    const { processWebContent } = await import("./web-content.js");
    const body = `<!doctype html><html><head><title>Parity</title></head><body>
<article><p>See <a href="https://example.com/target-unique">click here</a>.</p></article>
</body></html>`;

    const saved = await processWebContent({
      url: "https://example.com/parity",
      body,
      contentType: "text/html",
      responseMode: "matches",
      saveContentFormat: "text",
      search: { query: "target-unique" },
    });
    expect(saved.fullContentFormat).toBe("text");
    expect(saved.fullContent).not.toContain("target-unique");
    expect(saved.fullContent).toContain("click here");
    expect(saved.searchSource).toBe("extracted");
    expect(saved.matches ?? []).toHaveLength(0);
    expect(saved.totalMatches).toBe(0);

    const visible = await processWebContent({
      url: "https://example.com/parity",
      body,
      contentType: "text/html",
      responseMode: "matches",
      saveContentFormat: "text",
      search: { query: "click here" },
    });
    expect(visible.fullContent).toContain("click here");
    expect(visible.totalMatches).toBeGreaterThan(0);
  });

  it("labels searchSource raw when extraction yields no text and the search falls back to raw markup", async () => {
    const { processWebContent } = await import("./web-content.js");
    const body =
      "<!doctype html><html><body><div id='only-markup-token'></div></body></html>";

    const result = await processWebContent({
      url: "https://example.com/empty",
      body,
      contentType: "text/html",
      responseMode: "matches",
      search: { query: "only-markup-token", source: "extracted" },
    });

    expect(result.matches?.length).toBeGreaterThan(0);
    expect(result.searchSource).toBe("raw");
  });

  it("keeps a raw fallback body in saved fullContent instead of save-path search results", async () => {
    const { processWebContent, formatWebContentResult } =
      await import("./web-content.js");
    const filler = "x".repeat(8_000);
    const body =
      "<!doctype html><html><head><title>Login</title></head>" +
      `<frameset cols='200,*'><frame src='/nav' name='topbar'>${filler}</frameset></html>`;

    const result = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "matches",
      extract: "none",
      search: { query: "topbar" },
      maxChars: null,
      saveContentFormat: "markdown",
    });

    expect(result.fullContent).toBe(body);
    expect(result.fullContentFormat).toBe("raw");
    expect(result.content).toBeUndefined();
    expect(result.truncated).toBeUndefined();
    expect(result.matches?.length).toBeGreaterThan(0);
    expect(result.searchSource).toBe("raw");

    const formatted = formatWebContentResult(result);
    expect(formatted).toContain("Matches:");
    expect(formatted).toContain("[source: raw]");
    expect(formatted).toContain("topbar");
    expect(formatted).not.toContain(filler);
    expect(formatted).not.toContain(
      `Full raw response: ${body.length} characters.`,
    );
  });

  it("keeps the truncation marker on a truncated raw fallback body", async () => {
    vi.doMock("linkedom/worker", () => ({
      parseHTML: () => {
        throw new Error(
          "Cannot destructure property 'firstElementChild' of 'documentElement' as it is null.",
        );
      },
    }));
    const { processWebContent, formatWebContentResult } =
      await import("./web-content.js");
    const body = `Access denied ${"x".repeat(80)}`;
    const maxChars = 24;

    const result = await processWebContent({
      url: "https://example.com/",
      body,
      contentType: "text/html",
      responseMode: "matches",
      extract: "none",
      search: { query: "Access" },
      maxChars,
    });

    const marker = "\n... (truncated)";
    expect(result.content).toBe(`${body.slice(0, maxChars)}${marker}`);
    expect(result.truncated).toBe(true);
    const formatted = formatWebContentResult(result);
    expect(formatted).toContain(marker);
    expect(formatted).toContain(
      `Full raw response: ${body.length} characters.`,
    );
    expect(formatted).not.toContain("extracted content");
  });

  it("propagates errors that mention documentElement but are not a null-root parser rejection", async () => {
    vi.doMock("linkedom/worker", () => ({
      parseHTML: () => {
        throw new Error(
          "Failed to update documentElement while applying the theme.",
        );
      },
    }));
    const { processWebContent } = await import("./web-content.js");

    await expect(
      processWebContent({
        url: "https://example.com/",
        body: "<html><body>Access denied</body></html>",
        contentType: "text/html",
      }),
    ).rejects.toThrow(
      "Failed to update documentElement while applying the theme.",
    );
  });

  it("does not load Turndown when responseMode raw searches with source raw", async () => {
    vi.doMock("turndown", () => {
      throw new Error("Turndown should not be loaded for raw-source search.");
    });
    const { processWebContent } = await import("./web-content.js");

    const result = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "raw",
      search: { query: "unsafe()", source: "raw" },
    });

    expect(result.searchSource).toBe("raw");
    expect(result.matches?.some((match) => match.match === "unsafe()")).toBe(
      true,
    );
  });

  it("matches literal snake_case in extracted searches despite Markdown escaping", async () => {
    const { processWebContent } = await import("./web-content.js");
    const body = `<!doctype html><html><head><title>Literals</title></head><body>
<article><p>Token snake_case appears on the page.</p></article>
</body></html>`;

    const markdown = await processWebContent({
      url: "https://example.com/literals",
      body,
      contentType: "text/html",
      responseMode: "markdown",
    });
    expect(markdown.content).toContain("snake\\_case");

    for (const responseMode of ["raw", "matches"] as const) {
      const result = await processWebContent({
        url: "https://example.com/literals",
        body,
        contentType: "text/html",
        responseMode,
        search: { query: "snake_case", source: "extracted" },
      });
      expect(result.searchSource).toBe("extracted");
      expect(result.totalMatches).toBeGreaterThan(0);
      expect(
        result.matches?.some((match) => match.match === "snake_case"),
      ).toBe(true);
    }
  });

  it.each(["links", "metadata"] as const)(
    "does not label successful %s extraction as raw HTML fallback when saving markdown",
    async (responseMode) => {
      const { processWebContent } = await import("./web-content.js");
      const result = await processWebContent({
        url: "https://example.com/story",
        body: html,
        contentType: "text/html",
        responseMode,
        saveContentFormat: "markdown",
      });

      expect(result.fullContentFormat).toBe("markdown");
      expect(result.fullContent).toContain("Story title");
      expect(result.rawBodyFallback).toBeUndefined();
    },
  );

  it("warns about missing Turndown only for raw-mode extracted searches", async () => {
    vi.doMock("turndown", () => {
      const error = new Error("Cannot find module 'turndown'");
      (error as Error & { code: string }).code = "ERR_MODULE_NOT_FOUND";
      throw error;
    });
    const { processWebContent, formatWebContentResult } =
      await import("./web-content.js");

    const searched = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "raw",
      search: { query: "Readable content" },
    });
    expect(searched.searchSource).toBe("extracted");
    expect(searched.markdownUnavailable).toBe(true);
    expect(formatWebContentResult(searched)).toContain(
      "Markdown conversion unavailable; showing extracted text.",
    );

    const rawOnly = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "raw",
    });
    expect(rawOnly.searchSource).toBeUndefined();
    expect(formatWebContentResult(rawOnly)).not.toContain(
      "Markdown conversion unavailable",
    );
  });

  it("falls back to plain-text search when Turndown is missing and search.source is omitted", async () => {
    vi.doMock("turndown", () => {
      const error = new Error("Cannot find module 'turndown'");
      (error as Error & { code: string }).code = "ERR_MODULE_NOT_FOUND";
      throw error;
    });
    const { processWebContent } = await import("./web-content.js");

    const result = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "raw",
      search: { query: "Readable content" },
    });

    expect(result.searchSource).toBe("extracted");
    expect(result.markdownUnavailable).toBe(true);
    expect(result.matches?.length).toBeGreaterThan(0);
    expect(
      result.matches?.some((match) => match.match === "Readable content"),
    ).toBe(true);
  });

  it("does not load linkedom when responseMode raw searches with explicit source raw and no save", async () => {
    vi.doMock("linkedom/worker", () => {
      throw new Error("linkedom should not be loaded for raw-source search.");
    });
    vi.doMock("turndown", () => {
      throw new Error("Turndown should not be loaded for raw-source search.");
    });
    const { processWebContent } = await import("./web-content.js");

    const result = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "raw",
      search: { query: "unsafe()", source: "raw" },
    });

    expect(result.searchSource).toBe("raw");
    expect(result.matches?.some((match) => match.match === "unsafe()")).toBe(
      true,
    );
  });

  it("labels saved content as text, not markdown, when Turndown is missing and markdown was requested", async () => {
    vi.doMock("turndown", () => {
      const error = new Error("Cannot find module 'turndown'");
      (error as Error & { code: string }).code = "ERR_MODULE_NOT_FOUND";
      throw error;
    });
    const { processWebContent, formatWebContentResult } =
      await import("./web-content.js");

    const result = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "markdown",
      saveContentFormat: "markdown",
    });

    expect(result.fullContentFormat).toBe("text");
    expect(result.markdownUnavailable).toBe(true);
    expect(result.fullContent).toBeTruthy();
    expect(result.fullContent).not.toContain("# Story title");
    expect(formatWebContentResult(result)).toContain(
      "Markdown conversion unavailable; showing extracted text.",
    );
  });

  it("signals missing Turndown instead of labeling inline markdown as markdown", async () => {
    vi.doMock("turndown", () => {
      const error = new Error("Cannot find module 'turndown'");
      (error as Error & { code: string }).code = "ERR_MODULE_NOT_FOUND";
      throw error;
    });
    const { processWebContent, formatWebContentResult } =
      await import("./web-content.js");

    const result = await processWebContent({
      url: "https://example.com/story",
      body: html,
      contentType: "text/html",
      responseMode: "markdown",
    });

    expect(result.mode).toBe("markdown");
    expect(result.markdownUnavailable).toBe(true);
    expect(result.rawBodyFallback).toBeUndefined();
    expect(result.content).toContain("Readable content");
    expect(result.content).not.toContain("# Story title");
    expect(formatWebContentResult(result)).toContain(
      "Markdown conversion unavailable; showing extracted text.",
    );
  });
});

describe("formatWebContentResult", () => {
  it("notes when markdown conversion was unavailable", async () => {
    const { formatWebContentResult } = await import("./web-content.js");
    const formatted = formatWebContentResult({
      mode: "markdown",
      extract: "readability",
      contentType: "text/html",
      content: "Readable content.",
      markdownUnavailable: true,
    });
    expect(formatted).toContain("Readable content.");
    expect(formatted).toContain(
      "Markdown conversion unavailable; showing extracted text.",
    );
  });

  it("does not note missing Turndown on raw-mode output", async () => {
    const { formatWebContentResult } = await import("./web-content.js");
    const formatted = formatWebContentResult({
      mode: "raw",
      extract: "none",
      contentType: "text/html",
      content: "<html>raw</html>",
      markdownUnavailable: true,
    });
    expect(formatted).toContain("<html>raw</html>");
    expect(formatted).not.toContain("Markdown conversion unavailable");
  });

  it("notes missing Turndown when a raw-mode extracted search ran", async () => {
    const { formatWebContentResult } = await import("./web-content.js");
    const formatted = formatWebContentResult({
      mode: "raw",
      extract: "readability",
      contentType: "text/html",
      content: "<html>raw</html>",
      markdownUnavailable: true,
      matches: [],
      totalMatches: 0,
      omittedMatches: 0,
      searchSource: "extracted",
      searchTruncated: false,
    });
    expect(formatted).toContain("<html>raw</html>");
    expect(formatted).toContain(
      "Markdown conversion unavailable; showing extracted text.",
    );
  });

  it("appends fallback content after links output", async () => {
    const { formatWebContentResult } = await import("./web-content.js");
    expect(
      formatWebContentResult({
        mode: "links",
        extract: "readability",
        contentType: "text/html",
        content: "Access denied",
      }),
    ).toBe("Links unavailable.\n\nAccess denied");
  });

  it("reports no links only when extraction succeeded with an empty list", async () => {
    const { formatWebContentResult } = await import("./web-content.js");
    expect(
      formatWebContentResult({
        mode: "links",
        extract: "readability",
        contentType: "text/html",
        links: [],
      }),
    ).toBe("(none)");
  });

  it("notes raw HTML when markdown conversion is unavailable on a raw fallback", async () => {
    const { formatWebContentResult } = await import("./web-content.js");
    const formatted = formatWebContentResult({
      mode: "markdown",
      extract: "none",
      contentType: "text/html",
      content: "<frameset></frameset>",
      markdownUnavailable: true,
      rawBodyFallback: true,
    });
    expect(formatted).toContain(
      "Markdown conversion unavailable; showing raw HTML.",
    );
    expect(formatted).not.toContain("showing extracted text");
  });

  it("appends fallback content after metadata output", async () => {
    const { formatWebContentResult } = await import("./web-content.js");
    const formatted = formatWebContentResult({
      mode: "metadata",
      extract: "readability",
      contentType: "text/html",
      content: "Access denied",
    });
    expect(formatted).toContain('"contentType": "text/html"');
    expect(formatted).toContain("\n\nAccess denied");
  });

  it("exposes the source label and fallback body in formatted matches output", async () => {
    const { formatWebContentResult } = await import("./web-content.js");
    const formatted = formatWebContentResult({
      mode: "matches",
      extract: "none",
      contentType: "text/html",
      content: "<frameset><frame name='topbar'></frameset>",
      matches: [
        {
          kind: "query",
          query: "topbar",
          match: "topbar",
          index: 0,
          snippet: "topbar",
        },
      ],
      totalMatches: 1,
      omittedMatches: 0,
      searchSource: "raw",
      searchTruncated: false,
    });
    expect(formatted).toContain("Matches: 1 shown of 1 [source: raw]");
    expect(formatted).toContain("topbar");
    expect(formatted).toContain("<frameset>");
  });

  it("includes a search summary when a raw-mode search returns no matches", async () => {
    const { formatWebContentResult } = await import("./web-content.js");
    const rawBody = "<html><body>some raw content</body></html>";
    const formatted = formatWebContentResult({
      mode: "raw",
      extract: "none",
      contentType: "text/html",
      content: rawBody,
      matches: [],
      totalMatches: 0,
      omittedMatches: 0,
      searchSource: "extracted",
      searchTruncated: false,
    });
    expect(formatted).toContain(rawBody);
    expect(formatted).toContain("Matches: 0 shown of 0 [source: extracted]");
  });

  it("appends formatted matches in raw mode so fetch callers see search hits", async () => {
    const { formatWebContentResult } = await import("./web-content.js");
    const rawBody = "<html><body>some raw content</body></html>";
    const formatted = formatWebContentResult({
      mode: "raw",
      extract: "none",
      contentType: "text/html",
      content: rawBody,
      matches: [
        {
          kind: "query",
          query: "raw content",
          match: "raw content",
          index: 23,
          snippet: "...some raw content...",
        },
      ],
      totalMatches: 1,
      omittedMatches: 0,
      searchSource: "raw",
      searchTruncated: false,
    });
    expect(formatted).toContain(rawBody);
    expect(formatted).toContain("Matches: 1 shown of 1 [source: raw]");
    expect(formatted).toContain("raw content");
  });
});
