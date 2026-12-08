// @vitest-environment happy-dom

import { nfmToDoc } from "@shared/nfm";
import { getSchema } from "@tiptap/core";
import { deleteSelection } from "@tiptap/pm/commands";
import { keymap } from "@tiptap/pm/keymap";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import {
  EditorState,
  NodeSelection,
  Plugin,
  TextSelection,
} from "@tiptap/pm/state";
import { EditorView } from "@tiptap/pm/view";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { blockActionLocks } from "../block-actions";
import { createVisualEditorExtensions } from "../VisualEditor";
import { suggestingReadOnlyBlocksPlugin } from "./read-only-blocks";

const schema = getSchema(createVisualEditorExtensions());

const PAGE = [
  "Intro paragraph.",
  "",
  "![Diagram](https://example.com/diagram.png)",
  "",
  "Closing paragraph.",
].join("\n");

const backspaceDeletes = () => keymap({ Backspace: deleteSelection });

let view: EditorView | null = null;

afterEach(() => {
  view?.dom.parentElement?.remove();
  view?.destroy();
  view = null;
  vi.useRealTimers();
});

function mount({
  suggesting = true,
  before = [],
  after = [],
}: { suggesting?: boolean; before?: Plugin[]; after?: Plugin[] } = {}) {
  const onRefused = vi.fn();
  const state = EditorState.create({
    doc: schema.nodeFromJSON(nfmToDoc(PAGE)),
    plugins: [
      ...before,
      suggestingReadOnlyBlocksPlugin(() => suggesting, onRefused),
      ...after,
    ],
  });
  const mounted = new EditorView(
    document.body.appendChild(document.createElement("div")),
    { state },
  );
  view = mounted;
  return { view: mounted, onRefused };
}

function image(state: EditorState) {
  const nodes: { pos: number; node: ProseMirrorNode }[] = [];
  state.doc.descendants((node, pos) => {
    nodes.push({ pos, node });
  });
  const found = nodes.find(({ node }) => node.type.name === "image");
  if (!found) throw new Error("The page has no image");
  return found;
}

function selectImage(target: EditorView) {
  const { pos } = image(target.state);
  target.dispatch(
    target.state.tr.setSelection(NodeSelection.create(target.state.doc, pos)),
  );
}

function pressBackspace(target: Element) {
  target.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Backspace",
      code: "Backspace",
      keyCode: 8,
      bubbles: true,
      cancelable: true,
    }),
  );
}

function deleteImage(target: EditorView) {
  const { pos, node } = image(target.state);
  target.dispatch(target.state.tr.delete(pos, pos + node.nodeSize));
}

describe("telling the page a suggestion was refused", () => {
  it("tells the page when Backspace on a selected image is refused", () => {
    const { view: editor, onRefused } = mount({ after: [backspaceDeletes()] });
    selectImage(editor);
    pressBackspace(editor.dom);
    expect(onRefused).toHaveBeenCalledTimes(1);
    expect(image(editor.state).node.type.name).toBe("image");
  });

  it("tells the page when an earlier handler takes the key press", () => {
    const takesBackspace = new Plugin({
      props: {
        handleDOMEvents: {
          keydown: (target) => deleteSelection(target.state, target.dispatch),
        },
      },
    });
    const { view: editor, onRefused } = mount({ before: [takesBackspace] });
    selectImage(editor);
    pressBackspace(editor.dom);
    expect(onRefused).toHaveBeenCalledTimes(1);
    expect(image(editor.state).node.type.name).toBe("image");
  });

  it("stays quiet when the refused change didn't follow any input", () => {
    const { view: editor, onRefused } = mount();
    deleteImage(editor);
    expect(onRefused).not.toHaveBeenCalled();
    expect(image(editor.state).node.type.name).toBe("image");
  });

  it("stays quiet when the input was somewhere else on the page", () => {
    const { view: editor, onRefused } = mount();
    const field = document.body.appendChild(document.createElement("input"));
    pressBackspace(field);
    deleteImage(editor);
    field.remove();
    expect(onRefused).not.toHaveBeenCalled();
  });

  it("stays quiet once the input is a moment old", () => {
    vi.useFakeTimers({ toFake: ["performance"] });
    const { view: editor, onRefused } = mount();
    pressBackspace(editor.dom);
    vi.advanceTimersByTime(1000);
    deleteImage(editor);
    expect(onRefused).not.toHaveBeenCalled();
  });

  it("stays quiet when the key press makes an edit it allows", () => {
    const { view: editor, onRefused } = mount();
    pressBackspace(editor.dom);
    editor.dispatch(editor.state.tr.insertText("X", 1));
    expect(onRefused).not.toHaveBeenCalled();
    expect(editor.state.doc.textContent).toContain("XIntro");
  });

  it("stays quiet when only another plugin's follow-up change is refused", () => {
    const tidy = new Plugin({
      appendTransaction(transactions, _before, state) {
        if (!transactions.some((transaction) => transaction.docChanged))
          return null;
        const { pos, node } = image(state);
        return state.tr.delete(pos, pos + node.nodeSize);
      },
    });
    const { view: editor, onRefused } = mount({ after: [tidy] });
    pressBackspace(editor.dom);
    editor.dispatch(editor.state.tr.insertText("X", 1));
    expect(onRefused).not.toHaveBeenCalled();
    expect(editor.state.doc.textContent).toContain("XIntro");
    expect(image(editor.state).node.type.name).toBe("image");
  });

  it("stays quiet while the block menu checks what it may do", () => {
    const { view: editor, onRefused } = mount();
    pressBackspace(editor.dom);
    const { pos, node } = image(editor.state);
    expect(blockActionLocks(editor.state, pos, node).remove).toBe("suggesting");
    expect(onRefused).not.toHaveBeenCalled();
  });

  it("stays quiet outside Suggesting mode", () => {
    const { view: editor, onRefused } = mount({
      suggesting: false,
      after: [backspaceDeletes()],
    });
    selectImage(editor);
    pressBackspace(editor.dom);
    expect(onRefused).not.toHaveBeenCalled();
    expect(() => image(editor.state)).toThrow("The page has no image");
  });
});

