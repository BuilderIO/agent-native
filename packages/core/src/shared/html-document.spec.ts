import { describe, expect, it } from "vitest";

import { injectDocumentMarkup } from "./html-document";

describe("injectDocumentMarkup", () => {
  it("inserts before the last body closer without interpreting markup", () => {
    const sourceScript =
      '<script>const template = "</body>"; const money = "$&";</script>';
    const markup =
      '<script data-bridge>const escaped = "$&"; const template = "</body>";</script>';
    const html = `<html><body>${sourceScript}<main>screen</main></body></html>`;

    const result = injectDocumentMarkup(html, markup);

    expect(result).toBe(
      `<html><body>${sourceScript}<main>screen</main>${markup}</body></html>`,
    );
  });

  it("uses the last html closer or appends when the document has no body", () => {
    expect(injectDocumentMarkup("<html>screen</html>", "$&")).toBe(
      "<html>screen$&</html>",
    );
    expect(injectDocumentMarkup("screen", "$&")).toBe("screen$&");
  });

  it("prefers the real head closer over raw text and comments", () => {
    const sourceScript =
      '<script>const template = "</head>"; const money = "$&";</script>';
    const comment = "<!-- a literal </head> in a comment -->";
    expect(
      injectDocumentMarkup(
        `<html><head>${sourceScript}${comment}<meta content="</head>"><title>screen</title></head><body></body></html>`,
        "<script>$&</script>",
        { target: "head" },
      ),
    ).toBe(
      `<html><head>${sourceScript}${comment}<meta content="</head>"><title>screen</title><script>$&</script></head><body></body></html>`,
    );
  });
  it("leaves a fragment untouched when the requested closing tag is required", () => {
    const html = '<body><script>const quoted="</head>"</script></body>';
    expect(
      injectDocumentMarkup(html, "<meta>", {
        target: "head",
        onlyIfTargetExists: true,
      }),
    ).toBe(html);
    expect(
      injectDocumentMarkup("<head></head>", "<meta>", {
        target: "head",
        onlyIfTargetExists: true,
      }),
    ).toBe("<head><meta></head>");
  });
});

describe("injectDocumentMarkup against the reference tokenizer", () => {
  const RAW_TEXT_TAG_NAMES = new Set(["script", "style", "textarea", "title"]);

  function referenceTagEndIndex(html: string, start: number): number {
    let quote: '"' | "'" | null = null;
    for (let index = start; index < html.length; index += 1) {
      const character = html[index];
      if (quote) {
        if (character === quote) quote = null;
        continue;
      }
      if (character === '"' || character === "'") {
        quote = character;
        continue;
      }
      if (character === ">") return index;
    }
    return -1;
  }

  function referenceTagNameAt(html: string, start: number): string | null {
    const match = /^[A-Za-z][\w:-]*/.exec(html.slice(start));
    return match?.[0]?.toLowerCase() ?? null;
  }

  function referenceRawTextCloseIndex(
    html: string,
    tag: string,
    start: number,
  ): number {
    const pattern = new RegExp(`<\\/${tag}\\s*>`, "gi");
    pattern.lastIndex = start;
    return pattern.exec(html)?.index ?? -1;
  }

  function referenceClosingTagIndex(
    html: string,
    tag: string,
    last: boolean,
  ): number {
    let index = -1;
    let cursor = 0;
    while (cursor < html.length) {
      const tagStart = html.indexOf("<", cursor);
      if (tagStart === -1) break;
      if (html.startsWith("<!--", tagStart)) {
        const commentEnd = html.indexOf("-->", tagStart + 4);
        cursor = commentEnd === -1 ? html.length : commentEnd + 3;
        continue;
      }
      const closing = html[tagStart + 1] === "/";
      const nameStart = tagStart + (closing ? 2 : 1);
      const tagName = referenceTagNameAt(html, nameStart);
      if (!tagName) {
        cursor = tagStart + 1;
        continue;
      }
      const tagEnd = referenceTagEndIndex(html, nameStart + tagName.length);
      if (tagEnd === -1) break;
      if (
        closing &&
        tagName === tag &&
        !/\S/.test(html.slice(nameStart + tagName.length, tagEnd))
      ) {
        index = tagStart;
        if (!last) return index;
      }
      if (!closing && RAW_TEXT_TAG_NAMES.has(tagName)) {
        const rawTextEnd = referenceRawTextCloseIndex(
          html,
          tagName,
          tagEnd + 1,
        );
        cursor =
          rawTextEnd === -1 ? html.length : rawTextEnd + tagName.length + 3;
        continue;
      }
      cursor = tagEnd + 1;
    }
    return index;
  }

  function referenceInject(
    html: string,
    markup: string,
    target: "head" | "body",
  ): string {
    const at = (tag: string, last: boolean) =>
      referenceClosingTagIndex(html, tag, last);
    for (const [tag, last] of [
      [target, target === "body"],
      ["body", true],
      ["html", true],
    ] as const) {
      const index = at(tag, last);
      if (index !== -1)
        return html.slice(0, index) + markup + html.slice(index);
    }
    return html + markup;
  }

  function makeRandom(seed: number) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
  }

  const FRAGMENTS = [
    "<html>",
    "</html>",
    "<head>",
    "</head>",
    "<body>",
    "</body>",
    "</ body>",
    "</body >",
    "</BODY\n>",
    "<BoDy class='a>b'>",
    "<div class=\"x>y\" data-k='</body>'>",
    "</div>",
    "<script>",
    "</script>",
    "</script >",
    "<style>",
    "</style>",
    "<title>",
    "</title>",
    "<textarea>",
    "</textarea>",
    "<!-- c -->",
    "<!-- </body> -->",
    "<!-->",
    "<!--",
    "-->",
    "<!DOCTYPE html>",
    "<",
    "< body>",
    "<3",
    "<a",
    '<a href="x',
    "<a b=it's>",
    "'",
    '"',
    ">",
    "text ",
    "\n",
    "</constructor>",
    "<__proto__>",
    "<svg:path d='M0'/>",
    "<template>",
    "</template>",
    "&amp;",
  ];

  it("places markup exactly where the reference tokenizer does", () => {
    const random = makeRandom(7);
    for (let round = 0; round < 4000; round += 1) {
      const length = 1 + Math.floor(random() * 24);
      let html = "";
      for (let part = 0; part < length; part += 1) {
        html += FRAGMENTS[Math.floor(random() * FRAGMENTS.length)];
      }
      for (const target of ["head", "body"] as const) {
        expect({
          html,
          result: injectDocumentMarkup(html, "[M]", { target }),
        }).toEqual({ html, result: referenceInject(html, "[M]", target) });
      }
    }
  });

  it("keeps an unterminated tag from hiding earlier closers", () => {
    const html = '<html><body></body><a href="oops';
    expect(injectDocumentMarkup(html, "[M]")).toBe(
      referenceInject(html, "[M]", "body"),
    );
  });
});
