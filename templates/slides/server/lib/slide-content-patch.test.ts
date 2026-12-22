import { isActionContractError } from "@agent-native/core";
import {
  DIAGNOSTIC_SNIPPET_CLOSE,
  DIAGNOSTIC_SNIPPET_OPEN,
} from "@agent-native/core/shared";
import { describe, expect, it } from "vitest";

import {
  applySlideContentEdits,
  SlideContentEditError,
} from "./slide-content-patch.js";

describe("applySlideContentEdits", () => {
  it("replaces a selected object's inner content without rewriting its wrapper", async () => {
    const result = await applySlideContentEdits(
      '<div class="fmd-slide"><div data-slide-object-id="title" style="color:red"><span>Old</span><p>Keep</p></div></div>',
      [{ objectId: "title", replace: "New", expectedMatches: 1 }],
    );

    expect(result.content).toBe(
      '<div class="fmd-slide"><div data-slide-object-id="title" style="color:red">New</div></div>',
    );
    expect(result.applied).toEqual(["replace:object"]);
  });

  it("keeps a whole text run's inline style when changing the selected box's words", async () => {
    const content =
      '<div data-slide-object-id="title" style="font-family: Geist"> <span data-slide-inline-style="true" style="font-family: Poppins; color: red">Old</span> </div>';
    const result = await applySlideContentEdits(content, [
      { objectId: "title", replace: "New &amp; improved", expectedMatches: 1 },
    ]);

    expect(result.content).toBe(content.replace("Old", "New &amp; improved"));
  });

  it.each(["", "<strong>New</strong>"])(
    "honors an explicit replacement of inline formatting with %j",
    async (replace) => {
      const result = await applySlideContentEdits(
        '<div data-slide-object-id="title"><span data-slide-inline-style="true" style="font-weight: 700">Old</span></div>',
        [{ objectId: "title", replace }],
      );
      expect(result.content).toBe(
        `<div data-slide-object-id="title">${replace}</div>`,
      );
    },
  );

  it.each([
    '<span data-slide-inline-style="true" style="font-weight: 700">Old</span> title',
    '<span data-slide-inline-style="true" data-slide-object-id="nested">Old</span>',
    '<span data-slide-inline-style="true"><strong>Old</strong></span>',
  ])("still replaces structured content in full: %s", async (inner) => {
    const result = await applySlideContentEdits(
      `<div data-slide-object-id="title">${inner}</div>`,
      [{ objectId: "title", replace: "New" }],
    );
    expect(result.content).toBe('<div data-slide-object-id="title">New</div>');
  });

  it("requires a unique object id for selected-object edits", async () => {
    await expect(
      applySlideContentEdits('<div data-slide-object-id="title">One</div>', [
        { objectId: "missing", replace: "New" },
      ]),
    ).rejects.toThrow('objectId "missing" found no matching slide object');

    await expect(
      applySlideContentEdits(
        '<div data-slide-object-id="title">One</div><p data-slide-object-id="title">Two</p>',
        [{ objectId: "title", replace: "New" }],
      ),
    ).rejects.toThrow('objectId "title" matched 2 slide objects');
  });

  it("replaces an empty non-void selected element", async () => {
    const result = await applySlideContentEdits(
      '<div data-slide-object-id="title"></div>',
      [{ objectId: "title", replace: "New" }],
    );

    expect(result.content).toBe('<div data-slide-object-id="title">New</div>');
  });

  it("does not read object ids from another attribute's quoted value", async () => {
    await expect(
      applySlideContentEdits(
        '<div title="data-slide-object-id=title" data-slide-object-id="other">Keep</div>',
        [{ objectId: "title", replace: "New" }],
      ),
    ).rejects.toThrow('objectId "title" found no matching slide object');
  });

  it("rejects selected void elements without editable inner content", async () => {
    await expect(
      applySlideContentEdits(
        '<img data-slide-object-id="image" src="hero.png">',
        [{ objectId: "image", replace: "New" }],
      ),
    ).rejects.toThrow(
      'objectId "image" targets <img>, which has no editable text content',
    );
  });

  it("treats self-closing ordinary elements as non-void", async () => {
    const result = await applySlideContentEdits(
      '<div data-slide-object-id="title"/><span>Keep</span></div>',
      [{ objectId: "title", replace: "New" }],
    );

    expect(result.content).toBe('<div data-slide-object-id="title"/>New</div>');
  });

  it("applies several exact edits in order without regenerating untouched source", async () => {
    const result = await applySlideContentEdits(
      '<section data-id="hero"><h1>Old</h1><p>Keep\nthis</p></section>',
      [
        { find: ">Old<", replace: ">New<", expectedMatches: 1 },
        {
          op: "insert-before",
          marker: "<p>",
          content: '<span class="eyebrow">Now</span>',
          expectedMatches: 1,
        },
      ],
    );

    expect(result.content).toBe(
      '<section data-id="hero"><h1>New</h1><span class="eyebrow">Now</span><p>Keep\nthis</p></section>',
    );
    expect(result.applied).toEqual(["replace:first", "insert-before:1"]);
    expect(result.changed).toBe(true);
  });

  it("fails the whole patch when a later edit misses", async () => {
    await expect(
      applySlideContentEdits("<h1>Old</h1>", [
        { find: "Old", replace: "New" },
        { find: "Missing", replace: "Never written" },
      ]),
    ).rejects.toThrow("replace found no matches");
  });

  it("requires explicit match counts for ambiguous structural patches", async () => {
    await expect(
      applySlideContentEdits(
        "<!-- start -->one<!-- end --><!-- start -->two<!-- end -->",
        [
          {
            op: "replace-between",
            start: "<!-- start -->",
            end: "<!-- end -->",
            content: "updated",
          },
        ],
      ),
    ).rejects.toBeInstanceOf(SlideContentEditError);
  });

  it("supports regex edits with an explicit all flag", async () => {
    const result = await applySlideContentEdits("<p>Old</p><p>Old</p>", [
      {
        op: "regex-replace",
        pattern: "Old",
        replace: "New",
        all: true,
        expectedMatches: 2,
      },
    ]);

    expect(result.content).toBe("<p>New</p><p>New</p>");
  });

  it("keeps a caller g flag from overriding all=false", async () => {
    const result = await applySlideContentEdits("<p>Old</p><p>Old</p>", [
      {
        op: "regex-replace",
        pattern: "Old",
        replace: "New",
        flags: "g",
        all: false,
        expectedMatches: 2,
      },
    ]);

    expect(result.content).toBe("<p>New</p><p>Old</p>");
  });

  it("reports edit changes separately from formatter output", async () => {
    const result = await applySlideContentEdits(
      "<div>Old</div>",
      [{ find: "Missing", replace: "Never written", required: false }],
      true,
    );

    expect(result.changed).toBe(false);
    expect(result.content).not.toBe("<div>Old</div>");
  });

  it("never applies a whitespace-flexible match — reports the original bytes as a fenced candidate", async () => {
    let error: unknown;
    try {
      await applySlideContentEdits(
        "<div>\n  <span>Hello   World</span>\n</div>",
        [
          {
            find: "<span>Hello World</span>",
            replace: "<span>Hi There</span>",
          },
        ],
      );
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(SlideContentEditError);
    const message = (error as Error).message;
    expect(message).toContain("Closest matches in the current slide:");
    expect(message).toContain(DIAGNOSTIC_SNIPPET_OPEN);
    expect(message).toContain(DIAGNOSTIC_SNIPPET_CLOSE);
    expect(message).toContain("<span>Hello   World</span>");
  });

  it("tells the caller to copy the stored text when only whitespace differs", async () => {
    const stored = '<div style="padding:32px 64px;">Hi</div>';
    const error = await applySlideContentEdits(stored, [
      { find: "padding: 32px 64px;", replace: "padding: 20px 64px;" },
    ]).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(SlideContentEditError);
    const message = (error as Error).message;
    expect(message.split("\n")[0]).toBe("replace found no matches.");
    expect(message).toContain("(whitespace only)");
    expect(message).toContain("padding:32px 64px;");
  });

  it("names the earlier edit in the batch that changed a later edit's find text", async () => {
    const stored = '<div style="color:#65746a;padding:4px;">Hi</div>';
    const error = await applySlideContentEdits(stored, [
      { find: "color:#65746a;", replace: "color:#58685d;" },
      { find: 'style="color:#65746a;padding:4px;"', replace: 'style=""' },
    ]).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(SlideContentEditError);
    expect((error as Error).message).toContain(
      "Edit 2: its search text is in the file you read, but edit 1 earlier in this batch already changed that text.",
    );
  });

  it("marks a candidate whose only difference is an escaped line break", async () => {
    const stored = "<p>One</p>\n<p>Two</p>";
    const error = await applySlideContentEdits(stored, [
      { find: "<p>One</p>\\n<p>Two</p>", replace: "<p>Both</p>" },
    ]).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(SlideContentEditError);
    expect((error as Error).message).toContain("(escaped)");
    expect((error as Error).message).toContain("send the real characters");
  });

  it("does not tell the caller to copy a whitespace-only candidate that was cut off", async () => {
    const items = Array.from(
      { length: 12 },
      (_, i) => `<li style="margin:0;padding:4px;">Item number ${i}</li>`,
    ).join("");
    const stored = `<ul style="list-style:none;">${items}</ul>`;
    const quote = stored.replace(/></g, ">\n  <").replace(/:/g, ": ");
    const error = await applySlideContentEdits(stored, [
      { find: quote, replace: "<ul></ul>" },
    ]).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(SlideContentEditError);
    const message = (error as Error).message;
    expect(message).toContain("Closest matches in the current slide:");
    expect(message).not.toContain("(whitespace only)");
    expect(message).not.toContain("copy it exactly");
  });

  it("labels multiline and boundary-whitespace candidates as incomplete", async () => {
    for (const [content, find] of [
      ["<div>\nHello world\n</div>", "<div>\nHello worlds\n</div>"],
      ["<p>Alpha   Beta</p>\nNEXT", "<p>Alpha Beta</p>\r\n"],
    ] as const) {
      const error = await applySlideContentEdits(content, [
        { find, replace: "changed" },
      ]).catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(SlideContentEditError);
      expect((error as Error).message).toContain("(incomplete excerpt)");
      expect((error as Error).message).not.toContain("(whitespace only)");
      expect((error as Error).message).not.toContain("copy it exactly");
    }
  });

  it("exposes incomplete excerpts and occurrence context for safe recovery", async () => {
    const content = `<main>${"x".repeat(250)}<section id="first"><p>Same</p><p>Revenue: $42 million</p></section>${"y".repeat(250)}<section id="second"><p>Same</p></section></main>`;
    const missing = await applySlideContentEdits(content, [
      {
        find: "<p>Revenue: $43 million</p>",
        replace: "changed",
        expectedMatches: 1,
      },
    ]).catch((error: unknown) => error);
    expect(missing).toBeInstanceOf(SlideContentEditError);
    expect((missing as Error).message).toContain("(incomplete excerpt)");
    expect((missing as Error).message).toContain("Revenue: $42 million");
    expect((missing as Error).message).not.toContain("copy it exactly");

    const ambiguous = await applySlideContentEdits(content, [
      { find: "<p>Same</p>", replace: "<p>Changed</p>" },
    ]).catch((error: unknown) => error);
    expect(ambiguous).toBeInstanceOf(SlideContentEditError);
    expect((ambiguous as Error).message).toContain("occurrence 1, line 1:");
    expect((ambiguous as Error).message).toContain('id="first"');
    expect((ambiguous as Error).message).toContain("occurrence 2, line 1:");
    expect((ambiguous as Error).message).toContain('id="second"');
    const recovered = await applySlideContentEdits(content, [
      {
        find: "<p>Same</p>",
        replace: "<p>Changed</p>",
        occurrence: 2,
        expectedMatches: 2,
      },
    ]);
    expect(recovered.content).toBe(
      content.replace(
        '<section id="second"><p>Same</p>',
        '<section id="second"><p>Changed</p>',
      ),
    );
  });

  it("reports ambiguity instead of silently patching the first of several matches", async () => {
    await expect(
      applySlideContentEdits("<p>Same</p><p>Same</p>", [
        { find: "<p>Same</p>", replace: "<p>Different</p>" },
      ]),
    ).rejects.toThrow("matched 2 places; pass occurrence");
  });

  it("reports omitted ambiguity previews and preserves count checks for many matches", async () => {
    const content = Array.from(
      { length: 100 },
      (_, i) => `<p>${i}: Same</p>`,
    ).join("\n");
    for (const edit of [
      { op: "replace" as const, find: "Same", replace: "Changed" },
      { op: "insert-after" as const, marker: "Same", content: "!" },
    ]) {
      const error = await applySlideContentEdits(content, [edit]).catch(
        (caught: unknown) => caught,
      );
      expect(error).toBeInstanceOf(SlideContentEditError);
      const message = (error as Error).message;
      expect(message).toContain("matched 100 places");
      expect(message).toContain("95 matches omitted");
      expect(message).toContain("occurrence 5, line 5:");
      expect(message).not.toContain("occurrence 6, line 6:");
    }
    const result = await applySlideContentEdits(content, [
      {
        find: "Same",
        replace: "Changed",
        occurrence: 99,
        expectedMatches: 100,
      },
    ]);
    expect(result.content).toBe(content.replace("98: Same", "98: Changed"));
    const inserted = await applySlideContentEdits(content, [
      {
        op: "insert-after",
        marker: "Same",
        content: "!",
        occurrence: 99,
        expectedMatches: 100,
      },
    ]);
    expect(inserted.content).toBe(content.replace("98: Same", "98: Same!"));
    const all = await applySlideContentEdits(content, [
      { find: "Same", replace: "Changed", all: true, expectedMatches: 100 },
    ]);
    expect(all.content).toBe(content.replaceAll("Same", "Changed"));
    await expect(
      applySlideContentEdits(content, [
        { find: "Same", replace: "Changed", expectedMatches: 5 },
      ]),
    ).rejects.toThrow("matched 100 places");
    await expect(
      applySlideContentEdits(content, [
        { find: "Same", replace: "Changed", all: true, expectedMatches: 5 },
      ]),
    ).rejects.toThrow("expected 5 match(es), found 100");
    await expect(
      applySlideContentEdits(content, [
        {
          find: "Same",
          replace: "Changed",
          occurrence: 101,
          expectedMatches: 100,
        },
      ]),
    ).rejects.toThrow("could not find occurrence 101");
    await expect(
      applySlideContentEdits(content, [
        {
          find: "Same",
          replace: "Changed",
          occurrence: 101,
          expectedMatches: 5,
        },
      ]),
    ).rejects.toThrow("expected 5 match(es), found 100");
    await expect(
      applySlideContentEdits(content, [
        {
          op: "insert-after",
          marker: "Same",
          content: "!",
          occurrence: 99,
          expectedMatches: 5,
        },
      ]),
    ).rejects.toThrow("expected 5 match(es), found 100");
  });

  it("applies to a specific occurrence once the caller disambiguates", async () => {
    const result = await applySlideContentEdits("<p>Same</p><p>Same</p>", [
      { find: "<p>Same</p>", replace: "<p>Different</p>", occurrence: 2 },
    ]);

    expect(result.content).toBe("<p>Same</p><p>Different</p>");
  });

  it("treats expectedMatches: 0 as a no-op when the target is absent", async () => {
    const result = await applySlideContentEdits("<div>One</div>", [
      { find: "Missing", replace: "Never written", expectedMatches: 0 },
    ]);

    expect(result.content).toBe("<div>One</div>");
    expect(result.applied).toEqual(["replace:0"]);
  });

  it("reports ambiguity for an insert marker that appears more than once with no occurrence given", async () => {
    await expect(
      applySlideContentEdits("<p>Item</p><p>Item</p>", [
        { op: "insert-after", marker: "<p>Item</p>", content: "<hr>" },
      ]),
    ).rejects.toThrow("matched 2 places; pass occurrence");
  });

  it.each([0, 0.5])(
    "rejects an invalid occurrence (%s) and leaves the content untouched",
    async (occurrence) => {
      await expect(
        applySlideContentEdits("<div>One</div>", [
          { find: "One", replace: "Two", occurrence },
        ]),
      ).rejects.toThrow(
        `occurrence must be a positive integer, got ${occurrence}`,
      );
    },
  );

  it("errors on { occurrence: 2, expectedMatches: 0 } when one match exists, instead of treating it as a no-op", async () => {
    await expect(
      applySlideContentEdits("<div>One</div>", [
        { find: "One", replace: "Two", occurrence: 2, expectedMatches: 0 },
      ]),
    ).rejects.toThrow("replace expected 0 match(es), found 1");
  });

  it("still treats { expectedMatches: 0 } as a no-op when zero matches exist, occurrence included", async () => {
    const result = await applySlideContentEdits("<div>One</div>", [
      { find: "Missing", replace: "Two", occurrence: 1, expectedMatches: 0 },
    ]);

    expect(result.content).toBe("<div>One</div>");
    expect(result.applied).toEqual(["replace:0"]);
  });
});

describe("SlideContentEditError transport contract", () => {
  it("marks an unmatched find as a caller-correctable contract error", async () => {
    const slide = '<div style="background: #0a0a0a; color: #faf9f5;">Hi</div>';

    const error = await applySlideContentEdits(slide, [
      {
        op: "replace",
        find: "background: #ffffff; color: #000000;",
        replace: "background: #faf9f5; color: #0a0a0a;",
        expectedMatches: 1,
      },
    ]).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(SlideContentEditError);
    expect(isActionContractError(error)).toBe(true);
    expect((error as SlideContentEditError).message).toContain(
      "replace expected 1 match(es), found 0",
    );
    expect(error).toMatchObject({
      errorCode: "slide_content_edit_failed",
      statusCode: 400,
    });
  });

  it("keeps every edit-op failure recognisable, not just replace", async () => {
    for (const edit of [
      { op: "insert-after" as const, marker: "nope", content: "x" },
      {
        op: "replace-between" as const,
        start: "nope",
        end: "also-nope",
        content: "x",
      },
    ]) {
      const error = await applySlideContentEdits("<div>Hi</div>", [edit]).catch(
        (caught: unknown) => caught,
      );
      expect(isActionContractError(error)).toBe(true);
    }
  });

  it("refuses a regex-replace pattern that can backtrack catastrophically", async () => {
    const error = await applySlideContentEdits("<p>aaaaaaaaaaaaaaaaaaaa!</p>", [
      { op: "regex-replace", pattern: "^([A-Za-z]+\\s?)+$", replace: "x" },
    ]).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(SlideContentEditError);
    expect((error as Error).message).toMatch(/cannot be run safely/i);
  });

  it("refuses quadratic overlap before scanning uncapped slide content", async () => {
    const error = await applySlideContentEdits("<p>aaaaaaaa</p>", [
      { op: "regex-replace", pattern: "^(a+)(a+)$", replace: "x" },
    ]).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(SlideContentEditError);
    expect((error as Error).message).toMatch(/cannot be run safely/i);
  });

  it("judges a regex-replace pattern with the flags it will run under", async () => {
    const safe = await applySlideContentEdits("<p>aaa</p>", [
      { op: "regex-replace", pattern: "(a|A)+", replace: "x" },
    ]);
    expect(safe.content).toContain("x");

    const error = await applySlideContentEdits("<p>aaa</p>", [
      { op: "regex-replace", pattern: "(a|A)+", replace: "x", flags: "i" },
    ]).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(SlideContentEditError);
  });

  it("refuses a pattern too long to analyze rather than stalling on it", async () => {
    const pattern = `^(${Array.from({ length: 400 }, (_, i) => `a${i}`).join("|")})+$`;
    const started = Date.now();
    const error = await applySlideContentEdits("<p>a1a2</p>", [
      { op: "regex-replace", pattern, replace: "x" },
    ]).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(SlideContentEditError);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it("keeps formatter failures out of the caller-correctable contract", async () => {
    const error = await applySlideContentEdits(
      "<div><span></div>",
      [],
      true,
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(SlideContentEditError);
    expect(isActionContractError(error)).toBe(false);
    expect((error as Error).message).toContain("Unexpected closing tag");
  });
});
