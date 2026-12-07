// @vitest-environment jsdom

import type { ResourceSuggestion } from "@agent-native/core/review";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { SuggestionChange } from "./SuggestionChange";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, values?: Record<string, string>) =>
    (
      ({
        "comments.suggestedChange": "Suggested change",
        "comments.suggestionReplaceWith": "Replace “{{old}}” with “{{new}}”",
        "comments.suggestionAddText": "Add “{{text}}”",
        "comments.suggestionRemoveText": "Remove “{{text}}”",
        "comments.suggestionAddParagraph": "Add paragraph “{{text}}”",
        "comments.suggestionRemoveParagraph": "Remove paragraph “{{text}}”",
        "comments.suggestionFormat": "Format “{{text}}”: {{formats}}",
        "comments.suggestionRemoveFormat":
          "Remove formatting from “{{text}}”: {{formats}}",
        "editor.bold": "Bold",
        "editor.italic": "Italic",
        "editor.link": "Link",
      }) as Partial<Record<string, string>>
    )[key]?.replace(
      /\{\{(\w+)\}\}/g,
      (_, name: string) => values?.[name] ?? "",
    ) ?? key,
}));

type Operation = ResourceSuggestion["operations"][number];

function edit(before: string, from: number, to: number, inserted: string) {
  const after = before.slice(0, from) + inserted + before.slice(to);
  return {
    id: "edit",
    ordinal: 0,
    kind: "replace_text",
    anchor: { from, to },
    before: { markdown: before, changedText: before.slice(from, to) },
    after: { markdown: after, changedText: inserted },
    schemaVersion: 1,
  } as unknown as Operation;
}

function sentence(operation: Operation, kind?: string) {
  const html = renderToStaticMarkup(
    <SuggestionChange
      operations={[kind ? ({ ...operation, kind } as Operation) : operation]}
    />,
  );
  return new DOMParser().parseFromString(html, "text/html").body.textContent;
}

it("says a bold-only change makes the words bold", () => {
  const page = "The part is the permit.";
  const from = page.indexOf("permit");
  expect(
    sentence(edit(page, from, from + 6, "**permit**"), "set_inline_mark"),
  ).toBe("Format “permit”: Bold");
  const bold = "The part is the **permit**.";
  const boldFrom = bold.indexOf("**permit**");
  expect(
    sentence(
      edit(bold, boldFrom, boldFrom + 10, "*permit*"),
      "set_inline_mark",
    ),
  ).toBe("Format “permit”: ItalicRemove formatting from “permit”: Bold");
});

it("keeps saying Replace when the words change too", () => {
  const page = "The part is the permit.";
  const from = page.indexOf("permit");
  expect(sentence(edit(page, from, from + 6, "**license**"))).toBe(
    "Replace “permit” with “license”",
  );
});

it("reads a deleted code line as the whole line", () => {
  const page =
    'Intro.\n\n```js\nconst name = "team";\nconst unused = 1;\nconst greeting = "hi";\n```';
  const from = page.indexOf("const unused");
  const to = page.indexOf(' = "hi"');
  expect(sentence(edit(page, from, to, "const greeting"))).toBe(
    "Remove “const unused = 1;”",
  );
  const line = page.indexOf("\nconst unused");
  expect(sentence(edit(page, line, line + 18, ""), "delete_text")).toBe(
    "Remove “const unused = 1;”",
  );
});

it("previews words replaced across a blank line", () => {
  const page = "First paragraph ends here.\n\nSecond paragraph starts here.";
  const from = page.indexOf("here.");
  const to = page.indexOf("Second") + 6;
  const text = sentence(edit(page, from, to, "now and the second"));
  expect(text).not.toContain("previewUnavailable");
  expect(text).toContain("here.");
  expect(text).toContain("now and the second");
});

it("leaves out where removed link text pointed", () => {
  const page = "Read the [park rules](https://example.com/rules) before we go.";
  const from = page.indexOf("[park");
  const to = page.indexOf(" before");
  expect(sentence(edit(page, from, to, ""), "delete_text")).toBe(
    "Remove “park rules”",
  );
  expect(
    sentence(edit(page, from, to, "[trail rules](https://example.com/rules)")),
  ).not.toContain("example.com");
  expect(
    sentence(edit(page, from, to, "[trail rules](https://example.com/trail)")),
  ).toContain("(https://example.com/trail)");
  const long = "https://example.com/a-very-long-path/that-stays-the-same";
  const longPage = `Read the [park rules](${long}) before we go.`;
  expect(
    sentence(
      edit(
        longPage,
        from,
        longPage.indexOf(" before"),
        `[trail rules](${long})`,
      ),
    ),
  ).not.toContain("example.com");
  const permit = "Get the [permit](https://example.com/permit) today.";
  expect(
    sentence(
      edit(
        permit,
        permit.indexOf("[permit"),
        permit.indexOf(" today"),
        "[**permit**](https://example.com/permit)",
      ),
      "set_inline_mark",
    ),
  ).toBe("Format “permit”: Bold");
});

it("tells a code block's own lines from the paragraphs after it", () => {
  const nested = "````md\n```\n````\nTail.";
  const tail = nested.indexOf("Tail.");
  expect(
    sentence(edit(nested, tail, tail, "New paragraph\n"), "insert_text"),
  ).toContain("Add paragraph");
  const tilde = "Intro.\n~~~\nfirst\nlast\n~~~";
  const last = tilde.indexOf("last");
  expect(
    sentence(edit(tilde, last, last, "middle\n"), "insert_text"),
  ).not.toContain("Add paragraph");
});
