// @vitest-environment jsdom

import { Schema, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import { EditorState } from "@tiptap/pm/state";
import { EditorView } from "@tiptap/pm/view";
import { describe, expect, it } from "vitest";

import {
  createSuggestionHighlightPlugin,
  suggestionHighlightKey,
  type SuggestionHighlightSpec,
} from "./SuggestionHighlight";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { group: "block", content: "text*", toDOM: () => ["p", 0] },
    codeBlock: {
      group: "block",
      content: "text*",
      code: true,
      marks: "",
      toDOM: () => ["pre", ["code", 0]],
    },
    text: {},
  },
});

const code = ["const total = 1;", "log(total);", "return total;"].join("\n");
const fence = "```js\n";

function page(fenced = `${fence}${code}\n\`\`\`\n\nAfter.`) {
  return {
    source: fenced,
    codeStart: fenced.indexOf(code.slice(0, 5)),
  };
}

function mounted(specs: SuggestionHighlightSpec[], activeId?: string) {
  const blocks: ProseMirrorNode[] = [
    schema.node("codeBlock", null, schema.text(code)),
    schema.node("paragraph", null, schema.text("After.")),
  ];
  const state = EditorState.create({
    doc: schema.node("doc", null, blocks),
    plugins: [createSuggestionHighlightPlugin()],
  });
  const mount = document.createElement("div");
  const view = new EditorView(mount, {
    state: state.apply(
      state.tr.setMeta(suggestionHighlightKey, {
        specs,
        activeId: activeId ?? null,
      }),
    ),
  });
  return { view, mount };
}

function replace(
  id: string,
  unit: string | undefined,
  from: number,
  oldText: string,
  newText: string,
  { source, codeStart } = page(),
): SuggestionHighlightSpec {
  const sourceFrom = codeStart + from;
  return {
    suggestionId: id,
    kind: oldText ? "replace" : newText.includes("\n") ? "add_block" : "insert",
    from: 1 + from,
    to: 1 + from + oldText.length,
    insertedText: newText,
    insertedPresentation: {
      source:
        source.slice(0, sourceFrom) +
        newText +
        source.slice(sourceFrom + oldText.length),
      from: sourceFrom,
      to: sourceFrom + newText.length,
    },
    ...(unit ? { unit } : {}),
  };
}

const rewrite = (unit?: string) => [
  replace(
    "lead",
    unit,
    0,
    "const total = 1;",
    "const sum = add(1, 2);\nconst avg = sum / 2;",
  ),
  replace("member", unit, code.indexOf("total)"), "total", "avg"),
];

const rows = (mount: HTMLElement) =>
  [...mount.querySelectorAll("pre .suggestion-code-line")].map(
    (row) => row.textContent,
  );

describe("SuggestionHighlight code line diffs", () => {
  it("draws a unit that rewrites code as removed lines and added lines", () => {
    const { view, mount } = mounted(rewrite("lead"));
    try {
      const pre = mount.querySelector("pre");
      if (!pre) throw new Error("The page has a code block");
      expect(
        [...pre.querySelectorAll(".suggestion-code-removed")]
          .map((mark) => mark.textContent)
          .join(""),
      ).toBe("const total = 1;log(total);");
      expect(rows(mount)).toEqual([
        "const sum = add(1, 2);",
        "const avg = sum / 2;",
        "log(avg);",
      ]);
      expect(pre.textContent).toBe(
        "const total = 1;\nlog(total);\nconst sum = add(1, 2);const avg = sum / 2;log(avg);return total;",
      );
      const widget = pre.querySelector(".suggestion-code-lines");
      expect(widget?.getAttribute("data-suggestion-id")).toBe("lead");
      expect(widget?.getAttribute("role")).toBe("button");
      expect(pre.querySelector(".suggestion-code-removed[role]")).toBeNull();
      const member = pre.querySelector('[data-suggestion-id="member"]');
      expect(member?.textContent).toBe("total");
      expect(
        member?.parentElement
          ?.closest("[data-suggestion-id]")
          ?.getAttribute("data-suggestion-id"),
      ).toBe("lead");
      expect(
        pre.querySelector(".suggestion-delete, .suggestion-insert"),
      ).toBeNull();
    } finally {
      view.destroy();
    }
  });

  it("lights up the whole unit when one of its pieces is active", () => {
    const { view, mount } = mounted(rewrite("lead"), "member");
    try {
      expect(
        mount
          .querySelector(".suggestion-code-lines")
          ?.classList.contains("suggestion-highlight--active"),
      ).toBe(true);
      expect(
        [...mount.querySelectorAll(".suggestion-code-removed")].every((mark) =>
          mark.classList.contains("suggestion-highlight--active"),
        ),
      ).toBe(true);
    } finally {
      view.destroy();
    }
  });

  it("keeps inline marks for a rename of one name per line", () => {
    const { view, mount } = mounted(
      [
        code.indexOf("total"),
        code.indexOf("total)"),
        code.lastIndexOf("total"),
      ].map((from, index) =>
        replace(
          index ? `rename-${index}` : "rename",
          "rename",
          from,
          "total",
          "sum",
        ),
      ),
    );
    try {
      expect(mount.querySelector(".suggestion-code-lines")).toBeNull();
      expect(mount.querySelectorAll("pre .suggestion-delete")).toHaveLength(3);
      expect(mount.querySelectorAll("pre .suggestion-insert")).toHaveLength(3);
    } finally {
      view.destroy();
    }
  });

  it("keeps inline marks for a suggestion with no unit", () => {
    const { view, mount } = mounted(rewrite());
    try {
      expect(mount.querySelector(".suggestion-code-lines")).toBeNull();
      expect(mount.querySelector("pre .suggestion-delete")).not.toBeNull();
    } finally {
      view.destroy();
    }
  });

  it("writes lines that only add after the line they follow, before the caret", () => {
    const end = code.indexOf("\n");
    const { view, mount } = mounted([
      replace("added", "added", end, "", "\nconst avg = total / 2;"),
    ]);
    try {
      expect(mount.querySelector(".suggestion-code-removed")).toBeNull();
      expect(rows(mount)).toEqual(["const avg = total / 2;"]);
      const { node, offset } = view.domAtPos(1 + end + 1, -1);
      const before = node.childNodes[offset - 1];
      expect(
        before instanceof HTMLElement &&
          before.classList.contains("suggestion-code-lines"),
      ).toBe(true);
    } finally {
      view.destroy();
    }
  });

  it("drops a block's indentation from the lines it writes", () => {
    const nested = page(
      `- Item\n\n\t${fence}\t${code.split("\n").join("\n\t")}\n\t\`\`\``,
    );
    const { view, mount } = mounted([
      replace(
        "nested",
        "nested",
        0,
        "const total = 1;",
        "const sum = 1;\n\tconst avg = 2;",
        nested,
      ),
    ]);
    try {
      expect(rows(mount)).toEqual(["const sum = 1;", "const avg = 2;"]);
    } finally {
      view.destroy();
    }
  });

  it("keeps inline marks when two units change the same line", () => {
    const { view, mount } = mounted([
      replace("first", "first", 0, "const", "let x = 0;\nlet"),
      replace("second", "second", code.indexOf("= 1"), "= 1", "= 2 + 3"),
    ]);
    try {
      expect(mount.querySelector(".suggestion-code-lines")).toBeNull();
      expect(mount.querySelectorAll("pre .suggestion-insert")).toHaveLength(2);
    } finally {
      view.destroy();
    }
  });
});