describe("typing after a click on a part suggestions can't change", () => {
  beforeEach(() => {
    Object.defineProperty(document, "elementFromPoint", {
      configurable: true,
      value: () => null,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(document, "elementFromPoint");
  });

  function placeCaret(target: EditorView, pos: number) {
    target.dispatch(
      target.state.tr.setSelection(TextSelection.create(target.state.doc, pos)),
    );
  }

  function press(target: Element) {
    target.dispatchEvent(
      new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true,
        clientX: -1000,
        clientY: -1000,
      }),
    );
  }

  function type(target: EditorView) {
    const event = new InputEvent("beforeinput", {
      inputType: "insertText",
      data: "x",
      bubbles: true,
      cancelable: true,
    });
    target.dom.dispatchEvent(event);
    return event.defaultPrevented;
  }

  function readOnlyPart(target: EditorView) {
    const part = target.dom.querySelector("[data-suggesting-read-only]");
    if (!part) throw new Error("The page has no read-only part");
    return part;
  }

  it("tells the page and keeps the text when typing follows the click", () => {
    const { view: editor, onRefused } = mount({ after: [backspaceDeletes()] });
    placeCaret(editor, 3);
    press(readOnlyPart(editor));
    expect(type(editor)).toBe(true);
    pressBackspace(editor.dom);
    expect(onRefused).toHaveBeenCalledTimes(2);
    expect(editor.state.doc.textContent).toContain("Intro paragraph.");
    expect(editor.state.selection.from).toBe(3);
  });

  it("keeps stopping typing when someone else edits the page", () => {
    const { view: editor, onRefused } = mount();
    placeCaret(editor, 3);
    press(readOnlyPart(editor));
    editor.dispatch(editor.state.tr.insertText("New ", 1));
    expect(editor.state.selection.from).toBe(7);
    expect(type(editor)).toBe(true);
    expect(onRefused).toHaveBeenCalledTimes(1);
  });

  it("lets typing through once an undo moves the caret", () => {
    const { view: editor, onRefused } = mount();
    placeCaret(editor, 3);
    press(readOnlyPart(editor));
    editor.dom.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "z",
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    const undo = editor.state.tr.insertText("Back ", 1);
    undo.setSelection(TextSelection.create(undo.doc, 2));
    editor.dispatch(undo);
    expect(type(editor)).toBe(false);
    expect(onRefused).not.toHaveBeenCalled();
  });

  it("lets typing through once the caret moves", () => {
    const { view: editor, onRefused } = mount();
    placeCaret(editor, 3);
    press(readOnlyPart(editor));
    placeCaret(editor, 5);
    expect(type(editor)).toBe(false);
    expect(onRefused).not.toHaveBeenCalled();
  });

  it("lets typing through after a click on text", () => {
    const { view: editor, onRefused } = mount();
    placeCaret(editor, 3);
    press(readOnlyPart(editor));
    const paragraph = editor.dom.querySelector("p");
    if (!paragraph) throw new Error("The page has no paragraph");
    press(paragraph);
    expect(type(editor)).toBe(false);
    expect(onRefused).not.toHaveBeenCalled();
  });

  it("lets typing through once the page loses focus", () => {
    const { view: editor, onRefused } = mount();
    placeCaret(editor, 3);
    press(readOnlyPart(editor));
    editor.dom.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    expect(type(editor)).toBe(false);
    expect(onRefused).not.toHaveBeenCalled();
  });

  it("marks nothing outside Suggesting mode", () => {
    const { view: editor, onRefused } = mount({ suggesting: false });
    expect(editor.dom.querySelector("[data-suggesting-read-only]")).toBeNull();
    placeCaret(editor, 3);
    const picture = editor.nodeDOM(image(editor.state).pos);
    if (!(picture instanceof Element)) throw new Error("The image isn't drawn");
    press(picture);
    expect(type(editor)).toBe(false);
    expect(onRefused).not.toHaveBeenCalled();
  });
});
