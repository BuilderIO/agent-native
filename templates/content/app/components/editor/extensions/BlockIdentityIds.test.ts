// @vitest-environment happy-dom

import { planDocReconcile } from "@agent-native/toolkit/editor";
import {
  BLOCK_IDENTITY_ATTR,
  BLOCK_IDENTITY_NODE_TYPES,
  blockIdentityIdOf,
} from "@shared/block-identity-ids";
import { docToNfm, nfmToDoc } from "@shared/nfm";
import { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { ySyncPluginKey } from "@tiptap/y-tiptap";
import { afterEach, describe, expect, it } from "vitest";

import {
  blockPlaces,
  editorDocBlockIds,
  stampBlockIdentityIds,
} from "../block-links";
import {
  createVisualEditorExtensions,
  parseNfmForCollabMerge,
} from "../VisualEditor";
import {
  copiedSlice,
  pastedSlice,
  withHeldBlockIdentityIds,
} from "./BlockIdentityIds";

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

function open(nfm: string) {
  editor = new Editor({
    extensions: createVisualEditorExtensions({}),
    content: nfmToDoc(nfm),
  });
  return editor;
}

function stamp(target: Editor, ids: string[]) {
  const { shape } = editorDocBlockIds(target.state.doc);
  const idsByPath = Object.fromEntries(
    ids.map((id, index) => [`${index}`, id]),
  );
  expect(stampBlockIdentityIds(target, { shape, idsByPath })).toBe("stamped");
}

function held(target: Editor) {
  return blockPlaces(target.state.doc)
    .filter(({ path }) => !path.includes("."))
    .map(({ node }) => [
      node.textContent,
      node.attrs[BLOCK_IDENTITY_ATTR] ?? null,
    ]);
}

function textEnd(target: Editor, index: number) {
  const place = blockPlaces(target.state.doc)
    .filter(({ path }) => !path.includes("."))
    .find((_, position) => position === index);
  if (!place) throw new Error("Expected the fixture to have the block");
  return place.pos + place.node.nodeSize - 1;
}

describe("block identity IDs in the editor", () => {
  it("keeps the ID on the first half of a split", () => {
    const target = open("Apples ripen. Pears bruise.");
    stamp(target, ["block_a"]);
    target.commands.setTextSelection(
      textEnd(target, 0) - " Pears bruise.".length,
    );
    target.commands.splitBlock();

    expect(held(target)).toEqual([
      ["Apples ripen.", "block_a"],
      [" Pears bruise.", null],
    ]);
  });

  it("keeps the ID on the block Enter pushes down, not the empty line above it", () => {
    const target = open("Apples ripen.");
    stamp(target, ["block_a"]);
    target.commands.setTextSelection(1);
    target.commands.splitBlock();

    expect(held(target)).toEqual([
      ["", null],
      ["Apples ripen.", "block_a"],
    ]);
  });

  it("leaves a duplicate without the original's ID", () => {
    const target = open("Apples ripen.\nPears bruise.");
    stamp(target, ["block_a", "block_b"]);
    const first = target.state.doc.child(0);
    target.view.dispatch(target.state.tr.insert(first.nodeSize, first));

    expect(held(target)).toEqual([
      ["Apples ripen.", "block_a"],
      ["Apples ripen.", null],
      ["Pears bruise.", "block_b"],
    ]);
  });

  it("keeps the ID through a change of type and a drag", () => {
    const target = open("Apples ripen.\nPears bruise.\nPlums fall.");
    stamp(target, ["block_a", "block_b", "block_c"]);
    target.commands.setTextSelection(2);
    target.commands.setNode("heading", { level: 1 });
    const first = target.state.doc.child(0);
    const tr = target.state.tr.delete(0, first.nodeSize);
    target.view.dispatch(tr.insert(tr.doc.child(0).nodeSize, first));

    expect(held(target)).toEqual([
      ["Pears bruise.", "block_b"],
      ["Apples ripen.", "block_a"],
      ["Plums fall.", "block_c"],
    ]);
    expect(target.state.doc.child(1).type.name).toBe("heading");
  });

  it("gives a deleted block's ID to no other block put in its place", () => {
    const target = open("Apples ripen.\nPears bruise.");
    stamp(target, ["block_a", "block_b"]);
    const first = target.state.doc.child(0);
    const other = target.state.schema.node(
      "paragraph",
      null,
      target.state.schema.text("Plums falling"),
    );
    expect(other.nodeSize).toBe(first.nodeSize);
    target.view.dispatch(target.state.tr.replaceWith(0, first.nodeSize, other));

    expect(held(target)).toEqual([
      ["Plums falling", null],
      ["Pears bruise.", "block_b"],
    ]);
  });

  it("leaves IDs alone in a change from another tab", () => {
    const target = open("Apples ripen.");
    stamp(target, ["block_a"]);
    const first = target.state.doc.child(0);
    target.view.dispatch(
      target.state.tr
        .insert(first.nodeSize, first)
        .setMeta(ySyncPluginKey, { isChangeOrigin: true }),
    );

    expect(held(target)).toEqual([
      ["Apples ripen.", "block_a"],
      ["Apples ripen.", "block_a"],
    ]);
  });

  it("never writes an ID into the page's Markdown or HTML", () => {
    const target = open("# Title\nApples ripen.");
    stamp(target, ["block_a", "block_b"]);

    expect(docToNfm(target.getJSON() as never)).toBe("# Title\nApples ripen.");
    expect(target.getHTML()).not.toContain("block_");
  });

  it("never copies an ID into the clipboard, even from inside a callout or list", () => {
    for (const nfm of [
      '<callout icon="💡">\n\tInside text\n</callout>',
      "- First item\n- Second item",
    ]) {
      editor?.destroy();
      const target = open(nfm);
      const places = blockPlaces(target.state.doc);
      const ids = Object.fromEntries(
        places.map(({ path }) => [path, `block_${path}`]),
      );
      const { shape } = editorDocBlockIds(target.state.doc);
      expect(stampBlockIdentityIds(target, { shape, idsByPath: ids })).toBe(
        "stamped",
      );
      const heldIds = () =>
        blockPlaces(target.state.doc)
          .flatMap(({ node }) => blockIdentityIdOf(node) ?? [])
          .sort((a, b) => a.localeCompare(b));
      const before = heldIds();
      const inner = places.find(({ node }) => node.isTextblock);
      if (!inner) throw new Error("Expected the fixture to have text");
      target.commands.setTextSelection({
        from: inner.pos + 2,
        to: inner.pos + 5,
      });

      const { dom, slice } = target.view.serializeForClipboard(
        target.state.selection.content(),
      );
      expect(slice.openStart).toBeGreaterThan(1);
      expect(dom.innerHTML).not.toContain("block_");
      expect(dom.innerHTML).not.toContain(
        `${BLOCK_IDENTITY_ATTR}&quot;:&quot;`,
      );

      const length = target.state.doc.textContent.length;
      target.commands.setTextSelection(target.state.doc.content.size - 1);
      target.view.pasteHTML(dom.innerHTML);
      expect(target.state.doc.textContent.length).toBe(length + 3);
      expect(heldIds()).toEqual(before);
    }
  });

  it("keeps the IDs of whole blocks a drag carries, and of no block it cuts", () => {
    const target = open("Apples ripen.\nPears bruise.\nPlums fall.");
    stamp(target, ["block_a", "block_b", "block_c"]);
    target.commands.setTextSelection({ from: 3, to: textEnd(target, 2) - 2 });

    const { dom, slice } = target.view.serializeForClipboard(
      target.state.selection.content(),
    );
    const ids = (dragged: boolean) => {
      const { content } = pastedSlice(slice, dragged);
      return Array.from({ length: content.childCount }, (_, index) =>
        blockIdentityIdOf(content.child(index)),
      );
    };
    expect(dom.innerHTML).not.toContain("block_");
    expect(ids(true)).toEqual([null, "block_b", null]);
    expect(ids(false)).toEqual([null, null, null]);
  });

  it("moves a dragged block's ID with it", () => {
    const target = open("Apples ripen.\nPears bruise.\nPlums fall.");
    stamp(target, ["block_a", "block_b", "block_c"]);
    const from = target.state.doc.child(0).nodeSize;
    const to = from + target.state.doc.child(1).nodeSize;
    const dragged = pastedSlice(
      copiedSlice(target.state.doc.slice(from, to)),
      true,
    );
    const tr = target.state.tr.delete(from, to);
    target.view.dispatch(
      tr.replace(tr.doc.content.size, tr.doc.content.size, dragged),
    );

    expect(held(target)).toEqual([
      ["Apples ripen.", "block_a"],
      ["Plums fall.", "block_c"],
      ["Pears bruise.", "block_b"],
    ]);
  });

  it("stamps only a tree with the shape the IDs were read from, and never over an ID", () => {
    const target = open("Apples ripen.\nPears bruise.");
    const { shape } = editorDocBlockIds(target.state.doc);
    expect(
      stampBlockIdentityIds(target, {
        shape: "shape_other",
        idsByPath: { "0": "block_a" },
      }),
    ).toBe("mismatch");
    expect(
      stampBlockIdentityIds(target, { shape, idsByPath: { "0": "block_a" } }),
    ).toBe("stamped");
    expect(
      stampBlockIdentityIds(target, {
        shape,
        idsByPath: { "0": "block_z", "1": "block_a" },
      }),
    ).toBe("unchanged");

    expect(held(target)).toEqual([
      ["Apples ripen.", "block_a"],
      ["Pears bruise.", null],
    ]);
  });

  it("stamps only the kinds of block it's given, as a tab that doesn't save does", () => {
    const target = open(
      ["Apples ripen.", "![Pear](https://example.com/pear.png)"].join("\n"),
    );
    const { shape } = editorDocBlockIds(target.state.doc);
    expect(
      stampBlockIdentityIds(
        target,
        { shape, idsByPath: { "0": "block_a", "1": "block_pear" } },
        new Set(["image", "audio"]),
      ),
    ).toBe("stamped");

    expect(idsOf(target.state.doc)).toEqual([null, "block_pear"]);
  });

  it("isn't undone by undo", () => {
    const target = open("Apples ripen.");
    target.view.dispatch(target.state.tr.insertText("!", textEnd(target, 0)));
    stamp(target, ["block_a"]);
    target.commands.undo();

    expect(held(target)).toEqual([["Apples ripen.", "block_a"]]);
  });
});

function idsOf(doc: PMNode) {
  return blockPlaces(doc)
    .filter(({ path }) => !path.includes("."))
    .map(({ node }) => node.attrs[BLOCK_IDENTITY_ATTR] ?? null);
}

function parse(target: Editor, nfm: string): PMNode {
  const parsed = parseNfmForCollabMerge(target, nfm);
  if (!parsed) throw new Error("Expected the body to parse");
  return parsed;
}

describe("a saved body read for a merge", () => {
  const SAVED = ["Apples ripen.", "Pears bruise.", "Plums fall."].join("\n\n");

  it("takes the IDs the editor holds on blocks it hasn't changed", () => {
    const target = open(SAVED);
    stamp(target, ["block_a", "block_p", "block_u"]);
    target.view.dispatch(target.state.tr.insertText("!", textEnd(target, 0)));

    const base = parse(target, SAVED);

    expect(idsOf(base)).toEqual([null, "block_p", "block_u"]);
    expect(docToNfm(base.toJSON())).toBe(docToNfm(nfmToDoc(SAVED)));
  });

  it("gives each ID to one block when blocks repeat", () => {
    const target = open(["Same.", "Same."].join("\n\n"));
    stamp(target, ["block_one", "block_two"]);

    expect(
      idsOf(parse(target, ["Same.", "Same.", "Same."].join("\n\n"))),
    ).toEqual(["block_one", "block_two", null]);
  });

  it("leaves a body alone when the editor holds no IDs", () => {
    const target = open(SAVED);
    const parsed = target.schema.nodeFromJSON(nfmToDoc(SAVED));

    expect(withHeldBlockIdentityIds(parsed, target.state.doc)).toBe(parsed);
  });

  it("lets another writer's change merge beside typing on blocks with IDs", () => {
    const target = open(SAVED);
    stamp(target, ["block_a", "block_p", "block_u"]);
    target.view.dispatch(target.state.tr.insertText("!", textEnd(target, 0)));

    const plan = planDocReconcile(
      target.state.doc,
      parse(target, SAVED),
      parse(target, SAVED.replace("Plums fall.", "Plums fall in June.")),
      { overlapPolicy: "prefer-live" },
    );

    expect(plan.status).toBe("applied");
    if (plan.status !== "applied") return;
    expect(plan.setAside).toBe(0);
    expect(docToNfm(plan.mergedDoc.toJSON())).toBe(
      docToNfm(
        nfmToDoc(
          ["Apples ripen.!", "Pears bruise.", "Plums fall in June."].join(
            "\n\n",
          ),
        ),
      ),
    );
    expect(idsOf(plan.mergedDoc).slice(0, 2)).toEqual(["block_a", "block_p"]);
  });

  describe("in a toggle", () => {
    const TOGGLE = [
      "<details open>",
      "<summary>Plan</summary>",
      "\tApples ripen.",
      "\tPears bruise.",
      "\tPlums fall.",
      "</details>",
    ].join("\n");

    function stampEvery(target: Editor) {
      const { shape } = editorDocBlockIds(target.state.doc);
      const idsByPath = Object.fromEntries(
        blockPlaces(target.state.doc)
          .filter(({ node }) =>
            BLOCK_IDENTITY_NODE_TYPES.includes(node.type.name),
          )
          .map(({ path }) => [path, `block_${path}`]),
      );
      expect(Object.keys(idsByPath).length).toBeGreaterThan(1);
      expect(stampBlockIdentityIds(target, { shape, idsByPath })).toBe(
        "stamped",
      );
    }

    function typeAfter(target: Editor, text: string, typed: string) {
      const ends: number[] = [];
      target.state.doc.descendants((node, pos) => {
        if (node.isTextblock && node.textContent === text) {
          ends.push(pos + node.nodeSize - 1);
        }
      });
      if (ends.length === 0) {
        throw new Error(`Expected a block reading ${text}`);
      }
      target.view.dispatch(target.state.tr.insertText(typed, ends[0]));
    }

    function heldIds(doc: PMNode) {
      const ids: string[] = [];
      doc.descendants((node) => {
        const id = blockIdentityIdOf(node);
        if (id) ids.push(id);
      });
      return ids;
    }

    it("takes the toggle's ID when typing changed a block inside it", () => {
      const target = open(TOGGLE);
      stampEvery(target);
      typeAfter(target, "Apples ripen.", "!");

      const live = heldIds(target.state.doc);
      const base = heldIds(parse(target, TOGGLE));

      expect(base).toEqual(live.filter((id) => id !== "block_0.0"));
    });

    it("lets another writer's change merge beside typing in it", () => {
      const target = open(TOGGLE);
      stampEvery(target);
      typeAfter(target, "Apples ripen.", "!");

      const plan = planDocReconcile(
        target.state.doc,
        parse(target, TOGGLE),
        parse(target, TOGGLE.replace("Plums fall.", "Plums fall in June.")),
        { overlapPolicy: "prefer-live" },
      );

      expect(plan.status).toBe("applied");
      if (plan.status !== "applied") return;
      expect(plan.setAside).toBe(0);
      expect(docToNfm(plan.mergedDoc.toJSON())).toBe(
        docToNfm(
          nfmToDoc(
            TOGGLE.replace("Apples ripen.", "Apples ripen.!").replace(
              "Plums fall.",
              "Plums fall in June.",
            ),
          ),
        ),
      );
    });
  });
});
