import { formQuestionBlockRaw } from "@shared/form-question-block";
import { describe, expect, it, vi } from "vitest";

import type { FormCanvasColumn } from "./form-canvas-context";
import { formQuestionFocusRequests } from "./form-canvas-context";
import {
  buildFormSlashItems,
  formPageAskedPropertyIds,
  type FormSlashEditor,
} from "./form-slash-items";

function column(
  id: string,
  name: string,
  extra: Partial<FormCanvasColumn> = {},
): FormCanvasColumn {
  return {
    id,
    name,
    type: "text",
    answerType: "text",
    choices: [],
    primaryBody: false,
    status: "ready",
    ...extra,
  };
}

function recordingEditor() {
  const inserted: unknown[] = [];
  const editor: FormSlashEditor = {
    chain: () => ({
      focus: () => ({
        insertContent: (content: unknown) => {
          inserted.push(content);
          return { run: () => true };
        },
      }),
    }),
  };
  return { editor, inserted };
}

describe("the form page's slash items", () => {
  const columns = new Map([
    ["name", column("name", "Name")],
    ["email", column("email", "Email", { type: "email", answerType: "email" })],
    [
      "arm",
      column("arm", "Study arm", { type: "select", answerType: "one_choice" }),
    ],
    ["made", column("made", "Untitled question", { status: "creating" })],
    [
      "body",
      column("body", "Content", {
        type: "blocks",
        answerType: "long_text",
        primaryBody: true,
      }),
    ],
    [
      "files",
      column("files", "Consent scan", {
        type: "files_media",
        answerType: null,
      }),
    ],
  ]);

  it("offers each kind of question, then the columns no question asks for yet", () => {
    const items = buildFormSlashItems({
      columns,
      asked: new Set(["name", "email"]),
      kindLabel: (kind) => `kind:${kind}`,
      questionLabel: "Question",
      searchWords: "question form",
      addQuestion: () => "new",
    });

    expect(
      items
        .filter((item) => item.group === "questions")
        .map((item) => item.title),
    ).toEqual([
      "kind:text",
      "kind:select",
      "kind:multi_select",
      "kind:email",
      "kind:number",
      "kind:date",
      "kind:checkbox",
      "kind:url",
      "kind:phone",
    ]);
    expect(
      items
        .filter((item) => item.group === "columns")
        .map((item) => item.title),
    ).toEqual(["Study arm"]);
  });

  it("adds a new question's column and asks for it with the block it inserts", () => {
    const addQuestion = vi.fn(() => "fqNewColumn");
    const text = buildFormSlashItems({
      columns,
      asked: new Set(),
      kindLabel: (kind) => kind,
      questionLabel: "Question",
      searchWords: "question",
      addQuestion,
    }).find((item) => item.group === "questions");
    const { editor, inserted } = recordingEditor();
    text?.action(editor);

    expect(addQuestion).toHaveBeenCalledWith("text");
    expect(inserted).toHaveLength(1);
    expect(JSON.stringify(inserted[0])).toContain(
      'propertyId=\\"fqNewColumn\\"',
    );
    expect(formQuestionFocusRequests.has("fqNewColumn")).toBe(true);
  });

  it("reads which columns the live page already asks for", () => {
    const nodes = [
      {
        type: { name: "registryBlock" },
        attrs: {
          blockType: "form-question",
          __raw: formQuestionBlockRaw("q1", {
            propertyId: "email",
            required: true,
          }),
        },
      },
      { type: { name: "paragraph" }, attrs: {} },
      {
        type: { name: "registryBlock" },
        attrs: {
          blockType: "clip-embed",
          __raw: '<ClipEmbed propertyId="x" />',
        },
      },
    ];
    expect([
      ...formPageAskedPropertyIds({
        descendants: (visit) => nodes.forEach((node) => visit(node)),
      }),
    ]).toEqual(["email"]);
  });
});
