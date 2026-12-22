// @vitest-environment happy-dom

import type { ResourceSuggestion } from "@agent-native/core/review";
import { docToNfm, nfmToDoc, type PMDoc } from "@shared/nfm";
import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { documentEditorSuggestionPresentations } from "./DocumentEditor";
import { markdownSuggestionOperationsForEditorRevision } from "./suggestions/markdown-operation";
import {
  createVisualEditorExtensions,
  suggestionHighlightSpec,
} from "./VisualEditor";

const storedWithBlankLines = [
  "Intro.",
  "",
  "```js",
  'const name = "team";',
  'const greeting = "hi";',
  "```",
  "",
  "Outro.",
].join("\n");

function savedLineBreakRemoval(): ResourceSuggestion {
  const editorText = docToNfm(nfmToDoc(storedWithBlankLines));
  const joinAt = editorText.indexOf('"team";\nconst') + '"team";'.length;
  const [operation] = markdownSuggestionOperationsForEditorRevision({
    before: storedWithBlankLines,
    after: editorText.slice(0, joinAt) + editorText.slice(joinAt + 1),
    replacements: [],
  });
  expect(operation).toMatchObject({
    kind: "delete_text",
    before: { changedText: "\n" },
  });
  return {
    id: "line-break",
    status: "pending",
    revision: 1,
    baseRevision: "revision",
    operations: [defined(operation)],
  } as ResourceSuggestion;
}

function defined<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("Missing value");
  return value;
}

describe("a saved suggestion removing a line break inside a code block", () => {
  it.each([
    ["the stored page, as after a reload", () => storedWithBlankLines],
    [
      "the editor's own Markdown",
      (editor: Editor) => docToNfm(editor.getJSON() as PMDoc),
    ],
  ])("marks the removed break when drawn on %s", (_label, current) => {
    const editor = new Editor({
      extensions: createVisualEditorExtensions(),
      content: nfmToDoc(storedWithBlankLines),
    });
    try {
      const presentations = documentEditorSuggestionPresentations({
        savedSuggestions: [savedLineBreakRemoval()],
        drafts: [],
        currentMarkdown: current(editor),
        editingSuggestionId: null,
        pendingSuggestionId: null,
        transitions: new Map(),
      });
      expect(presentations).toHaveLength(1);
      const { doc } = editor.state;
      const spec = defined(
        suggestionHighlightSpec(doc, defined(presentations[0])),
      );
      expect(spec.kind).toBe("delete");
      expect(doc.textBetween(spec.from, spec.to)).toBe("\n");
      expect(doc.resolve(spec.from).parent.type.name).toBe("codeBlock");
      expect(doc.textBetween(spec.from - 7, spec.from)).toBe('"team";');
    } finally {
      editor.destroy();
    }
  });
});
